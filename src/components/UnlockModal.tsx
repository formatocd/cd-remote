import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { Database, FolderOpen, Lock, PlusCircle, Unlock } from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { extractErrorMessage } from "../types";

export function UnlockModal() {
  const { t } = useTranslation();
  const { vaultInfo, setSecurity, refreshVaultData, applyVaultSwitch } = useAppStore(
    useShallow((s) => ({
      vaultInfo: s.vaultInfo,
      setSecurity: s.setSecurity,
      refreshVaultData: s.refreshVaultData,
      applyVaultSwitch: s.applyVaultSwitch,
    }))
  );
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showVaultSwitcher, setShowVaultSwitcher] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      let status;
      try {
        status = await api.unlockVault(password);
      } catch {
        setError(t("unlock.invalid_password"));
        return;
      }
      setSecurity(status);
      await refreshVaultData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenOtherVault = async () => {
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
      setPassword("");
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateNewVault = async () => {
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
      setPassword("");
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenRecent = async (path: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const status = await api.openVault(path);
      setPassword("");
      await applyVaultSwitch(status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const otherRecents = (vaultInfo?.recent_vaults ?? []).filter(
    (r) => r.exists && r.path !== vaultInfo?.active_path
  );

  return (
    <div className="h-full w-full flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-6 overflow-y-auto">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {t("unlock.title")}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            {t("unlock.subtitle")}
          </p>
          {vaultInfo && (
            <div
              title={vaultInfo.active_path}
              className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800/80 text-[11px] font-mono text-zinc-600 dark:text-zinc-300 max-w-full"
            >
              <Database className="w-3 h-3 text-indigo-500 shrink-0" />
              <span className="truncate">{vaultInfo.name}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {t("unlock.password_label")}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {error && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !password}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            {t("unlock.unlock_button")}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setShowVaultSwitcher((v) => !v)}
            className="w-full text-center text-xs text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 cursor-pointer"
          >
            {t("vault.switch_vault")}
          </button>

          {showVaultSwitcher && (
            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleOpenOtherVault}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  {t("vault.open_existing")}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCreateNewVault}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  {t("vault.create_new")}
                </button>
              </div>
              {otherRecents.length > 0 && (
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {otherRecents.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleOpenRecent(item.path)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 flex items-center gap-2 cursor-pointer"
                    >
                      <Database className="w-3 h-3 text-indigo-500 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200 truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500 truncate">
                          {item.path}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
