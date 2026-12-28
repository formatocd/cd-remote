import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import {
  ShieldCheck,
  KeyRound,
  Lock,
  Upload,
  FileJson,
  Database,
  FolderOpen,
  FolderInput,
  Globe,
  Palette,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Check,
} from "lucide-react";
import i18n from "../i18n";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { AppLogo } from "./AppLogo";
import { PasswordStrengthMeter } from "./PasswordStrengthMeter";
import { RecoveryKeyModal } from "./RecoveryKeyModal";
import { TERMINAL_THEME_PRESETS, resolveTerminalTheme } from "../utils/terminalThemes";
import {
  extractErrorMessage,
  type AppConfig,
  type ExportSummary,
  type SecurityMode,
  type SecurityStatus,
  type TerminalThemeId,
} from "../types";

type WizardStepId = "language" | "vault" | "password" | "appearance";

const LANGUAGES: { code: AppConfig["language"]; nativeName: string; region: string }[] = [
  { code: "en", nativeName: "English", region: "EN" },
  { code: "es", nativeName: "Español", region: "ES" },
  { code: "it", nativeName: "Italiano", region: "IT" },
  { code: "fr", nativeName: "Français", region: "FR" },
  { code: "de", nativeName: "Deutsch", region: "DE" },
];

export function SetupWizard() {
  const { t } = useTranslation();
  const { config, vaultInfo, setSecurity, refreshVaultData, updateConfig, applyVaultSwitch } =
    useAppStore(
      useShallow((s) => ({
        config: s.config,
        vaultInfo: s.vaultInfo,
        setSecurity: s.setSecurity,
        refreshVaultData: s.refreshVaultData,
        updateConfig: s.updateConfig,
        applyVaultSwitch: s.applyVaultSwitch,
      }))
    );

  // Step state
  const [stepId, setStepId] = useState<WizardStepId>("language");

  // Step 1: Language
  const [language, setLanguage] = useState<AppConfig["language"]>(config.language || "en");

  // Step 2: Vault source, location & security mode
  const [tab, setTab] = useState<"new" | "from_json">("new");
  const [mode, setMode] = useState<SecurityMode>("master_password");
  const [rawJson, setRawJson] = useState("");
  const [fileName, setFileName] = useState("");
  const [summary, setSummary] = useState<ExportSummary | null>(null);
  const [importPassword, setImportPassword] = useState("");

  // Step 3: Master password (only when mode === "master_password")
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [reusePassword, setReusePassword] = useState(false);

  // Step 4: Appearance & Terminal
  const [theme, setTheme] = useState<AppConfig["theme"]>(config.theme || "dark");
  const [copyOnSelect, setCopyOnSelect] = useState<boolean>(config.terminal_copy_on_select);
  const [terminalTheme, setTerminalTheme] = useState<TerminalThemeId>(
    config.terminal_theme || "dark"
  );
  const [terminalFontFamily, setTerminalFontFamily] = useState(
    config.terminal_font_family || "Cascadia Code, Consolas, ui-monospace, monospace"
  );
  const [terminalFontSize, setTerminalFontSize] = useState(config.terminal_font_size || 13);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState<{
    status: SecurityStatus;
    recoveryKey: string;
  } | null>(null);

  const steps: WizardStepId[] = useMemo(
    () =>
      mode === "master_password"
        ? ["language", "vault", "password", "appearance"]
        : ["language", "vault", "appearance"],
    [mode]
  );

  const currentStepIndex = Math.max(0, steps.indexOf(stepId));

  const previewTerminalTheme = useMemo(
    () =>
      resolveTerminalTheme({
        terminal_theme: terminalTheme,
        terminal_bg_color: config.terminal_bg_color,
        terminal_fg_color: config.terminal_fg_color,
        terminal_cursor_color: config.terminal_cursor_color,
      }),
    [
      terminalTheme,
      config.terminal_bg_color,
      config.terminal_fg_color,
      config.terminal_cursor_color,
    ]
  );

  const handleLanguageSelect = (lang: AppConfig["language"]) => {
    setLanguage(lang);
    i18n.changeLanguage(lang);
    updateConfig({ language: lang }).catch(() => {});
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSummary(null);
    setFileName(file.name);
    setImportPassword("");
    setReusePassword(false);

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== "string") return;
      const text = reader.result;
      setRawJson(text);
      try {
        const info = await api.inspectExportBundle(text);
        setSummary(info);
      } catch (err) {
        setError(extractErrorMessage(err));
      }
    };
    reader.readAsText(file);
  };

  const handleChangeVaultLocation = async () => {
    setError(null);
    const selected = await saveDialog({
      title: t("vault.create_dialog_title"),
      defaultPath: "cd-remote.cdrv",
      filters: [{ name: "CD Remote Vault", extensions: ["cdrv", "db"] }],
    });
    if (!selected) return;
    setSubmitting(true);
    try {
      const status = await api.createVault(selected);
      await applyVaultSwitch(status);
      // Preserve chosen language in the freshly created vault
      await updateConfig({ language });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenExistingVault = async () => {
    setError(null);
    const selected = await openDialog({
      multiple: false,
      title: t("vault.open_dialog_title"),
      filters: [{ name: "CD Remote Vault", extensions: ["cdrv", "db"] }],
    });
    if (!selected || Array.isArray(selected)) return;
    setSubmitting(true);
    try {
      const status = await api.openVault(selected);
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const validateAndNext = () => {
    setError(null);
    if (stepId === "vault") {
      if (tab === "from_json") {
        if (!summary || !rawJson) {
          setError(t("setup.select_json"));
          return;
        }
        if (summary.encrypted && !importPassword) {
          setError(t("setup.import_password_required"));
          return;
        }
      }
    }

    if (stepId === "password" && mode === "master_password") {
      const reusing = tab === "from_json" && Boolean(summary?.encrypted) && reusePassword;
      if (!reusing) {
        if (password.length < 4) {
          setError(t("setup.password_short"));
          return;
        }
        if (password !== confirm) {
          setError(t("setup.password_mismatch"));
          return;
        }
      }
    }

    const nextStep = steps[currentStepIndex + 1];
    if (nextStep) {
      setStepId(nextStep);
    }
  };

  const handleBack = () => {
    setError(null);
    const prevStep = steps[currentStepIndex - 1];
    if (prevStep) {
      setStepId(prevStep);
    }
  };

  const handleFinish = async () => {
    setError(null);
    const clampedFontSize = Math.min(28, Math.max(10, Number(terminalFontSize) || 13));

    const configPatch: Partial<AppConfig> = {
      language,
      theme,
      terminal_copy_on_select: copyOnSelect,
      terminal_theme: terminalTheme,
      terminal_font_family:
        terminalFontFamily.trim() || "Cascadia Code, Consolas, ui-monospace, monospace",
      terminal_font_size: clampedFontSize,
    };

    if (tab === "new") {
      setSubmitting(true);
      try {
        await updateConfig(configPatch);
        const status = await api.setupSecurityMode(
          mode,
          mode === "master_password" ? password : undefined
        );
        if (status.generated_recovery_key) {
          setPendingRecovery({ status, recoveryKey: status.generated_recovery_key });
        } else {
          setSecurity(status);
          await refreshVaultData();
        }
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // tab === "from_json"
    if (!summary || !rawJson) return;

    let finalMasterPassword: string | undefined;
    if (mode === "master_password") {
      finalMasterPassword =
        summary.encrypted && reusePassword ? importPassword : password;
    }

    setSubmitting(true);
    try {
      await updateConfig(configPatch);
      const status = await api.setupFromJson(
        rawJson,
        mode,
        summary.encrypted ? importPassword : undefined,
        finalMasterPassword
      );
      if (status.generated_recovery_key) {
        setPendingRecovery({ status, recoveryKey: status.generated_recovery_key });
      } else {
        setSecurity(status);
        await refreshVaultData();
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const showNewMasterPasswordFields =
    mode === "master_password" &&
    (tab === "new" || !summary?.encrypted || !reusePassword);

  const stepLabel = (id: WizardStepId) => {
    switch (id) {
      case "language":
        return t("setup.step_language");
      case "vault":
        return t("setup.step_vault");
      case "password":
        return t("setup.step_password");
      case "appearance":
        return t("setup.step_appearance");
    }
  };

  return (
    <div className="h-full w-full flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-6 overflow-y-auto">
      <div className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl p-7">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <AppLogo className="w-10 h-10 rounded-full shadow shrink-0" />
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {t("setup.title")}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              formatocd • CD Remote
            </p>
          </div>
        </div>

        {/* Stepper Indicator */}
        <div className="flex items-center gap-2 mb-6">
          {steps.map((id, idx) => {
            const done = idx < currentStepIndex;
            const active = idx === currentStepIndex;
            return (
              <div key={id} className="flex items-center gap-2 flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? "bg-emerald-600 text-white"
                        : active
                          ? "bg-indigo-600 text-white"
                          : "bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                  </div>
                  <span
                    className={`text-xs truncate ${
                      active
                        ? "font-semibold text-zinc-900 dark:text-zinc-100"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {stepLabel(id)}
                  </span>
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`h-px flex-1 ${
                      done ? "bg-emerald-500" : "bg-zinc-200 dark:bg-zinc-800"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (stepId === "appearance") {
              handleFinish();
            } else {
              validateAndNext();
            }
          }}
          className="space-y-5"
        >
          {/* STEP 1: LANGUAGE */}
          {stepId === "language" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                <Globe className="w-4 h-4 text-indigo-500" />
                {t("setup.step_language_title")}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("setup.step_language_desc")}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleLanguageSelect(lang.code)}
                    className={`px-4 py-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                      language === lang.code
                        ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500 text-zinc-900 dark:text-zinc-100"
                        : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <span className="text-sm font-medium">{lang.nativeName}</span>
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {lang.region}
                    </span>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {t("setup.already_have_vault")}
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleOpenExistingVault}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer shrink-0"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  {t("vault.open_existing")}
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: VAULT LOCATION, SOURCE & SECURITY MODE */}
          {stepId === "vault" && (
            <div className="space-y-4">
              {/* Vault location block — full readable path */}
              {vaultInfo && (
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-indigo-500" />
                      {t("vault.location_label")}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${
                        vaultInfo.is_default
                          ? "bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                          : "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                      }`}
                    >
                      {vaultInfo.is_default ? t("vault.badge_default") : t("vault.badge_custom")}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-zinc-800 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 break-all select-all">
                    {vaultInfo.active_path}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleChangeVaultLocation}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                      {t("vault.change_location")}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleOpenExistingVault}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      {t("vault.open_existing")}
                    </button>
                  </div>
                </div>
              )}

              {/* Source Selector Tabs */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setTab("new");
                    setError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    tab === "new"
                      ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  {t("setup.tab_new")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("from_json");
                    setError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    tab === "from_json"
                      ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  <FileJson className="w-3.5 h-3.5" />
                  {t("setup.tab_from_json")}
                </button>
              </div>

              {tab === "from_json" && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {t("setup.select_json")}
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                    {fileName && (
                      <span className="text-xs font-mono text-zinc-500 truncate">
                        {fileName}
                      </span>
                    )}
                  </div>

                  {summary && (
                    <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          {t("setup.json_summary", {
                            folders: summary.folders_count,
                            credentials: summary.credentials_count,
                            sessions: summary.sessions_count,
                          })}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            summary.encrypted
                              ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                              : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {summary.encrypted
                            ? t("setup.json_encrypted_badge")
                            : t("setup.json_plain_badge")}
                        </span>
                      </div>

                      {summary.encrypted && (
                        <div className="pt-1">
                          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                            {t("setup.import_password_label")}
                          </label>
                          <input
                            type="password"
                            value={importPassword}
                            onChange={(e) => setImportPassword(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Mode A / Mode B */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setMode("master_password")}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    mode === "master_password"
                      ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500"
                      : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                        {t("setup.modeA_title")}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                        {t("setup.modeA_desc")}
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode("transparent")}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    mode === "transparent"
                      ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500"
                      : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                        {t("setup.modeB_title")}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                        {t("setup.modeB_desc")}
                      </p>
                    </div>
                  </div>
                </button>

                {vaultInfo?.is_external && mode === "transparent" && (
                  <div className="flex items-start gap-2 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 rounded-lg px-3 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{t("vault.external_transparent_warning")}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: MASTER PASSWORD (Mode A only) */}
          {stepId === "password" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                <Lock className="w-4 h-4 text-indigo-500" />
                {t("setup.step_password_title")}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("setup.step_password_desc")}
              </p>

              {tab === "from_json" && summary?.encrypted && (
                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reusePassword}
                    onChange={(e) => setReusePassword(e.target.checked)}
                    className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  {t("setup.reuse_password")}
                </label>
              )}

              {showNewMasterPasswordFields && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t("setup.password_label")}
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("setup.password_placeholder")}
                      autoFocus
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <PasswordStrengthMeter password={password} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t("setup.password_confirm")}
                    </label>
                    <input
                      type="password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder={t("setup.password_placeholder")}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: APPEARANCE & TERMINAL */}
          {stepId === "appearance" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                <Palette className="w-4 h-4 text-indigo-500" />
                {t("setup.step_appearance_title")}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t("settings.theme")}
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                    {(["light", "dark", "system"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setTheme(opt);
                          updateConfig({ theme: opt }).catch(() => {});
                        }}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          theme === opt
                            ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                            : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                        }`}
                      >
                        {t(`settings.theme_${opt}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t("settings.terminal_copy_on_select")}
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setCopyOnSelect(true)}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        copyOnSelect
                          ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                          : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                      }`}
                    >
                      {t("setup.yes")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCopyOnSelect(false)}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        !copyOnSelect
                          ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                          : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                      }`}
                    >
                      {t("setup.no")}
                    </button>
                  </div>
                </div>
              </div>

              {/* Terminal color scheme */}
              <div>
                <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {t("settings.terminal_theme")}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {TERMINAL_THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setTerminalTheme(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                        terminalTheme === preset.id
                          ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500"
                          : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-sm border border-zinc-400/40 shrink-0 flex items-center justify-center text-[9px] font-mono font-bold"
                        style={{
                          backgroundColor: preset.theme.background,
                          color: preset.theme.foreground,
                        }}
                      >
                        &gt;
                      </span>
                      <span className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {preset.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Terminal font family & size */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {t("settings.terminal_font_family")}
                  </label>
                  <input
                    type="text"
                    value={terminalFontFamily}
                    onChange={(e) => setTerminalFontFamily(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {t("settings.terminal_font_size")}
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={28}
                    value={terminalFontSize}
                    onChange={(e) => setTerminalFontSize(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Live Terminal Preview */}
              <div
                style={{
                  fontFamily: terminalFontFamily,
                  fontSize: `${Math.min(28, Math.max(10, Number(terminalFontSize) || 13))}px`,
                  backgroundColor: previewTerminalTheme.background,
                  color: previewTerminalTheme.foreground,
                }}
                className="px-3 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 truncate flex items-center gap-1"
              >
                <span style={{ color: previewTerminalTheme.green }}>user@cd-remote</span>
                <span>:</span>
                <span style={{ color: previewTerminalTheme.blue }}>~</span>
                <span>$ ls -la /var/www/html</span>
                <span
                  style={{ backgroundColor: previewTerminalTheme.cursor }}
                  className="inline-block w-2 h-4 align-middle shrink-0"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            {currentStepIndex > 0 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                {t("setup.back_button")}
              </button>
            ) : (
              <span />
            )}

            {stepId !== "appearance" ? (
              <button
                key="wizard-next"
                type="button"
                disabled={submitting || (stepId === "vault" && tab === "from_json" && !summary)}
                onClick={validateAndNext}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
              >
                {t("setup.next_button")}
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                key="wizard-finish"
                type="button"
                disabled={submitting}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {tab === "from_json"
                  ? t("setup.restore_button")
                  : t("setup.start_button")}
              </button>
            )}
          </div>
        </form>
      </div>

      {pendingRecovery && (
        <RecoveryKeyModal
          recoveryKey={pendingRecovery.recoveryKey}
          vaultName={vaultInfo?.name}
          onConfirm={async () => {
            const { status } = pendingRecovery;
            setPendingRecovery(null);
            setSecurity(status);
            await refreshVaultData();
          }}
        />
      )}
    </div>
  );
}
