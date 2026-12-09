use std::collections::HashMap;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::importers::FolderTreeBuilder;
use crate::models::{
    AuthType, ExternalImportPreview, ExternalImportSkipped, ExternalImportSource,
    ExternalPreviewSession, ImportAction, Protocol,
};

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn map_winscp_protocol(fs_proto: &str, ftps: &str) -> Result<Protocol, String> {
    match fs_proto.trim() {
        "" | "0" | "1" | "2" => Ok(Protocol::Sftp),
        "5" => match ftps.trim() {
            "1" => Ok(Protocol::FtpsImplicit),
            "2" | "3" => Ok(Protocol::FtpsExplicit),
            _ => Ok(Protocol::Ftp),
        },
        "6" => Err("WebDAV".into()),
        "7" => Err("Amazon S3".into()),
        other => Err(format!("WinSCP Protocol #{other}")),
    }
}

pub fn parse_winscp_ini(content: &str) -> AppResult<ExternalImportPreview> {
    let text = content.trim_start_matches('\u{feff}');

    let mut sections: Vec<(String, HashMap<String, String>)> = Vec::new();
    let mut current_section: Option<(String, HashMap<String, String>)> = None;

    for raw_line in text.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with(';') || line.starts_with('#') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            if let Some(sec) = current_section.take() {
                sections.push(sec);
            }
            let header = &line[1..line.len() - 1];
            if let Some(rest) = header
                .strip_prefix("Sessions\\")
                .or_else(|| header.strip_prefix("sessions\\"))
            {
                current_section = Some((rest.to_string(), HashMap::new()));
            }
            continue;
        }
        if let Some((_, ref mut map)) = current_section {
            if let Some((k, v)) = line.split_once('=') {
                map.insert(k.trim().to_lowercase(), v.trim().to_string());
            }
        }
    }
    if let Some(sec) = current_section {
        sections.push(sec);
    }

    if sections.is_empty() {
        return Err(AppError::Validation(
            "No [Sessions\\...] entries found in WinSCP INI file".into(),
        ));
    }

    let mut folder_builder = FolderTreeBuilder::new();
    let mut sessions = Vec::new();
    let mut skipped = Vec::new();

    for (idx, (raw_path, props)) in sections.into_iter().enumerate() {
        let decoded_full = percent_decode(&raw_path);
        // Skip WinSCP default template
        if decoded_full.eq_ignore_ascii_case("Default Settings") {
            continue;
        }

        let (folder_raw, session_name) = match decoded_full.rsplit_once('/') {
            Some((f, n)) => (f, n.to_string()),
            None => ("", decoded_full.clone()),
        };

        let host = props
            .get("hostname")
            .map(|h| percent_decode(h).trim().to_string())
            .unwrap_or_default();
        if host.is_empty() {
            continue;
        }

        let fs_proto = props.get("fsprotocol").map(String::as_str).unwrap_or("0");
        let ftps = props.get("ftps").map(String::as_str).unwrap_or("0");

        match map_winscp_protocol(fs_proto, ftps) {
            Ok(protocol) => {
                let (folder_id, folder_path) = folder_builder.ensure_path(folder_raw);
                let port = props
                    .get("portnumber")
                    .and_then(|p| p.parse::<u16>().ok())
                    .filter(|&p| p > 0)
                    .unwrap_or_else(|| protocol.default_port());
                let username = props
                    .get("username")
                    .map(|u| percent_decode(u))
                    .unwrap_or_default();
                let key_path = props
                    .get("publickeyfile")
                    .map(|k| percent_decode(k))
                    .filter(|k| !k.trim().is_empty());
                let auth_type = if key_path.is_some() {
                    AuthType::SshKey
                } else {
                    AuthType::Password
                };
                let remote_initial_path = props
                    .get("remotedirectory")
                    .map(|p| percent_decode(p))
                    .unwrap_or_default();
                let local_initial_path = props
                    .get("localdirectory")
                    .map(|p| percent_decode(p))
                    .unwrap_or_default();
                let passive_mode = props
                    .get("ftppasvmode")
                    .map(|v| v != "0")
                    .unwrap_or(true);

                sessions.push(ExternalPreviewSession {
                    id: Uuid::new_v4().to_string(),
                    folder_id,
                    folder_path,
                    name: if session_name.is_empty() {
                        host.clone()
                    } else {
                        session_name
                    },
                    protocol,
                    host,
                    port,
                    remote_initial_path,
                    local_initial_path,
                    passive_mode,
                    accept_invalid_certs: false,
                    sort_order: idx as i64,
                    detected_username: username,
                    detected_password: None,
                    detected_auth_type: auth_type,
                    detected_key_path: key_path,
                    action: ImportAction::Import,
                });
            }
            Err(unsupported) => {
                skipped.push(ExternalImportSkipped {
                    name: session_name,
                    original_type: unsupported,
                    reason: "Unsupported protocol".into(),
                });
            }
        }
    }

    Ok(ExternalImportPreview {
        source: ExternalImportSource::Winscp,
        default_root_folder: ExternalImportSource::Winscp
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
    fn parses_winscp_ini_sessions_with_folders_and_protocols() {
        let ini = r#"
[Configuration\Interface]
ConfirmExit=0

[Sessions\Default%20Settings]
HostName=

[Sessions\Prod%20Servers/App%20Node%201]
HostName=10.20.30.40
PortNumber=2200
UserName=ubuntu
FSProtocol=1
PublicKeyFile=C%3A%5CKeys%5Cid_ed25519.ppk
RemoteDirectory=%2Fvar%2Fwww

[Sessions\Legacy%20FTP]
HostName=ftp.internal.local
FSProtocol=5
Ftps=2
UserName=backup
FtpPasvMode=0

[Sessions\Cloud%20Bucket]
HostName=s3.amazonaws.com
FSProtocol=7
"#;

        let preview = parse_winscp_ini(ini).unwrap();
        assert_eq!(preview.source, ExternalImportSource::Winscp);
        assert_eq!(preview.folders.len(), 1);
        assert_eq!(preview.folders[0].name, "Prod Servers");
        assert_eq!(preview.sessions.len(), 2);
        assert_eq!(preview.skipped.len(), 1);

        let s1 = &preview.sessions[0];
        assert_eq!(s1.name, "App Node 1");
        assert_eq!(s1.protocol, Protocol::Sftp);
        assert_eq!(s1.port, 2200);
        assert_eq!(s1.detected_auth_type, AuthType::SshKey);
        assert_eq!(s1.detected_key_path.as_deref(), Some("C:\\Keys\\id_ed25519.ppk"));
        assert_eq!(s1.remote_initial_path, "/var/www");

        let s2 = &preview.sessions[1];
        assert_eq!(s2.protocol, Protocol::FtpsExplicit);
        assert!(!s2.passive_mode);
    }
}
