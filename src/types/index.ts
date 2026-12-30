export type SecurityMode = "master_password" | "transparent";

export interface SecurityStatus {
  initialized: boolean;
  mode: SecurityMode | null;
  unlocked: boolean;
  vault_missing?: boolean;
  has_recovery_key?: boolean;
  generated_recovery_key?: string | null;
}

export interface RecentVaultEntry {
  path: string;
  name: string;
  exists: boolean;
  is_default: boolean;
}

export interface VaultInfo {
  active_path: string;
  name: string;
  is_default: boolean;
  is_external: boolean;
  missing: boolean;
  default_path: string;
  recent_vaults: RecentVaultEntry[];
}

export type AuthType = "password" | "ssh_key" | "ssh_agent" | "tls_cert";

export interface CredentialSummary {
  id: string;
  name: string;
  username: string;
  auth_type: AuthType;
  has_secret: boolean;
  has_passphrase: boolean;
  reusable: boolean;
  created_at: string;
  updated_at: string;
}

export interface CredentialInput {
  name: string;
  username: string;
  auth_type: AuthType;
  password?: string;
  private_key?: string;
  passphrase?: string;
  tls_cert?: string;
  tls_key?: string;
  keep_existing_secret?: boolean;
  clone_from_credential_id?: string;
  reusable?: boolean;
}

export interface Folder {
  id: string;
  parent_id: string | null;
  name: string;
  sort_order: number;
  icon_color?: string | null;
}

export interface FolderInput {
  parent_id: string | null;
  name: string;
  sort_order?: number;
  icon_color?: string | null;
  ssh_keepalive_interval_secs?: number | null;
}

export type SessionKind = "ssh" | "transfer";

export type Protocol =
  | "ftp"
  | "ftps_explicit"
  | "ftps_implicit"
  | "sftp"
  | "ssh"
  | "local_shell";

export interface Session {
  id: string;
  folder_id: string | null;
  credential_id: string | null;
  name: string;
  protocol: Protocol;
  host: string;
  port: number;
  remote_initial_path: string;
  local_initial_path: string;
  passive_mode: boolean;
  accept_invalid_certs: boolean;
  sort_order: number;
  icon_color?: string | null;
  last_opened_at?: string | null;
  ssh_keepalive_interval_secs?: number | null;
}

export interface SessionInput {
  folder_id: string | null;
  credential_id: string | null;
  name: string;
  protocol: Protocol;
  host: string;
  port?: number;
  remote_initial_path?: string;
  local_initial_path?: string;
  passive_mode?: boolean;
  accept_invalid_certs?: boolean;
  sort_order?: number;
  icon_color?: string | null;
  ssh_keepalive_interval_secs?: number | null;
}

export type TerminalThemeId =
  | "dark"
  | "light"
  | "dracula"
  | "monokai"
  | "nord"
  | "solarized_dark"
  | "solarized_light"
  | "gruvbox_dark"
  | "tokyo_night"
  | "retro_green"
  | "custom";

export type DuplicateSessionAction = "ask" | "focus" | "duplicate";
export type TerminalMousePasteMode = "right" | "middle" | "disabled";

export interface AppConfig {
  theme: "light" | "dark" | "system";
  language: "es" | "en" | "it" | "fr" | "de";
  max_concurrent_transfers: number;
  upload_limit_kbps: number;
  download_limit_kbps: number;
  ui_show_sidebar: boolean;
  ui_show_local_panel: boolean;
  ui_show_queue_panel: boolean;
  ui_show_command_panel: boolean;
  terminal_font_family: string;
  terminal_font_size: number;
  terminal_copy_on_select: boolean;
  terminal_theme: TerminalThemeId;
  terminal_bg_color: string;
  terminal_fg_color: string;
  terminal_cursor_color: string;
  external_editor_command?: string;
  duplicate_session_action: DuplicateSessionAction;
  confirm_duplicate_shortcut: boolean;
  show_tab_overflow_dropdown: boolean;
  terminal_mouse_paste: TerminalMousePasteMode;
  check_updates_on_startup: boolean;
  ssh_keepalive_interval_secs: number;
  external_editor_max_size_mb: number;
}

export interface UpdateCheckResult {
  current_version: string;
  latest_version: string;
  update_available: boolean;
  release_url: string;
  published_at?: string | null;
  release_notes?: string | null;
}

export type ImportAction = "import" | "overwrite" | "skip";
export type ImportMode = "merge" | "replace";

export interface ImportPreviewFolder {
  id: string;
  parent_id: string | null;
  name: string;
  sort_order: number;
  icon_color?: string | null;
  conflict_id: string | null;
  action: ImportAction;
}

export interface ImportPreviewCredential {
  id: string;
  name: string;
  username: string;
  auth_type: AuthType;
  has_secret: boolean;
  has_passphrase: boolean;
  reusable: boolean;
  conflict_id: string | null;
  action: ImportAction;
}

export interface ImportPreviewSession {
  id: string;
  folder_id: string | null;
  credential_id: string | null;
  name: string;
  protocol: Protocol;
  host: string;
  port: number;
  remote_initial_path: string;
  local_initial_path: string;
  passive_mode: boolean;
  accept_invalid_certs: boolean;
  sort_order: number;
  icon_color?: string | null;
  conflict_id: string | null;
  action: ImportAction;
}

export interface ImportPreview {
  encrypted: boolean;
  folders: ImportPreviewFolder[];
  credentials: ImportPreviewCredential[];
  sessions: ImportPreviewSession[];
}

export interface ImportCommitRequest {
  raw_json: string;
  import_password: string | null;
  mode?: ImportMode;
  folders: ImportPreviewFolder[];
  credentials: ImportPreviewCredential[];
  sessions: ImportPreviewSession[];
}

export interface ImportResult {
  folders_imported: number;
  credentials_imported: number;
  sessions_imported: number;
}

export interface ExportOptions {
  include_usernames: boolean;
  include_secrets: boolean;
  export_password?: string;
}

export interface ExportSummary {
  encrypted: boolean;
  exported_at: string;
  folders_count: number;
  credentials_count: number;
  sessions_count: number;
}

export type ExternalImportSource =
  | "mobaxterm"
  | "rdm"
  | "filezilla"
  | "winscp"
  | "openssh"
  | "putty";

export interface ExternalImportFolder {
  id: string;
  parent_id: string | null;
  name: string;
  path: string;
  sort_order: number;
}

export interface ExternalImportSkipped {
  name: string;
  original_type: string;
  reason: string;
}

export interface ExternalPreviewSession {
  id: string;
  folder_id: string | null;
  folder_path: string;
  name: string;
  protocol: Protocol;
  host: string;
  port: number;
  remote_initial_path: string;
  local_initial_path: string;
  passive_mode: boolean;
  accept_invalid_certs: boolean;
  sort_order: number;
  detected_username: string;
  detected_password: string | null;
  detected_auth_type: AuthType;
  detected_key_path: string | null;
  action: ImportAction;
}

export interface ExternalImportPreview {
  source: ExternalImportSource;
  default_root_folder: string;
  folders: ExternalImportFolder[];
  sessions: ExternalPreviewSession[];
  skipped: ExternalImportSkipped[];
}

export interface ExternalNewReusableCredential {
  temp_id: string;
  name: string;
  username: string;
  auth_type: AuthType;
  password?: string;
  private_key?: string;
  passphrase?: string;
}

export type ExternalSessionCredentialChoice =
  | { mode: "none" }
  | { mode: "existing_reusable"; credential_id: string }
  | { mode: "new_reusable"; temp_credential_id: string }
  | {
      mode: "exclusive";
      username: string;
      auth_type: AuthType;
      password?: string;
      private_key?: string;
      passphrase?: string;
    };

export interface ExternalCommitSession {
  folder_id: string | null;
  name: string;
  protocol: Protocol;
  host: string;
  port: number;
  remote_initial_path: string;
  local_initial_path: string;
  passive_mode: boolean;
  accept_invalid_certs: boolean;
  sort_order: number;
  action: ImportAction;
  credential: ExternalSessionCredentialChoice;
}

export interface ExternalImportCommitRequest {
  root_folder_name: string;
  folders: ExternalImportFolder[];
  new_reusable_credentials: ExternalNewReusableCredential[];
  sessions: ExternalCommitSession[];
}

export interface TransientAuth {
  username: string;
  password?: string;
}

export interface TabAttachState {
  alreadyConnected: boolean;
  localPath?: string;
  remotePath?: string;
  runtimeAuth?: TransientAuth | null;
  terminalSnapshot?: string;
  logFilePath?: string | null;
  fontSizeOverride?: number | null;
  sftpAlreadyConnected?: boolean;
  sftpRemotePath?: string;
}

export interface OpenTab {
  tabId: string;
  session: Session;
  transientAuth?: TransientAuth;
  customTitle?: string;
  attachState?: TabAttachState;
}

export interface DetachedTabPayload {
  tab: OpenTab;
  sftpSidebarOpen?: boolean;
  remoteCwd?: string | null;
}

export interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  is_symlink: boolean;
  is_hidden?: boolean;
  size: number;
  modified: string | null;
  permissions: string | null;
  mode: number | null;
  owner: string | null;
}

export type LogLevel = "command" | "response" | "info" | "error";

export interface SessionLogEvent {
  tab_id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
}

export interface KnownHost {
  id: string;
  host: string;
  port: number;
  key_type: string;
  fingerprint: string;
  first_seen_at: string;
}

export interface HostKeyPromptInfo {
  host: string;
  port: number;
  key_type: string;
  fingerprint: string;
  mismatch: boolean;
  previous_fingerprint: string | null;
}

export type ConnectStatus = "connected" | "host_key_prompt" | "auth_required";

export interface ConnectResponse {
  status: ConnectStatus;
  current_dir: string | null;
  host_key_info: HostKeyPromptInfo | null;
}

export interface ConnectRequest {
  tab_id: string;
  protocol: Protocol;
  host: string;
  port: number;
  credential_id?: string | null;
  username?: string | null;
  password?: string | null;
  remote_initial_path?: string | null;
  passive_mode?: boolean;
  accept_invalid_certs?: boolean;
  expected_host_key_fingerprint?: string | null;
  keepalive_interval_secs?: number | null;
}

export type TransferDirection = "upload" | "download";

export type TransferStatus =
  | "queued"
  | "in_progress"
  | "paused"
  | "waiting_conflict"
  | "completed"
  | "skipped"
  | "failed"
  | "cancelled";

export type ConflictAction =
  | "overwrite"
  | "overwrite_if_newer_or_diff_size"
  | "skip"
  | "auto_rename";

export interface TransferItem {
  id: string;
  tab_id: string;
  direction: TransferDirection;
  file_name: string;
  local_path: string;
  remote_path: string;
  total_bytes: number;
  transferred_bytes: number;
  speed_bps: number;
  eta_seconds: number | null;
  status: TransferStatus;
  error: string | null;
  delete_source?: boolean;
}

export interface ConflictPromptEvent {
  transfer_id: string;
  tab_id: string;
  direction: TransferDirection;
  file_name: string;
  source_size: number;
  source_modified: number | null;
  dest_size: number;
  dest_modified: number | null;
}

export interface EnqueueEntry {
  local_path: string;
  remote_path: string;
  is_dir: boolean;
}

export interface EnqueueTransferRequest {
  tab_id: string;
  direction: TransferDirection;
  items: EnqueueEntry[];
  delete_source?: boolean;
}

export interface SshConnectRequest {
  tab_id: string;
  host: string;
  port: number;
  credential_id?: string | null;
  username?: string | null;
  password?: string | null;
  initial_dir?: string | null;
  cols?: number;
  rows?: number;
  expected_host_key_fingerprint?: string | null;
  keepalive_interval_secs?: number | null;
}

export interface SshDataEvent {
  tab_id: string;
  data_b64: string;
}

export interface SshClosedEvent {
  tab_id: string;
  reason: string;
}

export interface ExternalEditSessionInfo {
  edit_id: string;
  tab_id: string;
  remote_path: string;
  local_temp_path: string;
}

export interface ExternalEditSyncedEvent {
  edit_id: string;
  tab_id: string;
  remote_path: string;
  ok: boolean;
  error: string | null;
}

export interface LocalShellOption {
  id: string;
  label: string;
  command: string;
  is_linux_like: boolean;
}

export interface LocalShellConnectRequest {
  tab_id: string;
  shell: string;
  initial_dir?: string | null;
  cols?: number;
  rows?: number;
}

export interface LinuxEnvStatus {
  is_windows: boolean;
  installed: boolean;
  install_path: string | null;
  can_uninstall: boolean;
  version: string;
  estimated_size_mb: number;
}

export interface LinuxEnvProgressEvent {
  stage: "downloading" | "verifying" | "extracting" | "initializing" | "done" | "error";
  downloaded_bytes: number;
  total_bytes: number | null;
  percent: number | null;
  message: string;
}

export interface BackendError {
  code?: string;
  message?: string;
}

export { defaultPortForProtocol } from "../utils/protocols";

export function extractErrorMessage(err: unknown): string {
  if (typeof err === "string") return err;
  if (err && typeof err === "object") {
    const be = err as BackendError;
    if (be.message) return be.message;
  }
  return "Unknown error";
}
