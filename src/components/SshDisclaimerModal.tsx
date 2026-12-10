import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { listen } from "@tauri-apps/api/event";
import { api } from "../services/tauri";

interface DisclaimerEvent {
  request_id: string;
  host: string;
  port: number;
  text: string;
  changed: boolean;
}

/** Shows the login notice that some SSH servers require the user to accept. */
export function SshDisclaimerModal() {
  const { t } = useTranslation();
  const [queue, setQueue] = useState<DisclaimerEvent[]>([]);

  useEffect(() => {
    const unlisten = listen<DisclaimerEvent>("ssh-disclaimer", (event) => {
      setQueue((q) => [...q, event.payload]);
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);

  const current = queue[0];
  if (!current) return null;

  const answer = (accept: boolean) => {
    setQueue((q) => q.slice(1));
    void api.sshDisclaimerRespond(current.request_id, accept);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          {t("ssh_disclaimer.title")}
        </h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          {t(current.changed ? "ssh_disclaimer.desc_changed" : "ssh_disclaimer.desc", {
            host: current.host,
            port: current.port,
          })}
        </p>
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap font-mono text-[11px] p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100">
          {current.text}
        </pre>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => answer(false)}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {t("app.cancel")}
          </button>
          <button
            type="button"
            onClick={() => answer(true)}
            className="px-4 py-2 text-xs font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
          >
            {t("ssh_disclaimer.accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
