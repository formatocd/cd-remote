use base64::{engine::general_purpose::STANDARD as B64, Engine};
use quick_xml::events::Event;
use quick_xml::Reader;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::importers::FolderTreeBuilder;
use crate::models::{
    AuthType, ExternalImportPreview, ExternalImportSkipped, ExternalImportSource,
    ExternalPreviewSession, ImportAction, Protocol,
};

#[derive(Debug, Default)]
struct FileZillaServer {
    name: String,
    host: String,
    port: Option<u16>,
    protocol: String,
    conn_type: String,
    user: String,
    pass: Option<String>,
    keyfile: Option<String>,
    remote_dir: String,
    local_dir: String,
    pasv_mode: String,
    folder_path: String,
}

/// Decodes FileZilla's `<RemoteDir>` format:
/// e.g. `1 0 3 var 3 www 4 html` -> `/var/www/html`, or returns plain paths as-is.
fn decode_filezilla_remote_dir(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    if trimmed.starts_with('/') {
        return trimmed.to_string();
    }
    let parts: Vec<&str> = trimmed.split_whitespace().collect();
    if parts.len() >= 2 && parts[0].chars().all(|c| c.is_ascii_digit()) {
        // Format: <server_type> <prefix_len> [prefix...] [<seg_len> <seg>]...
        let Ok(prefix_len) = parts[1].parse::<usize>() else {
            return trimmed.to_string();
        };
        let mut idx = if prefix_len > 0 { 3 } else { 2 };
        let mut segments: Vec<&str> = Vec::new();
        while idx + 1 < parts.len() {
            if parts[idx].parse::<usize>().is_ok() {
                segments.push(parts[idx + 1]);
                idx += 2;
            } else {
                break;
            }
        }
        if !segments.is_empty() {
            return format!("/{}", segments.join("/"));
        }
    }
    trimmed.to_string()
}

fn map_filezilla_protocol(proto: &str, conn_type: &str) -> Result<Protocol, String> {
    match proto.trim() {
        "0" | "" => match conn_type.trim() {
            "3" => Ok(Protocol::FtpsImplicit),
            "1" | "4" => Ok(Protocol::FtpsExplicit),
            _ => Ok(Protocol::Ftp),
        },
        "1" => Ok(Protocol::Sftp),
        "3" => Ok(Protocol::FtpsImplicit),
        "4" | "6" => Ok(Protocol::FtpsExplicit),
        "2" => Err("WebDAV".into()),
        "5" => Err("Amazon S3".into()),
        other => Err(format!("FileZilla Protocol #{other}")),
    }
}

pub fn parse_filezilla_xml(content: &str) -> AppResult<ExternalImportPreview> {
    let text = content.trim_start_matches('\u{feff}');
    if !text.contains("<FileZilla3") && !text.contains("<Servers") {
        return Err(AppError::Validation(
            "File does not appear to be a FileZilla sitemanager.xml export".into(),
        ));
    }

    let mut reader = Reader::from_str(text);
    reader.config_mut().trim_text(true);

    let mut folder_stack: Vec<String> = Vec::new();
    let mut in_folder_name = false;
    let mut in_server = false;
    let mut current_tag = String::new();
    let mut current_pass_encoding = String::new();
    let mut current_server = FileZillaServer::default();
    let mut raw_servers: Vec<FileZillaServer> = Vec::new();

    let mut buf = Vec::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                if tag == "Folder" {
                    folder_stack.push(String::new());
                    in_folder_name = true;
                } else if tag == "Server" {
                    in_server = true;
                    in_folder_name = false;
                    current_server = FileZillaServer {
                        folder_path: folder_stack
                            .iter()
                            .filter(|s| !s.is_empty())
                            .cloned()
                            .collect::<Vec<_>>()
                            .join("/"),
                        ..Default::default()
                    };
                } else if in_server {
                    current_tag = tag.clone();
                    if tag == "Pass" {
                        current_pass_encoding.clear();
                        for attr in e.attributes().flatten() {
                            if attr.key.as_ref() == b"encoding" {
                                current_pass_encoding =
                                    String::from_utf8_lossy(&attr.value).to_lowercase();
                            }
                        }
                    }
                }
            }
            Ok(Event::Text(ref e)) => {
                let raw = String::from_utf8_lossy(e.as_ref());
                let val = quick_xml::escape::unescape(&raw)
                    .map(|c| c.trim().to_string())
                    .unwrap_or_else(|_| raw.trim().to_string());
                if val.is_empty() {
                    continue;
                }
                if in_folder_name && !in_server {
                    if let Some(last) = folder_stack.last_mut() {
                        if last.is_empty() {
                            *last = val;
                        }
                    }
                    in_folder_name = false;
                } else if in_server {
                    match current_tag.as_str() {
                        "Name" => current_server.name = val,
                        "Host" => current_server.host = val,
                        "Port" => current_server.port = val.parse::<u16>().ok(),
                        "Protocol" => current_server.protocol = val,
                        "Type" => current_server.conn_type = val,
                        "User" => current_server.user = val,
                        "Pass" => {
                            if current_pass_encoding == "base64" {
                                if let Ok(bytes) = B64.decode(&val) {
                                    if let Ok(decoded) = String::from_utf8(bytes) {
                                        if !decoded.is_empty() {
                                            current_server.pass = Some(decoded);
                                        }
                                    }
                                }
                            } else if current_pass_encoding == "plain" || current_pass_encoding.is_empty() {
                                current_server.pass = Some(val);
                            }
                        }
                        "Keyfile" => current_server.keyfile = Some(val),
                        "RemoteDir" => current_server.remote_dir = val,
                        "LocalDir" => current_server.local_dir = val,
                        "PasvMode" => current_server.pasv_mode = val,
                        _ => {}
                    }
                }
            }
            Ok(Event::End(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                if tag == "Folder" {
                    folder_stack.pop();
                    in_folder_name = false;
                } else if tag == "Server" && in_server {
                    in_server = false;
                    current_tag.clear();
                    raw_servers.push(std::mem::take(&mut current_server));
                } else if in_server && tag == current_tag {
                    current_tag.clear();
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => {
                return Err(AppError::Validation(format!(
                    "Invalid FileZilla XML: {e}"
                )));
            }
            _ => {}
        }
        buf.clear();
    }

    let mut folder_builder = FolderTreeBuilder::new();
    let mut sessions = Vec::new();
    let mut skipped = Vec::new();

    for (idx, srv) in raw_servers.into_iter().enumerate() {
        let name = if srv.name.trim().is_empty() {
            srv.host.trim().to_string()
        } else {
            srv.name.trim().to_string()
        };
        match map_filezilla_protocol(&srv.protocol, &srv.conn_type) {
            Ok(protocol) => {
                let host = srv.host.trim().to_string();
                if host.is_empty() {
                    skipped.push(ExternalImportSkipped {
                        name: if name.is_empty() { "(unnamed)".into() } else { name },
                        original_type: protocol.as_str().to_uppercase(),
                        reason: "Missing host".into(),
                    });
                    continue;
                }
                let (folder_id, folder_path) = folder_builder.ensure_path(&srv.folder_path);
                let detected_key_path = srv.keyfile.filter(|k| !k.trim().is_empty());
                let detected_auth_type = if detected_key_path.is_some() {
                    AuthType::SshKey
                } else {
                    AuthType::Password
                };
                sessions.push(ExternalPreviewSession {
                    id: Uuid::new_v4().to_string(),
                    folder_id,
                    folder_path,
                    name,
                    protocol,
                    host,
                    port: srv.port.unwrap_or_else(|| protocol.default_port()),
                    remote_initial_path: decode_filezilla_remote_dir(&srv.remote_dir),
                    local_initial_path: srv.local_dir,
                    passive_mode: !srv.pasv_mode.eq_ignore_ascii_case("MODE_ACTIVE"),
                    accept_invalid_certs: false,
                    sort_order: idx as i64,
                    detected_username: srv.user,
                    detected_password: srv.pass,
                    detected_auth_type,
                    detected_key_path,
                    action: ImportAction::Import,
                });
            }
            Err(unsupported) => {
                skipped.push(ExternalImportSkipped {
                    name,
                    original_type: unsupported,
                    reason: "Unsupported protocol".into(),
                });
            }
        }
    }

    Ok(ExternalImportPreview {
        source: ExternalImportSource::Filezilla,
        default_root_folder: ExternalImportSource::Filezilla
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
    fn parses_filezilla_xml_with_folders_protocols_and_base64_pass() {
        let xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<FileZilla3 version="3.66.0">
  <Servers>
    <Folder expanded="1">Production
      <Server>
        <Host>web.example.com</Host>
        <Port>2222</Port>
        <Protocol>1</Protocol>
        <User>deploy</User>
        <Keyfile>/home/user/.ssh/id_ed25519</Keyfile>
        <RemoteDir>1 0 3 var 3 www</RemoteDir>
        <Name>Web SFTP</Name>
      </Server>
      <Server>
        <Host>ftp.example.com</Host>
        <Port>21</Port>
        <Protocol>4</Protocol>
        <User>ftpuser</User>
        <Pass encoding="base64">c2VjcmV0MTIz</Pass>
        <PasvMode>MODE_ACTIVE</PasvMode>
        <Name>Legacy FTPS</Name>
      </Server>
    </Folder>
    <Server>
      <Host>s3.amazonaws.com</Host>
      <Port>443</Port>
      <Protocol>5</Protocol>
      <Name>My S3</Name>
    </Server>
  </Servers>
</FileZilla3>"#;

        let preview = parse_filezilla_xml(xml).unwrap();
        assert_eq!(preview.source, ExternalImportSource::Filezilla);
        assert_eq!(preview.folders.len(), 1);
        assert_eq!(preview.folders[0].name, "Production");
        assert_eq!(preview.sessions.len(), 2);
        assert_eq!(preview.skipped.len(), 1);

        let sftp = &preview.sessions[0];
        assert_eq!(sftp.name, "Web SFTP");
        assert_eq!(sftp.protocol, Protocol::Sftp);
        assert_eq!(sftp.port, 2222);
        assert_eq!(sftp.detected_auth_type, AuthType::SshKey);
        assert_eq!(sftp.remote_initial_path, "/var/www");

        let ftps = &preview.sessions[1];
        assert_eq!(ftps.protocol, Protocol::FtpsExplicit);
        assert_eq!(ftps.detected_password.as_deref(), Some("secret123"));
        assert!(!ftps.passive_mode);
    }
}
