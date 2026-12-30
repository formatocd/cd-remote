import { useState } from "react";
import { useTranslation } from "react-i18next";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  ArrowLeftRight,
  Download,
  Upload,
  X,
  AlertTriangle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { ExternalImportPreviewView } from "./ExternalImportPreview";
import { PasswordStrengthMeter } from "./PasswordStrengthMeter";
import { CustomSelect } from "./CustomSelect";
import {
  extractErrorMessage,
  type BackendError,
  type ExternalImportCommitRequest,
  type ExternalImportPreview,
  type ImportAction,
  type ImportMode,
  type ImportPreview,
  type ImportResult,
} from "../types";

interface ImportExportModalProps {
  onClose: () => void;
}

export function ImportExportModal({ onClose }: ImportExportModalProps) {
  const { t } = useTranslation();
  const refreshVaultData = useAppStore((s) => s.refreshVaultData);

  const [tab, setTab] = useState<"export" | "import">("export");
  const [includeUsernames, setIncludeUsernames] = useState(true);
  const [includeSecrets, setIncludeSecrets] = useState(false);
  const [exportPassword, setExportPassword] = useState("");
  const [exportPasswordConfirm, setExportPasswordConfirm] = useState("");
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  // Import state
  const [rawJson, setRawJson] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [importPassword, setImportPassword] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [restoreMode, setRestoreMode] = useState<ImportMode>("merge");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [externalPreview, setExternalPreview] =
    useState<ExternalImportPreview | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setExportMessage(null);

    if (includeSecrets) {
      if (exportPassword.length < 4) {
        setError(t("setup.password_short"));
        return;
      }
      if (exportPassword !== exportPasswordConfirm) {
        setError(t("setup.password_mismatch"));
        return;
      }
    }

    setBusy(true);
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      const selectedPath = await save({
        defaultPath: `cd-remote-backup-${dateStr}.json`,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!selectedPath) {
        return;
      }

      const json = await api.exportData({
        include_usernames: includeUsernames,
        include_secrets: includeSecrets,
        export_password: includeSecrets ? exportPassword : undefined,
      });
      await api.writeBackupFile(selectedPath, json);
      setExportMessage(`${t("portability.export_success")} (${selectedPath})`);
      setExportPassword("");
      setExportPasswordConfirm("");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const analyzeImport = async (jsonText: string, pwd?: string) => {
    setError(null);
    setImportResult(null);
    setBusy(true);
    try {
      const result = await api.previewImport(jsonText, pwd);
      setPreview(result);
      setRestoreMode("merge");
      setConfirmReplace(false);
      setNeedsPassword(false);
    } catch (err) {
      const be = err as BackendError;
      if (be?.message?.includes("IMPORT_PASSWORD_REQUIRED")) {
        setNeedsPassword(true);
        setPreview(null);
      } else {
        setError(extractErrorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const isNativeCdRemoteJson = (content: string): boolean => {
    try {
      const parsed = JSON.parse(content.replace(/^\uFEFF/, ""));
      return (
        parsed &&
        typeof parsed === "object" &&
        (parsed.app === "cd-remote" || parsed.app === "cd-connector")
      );
    } catch {
      return false;
    }
  };

  const handleSelectImportFile = async () => {
    setError(null);
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [
          {
            name: "Supported Imports",
            extensions: ["json", "xml", "ini", "reg", "mxtsessions", "rdm"],
          },
          { name: "All Files (OpenSSH config, etc.)", extensions: ["*"] },
          { name: "FileZilla (sitemanager.xml)", extensions: ["xml"] },
          { name: "WinSCP (.ini)", extensions: ["ini"] },
          { name: "PuTTY (.reg)", extensions: ["reg"] },
          { name: "JSON (CD Remote / RDM)", extensions: ["json"] },
          { name: "MobaXterm", extensions: ["mxtsessions"] },
          { name: "Devolutions RDM", extensions: ["rdm"] },
        ],
      });
      if (!selected || typeof selected !== "string") return;

      setFileName(selected);
      setPreview(null);
      setExternalPreview(null);
      setNeedsPassword(false);
      setImportPassword("");
      setImportResult(null);

      const content = await api.readBackupFile(selected);
      const lower = selected.toLowerCase();

      if (lower.endsWith(".json") && isNativeCdRemoteJson(content)) {
        setRawJson(content);
        await analyzeImport(content);
      } else {
        setRawJson("");
        setBusy(true);
        try {
          const extResult = await api.previewExternalImport(selected, content);
          setExternalPreview(extResult);
        } finally {
          setBusy(false);
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleCommitExternalImport = async (
    request: ExternalImportCommitRequest
  ) => {
    setError(null);
    setBusy(true);
    try {
      const res = await api.commitExternalImport(request);
      setImportResult(res);
      setExternalPreview(null);
      await refreshVaultData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCommitImport = async () => {
    if (!preview) return;
    if (restoreMode === "replace" && !confirmReplace) return;
    setError(null);
    setBusy(true);
    try {
      const res = await api.commitImport({
        raw_json: rawJson,
        import_password: importPassword || null,
        mode: restoreMode,
        folders: preview.folders,
        credentials: preview.credentials,
        sessions: preview.sessions,
      });
      setImportResult(res);
      setPreview(null);
      setRestoreMode("merge");
      setConfirmReplace(false);
      await refreshVaultData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const applyAllConflictsAction = (action: ImportAction) => {
    if (!preview) return;
    setPreview({
      ...preview,
      folders: preview.folders.map((f) =>
        f.conflict_id ? { ...f, action } : f
      ),
      credentials: preview.credentials.map((c) =>
        c.conflict_id ? { ...c, action } : c
      ),
      sessions: preview.sessions.map((s) =>
        s.conflict_id ? { ...s, action } : s
      ),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t("portability.title")}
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

        <div className="px-6 pt-3 border-b border-zinc-200 dark:border-zinc-800 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("export");
              setError(null);
            }}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === "export"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            {t("portability.export_tab")}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("import");
              setError(null);
            }}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === "import"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            {t("portability.import_tab")}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {tab === "export" ? (
            <form onSubmit={handleExport} className="space-y-4">
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {t("portability.export_desc")}
              </div>

              <div className="space-y-2.5 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <label className="flex items-center gap-2.5 text-xs text-zinc-800 dark:text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeUsernames}
                    onChange={(e) => setIncludeUsernames(e.target.checked)}
                    className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  {t("portability.export_include_usernames")}
                </label>

                <label className="flex items-center gap-2.5 text-xs text-zinc-800 dark:text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSecrets}
                    onChange={(e) => {
                      setIncludeSecrets(e.target.checked);
                      setError(null);
                    }}
                    className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  {t("portability.export_include_secrets")}
                </label>

                {includeSecrets && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("portability.export_password_label")} *
                      </label>
                      <input
                        type="password"
                        required
                        value={exportPassword}
                        onChange={(e) => setExportPassword(e.target.value)}
                        placeholder={t("portability.export_password_placeholder")}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <PasswordStrengthMeter password={exportPassword} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("portability.export_password_confirm")} *
                      </label>
                      <input
                        type="password"
                        required
                        value={exportPasswordConfirm}
                        onChange={(e) => setExportPasswordConfirm(e.target.value)}
                        placeholder={t("portability.export_password_placeholder")}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              {exportMessage && (
                <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {exportMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {t("portability.export_button")}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSelectImportFile}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    {t("portability.import_select_file")}
                  </button>
                  {fileName && (
                    <span
                      title={fileName}
                      className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate"
                    >
                      {fileName}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {t("portability.import_supported_hint")}
                </p>
              </div>

              {needsPassword && (
                <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                    <Lock className="w-4 h-4" />
                    {t("portability.import_password_needed")}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={importPassword}
                      onChange={(e) => setImportPassword(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      disabled={busy || !importPassword}
                      onClick={() => analyzeImport(rawJson, importPassword)}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
                    >
                      {t("portability.import_analyze")}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              {importResult && (
                <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {t("portability.import_done", {
                    folders: importResult.folders_imported,
                    credentials: importResult.credentials_imported,
                    sessions: importResult.sessions_imported,
                  })}
                </div>
              )}

              {externalPreview && (
                <ExternalImportPreviewView
                  key={fileName}
                  preview={externalPreview}
                  busy={busy}
                  onCommit={handleCommitExternalImport}
                />
              )}

              {preview && (() => {
                const totalConflicts =
                  preview.folders.filter((f) => f.conflict_id).length +
                  preview.credentials.filter((c) => c.conflict_id).length +
                  preview.sessions.filter((s) => s.conflict_id).length;

                return (
                <div className="space-y-5">
                  {/* Guided Backup Summary */}
                  <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        {t("portability.restore_summary_title")}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full ${
                          preview.encrypted
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {preview.encrypted && <Lock className="w-3 h-3" />}
                        {preview.encrypted
                          ? t("setup.json_encrypted_badge")
                          : t("setup.json_plain_badge")}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                        <div className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                          {preview.folders.length}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {t("portability.folders_section")}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                        <div className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                          {preview.sessions.length}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {t("portability.sessions_section")}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                        <div className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                          {preview.credentials.length}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {t("portability.credentials_section")}
                        </div>
                      </div>
                    </div>

                    {/* Restore Mode Selector: Merge vs Replace */}
                    <div className="space-y-2 pt-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        {t("portability.restore_mode_label")}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRestoreMode("merge");
                            setConfirmReplace(false);
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            restoreMode === "merge"
                              ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                              : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700"
                          }`}
                        >
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {t("portability.restore_mode_merge")}
                          </div>
                          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                            {t("portability.restore_mode_merge_desc")}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setRestoreMode("replace");
                            setConfirmReplace(false);
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            restoreMode === "replace"
                              ? "border-red-500 bg-red-50/70 dark:bg-red-950/35"
                              : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700"
                          }`}
                        >
                          <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                            {t("portability.restore_mode_replace")}
                          </div>
                          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                            {t("portability.restore_mode_replace_desc")}
                          </p>
                        </button>
                      </div>
                    </div>

                    {restoreMode === "merge" && totalConflicts > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {t("portability.restore_conflicts_count", {
                            count: totalConflicts,
                          })}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => applyAllConflictsAction("skip")}
                            className="px-2 py-1 text-[11px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            {t("portability.action_skip")}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyAllConflictsAction("overwrite")}
                            className="px-2 py-1 text-[11px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            {t("portability.action_overwrite")}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyAllConflictsAction("import")}
                            className="px-2 py-1 text-[11px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            {t("portability.action_import")}
                          </button>
                        </div>
                      </div>
                    )}

                    {restoreMode === "replace" && (
                      <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-2">
                        <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{t("portability.restore_replace_warning")}</span>
                        </div>
                        <label className="flex items-center gap-2 text-xs font-medium text-red-800 dark:text-red-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={confirmReplace}
                            onChange={(e) => setConfirmReplace(e.target.checked)}
                            className="rounded border-red-400 text-red-600 focus:ring-red-500"
                          />
                          {t("portability.restore_replace_confirm_checkbox")}
                        </label>
                      </div>
                    )}
                  </div>

                  <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {t("portability.import_preview_title")}
                  </p>

                  {preview.folders.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        {t("portability.folders_section")} ({preview.folders.length})
                      </h4>
                      <div className="space-y-1.5">
                        {preview.folders.map((f, idx) => (
                          <div
                            key={f.id}
                            className="flex items-center gap-2 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50"
                          >
                            <input
                              type="text"
                              value={f.name}
                              onChange={(e) => {
                                const next = [...preview.folders];
                                next[idx] = { ...f, name: e.target.value };
                                setPreview({ ...preview, folders: next });
                              }}
                              className="flex-1 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            {f.conflict_id && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 shrink-0">
                                <AlertTriangle className="w-3 h-3" />
                                {t("portability.import_conflicts_badge")}
                              </span>
                            )}
                            <CustomSelect
                              value={f.action}
                              onChange={(v) => {
                                const next = [...preview.folders];
                                next[idx] = {
                                  ...f,
                                  action: v as ImportAction,
                                };
                                setPreview({ ...preview, folders: next });
                              }}
                              options={[
                                { value: "import", label: t("portability.action_import") },
                                ...(f.conflict_id
                                  ? [
                                      {
                                        value: "overwrite",
                                        label: t("portability.action_overwrite"),
                                      },
                                    ]
                                  : []),
                                { value: "skip", label: t("portability.action_skip") },
                              ]}
                              className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:ring-1"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {preview.credentials.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        {t("portability.credentials_section")} ({preview.credentials.length})
                      </h4>
                      <div className="space-y-1.5">
                        {preview.credentials.map((c, idx) => (
                          <div
                            key={c.id}
                            className="flex flex-wrap items-center gap-2 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50"
                          >
                            <input
                              type="text"
                              value={c.name}
                              onChange={(e) => {
                                const next = [...preview.credentials];
                                next[idx] = { ...c, name: e.target.value };
                                setPreview({ ...preview, credentials: next });
                              }}
                              className="flex-1 min-w-36 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            <input
                              type="text"
                              value={c.username}
                              onChange={(e) => {
                                const next = [...preview.credentials];
                                next[idx] = { ...c, username: e.target.value };
                                setPreview({ ...preview, credentials: next });
                              }}
                              className="w-32 px-2 py-1 text-xs font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            {c.conflict_id && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="w-3 h-3" />
                                {t("portability.import_conflicts_badge")}
                              </span>
                            )}
                            <CustomSelect
                              value={c.action}
                              onChange={(v) => {
                                const next = [...preview.credentials];
                                next[idx] = {
                                  ...c,
                                  action: v as ImportAction,
                                };
                                setPreview({ ...preview, credentials: next });
                              }}
                              options={[
                                { value: "import", label: t("portability.action_import") },
                                ...(c.conflict_id
                                  ? [
                                      {
                                        value: "overwrite",
                                        label: t("portability.action_overwrite"),
                                      },
                                    ]
                                  : []),
                                { value: "skip", label: t("portability.action_skip") },
                              ]}
                              className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:ring-1"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {preview.sessions.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        {t("portability.sessions_section")} ({preview.sessions.length})
                      </h4>
                      <div className="space-y-1.5">
                        {preview.sessions.map((s, idx) => (
                          <div
                            key={s.id}
                            className="flex flex-wrap items-center gap-2 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50"
                          >
                            <input
                              type="text"
                              value={s.name}
                              onChange={(e) => {
                                const next = [...preview.sessions];
                                next[idx] = { ...s, name: e.target.value };
                                setPreview({ ...preview, sessions: next });
                              }}
                              className="flex-1 min-w-36 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            <input
                              type="text"
                              value={s.host}
                              onChange={(e) => {
                                const next = [...preview.sessions];
                                next[idx] = { ...s, host: e.target.value };
                                setPreview({ ...preview, sessions: next });
                              }}
                              className="w-40 px-2 py-1 text-xs font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            <input
                              type="number"
                              value={s.port}
                              onChange={(e) => {
                                const next = [...preview.sessions];
                                next[idx] = {
                                  ...s,
                                  port: Number(e.target.value) || s.port,
                                };
                                setPreview({ ...preview, sessions: next });
                              }}
                              className="w-18 px-2 py-1 text-xs font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            {s.conflict_id && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="w-3 h-3" />
                                {t("portability.import_conflicts_badge")}
                              </span>
                            )}
                            <CustomSelect
                              value={s.action}
                              onChange={(v) => {
                                const next = [...preview.sessions];
                                next[idx] = {
                                  ...s,
                                  action: v as ImportAction,
                                };
                                setPreview({ ...preview, sessions: next });
                              }}
                              options={[
                                { value: "import", label: t("portability.action_import") },
                                ...(s.conflict_id
                                  ? [
                                      {
                                        value: "overwrite",
                                        label: t("portability.action_overwrite"),
                                      },
                                    ]
                                  : []),
                                { value: "skip", label: t("portability.action_skip") },
                              ]}
                              className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:ring-1"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={busy || (restoreMode === "replace" && !confirmReplace)}
                      onClick={handleCommitImport}
                      className={`px-4 py-2 text-xs font-medium rounded-lg disabled:opacity-50 text-white cursor-pointer ${
                        restoreMode === "replace"
                          ? "bg-red-600 hover:bg-red-700"
                          : "bg-indigo-600 hover:bg-indigo-700"
                      }`}
                    >
                      {restoreMode === "replace"
                        ? t("portability.restore_replace_button")
                        : t("portability.import_commit")}
                    </button>
                  </div>
                </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
