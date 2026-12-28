import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { listen } from "@tauri-apps/api/event";
import { CornerDownLeft, Loader2, FolderSync, Monitor } from "lucide-react";
import { TerminalSolidIcon } from "./TerminalSolidIcon";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { SessionWorkspace } from "./SessionWorkspace";
import { SshTerminalWorkspace } from "./SshTerminalWorkspace";
import { SshSftpSidebarPanel } from "./SshSftpSidebarPanel";
import { ConflictModal } from "./ConflictModal";
import { UnlockModal } from "./UnlockModal";
import {
  captureTabSnapshot,
  markTabDetaching,
} from "../utils/tabTransferRegistry";
import { isTerminalProtocol } from "../utils/protocols";
import type {
  AppConfig,
  ConflictPromptEvent,
  DetachedTabPayload,
  SecurityStatus,
  SessionLogEvent,
  TransferItem,
} from "../types";

// Ensures one-shot backend payload claim is idempotent under React StrictMode double-mount
const claimedPayloads = new Map<string, Promise<DetachedTabPayload | null>>();

function claimDetachedPayloadOnce(
  windowLabel: string
): Promise<DetachedTabPayload | null> {
  let pending = claimedPayloads.get(windowLabel);
  if (!pending) {
    pending = api.takeDetachedTabPayload(windowLabel).catch(() => null);
    claimedPayloads.set(windowLabel, pending);
  }
  return pending;
}

interface DetachedTabAppProps {
  windowLabel: string;
}

export function DetachedTabApp({ windowLabel }: DetachedTabAppProps) {
  const { t } = useTranslation();
  const {
    loading,
    security,
    config,
    tabs,
    sftpSidebarTabs,
    sshRuntimeState,
    initialize,
    setSecurity,
    attachExistingTab,
    setConfigFromEvent,
    appendSessionLog,
    setTransfers,
    conflictQueue,
    pushConflict,
    removeConflict,
  } = useAppStore(
    useShallow((s) => ({
      loading: s.loading,
      security: s.security,
      config: s.config,
      tabs: s.tabs,
      sftpSidebarTabs: s.sftpSidebarTabs,
      sshRuntimeState: s.sshRuntimeState,
      initialize: s.initialize,
      setSecurity: s.setSecurity,
      attachExistingTab: s.attachExistingTab,
      setConfigFromEvent: s.setConfigFromEvent,
      appendSessionLog: s.appendSessionLog,
      setTransfers: s.setTransfers,
      conflictQueue: s.conflictQueue,
      pushConflict: s.pushConflict,
      removeConflict: s.removeConflict,
    }))
  );

  const [payloadLoaded, setPayloadLoaded] = useState(false);
  const [sftpWidth, setSftpWidth] = useState(272);
  const hasHadTabRef = useRef(false);

  // Initialize store and claim detached tab payload
  useEffect(() => {
    let active = true;
    (async () => {
      await initialize();
      const [payload, transfers] = await Promise.all([
        claimDetachedPayloadOnce(windowLabel),
        api.listTransfers().catch(() => [] as TransferItem[]),
      ]);
      if (!active) return;
      setTransfers(transfers);
      if (payload) {
        attachExistingTab(payload);
      }
      setPayloadLoaded(true);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowLabel]);

  // Apply light/dark theme
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const dark =
        config.theme === "dark" ||
        (config.theme === "system" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.classList.toggle("dark", dark);
    };
    apply();
    if (config.theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [config.theme]);

  // When a tab is closed inside a detached window (e.g. auth cancel or Enter after disconnect), close the window
  const tab = tabs[0] ?? null;
  if (tab) {
    hasHadTabRef.current = true;
  }
  useEffect(() => {
    if (payloadLoaded && hasHadTabRef.current && !tab) {
      void api.closeDetachedWindow(windowLabel);
    }
  }, [payloadLoaded, tab, windowLabel]);

  // Subscribe to backend events
  useEffect(() => {
    const unlisteners: Promise<() => void>[] = [
      listen<SessionLogEvent>("session-log", (e) => appendSessionLog(e.payload)),
      listen<TransferItem[]>("transfer-queue-updated", (e) => setTransfers(e.payload)),
      listen<ConflictPromptEvent>("transfer-conflict", (e) => {
        const owned = useAppStore
          .getState()
          .tabs.some(
            (tItem) =>
              tItem.tabId === e.payload.tab_id ||
              `${tItem.tabId}:sftp` === e.payload.tab_id
          );
        if (owned) {
          pushConflict(e.payload);
        }
      }),
      listen<AppConfig>("app-config-updated", (e) => setConfigFromEvent(e.payload)),
      listen<SecurityStatus>("security-status-updated", (e) => setSecurity(e.payload)),
    ];
    return () => {
      for (const p of unlisteners) {
        p.then((fn) => fn()).catch(() => {});
      }
    };
  }, [appendSessionLog, setTransfers, pushConflict, setConfigFromEvent, setSecurity]);

  const handleReattach = useCallback(async () => {
    if (!tab) return;
    const snap = captureTabSnapshot(tab.tabId);
    const sftpOpen = Boolean(sftpSidebarTabs[tab.tabId]);
    if (sftpOpen) {
      const sftpSnap = captureTabSnapshot(`${tab.tabId}:sftp`);
      snap.sftpAlreadyConnected = sftpSnap.sftpAlreadyConnected;
      snap.sftpRemotePath = sftpSnap.sftpRemotePath;
    }
    markTabDetaching(tab.tabId);
    const payload: DetachedTabPayload = {
      tab: {
        ...tab,
        attachState: snap,
      },
      sftpSidebarOpen: sftpOpen,
      remoteCwd: sshRuntimeState[tab.tabId]?.remoteCwd ?? null,
    };
    await api.reattachTabToMain(windowLabel, payload);
  }, [tab, sftpSidebarTabs, sshRuntimeState, windowLabel]);

  const handleResizeSftp = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sftpWidth;
    const onMove = (ev: PointerEvent) => {
      setSftpWidth(Math.min(520, Math.max(220, startW + (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  if (loading || !payloadLoaded || !tab) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-500">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  const isTerminal = isTerminalProtocol(tab.session.protocol);
  const showSftpSidebar =
    tab.session.protocol === "ssh" && Boolean(sftpSidebarTabs[tab.tabId]);
  const tabTitle = tab.customTitle?.trim() || tab.session.name;

  return (
    <div className="h-screen w-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden">
      {/* Slim Detached Header Bar */}
      <header className="h-9 shrink-0 px-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900/80 flex items-center justify-between gap-2 select-none">
        <div className="flex items-center gap-2 min-w-0">
          {tab.session.protocol === "local_shell" ? (
            <Monitor className="w-3.5 h-3.5 text-teal-500 shrink-0" />
          ) : tab.session.protocol === "ssh" ? (
            <TerminalSolidIcon className="w-3.5 h-3.5 text-purple-500 shrink-0" />
          ) : (
            <FolderSync className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          )}
          <span className="text-xs font-semibold truncate">{tabTitle}</span>
          {tab.session.host && tab.session.protocol !== "local_shell" && (
            <span className="text-[11px] font-mono text-zinc-500 truncate">
              ({tab.session.host}:{tab.session.port})
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleReattach()}
          title={t("tabs.reattach_tooltip")}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 cursor-pointer shrink-0"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
          {t("tabs.reattach")}
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex">
        {showSftpSidebar && (
          <>
            <aside
              style={{ width: sftpWidth }}
              className="shrink-0 h-full border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 flex flex-col min-h-0"
            >
              <SshSftpSidebarPanel tab={tab} isVisible={true} />
            </aside>
            <div
              onPointerDown={handleResizeSftp}
              className="w-1 shrink-0 bg-zinc-200 dark:bg-zinc-800 hover:bg-indigo-500 transition-colors cursor-col-resize"
            />
          </>
        )}

        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          {isTerminal ? (
            <SshTerminalWorkspace tab={tab} isActive={true} />
          ) : (
            <SessionWorkspace tab={tab} isActive={true} isFocused={true} />
          )}
        </main>
      </div>

      {conflictQueue.length > 0 && (
        <ConflictModal
          conflict={conflictQueue[0]}
          onResolve={async (action, applyToAll) => {
            const current = conflictQueue[0];
            if (applyToAll) {
              conflictQueue.forEach((c) => removeConflict(c.transfer_id));
            } else {
              removeConflict(current.transfer_id);
            }
            await api.resolveTransferConflict(current.transfer_id, action, applyToAll);
          }}
        />
      )}
      {security.initialized && !security.unlocked && <UnlockModal />}
    </div>
  );
}
