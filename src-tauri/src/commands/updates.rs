use std::time::Duration;

use serde::Deserialize;

use crate::error::{AppError, AppResult};
use crate::models::UpdateCheckResult;

const RELEASES_API_URL: &str =
    "https://api.github.com/repos/formatocd/cd-remote/releases/latest";
const RELEASES_FALLBACK_URL: &str =
    "https://github.com/formatocd/cd-remote/releases/latest";
const RELEASES_ALLOWED_BASE: &str = "https://github.com/formatocd/cd-remote/releases";
const MAX_RELEASE_RESPONSE_BYTES: usize = 1024 * 1024; // 1 MiB

#[derive(Debug, Deserialize)]
struct GitHubReleaseResponse {
    tag_name: String,
    html_url: Option<String>,
    published_at: Option<String>,
    body: Option<String>,
}

/// Parses a SemVer string (with optional leading `v` and optional `-prerelease` / `+build`)
/// into `(major, minor, patch, is_prerelease)`.
fn parse_semver(raw: &str) -> Option<(u64, u64, u64, bool)> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let without_build = trimmed.split('+').next().unwrap_or(trimmed);
    let (core, is_prerelease) = match without_build.split_once('-') {
        Some((c, pre)) => (c, !pre.is_empty()),
        None => (without_build, false),
    };
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next()?.parse::<u64>().ok()?;
    let patch = parts.next()?.parse::<u64>().ok()?;
    if parts.next().is_some() {
        return None;
    }
    Some((major, minor, patch, is_prerelease))
}

/// Returns `true` when `latest` is strictly newer than `current`.
pub fn is_newer_version(current: &str, latest: &str) -> bool {
    let (Some((c_maj, c_min, c_pat, c_pre)), Some((l_maj, l_min, l_pat, l_pre))) =
        (parse_semver(current), parse_semver(latest))
    else {
        return false;
    };

    match (l_maj, l_min, l_pat).cmp(&(c_maj, c_min, c_pat)) {
        std::cmp::Ordering::Greater => true,
        std::cmp::Ordering::Less => false,
        // Same numeric version: stable (false) > prerelease (true)
        std::cmp::Ordering::Equal => c_pre && !l_pre,
    }
}

fn sanitize_release_url(url: Option<String>) -> String {
    match url {
        Some(u)
            if !u.chars().any(|c| c.is_control() || c.is_whitespace())
                && (u == RELEASES_ALLOWED_BASE
                    || u.starts_with(&format!("{RELEASES_ALLOWED_BASE}/"))) =>
        {
            u
        }
        _ => RELEASES_FALLBACK_URL.to_string(),
    }
}

#[tauri::command]
pub async fn check_for_updates() -> AppResult<UpdateCheckResult> {
    let current_version = env!("CARGO_PKG_VERSION").to_string();

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .user_agent(format!("cd-remote/{current_version}"))
        .build()
        .map_err(|e| AppError::Protocol(format!("Failed to initialize HTTP client: {e}")))?;

    let resp = client
        .get(RELEASES_API_URL)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| AppError::Protocol(format!("Could not reach GitHub Releases: {e}")))?;

    if !resp.status().is_success() {
        return Err(AppError::Protocol(format!(
            "Update check failed with HTTP {}",
            resp.status().as_u16()
        )));
    }

    if resp
        .content_length()
        .is_some_and(|len| len > MAX_RELEASE_RESPONSE_BYTES as u64)
    {
        return Err(AppError::Protocol(
            "Update metadata response exceeds maximum allowed size".into(),
        ));
    }

    let body_bytes = resp
        .bytes()
        .await
        .map_err(|e| AppError::Protocol(format!("Failed to read update response: {e}")))?;

    if body_bytes.len() > MAX_RELEASE_RESPONSE_BYTES {
        return Err(AppError::Protocol(
            "Update metadata response exceeds maximum allowed size".into(),
        ));
    }

    let release: GitHubReleaseResponse = serde_json::from_slice(&body_bytes)
        .map_err(|e| AppError::Protocol(format!("Invalid release metadata: {e}")))?;

    let latest_version = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();
    let update_available = is_newer_version(&current_version, &latest_version);
    let release_url = sanitize_release_url(release.html_url);

    Ok(UpdateCheckResult {
        current_version,
        latest_version,
        update_available,
        release_url,
        published_at: release.published_at,
        release_notes: release.body,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn semver_comparison_handles_standard_and_edge_cases() {
        assert!(is_newer_version("1.6.0", "1.7.0"));
        assert!(is_newer_version("1.6.0", "v1.7.0"));
        assert!(is_newer_version("1.9.0", "1.10.0"));
        assert!(is_newer_version("1.6.9", "2.0.0"));
        assert!(is_newer_version("1.7.0-rc.1", "1.7.0"));

        assert!(!is_newer_version("1.7.0", "1.7.0"));
        assert!(!is_newer_version("1.7.0", "v1.7.0"));
        assert!(!is_newer_version("1.7.0", "1.6.9"));
        assert!(!is_newer_version("1.7.0", "1.7.0-rc.1"));
        assert!(!is_newer_version("1.7.0", "invalid"));
    }

    #[test]
    fn sanitize_release_url_blocks_unexpected_origins() {
        assert_eq!(
            sanitize_release_url(Some(
                "https://github.com/formatocd/cd-remote/releases/tag/v1.7.0".into()
            )),
            "https://github.com/formatocd/cd-remote/releases/tag/v1.7.0"
        );
        assert_eq!(
            sanitize_release_url(Some("https://evil.example/payload".into())),
            RELEASES_FALLBACK_URL
        );
        assert_eq!(
            sanitize_release_url(Some(
                "https://github.com/formatocd/cd-remote/releases-evil/tag/v1.7.0".into()
            )),
            RELEASES_FALLBACK_URL
        );
        assert_eq!(sanitize_release_url(None), RELEASES_FALLBACK_URL);
    }
}
