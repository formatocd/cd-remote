use chrono::{DateTime, Utc};
use std::fs;
use std::path::Path;
use tauri::State;

use crate::error::{AppError, AppResult};
use crate::models::FileEntry;
use crate::protocols::sort_entries;
use crate::state::AppState;

#[tauri::command]
pub fn get_default_local_dir(state: State<'_, AppState>) -> AppResult<String> {
    let _ = state.get_master_key()?;
    let dir = dirs::home_dir()
        .or_else(|| std::env::current_dir().ok())
        .unwrap_or_else(|| std::path::PathBuf::from("/"));
    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn local_list_roots(state: State<'_, AppState>) -> AppResult<Vec<String>> {
    let _ = state.get_master_key()?;
    #[cfg(windows)]
    {
        let mut roots = Vec::new();
        for letter in b'A'..=b'Z' {
            let root = format!("{}:\\", letter as char);
            if Path::new(&root).exists() {
                roots.push(root);
            }
        }
        if roots.is_empty() {
            roots.push("C:\\".to_string());
        }
        Ok(roots)
    }
    #[cfg(not(windows))]
    {
        Ok(vec!["/".to_string()])
    }
}

#[tauri::command]
pub fn local_list_dir(state: State<'_, AppState>, path: String) -> AppResult<Vec<FileEntry>> {
    let _ = state.get_master_key()?;
    let trimmed = path.trim();
    #[cfg(windows)]
    let normalized = if trimmed.starts_with("//") {
        trimmed.replace('/', "\\")
    } else {
        trimmed.to_string()
    };
    #[cfg(not(windows))]
    let normalized = trimmed.to_string();

    let target = Path::new(&normalized);
    if !target.exists() {
        return Err(AppError::NotFound(format!("Local path not found: {normalized}")));
    }

    let read_dir = fs::read_dir(target)?;
    let mut entries = Vec::new();

    for entry_res in read_dir {
        let Ok(entry) = entry_res else { continue };
        let entry_path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let symlink_meta = fs::symlink_metadata(&entry_path).ok();
        let is_symlink = symlink_meta
            .as_ref()
            .map(|m| m.file_type().is_symlink())
            .unwrap_or(false);
        let is_dir = meta.is_dir();
        let size = if is_dir { 0 } else { meta.len() };
        let modified = meta.modified().ok().map(|st| {
            let dt: DateTime<Utc> = st.into();
            dt.to_rfc3339()
        });

        #[cfg(unix)]
        let (permissions, mode) = {
            use std::os::unix::fs::PermissionsExt;
            let m = meta.permissions().mode() & 0o7777;
            (
                Some(crate::protocols::format_posix_permissions(
                    m, is_dir, is_symlink,
                )),
                Some(m),
            )
        };
        #[cfg(not(unix))]
        let (permissions, mode) = (
            Some(if meta.permissions().readonly() {
                "r--".to_string()
            } else {
                "rw-".to_string()
            }),
            None,
        );

        #[cfg(windows)]
        let is_hidden = {
            use std::os::windows::fs::MetadataExt;
            const FILE_ATTRIBUTE_HIDDEN: u32 = 0x2;
            let attrs = symlink_meta
                .as_ref()
                .map(|m| m.file_attributes())
                .unwrap_or_else(|| meta.file_attributes());
            name.starts_with('.') || (attrs & FILE_ATTRIBUTE_HIDDEN) != 0
        };
        #[cfg(not(windows))]
        let is_hidden = name.starts_with('.');

        entries.push(FileEntry {
            name,
            path: entry_path.to_string_lossy().to_string(),
            is_dir,
            is_symlink,
            is_hidden,
            size,
            modified,
            permissions,
            mode,
            owner: None,
        });
    }

    sort_entries(&mut entries);
    Ok(entries)
}

#[tauri::command]
pub fn local_mkdir(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Path cannot be empty".into()));
    }
    if is_inside_app_data(&state.app_data_dir, Path::new(trimmed)) {
        return Err(AppError::Validation(
            "Refusing to create directory inside application vault directory".into(),
        ));
    }
    fs::create_dir_all(trimmed)?;
    Ok(())
}

#[tauri::command]
pub fn local_create_file(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Path cannot be empty".into()));
    }
    let target = Path::new(trimmed);
    if is_inside_app_data(&state.app_data_dir, target) {
        return Err(AppError::Validation(
            "Refusing to create files inside application vault directory".into(),
        ));
    }
    fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(target)?;
    Ok(())
}

fn is_inside_app_data(app_data_dir: &Path, target: &Path) -> bool {
    let Ok(canon_app) = fs::canonicalize(app_data_dir) else {
        return false;
    };
    if let Ok(canon_target) = fs::canonicalize(target) {
        return canon_target.starts_with(&canon_app);
    }
    if let Some(parent) = target.parent() {
        if let Ok(canon_parent) = fs::canonicalize(parent) {
            return canon_parent.starts_with(&canon_app);
        }
    }
    false
}

#[tauri::command]
pub fn local_rename(state: State<'_, AppState>, from: String, to: String) -> AppResult<()> {
    let _ = state.get_master_key()?;
    if from.trim().is_empty() || to.trim().is_empty() {
        return Err(AppError::Validation("Rename paths cannot be empty".into()));
    }
    if is_inside_app_data(&state.app_data_dir, Path::new(&from))
        || is_inside_app_data(&state.app_data_dir, Path::new(&to))
    {
        return Err(AppError::Validation(
            "Refusing to modify files inside application vault directory".into(),
        ));
    }
    fs::rename(&from, &to)?;
    Ok(())
}

fn validate_deletable_path(path: &str) -> AppResult<&Path> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Path cannot be empty".into()));
    }
    let normalized = trimmed.replace('\\', "/");
    // Reject Windows extended-length prefix roots (e.g. \\?\C:\ or \\?\UNC\server\share) and traversal
    let without_ext_prefix = normalized
        .strip_prefix("//?/")
        .or_else(|| normalized.strip_prefix("//./"))
        .unwrap_or(&normalized);
    if without_ext_prefix.split('/').any(|seg| seg == ".." || seg == ".") {
        return Err(AppError::Validation(
            "Refusing to delete path containing relative segments ('.' or '..')".into(),
        ));
    }
    let stripped = without_ext_prefix.trim_end_matches('/');
    // Reject POSIX root "/", Windows drive roots "C:", "C:/", or UNC root "//server" / "//server/share"
    if stripped.is_empty() {
        return Err(AppError::Validation("Refusing to delete root path".into()));
    }
    if stripped.len() == 2 && stripped.as_bytes()[0].is_ascii_alphabetic() && stripped.as_bytes()[1] == b':' {
        return Err(AppError::Validation("Refusing to delete drive root".into()));
    }
    // Check \\?\UNC\server\share root
    if let Some(unc_rest) = without_ext_prefix
        .strip_prefix("UNC/")
        .or_else(|| without_ext_prefix.strip_prefix("unc/"))
    {
        let parts: Vec<&str> = unc_rest.split('/').filter(|s| !s.is_empty()).collect();
        if parts.len() <= 2 {
            return Err(AppError::Validation("Refusing to delete network share root".into()));
        }
    }
    if normalized.starts_with("//") && !normalized.starts_with("//?/") && !normalized.starts_with("//./") {
        let parts: Vec<&str> = normalized.trim_start_matches('/').split('/').filter(|s| !s.is_empty()).collect();
        if parts.len() <= 2 {
            return Err(AppError::Validation("Refusing to delete network share root".into()));
        }
    }
    // Require an absolute path (POSIX /... or Windows X:/... or UNC //...)
    let is_abs = normalized.starts_with('/')
        || (without_ext_prefix.len() >= 3
            && without_ext_prefix.as_bytes()[0].is_ascii_alphabetic()
            && without_ext_prefix.as_bytes()[1] == b':'
            && without_ext_prefix.as_bytes()[2] == b'/');
    if !is_abs {
        return Err(AppError::Validation("Refusing to delete relative path".into()));
    }
    Ok(Path::new(trimmed))
}

#[tauri::command]
pub fn local_delete(state: State<'_, AppState>, path: String, is_dir: bool) -> AppResult<()> {
    let _ = state.get_master_key()?;
    let target = validate_deletable_path(&path)?;
    if is_inside_app_data(&state.app_data_dir, target) {
        return Err(AppError::Validation(
            "Refusing to delete files inside application vault directory".into(),
        ));
    }
    if is_dir {
        fs::remove_dir_all(target)?;
    } else {
        fs::remove_file(target)?;
    }
    Ok(())
}

#[tauri::command]
pub fn local_stat(state: State<'_, AppState>, path: String) -> AppResult<FileEntry> {
    let _ = state.get_master_key()?;
    let target = Path::new(&path);
    let meta = fs::metadata(target)?;
    let is_dir = meta.is_dir();
    let modified = meta.modified().ok().map(|st| {
        let dt: DateTime<Utc> = st.into();
        dt.to_rfc3339()
    });
    let name = target
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path.clone());

    #[cfg(windows)]
    let is_hidden = {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_HIDDEN: u32 = 0x2;
        name.starts_with('.') || (meta.file_attributes() & FILE_ATTRIBUTE_HIDDEN) != 0
    };
    #[cfg(not(windows))]
    let is_hidden = name.starts_with('.');

    Ok(FileEntry {
        name,
        path,
        is_dir,
        is_symlink: false,
        is_hidden,
        size: if is_dir { 0 } else { meta.len() },
        modified,
        permissions: Some(if meta.permissions().readonly() {
            "r--".to_string()
        } else {
            "rw-".to_string()
        }),
        mode: None,
        owner: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validate_deletable_path_rejects_empty_and_roots() {
        for forbidden in [
            "",
            "   ",
            "/",
            "///",
            "C:",
            "C:\\",
            "C:/",
            "\\\\?\\C:\\",
            "C:\\Users\\..",
            "/tmp/..",
            "\\\\server\\share",
            "//server/share/",
            ".",
            "relative/path",
            "\\\\?\\UNC\\server\\share",
        ] {
            assert!(
                validate_deletable_path(forbidden).is_err(),
                "expected rejection for {forbidden:?}"
            );
        }
    }

    #[test]
    fn validate_deletable_path_accepts_regular_paths() {
        assert!(validate_deletable_path("/tmp/demo.txt").is_ok());
        assert!(validate_deletable_path("C:\\Users\\Carlos\\test.txt").is_ok());
        assert!(validate_deletable_path("\\\\server\\share\\folder").is_ok());
    }
}
