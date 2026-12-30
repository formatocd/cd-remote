import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpFromLine,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus,
  FolderPlus,
  Loader2,
  LocateFixed,
  Plug,
  RefreshCw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { formatBytes } from "../utils/format";
import { joinPath, parentRemotePath } from "../utils/paths";
import { useNavHistory } from "../utils/navHistory";
import {
  EMPTY_TYPE_AHEAD,
  resolveTypeAhead,
  type TypeAheadState,
} from "../utils/typeAhead";
import { registerTabSnapshotProvider } from "../utils/tabTransferRegistry";
import { FileIcon } from "./FileIcon";
import { FileContextMenu, type ContextMenuState } from "./FileContextMenu";
import {
  ConfirmActionModal,
  ConfirmDeleteModal,
  PropertiesModal,
  TextPromptModal,
} from "./FileActionModals";
import { HostKeyModal } from "./HostKeyModal";
import { AuthPromptModal } from "./AuthPromptModal";
import { RemoteEditorModal } from "./RemoteEditorModal";
import {
  extractErrorMessage,
  type ExternalEditSyncedEvent,
  type FileEntry,
  type HostKeyPromptInfo,
  type OpenTab,
} from "../types";

interface SshSftpSidebarPanelProps {
  tab: OpenTab;
  isVisible: boolean;
}

type ConnectionState = "idle" | "connecting" | "connected" | "disconnected" | "error";

type ModalState =
  | { kind: "mkdir" }
  | { kind: "new_file" }
  | { kind: "rename"; entry: FileEntry }
  | { kind: "delete"; entries: FileEntry[] }
  | { kind: "properties"; entries: FileEntry[] }
  | { kind: "edit_inline"; entry: FileEntry }
  | { kind: "confirm_large_external"; entry: FileEntry }
  | null;

const EXTERNAL_EDIT_WARN_BYTES = 10 * 1024 * 1024; // 10 MiB

function isEntryHidden(entry: FileEntry): boolean {
  return Boolean(entry.is_hidden || entry.name.startsWith("."));
}

function resolveRemoteCwd(
  rawCwd: string | null | undefined,
  homeDir: string | null
): string | null {
  if (!rawCwd) return null;
  if (rawCwd.startsWith("/")) return rawCwd;
  if (rawCwd === "~") return homeDir;
  if (rawCwd.startsWith("~/")) {
    return homeDir ? joinPath(homeDir, rawCwd.slice(2), false) : null;
  }
  return null;
}

export function SshSftpSidebarPanel({ tab, isVisible }: SshSftpSidebarPanelProps) {
  const { t } = useTranslation();
  const { session, tabId, transientAuth, attachState } = tab;
  const sftpTabId = `${tabId}:sftp`;

  const { config, credentials, transfers, sshRuntime, openSessionTab, closeSftpSidebarForTab } = useAppStore(
    useShallow((s) => ({
      config: s.config,
      credentials: s.credentials,
      transfers: s.transfers,
      sshRuntime: s.sshRuntimeState[tabId],
      openSessionTab: s.openSessionTab,
      closeSftpSidebarForTab: s.closeSftpSidebarForTab,
    }))
  );

  const [connState, setConnState] = useState<ConnectionState>(
    attachState?.sftpAlreadyConnected ? "connected" : "idle"
  );
  const [connError, setConnError] = useState<string | null>(null);
  const [hostKeyPrompt, setHostKeyPrompt] = useState<HostKeyPromptInfo | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [runtimeAuth, setRuntimeAuth] = useState<{ username: string; password?: string } | null>(
    attachState?.runtimeAuth ?? sshRuntime?.runtimeAuth ?? transientAuth ?? null
  );

  const [remotePath, setRemotePath] = useState<string>(attachState?.sftpRemotePath || "/");
  const [pathInput, setPathInput] = useState<string>(attachState?.sftpRemotePath || "/");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [followTerminal, setFollowTerminal] = useState(true);
  const [showHidden, setShowHidden] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [anchorIndex, setAnchorIndex] = useState<number | null>(null);
  const [cursorIndex, setCursorIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [osDragOver, setOsDragOver] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [copiedPath, setCopiedPath] = useState(false);
  const navHistory = useNavHistory();

  const panelRef = useRef<HTMLDivElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const typeAheadRef = useRef<TypeAheadState>(EMPTY_TYPE_AHEAD);
  const lastDownloadDirRef = useRef<string | null>(session.local_initial_path || null);
  const homeDirRef = useRef<string | null>(null);
  const hasConnectedRef = useRef<boolean>(Boolean(attachState?.sftpAlreadyConnected));
  const wasDisconnectedBySshRef = useRef<boolean>(false);
  const prevSshConnectedRef = useRef<boolean>(Boolean(sshRuntime?.connected));
  const connStateRef = useRef<ConnectionState>(connState);
  connStateRef.current = connState;
  const mountedRef = useRef<boolean>(true);
  const loadSeqRef = useRef<number>(0);
  const remotePathRef = useRef<string>(remotePath);
  remotePathRef.current = remotePath;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const linkedCred = credentials.find((c) => c.id === session.credential_id);

  // Sync runtimeAuth from SSH terminal if it arrived after mount
  useEffect(() => {
    if (sshRuntime?.runtimeAuth && !runtimeAuth) {
      setRuntimeAuth(sshRuntime.runtimeAuth);
    }
  }, [sshRuntime?.runtimeAuth, runtimeAuth]);

  const loadRemoteDir = useCallback(
    async (targetPath: string, recordHistory = true) => {
      const seq = ++loadSeqRef.current;
      setLoading(true);
      setListError(null);
      try {
        const list = await api.remoteListDir(sftpTabId, targetPath);
        if (!mountedRef.current || seq !== loadSeqRef.current) return;
        setRemotePath(targetPath);
        setPathInput(targetPath);
        setEntries(list);
        if (recordHistory) {
          navHistory.push(targetPath);
        }
      } catch (err) {
        if (!mountedRef.current || seq !== loadSeqRef.current) return;
        setListError(extractErrorMessage(err));
      } finally {
        if (mountedRef.current && seq === loadSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [sftpTabId, navHistory]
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

      const authToUse =
        opts?.overrideAuth ?? runtimeAuth ?? sshRuntime?.runtimeAuth ?? transientAuth;
      const initialRemotePath =
        sshRuntime?.remoteCwd?.startsWith("/")
          ? sshRuntime.remoteCwd
          : session.remote_initial_path || null;

      try {
        const res = await api.connectSession({
          tab_id: sftpTabId,
          protocol: "sftp",
          host: session.host,
          port: session.port,
          credential_id: session.credential_id,
          username: authToUse?.username ?? null,
          password: authToUse?.password ?? null,
          remote_initial_path: initialRemotePath,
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

        const pwd = await api.remotePwd(sftpTabId).catch(() => null);
        if (pwd && pwd.startsWith("/")) {
          homeDirRef.current = pwd;
        }

        hasConnectedRef.current = true;
        wasDisconnectedBySshRef.current = false;
        setConnState("connected");
        const resolvedTerminalCwd = resolveRemoteCwd(
          sshRuntime?.remoteCwd,
          homeDirRef.current
        );
        const startDir = resolvedTerminalCwd || res.current_dir || "/";
        await loadRemoteDir(startDir);
      } catch (err) {
        setConnState("error");
        setConnError(extractErrorMessage(err));
      }
    },
    [sftpTabId, session, runtimeAuth, sshRuntime?.runtimeAuth, sshRuntime?.remoteCwd, transientAuth, loadRemoteDir]
  );

  useEffect(() => {
    return registerTabSnapshotProvider(sftpTabId, () => ({
      alreadyConnected: connStateRef.current === "connected",
      sftpAlreadyConnected: connStateRef.current === "connected",
      sftpRemotePath: remotePathRef.current,
    }));
  }, [sftpTabId]);

  // Connect once on mount (or reuse live connection if detached/reattached)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (attachState?.sftpAlreadyConnected) {
        loadRemoteDir(attachState.sftpRemotePath || "/");
      } else {
        connect();
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React to SSH drop ("ssh-closed") so the SFTP panel reflects the disconnection immediately
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    listen<{ tab_id: string; reason: string }>("ssh-closed", (event) => {
      if (cancelled || event.payload.tab_id !== tabId) return;
      if (connStateRef.current === "connected") {
        wasDisconnectedBySshRef.current = true;
        setConnState("disconnected");
        setConnError(event.payload.reason || null);
      }
    }).then((fn) => {
      if (cancelled) fn();
      else unlisten = fn;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [tabId]);

  // Automatically reconnect & resync SFTP sidebar when the parent SSH tab reconnects
  useEffect(() => {
    const isNowConnected = Boolean(sshRuntime?.connected);
    const wasConnected = prevSshConnectedRef.current;
    prevSshConnectedRef.current = isNowConnected;

    if (
      !wasConnected &&
      isNowConnected &&
      (wasDisconnectedBySshRef.current ||
        (hasConnectedRef.current &&
          (connStateRef.current === "disconnected" || connStateRef.current === "error")))
    ) {
      wasDisconnectedBySshRef.current = false;
      void connect();
    }
  }, [sshRuntime?.connected, connect]);

  // Follow terminal folder automatically when remoteCwd updates
  useEffect(() => {
    if (!followTerminal || connState !== "connected") return;
    const resolved = resolveRemoteCwd(sshRuntime?.remoteCwd, homeDirRef.current);
    if (!resolved || resolved === remotePathRef.current) return;
    loadRemoteDir(resolved);
  }, [followTerminal, connState, sshRuntime?.remoteCwd, loadRemoteDir]);

  // Reset selection and quick filter when directory changes
  useEffect(() => {
    setSelectedPaths(new Set());
    setAnchorIndex(null);
    setCursorIndex(null);
    setContextMenu(null);
    setFilterQuery("");
    typeAheadRef.current = EMPTY_TYPE_AHEAD;
  }, [remotePath]);

  // Auto-refresh when an upload or move finishes for this SFTP sidebar
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    listen<{ tab_id: string; direction: "upload" | "download"; delete_source?: boolean }>(
      "transfer-completed",
      (event) => {
        if (cancelled || event.payload.tab_id !== sftpTabId) return;
        if (event.payload.direction === "upload" || event.payload.delete_source) {
          loadRemoteDir(remotePathRef.current, false);
        }
      }
    ).then((fn) => {
      if (cancelled) fn();
      else unlisten = fn;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [sftpTabId, loadRemoteDir]);

  // Native OS Drag & Drop upload scoped strictly to this sidebar panel's bounds
  useEffect(() => {
    if (!isVisible || connState !== "connected") return;
    let cancelled = false;
    let unlisten: (() => void) | null = null;

    const isInsidePanel = (pos?: { x: number; y: number }): boolean => {
      const rect = panelRef.current?.getBoundingClientRect();
      if (!rect || !pos) return false;
      const dpr = window.devicePixelRatio || 1;
      const lx = pos.x / dpr;
      const ly = pos.y / dpr;
      const matchLogical =
        lx >= rect.left && lx <= rect.right && ly >= rect.top && ly <= rect.bottom;
      if (matchLogical) return true;
      // Fallback for platforms reporting logical coordinates directly
      return (
        dpr !== 1 &&
        pos.x >= rect.left &&
        pos.x <= rect.right &&
        pos.y >= rect.top &&
        pos.y <= rect.bottom
      );
    };

    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (cancelled) return;
        if (event.payload.type === "over" || event.payload.type === "enter") {
          setOsDragOver(isInsidePanel(event.payload.position));
        } else if (event.payload.type === "leave") {
          setOsDragOver(false);
        } else if (event.payload.type === "drop") {
          setOsDragOver(false);
          if (!isInsidePanel(event.payload.position)) return;
          const paths = event.payload.paths;
          if (paths.length === 0) return;
          const items = paths.map((p) => {
            const name = p.split(/[\\/]/).filter(Boolean).pop() ?? p;
            return {
              local_path: p,
              remote_path: joinPath(remotePathRef.current, name, false),
              is_dir: false,
            };
          });
          api
            .enqueueTransfers({
              tab_id: sftpTabId,
              direction: "upload",
              items,
            })
            .catch((err) => setListError(extractErrorMessage(err)));
        }
      })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      });
    return () => {
      cancelled = true;
      setOsDragOver(false);
      unlisten?.();
    };
  }, [isVisible, connState, sftpTabId]);

  const visibleBaseEntries = useMemo(
    () => (showHidden ? entries : entries.filter((e) => !isEntryHidden(e))),
    [entries, showHidden]
  );

  const sortedEntries = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const visible = q
      ? visibleBaseEntries.filter((e) => e.name.toLowerCase().includes(q))
      : [...visibleBaseEntries];
    visible.sort((a, b) => {
      if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });
    return visible;
  }, [visibleBaseEntries, filterQuery]);

  const selectedEntries = useMemo(
    () => sortedEntries.filter((e) => selectedPaths.has(e.path)),
    [sortedEntries, selectedPaths]
  );

  const activeTransfers = useMemo(
    () =>
      transfers.filter(
        (item) =>
          item.tab_id === sftpTabId &&
          (item.status === "queued" ||
            item.status === "in_progress" ||
            item.status === "paused" ||
            item.status === "waiting_conflict")
      ),
    [transfers, sftpTabId]
  );

  // Actions
  const handleUploadPick = async () => {
    if (connState !== "connected") return;
    try {
      const picked = await open({ multiple: true });
      if (!picked) return;
      const paths = Array.isArray(picked) ? picked : [picked];
      if (paths.length === 0) return;
      await api.enqueueTransfers({
        tab_id: sftpTabId,
        direction: "upload",
        items: paths.map((p) => {
          const name = p.split(/[\\/]/).filter(Boolean).pop() ?? p;
          return {
            local_path: p,
            remote_path: joinPath(remotePath, name, false),
            is_dir: false,
          };
        }),
      });
    } catch (err) {
      setListError(extractErrorMessage(err));
    }
  };

  const handleDownloadEntries = useCallback(
    async (targetEntries: FileEntry[], deleteSource = false) => {
      if (connState !== "connected" || targetEntries.length === 0) return;
      try {
        const defaultPath =
          lastDownloadDirRef.current ||
          (await api.getDefaultLocalDir().catch(() => undefined));
        const destDir = await open({
          directory: true,
          multiple: false,
          defaultPath: defaultPath || undefined,
          title: t("workspace.sftp_download_pick_dir"),
        });
        if (!destDir || Array.isArray(destDir)) return;
        lastDownloadDirRef.current = destDir;
        await api.enqueueTransfers({
          tab_id: sftpTabId,
          direction: "download",
          delete_source: deleteSource,
          items: targetEntries.map((e) => ({
            local_path: joinPath(destDir, e.name, true),
            remote_path: e.path,
            is_dir: e.is_dir,
          })),
        });
      } catch (err) {
        setListError(extractErrorMessage(err));
      }
    },
    [connState, sftpTabId, t]
  );

  const executeMkdir = async (name: string) => {
    setModal(null);
    try {
      await api.remoteMkdir(sftpTabId, joinPath(remotePath, name, false));
      await loadRemoteDir(remotePath, false);
    } catch (err) {
      setListError(extractErrorMessage(err));
    }
  };

  const executeCreateFile = async (name: string) => {
    setModal(null);
    try {
      await api.remoteCreateFile(sftpTabId, joinPath(remotePath, name, false));
      await loadRemoteDir(remotePath, false);
    } catch (err) {
      setListError(extractErrorMessage(err));
    }
  };

  const executeRename = async (entry: FileEntry, nextName: string) => {
    setModal(null);
    if (nextName === entry.name) return;
    try {
      await api.remoteRename(
        sftpTabId,
        entry.path,
        joinPath(remotePath, nextName, false)
      );
      await loadRemoteDir(remotePath);
    } catch (err) {
      setListError(extractErrorMessage(err));
    }
  };

  const executeDelete = async (targetEntries: FileEntry[]) => {
    setModal(null);
    let deletedAny = false;
    try {
      for (const entry of targetEntries) {
        const recursive = entry.is_dir && !entry.is_symlink;
        await api.remoteDelete(sftpTabId, entry.path, entry.is_dir, recursive);
        deletedAny = true;
      }
    } catch (err) {
      setListError(extractErrorMessage(err));
    } finally {
      if (deletedAny) {
        await loadRemoteDir(remotePath, false);
      }
    }
  };

  const executeChmod = async (targetEntries: FileEntry[], mode: number) => {
    let changedAny = false;
    try {
      for (const entry of targetEntries) {
        await api.remoteChmod(sftpTabId, entry.path, mode);
        changedAny = true;
      }
    } catch (err) {
      setListError(extractErrorMessage(err));
    } finally {
      if (changedAny) {
        await loadRemoteDir(remotePath, false);
      }
    }
  };

  const openExternalNow = useCallback(
    async (entry: FileEntry) => {
      setListError(null);
      try {
        await api.remoteOpenExternal(sftpTabId, entry.path);
      } catch (err) {
        setListError(extractErrorMessage(err));
      }
    },
    [sftpTabId]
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

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    listen<ExternalEditSyncedEvent>("external-edit-synced", (event) => {
      if (cancelled || event.payload.tab_id !== sftpTabId) return;
      if (event.payload.ok) {
        loadRemoteDir(remotePathRef.current, false);
      } else if (event.payload.error) {
        setListError(event.payload.error);
      }
    }).then((fn) => {
      if (cancelled) fn();
      else unlisten = fn;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [sftpTabId, loadRemoteDir]);

  const scrollIndexIntoView = (idx: number) => {
    const el = listContainerRef.current?.querySelector<HTMLElement>(
      `[data-sftp-row="${idx}"]`
    );
    el?.scrollIntoView({ block: "nearest" });
  };

  const handleRowClick = (e: React.MouseEvent, entry: FileEntry, index: number) => {
    if (e.shiftKey && anchorIndex !== null) {
      const start = Math.min(anchorIndex, index);
      const end = Math.max(anchorIndex, index);
      const range = new Set<string>(e.ctrlKey || e.metaKey ? selectedPaths : []);
      for (let i = start; i <= end; i++) {
        range.add(sortedEntries[i].path);
      }
      setSelectedPaths(range);
      setCursorIndex(index);
    } else if (e.ctrlKey || e.metaKey) {
      setSelectedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(entry.path)) next.delete(entry.path);
        else next.add(entry.path);
        return next;
      });
      setAnchorIndex(index);
      setCursorIndex(index);
    } else {
      setSelectedPaths(new Set([entry.path]));
      setAnchorIndex(index);
      setCursorIndex(index);
    }
  };

  const handleRowDoubleClick = (entry: FileEntry) => {
    if (entry.is_dir) {
      loadRemoteDir(entry.path);
    } else {
      handleDownloadEntries([entry]);
    }
  };

  const handleRowContextMenu = (e: React.MouseEvent, entry: FileEntry, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedPaths.has(entry.path)) {
      setSelectedPaths(new Set([entry.path]));
      setAnchorIndex(index);
      setCursorIndex(index);
    }
    setContextMenu({ x: e.clientX, y: e.clientY, target: entry });
  };

  const handleOpenFullSftpTab = () => {
    const baseName = session.name.replace(/\s*\(SSH\)$/, "");
    openSessionTab(
      {
        ...session,
        id: `sftp-from-${session.id}`,
        name: `${baseName} (SFTP)`,
        protocol: "sftp",
        remote_initial_path: remotePath || session.remote_initial_path,
      },
      runtimeAuth ?? sshRuntime?.runtimeAuth ?? transientAuth ?? undefined
    );
  };

  const disabled = connState !== "connected";
  const resolvedTerminalCwd = resolveRemoteCwd(
    sshRuntime?.remoteCwd,
    homeDirRef.current
  );
  const isOutOfSync =
    !disabled &&
    resolvedTerminalCwd !== null &&
    resolvedTerminalCwd !== remotePath;

  const handleCopyCurrentPath = () => {
    if (!remotePath) return;
    navigator.clipboard
      .writeText(remotePath)
      .then(() => {
        setCopiedPath(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => setCopiedPath(false), 1500);
      })
      .catch(() => {});
  };

  const openFilterBar = () => {
    setShowFilter(true);
    window.setTimeout(() => {
      filterInputRef.current?.focus();
      filterInputRef.current?.select();
    }, 0);
  };

  const closeFilterBar = () => {
    setShowFilter(false);
    setFilterQuery("");
    panelRef.current?.focus();
  };

  return (
    <div
      ref={panelRef}
      tabIndex={0}
      onKeyDown={(e) => {
        if (disabled) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
          e.preventDefault();
          e.stopPropagation();
          openFilterBar();
          return;
        }
        if (e.altKey && e.key === "ArrowLeft" && navHistory.canGoBack) {
          e.preventDefault();
          const target = navHistory.back();
          if (target) loadRemoteDir(target, false);
          return;
        }
        if (e.altKey && e.key === "ArrowRight" && navHistory.canGoForward) {
          e.preventDefault();
          const target = navHistory.forward();
          if (target) loadRemoteDir(target, false);
          return;
        }

        const isTypingInInput =
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement;
        if (isTypingInInput) return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
          e.preventDefault();
          setSelectedPaths(new Set(sortedEntries.map((item) => item.path)));
          if (sortedEntries.length > 0 && cursorIndex === null) {
            setCursorIndex(0);
            setAnchorIndex(0);
          }
          return;
        }
        if ((e.ctrlKey || e.metaKey) && (e.code === "Space" || e.key === " ")) {
          e.preventDefault();
          if (sortedEntries.length === 0) return;
          const idx = Math.min(
            sortedEntries.length - 1,
            Math.max(0, cursorIndex ?? anchorIndex ?? 0)
          );
          const target = sortedEntries[idx];
          setSelectedPaths((prev) => {
            const next = new Set(prev);
            if (next.has(target.path)) next.delete(target.path);
            else next.add(target.path);
            return next;
          });
          setCursorIndex(idx);
          setAnchorIndex(idx);
          scrollIndexIntoView(idx);
          return;
        }
        if (e.key === "F5") {
          e.preventDefault();
          loadRemoteDir(remotePath, false);
          return;
        }
        if (e.key === "F6") {
          e.preventDefault();
          if (selectedEntries.length > 0) {
            void handleDownloadEntries(selectedEntries, true);
          }
          return;
        }
        if (e.key === "Backspace") {
          e.preventDefault();
          if (remotePath !== "/") {
            loadRemoteDir(parentRemotePath(remotePath));
          }
          return;
        }
        if (e.key === "F2" && selectedEntries.length === 1) {
          e.preventDefault();
          setModal({ kind: "rename", entry: selectedEntries[0] });
          return;
        }
        if (e.key === "Delete" && selectedEntries.length > 0) {
          e.preventDefault();
          setModal({ kind: "delete", entries: selectedEntries });
          return;
        }
        if (e.altKey && e.key === "Enter" && selectedEntries.length > 0) {
          e.preventDefault();
          setModal({ kind: "properties", entries: selectedEntries });
          return;
        }
        if (e.key === "Enter" && !e.altKey && selectedEntries.length > 0) {
          e.preventDefault();
          if (selectedEntries.length === 1 && selectedEntries[0].is_dir) {
            loadRemoteDir(selectedEntries[0].path);
          } else {
            void handleDownloadEntries(selectedEntries);
          }
          return;
        }
        if (
          (e.key === "ArrowDown" ||
            e.key === "ArrowUp" ||
            e.key === "Home" ||
            e.key === "End") &&
          sortedEntries.length > 0
        ) {
          e.preventDefault();
          let nextIdx: number;
          if (e.key === "Home") {
            nextIdx = 0;
          } else if (e.key === "End") {
            nextIdx = sortedEntries.length - 1;
          } else {
            const delta = e.key === "ArrowDown" ? 1 : -1;
            const baseIdx =
              cursorIndex ?? anchorIndex ?? (delta > 0 ? -1 : sortedEntries.length);
            nextIdx = Math.max(0, Math.min(sortedEntries.length - 1, baseIdx + delta));
          }

          if (e.shiftKey) {
            const anchor = anchorIndex ?? cursorIndex ?? nextIdx;
            const start = Math.min(anchor, nextIdx);
            const end = Math.max(anchor, nextIdx);
            const next = new Set(e.ctrlKey || e.metaKey ? selectedPaths : []);
            for (let i = start; i <= end; i++) {
              next.add(sortedEntries[i].path);
            }
            setSelectedPaths(next);
            setAnchorIndex(anchor);
            setCursorIndex(nextIdx);
          } else if (e.ctrlKey || e.metaKey) {
            setCursorIndex(nextIdx);
          } else {
            setSelectedPaths(new Set([sortedEntries[nextIdx].path]));
            setAnchorIndex(nextIdx);
            setCursorIndex(nextIdx);
          }
          scrollIndexIntoView(nextIdx);
          typeAheadRef.current = EMPTY_TYPE_AHEAD;
          return;
        }

        // Type-ahead navigation on printable characters
        if (
          e.key.length === 1 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          sortedEntries.length > 0
        ) {
          const { nextIndex, nextState } = resolveTypeAhead(
            sortedEntries.map((item) => item.name),
            cursorIndex ?? anchorIndex,
            e.key,
            typeAheadRef.current
          );
          typeAheadRef.current = nextState;
          if (nextIndex !== null) {
            e.preventDefault();
            setSelectedPaths(new Set([sortedEntries[nextIndex].path]));
            setAnchorIndex(nextIndex);
            setCursorIndex(nextIndex);
            scrollIndexIntoView(nextIndex);
          }
        }
      }}
      className={`relative flex-1 min-h-0 flex flex-col focus:outline-none ${
        isVisible ? "" : "hidden"
      }`}
    >
      {/* Session Header */}
      <div className="px-2.5 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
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
          <span
            title={`sftp://${session.host}:${session.port}`}
            className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate"
          >
            {session.name}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {connState !== "connected" && (
            <button
              type="button"
              disabled={connState === "connecting"}
              onClick={() => connect()}
              title={t("workspace.reconnect")}
              className="p-1 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
            >
              <Plug className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenFullSftpTab}
            title={t("workspace.open_sftp_tab_tooltip")}
            className="p-1 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800 text-sky-600 dark:text-sky-400 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="px-2 py-1.5 border-b border-zinc-200/70 dark:border-zinc-800/70 flex items-center gap-0.5 shrink-0 flex-wrap">
        <button
          type="button"
          disabled={disabled || !navHistory.canGoBack}
          onClick={() => {
            const target = navHistory.back();
            if (target) loadRemoteDir(target, false);
          }}
          title={t("workspace.nav_back")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled || !navHistory.canGoForward}
          onClick={() => {
            const target = navHistory.forward();
            if (target) loadRemoteDir(target, false);
          }}
          title={t("workspace.nav_forward")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled || remotePath === "/"}
          onClick={() => loadRemoteDir(parentRemotePath(remotePath))}
          title={t("workspace.parent_dir")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 cursor-pointer"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled || loading}
          onClick={() => loadRemoteDir(remotePath, false)}
          title={t("workspace.refresh")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setModal({ kind: "new_file" })}
          title={t("workspace.new_file")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 cursor-pointer"
        >
          <FilePlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setModal({ kind: "mkdir" })}
          title={t("workspace.new_folder")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

        <button
          type="button"
          disabled={disabled}
          onClick={handleUploadPick}
          title={t("workspace.ctx_upload")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-sky-600 dark:text-sky-400 disabled:opacity-40 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled || selectedEntries.length === 0}
          onClick={() => handleDownloadEntries(selectedEntries)}
          title={t("workspace.ctx_download")}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-emerald-600 dark:text-emerald-400 disabled:opacity-40 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1" />

        <button
          type="button"
          disabled={disabled || !remotePath}
          onClick={handleCopyCurrentPath}
          title={copiedPath ? t("workspace.path_copied") : t("workspace.ctx_copy_path")}
          className={`p-1 rounded cursor-pointer disabled:opacity-40 ${
            copiedPath
              ? "text-emerald-600 dark:text-emerald-400"
              : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
          }`}
        >
          {copiedPath ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => (showFilter ? closeFilterBar() : openFilterBar())}
          title={t("workspace.quick_filter_tooltip")}
          className={`p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer ${
            showFilter || filterQuery
              ? "text-indigo-600 dark:text-indigo-400"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <Search className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowHidden((v) => !v)}
          title={showHidden ? t("workspace.hide_hidden") : t("workspace.show_hidden")}
          className={`p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer ${
            showHidden
              ? "text-indigo-600 dark:text-indigo-400"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          {showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Path Input + Follow Terminal Folder */}
      <div className="px-2 py-1.5 border-b border-zinc-200/70 dark:border-zinc-800/70 space-y-1.5 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = pathInput.trim();
            if (trimmed && !disabled) {
              loadRemoteDir(trimmed);
            }
          }}
        >
          <input
            type="text"
            value={pathInput}
            disabled={disabled}
            aria-label={t("workspace.props_path")}
            onChange={(e) => setPathInput(e.target.value)}
            className="w-full px-2 py-1 text-[11px] font-mono rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:opacity-50"
          />
        </form>
        <div className="flex items-center justify-between gap-1.5">
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-400 select-none cursor-pointer min-w-0">
            <input
              type="checkbox"
              checked={followTerminal}
              onChange={(e) => {
                const checked = e.target.checked;
                setFollowTerminal(checked);
                if (checked && connState === "connected") {
                  const resolved = resolveRemoteCwd(
                    sshRuntime?.remoteCwd,
                    homeDirRef.current
                  );
                  if (resolved && resolved !== remotePath) {
                    loadRemoteDir(resolved);
                  }
                }
              }}
              className="rounded border-zinc-300 dark:border-zinc-700 text-sky-600 focus:ring-sky-500"
            />
            <span className="truncate">{t("workspace.sftp_follow_terminal")}</span>
          </label>
          <button
            type="button"
            disabled={disabled || !resolvedTerminalCwd}
            onClick={() => {
              if (resolvedTerminalCwd) {
                loadRemoteDir(resolvedTerminalCwd);
              }
            }}
            title={t("workspace.sftp_sync_terminal")}
            className={`p-1 rounded transition-colors disabled:opacity-40 cursor-pointer shrink-0 ${
              isOutOfSync
                ? "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-950"
                : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Error banner */}
      {(connError || listError) && (
        <div className="px-2.5 py-1.5 bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900 flex items-start gap-1.5 text-[11px] text-red-700 dark:text-red-300 shrink-0">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="flex-1 break-words">{connError ?? listError}</span>
          <button
            type="button"
            onClick={() => {
              setConnError(null);
              setListError(null);
            }}
            className="p-0.5 rounded hover:bg-red-200/50 dark:hover:bg-red-900/50 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Quick Filter Bar (Ctrl+F) */}
      {showFilter && (
        <div className="px-2 py-1 border-b border-zinc-200 dark:border-zinc-800 bg-indigo-50/40 dark:bg-indigo-950/20 flex items-center gap-1.5 shrink-0">
          <Search className="w-3 h-3 text-zinc-400 shrink-0" />
          <input
            ref={filterInputRef}
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                closeFilterBar();
              }
            }}
            placeholder={t("workspace.filter_placeholder")}
            className="flex-1 min-w-0 bg-transparent text-[11px] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none"
          />
          {filterQuery.trim() && (
            <span className="text-[10px] font-mono text-zinc-500 shrink-0">
              {sortedEntries.length}/{visibleBaseEntries.length}
            </span>
          )}
          <button
            type="button"
            onClick={closeFilterBar}
            title={t("app.close")}
            className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* File List */}
      <div
        ref={listContainerRef}
        className="flex-1 min-h-0 overflow-y-auto px-1 py-1 select-none"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedPaths(new Set());
            setAnchorIndex(null);
            setCursorIndex(null);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (disabled) return;
          setContextMenu({ x: e.clientX, y: e.clientY, target: null });
        }}
      >
        {connState === "connecting" || (loading && entries.length === 0) ? (
          <div className="h-24 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>
              {connState === "connecting"
                ? t("workspace.status_connecting")
                : t("app.loading")}
            </span>
          </div>
        ) : sortedEntries.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-400">
            {t("workspace.empty_dir")}
          </div>
        ) : (
          <div className="space-y-0.5">
            {sortedEntries.map((entry, idx) => {
              const isSelected = selectedPaths.has(entry.path);
              const isFocused = cursorIndex === idx;
              return (
                <div
                  key={entry.path}
                  data-sftp-row={idx}
                  onClick={(e) => handleRowClick(e, entry, idx)}
                  onDoubleClick={() => handleRowDoubleClick(entry)}
                  onContextMenu={(e) => handleRowContextMenu(e, entry, idx)}
                  title={`${entry.name}${
                    !entry.is_dir ? ` (${formatBytes(entry.size)})` : ""
                  }`}
                  className={`flex items-center gap-1.5 px-1.5 py-1 rounded-md text-xs cursor-default transition-colors ${
                    isSelected
                      ? "bg-sky-100/90 dark:bg-sky-950/60 text-sky-950 dark:text-sky-100 ring-1 ring-sky-400/50"
                      : "hover:bg-zinc-200/70 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200"
                  } ${
                    isFocused && !isSelected
                      ? "ring-1 ring-inset ring-sky-500/70 dark:ring-sky-400/70"
                      : ""
                  }`}
                >
                  <FileIcon entry={entry} />
                  <span className="flex-1 min-w-0 truncate">{entry.name}</span>
                  {!entry.is_dir && (
                    <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0">
                      {formatBytes(entry.size)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mini Active Transfers Bar */}
      {activeTransfers.length > 0 && (
        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/80 px-2 py-1.5 space-y-1 max-h-28 overflow-y-auto shrink-0">
          {activeTransfers.slice(0, 3).map((item) => {
            const pct =
              item.total_bytes > 0
                ? Math.min(
                    100,
                    Math.round((item.transferred_bytes / item.total_bytes) * 100)
                  )
                : 0;
            const fileName =
              item.remote_path.split("/").filter(Boolean).pop() || item.remote_path;
            return (
              <div key={item.id} className="space-y-0.5">
                <div className="flex items-center gap-1 text-[10px] text-zinc-700 dark:text-zinc-300">
                  {item.direction === "upload" ? (
                    <ArrowUpFromLine className="w-3 h-3 text-sky-500 shrink-0" />
                  ) : (
                    <ArrowDownToLine className="w-3 h-3 text-emerald-500 shrink-0" />
                  )}
                  <span className="flex-1 truncate">{fileName}</span>
                  <span className="font-mono text-zinc-500 shrink-0">{pct}%</span>
                  <button
                    type="button"
                    onClick={() => api.cancelTransfer(item.id).catch(() => {})}
                    className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
                <div className="h-1 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full transition-all ${
                      item.direction === "upload" ? "bg-sky-500" : "bg-emerald-500"
                    }`}
                  />
                </div>
              </div>
            );
          })}
          {activeTransfers.length > 3 && (
            <div className="text-[10px] text-zinc-500 text-center">
              +{activeTransfers.length - 3}
            </div>
          )}
        </div>
      )}

      {/* Footer count */}
      <div className="px-2.5 py-1 border-t border-zinc-200/70 dark:border-zinc-800/70 flex items-center justify-between text-[10px] text-zinc-500 shrink-0">
        <span>
          {selectedEntries.length > 0
            ? t("workspace.selected_count", { count: selectedEntries.length })
            : t("workspace.items_count", { count: sortedEntries.length })}
        </span>
        <span className="font-mono truncate max-w-[120px]">{session.host}</span>
      </div>

      {/* OS Drag & Drop Upload Overlay */}
      {osDragOver && (
        <div className="pointer-events-none absolute inset-0 z-30 bg-sky-500/15 ring-2 ring-inset ring-sky-500 flex items-center justify-center p-3 text-center">
          <div className="px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium shadow-lg">
            {t("workspace.drop_to_upload")}
          </div>
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <FileContextMenu
          menu={contextMenu}
          selectedEntries={selectedEntries}
          isRemote={true}
          currentPath={remotePath}
          onClose={() => setContextMenu(null)}
          onOpenFolder={(entry) => loadRemoteDir(entry.path)}
          onNewFolder={() => setModal({ kind: "mkdir" })}
          onNewFile={() => setModal({ kind: "new_file" })}
          onRename={(entry) => setModal({ kind: "rename", entry })}
          onDelete={(list) => setModal({ kind: "delete", entries: list })}
          onProperties={(list) => setModal({ kind: "properties", entries: list })}
          onCopyPath={(p) => navigator.clipboard.writeText(p).catch(() => {})}
          onRefresh={() => loadRemoteDir(remotePath)}
          onSelectAll={() =>
            setSelectedPaths(new Set(sortedEntries.map((e) => e.path)))
          }
          onTransfer={(list) => handleDownloadEntries(list)}
          onMove={(list) => handleDownloadEntries(list, true)}
          onEditInline={(entry) => setModal({ kind: "edit_inline", entry })}
          onOpenExternal={handleOpenExternal}
        />
      )}

      {/* Action Modals */}
      {modal?.kind === "mkdir" && (
        <TextPromptModal
          title={t("workspace.new_folder")}
          label={t("workspace.new_folder_prompt")}
          confirmLabel={t("app.create")}
          onConfirm={executeMkdir}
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
          onConfirm={(nextName) => executeRename(modal.entry, nextName)}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.kind === "new_file" && (
        <TextPromptModal
          title={t("workspace.new_file")}
          label={t("workspace.new_file_prompt")}
          confirmLabel={t("app.create")}
          onConfirm={executeCreateFile}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.kind === "delete" && (
        <ConfirmDeleteModal
          entries={modal.entries}
          isRemote={true}
          onConfirm={() => executeDelete(modal.entries)}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.kind === "properties" && (
        <PropertiesModal
          entries={modal.entries}
          isRemote={true}
          onApplyChmod={(mode) => executeChmod(modal.entries, mode)}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "edit_inline" && (
        <RemoteEditorModal
          tabId={sftpTabId}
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

      {hostKeyPrompt && (
        <HostKeyModal
          info={hostKeyPrompt}
          onTrust={() =>
            connect({ expectedHostKeyFingerprint: hostKeyPrompt.fingerprint })
          }
          onCancel={() => {
            setHostKeyPrompt(null);
            if (!hasConnectedRef.current) {
              closeSftpSidebarForTab(tabId);
            }
          }}
        />
      )}

      {showAuthPrompt && (
        <AuthPromptModal
          host={session.host}
          port={session.port}
          protocol="sftp"
          initialUsername={linkedCred?.username ?? ""}
          onSubmit={(username, password) => {
            const auth = { username, password };
            setRuntimeAuth(auth);
            connect({ overrideAuth: auth });
          }}
          onCancel={() => {
            setShowAuthPrompt(false);
            if (!hasConnectedRef.current) {
              closeSftpSidebarForTab(tabId);
            }
          }}
        />
      )}
    </div>
  );
}
