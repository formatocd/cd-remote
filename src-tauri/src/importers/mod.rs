pub mod filezilla;
pub mod mobaxterm;
pub mod openssh;
pub mod putty;
pub mod rdm;
pub mod winscp;

use std::collections::HashMap;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::{ExternalImportFolder, ExternalImportPreview};

/// Helper that builds a deduplicated topological folder hierarchy from
/// backslash- or slash-separated relative paths (e.g. `Prod\Linux\Web`).
#[derive(Default)]
pub struct FolderTreeBuilder {
    folders: Vec<ExternalImportFolder>,
    /// Key: (parent_id, lowercase_folder_name) -> folder_id
    by_key: HashMap<(Option<String>, String), String>,
    /// Tracks sort_order per parent_id
    child_counts: HashMap<Option<String>, i64>,
}

impl FolderTreeBuilder {
    pub fn new() -> Self {
        Self::default()
    }

    /// Ensures every segment in `raw_path` exists and returns the leaf folder's ID
    /// and its normalized display path (`A / B / C`).
    pub fn ensure_path(&mut self, raw_path: &str) -> (Option<String>, String) {
        let segments: Vec<&str> = raw_path
            .split(['\\', '/'])
            .map(|s| s.trim())
            .filter(|s| !s.is_empty())
            .take(64)
            .collect();

        if segments.is_empty() {
            return (None, String::new());
        }

        let mut parent_id: Option<String> = None;
        let mut display_parts: Vec<String> = Vec::with_capacity(segments.len());

        for seg in segments {
            display_parts.push(seg.to_string());
            let key = (parent_id.clone(), seg.to_lowercase());
            if let Some(existing_id) = self.by_key.get(&key) {
                parent_id = Some(existing_id.clone());
            } else {
                let id = Uuid::new_v4().to_string();
                let order = self.child_counts.entry(parent_id.clone()).or_insert(0);
                let sort_order = *order;
                *order += 1;

                self.folders.push(ExternalImportFolder {
                    id: id.clone(),
                    parent_id: parent_id.clone(),
                    name: seg.to_string(),
                    path: display_parts.join(" / "),
                    sort_order,
                });
                self.by_key.insert(key, id.clone());
                parent_id = Some(id);
            }
        }

        (parent_id, display_parts.join(" / "))
    }

    pub fn into_folders(self) -> Vec<ExternalImportFolder> {
        self.folders
    }
}

fn looks_like_openssh_config(content: &str) -> bool {
    content.lines().any(|raw| {
        let line = raw.trim();
        let lower = line.to_lowercase();
        lower.starts_with("host ") || lower.starts_with("host\t") || lower.starts_with("host=")
    })
}

/// Auto-detects the external export format from filename and content and parses it.
pub fn parse_external_import(filename: &str, content: &str) -> AppResult<ExternalImportPreview> {
    let trimmed = content.trim_start_matches('\u{feff}').trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Import file is empty".into()));
    }

    let lower_name = filename.trim().to_lowercase();
    let basename = lower_name
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or(&lower_name);

    if lower_name.ends_with(".mxtsessions") {
        return mobaxterm::parse_mxtsessions(content);
    }
    if lower_name.ends_with(".rdm") {
        return rdm::parse_rdm_xml(content);
    }
    if lower_name.ends_with(".json") {
        return rdm::parse_rdm_json(content);
    }
    if lower_name.ends_with(".reg") {
        return putty::parse_putty_reg(content);
    }
    if lower_name.ends_with(".xml") {
        if trimmed.contains("<FileZilla3") || trimmed.contains("<Servers") {
            return filezilla::parse_filezilla_xml(content);
        }
        return rdm::parse_rdm_xml(content);
    }
    if lower_name.ends_with(".ini") {
        if trimmed.starts_with("[Bookmarks") {
            return mobaxterm::parse_mxtsessions(content);
        }
        return winscp::parse_winscp_ini(content);
    }
    if basename == "config"
        || lower_name.ends_with(".sshconfig")
        || lower_name.ends_with(".ssh_config")
    {
        return openssh::parse_openssh_config(content);
    }

    // Fallback content-based detection
    if trimmed.starts_with("Windows Registry Editor")
        || trimmed.starts_with("REGEDIT4")
        || trimmed.to_lowercase().contains("\\putty\\sessions\\")
    {
        return putty::parse_putty_reg(content);
    }
    if trimmed.contains("<FileZilla3") {
        return filezilla::parse_filezilla_xml(content);
    }
    if trimmed.contains("[Sessions\\") || trimmed.contains("[sessions\\") {
        return winscp::parse_winscp_ini(content);
    }
    if trimmed.starts_with("[Bookmarks") {
        return mobaxterm::parse_mxtsessions(content);
    }
    if trimmed.starts_with('{') || trimmed.starts_with('[') {
        return rdm::parse_rdm_json(content);
    }
    if trimmed.starts_with('<') {
        return rdm::parse_rdm_xml(content);
    }
    if looks_like_openssh_config(trimmed) {
        return openssh::parse_openssh_config(content);
    }

    Err(AppError::Validation(
        "Unsupported import file format. Supported: CD Remote (.json), FileZilla (.xml), WinSCP (.ini), OpenSSH (config), PuTTY (.reg), MobaXterm (.mxtsessions), Devolutions RDM (.rdm, .json)".into(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::ExternalImportSource;

    #[test]
    fn autodetects_filezilla_winscp_openssh_and_putty() {
        let fz = "<FileZilla3><Servers><Server><Host>h1</Host><Protocol>1</Protocol><Name>S1</Name></Server></Servers></FileZilla3>";
        assert_eq!(
            parse_external_import("sitemanager.xml", fz).unwrap().source,
            ExternalImportSource::Filezilla
        );

        let wscp = "[Sessions\\MyBox]\nHostName=10.0.0.1\nFSProtocol=1\n";
        assert_eq!(
            parse_external_import("WinSCP.ini", wscp).unwrap().source,
            ExternalImportSource::Winscp
        );

        let ssh_cfg = "Host web01\n  HostName 10.0.0.2\n  User root\n";
        assert_eq!(
            parse_external_import("/home/user/.ssh/config", ssh_cfg).unwrap().source,
            ExternalImportSource::Openssh
        );

        let putty = "Windows Registry Editor Version 5.00\n\n[HKEY_CURRENT_USER\\Software\\SimonTatham\\PuTTY\\Sessions\\Box]\n\"Protocol\"=\"ssh\"\n\"HostName\"=\"10.0.0.3\"\n";
        assert_eq!(
            parse_external_import("sessions.reg", putty).unwrap().source,
            ExternalImportSource::Putty
        );
    }
}
