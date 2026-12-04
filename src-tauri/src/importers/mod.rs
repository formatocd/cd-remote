pub mod mobaxterm;
pub mod rdm;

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

/// Auto-detects the external export format from filename and content and parses it.
pub fn parse_external_import(filename: &str, content: &str) -> AppResult<ExternalImportPreview> {
    let trimmed = content.trim_start_matches('\u{feff}').trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Import file is empty".into()));
    }

    let lower_name = filename.trim().to_lowercase();

    if lower_name.ends_with(".mxtsessions") {
        return mobaxterm::parse_mxtsessions(content);
    }

    if lower_name.ends_with(".rdm") {
        return rdm::parse_rdm_xml(content);
    }

    if lower_name.ends_with(".json") {
        return rdm::parse_rdm_json(content);
    }

    // Fallback content-based detection
    if trimmed.starts_with("[Bookmarks") {
        return mobaxterm::parse_mxtsessions(content);
    }
    if trimmed.starts_with('{') || trimmed.starts_with('[') {
        return rdm::parse_rdm_json(content);
    }
    if trimmed.starts_with('<') {
        return rdm::parse_rdm_xml(content);
    }

    Err(AppError::Validation(
        "Unsupported import file format. Supported formats: CD Remote (.json), MobaXterm (.mxtsessions), Devolutions RDM (.rdm, .json)".into(),
    ))
}
