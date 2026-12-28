import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { listen } from "@tauri-apps/api/event";
import {
  PanelLeft,
  Columns2,
  Rows2,
  ListChecks,
  KeyRound,
  ArrowLeftRight,
  Settings,
  Lock,
  Copy,
  X,
  FolderTree,
  HelpCircle,
  Square,
  Zap,
  Search,
  ChevronDown,
  Pencil,
  XCircle,
  ExternalLink,
} from "lucide-react";
import { api } from "./services/tauri";
import { useAppStore } from "./store/useAppStore";
import { isTerminalProtocol, protocolLabel } from "./utils/protocols";
import { CommandPalette, type CommandPaletteItem } from "./components/CommandPalette";
import { SetupWizard } from "./components/SetupWizard";
import { UnlockModal } from "./components/UnlockModal";
import { VaultMissingModal } from "./components/VaultMissingModal";
import { Sidebar } from "./components/Sidebar";
import { CredentialsModal } from "./components/CredentialsModal";
import { SessionModal } from "./components/SessionModal";
import { ImportExportModal } from "./components/ImportExportModal";
import { SettingsModal } from "./components/SettingsModal";
import { SessionWorkspace } from "./components/SessionWorkspace";
import { SshTerminalWorkspace } from "./components/SshTerminalWorkspace";
import { SshSftpSidebarPanel } from "./components/SshSftpSidebarPanel";
import { ConflictModal } from "./components/ConflictModal";
import { HomePage } from "./components/HomePage";
import { AboutModal } from "./components/AboutModal";
import { SshDisclaimerModal } from "./components/SshDisclaimerModal";
import {
  QuickConnectBar,
  type QuickConnectPreset,
  type QuickConnectSaveDraft,
} from "./components/QuickConnectBar";
import { resolveIconColor } from "./components/IconColorPicker";
import { TerminalSolidIcon } from "./components/TerminalSolidIcon";
import { readStorageItem, writeStorageItem } from "./utils/storage";
import {
  captureTabSnapshot,
  markTabDetaching,
} from "./utils/tabTransferRegistry";
import type {
  ConflictPromptEvent,
  DetachedTabPayload,
  OpenTab,
  Session,
  SessionKind,
  SessionLogEvent,
  TransferItem,
} from "./types";

export function App() {
  const { t } = useTranslation();
  const {
    loading,
    security,
    config,
    sessions,
    tabs,
    activeTabId,
    secondaryTabId,
    splitDirection,
    focusedPane,
    sidebarMode,
    sshRuntimeState,
    sftpSidebarTabs,
    initialize,
    setSecurity,
    updateConfig,
    openSessionTab,
    attachExistingTab,
    removeTabWithoutDisconnect,
    clearPendingDuplicateSession,
    setActiveTab,
    closeTab,
    closeOtherTabs,
    renameTab,
    duplicateTab,
    reorderTabs,
    setSplitDirection,
    setFocusedPane,
    setSidebarMode,
    openSftpSidebarForTab,
    appendSessionLog,
    conflictQueue,
    pendingDuplicateSession,
    setTransfers,
    pushConflict,
    removeConflict,
    updateInfo,
  } = useAppStore(
    useShallow((s) => ({
      loading: s.loading,
      security: s.security,
      config: s.config,
      sessions: s.sessions,
      tabs: s.tabs,
      activeTabId: s.activeTabId,
      secondaryTabId: s.secondaryTabId,
      splitDirection: s.splitDirection,
      focusedPane: s.focusedPane,
      sidebarMode: s.sidebarMode,
      sshRuntimeState: s.sshRuntimeState,
      sftpSidebarTabs: s.sftpSidebarTabs,
      initialize: s.initialize,
      setSecurity: s.setSecurity,
      updateConfig: s.updateConfig,
      openSessionTab: s.openSessionTab,
      attachExistingTab: s.attachExistingTab,
      removeTabWithoutDisconnect: s.removeTabWithoutDisconnect,
      clearPendingDuplicateSession: s.clearPendingDuplicateSession,
      setActiveTab: s.setActiveTab,
      closeTab: s.closeTab,
      closeOtherTabs: s.closeOtherTabs,
      renameTab: s.renameTab,
      duplicateTab: s.duplicateTab,
      reorderTabs: s.reorderTabs,
      setSplitDirection: s.setSplitDirection,
      setFocusedPane: s.setFocusedPane,
      setSidebarMode: s.setSidebarMode,
      openSftpSidebarForTab: s.openSftpSidebarForTab,
      appendSessionLog: s.appendSessionLog,
      conflictQueue: s.conflictQueue,
      pendingDuplicateSession: s.pendingDuplicateSession,
      setTransfers: s.setTransfers,
      pushConflict: s.pushConflict,
      removeConflict: s.removeConflict,
      updateInfo: s.updateInfo,
    }))
  );

  const [showCredentials, setShowCredentials] = useState(false);
  const [showImportExport, setShowImportExport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showQuickConnect, setShowQuickConnect] = useState(
    () => readStorageItem("cd-remote-show-quick-bar") !== "false"
  );
  const [quickPreset, setQuickPreset] = useState<QuickConnectPreset | null>(null);
  const [sessionModal, setSessionModal] = useState<{
    mode: "create" | "edit" | "duplicate" | "quick";
    sessionKind: SessionKind;
    folderId?: string | null;
    session?: Session | null;
    initialAuth?: { username?: string; password?: string } | null;
  } | null>(null);
  const [tabContextMenu, setTabContextMenu] = useState<{
    tabId: string;
    x: number;
    y: number;
  } | null>(null);
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameTabInput, setRenameTabInput] = useState("");
  const [pendingShortcutDuplicateTabId, setPendingShortcutDuplicateTabId] =
    useState<string | null>(null);
  const [hiddenTabIds, setHiddenTabIds] = useState<string[]>([]);
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const tabContextMenuRef = useRef<HTMLDivElement>(null);
  const overflowDropdownRef = useRef<HTMLDivElement>(null);

  const getTabLabel = (tab: OpenTab) => tab.customTitle || tab.session.name;

  const handleSaveQuickToTree = (draft: QuickConnectSaveDraft) => {
    const draftSession: Session = {
      id: "",
      folder_id: null,
      credential_id: null,
      name: draft.username ? `${draft.username}@${draft.host}` : draft.host,
      protocol: draft.protocol,
      host: draft.host,
      port: draft.port,
      remote_initial_path: "/",
      local_initial_path: "",
      passive_mode: true,
      accept_invalid_certs: false,
      sort_order: 0,
      icon_color: null,
    };
    setSessionModal({
      mode: "create",
      sessionKind: draft.protocol === "ssh" ? "ssh" : "transfer",
      folderId: null,
      session: draftSession,
      initialAuth: {
        username: draft.username,
        password: draft.password,
      },
    });
  };

  const toggleQuickConnectBar = () => {
    setShowQuickConnect((prev) => {
      const next = !prev;
      writeStorageItem("cd-remote-show-quick-bar", String(next));
      return next;
    });
  };

  const focusedTabId =
    splitDirection !== "none" && focusedPane === 2 && secondaryTabId
      ? secondaryTabId
      : activeTabId;
  const focusedTab = tabs.find((tab) => tab.tabId === focusedTabId) ?? null;
  const isTransferTabActive =
    focusedTab !== null && !isTerminalProtocol(focusedTab.session.protocol);
  const focusedSshTab =
    focusedTab !== null && focusedTab.session.protocol === "ssh"
      ? focusedTab
      : null;
  const canShowSftpSidebar =
    focusedSshTab !== null &&
    (Boolean(sshRuntimeState[focusedSshTab.tabId]?.connected) ||
      Boolean(sftpSidebarTabs[focusedSshTab.tabId]));
  const effectiveSidebarMode =
    canShowSftpSidebar &&
    focusedSshTab !== null &&
    sidebarMode === "sftp" &&
    Boolean(sftpSidebarTabs[focusedSshTab.tabId])
      ? "sftp"
      : "sessions";

  // Resizable left sidebar width (220..520px, persisted)
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(readStorageItem("cd-remote-sidebar-width"));
    return Number.isFinite(saved) && saved >= 220 && saved <= 520 ? saved : 272;
  });

  const handleStartSidebarResize = (e: React.PointerEvent) => {
    e.preventDefault();
    activePointerCleanupRef.current?.();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    let latestWidth = startWidth;

    const onMove = (moveEvent: PointerEvent) => {
      latestWidth = Math.min(520, Math.max(220, startWidth + (moveEvent.clientX - startX)));
      setSidebarWidth(latestWidth);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (activePointerCleanupRef.current === cleanup) {
        activePointerCleanupRef.current = null;
      }
      writeStorageItem("cd-remote-sidebar-width", String(Math.round(latestWidth)));
    };

    const onUp = () => cleanup();

    activePointerCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // Tab drag-to-reorder / drag-out-to-detach state (pointer-event based for WebView2 compatibility)
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [tabDragGhost, setTabDragGhost] = useState<{
    label: string;
    x: number;
    y: number;
    willDetach: boolean;
  } | null>(null);
  const [tabDropTarget, setTabDropTarget] = useState<{
    tabId: string;
    position: "before" | "after";
  } | null>(null);
  const suppressTabClickRef = useRef(false);
  const activePointerCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      activePointerCleanupRef.current?.();
      activePointerCleanupRef.current = null;
    };
  }, []);

  const handleDetachTab = async (tabId: string) => {
    const state = useAppStore.getState();
    const targetTab = state.tabs.find((tItem) => tItem.tabId === tabId);
    if (!targetTab) return;
    const snap = captureTabSnapshot(tabId);
    const sftpOpen = Boolean(state.sftpSidebarTabs[tabId]);
    if (sftpOpen) {
      const sftpSnap = captureTabSnapshot(`${tabId}:sftp`);
      snap.sftpAlreadyConnected = sftpSnap.sftpAlreadyConnected;
      snap.sftpRemotePath = sftpSnap.sftpRemotePath;
    }
    const title = targetTab.customTitle?.trim() || targetTab.session.name;
    const payload: DetachedTabPayload = {
      tab: {
        ...targetTab,
        attachState: snap,
      },
      sftpSidebarOpen: sftpOpen,
      remoteCwd: state.sshRuntimeState[tabId]?.remoteCwd ?? null,
    };
    try {
      await api.detachTabToWindow(tabId, title, payload);
      markTabDetaching(tabId);
      removeTabWithoutDisconnect(tabId);
    } catch (err) {
      console.error("Failed to detach tab:", err);
    }
  };

  const startTabPointerDrag = (e: React.PointerEvent, tabId: string, label: string) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest("button")) return;

    activePointerCleanupRef.current?.();
    const startX = e.clientX;
    const startY = e.clientY;
    let active = false;
    let latestTarget: { tabId: string; position: "before" | "after" } | null = null;
    let willDetach = false;

    const onMove = (moveEv: PointerEvent) => {
      if (!active) {
        if (Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY) < 5) {
          return;
        }
        active = true;
        setDraggingTabId(tabId);
      }
      const el = document.elementFromPoint(moveEv.clientX, moveEv.clientY) as HTMLElement | null;
      const tabEl = el?.closest("[data-tab-id]") as HTMLElement | null;
      const targetId = tabEl?.dataset.tabId;
      if (tabEl && targetId && targetId !== tabId) {
        const rect = tabEl.getBoundingClientRect();
        const pos: "before" | "after" =
          moveEv.clientX - rect.left < rect.width / 2 ? "before" : "after";
        latestTarget = { tabId: targetId, position: pos };
        willDetach = false;
      } else {
        latestTarget = null;
        willDetach = !tabEl && Math.abs(moveEv.clientY - startY) > 56;
      }
      setTabDragGhost({ label, x: moveEv.clientX, y: moveEv.clientY, willDetach });
      setTabDropTarget(latestTarget);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (activePointerCleanupRef.current === cleanup) {
        activePointerCleanupRef.current = null;
      }
    };

    const onUp = () => {
      cleanup();
      if (active) {
        suppressTabClickRef.current = true;
        window.setTimeout(() => {
          suppressTabClickRef.current = false;
        }, 50);
        if (latestTarget && latestTarget.tabId !== tabId) {
          reorderTabs(tabId, latestTarget.tabId, latestTarget.position);
        } else if (willDetach) {
          void handleDetachTab(tabId);
        }
        setDraggingTabId(null);
        setTabDragGhost(null);
        setTabDropTarget(null);
      }
    };

    activePointerCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // Split view ratio state (percentage for Pane 1, 20..80)
  const [splitRatio, setSplitRatio] = useState(50);
  const workspaceContainerRef = useRef<HTMLDivElement>(null);

  const handleStartSplitResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const container = workspaceContainerRef.current;
    if (!container) return;
    activePointerCleanupRef.current?.();
    const rect = container.getBoundingClientRect();

    const onMove = (moveEvent: PointerEvent) => {
      const ratio =
        splitDirection === "vertical"
          ? ((moveEvent.clientY - rect.top) / rect.height) * 100
          : ((moveEvent.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.min(80, Math.max(20, ratio)));
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (activePointerCleanupRef.current === cleanup) {
        activePointerCleanupRef.current = null;
      }
    };

    const onUp = () => {
      cleanup();
    };

    activePointerCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  useEffect(() => {
    initialize();
  }, [initialize]);

  // Dismiss tab context menu and overflow dropdown on outside click or Escape
  useEffect(() => {
    if (!tabContextMenu && !showOverflowMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        tabContextMenu &&
        tabContextMenuRef.current &&
        target &&
        !tabContextMenuRef.current.contains(target)
      ) {
        setTabContextMenu(null);
      }
      if (
        showOverflowMenu &&
        overflowDropdownRef.current &&
        target &&
        !overflowDropdownRef.current.contains(target)
      ) {
        setShowOverflowMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTabContextMenu(null);
        setShowOverflowMenu(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [tabContextMenu, showOverflowMenu]);

  // Detect hidden/clipped tabs in the horizontal tab strip for the overflow dropdown
  useEffect(() => {
    const container = tabsScrollRef.current;
    if (!container || config.show_tab_overflow_dropdown === false) {
      setHiddenTabIds([]);
      setShowOverflowMenu(false);
      return;
    }

    const computeHidden = () => {
      const cRect = container.getBoundingClientRect();
      if (cRect.width <= 0) {
        setHiddenTabIds([]);
        return;
      }
      const hidden: string[] = [];
      const tabEls = container.querySelectorAll<HTMLElement>("[data-tab-id]");
      tabEls.forEach((el) => {
        const id = el.dataset.tabId;
        if (!id) return;
        const r = el.getBoundingClientRect();
        if (r.left < cRect.left - 2 || r.right > cRect.right + 2) {
          hidden.push(id);
        }
      });
      setHiddenTabIds((prev) =>
        prev.length === hidden.length && prev.every((id, i) => id === hidden[i])
          ? prev
          : hidden
      );
      if (hidden.length === 0) {
        setShowOverflowMenu(false);
      }
    };

    computeHidden();
    const raf = window.requestAnimationFrame(computeHidden);
    const observer = new ResizeObserver(computeHidden);
    observer.observe(container);
    container.addEventListener("scroll", computeHidden, { passive: true });
    window.addEventListener("resize", computeHidden);
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      container.removeEventListener("scroll", computeHidden);
      window.removeEventListener("resize", computeHidden);
    };
  }, [tabs, config.show_tab_overflow_dropdown, config.ui_show_sidebar, sidebarWidth]);

  // Keep the active/focused tab scrolled into view when switching tabs
  useEffect(() => {
    if (!focusedTabId || !tabsScrollRef.current) return;
    const el = tabsScrollRef.current.querySelector<HTMLElement>(
      `[data-tab-id="${CSS.escape(focusedTabId)}"]`
    );
    el?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
  }, [focusedTabId]);

  // Subscribe to real-time backend session logs & transfer queue events
  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];
    const register = <T,>(eventName: string, handler: (payload: T) => void) => {
      listen<T>(eventName, (event) => {
        if (!cancelled) handler(event.payload);
      }).then((fn) => {
        if (cancelled) {
          fn();
        } else {
          unlisteners.push(fn);
        }
      });
    };

    register<SessionLogEvent>("session-log", appendSessionLog);
    register<TransferItem[]>("transfer-queue-updated", setTransfers);
    register<ConflictPromptEvent>("transfer-conflict", (conflict) => {
      const owned = useAppStore
        .getState()
        .tabs.some(
          (tItem) =>
            tItem.tabId === conflict.tab_id ||
            `${tItem.tabId}:sftp` === conflict.tab_id
        );
      if (owned) {
        pushConflict(conflict);
      }
    });
    register<DetachedTabPayload>("tab-reattached", (payload) => {
      attachExistingTab(payload);
    });

    return () => {
      cancelled = true;
      for (const fn of unlisteners) fn();
    };
  }, [appendSessionLog, setTransfers, pushConflict, attachExistingTab]);

  // Global keyboard shortcuts (panel visibility & tab switching)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!security.unlocked) return;

      // Ctrl+K / Cmd+K: toggle Command Palette (works anywhere, including inside xterm)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        e.stopPropagation();
        setShowCommandPalette((prev) => !prev);
        return;
      }

      // Ctrl+Tab / Ctrl+Shift+Tab: switch between open tabs (works even inside xterm)
      if (e.ctrlKey && !e.altKey && !e.metaKey && e.key === "Tab") {
        if (tabs.length > 1) {
          e.preventDefault();
          e.stopPropagation();
          const currentIdx = tabs.findIndex((tab) => tab.tabId === focusedTabId);
          const baseIdx = currentIdx === -1 ? 0 : currentIdx;
          const delta = e.shiftKey ? -1 : 1;
          const nextIdx = (baseIdx + delta + tabs.length) % tabs.length;
          setActiveTab(tabs[nextIdx].tabId);
        }
        return;
      }

      // Ctrl+Shift+D / Cmd+Shift+D: duplicate currently focused tab (works even inside xterm)
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "d"
      ) {
        if (focusedTabId) {
          e.preventDefault();
          e.stopPropagation();
          if (config.confirm_duplicate_shortcut) {
            setPendingShortcutDuplicateTabId(focusedTabId);
          } else {
            duplicateTab(focusedTabId);
          }
        }
        return;
      }

      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "b") {
        e.preventDefault();
        updateConfig({ ui_show_sidebar: !config.ui_show_sidebar });
      } else if (isTransferTabActive && key === "1") {
        e.preventDefault();
        updateConfig({ ui_show_local_panel: !config.ui_show_local_panel });
      } else if (isTransferTabActive && key === "2") {
        e.preventDefault();
        updateConfig({ ui_show_command_panel: !config.ui_show_command_panel });
      } else if (isTransferTabActive && key === "3") {
        e.preventDefault();
        updateConfig({ ui_show_queue_panel: !config.ui_show_queue_panel });
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    security.unlocked,
    tabs,
    focusedTabId,
    setActiveTab,
    duplicateTab,
    isTransferTabActive,
    config.confirm_duplicate_shortcut,
    config.ui_show_sidebar,
    config.ui_show_local_panel,
    config.ui_show_command_panel,
    config.ui_show_queue_panel,
    updateConfig,
  ]);

  // Apply Light / Dark / System theme
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const isDark =
        config.theme === "dark" || (config.theme === "system" && media.matches);
      root.classList.toggle("dark", isDark);
    };

    applyTheme();
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [config.theme]);

  const commandPaletteItems = useMemo<CommandPaletteItem[]>(() => {
    const items: CommandPaletteItem[] = [];

    for (const tab of tabs) {
      const proto = protocolLabel(tab.session.protocol);
      items.push({
        id: `tab:${tab.tabId}`,
        category: "tab",
        title: tab.customTitle || tab.session.name,
        subtitle:
          tab.session.protocol === "local_shell"
            ? `local://${tab.session.host || "auto"}`
            : `${tab.session.protocol}://${tab.session.host}:${tab.session.port}`,
        badge: proto,
        active: tab.tabId === focusedTabId,
        keywords: "tab open switch",
        onSelect: () => setActiveTab(tab.tabId),
      });
    }

    for (const s of sessions) {
      const proto = protocolLabel(s.protocol);
      items.push({
        id: `session:${s.id}`,
        category: "session",
        title: s.name,
        subtitle:
          s.protocol === "local_shell"
            ? `local://${s.host || "auto"}`
            : `${s.protocol}://${s.host}:${s.port}`,
        badge: proto,
        keywords: `connect open ${s.host}`,
        onSelect: () => openSessionTab(s),
      });
    }

    items.push(
      {
        id: "action:quick-connect",
        category: "action",
        title: t("toolbar.quick_connect"),
        subtitle: t("quick_bar.toggle_tooltip"),
        keywords: "quick connect bar ftp sftp ssh",
        onSelect: () => {
          setShowQuickConnect((prev) => {
            const next = !prev;
            writeStorageItem("cd-remote-show-quick-bar", String(next));
            return next;
          });
        },
      },
      {
        id: "action:new-ssh",
        category: "action",
        title: t("sidebar.new_ssh"),
        keywords: "create add terminal ssh",
        onSelect: () => setSessionModal({ mode: "create", sessionKind: "ssh" }),
      },
      {
        id: "action:new-transfer",
        category: "action",
        title: t("sidebar.new_transfer"),
        keywords: "create add ftp ftps sftp transfer",
        onSelect: () => setSessionModal({ mode: "create", sessionKind: "transfer" }),
      },
      {
        id: "action:toggle-sidebar",
        category: "action",
        title: t("toolbar.toggle_sidebar"),
        keywords: "sidebar panel sessions tree",
        onSelect: () => updateConfig({ ui_show_sidebar: !config.ui_show_sidebar }),
      },
      {
        id: "action:credentials",
        category: "action",
        title: t("toolbar.credentials"),
        keywords: "keys passwords vault secrets",
        onSelect: () => setShowCredentials(true),
      },
      {
        id: "action:import-export",
        category: "action",
        title: t("toolbar.import_export"),
        keywords: "backup restore json mobaxterm rdm",
        onSelect: () => setShowImportExport(true),
      },
      {
        id: "action:settings",
        category: "action",
        title: t("toolbar.settings"),
        keywords: "preferences theme language terminal",
        onSelect: () => setShowSettings(true),
      }
    );

    if (security.mode === "master_password") {
      items.push({
        id: "action:lock-vault",
        category: "action",
        title: t("toolbar.lock_vault"),
        keywords: "security lock password",
        onSelect: () => {
          api.lockVault().then(setSecurity).catch(() => {});
        },
      });
    }

    return items;
  }, [
    tabs,
    focusedTabId,
    sessions,
    config.ui_show_sidebar,
    security.mode,
    setActiveTab,
    openSessionTab,
    updateConfig,
    setSecurity,
    t,
  ]);

  if (loading) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-500">
        {t("app.loading")}
      </div>
    );
  }

  if (security.vault_missing) {
    return <VaultMissingModal />;
  }

  if (!security.initialized) {
    return <SetupWizard />;
  }

  const handleLock = async () => {
    const status = await api.lockVault();
    setSecurity(status);
  };

  return (
    <div className="h-full w-full relative">
      {!security.unlocked && (
        <div className="fixed inset-0 z-50">
          <UnlockModal />
        </div>
      )}
      <div
        className={`h-full w-full flex flex-col bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 ${
          !security.unlocked ? "hidden" : ""
        }`}
      >
      {/* Top Toolbar */}
      <header className="h-11 shrink-0 px-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            title={t("toolbar.toggle_sidebar")}
            onClick={() => updateConfig({ ui_show_sidebar: !config.ui_show_sidebar })}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              config.ui_show_sidebar
                ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            title={t("quick_bar.toggle_tooltip")}
            onClick={toggleQuickConnectBar}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              showQuickConnect
                ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {t("toolbar.quick_connect")}
          </button>

          <button
            type="button"
            title={t("command_palette.open_tooltip")}
            onClick={() => setShowCommandPalette(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-950/70 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t("command_palette.trigger_label")}</span>
            <kbd className="text-[10px] font-mono px-1 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Panel Visibility Toggles (RF-11) — only shown when active tab is a transfer session */}
        {isTransferTabActive && (
          <div className="flex items-center gap-1 bg-zinc-200/70 dark:bg-zinc-800/70 p-0.5 rounded-lg">
            <button
              type="button"
              title={t("toolbar.toggle_local")}
              onClick={() =>
                updateConfig({ ui_show_local_panel: !config.ui_show_local_panel })
              }
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                config.ui_show_local_panel
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t("toolbar.toggle_local")}</span>
            </button>
            <button
              type="button"
              title={t("toolbar.toggle_console")}
              onClick={() =>
                updateConfig({ ui_show_command_panel: !config.ui_show_command_panel })
              }
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                config.ui_show_command_panel
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <TerminalSolidIcon className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t("toolbar.toggle_console")}</span>
            </button>
            <button
              type="button"
              title={t("toolbar.toggle_queue")}
              onClick={() =>
                updateConfig({ ui_show_queue_panel: !config.ui_show_queue_panel })
              }
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                config.ui_show_queue_panel
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t("toolbar.toggle_queue")}</span>
            </button>
          </div>
        )}

        {/* Right Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            title={t("toolbar.credentials")}
            onClick={() => setShowCredentials(true)}
            className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
          </button>
          <button
            type="button"
            title={t("toolbar.import_export")}
            onClick={() => setShowImportExport(true)}
            className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            title={t("toolbar.settings")}
            onClick={() => setShowSettings(true)}
            className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          {security.mode === "master_password" && (
            <button
              type="button"
              title={t("toolbar.lock_vault")}
              onClick={handleLock}
              className="p-1.5 rounded-lg hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            title={
              updateInfo?.update_available
                ? t("updates.toolbar_tooltip", { version: updateInfo.latest_version })
                : t("toolbar.help")
            }
            onClick={() => setShowAbout(true)}
            className="relative p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            {updateInfo?.update_available && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-indigo-500 ring-2 ring-white dark:ring-zinc-900" />
            )}
          </button>
        </div>
      </header>

      {/* Quick Connect Bar */}
      {showQuickConnect && (
        <QuickConnectBar
          preset={quickPreset}
          onSaveToTree={handleSaveQuickToTree}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex">
        <aside
          style={{ width: `${sidebarWidth}px` }}
          className={`shrink-0 h-full flex flex-col border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 ${
            config.ui_show_sidebar ? "" : "hidden"
          }`}
        >
          {canShowSftpSidebar && focusedSshTab && (
            <div className="p-1.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/80 grid grid-cols-2 gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSidebarMode("sessions")}
                className={`flex items-center justify-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  effectiveSidebarMode === "sessions"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                <PanelLeft className="w-3.5 h-3.5" />
                {t("sidebar.title")}
              </button>
              <button
                type="button"
                onClick={() => openSftpSidebarForTab(focusedSshTab.tabId)}
                className={`flex items-center justify-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  effectiveSidebarMode === "sftp"
                    ? "bg-sky-600 text-white shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                <FolderTree className="w-3.5 h-3.5" />
                SFTP
              </button>
            </div>
          )}

          <div
            className={
              effectiveSidebarMode === "sessions"
                ? "flex-1 min-h-0 flex flex-col"
                : "hidden"
            }
          >
            <Sidebar
              onNewSession={(folderId, sessionKind) =>
                setSessionModal({ mode: "create", sessionKind, folderId })
              }
              onEditSession={(session) =>
                setSessionModal({
                  mode: "edit",
                  sessionKind: isTerminalProtocol(session.protocol) ? "ssh" : "transfer",
                  session,
                })
              }
              onDuplicateSession={(session) =>
                setSessionModal({
                  mode: "duplicate",
                  sessionKind: isTerminalProtocol(session.protocol) ? "ssh" : "transfer",
                  session,
                })
              }
            />
          </div>

          {tabs
            .filter(
              (tab) =>
                tab.session.protocol === "ssh" &&
                Boolean(sftpSidebarTabs[tab.tabId])
            )
            .map((tab) => (
              <SshSftpSidebarPanel
                key={tab.tabId}
                tab={tab}
                isVisible={
                  config.ui_show_sidebar &&
                  effectiveSidebarMode === "sftp" &&
                  focusedSshTab?.tabId === tab.tabId
                }
              />
            ))}
        </aside>
        {config.ui_show_sidebar && (
          <div
            role="separator"
            aria-orientation="vertical"
            onPointerDown={handleStartSidebarResize}
            className="w-1 shrink-0 bg-transparent hover:bg-indigo-500/60 active:bg-indigo-500 transition-colors cursor-col-resize -ml-0.5 z-10"
          />
        )}

        <main className="flex-1 min-w-0 flex flex-col">
          {/* Tabs Bar */}
          {tabs.length > 0 && (
            <div className="h-9 shrink-0 px-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/50 flex items-center justify-between gap-2">
              <div
                ref={tabsScrollRef}
                className="flex items-center gap-1 overflow-x-auto min-w-0 flex-1"
              >
                {tabs.map((tab) => {
                  const tabLabel = getTabLabel(tab);
                  const isPane1 = tab.tabId === activeTabId;
                  const isPane2 =
                    splitDirection !== "none" && tab.tabId === secondaryTabId;
                  const isVisible = isPane1 || isPane2;
                  const isBefore =
                    tabDropTarget?.tabId === tab.tabId &&
                    tabDropTarget.position === "before";
                  const isAfter =
                    tabDropTarget?.tabId === tab.tabId &&
                    tabDropTarget.position === "after";

                  return (
                    <div
                      key={tab.tabId}
                      data-tab-id={tab.tabId}
                      title={tabLabel}
                      onPointerDown={(e) =>
                        startTabPointerDrag(e, tab.tabId, tabLabel)
                      }
                      onClick={() => {
                        if (suppressTabClickRef.current) return;
                        setActiveTab(tab.tabId);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setTabContextMenu({
                          tabId: tab.tabId,
                          x: e.clientX,
                          y: e.clientY,
                        });
                      }}
                      className={`group flex items-center gap-1.5 px-3 py-1 rounded-t-md text-xs cursor-pointer transition-colors shrink-0 select-none ${
                        draggingTabId === tab.tabId ? "opacity-40" : ""
                      } ${
                        isVisible
                          ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-medium border-t border-x border-zinc-200 dark:border-zinc-800"
                          : "text-zinc-700 dark:text-zinc-300 bg-zinc-200/40 dark:bg-zinc-800/40 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-200/80 dark:hover:bg-zinc-800/80 border-t border-x border-transparent"
                      } ${isBefore ? "border-l-2 border-l-indigo-500" : ""} ${
                        isAfter ? "border-r-2 border-r-indigo-500" : ""
                      }`}
                    >
                      {splitDirection !== "none" && (isPane1 || isPane2) && (
                        <span
                          className={`text-[9px] font-bold px-1 rounded leading-tight ${
                            (isPane1 && focusedPane === 1) ||
                            (isPane2 && focusedPane === 2)
                              ? "bg-indigo-600 text-white"
                              : "bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                          }`}
                        >
                          {isPane1 ? "1" : "2"}
                        </span>
                      )}
                      {isTerminalProtocol(tab.session.protocol) ? (
                        <TerminalSolidIcon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{
                            color: resolveIconColor(
                              tab.session.icon_color,
                              tab.session.protocol === "local_shell" ? "#10b981" : "#a855f7"
                            ),
                          }}
                        />
                      ) : (
                        <FolderTree
                          className="w-3 h-3 shrink-0"
                          style={{
                            color: resolveIconColor(tab.session.icon_color, "#38bdf8"),
                          }}
                        />
                      )}
                      <span className="max-w-36 truncate">{tabLabel}</span>
                      <button
                        type="button"
                        title={t("tabs.duplicate")}
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateTab(tab.tabId);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title={t("tabs.close")}
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(tab.tabId);
                        }}
                        className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Hidden tabs overflow dropdown */}
              {config.show_tab_overflow_dropdown !== false && hiddenTabIds.length > 0 && (
                <div ref={overflowDropdownRef} className="relative shrink-0">
                  <button
                    type="button"
                    title={t("tabs.hidden_tabs_tooltip")}
                    onClick={() => setShowOverflowMenu((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-zinc-200/80 dark:bg-zinc-800/80 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    <span className="text-[10px] font-semibold">+{hiddenTabIds.length}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  {showOverflowMenu && (
                    <div className="absolute right-0 top-full mt-1 z-50 w-60 max-h-72 overflow-y-auto py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl">
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        {t("tabs.hidden_tabs_title")}
                      </div>
                      {tabs
                        .filter((tab) => hiddenTabIds.includes(tab.tabId))
                        .map((tab) => {
                          const label = getTabLabel(tab);
                          const isCurrent = tab.tabId === focusedTabId;
                          return (
                            <button
                              key={tab.tabId}
                              type="button"
                              onClick={() => {
                                setActiveTab(tab.tabId);
                                setShowOverflowMenu(false);
                              }}
                              className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer ${
                                isCurrent
                                  ? "font-semibold text-indigo-600 dark:text-indigo-400"
                                  : "text-zinc-700 dark:text-zinc-200"
                              }`}
                            >
                              {isTerminalProtocol(tab.session.protocol) ? (
                                <TerminalSolidIcon
                                  className="w-3.5 h-3.5 shrink-0"
                                  style={{
                                    color: resolveIconColor(
                                      tab.session.icon_color,
                                      tab.session.protocol === "local_shell"
                                        ? "#10b981"
                                        : "#a855f7"
                                    ),
                                  }}
                                />
                              ) : (
                                <FolderTree
                                  className="w-3 h-3 shrink-0"
                                  style={{
                                    color: resolveIconColor(tab.session.icon_color, "#38bdf8"),
                                  }}
                                />
                              )}
                              <span className="truncate flex-1">{label}</span>
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}

              {/* Split Screen Controls */}
              <div className="flex items-center gap-0.5 shrink-0 bg-zinc-200/70 dark:bg-zinc-800/70 p-0.5 rounded-md">
                <button
                  type="button"
                  title={t("tabs.split_single")}
                  onClick={() => setSplitDirection("none")}
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    splitDirection === "none"
                      ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={t("tabs.split_horizontal")}
                  onClick={() =>
                    setSplitDirection(
                      splitDirection === "horizontal" ? "none" : "horizontal"
                    )
                  }
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    splitDirection === "horizontal"
                      ? "bg-white dark:bg-zinc-950 text-indigo-600 dark:text-indigo-400 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={t("tabs.split_vertical")}
                  onClick={() =>
                    setSplitDirection(
                      splitDirection === "vertical" ? "none" : "vertical"
                    )
                  }
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    splitDirection === "vertical"
                      ? "bg-white dark:bg-zinc-950 text-indigo-600 dark:text-indigo-400 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  <Rows2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Workspace Body */}
          {tabs.length === 0 ? (
            <HomePage
              onQuickConnect={(sessionKind) => {
                setShowQuickConnect(true);
                writeStorageItem("cd-remote-show-quick-bar", "true");
                setQuickPreset({
                  protocol: sessionKind === "ssh" ? "ssh" : "sftp",
                  nonce: Date.now(),
                });
              }}
            />
          ) : (
            <div
              ref={workspaceContainerRef}
              className={`flex-1 min-h-0 min-w-0 flex ${
                splitDirection === "vertical" ? "flex-col" : "flex-row"
              }`}
            >
              {tabs.map((tab) => {
                const isSplit = splitDirection !== "none";
                const isPane1 = tab.tabId === activeTabId;
                const isPane2 = isSplit && tab.tabId === secondaryTabId;
                const isVisible = isPane1 || isPane2;

                const paneStyle: React.CSSProperties | undefined = !isVisible
                  ? undefined
                  : !isSplit
                  ? { flex: "1 1 0%" }
                  : isPane1
                  ? { order: 1, flexBasis: `${splitRatio}%`, flexGrow: 0, flexShrink: 0 }
                  : { order: 3, flexBasis: `${100 - splitRatio}%`, flexGrow: 1, flexShrink: 1 };

                const isFocused =
                  isSplit &&
                  ((isPane1 && focusedPane === 1) || (isPane2 && focusedPane === 2));

                return (
                  <div
                    key={tab.tabId}
                    onMouseDown={() => {
                      if (!isSplit) return;
                      if (isPane1 && focusedPane !== 1) setFocusedPane(1);
                      else if (isPane2 && focusedPane !== 2) setFocusedPane(2);
                    }}
                    style={paneStyle}
                    className={`${
                      isVisible ? "flex flex-col min-h-0 min-w-0 overflow-hidden" : "hidden"
                    } ${
                      isFocused
                        ? "ring-1 ring-inset ring-indigo-500/70"
                        : ""
                    }`}
                  >
                    {isTerminalProtocol(tab.session.protocol) ? (
                      <SshTerminalWorkspace tab={tab} isActive={isVisible} />
                    ) : (
                      <SessionWorkspace
                        tab={tab}
                        isActive={isVisible}
                        isFocused={!isSplit || isFocused}
                      />
                    )}
                  </div>
                );
              })}

              {/* Resizable Split Handle */}
              {splitDirection !== "none" && (
                <div
                  role="separator"
                  aria-orientation={splitDirection === "vertical" ? "horizontal" : "vertical"}
                  onPointerDown={handleStartSplitResize}
                  style={{ order: 2 }}
                  className={`shrink-0 bg-zinc-200 dark:bg-zinc-800 hover:bg-indigo-500 dark:hover:bg-indigo-500 transition-colors ${
                    splitDirection === "vertical"
                      ? "h-1.5 w-full cursor-row-resize"
                      : "w-1.5 h-full cursor-col-resize"
                  }`}
                />
              )}

              {/* Empty Secondary Pane Placeholder when Split is active with only 1 tab */}
              {splitDirection !== "none" && !secondaryTabId && (
                <div
                  onMouseDown={() => setFocusedPane(2)}
                  style={{
                    order: 3,
                    flexBasis: `${100 - splitRatio}%`,
                    flexGrow: 1,
                    flexShrink: 1,
                  }}
                  className={`flex flex-col items-center justify-center p-6 text-center bg-zinc-50/50 dark:bg-zinc-950/60 min-h-0 min-w-0 ${
                    focusedPane === 2 ? "ring-1 ring-inset ring-indigo-500/70" : ""
                  }`}
                >
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mb-3">
                    {t("tabs.split_empty_hint")}
                  </p>
                  {activeTabId && (
                    <button
                      type="button"
                      onClick={() => duplicateTab(activeTabId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {t("tabs.split_duplicate_current")}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {tabDragGhost && (
        <div
          style={{
            left: tabDragGhost.x + 12,
            top: tabDragGhost.y + 12,
          }}
          className={`fixed z-50 pointer-events-none px-2.5 py-1 rounded-lg text-white text-xs font-medium shadow-xl max-w-56 flex items-center gap-1.5 ${
            tabDragGhost.willDetach ? "bg-sky-600" : "bg-indigo-600"
          }`}
        >
          {tabDragGhost.willDetach && <ExternalLink className="w-3.5 h-3.5 shrink-0" />}
          <span className="truncate">
            {tabDragGhost.willDetach
              ? `${tabDragGhost.label} — ${t("tabs.detach_hint")}`
              : tabDragGhost.label}
          </span>
        </div>
      )}

      {/* Tab Right-Click Context Menu */}
      {tabContextMenu && (() => {
        const ctxTab = tabs.find((tab) => tab.tabId === tabContextMenu.tabId);
        if (!ctxTab) return null;
        return (
          <div
            ref={tabContextMenuRef}
            style={{
              left: Math.max(8, Math.min(tabContextMenu.x, window.innerWidth - 228)),
              top: Math.max(8, Math.min(tabContextMenu.y, window.innerHeight - 205)),
              width: 220,
            }}
            className="fixed z-50 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl select-none"
            onContextMenu={(e) => e.preventDefault()}
          >
            <button
              type="button"
              onClick={() => {
                setRenamingTabId(ctxTab.tabId);
                setRenameTabInput(getTabLabel(ctxTab));
                setTabContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-zinc-500" />
              {t("tabs.ctx_rename")}
            </button>
            <button
              type="button"
              onClick={() => {
                duplicateTab(ctxTab.tabId);
                setTabContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-zinc-500" />
              {t("tabs.ctx_duplicate")}
            </button>
            <button
              type="button"
              onClick={() => {
                setTabContextMenu(null);
                void handleDetachTab(ctxTab.tabId);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500" />
              {t("tabs.ctx_detach")}
            </button>
            <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
            <button
              type="button"
              onClick={() => {
                closeTab(ctxTab.tabId);
                setTabContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5 text-zinc-500" />
              {t("tabs.ctx_close")}
            </button>
            <button
              type="button"
              disabled={tabs.length <= 1}
              onClick={() => {
                closeOtherTabs(ctxTab.tabId);
                setTabContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5 text-zinc-500" />
              {t("tabs.ctx_close_others")}
            </button>
          </div>
        );
      })()}

      {/* Rename Tab Modal (temporary per-tab display name) */}
      {renamingTabId && (() => {
        const targetTab = tabs.find((tab) => tab.tabId === renamingTabId);
        if (!targetTab) return null;
        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renameTab(renamingTabId, renameTabInput);
                setRenamingTabId(null);
              }}
              className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {t("tabs.rename_title")}
                </h3>
                <button
                  type="button"
                  onClick={() => setRenamingTabId(null)}
                  className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1.5">
                <input
                  type="text"
                  autoFocus
                  maxLength={120}
                  value={renameTabInput}
                  onChange={(e) => setRenameTabInput(e.target.value)}
                  placeholder={targetTab.session.name}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {t("tabs.rename_hint")}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenamingTabId(null)}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {t("app.cancel")}
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  {t("app.save")}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Duplicate Session Already Open Prompt */}
      {pendingDuplicateSession && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t("tabs.already_open_title")}
              </h3>
              <button
                type="button"
                onClick={clearPendingDuplicateSession}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {t("tabs.already_open_message", {
                name: pendingDuplicateSession.session.name,
              })}
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={clearPendingDuplicateSession}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {t("app.cancel")}
              </button>
              <button
                type="button"
                onClick={() =>
                  openSessionTab(
                    pendingDuplicateSession.session,
                    pendingDuplicateSession.transientAuth,
                    { forceNew: true }
                  )
                }
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-indigo-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
              >
                {t("tabs.already_open_duplicate")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab(pendingDuplicateSession.existingTabId);
                  clearPendingDuplicateSession();
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {t("tabs.already_open_focus")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shortcut Duplicate Confirmation Modal */}
      {pendingShortcutDuplicateTabId && (() => {
        const targetTab = tabs.find(
          (tab) => tab.tabId === pendingShortcutDuplicateTabId
        );
        if (!targetTab) return null;
        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {t("tabs.confirm_duplicate_title")}
                </h3>
                <button
                  type="button"
                  onClick={() => setPendingShortcutDuplicateTabId(null)}
                  className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {t("tabs.confirm_duplicate_message", {
                  name: getTabLabel(targetTab),
                })}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingShortcutDuplicateTabId(null)}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {t("app.cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    duplicateTab(targetTab.tabId);
                    setPendingShortcutDuplicateTabId(null);
                  }}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  {t("tabs.ctx_duplicate")}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modals */}
      {showCommandPalette && (
        <CommandPalette
          items={commandPaletteItems}
          onClose={() => setShowCommandPalette(false)}
        />
      )}
      {showCredentials && (
        <CredentialsModal onClose={() => setShowCredentials(false)} />
      )}
      {showImportExport && (
        <ImportExportModal onClose={() => setShowImportExport(false)} />
      )}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
      <SshDisclaimerModal />
      {sessionModal && (
        <SessionModal
          mode={sessionModal.mode}
          sessionKind={sessionModal.sessionKind}
          initialFolderId={sessionModal.folderId}
          session={sessionModal.session}
          initialAuth={sessionModal.initialAuth}
          onClose={() => setSessionModal(null)}
        />
      )}
      {conflictQueue.length > 0 && (
        <ConflictModal
          conflict={conflictQueue[0]}
          onResolve={async (action, applyToAll) => {
            const current = conflictQueue[0];
            if (applyToAll) {
              // Clear all queued conflicts locally as backend resolves them all
              conflictQueue.forEach((c) => removeConflict(c.transfer_id));
            } else {
              removeConflict(current.transfer_id);
            }
            await api.resolveTransferConflict(current.transfer_id, action, applyToAll);
          }}
        />
      )}
      </div>
    </div>
  );
}

export default App;
