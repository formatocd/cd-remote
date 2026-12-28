use std::path::PathBuf;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::state::AppState;

#[tauri::command]
pub async fn detach_tab_to_window(
    app: AppHandle,
    state: State<'_, AppState>,
    tab_id: String,
    title: String,
    payload: serde_json::Value,
) -> AppResult<String> {
    let _ = state.get_master_key()?;

    let label = format!("detached-{}", Uuid::new_v4().simple());
    {
        let mut map = state
            .detached_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        map.insert(label.clone(), payload);
    }
    {
        let mut tab_map = state
            .detached_window_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        tab_map.insert(label.clone(), tab_id);
    }

    let url = WebviewUrl::App(PathBuf::from(format!("index.html?detached={label}")));
    let clean_title = title.trim();
    let window_title = if clean_title.is_empty() {
        "CD Remote".to_string()
    } else {
        format!("{clean_title} — CD Remote")
    };

    let build_res = WebviewWindowBuilder::new(&app, &label, url)
        .title(window_title)
        .inner_size(1100.0, 720.0)
        .min_inner_size(760.0, 480.0)
        .resizable(true)
        .build();

    if let Err(err) = build_res {
        state
            .detached_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&label);
        state
            .detached_window_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&label);
        return Err(AppError::Protocol(format!(
            "Failed to open detached window: {err}"
        )));
    }

    Ok(label)
}

fn validate_detached_label(window_label: &str) -> AppResult<()> {
    if !window_label.starts_with("detached-") || window_label.len() > 64 {
        return Err(AppError::Validation("Invalid detached window label".into()));
    }
    Ok(())
}

#[tauri::command]
pub fn take_detached_tab_payload(
    state: State<'_, AppState>,
    window_label: String,
) -> AppResult<Option<serde_json::Value>> {
    let _ = state.get_master_key()?;
    validate_detached_label(&window_label)?;
    let mut map = state
        .detached_tabs
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    Ok(map.remove(&window_label))
}

#[tauri::command]
pub async fn reattach_tab_to_main(
    app: AppHandle,
    state: State<'_, AppState>,
    window_label: String,
    payload: serde_json::Value,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    validate_detached_label(&window_label)?;
    {
        let mut reattaching = state
            .reattaching_windows
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        reattaching.insert(window_label.clone());
    }
    {
        state
            .detached_window_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&window_label);
        state
            .detached_tabs
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&window_label);
    }

    let _ = app.emit_to("main", "tab-reattached", payload);

    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }

    if let Some(win) = app.get_webview_window(&window_label) {
        let _ = win.close();
    }

    Ok(())
}

#[tauri::command]
pub async fn close_detached_window(
    app: AppHandle,
    window_label: String,
) -> AppResult<()> {
    validate_detached_label(&window_label)?;
    if let Some(win) = app.get_webview_window(&window_label) {
        let _ = win.close();
    }
    Ok(())
}
