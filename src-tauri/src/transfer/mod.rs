use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex as StdMutex};
use std::time::{Instant, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};
use tokio::sync::{oneshot, RwLock as AsyncRwLock};
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::{
    ConflictAction, ConflictPromptEvent, EnqueueTransferRequest, TransferDirection, TransferItem,
    TransferStatus,
};
use crate::protocols::{
    join_remote_path, BandwidthLimiter, ExistingFileInfo, TransferControl, TransferOutcome,
};
use crate::state::SharedClient;

struct ItemControl {
    cancel: Arc<AtomicBool>,
    pause: Arc<AtomicBool>,
}

struct MoveDirGroup {
    direction: TransferDirection,
    source_dirs_bottom_up: Vec<String>,
    remaining_item_ids: HashSet<String>,
    failed: bool,
}

pub struct TransferManager {
    items: StdMutex<Vec<TransferItem>>,
    controls: StdMutex<HashMap<String, ItemControl>>,
    conflict_waiters: StdMutex<HashMap<String, oneshot::Sender<(ConflictAction, bool)>>>,
    move_dir_groups: StdMutex<Vec<MoveDirGroup>>,
    batch_policy: StdMutex<Option<ConflictAction>>,
    active_count: AtomicUsize,
    max_concurrent: AtomicUsize,
    upload_limiter: Arc<BandwidthLimiter>,
    download_limiter: Arc<BandwidthLimiter>,
}

impl TransferManager {
    pub fn new(
        max_concurrent: u32,
        upload_limit_kbps: u64,
        download_limit_kbps: u64,
    ) -> Arc<Self> {
        Arc::new(Self {
            items: StdMutex::new(Vec::new()),
            controls: StdMutex::new(HashMap::new()),
            conflict_waiters: StdMutex::new(HashMap::new()),
            move_dir_groups: StdMutex::new(Vec::new()),
            batch_policy: StdMutex::new(None),
            active_count: AtomicUsize::new(0),
            max_concurrent: AtomicUsize::new(max_concurrent.max(1) as usize),
            upload_limiter: Arc::new(BandwidthLimiter::new(upload_limit_kbps)),
            download_limiter: Arc::new(BandwidthLimiter::new(download_limit_kbps)),
        })
    }

    pub fn update_limits(
        self: &Arc<Self>,
        app: AppHandle,
        connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
        max_concurrent: u32,
        upload_limit_kbps: u64,
        download_limit_kbps: u64,
    ) {
        self.max_concurrent
            .store(max_concurrent.max(1) as usize, Ordering::Release);
        self.upload_limiter.set_limit_kbps(upload_limit_kbps);
        self.download_limiter.set_limit_kbps(download_limit_kbps);
        self.dispatch_next(app, connections);
    }

    pub fn list(&self) -> Vec<TransferItem> {
        self.items
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default()
    }

    fn emit_queue(&self, app: &AppHandle) {
        let snapshot = self.list();
        let _ = app.emit("transfer-queue-updated", snapshot);
    }

    fn update_item<F: FnOnce(&mut TransferItem)>(&self, id: &str, f: F) {
        if let Ok(mut list) = self.items.lock() {
            if let Some(item) = list.iter_mut().find(|i| i.id == id) {
                f(item);
            }
        }
    }

    pub async fn enqueue(
        self: &Arc<Self>,
        app: AppHandle,
        connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
        req: EnqueueTransferRequest,
    ) -> AppResult<Vec<TransferItem>> {
        let client = {
            let map = connections.read().await;
            map.get(&req.tab_id)
                .cloned()
                .ok_or_else(|| AppError::NotConnected("Session is not connected".into()))?
        };

        let mut expanded: Vec<TransferItem> = Vec::new();
        let mut moved_empty_dir = false;

        for entry in req.items {
            match req.direction {
                TransferDirection::Upload => {
                    let local_path = PathBuf::from(&entry.local_path);
                    let sym_meta = std::fs::symlink_metadata(&local_path).ok();
                    let is_symlink = sym_meta
                        .as_ref()
                        .map(|m| m.file_type().is_symlink())
                        .unwrap_or(false);
                    let is_dir = entry.is_dir || local_path.is_dir();
                    if is_dir && is_symlink && req.delete_source {
                        return Err(AppError::Validation(
                            "Refusing to move a symbolic link to a directory".into(),
                        ));
                    }
                    if is_dir && !is_symlink {
                        let start_idx = expanded.len();
                        let mut dirs_bottom_up: Vec<String> = Vec::new();
                        expand_local_dir(
                            &client,
                            &req.tab_id,
                            &local_path,
                            &entry.remote_path,
                            req.delete_source,
                            0,
                            &mut expanded,
                            &mut dirs_bottom_up,
                        )
                        .await?;
                        if req.delete_source {
                            let item_ids: HashSet<String> = expanded[start_idx..]
                                .iter()
                                .map(|i| i.id.clone())
                                .collect();
                            if item_ids.is_empty() {
                                for dir in &dirs_bottom_up {
                                    let _ = std::fs::remove_dir(dir);
                                }
                                moved_empty_dir = true;
                            } else if let Ok(mut groups) = self.move_dir_groups.lock() {
                                groups.push(MoveDirGroup {
                                    direction: TransferDirection::Upload,
                                    source_dirs_bottom_up: dirs_bottom_up,
                                    remaining_item_ids: item_ids,
                                    failed: false,
                                });
                            }
                        }
                    } else {
                        let size = std::fs::metadata(&local_path).map(|m| m.len()).unwrap_or(0);
                        let file_name = local_path
                            .file_name()
                            .map(|n| n.to_string_lossy().to_string())
                            .unwrap_or_else(|| entry.local_path.clone());
                        expanded.push(TransferItem {
                            id: Uuid::new_v4().to_string(),
                            tab_id: req.tab_id.clone(),
                            direction: TransferDirection::Upload,
                            file_name,
                            local_path: entry.local_path,
                            remote_path: entry.remote_path,
                            total_bytes: size,
                            transferred_bytes: 0,
                            speed_bps: 0,
                            eta_seconds: None,
                            status: TransferStatus::Queued,
                            error: None,
                            delete_source: req.delete_source,
                        });
                    }
                }
                TransferDirection::Download => {
                    if entry.is_dir {
                        let start_idx = expanded.len();
                        let mut dirs_bottom_up: Vec<String> = Vec::new();
                        expand_remote_dir(
                            &client,
                            &req.tab_id,
                            &entry.remote_path,
                            Path::new(&entry.local_path),
                            req.delete_source,
                            0,
                            &mut expanded,
                            &mut dirs_bottom_up,
                        )
                        .await?;
                        if req.delete_source {
                            let item_ids: HashSet<String> = expanded[start_idx..]
                                .iter()
                                .map(|i| i.id.clone())
                                .collect();
                            if item_ids.is_empty() {
                                let mut c = client.lock().await;
                                for dir in &dirs_bottom_up {
                                    let _ = c.delete_dir(dir).await;
                                }
                                moved_empty_dir = true;
                            } else if let Ok(mut groups) = self.move_dir_groups.lock() {
                                groups.push(MoveDirGroup {
                                    direction: TransferDirection::Download,
                                    source_dirs_bottom_up: dirs_bottom_up,
                                    remaining_item_ids: item_ids,
                                    failed: false,
                                });
                            }
                        }
                    } else {
                        let size = {
                            let mut c = client.lock().await;
                            c.stat(&entry.remote_path)
                                .await
                                .map(|e| e.size)
                                .unwrap_or(0)
                        };
                        let file_name = entry
                            .remote_path
                            .trim_end_matches('/')
                            .rsplit('/')
                            .next()
                            .unwrap_or(&entry.remote_path)
                            .to_string();
                        expanded.push(TransferItem {
                            id: Uuid::new_v4().to_string(),
                            tab_id: req.tab_id.clone(),
                            direction: TransferDirection::Download,
                            file_name,
                            local_path: entry.local_path,
                            remote_path: entry.remote_path,
                            total_bytes: size,
                            transferred_bytes: 0,
                            speed_bps: 0,
                            eta_seconds: None,
                            status: TransferStatus::Queued,
                            error: None,
                            delete_source: req.delete_source,
                        });
                    }
                }
            }
        }

        if moved_empty_dir {
            let _ = app.emit(
                "transfer-completed",
                serde_json::json!({
                    "tab_id": req.tab_id,
                    "direction": req.direction,
                    "delete_source": true,
                }),
            );
        }

        if let Ok(mut list) = self.items.lock() {
            list.extend(expanded.clone());
        }
        self.emit_queue(&app);
        self.dispatch_next(app, connections);
        Ok(expanded)
    }

    pub fn pause(&self, app: &AppHandle, id: &str) {
        if let Ok(controls) = self.controls.lock() {
            if let Some(ctrl) = controls.get(id) {
                ctrl.pause.store(true, Ordering::Relaxed);
            }
        }
        self.update_item(id, |item| {
            if item.status == TransferStatus::Queued {
                item.status = TransferStatus::Paused;
            }
        });
        self.emit_queue(app);
    }

    pub fn resume(
        self: &Arc<Self>,
        app: AppHandle,
        connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
        id: &str,
    ) {
        self.update_item(id, |item| {
            if item.status == TransferStatus::Paused {
                item.status = TransferStatus::Queued;
                item.error = None;
            }
        });
        self.emit_queue(&app);
        self.dispatch_next(app, connections);
    }

    pub fn retry(
        self: &Arc<Self>,
        app: AppHandle,
        connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
        id: &str,
    ) {
        self.update_item(id, |item| {
            if matches!(
                item.status,
                TransferStatus::Failed | TransferStatus::Cancelled | TransferStatus::Skipped
            ) {
                // Preserve partial progress on Failed transfers so they can resume from the
                // validated destination byte offset; only reset offset for Cancelled/Skipped.
                if item.status != TransferStatus::Failed {
                    item.transferred_bytes = 0;
                }
                item.status = TransferStatus::Queued;
                item.speed_bps = 0;
                item.eta_seconds = None;
                item.error = None;
            }
        });
        self.emit_queue(&app);
        self.dispatch_next(app, connections);
    }

    pub fn cancel(&self, app: &AppHandle, id: &str) {
        if let Ok(controls) = self.controls.lock() {
            if let Some(ctrl) = controls.get(id) {
                ctrl.cancel.store(true, Ordering::Relaxed);
            }
        }
        if let Ok(mut waiters) = self.conflict_waiters.lock() {
            if let Some(tx) = waiters.remove(id) {
                let _ = tx.send((ConflictAction::Skip, false));
            }
        }
        self.update_item(id, |item| {
            if matches!(
                item.status,
                TransferStatus::Queued | TransferStatus::Paused | TransferStatus::WaitingConflict
            ) {
                item.status = TransferStatus::Cancelled;
                item.speed_bps = 0;
                item.eta_seconds = None;
            }
        });
        self.emit_queue(app);
    }

    pub fn pause_all(&self, app: &AppHandle) {
        if let Ok(controls) = self.controls.lock() {
            for ctrl in controls.values() {
                ctrl.pause.store(true, Ordering::Relaxed);
            }
        }
        if let Ok(mut list) = self.items.lock() {
            for item in list.iter_mut() {
                if item.status == TransferStatus::Queued {
                    item.status = TransferStatus::Paused;
                }
            }
        }
        self.emit_queue(app);
    }

    pub fn resume_all(
        self: &Arc<Self>,
        app: AppHandle,
        connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
    ) {
        if let Ok(mut list) = self.items.lock() {
            for item in list.iter_mut() {
                if item.status == TransferStatus::Paused {
                    item.status = TransferStatus::Queued;
                }
            }
        }
        self.emit_queue(&app);
        self.dispatch_next(app, connections);
    }

    pub fn cancel_for_tab(&self, app: &AppHandle, tab_id: &str) {
        let mut target_ids = Vec::new();
        if let Ok(mut list) = self.items.lock() {
            for item in list.iter_mut() {
                if item.tab_id == tab_id
                    && matches!(
                        item.status,
                        TransferStatus::Queued
                            | TransferStatus::Paused
                            | TransferStatus::WaitingConflict
                            | TransferStatus::InProgress
                    )
                {
                    target_ids.push(item.id.clone());
                    item.status = TransferStatus::Cancelled;
                    item.speed_bps = 0;
                    item.eta_seconds = None;
                }
            }
        }
        if target_ids.is_empty() {
            return;
        }
        if let Ok(controls) = self.controls.lock() {
            for id in &target_ids {
                if let Some(ctrl) = controls.get(id) {
                    ctrl.cancel.store(true, Ordering::Relaxed);
                }
            }
        }
        if let Ok(mut waiters) = self.conflict_waiters.lock() {
            for id in &target_ids {
                if let Some(tx) = waiters.remove(id) {
                    let _ = tx.send((ConflictAction::Skip, false));
                }
            }
        }
        self.emit_queue(app);
    }

    pub fn cancel_all(&self, app: &AppHandle) {
        if let Ok(controls) = self.controls.lock() {
            for ctrl in controls.values() {
                ctrl.cancel.store(true, Ordering::Relaxed);
            }
        }
        if let Ok(mut waiters) = self.conflict_waiters.lock() {
            for (_, tx) in waiters.drain() {
                let _ = tx.send((ConflictAction::Skip, false));
            }
        }
        if let Ok(mut list) = self.items.lock() {
            for item in list.iter_mut() {
                if matches!(
                    item.status,
                    TransferStatus::Queued
                        | TransferStatus::Paused
                        | TransferStatus::WaitingConflict
                        | TransferStatus::InProgress
                ) {
                    item.status = TransferStatus::Cancelled;
                    item.speed_bps = 0;
                    item.eta_seconds = None;
                }
            }
        }
        if let Ok(mut policy) = self.batch_policy.lock() {
            *policy = None;
        }
        self.emit_queue(app);
    }

    pub fn clear_completed(&self, app: &AppHandle) {
        if let Ok(mut list) = self.items.lock() {
            list.retain(|i| {
                !matches!(
                    i.status,
                    TransferStatus::Completed
                        | TransferStatus::Skipped
                        | TransferStatus::Cancelled
                        | TransferStatus::Failed
                )
            });
        }
        self.emit_queue(app);
    }

    pub fn remove(&self, app: &AppHandle, ids: &[String]) {
        if ids.is_empty() {
            return;
        }
        let id_set: HashSet<&str> = ids.iter().map(|s| s.as_str()).collect();
        if let Ok(controls) = self.controls.lock() {
            for id in ids {
                if let Some(ctrl) = controls.get(id) {
                    ctrl.cancel.store(true, Ordering::Relaxed);
                }
            }
        }
        if let Ok(mut waiters) = self.conflict_waiters.lock() {
            for id in ids {
                if let Some(tx) = waiters.remove(id) {
                    let _ = tx.send((ConflictAction::Skip, false));
                }
            }
        }
        for id in ids {
            self.mark_move_item_failed(id);
        }
        if let Ok(mut list) = self.items.lock() {
            list.retain(|i| !id_set.contains(i.id.as_str()));
        }
        self.emit_queue(app);
    }

    fn mark_move_item_failed(&self, id: &str) {
        if let Ok(mut groups) = self.move_dir_groups.lock() {
            for g in groups.iter_mut() {
                if g.remaining_item_ids.remove(id) {
                    g.failed = true;
                }
            }
            groups.retain(|g| !g.remaining_item_ids.is_empty());
        }
    }

    async fn finish_move_dir_if_ready(&self, client_arc: &SharedClient, id: &str) {
        let ready: Vec<(TransferDirection, Vec<String>)> = {
            let Ok(mut groups) = self.move_dir_groups.lock() else {
                return;
            };
            let mut to_cleanup = Vec::new();
            for g in groups.iter_mut() {
                if g.remaining_item_ids.remove(id) && g.remaining_item_ids.is_empty() && !g.failed {
                    to_cleanup.push((g.direction, std::mem::take(&mut g.source_dirs_bottom_up)));
                }
            }
            groups.retain(|g| !g.remaining_item_ids.is_empty());
            to_cleanup
        };

        for (direction, dirs) in ready {
            match direction {
                TransferDirection::Upload => {
                    for dir in dirs {
                        let _ = std::fs::remove_dir(&dir);
                    }
                }
                TransferDirection::Download => {
                    let mut c = client_arc.lock().await;
                    for dir in dirs {
                        let _ = c.delete_dir(&dir).await;
                    }
                }
            }
        }
    }

    pub fn resolve_conflict(
        &self,
        transfer_id: &str,
        action: ConflictAction,
        apply_to_all: bool,
    ) {
        if apply_to_all {
            if let Ok(mut policy) = self.batch_policy.lock() {
                *policy = Some(action);
            }
        }
        if let Ok(mut waiters) = self.conflict_waiters.lock() {
            if let Some(tx) = waiters.remove(transfer_id) {
                let _ = tx.send((action, apply_to_all));
            }
            if apply_to_all {
                for (_, tx) in waiters.drain() {
                    let _ = tx.send((action, true));
                }
            }
        }
    }

    fn dispatch_next(
        self: &Arc<Self>,
        app: AppHandle,
        connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
    ) {
        let max = self.max_concurrent.load(Ordering::Acquire);
        loop {
            let next_item = {
                let Ok(mut list) = self.items.lock() else {
                    break;
                };
                if self.active_count.load(Ordering::Acquire) >= max {
                    break;
                }
                if let Some(item) = list.iter_mut().find(|i| i.status == TransferStatus::Queued) {
                    item.status = TransferStatus::InProgress;
                    item.error = None;
                    self.active_count.fetch_add(1, Ordering::AcqRel);
                    Some(item.clone())
                } else {
                    None
                }
            };

            let Some(item) = next_item else {
                // If nothing queued and nothing active, reset batch conflict policy
                if self.active_count.load(Ordering::Acquire) == 0 {
                    if let Ok(mut policy) = self.batch_policy.lock() {
                        *policy = None;
                    }
                }
                break;
            };

            let mgr = Arc::clone(self);
            let app_clone = app.clone();
            let conns_clone = Arc::clone(&connections);
            self.emit_queue(&app);

            tauri::async_runtime::spawn(async move {
                mgr.run_transfer(app_clone.clone(), conns_clone.clone(), item)
                    .await;
                mgr.active_count.fetch_sub(1, Ordering::AcqRel);
                mgr.emit_queue(&app_clone);
                mgr.dispatch_next(app_clone, conns_clone);
            });
        }
    }

    async fn run_transfer(
        self: &Arc<Self>,
        app: AppHandle,
        connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
        mut item: TransferItem,
    ) {
        let client_opt = {
            let map = connections.read().await;
            map.get(&item.tab_id).cloned()
        };
        let Some(client_arc) = client_opt else {
            self.update_item(&item.id, |i| {
                i.status = TransferStatus::Failed;
                i.error = Some("Session disconnected".into());
            });
            return;
        };

        let cancel_flag = Arc::new(AtomicBool::new(false));
        let pause_flag = Arc::new(AtomicBool::new(false));
        if let Ok(mut controls) = self.controls.lock() {
            controls.insert(
                item.id.clone(),
                ItemControl {
                    cancel: cancel_flag.clone(),
                    pause: pause_flag.clone(),
                },
            );
        }

        // When resuming a paused/failed transfer, verify the actual partial file size on the
        // destination so we never seek past EOF or leave zero-filled gaps after a network drop.
        if item.transferred_bytes > 0 {
            let actual_dest_size: Option<u64> = match item.direction {
                TransferDirection::Upload => {
                    let mut client = client_arc.lock().await;
                    match client.exists_info(&item.remote_path).await {
                        Ok(Some(info)) => Some(info.size),
                        Ok(None) => None,
                        Err(e) => {
                            if item.delete_source {
                                self.mark_move_item_failed(&item.id);
                            }
                            self.update_item(&item.id, |i| {
                                i.status = TransferStatus::Failed;
                                i.speed_bps = 0;
                                i.eta_seconds = None;
                                i.error = Some(e.to_string());
                            });
                            if let Ok(mut controls) = self.controls.lock() {
                                controls.remove(&item.id);
                            }
                            return;
                        }
                    }
                }
                TransferDirection::Download => {
                    std::fs::metadata(&item.local_path).ok().map(|m| m.len())
                }
            };
            let safe_offset = compute_safe_resume_offset(
                item.transferred_bytes,
                actual_dest_size,
                item.total_bytes,
            );
            if safe_offset != item.transferred_bytes {
                item.transferred_bytes = safe_offset;
                self.update_item(&item.id, |i| {
                    i.transferred_bytes = safe_offset;
                });
            }
        }

        // Check destination conflict only on fresh transfers (offset == 0)
        if item.transferred_bytes == 0 {
            let conflict_res = self
                .check_and_resolve_conflict(&app, &client_arc, &mut item)
                .await;
            match conflict_res {
                Ok(true) => {}
                Ok(false) => {
                    // Skipped (or cancelled while waiting on conflict)
                    if item.delete_source {
                        self.mark_move_item_failed(&item.id);
                    }
                    let was_cancelled = cancel_flag.load(Ordering::Relaxed);
                    self.update_item(&item.id, |i| {
                        i.status = if was_cancelled {
                            TransferStatus::Cancelled
                        } else {
                            TransferStatus::Skipped
                        };
                        i.speed_bps = 0;
                        i.eta_seconds = None;
                    });
                    if let Ok(mut controls) = self.controls.lock() {
                        controls.remove(&item.id);
                    }
                    return;
                }
                Err(e) => {
                    if item.delete_source {
                        self.mark_move_item_failed(&item.id);
                    }
                    self.update_item(&item.id, |i| {
                        i.status = TransferStatus::Failed;
                        i.error = Some(e.to_string());
                    });
                    if let Ok(mut controls) = self.controls.lock() {
                        controls.remove(&item.id);
                    }
                    return;
                }
            }
        }

        let limiter = match item.direction {
            TransferDirection::Upload => self.upload_limiter.clone(),
            TransferDirection::Download => self.download_limiter.clone(),
        };

        let start_time = Instant::now();
        let start_bytes = item.transferred_bytes;
        let last_emit = Arc::new(StdMutex::new(Instant::now()));
        let mgr_progress = Arc::clone(self);
        let app_progress = app.clone();
        let id_progress = item.id.clone();
        let total_bytes = item.total_bytes;

        let on_progress: Arc<dyn Fn(u64) + Send + Sync> = Arc::new(move |transferred| {
            let elapsed = start_time.elapsed().as_secs_f64().max(0.05);
            let delta = transferred.saturating_sub(start_bytes);
            let speed_bps = (delta as f64 / elapsed) as u64;
            let eta_seconds = if speed_bps > 0 && total_bytes > transferred {
                Some((total_bytes - transferred) / speed_bps)
            } else {
                Some(0)
            };

            mgr_progress.update_item(&id_progress, |i| {
                i.transferred_bytes = transferred;
                i.speed_bps = speed_bps;
                i.eta_seconds = eta_seconds;
            });

            if let Ok(mut last) = last_emit.lock() {
                if last.elapsed().as_millis() >= 150 {
                    *last = Instant::now();
                    mgr_progress.emit_queue(&app_progress);
                }
            }
        });

        let control = TransferControl {
            cancel_flag: cancel_flag.clone(),
            pause_flag: pause_flag.clone(),
            limiter,
            on_progress,
        };

        let outcome = {
            let mut client = client_arc.lock().await;
            match item.direction {
                TransferDirection::Upload => {
                    client
                        .upload_file(
                            Path::new(&item.local_path),
                            &item.remote_path,
                            item.transferred_bytes,
                            control,
                        )
                        .await
                }
                TransferDirection::Download => {
                    client
                        .download_file(
                            &item.remote_path,
                            Path::new(&item.local_path),
                            item.transferred_bytes,
                            control,
                        )
                        .await
                }
            }
        };

        if let Ok(mut controls) = self.controls.lock() {
            controls.remove(&item.id);
        }

        match outcome {
            Ok(TransferOutcome::Completed(bytes)) => {
                let mut delete_err: Option<String> = None;
                if item.delete_source {
                    let del_res = match item.direction {
                        TransferDirection::Upload => {
                            std::fs::remove_file(&item.local_path).map_err(|e| e.to_string())
                        }
                        TransferDirection::Download => {
                            let mut client = client_arc.lock().await;
                            client
                                .delete_file(&item.remote_path)
                                .await
                                .map_err(|e| e.to_string())
                        }
                    };
                    match del_res {
                        Ok(()) => {
                            self.finish_move_dir_if_ready(&client_arc, &item.id).await;
                        }
                        Err(err) => {
                            self.mark_move_item_failed(&item.id);
                            delete_err = Some(format!("Transferred, but failed to delete source: {err}"));
                        }
                    }
                }
                self.update_item(&item.id, |i| {
                    i.status = TransferStatus::Completed;
                    i.transferred_bytes = bytes;
                    if i.total_bytes == 0 {
                        i.total_bytes = bytes;
                    }
                    i.speed_bps = 0;
                    i.eta_seconds = Some(0);
                    if delete_err.is_some() {
                        i.error = delete_err;
                    }
                });
                let _ = app.emit(
                    "transfer-completed",
                    serde_json::json!({
                        "tab_id": item.tab_id,
                        "direction": item.direction,
                        "delete_source": item.delete_source,
                    }),
                );
            }
            Ok(TransferOutcome::Paused(bytes)) => {
                self.update_item(&item.id, |i| {
                    i.status = TransferStatus::Paused;
                    i.transferred_bytes = bytes;
                    i.speed_bps = 0;
                    i.eta_seconds = None;
                });
            }
            Ok(TransferOutcome::Cancelled) => {
                if item.delete_source {
                    self.mark_move_item_failed(&item.id);
                }
                // Remove partial destination file left behind by the cancelled transfer
                match item.direction {
                    TransferDirection::Upload => {
                        let mut client = client_arc.lock().await;
                        let _ = client.delete_file(&item.remote_path).await;
                    }
                    TransferDirection::Download => {
                        let _ = std::fs::remove_file(&item.local_path);
                    }
                }
                self.update_item(&item.id, |i| {
                    i.status = TransferStatus::Cancelled;
                    i.speed_bps = 0;
                    i.eta_seconds = None;
                });
                let _ = app.emit(
                    "transfer-completed",
                    serde_json::json!({
                        "tab_id": item.tab_id,
                        "direction": item.direction,
                        "delete_source": false,
                    }),
                );
            }
            Err(e) => {
                if item.delete_source {
                    self.mark_move_item_failed(&item.id);
                }
                self.update_item(&item.id, |i| {
                    i.status = TransferStatus::Failed;
                    i.speed_bps = 0;
                    i.eta_seconds = None;
                    i.error = Some(e.to_string());
                });
            }
        }
    }

    /// Returns Ok(true) to proceed, Ok(false) to skip.
    async fn check_and_resolve_conflict(
        &self,
        app: &AppHandle,
        client_arc: &SharedClient,
        item: &mut TransferItem,
    ) -> AppResult<bool> {
        let (dest_info, source_size, source_mod): (Option<ExistingFileInfo>, u64, Option<i64>) =
            match item.direction {
                TransferDirection::Upload => {
                    let meta = std::fs::metadata(&item.local_path).ok();
                    let src_size = meta.as_ref().map(|m| m.len()).unwrap_or(item.total_bytes);
                    let src_mod = meta
                        .and_then(|m| m.modified().ok())
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                        .map(|d| d.as_secs() as i64);
                    let dest = {
                        let mut c = client_arc.lock().await;
                        c.exists_info(&item.remote_path).await?
                    };
                    (dest, src_size, src_mod)
                }
                TransferDirection::Download => {
                    let local_p = Path::new(&item.local_path);
                    let dest = if local_p.exists() {
                        let meta = std::fs::metadata(local_p).ok();
                        let size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
                        let mtime = meta
                            .and_then(|m| m.modified().ok())
                            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                            .map(|d| d.as_secs() as i64);
                        Some(ExistingFileInfo {
                            size,
                            modified_epoch: mtime,
                        })
                    } else {
                        None
                    };
                    let src_info = {
                        let mut c = client_arc.lock().await;
                        c.exists_info(&item.remote_path).await.ok().flatten()
                    };
                    (
                        dest,
                        src_info.as_ref().map(|s| s.size).unwrap_or(item.total_bytes),
                        src_info.and_then(|s| s.modified_epoch),
                    )
                }
            };

        let Some(dest) = dest_info else {
            return Ok(true);
        };

        let action = {
            let cached = self.batch_policy.lock().ok().and_then(|g| *g);
            if let Some(a) = cached {
                a
            } else {
                let (tx, rx) = oneshot::channel();
                if let Ok(mut waiters) = self.conflict_waiters.lock() {
                    waiters.insert(item.id.clone(), tx);
                }
                self.update_item(&item.id, |i| {
                    i.status = TransferStatus::WaitingConflict;
                });
                self.emit_queue(app);

                let _ = app.emit(
                    "transfer-conflict",
                    ConflictPromptEvent {
                        transfer_id: item.id.clone(),
                        tab_id: item.tab_id.clone(),
                        direction: item.direction,
                        file_name: item.file_name.clone(),
                        source_size,
                        source_modified: source_mod,
                        dest_size: dest.size,
                        dest_modified: dest.modified_epoch,
                    },
                );

                let (chosen, _) = rx.await.unwrap_or((ConflictAction::Skip, false));
                self.update_item(&item.id, |i| {
                    if i.status == TransferStatus::WaitingConflict {
                        i.status = TransferStatus::InProgress;
                    }
                });
                self.emit_queue(app);
                chosen
            }
        };

        match action {
            ConflictAction::Overwrite => Ok(true),
            ConflictAction::Skip => Ok(false),
            ConflictAction::OverwriteIfNewerOrDiffSize => {
                let diff_size = source_size != dest.size;
                let is_newer = match (source_mod, dest.modified_epoch) {
                    (Some(s), Some(d)) => s > d,
                    _ => true,
                };
                Ok(diff_size || is_newer)
            }
            ConflictAction::AutoRename => {
                match item.direction {
                    TransferDirection::Upload => {
                        let new_remote =
                            find_unique_remote_path(client_arc, &item.remote_path).await;
                        let new_name = new_remote
                            .rsplit('/')
                            .next()
                            .unwrap_or(&item.file_name)
                            .to_string();
                        item.remote_path = new_remote.clone();
                        item.file_name = new_name.clone();
                        self.update_item(&item.id, |i| {
                            i.remote_path = new_remote;
                            i.file_name = new_name;
                        });
                    }
                    TransferDirection::Download => {
                        let new_local = find_unique_local_path(Path::new(&item.local_path));
                        let new_local_str = new_local.to_string_lossy().to_string();
                        let new_name = new_local
                            .file_name()
                            .map(|n| n.to_string_lossy().to_string())
                            .unwrap_or_else(|| item.file_name.clone());
                        item.local_path = new_local_str.clone();
                        item.file_name = new_name.clone();
                        self.update_item(&item.id, |i| {
                            i.local_path = new_local_str;
                            i.file_name = new_name;
                        });
                    }
                }
                self.emit_queue(app);
                Ok(true)
            }
        }
    }
}

fn split_stem_ext(name: &str) -> (&str, &str) {
    if let Some(dot) = name.rfind('.') {
        if dot > 0 {
            return (&name[..dot], &name[dot..]);
        }
    }
    (name, "")
}

fn find_unique_local_path(original: &Path) -> PathBuf {
    let parent = original.parent().unwrap_or_else(|| Path::new("."));
    let file_name = original
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "file".to_string());
    let (stem, ext) = split_stem_ext(&file_name);
    for idx in 1..10_000 {
        let candidate = parent.join(format!("{stem}_{idx}{ext}"));
        if !candidate.exists() {
            return candidate;
        }
    }
    parent.join(format!("{stem}_copy{ext}"))
}

async fn find_unique_remote_path(client_arc: &SharedClient, original: &str) -> String {
    let (dir, name) = match original.rfind('/') {
        Some(pos) => (&original[..pos], &original[pos + 1..]),
        None => ("", original),
    };
    let (stem, ext) = split_stem_ext(name);
    let mut client = client_arc.lock().await;
    for idx in 1..1_000 {
        let candidate_name = format!("{stem}_{idx}{ext}");
        let candidate = if dir.is_empty() {
            format!("/{candidate_name}")
        } else {
            format!("{dir}/{candidate_name}")
        };
        if client.exists_info(&candidate).await.ok().flatten().is_none() {
            return candidate;
        }
    }
    format!("{dir}/{stem}_copy{ext}")
}

const MAX_DIR_DEPTH: usize = 64;
const MAX_EXPANDED_ITEMS: usize = 50_000;

#[allow(clippy::too_many_arguments)]
fn expand_local_dir<'a>(
    client: &'a SharedClient,
    tab_id: &'a str,
    local_dir: &'a Path,
    remote_dir: &'a str,
    delete_source: bool,
    depth: usize,
    out: &'a mut Vec<TransferItem>,
    dirs_bottom_up: &'a mut Vec<String>,
) -> std::pin::Pin<Box<dyn std::future::Future<Output = AppResult<()>> + Send + 'a>> {
    Box::pin(async move {
        if depth > MAX_DIR_DEPTH {
            return Err(AppError::Validation(format!(
                "Maximum directory recursion depth ({MAX_DIR_DEPTH}) exceeded"
            )));
        }
        {
            let mut c = client.lock().await;
            let _ = c.mkdir(remote_dir).await;
        }
        let entries = std::fs::read_dir(local_dir)?;
        for entry_res in entries {
            if out.len() >= MAX_EXPANDED_ITEMS {
                return Err(AppError::Validation(format!(
                    "Maximum queued transfer items ({MAX_EXPANDED_ITEMS}) exceeded"
                )));
            }
            let Ok(entry) = entry_res else { continue };
            let path = entry.path();
            let Ok(meta) = std::fs::symlink_metadata(&path) else { continue };
            if meta.file_type().is_symlink() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().to_string();
            let child_remote = join_remote_path(remote_dir, &name);
            if meta.is_dir() {
                expand_local_dir(
                    client,
                    tab_id,
                    &path,
                    &child_remote,
                    delete_source,
                    depth + 1,
                    out,
                    dirs_bottom_up,
                )
                .await?;
            } else {
                out.push(TransferItem {
                    id: Uuid::new_v4().to_string(),
                    tab_id: tab_id.to_string(),
                    direction: TransferDirection::Upload,
                    file_name: name,
                    local_path: path.to_string_lossy().to_string(),
                    remote_path: child_remote,
                    total_bytes: meta.len(),
                    transferred_bytes: 0,
                    speed_bps: 0,
                    eta_seconds: None,
                    status: TransferStatus::Queued,
                    error: None,
                    delete_source,
                });
            }
        }
        dirs_bottom_up.push(local_dir.to_string_lossy().to_string());
        Ok(())
    })
}

fn validate_remote_entry_name(name: &str) -> AppResult<&str> {
    if crate::protocols::is_safe_remote_entry_name(name) {
        Ok(name)
    } else {
        Err(AppError::Validation(format!(
            "Unsafe remote entry name rejected: {name:?}"
        )))
    }
}

#[allow(clippy::too_many_arguments)]
fn expand_remote_dir<'a>(
    client: &'a SharedClient,
    tab_id: &'a str,
    remote_dir: &'a str,
    local_dir: &'a Path,
    delete_source: bool,
    depth: usize,
    out: &'a mut Vec<TransferItem>,
    dirs_bottom_up: &'a mut Vec<String>,
) -> std::pin::Pin<Box<dyn std::future::Future<Output = AppResult<()>> + Send + 'a>> {
    Box::pin(async move {
        if depth > MAX_DIR_DEPTH {
            return Err(AppError::Validation(format!(
                "Maximum directory recursion depth ({MAX_DIR_DEPTH}) exceeded"
            )));
        }
        tokio::fs::create_dir_all(local_dir).await?;
        let entries = {
            let mut c = client.lock().await;
            c.list_dir(remote_dir).await?
        };
        for entry in entries {
            if out.len() >= MAX_EXPANDED_ITEMS {
                return Err(AppError::Validation(format!(
                    "Maximum queued transfer items ({MAX_EXPANDED_ITEMS}) exceeded"
                )));
            }
            if entry.is_symlink {
                continue;
            }
            let safe_name = validate_remote_entry_name(&entry.name)?;
            let child_local = local_dir.join(safe_name);
            if entry.is_dir {
                expand_remote_dir(
                    client,
                    tab_id,
                    &entry.path,
                    &child_local,
                    delete_source,
                    depth + 1,
                    out,
                    dirs_bottom_up,
                )
                .await?;
            } else {
                out.push(TransferItem {
                    id: Uuid::new_v4().to_string(),
                    tab_id: tab_id.to_string(),
                    direction: TransferDirection::Download,
                    file_name: entry.name,
                    local_path: child_local.to_string_lossy().to_string(),
                    remote_path: entry.path,
                    total_bytes: entry.size,
                    transferred_bytes: 0,
                    speed_bps: 0,
                    eta_seconds: None,
                    status: TransferStatus::Queued,
                    error: None,
                    delete_source,
                });
            }
        }
        dirs_bottom_up.push(remote_dir.to_string());
        Ok(())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validate_remote_entry_name_accepts_normal_names() {
        assert_eq!(validate_remote_entry_name("report.pdf").unwrap(), "report.pdf");
        assert_eq!(validate_remote_entry_name(".env").unwrap(), ".env");
        assert_eq!(validate_remote_entry_name("my file (1).txt").unwrap(), "my file (1).txt");
    }

    #[test]
    fn validate_remote_entry_name_rejects_traversal_and_separators() {
        for bad in ["", "   ", ".", "..", "../secret", "a/b", "a\\b", "/etc/passwd", "a\0b"] {
            assert!(
                validate_remote_entry_name(bad).is_err(),
                "expected rejection for {bad:?}"
            );
        }
    }

    #[test]
    fn split_stem_ext_handles_common_cases() {
        assert_eq!(split_stem_ext("archive.tar.gz"), ("archive.tar", ".gz"));
        assert_eq!(split_stem_ext("README"), ("README", ""));
        assert_eq!(split_stem_ext(".bashrc"), (".bashrc", ""));
    }

    #[test]
    fn compute_safe_resume_offset_prevents_gaps_and_handles_missing_dest() {
        assert_eq!(compute_safe_resume_offset(0, Some(1024), 4096), 0);
        assert_eq!(compute_safe_resume_offset(2048, None, 4096), 0);
        assert_eq!(compute_safe_resume_offset(2048, Some(0), 4096), 0);
        // Unflushed in-flight bytes: clamp to actual destination size
        assert_eq!(compute_safe_resume_offset(3000, Some(2048), 4096), 2048);
        // Exact match
        assert_eq!(compute_safe_resume_offset(2048, Some(2048), 4096), 2048);
        // Destination larger than recorded (e.g. old file): do not skip past recorded progress
        assert_eq!(compute_safe_resume_offset(1024, Some(3000), 4096), 1024);
        // Never exceed total_bytes
        assert_eq!(compute_safe_resume_offset(5000, Some(5000), 4096), 4096);
    }
}

/// Computes a safe byte offset for resuming a partial transfer without seeking past EOF
/// or introducing zero-filled gaps if an abrupt network drop left unflushed bytes.
fn compute_safe_resume_offset(
    recorded_bytes: u64,
    dest_actual_bytes: Option<u64>,
    total_bytes: u64,
) -> u64 {
    if recorded_bytes == 0 {
        return 0;
    }
    let Some(actual) = dest_actual_bytes else {
        return 0;
    };
    if actual == 0 {
        return 0;
    }
    let safe = recorded_bytes.min(actual);
    if total_bytes > 0 {
        safe.min(total_bytes)
    } else {
        safe
    }
}
