import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { listen } from "@tauri-apps/api/event";
import { save } from "@tauri-apps/plugin-dialog";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import {
  Plug,
  Unplug,
  Trash2,
  FileText,
  Square,
  AlertTriangle,
  FolderTree,
  PanelLeft,
  Search,
  ChevronUp,
  ChevronDown,
  X,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { resolveTerminalTheme } from "../utils/terminalThemes";
import {
  consumeTabDetaching,
  registerTabSnapshotProvider,
} from "../utils/tabTransferRegistry";
import { HostKeyModal } from "./HostKeyModal";
import { AuthPromptModal } from "./AuthPromptModal";
import {
  extractErrorMessage,
  type HostKeyPromptInfo,
  type OpenTab,
  type SshClosedEvent,
  type SshDataEvent,
} from "../types";

interface SshTerminalWorkspaceProps {
  tab: OpenTab;
  isActive: boolean;
}

type ConnectionState = "idle" | "connecting" | "connected" | "disconnected" | "error";

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function isSafeRemotePath(candidate: string): boolean {
  if (!candidate || /[\x00-\x1f\x7f]/.test(candidate)) return false;
  if (candidate.split("/").includes("..")) return false;
  return (
    candidate.startsWith("/") ||
    candidate === "~" ||
    candidate.startsWith("~/")
  );
}

function parseOsc7Path(data: string): string | null {
  // Expected format: file://hostname/path/to/dir (percent-encoded)
  try {
    const url = new URL(data);
    if (url.protocol !== "file:") return null;
    const decoded = decodeURIComponent(url.pathname);
    return decoded.startsWith("/") && isSafeRemotePath(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function parseTitlePath(title: string): string | null {
  // Common Linux shell title formats: "user@host: /abs/path", "user@host:~/dir", "user@host:~"
  const match = title.match(/^[^:\r\n]+:\s*(.+)$/);
  if (!match) return null;
  const candidate = match[1].trim();
  return isSafeRemotePath(candidate) ? candidate : null;
}

function parsePromptPath(line: string): string | null {
  // Common shell prompts: "user@host:~$ ", "user@host:~/dir$ ", "root@host:/etc# "
  const trimmed = line.trimEnd();
  const match = trimmed.match(/^[^\s@]+@[^\s:]+:((?:~|\/)[^\r\n$#%]*?)\s*[$#%]$/);
  if (!match) return null;
  const candidate = match[1].trim();
  return isSafeRemotePath(candidate) ? candidate : null;
}

export function SshTerminalWorkspace({ tab, isActive }: SshTerminalWorkspaceProps) {
  const { t } = useTranslation();
  const {
    config,
    credentials,
    closeTab,
    openSessionTab,
    sidebarMode,
    sftpSidebarTabs,
    setSshRuntimeState,
    toggleSftpSidebarForTab,
  } = useAppStore(
    useShallow((s) => ({
      config: s.config,
      credentials: s.credentials,
      closeTab: s.closeTab,
      openSessionTab: s.openSessionTab,
      sidebarMode: s.sidebarMode,
      sftpSidebarTabs: s.sftpSidebarTabs,
      setSshRuntimeState: s.setSshRuntimeState,
      toggleSftpSidebarForTab: s.toggleSftpSidebarForTab,
    }))
  );
  const { session, tabId, transientAuth, attachState } = tab;
  const isLocalShell = session.protocol === "local_shell";

  const [connState, setConnState] = useState<ConnectionState>(
    attachState?.alreadyConnected ? "connected" : "idle"
  );
  const [connError, setConnError] = useState<string | null>(null);
  const [disconnectReason, setDisconnectReason] = useState<string | null>(null);
  const [hostKeyPrompt, setHostKeyPrompt] = useState<HostKeyPromptInfo | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [runtimeAuth, setRuntimeAuth] = useState<{ username: string; password?: string } | null>(
    attachState?.runtimeAuth ?? transientAuth ?? null
  );
  const [logFilePath, setLogFilePath] = useState<string | null>(
    attachState?.logFilePath ?? null
  );
  const [fontSizeOverride, setFontSizeOverride] = useState<number | null>(
    attachState?.fontSizeOverride ?? null
  );
  const [fontSizeBadge, setFontSizeBadge] = useState<number | null>(null);
  const effectiveFontSize = fontSizeOverride ?? (config.terminal_font_size || 13);
  const [pendingPaste, setPendingPaste] = useState<{ text: string; lineCount: number } | null>(
    null
  );
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCaseSensitive, setSearchCaseSensitive] = useState(false);
  const [searchRegex, setSearchRegex] = useState(false);
  const [searchNotFound, setSearchNotFound] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const searchRef = useRef<SearchAddon | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const openSearchRef = useRef<() => void>(() => {});
  const connStateRef = useRef<ConnectionState>("idle");
  const connectRef = useRef<() => void>(() => {});
  const closeTabRef = useRef<() => void>(() => {});
  const copyOnSelectRef = useRef<boolean>(config.terminal_copy_on_select);
  const mousePasteRef = useRef<string>(config.terminal_mouse_paste || "right");
  const handlePasteTextRef = useRef<(text: string) => void>(() => {});
  const remoteCwdRef = useRef<string | null>(null);
  const hasOsc7Ref = useRef<boolean>(false);
  const hasTitleCwdRef = useRef<boolean>(false);
  const hasConnectedRef = useRef<boolean>(Boolean(attachState?.alreadyConnected));
  const runtimeAuthRef = useRef<{ username: string; password?: string } | null>(runtimeAuth);
  runtimeAuthRef.current = runtimeAuth;
  const logFilePathRef = useRef<string | null>(logFilePath);
  logFilePathRef.current = logFilePath;
  const fontSizeOverrideRef = useRef<number | null>(fontSizeOverride);
  fontSizeOverrideRef.current = fontSizeOverride;
  const baseFontSizeRef = useRef<number>(config.terminal_font_size || 13);
  baseFontSizeRef.current = config.terminal_font_size || 13;
  const fontSizeBadgeTimerRef = useRef<number | null>(null);

  const showFontSizeBadge = useCallback((size: number) => {
    setFontSizeBadge(size);
    if (fontSizeBadgeTimerRef.current !== null) {
      window.clearTimeout(fontSizeBadgeTimerRef.current);
    }
    fontSizeBadgeTimerRef.current = window.setTimeout(() => {
      setFontSizeBadge(null);
      fontSizeBadgeTimerRef.current = null;
    }, 1100);
  }, []);
  const showFontSizeBadgeRef = useRef<(size: number) => void>(showFontSizeBadge);
  showFontSizeBadgeRef.current = showFontSizeBadge;

  useEffect(() => {
    return () => {
      if (fontSizeBadgeTimerRef.current !== null) {
        window.clearTimeout(fontSizeBadgeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return registerTabSnapshotProvider(tabId, () => {
      let terminalSnapshot: string | undefined;
      const term = termRef.current;
      if (term) {
        const buf = term.buffer.active;
        const lines: string[] = [];
        for (let i = 0; i < buf.length; i++) {
          const line = buf.getLine(i);
          if (line) lines.push(line.translateToString(true));
        }
        while (lines.length > 0 && lines[lines.length - 1] === "") {
          lines.pop();
        }
        if (lines.length > 0) {
          terminalSnapshot = lines.join("\r\n");
        }
      }
      return {
        alreadyConnected: connStateRef.current === "connected",
        runtimeAuth: runtimeAuthRef.current,
        terminalSnapshot,
        logFilePath: logFilePathRef.current,
        fontSizeOverride: fontSizeOverrideRef.current,
      };
    });
  }, [tabId]);

  // Sync SSH connection state and runtime auth to global store for the SFTP sidebar
  useEffect(() => {
    if (isLocalShell) return;
    setSshRuntimeState(tabId, {
      connected: connState === "connected",
      runtimeAuth,
    });
  }, [isLocalShell, tabId, connState, runtimeAuth, setSshRuntimeState]);

  const sendPastedText = useCallback(
    (textToPaste: string) => {
      const term = termRef.current;
      if (!isLocalShell) {
        if (term) {
          term.paste(textToPaste);
          term.focus();
        } else {
          api
            .sshWrite(tabId, textToPaste.replace(/\r\n|\n/g, "\r"))
            .catch(() => {});
        }
        return;
      }

      // On Windows ConPTY (e.g. MSYS2/Git Bash), sending `\r` inside multiline pastes
      // causes ConPTY to emit VK_RETURN events per line and produce extra empty prompts.
      // Send LF (`\n`) directly (wrapped in bracketed paste sequences if active).
      const normalized = textToPaste.replace(/\r\n|\r/g, "\n");
      const payload = term?.modes.bracketedPasteMode
        ? `\x1b[200~${normalized}\x1b[201~`
        : normalized;
      api.sshWrite(tabId, payload).catch(() => {});
      term?.focus();
    },
    [isLocalShell, tabId]
  );

  const handlePasteText = useCallback(
    (text: string) => {
      if (!text || connStateRef.current !== "connected") return;
      const trimmedTrailing = text.replace(/(\r\n|\r|\n)$/, "");
      const lines = trimmedTrailing.split(/\r\n|\r|\n/);
      if (lines.length > 1) {
        setPendingPaste({ text, lineCount: lines.length });
      } else {
        sendPastedText(text);
      }
    },
    [sendPastedText]
  );

  useEffect(() => {
    handlePasteTextRef.current = handlePasteText;
  }, [handlePasteText]);

  const openSearchBar = useCallback(() => {
    setShowSearch(true);
    window.setTimeout(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    }, 0);
  }, []);

  const closeSearchBar = useCallback(() => {
    setShowSearch(false);
    setSearchNotFound(false);
    searchRef.current?.clearDecorations();
    termRef.current?.clearSelection();
    termRef.current?.focus();
  }, []);

  const runSearch = useCallback(
    (direction: "next" | "prev", incremental = false) => {
      const addon = searchRef.current;
      if (!addon) return;
      if (!searchQuery) {
        setSearchNotFound(false);
        termRef.current?.clearSelection();
        return;
      }
      const opts = {
        caseSensitive: searchCaseSensitive,
        regex: searchRegex,
        incremental,
      };
      const found =
        direction === "next"
          ? addon.findNext(searchQuery, opts)
          : addon.findPrevious(searchQuery, opts);
      setSearchNotFound(!found);
    },
    [searchQuery, searchCaseSensitive, searchRegex]
  );

  // Close multiline paste confirmation modal on Escape
  useEffect(() => {
    if (!pendingPaste) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setPendingPaste(null);
        termRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [pendingPaste]);

  useEffect(() => {
    openSearchRef.current = openSearchBar;
  }, [openSearchBar]);

  useEffect(() => {
    if (!showSearch) return;
    runSearch("next", true);
  }, [showSearch, searchQuery, searchCaseSensitive, searchRegex, runSearch]);

  const handleToggleLog = async () => {
    if (logFilePath) {
      await api.sshStopLog(tabId).catch(() => {});
      setLogFilePath(null);
      return;
    }
    const safeName = session.name.replace(/[^a-zA-Z0-9._-]+/g, "_") || "terminal";
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(
      now.getHours()
    )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    try {
      const selected = await save({
        defaultPath: `${safeName}_${stamp}.log`,
        filters: [
          { name: "Log files", extensions: ["log", "txt"] },
        ],
      });
      if (typeof selected === "string" && selected.trim()) {
        await api.sshStartLog(tabId, selected);
        setLogFilePath(selected);
      }
    } catch {
      // ignore if cancelled or dialog error
    }
  };

  useEffect(() => {
    return () => {
      if (!consumeTabDetaching(tabId)) {
        api.sshStopLog(tabId).catch(() => {});
      }
    };
  }, [tabId]);

  useEffect(() => {
    connStateRef.current = connState;
  }, [connState]);

  useEffect(() => {
    closeTabRef.current = () => closeTab(tabId);
  }, [closeTab, tabId]);

  useEffect(() => {
    copyOnSelectRef.current = config.terminal_copy_on_select;
  }, [config.terminal_copy_on_select]);

  useEffect(() => {
    mousePasteRef.current = config.terminal_mouse_paste || "right";
  }, [config.terminal_mouse_paste]);

  const linkedCred = session.credential_id
    ? credentials.find((c) => c.id === session.credential_id) ?? null
    : null;

  const activeTerminalTheme = useMemo(
    () =>
      resolveTerminalTheme({
        terminal_theme: config.terminal_theme,
        terminal_bg_color: config.terminal_bg_color,
        terminal_fg_color: config.terminal_fg_color,
        terminal_cursor_color: config.terminal_cursor_color,
      }),
    [
      config.terminal_theme,
      config.terminal_bg_color,
      config.terminal_fg_color,
      config.terminal_cursor_color,
    ]
  );

  const connect = useCallback(
    async (opts?: {
      expectedHostKeyFingerprint?: string;
      overrideAuth?: { username: string; password?: string };
    }) => {
      setConnState("connecting");
      setConnError(null);
      setDisconnectReason(null);
      setHostKeyPrompt(null);
      setShowAuthPrompt(false);
      remoteCwdRef.current = null;
      hasOsc7Ref.current = false;
      hasTitleCwdRef.current = false;
      if (!isLocalShell) {
        setSshRuntimeState(tabId, { remoteCwd: null });
      }

      const term = termRef.current;
      const fit = fitRef.current;
      if (fit) {
        try {
          fit.fit();
        } catch {
          // ignore if hidden
        }
      }

      const authToUse = opts?.overrideAuth ?? runtimeAuth;
      try {
        if (isLocalShell) {
          await api.localShellConnect({
            tab_id: tabId,
            shell: session.host || "auto",
            initial_dir: session.local_initial_path || null,
            cols: term?.cols ?? 100,
            rows: term?.rows ?? 30,
          });
          setConnState("connected");
          term?.focus();
          return;
        }

        const res = await api.sshConnect({
          tab_id: tabId,
          host: session.host,
          port: session.port,
          credential_id: session.credential_id,
          username: authToUse?.username ?? null,
          password: authToUse?.password ?? null,
          initial_dir: session.remote_initial_path || null,
          cols: term?.cols ?? 100,
          rows: term?.rows ?? 30,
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
        term?.focus();
      } catch (err) {
        const msg = extractErrorMessage(err);
        setConnState("error");
        setConnError(msg);
        term?.writeln(`\r\n\x1b[31m[Error] ${msg}\x1b[0m`);
        term?.writeln(`\x1b[90m${t("workspace.ssh_disconnected_hint")}\x1b[0m`);
      }
    },
    [tabId, session, runtimeAuth, isLocalShell, t]
  );

  useEffect(() => {
    connectRef.current = () => connect();
  }, [connect]);

  const handleDisconnect = async () => {
    await api.sshDisconnect(tabId).catch(() => {});
    setConnState("disconnected");
  };

  // Initialize xterm.js once on mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: effectiveFontSize,
      fontFamily:
        config.terminal_font_family ||
        'Cascadia Code, Consolas, ui-monospace, monospace',
      theme: activeTerminalTheme,
      scrollback: 5000,
    });
    const fit = new FitAddon();
    const search = new SearchAddon();
    term.loadAddon(fit);
    term.loadAddon(search);
    term.loadAddon(
      new WebLinksAddon((_event, uri) => {
        try {
          const parsed = new URL(uri);
          if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            window.open(parsed.href, "_blank", "noopener,noreferrer");
          }
        } catch {
          // Ignore malformed URLs
        }
      })
    );
    term.open(container);
    fit.fit();

    // Ctrl+Tab (switch tabs), Ctrl+K (command palette), Ctrl+Shift+F (search), Ctrl+Shift+C/V (copy/paste)
    term.attachCustomKeyEventHandler((ev) => {
      if (ev.ctrlKey && !ev.altKey && !ev.metaKey && ev.key === "Tab") {
        return false;
      }
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === "k") {
        return false;
      }
      if (ev.type === "keydown" && (ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key === "0") {
        ev.preventDefault();
        fontSizeOverrideRef.current = null;
        setFontSizeOverride(null);
        showFontSizeBadgeRef.current(baseFontSizeRef.current);
        return false;
      }
      if (ev.type === "keydown" && (ev.ctrlKey || ev.metaKey) && ev.shiftKey) {
        if (ev.key.toLowerCase() === "f") {
          ev.preventDefault();
          openSearchRef.current();
          return false;
        }
        if (ev.key.toLowerCase() === "c" && term.hasSelection()) {
          navigator.clipboard.writeText(term.getSelection()).catch(() => {});
          return false;
        }
        if (ev.key.toLowerCase() === "v") {
          ev.preventDefault();
          navigator.clipboard
            .readText()
            .then((text) => {
              if (text) handlePasteTextRef.current(text);
            })
            .catch(() => {});
          return false;
        }
      }
      return true;
    });

    // Intercept DOM paste events (e.g. right-click paste or browser paste) before xterm consumes them
    const onDomPaste = (ev: ClipboardEvent) => {
      const text = ev.clipboardData?.getData("text");
      if (!text) return;
      if (/[\r\n]/.test(text)) {
        ev.preventDefault();
        ev.stopPropagation();
        handlePasteTextRef.current(text);
      }
    };
    container.addEventListener("paste", onDomPaste, true);

    const onContextMenu = (ev: MouseEvent) => {
      if (mousePasteRef.current !== "right") return;
      ev.preventDefault();
      ev.stopPropagation();
      if (connStateRef.current !== "connected") return;
      navigator.clipboard
        .readText()
        .then((text) => {
          if (text) handlePasteTextRef.current(text);
        })
        .catch(() => {});
    };
    const onMouseDown = (ev: MouseEvent) => {
      if (ev.button === 1 && mousePasteRef.current === "middle") {
        ev.preventDefault();
        ev.stopPropagation();
        if (connStateRef.current !== "connected") return;
        navigator.clipboard
          .readText()
          .then((text) => {
            if (text) handlePasteTextRef.current(text);
          })
          .catch(() => {});
      }
    };
    const onWheel = (ev: WheelEvent) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.deltaY === 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      const step = ev.deltaY < 0 ? 1 : -1;
      const current = fontSizeOverrideRef.current ?? baseFontSizeRef.current;
      const next = Math.max(8, Math.min(36, current + step));
      if (next !== current) {
        fontSizeOverrideRef.current = next;
        setFontSizeOverride(next);
        showFontSizeBadgeRef.current(next);
      }
    };
    container.addEventListener("contextmenu", onContextMenu);
    container.addEventListener("mousedown", onMouseDown);
    container.addEventListener("wheel", onWheel, { passive: false, capture: true });

    const selectionDisposable = term.onSelectionChange(() => {
      if (copyOnSelectRef.current && term.hasSelection()) {
        const text = term.getSelection();
        if (text) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      }
    });

    const osc7Disposable = isLocalShell
      ? null
      : term.parser.registerOscHandler(7, (data) => {
          const parsed = parseOsc7Path(data);
          if (parsed) {
            hasOsc7Ref.current = true;
            remoteCwdRef.current = parsed;
            useAppStore.getState().setSshRuntimeState(tabId, { remoteCwd: parsed });
          }
          return false;
        });

    const titleDisposable = isLocalShell
      ? null
      : term.onTitleChange((title) => {
          if (hasOsc7Ref.current) return;
          const parsed = parseTitlePath(title);
          if (parsed) {
            hasTitleCwdRef.current = true;
            remoteCwdRef.current = parsed;
            useAppStore.getState().setSshRuntimeState(tabId, { remoteCwd: parsed });
          }
        });

    const dataDisposable = term.onData((data) => {
      if (connStateRef.current === "disconnected" || connStateRef.current === "error") {
        if (data === "r" || data === "R") {
          term.writeln("");
          connectRef.current();
        } else if (data === "\r" || data === "\n") {
          closeTabRef.current();
        }
        return;
      }
      api.sshWrite(tabId, data).catch(() => {});
    });

    const resizeObserver = new ResizeObserver(() => {
      if (!container.offsetWidth || !container.offsetHeight) return;
      try {
        fit.fit();
        api.sshResize(tabId, term.cols, term.rows).catch(() => {});
      } catch {
        // ignore transient resize
      }
    });
    resizeObserver.observe(container);

    termRef.current = term;
    fitRef.current = fit;
    searchRef.current = search;

    const connectTimer = window.setTimeout(() => {
      if (attachState?.alreadyConnected) {
        if (attachState.terminalSnapshot) {
          term.write(attachState.terminalSnapshot);
        }
        try {
          fit.fit();
          api.sshResize(tabId, term.cols, term.rows).catch(() => {});
        } catch {
          // ignore initial fit error
        }
        term.focus();
        return;
      }
      if (isLocalShell) {
        term.writeln(
          `\x1b[90mStarting local terminal (${session.host || "auto"})...\x1b[0m`
        );
      } else {
        term.writeln(
          `\x1b[90mConnecting to ssh://${session.host}:${session.port}...\x1b[0m`
        );
      }
      connect();
    }, 0);

    return () => {
      window.clearTimeout(connectTimer);
      container.removeEventListener("paste", onDomPaste, true);
      container.removeEventListener("contextmenu", onContextMenu);
      container.removeEventListener("mousedown", onMouseDown);
      container.removeEventListener("wheel", onWheel, true);
      resizeObserver.disconnect();
      selectionDisposable.dispose();
      osc7Disposable?.dispose();
      titleDisposable?.dispose();
      dataDisposable.dispose();
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
      searchRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-fit and focus whenever tab becomes active
  useEffect(() => {
    if (!isActive) return;
    const fit = fitRef.current;
    const term = termRef.current;
    if (fit && term) {
      const rafId = requestAnimationFrame(() => {
        try {
          fit.fit();
          api.sshResize(tabId, term.cols, term.rows).catch(() => {});
          term.focus();
        } catch {
          // ignore
        }
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [isActive, tabId]);

  // Sync terminal colors & font when terminal settings change (independent of app theme)
  useEffect(() => {
    const term = termRef.current;
    const fit = fitRef.current;
    if (!term) return;

    term.options.theme = activeTerminalTheme;
    term.options.fontFamily =
      config.terminal_font_family ||
      "Cascadia Code, Consolas, ui-monospace, monospace";
    term.options.fontSize = effectiveFontSize;
    if (fit) {
      const rafId = requestAnimationFrame(() => {
        try {
          fit.fit();
          api.sshResize(tabId, term.cols, term.rows).catch(() => {});
        } catch {
          // ignore
        }
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [activeTerminalTheme, config.terminal_font_family, effectiveFontSize, tabId]);

  // Listen to backend SSH output & close events
  useEffect(() => {
    let cancelled = false;
    let promptTimer: number | null = null;
    const unlisteners: Array<() => void> = [];

    listen<SshDataEvent>("ssh-data", (event) => {
      if (cancelled || event.payload.tab_id !== tabId) return;
      const bytes = base64ToBytes(event.payload.data_b64);
      const term = termRef.current;
      if (!term) return;
      term.write(bytes, () => {
        if (isLocalShell || hasOsc7Ref.current || hasTitleCwdRef.current) return;
        if (promptTimer !== null) window.clearTimeout(promptTimer);
        promptTimer = window.setTimeout(() => {
          promptTimer = null;
          if (cancelled || hasOsc7Ref.current || hasTitleCwdRef.current) return;
          const activeTerm = termRef.current;
          if (!activeTerm) return;
          const buf = activeTerm.buffer.active;
          const line = buf.getLine(buf.baseY + buf.cursorY)?.translateToString(true);
          if (!line) return;
          const parsed = parsePromptPath(line);
          if (parsed && parsed !== remoteCwdRef.current) {
            remoteCwdRef.current = parsed;
            useAppStore.getState().setSshRuntimeState(tabId, { remoteCwd: parsed });
          }
        }, 120);
      });
    }).then((fn) => {
      if (cancelled) fn();
      else unlisteners.push(fn);
    });

    listen<SshClosedEvent>("ssh-closed", (event) => {
      if (cancelled || event.payload.tab_id !== tabId) return;
      setConnState("disconnected");
      setDisconnectReason(event.payload.reason || null);
      setLogFilePath(null);
      termRef.current?.writeln(
        `\r\n\x1b[33m[${event.payload.reason}]\x1b[0m`
      );
      termRef.current?.writeln(
        `\x1b[90m${t("workspace.ssh_disconnected_hint")}\x1b[0m`
      );
      termRef.current?.focus();
    }).then((fn) => {
      if (cancelled) fn();
      else unlisteners.push(fn);
    });

    return () => {
      cancelled = true;
      if (promptTimer !== null) window.clearTimeout(promptTimer);
      for (const fn of unlisteners) fn();
    };
  }, [tabId, isLocalShell, t]);

  // Quick-reconnect keyboard shortcut (Ctrl+Shift+R) when disconnected
  useEffect(() => {
    if (!isActive || isLocalShell) return;
    if (connState !== "disconnected" && connState !== "error") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        connectRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isActive, isLocalShell, connState]);

  return (
    <div className={`flex-1 min-h-0 flex flex-col ${isActive ? "" : "hidden"}`}>
      {/* Status Bar */}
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
            {isLocalShell
              ? `local://${session.host || "auto"}`
              : `ssh://${session.host}:${session.port}`}
          </span>
          <span className="text-[11px] text-zinc-500">
            •{" "}
            {connState === "connected"
              ? t("workspace.status_connected")
              : connState === "connecting"
              ? t("workspace.status_connecting")
              : connState === "error"
              ? connError ?? t("workspace.status_error")
              : t("workspace.status_disconnected")}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isLocalShell && connState === "connected" && (
            <>
              <button
                type="button"
                title={t("workspace.sftp_panel_tooltip")}
                onClick={() => toggleSftpSidebarForTab(tabId)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                  config.ui_show_sidebar &&
                  sidebarMode === "sftp" &&
                  sftpSidebarTabs[tabId]
                    ? "border-sky-500 dark:border-sky-500 bg-sky-600 text-white hover:bg-sky-700"
                    : "border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70"
                }`}
              >
                <PanelLeft className="w-3.5 h-3.5" />
                {t("workspace.sftp_panel")}
              </button>
              <button
                type="button"
                title={t("workspace.open_sftp_tab_tooltip")}
                onClick={() => {
                  const baseName = session.name.replace(/\s*\(SSH\)$/, "");
                  openSessionTab(
                    {
                      ...session,
                      id: `sftp-from-${session.id}`,
                      name: `${baseName} (SFTP)`,
                      protocol: "sftp",
                      remote_initial_path:
                        remoteCwdRef.current?.startsWith("/")
                          ? remoteCwdRef.current
                          : session.remote_initial_path,
                    },
                    runtimeAuth ?? undefined
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70 cursor-pointer"
              >
                <FolderTree className="w-3.5 h-3.5" />
                {t("workspace.open_sftp_here")}
              </button>
            </>
          )}
          <button
            type="button"
            title={t("workspace.terminal_search_tooltip")}
            onClick={() => (showSearch ? closeSearchBar() : openSearchBar())}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
              showSearch
                ? "border-indigo-400 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
                : "border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            <Search className="w-3 h-3" />
          </button>
          <button
            type="button"
            title={
              logFilePath
                ? t("workspace.ssh_log_stop_tooltip", { path: logFilePath })
                : t("workspace.ssh_log_start_tooltip")
            }
            onClick={handleToggleLog}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
              logFilePath
                ? "border-red-400 dark:border-red-700 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950"
                : "border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            {logFilePath ? (
              <>
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <Square className="w-2.5 h-2.5 fill-current" />
                {t("workspace.ssh_log_recording")}
              </>
            ) : (
              <>
                <FileText className="w-3 h-3" />
                {t("workspace.ssh_log_start")}
              </>
            )}
          </button>
          <button
            type="button"
            title={t("workspace.console_clear")}
            onClick={() => termRef.current?.clear()}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            {t("workspace.console_clear")}
          </button>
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

      {/* Non-destructive Reconnect Banner on Disconnected / Dropped SSH Tabs */}
      {!isLocalShell &&
        (connState === "disconnected" || connState === "error") &&
        (hasConnectedRef.current || Boolean(connError) || Boolean(disconnectReason)) && (
          <div className="shrink-0 px-3 py-2 border-b border-amber-300/80 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="min-w-0">
                <span className="font-medium text-amber-900 dark:text-amber-200">
                  {t("workspace.ssh_lost_banner_title")}
                </span>
                {(disconnectReason || connError) && (
                  <span className="ml-1.5 text-amber-800/90 dark:text-amber-300/90 truncate">
                    — {disconnectReason || connError}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline text-[11px] font-mono text-amber-800/75 dark:text-amber-300/75">
                Ctrl+Shift+R
              </span>
              <button
                type="button"
                onClick={() => connect()}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
              >
                <Plug className="w-3.5 h-3.5" />
                {t("workspace.reconnect")}
              </button>
            </div>
          </div>
        )}

      {/* Terminal Canvas + Floating Search Bar */}
      <div className="relative flex-1 min-h-0 w-full flex flex-col">
        {showSearch && (
          <div className="absolute top-2 right-3 z-20 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-300 dark:border-zinc-700 shadow-xl backdrop-blur-xs">
            <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  closeSearchBar();
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  runSearch(e.shiftKey ? "prev" : "next", false);
                }
              }}
              placeholder={t("workspace.terminal_search_placeholder")}
              className={`w-44 bg-transparent text-xs focus:outline-none ${
                searchNotFound && searchQuery
                  ? "text-red-600 dark:text-red-400"
                  : "text-zinc-900 dark:text-zinc-100"
              }`}
            />
            <button
              type="button"
              onClick={() => setSearchCaseSensitive((v) => !v)}
              title={t("workspace.terminal_search_case")}
              className={`px-1.5 py-0.5 text-[10px] font-mono rounded cursor-pointer transition-colors ${
                searchCaseSensitive
                  ? "bg-indigo-600 text-white"
                  : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
              }`}
            >
              Aa
            </button>
            <button
              type="button"
              onClick={() => setSearchRegex((v) => !v)}
              title={t("workspace.terminal_search_regex")}
              className={`px-1.5 py-0.5 text-[10px] font-mono rounded cursor-pointer transition-colors ${
                searchRegex
                  ? "bg-indigo-600 text-white"
                  : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
              }`}
            >
              .*
            </button>
            <div className="w-px h-4 bg-zinc-200 dark:bg-zinc-700 mx-0.5" />
            <button
              type="button"
              onClick={() => runSearch("prev", false)}
              disabled={!searchQuery}
              title={t("workspace.terminal_search_prev")}
              className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => runSearch("next", false)}
              disabled={!searchQuery}
              title={t("workspace.terminal_search_next")}
              className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={closeSearchBar}
              title={t("app.close")}
              className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* FitAddon counts the parent's padding as usable space, so the padding
            lives on this wrapper and not on the element xterm is mounted in. */}
        <div
          style={{ backgroundColor: activeTerminalTheme.background }}
          className="flex-1 min-h-0 w-full px-2 pt-2 pb-1 flex flex-col relative"
        >
          {fontSizeBadge !== null && (
            <div className="pointer-events-none absolute top-2 right-3 z-20 px-2 py-0.5 rounded-md bg-zinc-900/85 text-zinc-100 border border-zinc-700/80 text-[11px] font-mono shadow-md">
              {fontSizeBadge}px
            </div>
          )}
          <div ref={containerRef} className="flex-1 min-h-0 w-full overflow-hidden" />
        </div>
      </div>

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
            } else {
              termRef.current?.writeln(`\r\n\x1b[33m[${t("app.cancel")}]\x1b[0m`);
              termRef.current?.writeln(`\x1b[90m${t("workspace.ssh_disconnected_hint")}\x1b[0m`);
            }
          }}
        />
      )}

      {showAuthPrompt && (
        <AuthPromptModal
          host={session.host}
          port={session.port}
          protocol="ssh"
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
            } else {
              termRef.current?.writeln(`\r\n\x1b[33m[${t("app.cancel")}]\x1b[0m`);
              termRef.current?.writeln(`\x1b[90m${t("workspace.ssh_disconnected_hint")}\x1b[0m`);
            }
          }}
        />
      )}

      {pendingPaste && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t("workspace.multiline_paste_title")}
              </h3>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {t("workspace.multiline_paste_message", {
                  count: pendingPaste.lineCount,
                })}
              </p>
              <pre className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-800 dark:text-zinc-200 whitespace-pre overflow-auto max-h-64 select-text">
                {pendingPaste.text}
              </pre>
            </div>
            <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingPaste(null);
                  termRef.current?.focus();
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {t("app.cancel")}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  const textToPaste = pendingPaste.text;
                  setPendingPaste(null);
                  sendPastedText(textToPaste);
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {t("workspace.multiline_paste_confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
