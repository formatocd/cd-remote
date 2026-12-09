import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import {
  AlertTriangle,
  Database,
  FolderOpen,
  PlusCircle,
  RotateCcw,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { extractErrorMessage } from "../types";

export function VaultMissingModal() {
  const { t } = useTranslation();
  const { vaultInfo, applyVaultSwitch } = useAppStore(
    useShallow((s) => ({
      vaultInfo: s.vaultInfo,
      applyVaultSwitch: s.applyVaultSwitch,
    }))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenExisting = async () => {
    setError(null);
    const selected = await openDialog({
      multiple: false,
      title: t("vault.open_dialog_title"),
      filters: [{ name: "CD Remote Vault", extensions: ["cdrv", "db"] }],
    });
    if (!selected || Array.isArray(selected)) return;
    setBusy(true);
    try {
      const status = await api.openVault(selected);
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNew = async () => {
    setError(null);
    const selected = await saveDialog({
      title: t("vault.create_dialog_title"),
      defaultPath: "cd-remote.cdrv",
      filters: [{ name: "CD Remote Vault", extensions: ["cdrv", "db"] }],
    });
    if (!selected) return;
    setBusy(true);
    try {
      const status = await api.createVault(selected);
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUseDefault = async () => {
    setError(null);
    setBusy(true);
    try {
      const status = await api.useDefaultVault();
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOpenRecent = async (path: string) => {
    setError(null);
    setBusy(true);
    try {
      const status = await api.openVault(path);
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const existingRecents = (vaultInfo?.recent_vaults ?? []).filter((r) => r.exists);

  return (
    <div className="h-full w-full flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-6 overflow-y-auto">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl p-8 space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {t("vault.missing_title")}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            {t("vault.missing_subtitle")}
          </p>
        </div>

        {vaultInfo?.active_path && (
          <div className="px-3 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-600 dark:text-zinc-400 break-all">
            {vaultInfo.active_path}
          </div>
        )}

        {error && (
          <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleOpenExisting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            {t("vault.open_existing")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleCreateNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {t("vault.create_new")}
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleUseDefault}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 text-zinc-700 dark:text-zinc-300 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t("vault.use_default")}
        </button>

        {existingRecents.length > 0 && (
          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {t("vault.recent_title")}
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {existingRecents.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  disabled={busy}
                  onClick={() => handleOpenRecent(item.path)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 flex items-center gap-2.5 cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                      {item.name}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">
                      {item.path}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
