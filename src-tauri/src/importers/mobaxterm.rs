use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::importers::FolderTreeBuilder;
use crate::models::{
    AuthType, ExternalImportPreview, ExternalImportSkipped, ExternalImportSource,
    ExternalPreviewSession, ImportAction, Protocol,
};

fn unescape_mobaxterm(value: &str) -> String {
    value
        .replace("__PERCENT__", "%")
        .replace("__SHARP__", "#")
        .replace("__PIPE__", "|")
        .replace("__AMP__", "&")
        .replace("__EQ__", "=")
        .replace("__LT__", "<")
        .replace("__GT__", ">")
        .replace("__DBLQUOTE__", "\"")
        .replace("__QUOTE__", "'")
        .replace("__LBRACKET__", "[")
        .replace("__RBRACKET__", "]")
}

fn mobaxterm_type_label(type_code: &str) -> String {
    match type_code {
        "0" => "SSH".to_string(),
        "1" => "Telnet".to_string(),
        "2" => "Rlogin".to_string(),
        "3" => "XDMCP".to_string(),
        "4" => "RDP".to_string(),
        "5" => "VNC".to_string(),
        "6" => "FTP".to_string(),
        "7" => "SFTP".to_string(),
        "8" => "Serial".to_string(),
        "9" => "Shell / Local".to_string(),
        "10" => "Browser".to_string(),
        "11" => "Mosh".to_string(),
        "12" => "AWS S3".to_string(),
        "13" => "WSL".to_string(),
        other => format!("MobaXterm (#{other})"),
    }
}

fn looks_like_key_path(s: &str) -> bool {
    let t = s.trim();
    if t.is_empty() || t == "0" || t == "1" || t == "-1" {
        return false;
    }
    t.contains('\\')
        || t.contains('/')
        || t.ends_with(".pem")
        || t.ends_with(".ppk")
        || t.ends_with(".key")
        || t.contains("id_rsa")
        || t.contains("id_ed25519")
        || t.contains("_ProfileDir_")
}

pub fn parse_mxtsessions(content: &str) -> AppResult<ExternalImportPreview> {
    let text = content.trim_start_matches('\u{feff}');
    let mut in_bookmarks_section = false;
    let mut found_any_bookmarks_section = false;
    let mut current_subrep = String::new();

    let mut folder_builder = FolderTreeBuilder::new();
    let mut sessions: Vec<ExternalPreviewSession> = Vec::new();
    let mut skipped: Vec<ExternalImportSkipped> = Vec::new();

    for raw_line in text.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with(';') {
            continue;
        }

        if line.starts_with('[') && line.ends_with(']') {
            let section = &line[1..line.len() - 1];
            if section == "Bookmarks" || section.starts_with("Bookmarks_") {
                in_bookmarks_section = true;
                found_any_bookmarks_section = true;
                current_subrep.clear();
            } else {
                in_bookmarks_section = false;
            }
            continue;
        }

        if !in_bookmarks_section {
            continue;
        }

        let Some((raw_key, raw_val)) = line.split_once('=') else {
            continue;
        };

        let key = raw_key.trim();
        let val = raw_val.trim();

        if key.eq_ignore_ascii_case("SubRep") {
            current_subrep = unescape_mobaxterm(val);
            if !current_subrep.is_empty() {
                folder_builder.ensure_path(&current_subrep);
            }
            continue;
        }

        if key.eq_ignore_ascii_case("ImgNum") {
            continue;
        }

        // Session lines have value format: #<icon>#<type>%<host>%<port>%<user>%...#<settings>...
        if !val.starts_with('#') {
            continue;
        }

        let session_name = unescape_mobaxterm(key);
        let hash_parts: Vec<&str> = val.split('#').collect();
        if hash_parts.len() < 3 {
            continue;
        }

        let params: Vec<&str> = hash_parts[2].split('%').collect();
        if params.is_empty() {
            continue;
        }

        let type_code = params[0].trim();
        match type_code {
            "0" | "6" | "7" => {
                let host = params
                    .get(1)
                    .map(|s| unescape_mobaxterm(s.trim()))
                    .unwrap_or_default();
                if host.is_empty() {
                    skipped.push(ExternalImportSkipped {
                        name: session_name,
                        original_type: mobaxterm_type_label(type_code),
                        reason: "Missing host".into(),
                    });
                    continue;
                }

                let raw_port = params
                    .get(2)
                    .and_then(|s| s.trim().parse::<u16>().ok())
                    .filter(|&p| p > 0);
                let username = params
                    .get(3)
                    .map(|s| unescape_mobaxterm(s.trim()))
                    .unwrap_or_default();

                let (protocol, port, remote_initial_path, passive_mode, detected_key_path) =
                    match type_code {
                        "0" => {
                            // SSH
                            let key_path = params
                                .get(14)
                                .map(|s| unescape_mobaxterm(s.trim()))
                                .filter(|s| looks_like_key_path(s));
                            (
                                Protocol::Ssh,
                                raw_port.unwrap_or(22),
                                String::new(),
                                true,
                                key_path,
                            )
                        }
                        "6" => {
                            // FTP / FTPS
                            let remote_dir = params
                                .get(4)
                                .map(|s| unescape_mobaxterm(s.trim()))
                                .filter(|s| !s.is_empty() && s != "0" && s != "1")
                                .unwrap_or_else(|| "/".to_string());
                            let ftps_flag = params.get(5).map(|s| s.trim()).unwrap_or("");
                            let protocol = if raw_port == Some(990) || ftps_flag == "2" {
                                Protocol::FtpsImplicit
                            } else if ftps_flag == "1" {
                                Protocol::FtpsExplicit
                            } else {
                                Protocol::Ftp
                            };
                            let port = raw_port.unwrap_or_else(|| protocol.default_port());
                            (protocol, port, remote_dir, true, None)
                        }
                        "7" => {
                            // SFTP
                            let remote_dir = params
                                .get(4)
                                .map(|s| unescape_mobaxterm(s.trim()))
                                .filter(|s| !s.is_empty() && s != "0" && s != "1")
                                .unwrap_or_else(|| "/".to_string());
                            let key_path = params
                                .get(7)
                                .or_else(|| params.get(8))
                                .map(|s| unescape_mobaxterm(s.trim()))
                                .filter(|s| looks_like_key_path(s));
                            (
                                Protocol::Sftp,
                                raw_port.unwrap_or(22),
                                remote_dir,
                                true,
                                key_path,
                            )
                        }
                        _ => unreachable!(),
                    };

                let (folder_id, folder_path) = folder_builder.ensure_path(&current_subrep);
                let detected_auth_type = if detected_key_path.is_some() {
                    AuthType::SshKey
                } else {
                    AuthType::Password
                };

                let sort_order = sessions.len() as i64;
                sessions.push(ExternalPreviewSession {
                    id: Uuid::new_v4().to_string(),
                    folder_id,
                    folder_path,
                    name: session_name,
                    protocol,
                    host,
                    port,
                    remote_initial_path,
                    local_initial_path: String::new(),
                    passive_mode,
                    accept_invalid_certs: false,
                    sort_order,
                    detected_username: username,
                    detected_password: None,
                    detected_auth_type,
                    detected_key_path,
                    action: ImportAction::Import,
                });
            }
            other => {
                skipped.push(ExternalImportSkipped {
                    name: session_name,
                    original_type: mobaxterm_type_label(other),
                    reason: "Unsupported protocol".into(),
                });
            }
        }
    }

    if !found_any_bookmarks_section {
        return Err(AppError::Validation(
            "Invalid MobaXterm sessions file: no [Bookmarks] section found".into(),
        ));
    }

    Ok(ExternalImportPreview {
        source: ExternalImportSource::Mobaxterm,
        default_root_folder: ExternalImportSource::Mobaxterm
            .default_root_folder()
            .to_string(),
        folders: folder_builder.into_folders(),
        sessions,
        skipped,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_mobaxterm_ssh_sftp_ftp_folders_and_skips_rdp() {
        let sample = "\u{feff}[Bookmarks]
SubRep=
ImgNum=42
Root SSH=#109#0%10.0.0.1%22%admin%%-1%-1%%%%%0%0%0%C:\\keys\\id_ed25519%-1%0#MobaFont%10#0
Win RDP=#91#4%10.0.0.50%3389%Administrator#MobaFont%10#0

[Bookmarks_1]
SubRep=Production\\Linux
ImgNum=41
Web__SHARP__1=#109#0%web01.example.com%2222%deploy%%-1%-1#MobaFont%10#0
Files SFTP=#130#7%sftp.example.com%22%sftpuser%/var/www#MobaFont%10#0
Legacy FTP=#128#6%ftp.example.com%21%ftpuser%/pub%0#MobaFont%10#0
Secure FTPS=#128#6%ftps.example.com%990%ftpsuser%/data%2#MobaFont%10#0
";

        let preview = parse_mxtsessions(sample).expect("should parse valid mxtsessions");
        assert_eq!(preview.source, ExternalImportSource::Mobaxterm);
        assert_eq!(preview.default_root_folder, "MobaXterm_Import");
        assert_eq!(preview.folders.len(), 2);
        assert_eq!(preview.folders[0].name, "Production");
        assert_eq!(preview.folders[1].name, "Linux");
        assert_eq!(
            preview.folders[1].parent_id.as_deref(),
            Some(preview.folders[0].id.as_str())
        );

        assert_eq!(preview.sessions.len(), 5);
        assert_eq!(preview.sessions[0].name, "Root SSH");
        assert_eq!(preview.sessions[0].protocol, Protocol::Ssh);
        assert_eq!(preview.sessions[0].host, "10.0.0.1");
        assert_eq!(preview.sessions[0].port, 22);
        assert_eq!(preview.sessions[0].detected_username, "admin");
        assert_eq!(preview.sessions[0].detected_auth_type, AuthType::SshKey);
        assert_eq!(
            preview.sessions[0].detected_key_path.as_deref(),
            Some("C:\\keys\\id_ed25519")
        );

        assert_eq!(preview.sessions[1].name, "Web#1");
        assert_eq!(preview.sessions[1].port, 2222);
        assert_eq!(preview.sessions[1].folder_path, "Production / Linux");

        assert_eq!(preview.sessions[2].protocol, Protocol::Sftp);
        assert_eq!(preview.sessions[2].remote_initial_path, "/var/www");

        assert_eq!(preview.sessions[3].protocol, Protocol::Ftp);
        assert_eq!(preview.sessions[4].protocol, Protocol::FtpsImplicit);
        assert_eq!(preview.sessions[4].port, 990);

        assert_eq!(preview.skipped.len(), 1);
        assert_eq!(preview.skipped[0].name, "Win RDP");
        assert_eq!(preview.skipped[0].original_type, "RDP");
    }

    #[test]
    fn rejects_non_mobaxterm_text() {
        let err = parse_mxtsessions("hello world").unwrap_err();
        assert!(err.to_string().contains("Bookmarks"));
    }
}
