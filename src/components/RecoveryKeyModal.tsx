import { useState } from "react";
import { useTranslation } from "react-i18next";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import {
  ShieldAlert,
  Copy,
  Check,
  Download,
  CheckCircle2,
} from "lucide-react";
import { api } from "../services/tauri";
import { extractErrorMessage } from "../types";

interface RecoveryKeyModalProps {
  recoveryKey: string;
  vaultName?: string;
  onConfirm: () => void;
}

export function RecoveryKeyModal({
  recoveryKey,
  vaultName,
  onConfirm,
}: RecoveryKeyModalProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [savedFile, setSavedFile] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadKit = async () => {
    setSaveError(null);
    const safeVault = (vaultName || "cd-remote").replace(/[^a-zA-Z0-9._-]/g, "_");
    const selected = await saveDialog({
      title: t("recovery.download_dialog_title"),
      defaultPath: `${safeVault}-recovery-key.txt`,
      filters: [{ name: "Text File", extensions: ["txt"] }],
    });
    if (!selected) return;

    const timestamp = new Date().toISOString();
    const lines = [
      "============================================================",
      "CD Remote — Vault Emergency Recovery Kit",
      "============================================================",
      "",
      `Vault:      ${vaultName || "Default"}`,
      `Generated:  ${timestamp}`,
      "",
      "Recovery Key:",
      `  ${recoveryKey}`,
      "",
      "Keep this file in a secure offline location (e.g. printed,",
      "encrypted USB drive, or an external password manager).",
      "Anyone with this key and your vault file can reset your",
      "master password and access stored credentials.",
      "============================================================",
      "",
    ];

    try {
      await api.writeBackupFile(selected, lines.join("\n"));
      setSavedFile(true);
    } catch (err) {
      setSaveError(extractErrorMessage(err));
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t("recovery.modal_title")}
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {t("recovery.modal_subtitle")}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 text-amber-800 dark:text-amber-200 leading-relaxed">
            {t("recovery.modal_warning")}
          </div>

          <div className="p-4 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-center">
            <code className="block font-mono text-sm sm:text-[15px] font-semibold tracking-wider text-zinc-900 dark:text-zinc-100 break-all select-all">
              {recoveryKey}
            </code>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  {t("recovery.copied")}
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  {t("recovery.copy_button")}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadKit}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 cursor-pointer"
            >
              {savedFile ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  {t("recovery.saved_file")}
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  {t("recovery.download_button")}
                </>
              )}
            </button>
          </div>

          {saveError && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {saveError}
            </div>
          )}

          <label className="flex items-start gap-2.5 pt-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>{t("recovery.confirm_saved_checkbox")}</span>
          </label>

          <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              disabled={!acknowledged}
              onClick={onConfirm}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
            >
              {t("recovery.continue_button")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
