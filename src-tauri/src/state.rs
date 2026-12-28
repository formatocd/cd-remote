use chrono::Utc;
use rusqlite::Connection;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, RwLock};
use std::time::Duration;
use tauri::AppHandle;
use tokio::sync::{Mutex as AsyncMutex, RwLock as AsyncRwLock};
use uuid::Uuid;

use crate::commands::editor::ExternalEditHandle;
use crate::crypto::{self, MasterKey};
use crate::db;
use crate::error::{AppError, AppResult};
use crate::models::{AppConfig, AuthType, CredentialSecretPayload, KnownHost};
use crate::protocols::ssh_terminal::{SshCommand, SshTerminalHandle};
use crate::protocols::{FileTransferClient, ResolvedAuth};
use crate::transfer::TransferManager;

pub type SharedClient = Arc<AsyncMutex<Box<dyn FileTransferClient>>>;
pub type SharedLogFile = Arc<AsyncMutex<tokio::fs::File>>;

pub struct AppState {
    pub db: Mutex<Connection>,
    pub master_key: RwLock<Option<MasterKey>>,
    pub app_data_dir: PathBuf,
    pub active_vault_path: RwLock<PathBuf>,
    pub vault_missing: RwLock<bool>,
    pub connections: Arc<AsyncRwLock<HashMap<String, SharedClient>>>,
    pub ssh_terminals: Arc<AsyncRwLock<HashMap<String, SshTerminalHandle>>>,
    pub ssh_log_files: Arc<AsyncRwLock<HashMap<String, SharedLogFile>>>,
    pub external_edits: Arc<AsyncRwLock<HashMap<String, ExternalEditHandle>>>,
    pub tab_generations: Mutex<HashMap<String, u64>>,
    pub transfers: Arc<TransferManager>,
    pub detached_tabs: Mutex<HashMap<String, serde_json::Value>>,
    pub detached_window_tabs: Mutex<HashMap<String, String>>,
    pub reattaching_windows: Mutex<HashSet<String>>,
}

impl AppState {
    pub fn new(
        conn: Connection,
        app_data_dir: PathBuf,
        active_vault_path: PathBuf,
        vault_missing: bool,
        config: &AppConfig,
    ) -> Self {
        Self {
            db: Mutex::new(conn),
            master_key: RwLock::new(None),
            app_data_dir,
            active_vault_path: RwLock::new(active_vault_path),
            vault_missing: RwLock::new(vault_missing),
            connections: Arc::new(AsyncRwLock::new(HashMap::new())),
            ssh_terminals: Arc::new(AsyncRwLock::new(HashMap::new())),
            ssh_log_files: Arc::new(AsyncRwLock::new(HashMap::new())),
            external_edits: Arc::new(AsyncRwLock::new(HashMap::new())),
            tab_generations: Mutex::new(HashMap::new()),
            transfers: TransferManager::new(
                config.max_concurrent_transfers,
                config.upload_limit_kbps,
                config.download_limit_kbps,
            ),
            detached_tabs: Mutex::new(HashMap::new()),
            detached_window_tabs: Mutex::new(HashMap::new()),
            reattaching_windows: Mutex::new(HashSet::new()),
        }
    }

    pub fn active_vault_path(&self) -> PathBuf {
        self.active_vault_path
            .read()
            .map(|p| p.clone())
            .unwrap_or_else(|e| e.into_inner().clone())
    }

    pub fn set_active_vault_path(&self, path: PathBuf) {
        if let Ok(mut guard) = self.active_vault_path.write() {
            *guard = path;
        }
    }

    pub fn is_vault_missing(&self) -> bool {
        self.vault_missing
            .read()
            .map(|v| *v)
            .unwrap_or(false)
    }

    pub fn set_vault_missing(&self, missing: bool) {
        if let Ok(mut guard) = self.vault_missing.write() {
            *guard = missing;
        }
    }

    /// Returns true if `target` is inside `app_data_dir` or points to the active vault file
    /// (or its SQLite journal/WAL sidecars). Walks up existing ancestors so non-existent nested
    /// paths under `app_data_dir` are also caught.
    pub fn is_protected_vault_path(&self, target: &Path) -> bool {
        let canon_target = std::fs::canonicalize(target).ok();
        let canon_nearest_ancestor = if canon_target.is_some() {
            canon_target.clone()
        } else {
            let mut cursor = target.parent();
            let mut found = None;
            while let Some(dir) = cursor {
                if let Ok(c) = std::fs::canonicalize(dir) {
                    found = Some(c);
                    break;
                }
                cursor = dir.parent();
            }
            found
        };

        if let Ok(canon_app) = std::fs::canonicalize(&self.app_data_dir) {
            if let Some(ref ct) = canon_nearest_ancestor {
                if ct.starts_with(&canon_app) {
                    return true;
                }
            }
        }

        let active = self.active_vault_path();
        let mut protected_candidates = vec![active.clone()];
        let active_str = active.to_string_lossy();
        for suffix in ["-wal", "-shm", "-journal"] {
            protected_candidates.push(PathBuf::from(format!("{active_str}{suffix}")));
        }

        for candidate in &protected_candidates {
            if let (Some(ref ct), Ok(cc)) = (&canon_target, std::fs::canonicalize(candidate)) {
                if ct == &cc {
                    return true;
                }
            }
            if target == candidate.as_path() {
                return true;
            }
        }

        false
    }

    /// Returns true if deleting `target` recursively as a directory would delete `app_data_dir`
    /// or the active vault file.
    pub fn is_ancestor_of_protected_vault(&self, target: &Path) -> bool {
        let Ok(canon_target) = std::fs::canonicalize(target) else {
            return false;
        };
        if let Ok(canon_app) = std::fs::canonicalize(&self.app_data_dir) {
            if canon_app.starts_with(&canon_target) {
                return true;
            }
        }
        if let Ok(canon_active) = std::fs::canonicalize(self.active_vault_path()) {
            if canon_active.starts_with(&canon_target) {
                return true;
            }
        }
        false
    }

    /// Starts a new connection attempt for `tab_id` and returns its unique generation token.
    pub fn begin_tab_connect(&self, tab_id: &str) -> u64 {
        let mut map = self.tab_generations.lock().unwrap_or_else(|e| e.into_inner());
        let next = map.get(tab_id).copied().unwrap_or(0).wrapping_add(1);
        map.insert(tab_id.to_string(), next);
        next
    }

    /// Invalidates any in-flight connection handshake for `tab_id`.
    pub fn invalidate_tab(&self, tab_id: &str) {
        let mut map = self.tab_generations.lock().unwrap_or_else(|e| e.into_inner());
        let next = map.get(tab_id).copied().unwrap_or(0).wrapping_add(1);
        map.insert(tab_id.to_string(), next);
    }

    /// Returns true only if `gen` is still the active connection generation for `tab_id`.
    pub fn is_tab_generation_current(&self, tab_id: &str, gen: u64) -> bool {
        let map = self.tab_generations.lock().unwrap_or_else(|e| e.into_inner());
        map.get(tab_id).copied() == Some(gen)
    }

    pub async fn stop_external_edits_for_tab(&self, tab_id: &str) {
        let mut map = self.external_edits.write().await;
        let matching_ids: Vec<String> = map
            .iter()
            .filter(|(_, h)| h.tab_id == tab_id)
            .map(|(id, _)| id.clone())
            .collect();
        for id in matching_ids {
            if let Some(handle) = map.remove(&id) {
                handle.stop_and_cleanup();
            }
        }
    }

    /// Gracefully disconnects all backend resources associated with a single tab
    /// (including its companion `:sftp` sidebar connection if open).
    pub async fn disconnect_tab_resources(&self, app: &AppHandle, tab_id: &str) {
        let sftp_tab_id = format!("{tab_id}:sftp");
        self.invalidate_tab(tab_id);
        self.invalidate_tab(&sftp_tab_id);

        self.stop_external_edits_for_tab(tab_id).await;
        self.stop_external_edits_for_tab(&sftp_tab_id).await;

        self.transfers.cancel_for_tab(app, tab_id);
        self.transfers.cancel_for_tab(app, &sftp_tab_id);

        self.ssh_log_files.write().await.remove(tab_id);
        if let Some(handle) = self.ssh_terminals.write().await.remove(tab_id) {
            let _ = handle.tx.send(SshCommand::Close { silent: true });
        }

        for id in [tab_id, sftp_tab_id.as_str()] {
            if let Some(conn) = self.connections.write().await.remove(id) {
                let _ = tokio::time::timeout(Duration::from_secs(2), async {
                    let mut client = conn.lock().await;
                    let _ = client.disconnect().await;
                })
                .await;
            }
        }
    }

    /// Gracefully cancels transfers and closes all active FTP/SFTP/SSH sessions and log files.
    pub async fn shutdown_all(&self, app: &AppHandle) {
        {
            let mut map = self.tab_generations.lock().unwrap_or_else(|e| e.into_inner());
            for gen in map.values_mut() {
                *gen = gen.wrapping_add(1);
            }
        }

        {
            let mut edits = self.external_edits.write().await;
            for (_, handle) in edits.drain() {
                handle.stop_and_cleanup();
            }
        }

        self.transfers.cancel_all(app);
        self.ssh_log_files.write().await.clear();
        self.detached_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();

        let terminals: Vec<SshTerminalHandle> = self
            .ssh_terminals
            .write()
            .await
            .drain()
            .map(|(_, h)| h)
            .collect();
        for handle in terminals {
            let _ = handle.tx.send(SshCommand::Close { silent: true });
        }

        let clients: Vec<SharedClient> = self
            .connections
            .write()
            .await
            .drain()
            .map(|(_, c)| c)
            .collect();
        for conn in clients {
            let _ = tokio::time::timeout(Duration::from_secs(2), async {
                let mut client = conn.lock().await;
                let _ = client.disconnect().await;
            })
            .await;
        }

        if !self.is_vault_missing() {
            if let Ok(conn) = self.db.lock() {
                db::checkpoint_and_prepare_close(&conn);
            }
        }
    }

    pub fn db_lock(&self) -> AppResult<MutexGuard<'_, Connection>> {
        self.db
            .lock()
            .map_err(|_| AppError::LockPoisoned("DB lock poisoned".into()))
    }

    pub fn get_master_key(&self) -> AppResult<MasterKey> {
        let guard = self
            .master_key
            .read()
            .map_err(|_| AppError::LockPoisoned("Master key lock poisoned".into()))?;
        guard.clone().ok_or(AppError::VaultLocked)
    }

    pub fn set_master_key(&self, key: Option<MasterKey>) -> AppResult<()> {
        let mut guard = self
            .master_key
            .write()
            .map_err(|_| AppError::LockPoisoned("Master key lock poisoned".into()))?;
        *guard = key;
        Ok(())
    }

    pub fn is_unlocked(&self) -> bool {
        self.master_key
            .read()
            .map(|g| g.is_some())
            .unwrap_or(false)
    }

    pub fn resolve_auth(
        &self,
        credential_id: Option<&str>,
        username: Option<&str>,
        password: Option<&str>,
    ) -> AppResult<Option<ResolvedAuth>> {
        if let Some(user) = username {
            return Ok(Some(ResolvedAuth {
                username: user.to_string(),
                auth_type: AuthType::Password,
                password: password.map(|s| s.to_string()),
                private_key: None,
                passphrase: None,
                tls_cert: None,
                tls_key: None,
            }));
        }

        if let Some(cred_id) = credential_id {
            let key = self.get_master_key()?;
            let conn = self.db_lock()?;
            let row = db::get_credential_row(&conn, cred_id)?
                .ok_or_else(|| AppError::NotFound(format!("Credential {cred_id}")))?;
            let plain = crypto::decrypt(&key, &row.encrypted_secret, &row.nonce)?;
            let payload: CredentialSecretPayload = serde_json::from_slice(&plain)?;

            if row.auth_type == AuthType::Password && payload.password.is_none() {
                return Ok(None);
            }

            return Ok(Some(ResolvedAuth {
                username: row.username,
                auth_type: row.auth_type,
                password: payload.password.clone(),
                private_key: payload.private_key.clone(),
                passphrase: payload.passphrase.clone(),
                tls_cert: payload.tls_cert.clone(),
                tls_key: payload.tls_key.clone(),
            }));
        }

        Ok(None)
    }

    pub fn list_known_hosts_for(&self, host: &str, port: u16) -> AppResult<Vec<KnownHost>> {
        let conn = self.db_lock()?;
        let norm_host = host.trim().to_ascii_lowercase();
        Ok(db::list_known_hosts(&conn)?
            .into_iter()
            .filter(|kh| kh.host.trim().to_ascii_lowercase() == norm_host && kh.port == port)
            .collect())
    }

    pub fn record_known_host(
        &self,
        host: &str,
        port: u16,
        key_type: &str,
        fingerprint: &str,
    ) -> AppResult<()> {
        let conn = self.db_lock()?;
        let norm_host = host.trim().to_ascii_lowercase();
        db::upsert_known_host(
            &conn,
            &Uuid::new_v4().to_string(),
            &norm_host,
            port,
            key_type,
            fingerprint,
            &Utc::now().to_rfc3339(),
        )
    }

    pub async fn get_connection(&self, tab_id: &str) -> AppResult<SharedClient> {
        let map = self.connections.read().await;
        map.get(tab_id)
            .cloned()
            .ok_or_else(|| AppError::NotConnected(format!("No active connection for tab {tab_id}")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tab_generation_invalidates_in_flight_connects() {
        let conn = Connection::open_in_memory().unwrap();
        let state = AppState::new(
            conn,
            PathBuf::from("."),
            PathBuf::from("./cd-remote.db"),
            false,
            &AppConfig::default(),
        );

        let g1 = state.begin_tab_connect("tab-1");
        assert!(state.is_tab_generation_current("tab-1", g1));

        // Closing the tab invalidates the in-flight generation
        state.invalidate_tab("tab-1");
        assert!(!state.is_tab_generation_current("tab-1", g1));

        // A concurrent reconnect supersedes the previous attempt
        let g2 = state.begin_tab_connect("tab-1");
        let g3 = state.begin_tab_connect("tab-1");
        assert!(!state.is_tab_generation_current("tab-1", g2));
        assert!(state.is_tab_generation_current("tab-1", g3));
    }
}
