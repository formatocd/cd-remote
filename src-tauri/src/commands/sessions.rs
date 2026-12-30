use chrono::Utc;
use std::collections::HashMap;
use tauri::State;
use uuid::Uuid;

use crate::db;
use crate::error::{AppError, AppResult};
use crate::models::{Folder, FolderInput, Session, SessionInput};
use crate::state::AppState;

// --- Folders ---

#[tauri::command]
pub fn list_folders(state: State<'_, AppState>) -> AppResult<Vec<Folder>> {
    let _ = state.get_master_key()?;
    let conn = state.db_lock()?;
    db::list_folders(&conn)
}

#[tauri::command]
pub fn create_folder(state: State<'_, AppState>, input: FolderInput) -> AppResult<Folder> {
    let _ = state.get_master_key()?;
    let name = input.name.trim().to_string();
    if name.is_empty() {
        return Err(AppError::Validation("Folder name is required".into()));
    }
    let folder = Folder {
        id: Uuid::new_v4().to_string(),
        parent_id: input.parent_id,
        name,
        sort_order: input.sort_order.unwrap_or(0),
        icon_color: input.icon_color,
    };
    let conn = state.db_lock()?;
    db::insert_folder(&conn, &folder)?;
    Ok(folder)
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TreeItemKind {
    Folder,
    Session,
}

fn validate_no_folder_cycle(
    folders: &[Folder],
    folder_id: &str,
    new_parent_id: &str,
) -> AppResult<()> {
    if new_parent_id == folder_id {
        return Err(AppError::Validation(
            "A folder cannot be moved into itself".into(),
        ));
    }
    let parent_map: HashMap<&str, Option<&str>> = folders
        .iter()
        .map(|f| (f.id.as_str(), f.parent_id.as_deref()))
        .collect();
    let mut cursor = Some(new_parent_id);
    while let Some(curr) = cursor {
        if curr == folder_id {
            return Err(AppError::Validation(
                "Cannot move a folder into one of its descendants".into(),
            ));
        }
        cursor = parent_map.get(curr).copied().flatten();
    }
    Ok(())
}

#[tauri::command]
pub fn update_folder(
    state: State<'_, AppState>,
    id: String,
    input: FolderInput,
) -> AppResult<Folder> {
    let _ = state.get_master_key()?;
    let name = input.name.trim().to_string();
    if name.is_empty() {
        return Err(AppError::Validation("Folder name is required".into()));
    }

    let conn = state.db_lock()?;

    // Prevent circular parenting
    if let Some(ref new_parent) = input.parent_id {
        let all = db::list_folders(&conn)?;
        validate_no_folder_cycle(&all, &id, new_parent)?;
    }

    let folder = Folder {
        id,
        parent_id: input.parent_id,
        name,
        sort_order: input.sort_order.unwrap_or(0),
        icon_color: input.icon_color,
    };
    db::update_folder(&conn, &folder)?;
    Ok(folder)
}

#[tauri::command]
pub fn delete_folder(
    state: State<'_, AppState>,
    id: String,
    delete_children: Option<bool>,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let mut conn = state.db_lock()?;
    db::delete_folder(&mut conn, &id, delete_children.unwrap_or(false))
}

// --- Sessions ---

#[tauri::command]
pub fn list_sessions(state: State<'_, AppState>) -> AppResult<Vec<Session>> {
    let _ = state.get_master_key()?;
    let conn = state.db_lock()?;
    db::list_sessions(&conn)
}

#[tauri::command]
pub fn create_session(state: State<'_, AppState>, input: SessionInput) -> AppResult<Session> {
    let _ = state.get_master_key()?;
    let name = input.name.trim().to_string();
    let host = input.host.trim().to_string();
    if name.is_empty() || host.is_empty() {
        return Err(AppError::Validation(
            "Session name and host are required".into(),
        ));
    }

    let session = Session {
        id: Uuid::new_v4().to_string(),
        folder_id: input.folder_id,
        credential_id: input.credential_id,
        name,
        protocol: input.protocol,
        host,
        port: input.port.unwrap_or_else(|| input.protocol.default_port()),
        remote_initial_path: input.remote_initial_path.unwrap_or_default(),
        local_initial_path: input.local_initial_path.unwrap_or_default(),
        passive_mode: input.passive_mode.unwrap_or(true),
        accept_invalid_certs: input.accept_invalid_certs.unwrap_or(false),
        sort_order: input.sort_order.unwrap_or(0),
        icon_color: input.icon_color,
        last_opened_at: None,
        ssh_keepalive_interval_secs: input.ssh_keepalive_interval_secs.map(|v| v.min(3600)),
    };

    let conn = state.db_lock()?;
    db::insert_session(&conn, &session)?;
    Ok(session)
}

#[tauri::command]
pub fn update_session(
    state: State<'_, AppState>,
    id: String,
    input: SessionInput,
) -> AppResult<Session> {
    let _ = state.get_master_key()?;
    let name = input.name.trim().to_string();
    let host = input.host.trim().to_string();
    if name.is_empty() || host.is_empty() {
        return Err(AppError::Validation(
            "Session name and host are required".into(),
        ));
    }

    let conn = state.db_lock()?;
    let existing_last_opened = db::get_session(&conn, &id)?
        .and_then(|s| s.last_opened_at);

    let session = Session {
        id,
        folder_id: input.folder_id,
        credential_id: input.credential_id,
        name,
        protocol: input.protocol,
        host,
        port: input.port.unwrap_or_else(|| input.protocol.default_port()),
        remote_initial_path: input.remote_initial_path.unwrap_or_default(),
        local_initial_path: input.local_initial_path.unwrap_or_default(),
        passive_mode: input.passive_mode.unwrap_or(true),
        accept_invalid_certs: input.accept_invalid_certs.unwrap_or(false),
        sort_order: input.sort_order.unwrap_or(0),
        icon_color: input.icon_color,
        last_opened_at: existing_last_opened,
        ssh_keepalive_interval_secs: input.ssh_keepalive_interval_secs.map(|v| v.min(3600)),
    };

    db::update_session(&conn, &session)?;
    Ok(session)
}

#[tauri::command]
pub fn delete_session(state: State<'_, AppState>, id: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let conn = state.db_lock()?;
    db::delete_session(&conn, &id)
}

#[tauri::command]
pub fn mark_session_opened(state: State<'_, AppState>, id: String) -> AppResult<String> {
    let _ = state.get_master_key()?;
    let now = Utc::now().to_rfc3339();
    let conn = state.db_lock()?;
    db::touch_session_last_opened(&conn, &id, &now)?;
    Ok(now)
}

#[tauri::command]
pub fn reorder_tree_items(
    state: State<'_, AppState>,
    kind: TreeItemKind,
    parent_id: Option<String>,
    ordered_ids: Vec<String>,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let mut conn = state.db_lock()?;

    if matches!(kind, TreeItemKind::Folder) {
        if let Some(ref new_parent) = parent_id {
            let all = db::list_folders(&conn)?;
            for id in &ordered_ids {
                validate_no_folder_cycle(&all, id, new_parent)?;
            }
        }
    }

    let tx = conn.transaction()?;
    match kind {
        TreeItemKind::Folder => {
            for (idx, id) in ordered_ids.iter().enumerate() {
                tx.execute(
                    "UPDATE folders SET parent_id = ?1, sort_order = ?2 WHERE id = ?3",
                    rusqlite::params![parent_id, idx as i64, id],
                )?;
            }
        }
        TreeItemKind::Session => {
            for (idx, id) in ordered_ids.iter().enumerate() {
                tx.execute(
                    "UPDATE sessions SET folder_id = ?1, sort_order = ?2 WHERE id = ?3",
                    rusqlite::params![parent_id, idx as i64, id],
                )?;
            }
        }
    }
    tx.commit()?;
    Ok(())
}

// --- Bulk Transactional Tree Operations ---

fn bulk_move_tree_items_in_db(
    conn: &mut rusqlite::Connection,
    folder_ids: &[String],
    session_ids: &[String],
    target_folder_id: Option<&str>,
) -> AppResult<()> {
    if folder_ids.is_empty() && session_ids.is_empty() {
        return Ok(());
    }

    if let Some(target_id) = target_folder_id {
        let all = db::list_folders(conn)?;
        if !all.iter().any(|f| f.id == target_id) {
            return Err(AppError::NotFound(format!("Folder {target_id}")));
        }
        for fid in folder_ids {
            validate_no_folder_cycle(&all, fid, target_id)?;
        }
    }

    let tx = conn.transaction()?;

    if !folder_ids.is_empty() {
        let max_order: i64 = match target_folder_id {
            Some(tid) => tx.query_row(
                "SELECT COALESCE(MAX(sort_order), -1) FROM folders WHERE parent_id = ?1",
                rusqlite::params![tid],
                |row| row.get(0),
            )?,
            None => tx.query_row(
                "SELECT COALESCE(MAX(sort_order), -1) FROM folders WHERE parent_id IS NULL",
                [],
                |row| row.get(0),
            )?,
        };
        for (i, fid) in folder_ids.iter().enumerate() {
            tx.execute(
                "UPDATE folders SET parent_id = ?1, sort_order = ?2 WHERE id = ?3",
                rusqlite::params![target_folder_id, max_order + 1 + i as i64, fid],
            )?;
        }
    }

    if !session_ids.is_empty() {
        let max_order: i64 = match target_folder_id {
            Some(tid) => tx.query_row(
                "SELECT COALESCE(MAX(sort_order), -1) FROM sessions WHERE folder_id = ?1",
                rusqlite::params![tid],
                |row| row.get(0),
            )?,
            None => tx.query_row(
                "SELECT COALESCE(MAX(sort_order), -1) FROM sessions WHERE folder_id IS NULL",
                [],
                |row| row.get(0),
            )?,
        };
        for (i, sid) in session_ids.iter().enumerate() {
            tx.execute(
                "UPDATE sessions SET folder_id = ?1, sort_order = ?2 WHERE id = ?3",
                rusqlite::params![target_folder_id, max_order + 1 + i as i64, sid],
            )?;
        }
    }

    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn bulk_move_tree_items(
    state: State<'_, AppState>,
    folder_ids: Vec<String>,
    session_ids: Vec<String>,
    target_folder_id: Option<String>,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let mut conn = state.db_lock()?;
    bulk_move_tree_items_in_db(
        &mut conn,
        &folder_ids,
        &session_ids,
        target_folder_id.as_deref(),
    )
}

fn bulk_clone_sessions_in_db(
    conn: &mut rusqlite::Connection,
    session_ids: &[String],
    copy_suffix: &str,
) -> AppResult<Vec<Session>> {
    if session_ids.is_empty() {
        return Ok(Vec::new());
    }

    let suffix = copy_suffix.trim();
    let suffix = if suffix.is_empty() { "copy" } else { suffix };

    let tx = conn.transaction()?;
    let mut cloned = Vec::with_capacity(session_ids.len());

    for sid in session_ids {
        let Some(orig) = db::get_session(&tx, sid)? else {
            continue;
        };

        // If the session uses a private (non-reusable) credential, clone that credential row
        // so deleting the clone later will not remove the original session's credential.
        let new_credential_id = if let Some(ref cid) = orig.credential_id {
            if let Some(cred_row) = db::get_credential_row(&tx, cid)? {
                if !cred_row.reusable {
                    let new_cid = Uuid::new_v4().to_string();
                    let now = Utc::now().to_rfc3339();
                    let cloned_cred = crate::models::CredentialRow {
                        id: new_cid.clone(),
                        name: cred_row.name,
                        username: cred_row.username,
                        auth_type: cred_row.auth_type,
                        encrypted_secret: cred_row.encrypted_secret,
                        nonce: cred_row.nonce,
                        has_passphrase: cred_row.has_passphrase,
                        reusable: false,
                        created_at: now.clone(),
                        updated_at: now,
                    };
                    db::insert_credential(&tx, &cloned_cred)?;
                    Some(new_cid)
                } else {
                    orig.credential_id.clone()
                }
            } else {
                orig.credential_id.clone()
            }
        } else {
            None
        };

        let new_session = Session {
            id: Uuid::new_v4().to_string(),
            folder_id: orig.folder_id.clone(),
            credential_id: new_credential_id,
            name: format!("{} ({suffix})", orig.name),
            protocol: orig.protocol,
            host: orig.host.clone(),
            port: orig.port,
            remote_initial_path: orig.remote_initial_path.clone(),
            local_initial_path: orig.local_initial_path.clone(),
            passive_mode: orig.passive_mode,
            accept_invalid_certs: orig.accept_invalid_certs,
            sort_order: orig.sort_order + 1,
            icon_color: orig.icon_color.clone(),
            last_opened_at: None,
            ssh_keepalive_interval_secs: orig.ssh_keepalive_interval_secs,
        };
        db::insert_session(&tx, &new_session)?;
        cloned.push(new_session);
    }

    tx.commit()?;
    Ok(cloned)
}

#[tauri::command]
pub fn bulk_clone_sessions(
    state: State<'_, AppState>,
    session_ids: Vec<String>,
    copy_suffix: Option<String>,
) -> AppResult<Vec<Session>> {
    let _ = state.get_master_key()?;
    let mut conn = state.db_lock()?;
    bulk_clone_sessions_in_db(&mut conn, &session_ids, copy_suffix.as_deref().unwrap_or("copy"))
}

fn bulk_delete_tree_items_in_db(
    conn: &mut rusqlite::Connection,
    folder_ids: &[String],
    session_ids: &[String],
    delete_children: bool,
) -> AppResult<()> {
    if folder_ids.is_empty() && session_ids.is_empty() {
        return Ok(());
    }

    let all_folders = db::list_folders(conn)?;
    let parent_map: HashMap<String, Option<String>> = all_folders
        .iter()
        .map(|f| (f.id.clone(), f.parent_id.clone()))
        .collect();
    let folder_delete_set: std::collections::HashSet<&str> =
        folder_ids.iter().map(String::as_str).collect();

    let tx = conn.transaction()?;

    // 1. Delete explicitly selected sessions (and their private credentials)
    for sid in session_ids {
        let cred_id: Option<String> = tx
            .query_row(
                "SELECT credential_id FROM sessions WHERE id = ?1",
                rusqlite::params![sid],
                |row| row.get::<_, Option<String>>(0),
            )
            .ok()
            .flatten();
        tx.execute("DELETE FROM sessions WHERE id = ?1", rusqlite::params![sid])?;
        if let Some(cid) = cred_id {
            let _ = tx.execute(
                "DELETE FROM credentials WHERE id = ?1 AND reusable = 0",
                rusqlite::params![cid],
            );
        }
    }

    // 2. Delete selected folders
    if delete_children {
        let mut to_delete: Vec<String> = folder_ids.to_vec();
        let mut seen: std::collections::HashSet<String> = to_delete.iter().cloned().collect();
        let mut idx = 0;
        while idx < to_delete.len() {
            let current = to_delete[idx].clone();
            for f in &all_folders {
                if f.parent_id.as_deref() == Some(current.as_str()) && seen.insert(f.id.clone()) {
                    to_delete.push(f.id.clone());
                }
            }
            idx += 1;
        }

        for fid in &to_delete {
            let mut stmt =
                tx.prepare("SELECT id, credential_id FROM sessions WHERE folder_id = ?1")?;
            let sess_rows: Vec<(String, Option<String>)> = stmt
                .query_map(rusqlite::params![fid], |row| Ok((row.get(0)?, row.get(1)?)))?
                .collect::<Result<Vec<_>, _>>()?;
            drop(stmt);

            for (sid, cid) in sess_rows {
                tx.execute("DELETE FROM sessions WHERE id = ?1", rusqlite::params![sid])?;
                if let Some(cred_id) = cid {
                    let _ = tx.execute(
                        "DELETE FROM credentials WHERE id = ?1 AND reusable = 0",
                        rusqlite::params![cred_id],
                    );
                }
            }
        }

        for fid in folder_ids {
            tx.execute("DELETE FROM folders WHERE id = ?1", rusqlite::params![fid])?;
        }
    } else {
        for fid in folder_ids {
            // Find nearest ancestor that is NOT also being deleted
            let mut target_parent = parent_map.get(fid).cloned().flatten();
            while let Some(ref pid) = target_parent {
                if folder_delete_set.contains(pid.as_str()) {
                    target_parent = parent_map.get(pid).cloned().flatten();
                } else {
                    break;
                }
            }
            tx.execute(
                "UPDATE folders SET parent_id = ?2 WHERE parent_id = ?1",
                rusqlite::params![fid, target_parent],
            )?;
            tx.execute(
                "UPDATE sessions SET folder_id = ?2 WHERE folder_id = ?1",
                rusqlite::params![fid, target_parent],
            )?;
        }
        for fid in folder_ids {
            tx.execute("DELETE FROM folders WHERE id = ?1", rusqlite::params![fid])?;
        }
    }

    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn bulk_delete_tree_items(
    state: State<'_, AppState>,
    folder_ids: Vec<String>,
    session_ids: Vec<String>,
    delete_children: Option<bool>,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let mut conn = state.db_lock()?;
    bulk_delete_tree_items_in_db(
        &mut conn,
        &folder_ids,
        &session_ids,
        delete_children.unwrap_or(false),
    )
}

fn bulk_update_icon_color_in_db(
    conn: &mut rusqlite::Connection,
    folder_ids: &[String],
    session_ids: &[String],
    icon_color: Option<&str>,
) -> AppResult<()> {
    if folder_ids.is_empty() && session_ids.is_empty() {
        return Ok(());
    }
    let tx = conn.transaction()?;
    for fid in folder_ids {
        tx.execute(
            "UPDATE folders SET icon_color = ?1 WHERE id = ?2",
            rusqlite::params![icon_color, fid],
        )?;
    }
    for sid in session_ids {
        tx.execute(
            "UPDATE sessions SET icon_color = ?1 WHERE id = ?2",
            rusqlite::params![icon_color, sid],
        )?;
    }
    tx.commit()?;
    Ok(())
}

#[tauri::command]
pub fn bulk_update_icon_color(
    state: State<'_, AppState>,
    folder_ids: Vec<String>,
    session_ids: Vec<String>,
    icon_color: Option<String>,
) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let mut conn = state.db_lock()?;
    bulk_update_icon_color_in_db(&mut conn, &folder_ids, &session_ids, icon_color.as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::Protocol;

    fn folder(id: &str, parent_id: Option<&str>) -> Folder {
        Folder {
            id: id.to_string(),
            parent_id: parent_id.map(str::to_string),
            name: id.to_string(),
            sort_order: 0,
            icon_color: None,
        }
    }

    fn setup_test_db() -> rusqlite::Connection {
        let dir = std::env::temp_dir().join(format!("cd_remote_sess_test_{}", Uuid::new_v4()));
        let db_path = dir.join("test.db");
        let conn = db::init_db(&db_path).expect("init_db");
        let _ = std::fs::remove_dir_all(&dir);
        conn
    }

    fn make_session(id: &str, folder_id: Option<&str>, name: &str) -> Session {
        Session {
            id: id.to_string(),
            folder_id: folder_id.map(str::to_string),
            credential_id: None,
            name: name.to_string(),
            protocol: Protocol::Ssh,
            host: "10.0.0.1".to_string(),
            port: 22,
            remote_initial_path: String::new(),
            local_initial_path: String::new(),
            passive_mode: true,
            accept_invalid_certs: false,
            sort_order: 0,
            icon_color: None,
            last_opened_at: None,
            ssh_keepalive_interval_secs: None,
        }
    }

    #[test]
    fn validate_no_folder_cycle_rejects_self_and_descendants() {
        let folders = vec![
            folder("root", None),
            folder("child", Some("root")),
            folder("grandchild", Some("child")),
            folder("sibling", None),
        ];
        assert!(validate_no_folder_cycle(&folders, "root", "root").is_err());
        assert!(validate_no_folder_cycle(&folders, "root", "child").is_err());
        assert!(validate_no_folder_cycle(&folders, "root", "grandchild").is_err());
        assert!(validate_no_folder_cycle(&folders, "child", "sibling").is_ok());
    }

    #[test]
    fn bulk_move_clone_color_and_delete_work_transactionally() {
        let mut conn = setup_test_db();
        db::insert_folder(&conn, &folder("f1", None)).unwrap();
        db::insert_folder(&conn, &folder("f2", Some("f1"))).unwrap();
        db::insert_folder(&conn, &folder("f3", None)).unwrap();
        db::insert_session(&conn, &make_session("s1", Some("f1"), "Alpha")).unwrap();
        db::insert_session(&conn, &make_session("s2", None, "Beta")).unwrap();

        // Cycle rejected
        assert!(bulk_move_tree_items_in_db(
            &mut conn,
            &["f1".to_string()],
            &[],
            Some("f2")
        )
        .is_err());

        // Move s1 and s2 into f3
        bulk_move_tree_items_in_db(
            &mut conn,
            &[],
            &["s1".to_string(), "s2".to_string()],
            Some("f3"),
        )
        .unwrap();
        assert_eq!(
            db::get_session(&conn, "s1").unwrap().unwrap().folder_id.as_deref(),
            Some("f3")
        );
        assert_eq!(
            db::get_session(&conn, "s2").unwrap().unwrap().folder_id.as_deref(),
            Some("f3")
        );

        // Bulk clone
        let cloned =
            bulk_clone_sessions_in_db(&mut conn, &["s1".to_string(), "s2".to_string()], "copy")
                .unwrap();
        assert_eq!(cloned.len(), 2);
        assert_eq!(cloned[0].name, "Alpha (copy)");
        assert_eq!(cloned[1].name, "Beta (copy)");

        // Bulk icon color
        bulk_update_icon_color_in_db(
            &mut conn,
            &["f3".to_string()],
            &["s1".to_string()],
            Some("#10b981"),
        )
        .unwrap();
        assert_eq!(
            db::get_session(&conn, "s1").unwrap().unwrap().icon_color.as_deref(),
            Some("#10b981")
        );

        // Bulk delete with cascade on f3 removes all 4 sessions inside f3
        bulk_delete_tree_items_in_db(&mut conn, &["f3".to_string()], &[], true).unwrap();
        assert!(db::list_sessions(&conn).unwrap().is_empty());
    }

    #[test]
    fn bulk_clone_duplicates_private_credential_independently() {
        let mut conn = setup_test_db();
        let now = Utc::now().to_rfc3339();
        db::insert_credential(
            &conn,
            &crate::models::CredentialRow {
                id: "priv-1".into(),
                name: "[session] Alpha".into(),
                username: "deploy".into(),
                auth_type: crate::models::AuthType::Password,
                encrypted_secret: vec![1, 2, 3],
                nonce: vec![4, 5, 6],
                has_passphrase: false,
                reusable: false,
                created_at: now.clone(),
                updated_at: now,
            },
        )
        .unwrap();
        let mut s = make_session("s-priv", None, "Alpha");
        s.credential_id = Some("priv-1".into());
        db::insert_session(&conn, &s).unwrap();

        let cloned =
            bulk_clone_sessions_in_db(&mut conn, &["s-priv".to_string()], "copy").unwrap();
        assert_eq!(cloned.len(), 1);
        let cloned_cid = cloned[0]
            .credential_id
            .as_deref()
            .expect("cloned private credential id");
        assert_ne!(cloned_cid, "priv-1");

        // Deleting the clone must not remove the original session's private credential
        db::delete_session(&conn, &cloned[0].id).unwrap();
        assert!(db::get_credential_row(&conn, "priv-1").unwrap().is_some());
        assert!(db::get_credential_row(&conn, cloned_cid).unwrap().is_none());
    }
}
