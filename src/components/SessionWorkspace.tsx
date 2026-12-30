import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { Plug, Unplug } from "lucide-react";
import { TerminalSolidIcon } from "./TerminalSolidIcon";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { ConsolePanel } from "./ConsolePanel";
import { HostKeyModal } from "./HostKeyModal";
import { AuthPromptModal } from "./AuthPromptModal";
import { FileExplorerPanel } from "./FileExplorerPanel";
import { TransferQueuePanel } from "./TransferQueuePanel";
import { RemoteEditorModal } from "./RemoteEditorModal";
import {
  ConfirmActionModal,
  ConfirmDeleteModal,
  PropertiesModal,
  TextPromptModal,
} from "./FileActionModals";
import { formatBytes } from "../utils/format";
import {
  extractErrorMessage,
  type ExternalEditSyncedEvent,
  type FileEntry,
  type HostKeyPromptInfo,
  type OpenTab,
} from "../types";
import { joinPath, parentLocalPath, parentRemotePath } from "../utils/paths";
import { useNavHistory } from "../utils/navHistory";
import { registerTabSnapshotProvider } from "../utils/tabTransferRegistry";

interface SessionWorkspaceProps {
  tab: OpenTab;
  isActive: boolean;
  isFocused?: boolean;
}

type ConnectionState = "idle" | "connecting" | "connected" | "disconnected" | "error";

type ModalState =
  | { kind: "mkdir"; isRemote: boolean }
  | { kind: "new_file"; isRemote: boolean }
  | { kind: "rename"; isRemote: boolean; entry: FileEntry }
  | { kind: "delete"; isRemote: boolean; entries: FileEntry[] }
  | { kind: "properties"; isRemote: boolean; entries: FileEntry[] }
  | { kind: "edit_inline"; entry: FileEntry }
  | { kind: "confirm_large_external"; entry: FileEntry }
  | null;

const EXTERNAL_EDIT_WARN_BYTES = 10 * 1024 * 1024; // 10 MiB

export function SessionWorkspace({
  tab,
  isActive,
  isFocused = true,
}: SessionWorkspaceProps) {
  const { t } = useTranslation();
  const { config, credentials, openSessionTab, closeTab } = useAppStore(
    useShallow((s) => ({
      config: s.config,
      credentials: s.credentials,
      openSessionTab: s.openSessionTab,
      closeTab: s.closeTab,
    }))
  );
  const { session, tabId, transientAuth, attachState } = tab;

  // Connection state
  const [connState, setConnState] = useState<ConnectionState>(
    attachState?.alreadyConnected ? "connected" : "idle"
  );
  const hasConnectedRef = useRef<boolean>(Boolean(attachState?.alreadyConnected));
  const [connError, setConnError] = useState<string | null>(null);
  const [hostKeyPrompt, setHostKeyPrompt] = useState<HostKeyPromptInfo | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [runtimeAuth, setRuntimeAuth] = useState<{ username: string; password?: string } | null>(
    attachState?.runtimeAuth ?? transientAuth ?? null
  );

  // Local explorer state
  const [localPath, setLocalPath] = useState(
    attachState?.localPath || session.local_initial_path || ""
  );
  const [localEntries, setLocalEntries] = useState<FileEntry[]>([]);
  const [localLoading, setLocalLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const localHistory = useNavHistory();

  // Remote explorer state
  const [remotePath, setRemotePath] = useState(
    attachState?.remotePath || session.remote_initial_path || "/"
  );
  const [remoteEntries, setRemoteEntries] = useState<FileEntry[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const remoteHistory = useNavHistory();

  // In-app file action modal state
  const [modal, setModal] = useState<ModalState>(null);
  const [osDragOver, setOsDragOver] = useState(false);
  const [externalSyncNotice, setExternalSyncNotice] = useState<{
    message: string;
    ok: boolean;
  } | null>(null);

  const linkedCred = session.credential_id
    ? credentials.find((c) => c.id === session.credential_id) ?? null
    : null;

  const loadLocalDir = useCallback(
    async (targetPath: string, recordHistory = true) => {
      setLocalLoading(true);
      setLocalError(null);
      try {
        const entries = await api.localListDir(targetPath);
        setLocalPath(targetPath);
        setLocalEntries(entries);
        if (recordHistory) {
          localHistory.push(targetPath);
        }
      } catch (err) {
        setLocalError(extractErrorMessage(err));
      } finally {
        setLocalLoading(false);
      }
    },
    [localHistory]
  );

  const loadRemoteDir = useCallback(
    async (targetPath: string, recordHistory = true) => {
      setRemoteLoading(true);
      setRemoteError(null);
      try {
        const entries = await api.remoteListDir(tabId, targetPath);
        setRemotePath(targetPath);
        setRemoteEntries(entries);
        if (recordHistory) {
          remoteHistory.push(targetPath);
        }
      } catch (err) {
        setRemoteError(extractErrorMessage(err));
      } finally {
        setRemoteLoading(false);
      }
    },
    [tabId, remoteHistory]
  );

  const connect = useCallback(
    async (opts?: {
      expectedHostKeyFingerprint?: string;
      overrideAuth?: { username: string; password?: string };
    }) => {
      setConnState("connecting");
      setConnError(null);
      setHostKeyPrompt(null);
      setShowAuthPrompt(false);

      const authToUse = opts?.overrideAuth ?? runtimeAuth;
      try {
        const res = await api.connectSession({
          tab_id: tabId,
          protocol: session.protocol,
          host: session.host,
          port: session.port,
          credential_id: session.credential_id,
          username: authToUse?.username ?? null,
          password: authToUse?.password ?? null,
          remote_initial_path: session.remote_initial_path || null,
          passive_mode: session.passive_mode,
          accept_invalid_certs: session.accept_invalid_certs,
          expected_host_key_fingerprint: opts?.expectedHostKeyFingerprint ?? null,
          keepalive_interval_secs: session.ssh_keepalive_interval_secs ?? null,
        });

        if (res.status === "host_key_prompt" && res.host_key_info) {
          setConnState("disconnected");
          setHostKeyPrompt(res.host_key_info);
          return;
        }
        if (res.status === "auth_required") {
          setConnState("disconnected");
          setShowAuthPrompt(true);
          return;
        }

        hasConnectedRef.current = true;
        setConnState("connected");
        const startDir = res.current_dir || "/";
        await loadRemoteDir(startDir);
      } catch (err) {
        setConnState("error");
        setConnError(extractErrorMessage(err));
      }
    },
    [tabId, session, runtimeAuth, loadRemoteDir]
  );

  const handleDisconnect = async () => {
    await api.disconnectSession(tabId).catch(() => {});
    setConnState("disconnected");
    setRemoteEntries([]);
  };

  const connStateRef = useRef<ConnectionState>(connState);
  connStateRef.current = connState;
  const localPathRef = useRef<string>(localPath);
  localPathRef.current = localPath;
  const remotePathRef = useRef<string>(remotePath);
  remotePathRef.current = remotePath;
  const runtimeAuthRef = useRef<{ username: string; password?: string } | null>(runtimeAuth);
  runtimeAuthRef.current = runtimeAuth;

  useEffect(() => {
    return registerTabSnapshotProvider(tabId, () => ({
      alreadyConnected: connStateRef.current === "connected",
      localPath: localPathRef.current,
      remotePath: remotePathRef.current,
      runtimeAuth: runtimeAuthRef.current,
    }));
  }, [tabId]);

  useEffect(() => {
    let active = true;
    const connectTimer = window.setTimeout(() => {
      if (!active) return;
      (async () => {
        const startLocal =
          attachState?.localPath ||
          session.local_initial_path ||
          (await api.getDefaultLocalDir().catch(() => "/"));
        if (active && startLocal) {
          loadLocalDir(startLocal);
        }
      })();
      if (attachState?.alreadyConnected) {
        loadRemoteDir(attachState.remotePath || session.remote_initial_path || "/");
      } else {
        connect();
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(connectTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Execute modal actions
  const executeMkdir = async (isRemote: boolean, name: string) => {
    setModal(null);
    try {
      if (isRemote) {
        await api.remoteMkdir(tabId, joinPath(remotePath, name, false));
        await loadRemoteDir(remotePath, false);
      } else {
        await api.localMkdir(joinPath(localPath, name, true));
        await loadLocalDir(localPath, false);
      }
    } catch (err) {
      if (isRemote) setRemoteError(extractErrorMessage(err));
      else setLocalError(extractErrorMessage(err));
    }
  };

  const executeCreateFile = async (isRemote: boolean, name: string) => {
    setModal(null);
    try {
      if (isRemote) {
        await api.remoteCreateFile(tabId, joinPath(remotePath, name, false));
        await loadRemoteDir(remotePath, false);
      } else {
        await api.localCreateFile(joinPath(localPath, name, true));
        await loadLocalDir(localPath, false);
      }
    } catch (err) {
      if (isRemote) setRemoteError(extractErrorMessage(err));
      else setLocalError(extractErrorMessage(err));
    }
  };

  const executeRename = async (isRemote: boolean, entry: FileEntry, nextName: string) => {
    setModal(null);
    if (nextName === entry.name) return;
    try {
      if (isRemote) {
        await api.remoteRename(tabId, entry.path, joinPath(remotePath, nextName, false));
        await loadRemoteDir(remotePath);
      } else {
        await api.localRename(entry.path, joinPath(localPath, nextName, true));
        await loadLocalDir(localPath);
      }
    } catch (err) {
      if (isRemote) setRemoteError(extractErrorMessage(err));
      else setLocalError(extractErrorMessage(err));
    }
  };

  const executeDelete = async (isRemote: boolean, entries: FileEntry[]) => {
    setModal(null);
    try {
      for (const entry of entries) {
        if (isRemote) {
          const recursive = entry.is_dir && !entry.is_symlink;
          await api.remoteDelete(tabId, entry.path, entry.is_dir, recursive);
        } else {
          await api.localDelete(entry.path, entry.is_dir);
        }
      }
      if (isRemote) await loadRemoteDir(remotePath, false);
      else await loadLocalDir(localPath, false);
    } catch (err) {
      if (isRemote) setRemoteError(extractErrorMessage(err));
      else setLocalError(extractErrorMessage(err));
    }
  };

  const executeChmod = async (entries: FileEntry[], mode: number) => {
    let changedAny = false;
    try {
      for (const entry of entries) {
        await api.remoteChmod(tabId, entry.path, mode);
        changedAny = true;
      }
    } catch (err) {
      setRemoteError(extractErrorMessage(err));
    } finally {
      if (changedAny) {
        await loadRemoteDir(remotePath, false);
      }
    }
  };

  const openExternalNow = useCallback(
    async (entry: FileEntry) => {
      setRemoteError(null);
      try {
        await api.remoteOpenExternal(tabId, entry.path);
        setExternalSyncNotice({
          message: t("editor.external_opened", { name: entry.name }),
          ok: true,
        });
      } catch (err) {
        setRemoteError(extractErrorMessage(err));
      }
    },
    [tabId, t]
  );

  const handleOpenExternal = useCallback(
    async (entry: FileEntry) => {
      const maxMb = Math.min(100, Math.max(1, config.external_editor_max_size_mb ?? 10));
      const maxBytes = maxMb * 1024 * 1024;
      if (entry.size > EXTERNAL_EDIT_WARN_BYTES && entry.size <= maxBytes) {
        setModal({ kind: "confirm_large_external", entry });
        return;
      }
      await openExternalNow(entry);
    },
    [config.external_editor_max_size_mb, openExternalNow]
  );

  // Listen for external editor auto-upload sync events
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    let clearTimer: number | null = null;
    listen<ExternalEditSyncedEvent>("external-edit-synced", (event) => {
      if (cancelled || event.payload.tab_id !== tabId) return;
      const name = event.payload.remote_path.split("/").pop() ?? event.payload.remote_path;
      if (event.payload.ok) {
        setExternalSyncNotice({
          message: t("editor.external_synced", { name }),
          ok: true,
        });
        loadRemoteDir(remotePath, false);
      } else {
        setExternalSyncNotice({
          message: `${name}: ${event.payload.error ?? t("workspace.status_error")}`,
          ok: false,
        });
      }
      if (clearTimer !== null) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => setExternalSyncNotice(null), 4000);
    }).then((fn) => {
      if (cancelled) fn();
      else unlisten = fn;
    });
    return () => {
      cancelled = true;
      if (clearTimer !== null) window.clearTimeout(clearTimer);
      unlisten?.();
    };
  }, [tabId, remotePath, loadRemoteDir, t]);

  // Enqueue uploads (Local -> Remote)
  const handleUploadEntries = useCallback(
    async (entries: FileEntry[], deleteSource = false) => {
      if (connState !== "connected" || entries.length === 0) return;
      try {
        await api.enqueueTransfers({
          tab_id: tabId,
          direction: "upload",
          delete_source: deleteSource,
          items: entries.map((e) => ({
            local_path: e.path,
            remote_path: joinPath(remotePath, e.name, false),
            is_dir: e.is_dir,
          })),
        });
      } catch (err) {
        setRemoteError(extractErrorMessage(err));
      }
    },
    [connState, tabId, remotePath]
  );

  // Enqueue downloads (Remote -> Local)
  const handleDownloadEntries = useCallback(
    async (entries: FileEntry[], deleteSource = false) => {
      if (connState !== "connected" || entries.length === 0 || !localPath) return;
      try {
        await api.enqueueTransfers({
          tab_id: tabId,
          direction: "download",
          delete_source: deleteSource,
          items: entries.map((e) => ({
            local_path: joinPath(localPath, e.name, true),
            remote_path: e.path,
            is_dir: e.is_dir,
          })),
        });
      } catch (err) {
        setLocalError(extractErrorMessage(err));
      }
    },
    [connState, tabId, localPath]
  );

  const handleMoveLocalToRemote = useCallback(
    (entries: FileEntry[]) => handleUploadEntries(entries, true),
    [handleUploadEntries]
  );

  const handleMoveRemoteToLocal = useCallback(
    (entries: FileEntry[]) => handleDownloadEntries(entries, true),
    [handleDownloadEntries]
  );

  // Auto-refresh destination (and source on move) panel when a transfer finishes for this tab
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    listen<{ tab_id: string; direction: "upload" | "download"; delete_source?: boolean }>(
      "transfer-completed",
      (event) => {
        if (cancelled || event.payload.tab_id !== tabId) return;
        if (event.payload.delete_source) {
          loadRemoteDir(remotePath, false);
          loadLocalDir(localPath, false);
        } else if (event.payload.direction === "upload") {
          loadRemoteDir(remotePath, false);
        } else {
          loadLocalDir(localPath, false);
        }
      }
    ).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unlisten = fn;
      }
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [tabId, remotePath, localPath, loadRemoteDir, loadLocalDir]);

  // Native OS-to-App Drag & Drop upload (RF-13)
  useEffect(() => {
    if (!isActive || !isFocused) return;
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (cancelled || connState !== "connected") return;
        if (event.payload.type === "over" || event.payload.type === "enter") {
          setOsDragOver(true);
        } else if (event.payload.type === "leave") {
          setOsDragOver(false);
        } else if (event.payload.type === "drop") {
          setOsDragOver(false);
          const paths = event.payload.paths;
          if (paths.length === 0) return;
          const items = paths.map((p) => {
            const name = p.split(/[\\/]/).filter(Boolean).pop() ?? p;
            return {
              local_path: p,
              remote_path: joinPath(remotePath, name, false),
              is_dir: false, // Backend checks Path::is_dir() automatically
            };
          });
          api
            .enqueueTransfers({
              tab_id: tabId,
              direction: "upload",
              items,
            })
            .catch((err) => setRemoteError(extractErrorMessage(err)));
        }
      })
      .then((fn) => {
        if (cancelled) {
          fn();
        } else {
          unlisten = fn;
        }
      });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [isActive, isFocused, connState, tabId, remotePath]);

  const vHandleClass =
    "h-1 bg-zinc-200 dark:bg-zinc-800 hover:bg-indigo-500/70 active:bg-indigo-500 transition-colors cursor-row-resize";
  const hHandleClass =
    "w-1 bg-zinc-200 dark:bg-zinc-800 hover:bg-indigo-500/70 active:bg-indigo-500 transition-colors cursor-col-resize";

  return (
    <div className={`flex-1 min-h-0 flex flex-col ${isActive ? "" : "hidden"}`}>
      {/* Session Status Bar */}
      <div className="h-9 shrink-0 px-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connState === "connected"
                ? "bg-emerald-500"
                : connState === "connecting"
                ? "bg-amber-500 animate-pulse"
                : connState === "error"
                ? "bg-red-500"
                : "bg-zinc-400"
            }`}
          />
          <span className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300 truncate">
            {session.protocol}://{session.host}:{session.port}
          </span>
          <span className="text-[11px] text-zinc-500">
            •{" "}
            {connState === "connected"
              ? t("workspace.status_connected")
              : connState === "connecting"
              ? t("workspace.status_connecting")
              : connState === "error"
              ? t("workspace.status_error")
              : t("workspace.status_disconnected")}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {session.protocol === "sftp" && connState === "connected" && (
            <button
              type="button"
              onClick={() =>
                openSessionTab(
                  {
                    ...session,
                    id: `ssh-from-${session.id}`,
                    name: `${session.name} (SSH)`,
                    protocol: "ssh",
                    remote_initial_path: remotePath,
                  },
                  runtimeAuth ?? undefined
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-950/70 cursor-pointer"
            >
              <TerminalSolidIcon className="w-3.5 h-3.5" />
              {t("workspace.open_ssh_here")}
            </button>
          )}
          {connState === "connected" ? (
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Unplug className="w-3 h-3" />
              {t("workspace.disconnect")}
            </button>
          ) : (
            <button
              type="button"
              disabled={connState === "connecting"}
              onClick={() => connect()}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
            >
              <Plug className="w-3 h-3" />
              {t("workspace.reconnect")}
            </button>
          )}
        </div>
      </div>

      {/* Resizable Modular Panels */}
      <div className="flex-1 min-h-0">
        <PanelGroup direction="vertical">
          <Panel id="explorers" order={1} defaultSize={65} minSize={25}>
            <PanelGroup direction="horizontal">
              {config.ui_show_local_panel && (
                <>
                  <Panel id="local" order={1} defaultSize={50} minSize={20}>
                    <FileExplorerPanel
                      title={t("workspace.panel_local")}
                      path={localPath}
                      entries={localEntries}
                      loading={localLoading}
                      error={localError}
                      onDismissError={() => setLocalError(null)}
                      isRemote={false}
                      onNavigate={(p) => loadLocalDir(p, true)}
                      onFetchSubdirs={(p) => api.localListDir(p)}
                      onParentDir={() => loadLocalDir(parentLocalPath(localPath), true)}
                      onRefresh={() => loadLocalDir(localPath, false)}
                      onNewFolder={() => setModal({ kind: "mkdir", isRemote: false })}
                      onNewFile={() => setModal({ kind: "new_file", isRemote: false })}
                      canGoBack={localHistory.canGoBack}
                      canGoForward={localHistory.canGoForward}
                      onGoBack={() => {
                        const target = localHistory.back();
                        if (target) loadLocalDir(target, false);
                      }}
                      onGoForward={() => {
                        const target = localHistory.forward();
                        if (target) loadLocalDir(target, false);
                      }}
                      onRename={(entry) =>
                        setModal({ kind: "rename", isRemote: false, entry })
                      }
                      onDelete={(entries) =>
                        setModal({ kind: "delete", isRemote: false, entries })
                      }
                      onProperties={(entries) =>
                        setModal({ kind: "properties", isRemote: false, entries })
                      }
                      onTransfer={
                        connState === "connected" ? handleUploadEntries : undefined
                      }
                      onMove={
                        connState === "connected" ? handleMoveLocalToRemote : undefined
                      }
                      onDropFromOpposite={
                        connState === "connected" ? handleDownloadEntries : undefined
                      }
                    />
                  </Panel>
                  <PanelResizeHandle className={hHandleClass} />
                </>
              )}

              <Panel id="remote" order={2} defaultSize={50} minSize={20}>
                <FileExplorerPanel
                  title={t("workspace.panel_remote")}
                  path={remotePath}
                  entries={remoteEntries}
                  loading={remoteLoading || connState === "connecting"}
                  error={connError ?? remoteError}
                  onDismissError={() => {
                    setConnError(null);
                    setRemoteError(null);
                  }}
                  isRemote={true}
                  disabled={connState !== "connected"}
                  onNavigate={(p) => loadRemoteDir(p, true)}
                  onFetchSubdirs={(p) => api.remoteListDir(tabId, p)}
                  onParentDir={() => loadRemoteDir(parentRemotePath(remotePath), true)}
                  onRefresh={() => loadRemoteDir(remotePath, false)}
                  onNewFolder={() => setModal({ kind: "mkdir", isRemote: true })}
                  onNewFile={() => setModal({ kind: "new_file", isRemote: true })}
                  canGoBack={remoteHistory.canGoBack}
                  canGoForward={remoteHistory.canGoForward}
                  onGoBack={() => {
                    const target = remoteHistory.back();
                    if (target) loadRemoteDir(target, false);
                  }}
                  onGoForward={() => {
                    const target = remoteHistory.forward();
                    if (target) loadRemoteDir(target, false);
                  }}
                  onRename={(entry) =>
                    setModal({ kind: "rename", isRemote: true, entry })
                  }
                  onDelete={(entries) =>
                    setModal({ kind: "delete", isRemote: true, entries })
                  }
                  onProperties={(entries) =>
                    setModal({ kind: "properties", isRemote: true, entries })
                  }
                  onTransfer={handleDownloadEntries}
                  onMove={handleMoveRemoteToLocal}
                  onDropFromOpposite={handleUploadEntries}
                  onEditInline={(entry) => setModal({ kind: "edit_inline", entry })}
                  onOpenExternal={handleOpenExternal}
                />
              </Panel>
            </PanelGroup>
          </Panel>

          {config.ui_show_command_panel && (
            <>
              <PanelResizeHandle className={vHandleClass} />
              <Panel id="console" order={2} defaultSize={20} minSize={12}>
                <ConsolePanel
                  tabId={tabId}
                  protocol={session.protocol}
                  connected={connState === "connected"}
                />
              </Panel>
            </>
          )}

          {config.ui_show_queue_panel && (
            <>
              <PanelResizeHandle className={vHandleClass} />
              <Panel id="queue" order={3} defaultSize={18} minSize={12}>
                <TransferQueuePanel />
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>

      {/* Native OS Drag & Drop Upload Overlay */}
      {osDragOver && (
        <div className="pointer-events-none fixed inset-0 z-40 bg-indigo-500/10 ring-4 ring-inset ring-indigo-500 flex items-center justify-center">
          <div className="px-5 py-3 rounded-2xl bg-indigo-600 text-white text-sm font-medium shadow-2xl">
            {t("workspace.drop_to_upload")} ({remotePath})
          </div>
        </div>
      )}

      {/* File Action Modals */}
      {modal?.kind === "mkdir" && (
        <TextPromptModal
          title={t("workspace.new_folder")}
          label={t("workspace.new_folder_prompt")}
          confirmLabel={t("app.create")}
          onConfirm={(name) => executeMkdir(modal.isRemote, name)}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.kind === "rename" && (
        <TextPromptModal
          title={t("workspace.rename")}
          label={t("workspace.rename_prompt")}
          initialValue={modal.entry.name}
          confirmLabel={t("app.save")}
          selectStem={!modal.entry.is_dir}
          onConfirm={(nextName) => executeRename(modal.isRemote, modal.entry, nextName)}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.kind === "new_file" && (
        <TextPromptModal
          title={t("workspace.new_file")}
          label={t("workspace.new_file_prompt")}
          confirmLabel={t("app.create")}
          onConfirm={(name) => executeCreateFile(modal.isRemote, name)}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.kind === "delete" && (
        <ConfirmDeleteModal
          entries={modal.entries}
          isRemote={modal.isRemote}
          onConfirm={() => executeDelete(modal.isRemote, modal.entries)}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.kind === "properties" && (
        <PropertiesModal
          entries={modal.entries}
          isRemote={modal.isRemote}
          onApplyChmod={
            modal.isRemote ? (mode) => executeChmod(modal.entries, mode) : undefined
          }
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "edit_inline" && (
        <RemoteEditorModal
          tabId={tabId}
          entry={modal.entry}
          onSaved={() => loadRemoteDir(remotePath, false)}
          onOpenExternal={(entry) => {
            setModal(null);
            void handleOpenExternal(entry);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "confirm_large_external" && (
        <ConfirmActionModal
          title={t("editor.large_file_confirm_title")}
          message={t("editor.large_file_confirm_message", {
            name: modal.entry.name,
            size: formatBytes(modal.entry.size),
          })}
          confirmLabel={t("editor.open_external")}
          danger={false}
          onConfirm={() => {
            const target = modal.entry;
            setModal(null);
            void openExternalNow(target);
          }}
          onCancel={() => setModal(null)}
        />
      )}

      {externalSyncNotice && (
        <div
          className={`fixed bottom-4 right-4 z-40 px-3.5 py-2 rounded-xl text-xs font-medium shadow-xl border ${
            externalSyncNotice.ok
              ? "bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
              : "bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200"
          }`}
        >
          {externalSyncNotice.message}
        </div>
      )}

      {/* SFTP TOFU Host Key Verification Modal */}
      {hostKeyPrompt && (
        <HostKeyModal
          info={hostKeyPrompt}
          onTrust={() =>
            connect({ expectedHostKeyFingerprint: hostKeyPrompt.fingerprint })
          }
          onCancel={() => {
            setHostKeyPrompt(null);
            if (!hasConnectedRef.current) {
              closeTab(tabId);
            }
          }}
        />
      )}

      {/* On-the-fly Authentication Modal */}
      {showAuthPrompt && (
        <AuthPromptModal
          host={session.host}
          port={session.port}
          protocol={session.protocol}
          initialUsername={linkedCred?.username ?? ""}
          onSubmit={(username, password) => {
            const auth = { username, password };
            setRuntimeAuth(auth);
            connect({ overrideAuth: auth });
          }}
          onCancel={() => {
            setShowAuthPrompt(false);
            if (!hasConnectedRef.current) {
              closeTab(tabId);
            }
          }}
        />
      )}
    </div>
  );
}
