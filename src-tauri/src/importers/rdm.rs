use quick_xml::events::Event;
use quick_xml::Reader;
use serde_json::Value;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::importers::FolderTreeBuilder;
use crate::models::{
    AuthType, ExternalImportPreview, ExternalImportSkipped, ExternalImportSource,
    ExternalPreviewSession, ImportAction, Protocol,
};

#[derive(Debug, Default)]
struct RdmRawConnection {
    name: String,
    group: String,
    connection_type: String,
    connection_sub_type: String,
    host: String,
    port: Option<u16>,
    username: String,
    password: Option<String>,
    remote_initial_path: String,
    passive_mode: Option<bool>,
    ftp_security: String,
    putty_protocol: String,
}

fn map_rdm_protocol(raw: &RdmRawConnection) -> Result<Option<Protocol>, String> {
    let ct = raw.connection_type.trim().to_lowercase();
    let sub = raw.connection_sub_type.trim().to_lowercase();
    let ftp_sec = raw.ftp_security.trim().to_lowercase();
    let putty_proto = raw.putty_protocol.trim().to_lowercase();

    match ct.as_str() {
        "group" | "folder" | "15" => Ok(None),
        "sshshell" | "ssh" | "78" => Ok(Some(Protocol::Ssh)),
        "putty" | "35" => {
            if putty_proto.is_empty()
                || putty_proto.contains("ssh")
                || sub.is_empty()
                || sub.contains("ssh")
            {
                Ok(Some(Protocol::Ssh))
            } else {
                Err(format!("PuTTY ({})", raw.putty_protocol))
            }
        }
        "sftp" | "79" => Ok(Some(Protocol::Sftp)),
        "ftp" | "ftps" | "12" => {
            if sub.contains("sftp") || ftp_sec.contains("sftp") {
                Ok(Some(Protocol::Sftp))
            } else if sub.contains("implicit")
                || ftp_sec.contains("implicit")
                || raw.port == Some(990)
            {
                Ok(Some(Protocol::FtpsImplicit))
            } else if ct == "ftps"
                || sub.contains("explicit")
                || sub.contains("ftps")
                || sub.contains("tls")
                || sub.contains("ssl")
                || ftp_sec.contains("explicit")
                || ftp_sec.contains("tls")
                || ftp_sec.contains("ssl")
                || ftp_sec == "1"
                || ftp_sec == "2"
            {
                Ok(Some(Protocol::FtpsExplicit))
            } else {
                Ok(Some(Protocol::Ftp))
            }
        }
        other => {
            let label = if raw.connection_type.trim().is_empty() {
                "Unknown".to_string()
            } else if !raw.connection_sub_type.trim().is_empty() {
                format!("{} ({})", raw.connection_type.trim(), raw.connection_sub_type.trim())
            } else {
                other.to_uppercase()
            };
            Err(label)
        }
    }
}

fn finalize_rdm_connections(raw_list: Vec<RdmRawConnection>) -> ExternalImportPreview {
    let mut folder_builder = FolderTreeBuilder::new();
    let mut sessions: Vec<ExternalPreviewSession> = Vec::new();
    let mut skipped: Vec<ExternalImportSkipped> = Vec::new();

    for raw in raw_list {
        match map_rdm_protocol(&raw) {
            Ok(None) => {
                // Group / folder entry
                let full_group = if raw.group.is_empty() {
                    raw.name.clone()
                } else if raw.name.is_empty() {
                    raw.group.clone()
                } else {
                    format!("{}\\{}", raw.group, raw.name)
                };
                if !full_group.is_empty() {
                    folder_builder.ensure_path(&full_group);
                }
            }
            Ok(Some(protocol)) => {
                let host = raw.host.trim().to_string();
                let name = if raw.name.trim().is_empty() {
                    host.clone()
                } else {
                    raw.name.trim().to_string()
                };

                if host.is_empty() {
                    skipped.push(ExternalImportSkipped {
                        name: if name.is_empty() {
                            "(unnamed)".to_string()
                        } else {
                            name
                        },
                        original_type: raw.connection_type.clone(),
                        reason: "Missing host".into(),
                    });
                    continue;
                }

                let port = raw
                    .port
                    .filter(|&p| p > 0)
                    .unwrap_or_else(|| protocol.default_port());

                let (folder_id, folder_path) = folder_builder.ensure_path(&raw.group);
                let remote_initial_path = if raw.remote_initial_path.trim().is_empty() {
                    if protocol == Protocol::Ssh {
                        String::new()
                    } else {
                        "/".to_string()
                    }
                } else {
                    raw.remote_initial_path.trim().to_string()
                };

                let sort_order = sessions.len() as i64;
                sessions.push(ExternalPreviewSession {
                    id: Uuid::new_v4().to_string(),
                    folder_id,
                    folder_path,
                    name,
                    protocol,
                    host,
                    port,
                    remote_initial_path,
                    local_initial_path: String::new(),
                    passive_mode: raw.passive_mode.unwrap_or(true),
                    accept_invalid_certs: false,
                    sort_order,
                    detected_username: raw.username.trim().to_string(),
                    detected_password: raw.password.filter(|p| !p.is_empty()),
                    detected_auth_type: AuthType::Password,
                    detected_key_path: None,
                    action: ImportAction::Import,
                });
            }
            Err(type_label) => {
                let name = if raw.name.trim().is_empty() {
                    raw.host.trim().to_string()
                } else {
                    raw.name.trim().to_string()
                };
                skipped.push(ExternalImportSkipped {
                    name: if name.is_empty() {
                        "(unnamed)".to_string()
                    } else {
                        name
                    },
                    original_type: type_label,
                    reason: "Unsupported protocol".into(),
                });
            }
        }
    }

    ExternalImportPreview {
        source: ExternalImportSource::Rdm,
        default_root_folder: ExternalImportSource::Rdm.default_root_folder().to_string(),
        folders: folder_builder.into_folders(),
        sessions,
        skipped,
    }
}

/// Parses an unencrypted Devolutions RDM `.rdm` XML export file.
pub fn parse_rdm_xml(content: &str) -> AppResult<ExternalImportPreview> {
    let trimmed = content.trim_start_matches('\u{feff}').trim();
    if !trimmed.starts_with('<') {
        return Err(AppError::Validation(
            "Encrypted or invalid .rdm file. Please export from Devolutions RDM without encryption (.rdm XML or .json).".into(),
        ));
    }

    let mut reader = Reader::from_str(trimmed);
    reader.config_mut().trim_text(true);

    let mut buf = Vec::new();
    let mut path_stack: Vec<String> = Vec::new();
    let mut conn_stack: Vec<RdmRawConnection> = Vec::new();
    let mut completed: Vec<RdmRawConnection> = Vec::new();
    let mut saw_encrypted_marker = false;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.local_name().as_ref()).to_string();
                if tag.eq_ignore_ascii_case("EncryptedData")
                    || tag.eq_ignore_ascii_case("EncryptedContent")
                {
                    saw_encrypted_marker = true;
                }
                if tag.eq_ignore_ascii_case("Connection") {
                    conn_stack.push(RdmRawConnection::default());
                }
                path_stack.push(tag);
            }
            Ok(Event::End(ref e)) => {
                let tag = String::from_utf8_lossy(e.local_name().as_ref()).to_string();
                path_stack.pop();
                if tag.eq_ignore_ascii_case("Connection") {
                    if let Some(conn) = conn_stack.pop() {
                        completed.push(conn);
                    }
                }
            }
            Ok(Event::Text(e)) => {
                let raw = std::str::from_utf8(e.as_ref())
                    .map_err(|err| AppError::Validation(format!("Invalid UTF-8 XML text: {err}")))?;
                let text = quick_xml::escape::unescape(raw)
                    .map_err(|err| AppError::Validation(format!("Invalid XML text: {err}")))?
                    .trim()
                    .to_string();
                if text.is_empty() {
                    buf.clear();
                    continue;
                }
                if let Some(current_tag) = path_stack.last() {
                    if current_tag.eq_ignore_ascii_case("IsEncrypted")
                        && text.eq_ignore_ascii_case("true")
                    {
                        saw_encrypted_marker = true;
                    }
                    if let Some(conn) = conn_stack.last_mut() {
                        let parent_tag = if path_stack.len() >= 2 {
                            path_stack[path_stack.len() - 2].as_str()
                        } else {
                            ""
                        };
                        apply_xml_field(conn, parent_tag, current_tag, &text);
                    }
                }
            }
            Ok(Event::CData(e)) => {
                let text = String::from_utf8_lossy(e.as_ref()).trim().to_string();
                if !text.is_empty() {
                    if let (Some(current_tag), Some(conn)) =
                        (path_stack.last(), conn_stack.last_mut())
                    {
                        let parent_tag = if path_stack.len() >= 2 {
                            path_stack[path_stack.len() - 2].as_str()
                        } else {
                            ""
                        };
                        apply_xml_field(conn, parent_tag, current_tag, &text);
                    }
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => {
                return Err(AppError::Validation(format!(
                    "Failed to parse .rdm XML file: {e}"
                )));
            }
            _ => {}
        }
        buf.clear();
    }

    if completed.is_empty() {
        if saw_encrypted_marker {
            return Err(AppError::Validation(
                "Encrypted .rdm files are not supported. Please export from Devolutions RDM without encryption (.rdm XML or .json).".into(),
            ));
        }
        return Err(AppError::Validation(
            "Invalid .rdm file: no <Connection> entries found".into(),
        ));
    }

    Ok(finalize_rdm_connections(completed))
}

fn apply_xml_field(conn: &mut RdmRawConnection, parent: &str, tag: &str, value: &str) {
    let parent_l = parent.to_lowercase();
    let tag_l = tag.to_lowercase();

    match (parent_l.as_str(), tag_l.as_str()) {
        ("connection", "name") => conn.name = value.to_string(),
        ("connection", "group") => conn.group = value.to_string(),
        ("connection", "connectiontype") => conn.connection_type = value.to_string(),
        ("connection", "connectionsubtype") => conn.connection_sub_type = value.to_string(),
        ("connection", "host") | ("connection", "url") => {
            if conn.host.is_empty() {
                conn.host = value.to_string();
            }
        }
        ("connection", "port") | ("connection", "hostport") => {
            if conn.port.is_none() {
                conn.port = value.parse::<u16>().ok();
            }
        }
        ("connection", "username") => {
            if conn.username.is_empty() {
                conn.username = value.to_string();
            }
        }
        ("connection", "password") | ("connection", "clearpassword") => {
            if conn.password.is_none() {
                conn.password = Some(value.to_string());
            }
        }
        ("terminal", "host")
        | ("ftp", "host")
        | ("putty", "host")
        | ("sftp", "host")
        | ("ssh", "host") => {
            conn.host = value.to_string();
        }
        ("terminal", "port")
        | ("ftp", "port")
        | ("putty", "port")
        | ("sftp", "port")
        | ("ssh", "port")
        | ("terminal", "hostport")
        | ("ftp", "hostport") => {
            if let Ok(p) = value.parse::<u16>() {
                conn.port = Some(p);
            }
        }
        ("terminal", "username")
        | ("ftp", "username")
        | ("putty", "username")
        | ("sftp", "username")
        | ("ssh", "username")
        | ("credentials", "username") => {
            if !value.is_empty() {
                conn.username = value.to_string();
            }
        }
        ("terminal", "password")
        | ("ftp", "password")
        | ("credentials", "password")
        | ("credentials", "clearpassword") => {
            if !value.is_empty() {
                conn.password = Some(value.to_string());
            }
        }
        ("ftp", "defaultdirectory")
        | ("ftp", "initialdirectory")
        | ("sftp", "defaultdirectory")
        | ("terminal", "initialdirectory") => {
            conn.remote_initial_path = value.to_string();
        }
        ("ftp", "passivemode") | ("ftp", "usepassivemode") => {
            conn.passive_mode = Some(value.eq_ignore_ascii_case("true") || value == "1");
        }
        ("ftp", "securitytype") | ("ftp", "encryption") | ("ftp", "protocol") => {
            conn.ftp_security = value.to_string();
        }
        ("putty", "protocol") => {
            conn.putty_protocol = value.to_string();
        }
        _ => {}
    }
}

/// Parses a Devolutions RDM `.json` export file.
pub fn parse_rdm_json(content: &str) -> AppResult<ExternalImportPreview> {
    let trimmed = content.trim_start_matches('\u{feff}').trim();
    let root: Value = serde_json::from_str(trimmed)?;

    // Guard against native CD Remote backup JSON being passed here
    if let Some(app) = root.get("app").and_then(|v| v.as_str()) {
        if app == "cd-remote" || app == "cd-connector" {
            return Err(AppError::Validation(
                "This file is a native CD Remote backup, not a Devolutions RDM export.".into(),
            ));
        }
    }

    let mut raw_connections: Vec<RdmRawConnection> = Vec::new();
    collect_rdm_json_connections(&root, "", 0, &mut raw_connections);

    if raw_connections.is_empty() {
        return Err(AppError::Validation(
            "Invalid Devolutions RDM JSON file: no Connections found".into(),
        ));
    }

    Ok(finalize_rdm_connections(raw_connections))
}

fn get_str_ci<'a>(obj: &'a serde_json::Map<String, Value>, keys: &[&str]) -> Option<&'a str> {
    for want in keys {
        for (k, v) in obj {
            if k.eq_ignore_ascii_case(want) {
                if let Some(s) = v.as_str() {
                    if !s.trim().is_empty() {
                        return Some(s.trim());
                    }
                }
            }
        }
    }
    None
}

fn get_u16_ci(obj: &serde_json::Map<String, Value>, keys: &[&str]) -> Option<u16> {
    for want in keys {
        for (k, v) in obj {
            if k.eq_ignore_ascii_case(want) {
                if let Some(n) = v.as_u64() {
                    if n > 0 && n <= u16::MAX as u64 {
                        return Some(n as u16);
                    }
                } else if let Some(s) = v.as_str() {
                    if let Ok(p) = s.trim().parse::<u16>() {
                        if p > 0 {
                            return Some(p);
                        }
                    }
                }
            }
        }
    }
    None
}

fn get_bool_ci(obj: &serde_json::Map<String, Value>, keys: &[&str]) -> Option<bool> {
    for want in keys {
        for (k, v) in obj {
            if k.eq_ignore_ascii_case(want) {
                if let Some(b) = v.as_bool() {
                    return Some(b);
                }
                if let Some(s) = v.as_str() {
                    if s.eq_ignore_ascii_case("true") || s == "1" {
                        return Some(true);
                    }
                    if s.eq_ignore_ascii_case("false") || s == "0" {
                        return Some(false);
                    }
                }
            }
        }
    }
    None
}

fn get_obj_ci<'a>(
    obj: &'a serde_json::Map<String, Value>,
    key: &str,
) -> Option<&'a serde_json::Map<String, Value>> {
    for (k, v) in obj {
        if k.eq_ignore_ascii_case(key) {
            return v.as_object();
        }
    }
    None
}

fn get_array_ci<'a>(obj: &'a serde_json::Map<String, Value>, key: &str) -> Option<&'a Vec<Value>> {
    for (k, v) in obj {
        if k.eq_ignore_ascii_case(key) {
            return v.as_array();
        }
    }
    None
}

const MAX_RDM_JSON_DEPTH: usize = 64;

fn collect_rdm_json_connections(
    val: &Value,
    inherited_group: &str,
    depth: usize,
    out: &mut Vec<RdmRawConnection>,
) {
    if depth > MAX_RDM_JSON_DEPTH {
        return;
    }
    match val {
        Value::Array(items) => {
            for item in items {
                collect_rdm_json_connections(item, inherited_group, depth + 1, out);
            }
        }
        Value::Object(map) => {
            let has_conn_type = get_str_ci(map, &["ConnectionType"]).is_some()
                || get_u16_ci(map, &["ConnectionType"]).is_some();

            if has_conn_type {
                let conn_type = get_str_ci(map, &["ConnectionType"])
                    .map(|s| s.to_string())
                    .or_else(|| get_u16_ci(map, &["ConnectionType"]).map(|n| n.to_string()))
                    .unwrap_or_default();

                let name = get_str_ci(map, &["Name"]).unwrap_or("").to_string();
                let explicit_group = get_str_ci(map, &["Group"]).unwrap_or("");
                let group = if !explicit_group.is_empty() {
                    explicit_group.to_string()
                } else {
                    inherited_group.to_string()
                };

                let terminal = get_obj_ci(map, "Terminal");
                let ftp = get_obj_ci(map, "FTP");
                let putty = get_obj_ci(map, "Putty");
                let creds = get_obj_ci(map, "Credentials");

                let host = terminal
                    .and_then(|o| get_str_ci(o, &["Host", "Url"]))
                    .or_else(|| ftp.and_then(|o| get_str_ci(o, &["Host", "Url"])))
                    .or_else(|| putty.and_then(|o| get_str_ci(o, &["Host"])))
                    .or_else(|| get_str_ci(map, &["Host", "Url"]))
                    .unwrap_or("")
                    .to_string();

                let port = terminal
                    .and_then(|o| get_u16_ci(o, &["Port", "HostPort"]))
                    .or_else(|| ftp.and_then(|o| get_u16_ci(o, &["Port", "HostPort"])))
                    .or_else(|| putty.and_then(|o| get_u16_ci(o, &["Port"])))
                    .or_else(|| get_u16_ci(map, &["Port", "HostPort"]));

                let username = terminal
                    .and_then(|o| get_str_ci(o, &["Username", "UserName"]))
                    .or_else(|| ftp.and_then(|o| get_str_ci(o, &["Username", "UserName"])))
                    .or_else(|| putty.and_then(|o| get_str_ci(o, &["Username", "UserName"])))
                    .or_else(|| creds.and_then(|o| get_str_ci(o, &["UserName", "Username"])))
                    .or_else(|| get_str_ci(map, &["UserName", "Username"]))
                    .unwrap_or("")
                    .to_string();

                let password = terminal
                    .and_then(|o| get_str_ci(o, &["Password", "ClearPassword"]))
                    .or_else(|| ftp.and_then(|o| get_str_ci(o, &["Password", "ClearPassword"])))
                    .or_else(|| creds.and_then(|o| get_str_ci(o, &["Password", "ClearPassword"])))
                    .or_else(|| get_str_ci(map, &["Password", "ClearPassword"]))
                    .map(|s| s.to_string());

                let remote_initial_path = ftp
                    .and_then(|o| get_str_ci(o, &["DefaultDirectory", "InitialDirectory"]))
                    .or_else(|| terminal.and_then(|o| get_str_ci(o, &["InitialDirectory"])))
                    .unwrap_or("")
                    .to_string();

                let passive_mode =
                    ftp.and_then(|o| get_bool_ci(o, &["PassiveMode", "UsePassiveMode"]));

                let ftp_security = ftp
                    .and_then(|o| get_str_ci(o, &["SecurityType", "Encryption", "Protocol"]))
                    .unwrap_or("")
                    .to_string();

                let putty_protocol = putty
                    .and_then(|o| get_str_ci(o, &["Protocol"]))
                    .unwrap_or("")
                    .to_string();

                let connection_sub_type = get_str_ci(map, &["ConnectionSubType"])
                    .unwrap_or("")
                    .to_string();

                let next_group = if conn_type.eq_ignore_ascii_case("Group")
                    || conn_type.eq_ignore_ascii_case("Folder")
                    || conn_type == "15"
                {
                    if group.is_empty() {
                        name.clone()
                    } else if name.is_empty() {
                        group.clone()
                    } else {
                        format!("{group}\\{name}")
                    }
                } else {
                    group.clone()
                };

                out.push(RdmRawConnection {
                    name,
                    group,
                    connection_type: conn_type,
                    connection_sub_type,
                    host,
                    port,
                    username,
                    password,
                    remote_initial_path,
                    passive_mode,
                    ftp_security,
                    putty_protocol,
                });

                if let Some(children) = get_array_ci(map, "Connections") {
                    for child in children {
                        collect_rdm_json_connections(child, &next_group, depth + 1, out);
                    }
                }
            } else if let Some(children) = get_array_ci(map, "Connections") {
                for child in children {
                    collect_rdm_json_connections(child, inherited_group, depth + 1, out);
                }
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_rdm_xml_connections_and_skips_rdp() {
        let xml = r#"<?xml version="1.0" encoding="utf-8"?>
<ArrayOfConnection>
  <Connection>
    <ConnectionType>Group</ConnectionType>
    <Name>Servers</Name>
  </Connection>
  <Connection>
    <ConnectionType>SSHShell</ConnectionType>
    <Group>Servers\Linux</Group>
    <Name>App Node 01</Name>
    <Terminal>
      <Host>192.168.10.20</Host>
      <Port>2222</Port>
      <Username>devops</Username>
    </Terminal>
  </Connection>
  <Connection>
    <ConnectionType>FTP</ConnectionType>
    <Group>Servers\Storage</Group>
    <Name>Backup FTPS</Name>
    <FTP>
      <Host>files.internal</Host>
      <Port>21</Port>
      <UserName>backup</UserName>
      <DefaultDirectory>/backups</DefaultDirectory>
      <PassiveMode>true</PassiveMode>
      <SecurityType>ExplicitTLS</SecurityType>
    </FTP>
  </Connection>
  <Connection>
    <ConnectionType>SFTP</ConnectionType>
    <Name>SFTP Drop</Name>
    <Host>sftp.internal</Host>
    <Credentials>
      <UserName>transfer</UserName>
    </Credentials>
  </Connection>
  <Connection>
    <ConnectionType>RDPConfigured</ConnectionType>
    <Name>Windows DC</Name>
    <Host>dc01.internal</Host>
  </Connection>
</ArrayOfConnection>"#;

        let preview = parse_rdm_xml(xml).expect("should parse valid RDM XML");
        assert_eq!(preview.source, ExternalImportSource::Rdm);
        assert_eq!(preview.default_root_folder, "RDM_Import");
        assert_eq!(preview.folders.len(), 3); // Servers, Linux, Storage
        assert_eq!(preview.sessions.len(), 3);

        assert_eq!(preview.sessions[0].name, "App Node 01");
        assert_eq!(preview.sessions[0].protocol, Protocol::Ssh);
        assert_eq!(preview.sessions[0].host, "192.168.10.20");
        assert_eq!(preview.sessions[0].port, 2222);
        assert_eq!(preview.sessions[0].detected_username, "devops");
        assert_eq!(preview.sessions[0].folder_path, "Servers / Linux");

        assert_eq!(preview.sessions[1].name, "Backup FTPS");
        assert_eq!(preview.sessions[1].protocol, Protocol::FtpsExplicit);
        assert_eq!(preview.sessions[1].remote_initial_path, "/backups");

        assert_eq!(preview.sessions[2].name, "SFTP Drop");
        assert_eq!(preview.sessions[2].protocol, Protocol::Sftp);
        assert_eq!(preview.sessions[2].port, 22);
        assert_eq!(preview.sessions[2].detected_username, "transfer");

        assert_eq!(preview.skipped.len(), 1);
        assert_eq!(preview.skipped[0].name, "Windows DC");
    }

    #[test]
    fn parses_rdm_json_nested_connections() {
        let json = r#"{
  "Connections": [
    {
      "ConnectionType": "Group",
      "Name": "Clients",
      "Connections": [
        {
          "ConnectionType": "SSHShell",
          "Name": "Client A SSH",
          "Terminal": {
            "Host": "ssh.clienta.com",
            "Port": 22,
            "Username": "root"
          }
        },
        {
          "ConnectionType": "VNC",
          "Name": "Client A VNC",
          "Host": "vnc.clienta.com"
        }
      ]
    }
  ]
}"#;

        let preview = parse_rdm_json(json).expect("should parse valid RDM JSON");
        assert_eq!(preview.source, ExternalImportSource::Rdm);
        assert_eq!(preview.folders.len(), 1);
        assert_eq!(preview.folders[0].name, "Clients");
        assert_eq!(preview.sessions.len(), 1);
        assert_eq!(preview.sessions[0].name, "Client A SSH");
        assert_eq!(preview.sessions[0].folder_path, "Clients");
        assert_eq!(preview.sessions[0].detected_username, "root");
        assert_eq!(preview.skipped.len(), 1);
        assert_eq!(preview.skipped[0].name, "Client A VNC");
    }

    #[test]
    fn rejects_encrypted_rdm() {
        let encrypted = "U2FsdGVkX1+encryptedbinaryblob==";
        let err = parse_rdm_xml(encrypted).unwrap_err();
        assert!(err.to_string().contains("Encrypted"));
    }
}
