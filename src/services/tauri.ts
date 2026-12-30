import { invoke } from "@tauri-apps/api/core";
import type {
  AppConfig,
  ConflictAction,
  ConnectRequest,
  ConnectResponse,
  CredentialInput,
  CredentialSummary,
  EnqueueTransferRequest,
  ExportOptions,
  ExportSummary,
  ExternalImportCommitRequest,
  ExternalImportPreview,
  FileEntry,
  Folder,
  FolderInput,
  ImportCommitRequest,
  ImportPreview,
  ImportResult,
  KnownHost,
  LinuxEnvStatus,
  LocalShellConnectRequest,
  LocalShellOption,
  SecurityMode,
  SecurityStatus,
  Session,
  SessionInput,
  SshConnectRequest,
  TransferItem,
  UpdateCheckResult,
  VaultInfo,
} from "../types";

export const api = {
  // Security
  getSecurityStatus: () => invoke<SecurityStatus>("get_security_status"),
  setupSecurityMode: (mode: SecurityMode, masterPassword?: string) =>
    invoke<SecurityStatus>("setup_security_mode", {
      mode,
      masterPassword: masterPassword ?? null,
    }),
  unlockVault: (password: string) =>
    invoke<SecurityStatus>("unlock_vault", { password }),
  lockVault: () => invoke<SecurityStatus>("lock_vault"),
  changeSecurityMode: (
    targetMode: SecurityMode,
    currentPassword?: string,
    newPassword?: string
  ) =>
    invoke<SecurityStatus>("change_security_mode", {
      targetMode,
      currentPassword: currentPassword ?? null,
      newPassword: newPassword ?? null,
    }),
  generateRecoveryKey: (currentPassword: string) =>
    invoke<SecurityStatus>("generate_recovery_key", { currentPassword }),
  recoverVaultWithKey: (recoveryKey: string, newPassword: string) =>
    invoke<SecurityStatus>("recover_vault_with_key", {
      recoveryKey,
      newPassword,
    }),

  // Vault location & multi-vault management
  getVaultInfo: () => invoke<VaultInfo>("get_vault_info"),
  createVault: (path: string) => invoke<SecurityStatus>("create_vault", { path }),
  openVault: (path: string) => invoke<SecurityStatus>("open_vault", { path }),
  moveVault: (newPath: string, deleteOld: boolean) =>
    invoke<VaultInfo>("move_vault", { newPath, deleteOld }),
  useDefaultVault: () => invoke<SecurityStatus>("use_default_vault"),
  removeRecentVault: (path: string) =>
    invoke<VaultInfo>("remove_recent_vault", { path }),

  // Credentials
  listCredentials: () => invoke<CredentialSummary[]>("list_credentials"),
  createCredential: (input: CredentialInput) =>
    invoke<CredentialSummary>("create_credential", { input }),
  updateCredential: (id: string, input: CredentialInput) =>
    invoke<CredentialSummary>("update_credential", { id, input }),
  deleteCredential: (id: string) => invoke<void>("delete_credential", { id }),

  // Folders
  listFolders: () => invoke<Folder[]>("list_folders"),
  createFolder: (input: FolderInput) =>
    invoke<Folder>("create_folder", { input }),
  updateFolder: (id: string, input: FolderInput) =>
    invoke<Folder>("update_folder", { id, input }),
  deleteFolder: (id: string, deleteChildren = false) =>
    invoke<void>("delete_folder", { id, deleteChildren }),

  // Sessions
  listSessions: () => invoke<Session[]>("list_sessions"),
  createSession: (input: SessionInput) =>
    invoke<Session>("create_session", { input }),
  updateSession: (id: string, input: SessionInput) =>
    invoke<Session>("update_session", { id, input }),
  deleteSession: (id: string) => invoke<void>("delete_session", { id }),
  markSessionOpened: (id: string) =>
    invoke<string>("mark_session_opened", { id }),
  reorderTreeItems: (
    kind: "folder" | "session",
    parentId: string | null,
    orderedIds: string[]
  ) =>
    invoke<void>("reorder_tree_items", {
      kind,
      parentId,
      orderedIds,
    }),
  bulkMoveTreeItems: (
    folderIds: string[],
    sessionIds: string[],
    targetFolderId: string | null
  ) =>
    invoke<void>("bulk_move_tree_items", {
      folderIds,
      sessionIds,
      targetFolderId,
    }),
  bulkCloneSessions: (sessionIds: string[], copySuffix?: string) =>
    invoke<Session[]>("bulk_clone_sessions", {
      sessionIds,
      copySuffix: copySuffix ?? null,
    }),
  bulkDeleteTreeItems: (
    folderIds: string[],
    sessionIds: string[],
    deleteChildren = false
  ) =>
    invoke<void>("bulk_delete_tree_items", {
      folderIds,
      sessionIds,
      deleteChildren,
    }),
  bulkUpdateIconColor: (
    folderIds: string[],
    sessionIds: string[],
    iconColor: string | null
  ) =>
    invoke<void>("bulk_update_icon_color", {
      folderIds,
      sessionIds,
      iconColor,
    }),

  // Config
  getAppConfig: () => invoke<AppConfig>("get_app_config"),
  updateAppConfig: (config: AppConfig) =>
    invoke<AppConfig>("update_app_config", { config }),

  // Updates
  checkForUpdates: () => invoke<UpdateCheckResult>("check_for_updates"),

  // Portability
  exportData: (options: ExportOptions) =>
    invoke<string>("export_data", { options }),
  writeBackupFile: (path: string, content: string) =>
    invoke<void>("write_backup_file", { path, content }),
  readBackupFile: (path: string) =>
    invoke<string>("read_backup_file", { path }),
  previewImport: (rawJson: string, importPassword?: string) =>
    invoke<ImportPreview>("preview_import", {
      rawJson,
      importPassword: importPassword ?? null,
    }),
  commitImport: (request: ImportCommitRequest) =>
    invoke<ImportResult>("commit_import", { request }),
  previewExternalImport: (filename: string, content: string) =>
    invoke<ExternalImportPreview>("preview_external_import", {
      filename,
      content,
    }),
  commitExternalImport: (request: ExternalImportCommitRequest) =>
    invoke<ImportResult>("commit_external_import", { request }),
  inspectExportBundle: (rawJson: string) =>
    invoke<ExportSummary>("inspect_export_bundle", { rawJson }),
  setupFromJson: (
    rawJson: string,
    mode: SecurityMode,
    importPassword?: string,
    masterPassword?: string
  ) =>
    invoke<SecurityStatus>("setup_from_json", {
      rawJson,
      importPassword: importPassword ?? null,
      mode,
      masterPassword: masterPassword ?? null,
    }),

  // Local Filesystem
  getDefaultLocalDir: () => invoke<string>("get_default_local_dir"),
  localListRoots: () => invoke<string[]>("local_list_roots"),
  localListDir: (path: string) => invoke<FileEntry[]>("local_list_dir", { path }),
  localMkdir: (path: string) => invoke<void>("local_mkdir", { path }),
  localCreateFile: (path: string) => invoke<void>("local_create_file", { path }),
  localRename: (from: string, to: string) =>
    invoke<void>("local_rename", { from, to }),
  localDelete: (path: string, isDir: boolean) =>
    invoke<void>("local_delete", { path, isDir }),

  // Remote Protocol Engine
  connectSession: (request: ConnectRequest) =>
    invoke<ConnectResponse>("connect_session", { request }),
  disconnectSession: (tabId: string) =>
    invoke<void>("disconnect_session", { tabId }),
  remotePwd: (tabId: string) => invoke<string>("remote_pwd", { tabId }),
  remoteListDir: (tabId: string, path: string) =>
    invoke<FileEntry[]>("remote_list_dir", { tabId, path }),
  remoteMkdir: (tabId: string, path: string) =>
    invoke<void>("remote_mkdir", { tabId, path }),
  remoteCreateFile: (tabId: string, path: string) =>
    invoke<void>("remote_create_file", { tabId, path }),
  remoteRename: (tabId: string, from: string, to: string) =>
    invoke<void>("remote_rename", { tabId, from, to }),
  remoteDelete: (tabId: string, path: string, isDir: boolean, recursive = false) =>
    invoke<void>("remote_delete", { tabId, path, isDir, recursive }),
  remoteChmod: (tabId: string, path: string, mode: number) =>
    invoke<void>("remote_chmod", { tabId, path, mode }),
  sendRawCommand: (tabId: string, command: string) =>
    invoke<string>("send_raw_command", { tabId, command }),
  listKnownHosts: () => invoke<KnownHost[]>("list_known_hosts"),
  deleteKnownHost: (id: string) => invoke<void>("delete_known_host", { id }),

  // Remote File Editor (Dual Mode)
  remoteReadTextFile: (tabId: string, remotePath: string) =>
    invoke<string>("remote_read_text_file", { tabId, remotePath }),
  remoteWriteTextFile: (tabId: string, remotePath: string, content: string) =>
    invoke<void>("remote_write_text_file", { tabId, remotePath, content }),
  remoteOpenExternal: (tabId: string, remotePath: string) =>
    invoke<import("../types").ExternalEditSessionInfo>("remote_open_external", {
      tabId,
      remotePath,
    }),

  // Transfer Queue
  enqueueTransfers: (request: EnqueueTransferRequest) =>
    invoke<TransferItem[]>("enqueue_transfers", { request }),
  listTransfers: () => invoke<TransferItem[]>("list_transfers"),
  pauseTransfer: (id: string) => invoke<void>("pause_transfer", { id }),
  resumeTransfer: (id: string) => invoke<void>("resume_transfer", { id }),
  retryTransfer: (id: string) => invoke<void>("retry_transfer", { id }),
  cancelTransfer: (id: string) => invoke<void>("cancel_transfer", { id }),
  pauseAllTransfers: () => invoke<void>("pause_all_transfers"),
  resumeAllTransfers: () => invoke<void>("resume_all_transfers"),
  cancelAllTransfers: () => invoke<void>("cancel_all_transfers"),
  clearCompletedTransfers: () => invoke<void>("clear_completed_transfers"),
  removeTransfers: (ids: string[]) => invoke<void>("remove_transfers", { ids }),
  resolveTransferConflict: (
    transferId: string,
    action: ConflictAction,
    applyToAll: boolean
  ) =>
    invoke<void>("resolve_transfer_conflict", {
      transferId,
      action,
      applyToAll,
    }),

  // SSH & Local Terminal
  listLocalShells: () => invoke<LocalShellOption[]>("list_local_shells"),
  localShellConnect: (request: LocalShellConnectRequest) =>
    invoke<ConnectResponse>("local_shell_connect", { request }),
  getLinuxEnvStatus: () => invoke<LinuxEnvStatus>("get_linux_env_status"),
  installLinuxEnv: () => invoke<LinuxEnvStatus>("install_linux_env"),
  importLinuxEnvArchive: (archivePath: string) =>
    invoke<LinuxEnvStatus>("import_linux_env_archive", { archivePath }),
  uninstallLinuxEnv: () => invoke<LinuxEnvStatus>("uninstall_linux_env"),
  sshConnect: (request: SshConnectRequest) =>
    invoke<ConnectResponse>("ssh_connect", { request }),
  sshDisclaimerRespond: (requestId: string, accept: boolean) =>
    invoke<void>("ssh_disclaimer_respond", { requestId, accept }),
  sshWrite: (tabId: string, data: string) =>
    invoke<void>("ssh_write", { tabId, data }),
  sshResize: (tabId: string, cols: number, rows: number) =>
    invoke<void>("ssh_resize", { tabId, cols, rows }),
  sshDisconnect: (tabId: string) =>
    invoke<void>("ssh_disconnect", { tabId }),
  sshStartLog: (tabId: string, filePath: string) =>
    invoke<void>("ssh_start_log", { tabId, filePath }),
  sshStopLog: (tabId: string) =>
    invoke<void>("ssh_stop_log", { tabId }),

  // Multi-window / Detachable Tabs
  detachTabToWindow: (
    tabId: string,
    title: string,
    payload: import("../types").DetachedTabPayload
  ) => invoke<string>("detach_tab_to_window", { tabId, title, payload }),
  takeDetachedTabPayload: (windowLabel: string) =>
    invoke<import("../types").DetachedTabPayload | null>(
      "take_detached_tab_payload",
      { windowLabel }
    ),
  reattachTabToMain: (
    windowLabel: string,
    payload: import("../types").DetachedTabPayload
  ) => invoke<void>("reattach_tab_to_main", { windowLabel, payload }),
  closeDetachedWindow: (windowLabel: string) =>
    invoke<void>("close_detached_window", { windowLabel }),
};
