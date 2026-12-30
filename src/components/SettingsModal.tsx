import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  Settings,
  Shield,
  SlidersHorizontal,
  Terminal as TerminalIcon,
  X,
  CheckCircle2,
  Trash2,
  KeyRound,
  Loader2,
  FolderOpen,
  Database,
  PlusCircle,
  FolderInput,
  Copy,
  AlertTriangle,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { TERMINAL_THEME_PRESETS, resolveTerminalTheme } from "../utils/terminalThemes";
import { ConfirmActionModal } from "./FileActionModals";
import { PasswordStrengthMeter } from "./PasswordStrengthMeter";
import { RecoveryKeyModal } from "./RecoveryKeyModal";
import { CustomSelect } from "./CustomSelect";
import {
  extractErrorMessage,
  type AppConfig,
  type DuplicateSessionAction,
  type KnownHost,
  type SecurityMode,
  type TerminalMousePasteMode,
  type TerminalThemeId,
} from "../types";

interface SettingsModalProps {
  onClose: () => void;
}

type SettingsTab = "general" | "terminal" | "security";

export function SettingsModal({ onClose }: SettingsModalProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const {
    config,
    security,
    vaultInfo,
    tabs,
    transfers,
    updateConfig,
    setSecurity,
    refreshVaultInfo,
    applyVaultSwitch,
  } = useAppStore(
    useShallow((s) => ({
      config: s.config,
      security: s.security,
      vaultInfo: s.vaultInfo,
      tabs: s.tabs,
      transfers: s.transfers,
      updateConfig: s.updateConfig,
      setSecurity: s.setSecurity,
      refreshVaultInfo: s.refreshVaultInfo,
      applyVaultSwitch: s.applyVaultSwitch,
    }))
  );

  const [theme, setTheme] = useState<AppConfig["theme"]>(config.theme);
  const [language, setLanguage] = useState<AppConfig["language"]>(config.language);
  const [maxConcurrent, setMaxConcurrent] = useState(config.max_concurrent_transfers);
  const [uploadLimit, setUploadLimit] = useState(config.upload_limit_kbps);
  const [downloadLimit, setDownloadLimit] = useState(config.download_limit_kbps);
  const [terminalFontFamily, setTerminalFontFamily] = useState(
    config.terminal_font_family
  );
  const [terminalFontSize, setTerminalFontSize] = useState(
    config.terminal_font_size
  );
  const [terminalCopyOnSelect, setTerminalCopyOnSelect] = useState(
    config.terminal_copy_on_select
  );
  const [terminalTheme, setTerminalTheme] = useState<TerminalThemeId>(
    config.terminal_theme || "dark"
  );
  const [terminalBgColor, setTerminalBgColor] = useState(
    config.terminal_bg_color || "#09090b"
  );
  const [terminalFgColor, setTerminalFgColor] = useState(
    config.terminal_fg_color || "#e4e4e7"
  );
  const [terminalCursorColor, setTerminalCursorColor] = useState(
    config.terminal_cursor_color || "#818cf8"
  );
  const [externalEditorCommand, setExternalEditorCommand] = useState(
    config.external_editor_command || ""
  );
  const [duplicateSessionAction, setDuplicateSessionAction] =
    useState<DuplicateSessionAction>(config.duplicate_session_action || "ask");
  const [confirmDuplicateShortcut, setConfirmDuplicateShortcut] = useState<boolean>(
    Boolean(config.confirm_duplicate_shortcut)
  );
  const [showTabOverflowDropdown, setShowTabOverflowDropdown] = useState<boolean>(
    config.show_tab_overflow_dropdown ?? true
  );
  const [terminalMousePaste, setTerminalMousePaste] =
    useState<TerminalMousePasteMode>(config.terminal_mouse_paste || "right");
  const [checkUpdatesOnStartup, setCheckUpdatesOnStartup] = useState<boolean>(
    config.check_updates_on_startup ?? true
  );
  const [sshKeepaliveInterval, setSshKeepaliveInterval] = useState<string>(
    String(config.ssh_keepalive_interval_secs ?? 30)
  );
  const [externalEditorMaxSizeMb, setExternalEditorMaxSizeMb] = useState<string>(
    String(config.external_editor_max_size_mb ?? 10)
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const previewTerminalTheme = useMemo(
    () =>
      resolveTerminalTheme({
        terminal_theme: terminalTheme,
        terminal_bg_color: terminalBgColor,
        terminal_fg_color: terminalFgColor,
        terminal_cursor_color: terminalCursorColor,
      }),
    [terminalTheme, terminalBgColor, terminalFgColor, terminalCursorColor]
  );

  const handleTerminalThemeChange = (nextTheme: TerminalThemeId) => {
    if (nextTheme === "custom" && terminalTheme !== "custom") {
      const currentPreset = TERMINAL_THEME_PRESETS.find((p) => p.id === terminalTheme);
      if (currentPreset) {
        setTerminalBgColor(currentPreset.theme.background ?? "#09090b");
        setTerminalFgColor(currentPreset.theme.foreground ?? "#e4e4e7");
        setTerminalCursorColor(currentPreset.theme.cursor ?? "#818cf8");
      }
    }
    setTerminalTheme(nextTheme);
  };

  // Security migration state
  const [targetMode, setTargetMode] = useState<SecurityMode>(
    security.mode === "master_password" ? "transparent" : "master_password"
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [secMsg, setSecMsg] = useState<string | null>(null);
  const [secErr, setSecErr] = useState<string | null>(null);
  const [migrating, setMigrating] = useState(false);

  // Recovery key management state
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [generatingRecovery, setGeneratingRecovery] = useState(false);
  const [recoveryErr, setRecoveryErr] = useState<string | null>(null);
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);

  // Known hosts (SSH / SFTP TOFU keys)
  const [knownHosts, setKnownHosts] = useState<KnownHost[]>([]);
  const [loadingHosts, setLoadingHosts] = useState(false);
  const [hostsErr, setHostsErr] = useState<string | null>(null);
  const [confirmClearHosts, setConfirmClearHosts] = useState(false);

  // Vault location & multi-vault management state
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultErr, setVaultErr] = useState<string | null>(null);
  const [vaultMsg, setVaultMsg] = useState<string | null>(null);
  const [deleteOldOnMove, setDeleteOldOnMove] = useState(true);
  const [pendingVaultAction, setPendingVaultAction] = useState<{
    kind: "open" | "create";
    path: string;
  } | null>(null);

  const hasActiveWork =
    tabs.length > 0 ||
    transfers.some(
      (tr) =>
        tr.status === "in_progress" ||
        tr.status === "queued" ||
        tr.status === "waiting_conflict"
    );

  const executeVaultSwitch = async (kind: "open" | "create", path: string) => {
    setVaultErr(null);
    setVaultMsg(null);
    setVaultBusy(true);
    try {
      const status =
        kind === "create"
          ? await api.createVault(path)
          : await api.openVault(path);
      await applyVaultSwitch(status);
      onClose();
    } catch (err) {
      setVaultErr(extractErrorMessage(err));
    } finally {
      setVaultBusy(false);
    }
  };

  const requestVaultSwitch = (kind: "open" | "create", path: string) => {
    if (hasActiveWork) {
      setPendingVaultAction({ kind, path });
    } else {
      executeVaultSwitch(kind, path);
    }
  };

  const handleOpenVaultDialog = async () => {
    setVaultErr(null);
    setVaultMsg(null);
    const selected = await open({
      multiple: false,
      title: t("vault.open_dialog_title"),
      filters: [{ name: "CD Remote Vault", extensions: ["cdrv", "db"] }],
    });
    if (!selected || Array.isArray(selected)) return;
    requestVaultSwitch("open", selected);
  };

  const handleCreateVaultDialog = async () => {
    setVaultErr(null);
    setVaultMsg(null);
    const selected = await save({
      title: t("vault.create_dialog_title"),
      defaultPath: "cd-remote.cdrv",
      filters: [{ name: "CD Remote Vault", extensions: ["cdrv", "db"] }],
    });
    if (!selected) return;
    requestVaultSwitch("create", selected);
  };

  const handleMoveVaultDialog = async () => {
    setVaultErr(null);
    setVaultMsg(null);
    const suggested = vaultInfo?.name ? `${vaultInfo.name}.cdrv` : "cd-remote.cdrv";
    const selected = await save({
      title: t("vault.move_dialog_title"),
      defaultPath: suggested,
      filters: [{ name: "CD Remote Vault", extensions: ["cdrv", "db"] }],
    });
    if (!selected) return;
    setVaultBusy(true);
    try {
      await api.moveVault(selected, deleteOldOnMove);
      await refreshVaultInfo();
      setVaultMsg(t("vault.moved_success"));
    } catch (err) {
      setVaultErr(extractErrorMessage(err));
    } finally {
      setVaultBusy(false);
    }
  };

  const handleRemoveRecentVault = async (path: string) => {
    setVaultErr(null);
    try {
      await api.removeRecentVault(path);
      await refreshVaultInfo();
    } catch (err) {
      setVaultErr(extractErrorMessage(err));
    }
  };

  const handleCopyVaultPath = async () => {
    if (!vaultInfo?.active_path) return;
    try {
      await navigator.clipboard.writeText(vaultInfo.active_path);
      setVaultMsg(t("vault.path_copied"));
      setTimeout(() => setVaultMsg(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const loadKnownHosts = useCallback(async () => {
    setLoadingHosts(true);
    setHostsErr(null);
    try {
      const list = await api.listKnownHosts();
      setKnownHosts(list);
    } catch (err) {
      setHostsErr(extractErrorMessage(err));
    } finally {
      setLoadingHosts(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "security") {
      loadKnownHosts();
    }
  }, [activeTab, loadKnownHosts]);

  const handleDeleteKnownHost = async (id: string) => {
    setHostsErr(null);
    try {
      await api.deleteKnownHost(id);
      setKnownHosts((prev) => prev.filter((h) => h.id !== id));
    } catch (err) {
      setHostsErr(extractErrorMessage(err));
    }
  };

  const handleClearAllKnownHosts = async () => {
    setConfirmClearHosts(false);
    setHostsErr(null);
    try {
      for (const h of knownHosts) {
        await api.deleteKnownHost(h.id);
      }
      setKnownHosts([]);
    } catch (err) {
      setHostsErr(extractErrorMessage(err));
      await loadKnownHosts();
    }
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    try {
      const parsedKeepalive =
        sshKeepaliveInterval.trim() === ""
          ? 0
          : Math.min(3600, Math.max(0, Number(sshKeepaliveInterval) || 0));
      const parsedMaxSizeMb = Math.min(
        100,
        Math.max(1, Number(externalEditorMaxSizeMb) || 10)
      );
      setSshKeepaliveInterval(String(parsedKeepalive));
      setExternalEditorMaxSizeMb(String(parsedMaxSizeMb));
      await updateConfig({
        theme,
        language,
        max_concurrent_transfers: Math.max(1, Number(maxConcurrent) || 1),
        upload_limit_kbps: Math.max(0, Number(uploadLimit) || 0),
        download_limit_kbps: Math.max(0, Number(downloadLimit) || 0),
        terminal_font_family:
          terminalFontFamily.trim() ||
          "Cascadia Code, Consolas, ui-monospace, monospace",
        terminal_font_size: Math.min(28, Math.max(10, Number(terminalFontSize) || 13)),
        terminal_copy_on_select: terminalCopyOnSelect,
        terminal_theme: terminalTheme,
        terminal_bg_color: terminalBgColor,
        terminal_fg_color: terminalFgColor,
        terminal_cursor_color: terminalCursorColor,
        external_editor_command: externalEditorCommand.trim(),
        duplicate_session_action: duplicateSessionAction,
        confirm_duplicate_shortcut: confirmDuplicateShortcut,
        show_tab_overflow_dropdown: showTabOverflowDropdown,
        terminal_mouse_paste: terminalMousePaste,
        check_updates_on_startup: checkUpdatesOnStartup,
        ssh_keepalive_interval_secs: parsedKeepalive,
        external_editor_max_size_mb: parsedMaxSizeMb,
      });
      setSavedMsg(t("settings.saved"));
    } catch (err) {
      setSavedMsg(extractErrorMessage(err));
    }
  };

  const handleSecurityChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecErr(null);
    setSecMsg(null);
    setMigrating(true);
    try {
      const nextStatus = await api.changeSecurityMode(
        targetMode,
        security.mode === "master_password" ? currentPassword : undefined,
        targetMode === "master_password" ? newPassword : undefined
      );
      setSecurity(nextStatus);
      setCurrentPassword("");
      setNewPassword("");
      setSecMsg(t("settings.migrate_success"));
      if (nextStatus.generated_recovery_key) {
        setGeneratedRecoveryKey(nextStatus.generated_recovery_key);
      }
    } catch (err) {
      setSecErr(extractErrorMessage(err));
    } finally {
      setMigrating(false);
    }
  };

  const handleGenerateRecoveryKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryErr(null);
    setGeneratingRecovery(true);
    try {
      const nextStatus = await api.generateRecoveryKey(recoveryPassword);
      setSecurity(nextStatus);
      setRecoveryPassword("");
      if (nextStatus.generated_recovery_key) {
        setGeneratedRecoveryKey(nextStatus.generated_recovery_key);
      }
    } catch (err) {
      setRecoveryErr(extractErrorMessage(err));
    } finally {
      setGeneratingRecovery(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88vh] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t("settings.title")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40 flex items-center gap-1 shrink-0">
          {(
            [
              { id: "general", label: t("settings.tab_general"), icon: SlidersHorizontal },
              { id: "terminal", label: t("settings.terminal"), icon: TerminalIcon },
              { id: "security", label: t("settings.security"), icon: Shield },
            ] as const
          ).map((tabItem) => {
            const Icon = tabItem.icon;
            const isSelected = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => {
                  setActiveTab(tabItem.id);
                  setSavedMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs border-b-2 transition-colors cursor-pointer ${
                  isSelected
                    ? "border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-semibold"
                    : "border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tabItem.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab !== "security" && (
            <form onSubmit={handleSaveGeneral} className="space-y-4">
              {activeTab === "general" && (
                <>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    {t("settings.appearance")}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.theme")}
                      </label>
                      <CustomSelect
                        value={theme}
                        onChange={(v) => setTheme(v as AppConfig["theme"])}
                        options={[
                          { value: "system", label: t("settings.theme_system") },
                          { value: "light", label: t("settings.theme_light") },
                          { value: "dark", label: t("settings.theme_dark") },
                        ]}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.language")}
                      </label>
                      <CustomSelect
                        value={language}
                        onChange={(v) => setLanguage(v as AppConfig["language"])}
                        options={[
                          { value: "es", label: "Español" },
                          { value: "en", label: "English" },
                          { value: "it", label: "Italiano" },
                          { value: "fr", label: "Français" },
                          { value: "de", label: "Deutsch" },
                        ]}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                  </div>

                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 pt-2">
                    {t("settings.transfers")}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.max_concurrent")}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={maxConcurrent}
                        onChange={(e) => setMaxConcurrent(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.upload_limit")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={uploadLimit}
                        onChange={(e) => setUploadLimit(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.download_limit")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={downloadLimit}
                        onChange={(e) => setDownloadLimit(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                  </div>

                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 pt-2">
                    {t("settings.external_editor_title")}
                  </h3>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={externalEditorCommand}
                        onChange={(e) => setExternalEditorCommand(e.target.value)}
                        placeholder={t("settings.external_editor_placeholder")}
                        className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const selected = await open({
                              directory: false,
                              multiple: false,
                            });
                            if (typeof selected === "string" && selected.trim()) {
                              setExternalEditorCommand(selected);
                            }
                          } catch {
                            // ignore
                          }
                        }}
                        title={t("settings.external_editor_browse")}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        {t("settings.external_editor_browse")}
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t("settings.external_editor_hint")}
                    </p>
                    <div className="pt-2 space-y-1">
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {t("settings.external_editor_max_size")}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={externalEditorMaxSizeMb}
                        onChange={(e) => setExternalEditorMaxSizeMb(e.target.value)}
                        className="w-full sm:w-44 px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {t("settings.external_editor_max_size_hint")}
                      </p>
                    </div>
                  </div>

                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 pt-2">
                    {t("settings.tabs_section")}
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.duplicate_session_action")}
                      </label>
                      <CustomSelect
                        value={duplicateSessionAction}
                        onChange={(v) =>
                          setDuplicateSessionAction(v as DuplicateSessionAction)
                        }
                        options={[
                          { value: "ask", label: t("settings.duplicate_action_ask") },
                          { value: "focus", label: t("settings.duplicate_action_focus") },
                          { value: "duplicate", label: t("settings.duplicate_action_duplicate") },
                        ]}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmDuplicateShortcut}
                        onChange={(e) => setConfirmDuplicateShortcut(e.target.checked)}
                        className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      {t("settings.confirm_duplicate_shortcut")}
                    </label>
                    <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showTabOverflowDropdown}
                        onChange={(e) => setShowTabOverflowDropdown(e.target.checked)}
                        className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      {t("settings.show_tab_overflow_dropdown")}
                    </label>
                  </div>

                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 pt-2">
                    {t("settings.updates_section")}
                  </h3>
                  <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkUpdatesOnStartup}
                      onChange={(e) => setCheckUpdatesOnStartup(e.target.checked)}
                      className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    {t("settings.check_updates_on_startup")}
                  </label>
                </>
              )}

              {activeTab === "terminal" && (
                <>
                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-9">
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.terminal_font_family")}
                      </label>
                      <input
                        type="text"
                        list="terminal-font-presets"
                        value={terminalFontFamily}
                        onChange={(e) => setTerminalFontFamily(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                      <datalist id="terminal-font-presets">
                        <option value="Cascadia Code, Consolas, monospace" />
                        <option value="JetBrains Mono, Consolas, monospace" />
                        <option value="Fira Code, Consolas, monospace" />
                        <option value="Consolas, monospace" />
                        <option value="CaskaydiaCove Nerd Font, Cascadia Code, monospace" />
                        <option value="MesloLGS NF, Menlo, monospace" />
                        <option value="DejaVu Sans Mono, monospace" />
                        <option value="Menlo, Monaco, monospace" />
                      </datalist>
                    </div>
                    <div className="col-span-3">
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.terminal_font_size")}
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={28}
                        value={terminalFontSize}
                        onChange={(e) => setTerminalFontSize(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.terminal_theme")}
                      </label>
                      <CustomSelect
                        value={terminalTheme}
                        onChange={(v) =>
                          handleTerminalThemeChange(v as TerminalThemeId)
                        }
                        options={[
                          ...TERMINAL_THEME_PRESETS.map((preset) => ({
                            value: preset.id,
                            label: preset.label,
                          })),
                          { value: "custom", label: t("settings.terminal_theme_custom") },
                        ]}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>

                    {terminalTheme === "custom" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                            {t("settings.terminal_bg_color")}
                          </label>
                          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950">
                            <input
                              type="color"
                              value={terminalBgColor}
                              onChange={(e) => setTerminalBgColor(e.target.value)}
                              className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                            />
                            <span className="text-xs font-mono text-zinc-700 dark:text-zinc-300 uppercase">
                              {terminalBgColor}
                            </span>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                            {t("settings.terminal_fg_color")}
                          </label>
                          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950">
                            <input
                              type="color"
                              value={terminalFgColor}
                              onChange={(e) => setTerminalFgColor(e.target.value)}
                              className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                            />
                            <span className="text-xs font-mono text-zinc-700 dark:text-zinc-300 uppercase">
                              {terminalFgColor}
                            </span>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                            {t("settings.terminal_cursor_color")}
                          </label>
                          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950">
                            <input
                              type="color"
                              value={terminalCursorColor}
                              onChange={(e) => setTerminalCursorColor(e.target.value)}
                              className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                            />
                            <span className="text-xs font-mono text-zinc-700 dark:text-zinc-300 uppercase">
                              {terminalCursorColor}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      fontFamily: terminalFontFamily,
                      fontSize: `${Math.min(28, Math.max(10, Number(terminalFontSize) || 13))}px`,
                      backgroundColor: previewTerminalTheme.background,
                      color: previewTerminalTheme.foreground,
                    }}
                    className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 truncate flex items-center gap-1"
                  >
                    <span style={{ color: previewTerminalTheme.green }}>carlos@cd-remote</span>
                    <span>:</span>
                    <span style={{ color: previewTerminalTheme.blue }}>~</span>
                    <span>$ ls -la /var/www/html</span>
                    <span
                      style={{ backgroundColor: previewTerminalTheme.cursor }}
                      className="inline-block w-2 h-4 align-middle shrink-0"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={terminalCopyOnSelect}
                      onChange={(e) => setTerminalCopyOnSelect(e.target.checked)}
                      className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    {t("settings.terminal_copy_on_select")}
                  </label>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t("settings.terminal_mouse_paste")}
                    </label>
                    <CustomSelect
                      value={terminalMousePaste}
                      onChange={(v) =>
                        setTerminalMousePaste(v as TerminalMousePasteMode)
                      }
                      options={[
                        { value: "right", label: t("settings.terminal_mouse_paste_right") },
                        { value: "middle", label: t("settings.terminal_mouse_paste_middle") },
                        { value: "disabled", label: t("settings.terminal_mouse_paste_disabled") },
                      ]}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {t("settings.ssh_keepalive_interval")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={3600}
                      value={sshKeepaliveInterval}
                      onChange={(e) => setSshKeepaliveInterval(e.target.value)}
                      className="w-full sm:w-44 px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t("settings.ssh_keepalive_hint")}
                    </p>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
                {savedMsg ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    {savedMsg}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  {t("app.save")}
                </button>
              </div>
            </form>
          )}

          {activeTab === "security" && (
            <div className="space-y-6">
              {/* Vault Location & Multi-Vault Management */}
              {vaultInfo && (
                <div className="pb-5 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5" />
                      {t("vault.section_title")}
                    </h4>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${
                        vaultInfo.is_default
                          ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                          : "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                      }`}
                    >
                      {vaultInfo.is_default ? t("vault.badge_default") : t("vault.badge_custom")}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                    <div
                      title={vaultInfo.active_path}
                      className="text-[11px] font-mono text-zinc-700 dark:text-zinc-300 truncate flex-1"
                    >
                      {vaultInfo.active_path}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyVaultPath}
                      title={t("vault.copy_path")}
                      className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {vaultInfo.is_external && security.mode === "transparent" && (
                    <div className="flex items-start gap-2 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 rounded-lg px-3 py-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{t("vault.external_transparent_warning")}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={vaultBusy}
                      onClick={handleOpenVaultDialog}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 disabled:opacity-50 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      {t("vault.open_existing")}
                    </button>
                    <button
                      type="button"
                      disabled={vaultBusy}
                      onClick={handleCreateVaultDialog}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 disabled:opacity-50 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      {t("vault.create_new")}
                    </button>
                    <button
                      type="button"
                      disabled={vaultBusy}
                      onClick={handleMoveVaultDialog}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 disabled:opacity-50 cursor-pointer"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                      {t("vault.move_current")}
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deleteOldOnMove}
                      onChange={(e) => setDeleteOldOnMove(e.target.checked)}
                      className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    {t("vault.delete_old_on_move")}
                  </label>

                  {vaultErr && (
                    <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                      {vaultErr}
                    </div>
                  )}
                  {vaultMsg && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-2">
                      <CheckCircle2 className="w-4 h-4" />
                      {vaultMsg}
                    </div>
                  )}

                  {vaultInfo.recent_vaults.filter((r) => r.path !== vaultInfo.active_path).length >
                    0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        {t("vault.recent_title")}
                      </div>
                      <div className="max-h-32 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg">
                        {vaultInfo.recent_vaults
                          .filter((r) => r.path !== vaultInfo.active_path)
                          .map((rv) => (
                            <div
                              key={rv.path}
                              className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                            >
                              <button
                                type="button"
                                disabled={vaultBusy || !rv.exists}
                                onClick={() => requestVaultSwitch("open", rv.path)}
                                className="min-w-0 flex-1 text-left disabled:opacity-50 cursor-pointer"
                              >
                                <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate flex items-center gap-1.5">
                                  <span className="truncate">{rv.name}</span>
                                  {!rv.exists && (
                                    <span className="text-[10px] text-amber-600 dark:text-amber-400">
                                      ({t("vault.not_found_badge")})
                                    </span>
                                  )}
                                </div>
                                <div
                                  title={rv.path}
                                  className="text-[10px] font-mono text-zinc-500 truncate"
                                >
                                  {rv.path}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveRecentVault(rv.path)}
                                title={t("app.delete")}
                                className="p-1 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleSecurityChange} className="space-y-4">
                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  {t("settings.current_mode")}:{" "}
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {security.mode === "master_password"
                      ? t("setup.modeA_title")
                      : t("setup.modeB_title")}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTargetMode("master_password")}
                    className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                      targetMode === "master_password"
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-medium"
                        : "border-zinc-300 dark:border-zinc-700"
                    }`}
                  >
                    {security.mode === "master_password"
                      ? t("settings.change_master_pwd")
                      : t("settings.migrate_to_a")}
                  </button>
                  {security.mode === "master_password" && (
                    <button
                      type="button"
                      onClick={() => setTargetMode("transparent")}
                      className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                        targetMode === "transparent"
                          ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-medium"
                          : "border-zinc-300 dark:border-zinc-700"
                      }`}
                    >
                      {t("settings.migrate_to_b")}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {security.mode === "master_password" && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.current_password")}
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                  )}
                  {targetMode === "master_password" && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.new_password")}
                      </label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                      <PasswordStrengthMeter password={newPassword} />
                    </div>
                  )}
                </div>

                {secErr && (
                  <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                    {secErr}
                  </div>
                )}
                {secMsg && (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {secMsg}
                  </div>
                )}

                <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <button
                    type="submit"
                    disabled={migrating}
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {t("settings.migrate_button")}
                  </button>
                </div>
              </form>

              {/* Vault Recovery Key (Master Password mode only) */}
              {security.mode === "master_password" && (
                <form
                  onSubmit={handleGenerateRecoveryKey}
                  className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" />
                        {t("recovery.settings_title")}
                      </h4>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {security.has_recovery_key
                          ? t("recovery.settings_desc_configured")
                          : t("recovery.settings_desc_missing")}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-full shrink-0 ${
                        security.has_recovery_key
                          ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {security.has_recovery_key
                        ? t("recovery.badge_configured")
                        : t("recovery.badge_not_configured")}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
                    <div className="flex-1">
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("settings.current_password")}
                      </label>
                      <input
                        type="password"
                        required
                        value={recoveryPassword}
                        onChange={(e) => setRecoveryPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={generatingRecovery || !recoveryPassword}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 text-zinc-800 dark:text-zinc-200 cursor-pointer shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {security.has_recovery_key
                        ? t("recovery.regenerate_button")
                        : t("recovery.generate_button")}
                    </button>
                  </div>

                  {recoveryErr && (
                    <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                      {recoveryErr}
                    </div>
                  )}
                </form>
              )}

              {/* Known Hosts (SSH / SFTP TOFU keys) */}
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      {t("settings.known_hosts_title")}
                    </h4>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {t("settings.known_hosts_desc")}
                    </p>
                  </div>
                  {knownHosts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearHosts(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      {t("settings.known_hosts_clear_all")}
                    </button>
                  )}
                </div>

                {hostsErr && (
                  <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                    {hostsErr}
                  </div>
                )}

                {loadingHosts ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t("app.loading")}
                  </div>
                ) : knownHosts.length === 0 ? (
                  <div className="py-5 text-center text-xs text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
                    {t("settings.known_hosts_empty")}
                  </div>
                ) : (
                  <div className="max-h-52 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg">
                    {knownHosts.map((kh) => (
                      <div
                        key={kh.id}
                        className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium font-mono text-zinc-900 dark:text-zinc-100 truncate">
                              {kh.host}:{kh.port}
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">
                              {kh.key_type}
                            </span>
                          </div>
                          <div
                            title={kh.fingerprint}
                            className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate mt-0.5"
                          >
                            {kh.fingerprint}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteKnownHost(kh.id)}
                          title={t("app.delete")}
                          className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {confirmClearHosts && (
        <ConfirmActionModal
          title={t("settings.known_hosts_title")}
          message={t("settings.known_hosts_desc")}
          onConfirm={handleClearAllKnownHosts}
          onCancel={() => setConfirmClearHosts(false)}
        />
      )}
      {pendingVaultAction && (
        <ConfirmActionModal
          title={t("vault.switch_confirm_title")}
          message={t("vault.switch_confirm_message")}
          onConfirm={async () => {
            const action = pendingVaultAction;
            setPendingVaultAction(null);
            await executeVaultSwitch(action.kind, action.path);
          }}
          onCancel={() => setPendingVaultAction(null)}
        />
      )}
      {generatedRecoveryKey && (
        <RecoveryKeyModal
          recoveryKey={generatedRecoveryKey}
          vaultName={vaultInfo?.name}
          onConfirm={() => setGeneratedRecoveryKey(null)}
        />
      )}
    </div>
  );
}
