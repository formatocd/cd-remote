use std::path::Path;
use tauri::{AppHandle, State};

use crate::error::{AppError, AppResult};
use crate::models::{ConflictAction, EnqueueTransferRequest, TransferDirection, TransferItem};
use crate::state::AppState;

#[tauri::command]
pub async fn enqueue_transfers(
    app: AppHandle,
    state: State<'_, AppState>,
    request: EnqueueTransferRequest,
) -> AppResult<Vec<TransferItem>> {
    let _ = state.get_master_key()?;
    if request.direction == TransferDirection::Download {
        for entry in &request.items {
            if state.is_protected_vault_path(Path::new(&entry.local_path)) {
                return Err(AppError::Validation(
                    "Refusing to download files into application vault or data directory".into(),
                ));
            }
        }
    } else if request.direction == TransferDirection::Upload && request.delete_source {
        for entry in &request.items {
            let target = crate::commands::local_fs::validate_deletable_path(&entry.local_path)?;
            if state.is_protected_vault_path(target)
                || state.is_ancestor_of_protected_vault(target)
            {
                return Err(AppError::Validation(
                    "Refusing to move or delete files inside application vault or data directory"
                        .into(),
                ));
            }
        }
    }
    state
        .transfers
        .enqueue(app, state.connections.clone(), request)
        .await
}

#[tauri::command]
pub fn list_transfers(state: State<'_, AppState>) -> AppResult<Vec<TransferItem>> {
    let _ = state.get_master_key()?;
    Ok(state.transfers.list())
}

#[tauri::command]
pub fn pause_transfer(app: AppHandle, state: State<'_, AppState>, id: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.pause(&app, &id);
    Ok(())
}

#[tauri::command]
pub fn resume_transfer(app: AppHandle, state: State<'_, AppState>, id: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state
        .transfers
        .resume(app, state.connections.clone(), &id);
    Ok(())
}

#[tauri::command]
pub fn retry_transfer(app: AppHandle, state: State<'_, AppState>, id: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.retry(app, state.connections.clone(), &id);
    Ok(())
}

#[tauri::command]
pub fn cancel_transfer(app: AppHandle, state: State<'_, AppState>, id: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.cancel(&app, &id);
    Ok(())
}

#[tauri::command]
pub fn pause_all_transfers(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.pause_all(&app);
    Ok(())
}

#[tauri::command]
pub fn resume_all_transfers(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.resume_all(app, state.connections.clone());
    Ok(())
}

#[tauri::command]
pub fn cancel_all_transfers(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.cancel_all(&app);
    Ok(())
}

#[tauri::command]
pub fn clear_completed_transfers(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.clear_completed(&app);
    Ok(())
}

#[tauri::command]
pub fn remove_transfers(
    app: AppHandle,
    state: State<'_, AppState>,
    ids: Vec<String>,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state.transfers.remove(&app, &ids);
    Ok(())
}

#[tauri::command]
pub fn resolve_transfer_conflict(
    state: State<'_, AppState>,
    transfer_id: String,
    action: ConflictAction,
    apply_to_all: bool,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    state
        .transfers
        .resolve_conflict(&transfer_id, action, apply_to_all);
    Ok(())
}
