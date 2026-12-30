import { create } from "zustand";
import i18n from "../i18n";
import { api } from "../services/tauri";
import type {
  AppConfig,
  ConflictPromptEvent,
  CredentialSummary,
  DetachedTabPayload,
  Folder,
  OpenTab,
  SecurityStatus,
  Session,
  SessionLogEvent,
  TransferItem,
  TransientAuth,
  UpdateCheckResult,
  VaultInfo,
} from "../types";

const DEFAULT_CONFIG: AppConfig = {
  theme: "system",
  language: "en",
  max_concurrent_transfers: 3,
  upload_limit_kbps: 0,
  download_limit_kbps: 0,
  ui_show_sidebar: true,
  ui_show_local_panel: true,
  ui_show_queue_panel: true,
  ui_show_command_panel: true,
  terminal_font_family: "Cascadia Code, Consolas, ui-monospace, monospace",
  terminal_font_size: 13,
  terminal_copy_on_select: true,
  terminal_theme: "dark",
  terminal_bg_color: "#09090b",
  terminal_fg_color: "#e4e4e7",
  terminal_cursor_color: "#818cf8",
  external_editor_command: "",
  duplicate_session_action: "ask",
  confirm_duplicate_shortcut: false,
  show_tab_overflow_dropdown: true,
  terminal_mouse_paste: "right",
  check_updates_on_startup: true,
  ssh_keepalive_interval_secs: 30,
  external_editor_max_size_mb: 10,
};

export type SplitDirection = "none" | "horizontal" | "vertical";
export type SidebarMode = "sessions" | "sftp";

export interface SshTabRuntimeState {
  connected: boolean;
  remoteCwd: string | null;
  runtimeAuth: TransientAuth | null;
}

export interface SessionLogEntry extends SessionLogEvent {
  id: number;
}

export interface PendingDuplicateSessionPrompt {
  session: Session;
  transientAuth?: TransientAuth;
  existingTabId: string;
}

interface AppStoreState {
  loading: boolean;
  security: SecurityStatus;
  vaultInfo: VaultInfo | null;
  config: AppConfig;
  folders: Folder[];
  sessions: Session[];
  credentials: CredentialSummary[];
  tabs: OpenTab[];
  activeTabId: string | null;
  secondaryTabId: string | null;
  splitDirection: SplitDirection;
  focusedPane: 1 | 2;
  sidebarMode: SidebarMode;
  sshRuntimeState: Record<string, SshTabRuntimeState>;
  sftpSidebarTabs: Record<string, boolean>;
  sessionLogs: Record<string, SessionLogEntry[]>;
  transfers: TransferItem[];
  conflictQueue: ConflictPromptEvent[];
  pendingDuplicateSession: PendingDuplicateSessionPrompt | null;
  updateInfo: UpdateCheckResult | null;
  checkingUpdates: boolean;
  updateError: string | null;

  initialize: () => Promise<void>;
  checkForUpdates: (options?: { silent?: boolean }) => Promise<void>;
  refreshVaultData: () => Promise<void>;
  refreshVaultInfo: () => Promise<void>;
  applyVaultSwitch: (status: SecurityStatus) => Promise<void>;
  setSecurity: (status: SecurityStatus) => void;
  updateConfig: (patch: Partial<AppConfig>) => Promise<void>;
  setConfigFromEvent: (config: AppConfig) => void;

  openSessionTab: (
    session: Session,
    transientAuth?: TransientAuth,
    options?: { forceNew?: boolean }
  ) => void;
  attachExistingTab: (payload: DetachedTabPayload) => void;
  removeTabWithoutDisconnect: (tabId: string) => void;
  clearPendingDuplicateSession: () => void;
  closeTab: (tabId: string) => void;
  closeOtherTabs: (keepTabId: string) => void;
  renameTab: (tabId: string, customTitle: string) => void;
  duplicateTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  reorderTabs: (sourceTabId: string, targetTabId: string, position: "before" | "after") => void;
  setSplitDirection: (dir: SplitDirection) => void;
  setFocusedPane: (pane: 1 | 2) => void;
  setSidebarMode: (mode: SidebarMode) => void;
  setSshRuntimeState: (tabId: string, patch: Partial<SshTabRuntimeState>) => void;
  openSftpSidebarForTab: (tabId: string) => void;
  toggleSftpSidebarForTab: (tabId: string) => void;
  closeSftpSidebarForTab: (tabId: string) => void;
  appendSessionLog: (event: SessionLogEvent) => void;
  clearSessionLogs: (tabId: string) => void;
  setTransfers: (items: TransferItem[]) => void;
  pushConflict: (conflict: ConflictPromptEvent) => void;
  removeConflict: (transferId: string) => void;
}

const MAX_LOGS_PER_TAB = 500;
let nextLogEntryId = 1;

export const useAppStore = create<AppStoreState>((set, get) => ({
  loading: true,
  security: { initialized: false, mode: null, unlocked: false, vault_missing: false },
  vaultInfo: null,
  config: DEFAULT_CONFIG,
  folders: [],
  sessions: [],
  credentials: [],
  tabs: [],
  activeTabId: null,
  secondaryTabId: null,
  splitDirection: "none",
  focusedPane: 1,
  sidebarMode: "sessions",
  sshRuntimeState: {},
  sftpSidebarTabs: {},
  sessionLogs: {},
  transfers: [],
  conflictQueue: [],
  pendingDuplicateSession: null,
  updateInfo: null,
  checkingUpdates: false,
  updateError: null,

  checkForUpdates: async (options) => {
    const silent = options?.silent ?? false;
    if (get().checkingUpdates) return;
    set({ checkingUpdates: true, ...(silent ? {} : { updateError: null }) });
    try {
      const info = await api.checkForUpdates();
      set({ updateInfo: info, updateError: null });
    } catch (err) {
      if (!silent) {
        const msg = err instanceof Error ? err.message : String(err);
        set({ updateError: msg });
      }
    } finally {
      set({ checkingUpdates: false });
    }
  },

  initialize: async () => {
    set({ loading: true });
    try {
      const [security, config, vaultInfo] = await Promise.all([
        api.getSecurityStatus(),
        api.getAppConfig(),
        api.getVaultInfo(),
      ]);
      i18n.changeLanguage(config.language);
      set({ security, config, vaultInfo });
      if (config.check_updates_on_startup !== false) {
        void get().checkForUpdates({ silent: true });
      }
      if (security.initialized && security.unlocked && !security.vault_missing) {
        await get().refreshVaultData();
      }
    } catch (err) {
      console.error("Failed to initialize CD Remote:", err);
    } finally {
      set({ loading: false });
    }
  },

  refreshVaultData: async () => {
    const [folders, sessions, credentials] = await Promise.all([
      api.listFolders(),
      api.listSessions(),
      api.listCredentials(),
    ]);
    set({ folders, sessions, credentials });
  },

  refreshVaultInfo: async () => {
    const vaultInfo = await api.getVaultInfo();
    set({ vaultInfo });
  },

  applyVaultSwitch: async (status) => {
    const { generated_recovery_key: _ignored, ...sanitizedStatus } = status;
    set({
      security: sanitizedStatus,
      folders: [],
      sessions: [],
      credentials: [],
      tabs: [],
      activeTabId: null,
      secondaryTabId: null,
      splitDirection: "none",
      focusedPane: 1,
      sidebarMode: "sessions",
      sshRuntimeState: {},
      sftpSidebarTabs: {},
      sessionLogs: {},
      transfers: [],
      conflictQueue: [],
      pendingDuplicateSession: null,
    });
    const [vaultInfo, config] = await Promise.all([
      api.getVaultInfo(),
      api.getAppConfig(),
    ]);
    i18n.changeLanguage(config.language);
    set({ vaultInfo, config });
    if (status.initialized && status.unlocked && !status.vault_missing) {
      await get().refreshVaultData();
    }
  },

  setSecurity: (security) => {
    const { generated_recovery_key: _ignored, ...sanitized } = security;
    set({ security: sanitized });
    if (!sanitized.unlocked) {
      // Screen-lock mode: clear sensitive vault metadata & transient auth secrets while preserving active tabs
      set((state) => {
        const scrubbedRuntime: Record<string, SshTabRuntimeState> = {};
        for (const [id, entry] of Object.entries(state.sshRuntimeState)) {
          scrubbedRuntime[id] = { ...entry, runtimeAuth: null };
        }
        return {
          folders: [],
          sessions: [],
          credentials: [],
          pendingDuplicateSession: null,
          tabs: state.tabs.map((tab) => ({
            ...tab,
            transientAuth: undefined,
            attachState: tab.attachState
              ? { ...tab.attachState, runtimeAuth: null }
              : undefined,
          })),
          sshRuntimeState: scrubbedRuntime,
        };
      });
    }
  },

  updateConfig: async (patch) => {
    const previous = get().config;
    const next: AppConfig = { ...previous, ...patch };
    set({ config: next });
    if (patch.language) {
      i18n.changeLanguage(patch.language);
    }
    try {
      const normalized = await api.updateAppConfig(next);
      set({ config: normalized });
    } catch (err) {
      set({ config: previous });
      if (patch.language) {
        i18n.changeLanguage(previous.language);
      }
      throw err;
    }
  },

  openSessionTab: (session, transientAuth, options) => {
    const isSaved =
      !session.id.startsWith("quick-") &&
      !session.id.startsWith("ssh-from-") &&
      !session.id.startsWith("sftp-from-");

    if (!options?.forceNew && isSaved) {
      const state = get();
      const existing = state.tabs.find((t) => t.session.id === session.id);
      if (existing) {
        const action = state.config.duplicate_session_action ?? "ask";
        if (action === "focus") {
          state.setActiveTab(existing.tabId);
          return;
        }
        if (action === "ask") {
          set({
            pendingDuplicateSession: {
              session,
              transientAuth,
              existingTabId: existing.tabId,
            },
          });
          return;
        }
      }
    }

    const tabId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    set((state) => {
      const assignToSecondary =
        state.splitDirection !== "none" &&
        (state.focusedPane === 2 || state.secondaryTabId === null);
      return {
        pendingDuplicateSession: null,
        tabs: [...state.tabs, { tabId, session, transientAuth }],
        activeTabId: assignToSecondary ? state.activeTabId ?? tabId : tabId,
        secondaryTabId: assignToSecondary ? tabId : state.secondaryTabId,
        sessions: isSaved
          ? state.sessions.map((s) =>
              s.id === session.id ? { ...s, last_opened_at: nowIso } : s
            )
          : state.sessions,
      };
    });

    if (isSaved) {
      api.markSessionOpened(session.id).catch(() => {});
    }
  },

  setConfigFromEvent: (config) => {
    i18n.changeLanguage(config.language);
    set({ config });
  },

  attachExistingTab: (payload) => {
    const { tab, sftpSidebarOpen, remoteCwd } = payload;
    set((state) => {
      const exists = state.tabs.some((t) => t.tabId === tab.tabId);
      const nextTabs = exists
        ? state.tabs.map((t) => (t.tabId === tab.tabId ? tab : t))
        : [...state.tabs, tab];
      const nextSftpTabs = sftpSidebarOpen
        ? { ...state.sftpSidebarTabs, [tab.tabId]: true }
        : state.sftpSidebarTabs;
      const nextSshRuntime =
        tab.session.protocol === "ssh"
          ? {
              ...state.sshRuntimeState,
              [tab.tabId]: {
                connected: Boolean(tab.attachState?.alreadyConnected),
                remoteCwd: remoteCwd ?? null,
                runtimeAuth: tab.attachState?.runtimeAuth ?? tab.transientAuth ?? null,
              },
            }
          : state.sshRuntimeState;
      return {
        tabs: nextTabs,
        activeTabId: tab.tabId,
        focusedPane: 1,
        sftpSidebarTabs: nextSftpTabs,
        sshRuntimeState: nextSshRuntime,
        sidebarMode: sftpSidebarOpen ? "sftp" : state.sidebarMode,
      };
    });
  },

  removeTabWithoutDisconnect: (tabId) => {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId);
      const nextTabs = state.tabs.filter((t) => t.tabId !== tabId);
      let nextActive = state.activeTabId;
      let nextSecondary = state.secondaryTabId;
      let nextSplit = state.splitDirection;
      let nextFocused = state.focusedPane;

      if (nextSecondary === tabId) {
        const candidate = nextTabs.find((t) => t.tabId !== nextActive)?.tabId ?? null;
        nextSecondary = candidate;
        if (!candidate) {
          nextSplit = "none";
          nextFocused = 1;
        }
      }

      if (nextActive === tabId) {
        if (nextTabs.length === 0) {
          nextActive = null;
          nextSecondary = null;
          nextSplit = "none";
          nextFocused = 1;
        } else {
          const otherThanSecondary = nextTabs.filter((t) => t.tabId !== nextSecondary);
          if (otherThanSecondary.length > 0) {
            nextActive =
              otherThanSecondary[Math.min(idx, otherThanSecondary.length - 1)].tabId;
          } else {
            nextActive = nextTabs[0].tabId;
            nextSecondary = null;
            nextSplit = "none";
            nextFocused = 1;
          }
        }
      }

      const nextLogs = { ...state.sessionLogs };
      delete nextLogs[tabId];
      const nextSshRuntime = { ...state.sshRuntimeState };
      delete nextSshRuntime[tabId];
      const nextSftpTabs = { ...state.sftpSidebarTabs };
      delete nextSftpTabs[tabId];
      return {
        tabs: nextTabs,
        activeTabId: nextActive,
        secondaryTabId: nextSecondary,
        splitDirection: nextSplit,
        focusedPane: nextFocused,
        sidebarMode: nextTabs.length === 0 ? "sessions" : state.sidebarMode,
        sessionLogs: nextLogs,
        sshRuntimeState: nextSshRuntime,
        sftpSidebarTabs: nextSftpTabs,
      };
    });
  },

  clearPendingDuplicateSession: () => set({ pendingDuplicateSession: null }),

  closeTab: (tabId) => {
    const targetTab = get().tabs.find((t) => t.tabId === tabId);
    if (
      targetTab?.session.protocol === "ssh" ||
      targetTab?.session.protocol === "local_shell"
    ) {
      api.sshDisconnect(tabId).catch(() => {});
      api.sshStopLog(tabId).catch(() => {});
      if (get().sftpSidebarTabs[tabId]) {
        api.disconnectSession(`${tabId}:sftp`).catch(() => {});
      }
    } else if (targetTab) {
      api.disconnectSession(tabId).catch(() => {});
    }
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.tabId === tabId);
      const nextTabs = state.tabs.filter((t) => t.tabId !== tabId);
      let nextActive = state.activeTabId;
      let nextSecondary = state.secondaryTabId;
      let nextSplit = state.splitDirection;
      let nextFocused = state.focusedPane;

      if (nextSecondary === tabId) {
        const candidate = nextTabs.find((t) => t.tabId !== nextActive)?.tabId ?? null;
        nextSecondary = candidate;
        if (!candidate) {
          nextSplit = "none";
          nextFocused = 1;
        }
      }

      if (nextActive === tabId) {
        if (nextTabs.length === 0) {
          nextActive = null;
          nextSecondary = null;
          nextSplit = "none";
          nextFocused = 1;
        } else {
          const otherThanSecondary = nextTabs.filter((t) => t.tabId !== nextSecondary);
          if (otherThanSecondary.length > 0) {
            nextActive =
              otherThanSecondary[Math.min(idx, otherThanSecondary.length - 1)].tabId;
          } else {
            // Only the secondary tab remains: promote it to primary and exit split
            nextActive = nextTabs[0].tabId;
            nextSecondary = null;
            nextSplit = "none";
            nextFocused = 1;
          }
        }
      }

      const nextLogs = { ...state.sessionLogs };
      delete nextLogs[tabId];
      const nextSshRuntime = { ...state.sshRuntimeState };
      delete nextSshRuntime[tabId];
      const nextSftpTabs = { ...state.sftpSidebarTabs };
      delete nextSftpTabs[tabId];
      return {
        tabs: nextTabs,
        activeTabId: nextActive,
        secondaryTabId: nextSecondary,
        splitDirection: nextSplit,
        focusedPane: nextFocused,
        sidebarMode: nextTabs.length === 0 ? "sessions" : state.sidebarMode,
        sessionLogs: nextLogs,
        sshRuntimeState: nextSshRuntime,
        sftpSidebarTabs: nextSftpTabs,
      };
    });
  },

  closeOtherTabs: (keepTabId) => {
    const state = get();
    const toClose = state.tabs.filter((t) => t.tabId !== keepTabId);
    for (const targetTab of toClose) {
      if (
        targetTab.session.protocol === "ssh" ||
        targetTab.session.protocol === "local_shell"
      ) {
        api.sshDisconnect(targetTab.tabId).catch(() => {});
        api.sshStopLog(targetTab.tabId).catch(() => {});
        if (state.sftpSidebarTabs[targetTab.tabId]) {
          api.disconnectSession(`${targetTab.tabId}:sftp`).catch(() => {});
        }
      } else {
        api.disconnectSession(targetTab.tabId).catch(() => {});
      }
    }
    set((s) => {
      const kept = s.tabs.filter((t) => t.tabId === keepTabId);
      const nextLogs: Record<string, SessionLogEntry[]> = {};
      if (s.sessionLogs[keepTabId]) nextLogs[keepTabId] = s.sessionLogs[keepTabId];
      const nextSshRuntime: Record<string, SshTabRuntimeState> = {};
      if (s.sshRuntimeState[keepTabId]) {
        nextSshRuntime[keepTabId] = s.sshRuntimeState[keepTabId];
      }
      const nextSftpTabs: Record<string, boolean> = {};
      if (s.sftpSidebarTabs[keepTabId]) {
        nextSftpTabs[keepTabId] = s.sftpSidebarTabs[keepTabId];
      }
      return {
        tabs: kept,
        activeTabId: kept.length > 0 ? keepTabId : null,
        secondaryTabId: null,
        splitDirection: "none",
        focusedPane: 1,
        sidebarMode: kept.length === 0 ? "sessions" : s.sidebarMode,
        sessionLogs: nextLogs,
        sshRuntimeState: nextSshRuntime,
        sftpSidebarTabs: nextSftpTabs,
      };
    });
  },

  renameTab: (tabId, customTitle) =>
    set((state) => {
      const trimmed = customTitle.trim().slice(0, 120);
      return {
        tabs: state.tabs.map((tab) => {
          if (tab.tabId !== tabId) return tab;
          const nextTitle =
            !trimmed || trimmed === tab.session.name ? undefined : trimmed;
          return { ...tab, customTitle: nextTitle };
        }),
      };
    }),

  duplicateTab: (tabId) => {
    const target = get().tabs.find((t) => t.tabId === tabId);
    if (!target) return;
    get().openSessionTab(target.session, target.transientAuth, { forceNew: true });
  },

  setActiveTab: (tabId) =>
    set((state) => {
      if (state.splitDirection === "none") {
        return { activeTabId: tabId, focusedPane: 1 };
      }
      if (tabId === state.activeTabId) {
        return { focusedPane: 1 };
      }
      if (tabId === state.secondaryTabId) {
        return { focusedPane: 2 };
      }
      if (state.focusedPane === 2) {
        return { secondaryTabId: tabId };
      }
      return { activeTabId: tabId };
    }),

  reorderTabs: (sourceTabId, targetTabId, position) =>
    set((state) => {
      if (sourceTabId === targetTabId) return state;
      const sourceTab = state.tabs.find((t) => t.tabId === sourceTabId);
      if (!sourceTab) return state;
      const filtered = state.tabs.filter((t) => t.tabId !== sourceTabId);
      const targetIdx = filtered.findIndex((t) => t.tabId === targetTabId);
      if (targetIdx === -1) return state;
      const insertIdx = position === "before" ? targetIdx : targetIdx + 1;
      filtered.splice(insertIdx, 0, sourceTab);
      return { tabs: filtered };
    }),

  setSplitDirection: (dir) =>
    set((state) => {
      if (dir === "none") {
        return { splitDirection: "none", secondaryTabId: null, focusedPane: 1 };
      }
      let nextSecondary = state.secondaryTabId;
      if (!nextSecondary || nextSecondary === state.activeTabId) {
        nextSecondary =
          state.tabs.find((t) => t.tabId !== state.activeTabId)?.tabId ?? null;
      }
      return {
        splitDirection: dir,
        secondaryTabId: nextSecondary,
        focusedPane: nextSecondary ? state.focusedPane : 2,
      };
    }),

  setFocusedPane: (pane) => set({ focusedPane: pane }),

  setSidebarMode: (mode) => set({ sidebarMode: mode }),

  setSshRuntimeState: (tabId, patch) =>
    set((state) => {
      const prev = state.sshRuntimeState[tabId] ?? {
        connected: false,
        remoteCwd: null,
        runtimeAuth: null,
      };
      return {
        sshRuntimeState: {
          ...state.sshRuntimeState,
          [tabId]: { ...prev, ...patch },
        },
      };
    }),

  openSftpSidebarForTab: (tabId) => {
    set((state) => ({
      sidebarMode: "sftp",
      sftpSidebarTabs: { ...state.sftpSidebarTabs, [tabId]: true },
    }));
    if (!get().config.ui_show_sidebar) {
      get()
        .updateConfig({ ui_show_sidebar: true })
        .catch(() => {});
    }
  },

  toggleSftpSidebarForTab: (tabId) => {
    const state = get();
    const isShowingThisSftp =
      state.config.ui_show_sidebar &&
      state.sidebarMode === "sftp" &&
      Boolean(state.sftpSidebarTabs[tabId]);
    if (isShowingThisSftp) {
      set({ sidebarMode: "sessions" });
    } else {
      state.openSftpSidebarForTab(tabId);
    }
  },

  closeSftpSidebarForTab: (tabId) => {
    api.disconnectSession(`${tabId}:sftp`).catch(() => {});
    set((state) => {
      const next = { ...state.sftpSidebarTabs };
      delete next[tabId];
      return {
        sftpSidebarTabs: next,
        sidebarMode: "sessions",
      };
    });
  },

  appendSessionLog: (event) => {
    const entry: SessionLogEntry = { ...event, id: nextLogEntryId++ };
    set((state) => {
      const prev = state.sessionLogs[event.tab_id] ?? [];
      const next =
        prev.length >= MAX_LOGS_PER_TAB
          ? [...prev.slice(prev.length - MAX_LOGS_PER_TAB + 1), entry]
          : [...prev, entry];
      return {
        sessionLogs: {
          ...state.sessionLogs,
          [event.tab_id]: next,
        },
      };
    });
  },

  clearSessionLogs: (tabId) => {
    set((state) => ({
      sessionLogs: {
        ...state.sessionLogs,
        [tabId]: [],
      },
    }));
  },

  setTransfers: (items) => set({ transfers: items }),

  pushConflict: (conflict) =>
    set((state) => ({
      conflictQueue: [...state.conflictQueue, conflict],
    })),

  removeConflict: (transferId) =>
    set((state) => ({
      conflictQueue: state.conflictQueue.filter((c) => c.transfer_id !== transferId),
    })),
}));
