import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Folder,
  KeyRound,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import {
  defaultPortForProtocol,
  type AuthType,
  type ExternalCommitSession,
  type ExternalImportCommitRequest,
  type ExternalImportPreview,
  type ExternalNewReusableCredential,
  type ExternalPreviewSession,
  type ExternalSessionCredentialChoice,
  type ImportAction,
  type Protocol,
} from "../types";

interface ExternalImportPreviewProps {
  preview: ExternalImportPreview;
  busy: boolean;
  onCommit: (request: ExternalImportCommitRequest) => Promise<void>;
}

interface EditableExternalSession extends ExternalPreviewSession {
  credMode: "exclusive" | "reusable" | "none";
  reusableTarget: string; // "existing:<id>" or "new:<temp_id>"
  exclusiveUsername: string;
  exclusiveAuthType: AuthType;
  exclusivePassword: string;
  exclusivePrivateKey: string;
  exclusivePassphrase: string;
}

const CREATE_NEW_SENTINEL = "__create_new__";

const SUPPORTED_PROTOCOLS: Protocol[] = [
  "ssh",
  "sftp",
  "ftp",
  "ftps_explicit",
  "ftps_implicit",
];

function buildInitialSessions(
  sessions: ExternalPreviewSession[]
): EditableExternalSession[] {
  return sessions.map((s) => {
    const hasDetectedCred =
      s.detected_username.trim().length > 0 ||
      Boolean(s.detected_password) ||
      Boolean(s.detected_key_path);
    return {
      ...s,
      credMode: hasDetectedCred ? "exclusive" : "none",
      reusableTarget: "",
      exclusiveUsername: s.detected_username,
      exclusiveAuthType: s.detected_auth_type,
      exclusivePassword: s.detected_password ?? "",
      exclusivePrivateKey: "",
      exclusivePassphrase: "",
    };
  });
}

export function ExternalImportPreviewView({
  preview,
  busy,
  onCommit,
}: ExternalImportPreviewProps) {
  const { t } = useTranslation();
  const credentials = useAppStore((s) => s.credentials);
  const existingReusable = useMemo(
    () => credentials.filter((c) => c.reusable),
    [credentials]
  );

  const [rootFolderName, setRootFolderName] = useState(
    preview.default_root_folder
  );
  const [sessions, setSessions] = useState<EditableExternalSession[]>(() =>
    buildInitialSessions(preview.sessions)
  );
  const [newReusables, setNewReusables] = useState<
    ExternalNewReusableCredential[]
  >([]);
  const [showSkipped, setShowSkipped] = useState(false);

  // Inline new reusable credential form state
  const [showNewCredForm, setShowNewCredForm] = useState(false);
  const [pendingAssignSessionIdx, setPendingAssignSessionIdx] = useState<
    number | null
  >(null);
  const [ncName, setNcName] = useState("");
  const [ncUsername, setNcUsername] = useState("");
  const [ncAuthType, setNcAuthType] = useState<AuthType>("password");
  const [ncPassword, setNcPassword] = useState("");
  const [ncPrivateKey, setNcPrivateKey] = useState("");
  const [ncPassphrase, setNcPassphrase] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Bulk apply reusable credential
  const [bulkTarget, setBulkTarget] = useState<string>("");

  const allReusableOptions = useMemo(() => {
    const existing = existingReusable.map((c) => ({
      value: `existing:${c.id}`,
      label: c.username ? `${c.name} (${c.username})` : c.name,
      isNew: false,
    }));
    const created = newReusables.map((c) => ({
      value: `new:${c.temp_id}`,
      label: `[${t("portability.ext_new_reusable_badge")}] ${
        c.username ? `${c.name} (${c.username})` : c.name
      }`,
      isNew: true,
    }));
    return [...created, ...existing];
  }, [existingReusable, newReusables, t]);

  const updateSession = (
    idx: number,
    patch: Partial<EditableExternalSession>
  ) => {
    setSessions((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleLoadKeyFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (content: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onLoaded(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const resetNewCredForm = () => {
    setNcName("");
    setNcUsername("");
    setNcAuthType("password");
    setNcPassword("");
    setNcPrivateKey("");
    setNcPassphrase("");
    setPendingAssignSessionIdx(null);
    setShowNewCredForm(false);
    setFormError(null);
  };

  const handleAddReusableCredential = () => {
    const cleanName = ncName.trim();
    if (!cleanName) {
      setFormError(t("credentials.name_placeholder"));
      return;
    }
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const created: ExternalNewReusableCredential = {
      temp_id: tempId,
      name: cleanName,
      username: ncUsername.trim(),
      auth_type: ncAuthType,
      password: ncAuthType === "password" && ncPassword ? ncPassword : undefined,
      private_key:
        ncAuthType === "ssh_key" && ncPrivateKey.trim()
          ? ncPrivateKey
          : undefined,
      passphrase:
        ncAuthType === "ssh_key" && ncPassphrase ? ncPassphrase : undefined,
    };

    setNewReusables((prev) => [...prev, created]);
    const targetVal = `new:${tempId}`;
    if (pendingAssignSessionIdx !== null) {
      updateSession(pendingAssignSessionIdx, {
        credMode: "reusable",
        reusableTarget: targetVal,
      });
    }
    if (!bulkTarget) {
      setBulkTarget(targetVal);
    }
    resetNewCredForm();
  };

  const handleRemoveNewReusable = (tempId: string) => {
    const targetVal = `new:${tempId}`;
    setNewReusables((prev) => prev.filter((c) => c.temp_id !== tempId));
    setSessions((prev) =>
      prev.map((s) =>
        s.credMode === "reusable" && s.reusableTarget === targetVal
          ? { ...s, reusableTarget: "" }
          : s
      )
    );
    if (bulkTarget === targetVal) {
      setBulkTarget("");
    }
  };

  const handleBulkApply = () => {
    if (!bulkTarget) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.action === "skip"
          ? s
          : { ...s, credMode: "reusable", reusableTarget: bulkTarget }
      )
    );
  };

  const handleCommitClick = async () => {
    setFormError(null);
    const trimmedRoot = rootFolderName.trim();
    if (!trimmedRoot) {
      setFormError(t("portability.ext_root_folder_required"));
      return;
    }

    const commitSessions: ExternalCommitSession[] = sessions.map((s) => {
      let credential: ExternalSessionCredentialChoice = { mode: "none" };
      if (s.credMode === "reusable" && s.reusableTarget) {
        if (s.reusableTarget.startsWith("existing:")) {
          credential = {
            mode: "existing_reusable",
            credential_id: s.reusableTarget.slice("existing:".length),
          };
        } else if (s.reusableTarget.startsWith("new:")) {
          credential = {
            mode: "new_reusable",
            temp_credential_id: s.reusableTarget.slice("new:".length),
          };
        }
      } else if (s.credMode === "exclusive") {
        credential = {
          mode: "exclusive",
          username: s.exclusiveUsername.trim(),
          auth_type: s.exclusiveAuthType,
          password:
            s.exclusiveAuthType === "password" && s.exclusivePassword
              ? s.exclusivePassword
              : undefined,
          private_key:
            s.exclusiveAuthType === "ssh_key" && s.exclusivePrivateKey.trim()
              ? s.exclusivePrivateKey
              : undefined,
          passphrase:
            s.exclusiveAuthType === "ssh_key" && s.exclusivePassphrase
              ? s.exclusivePassphrase
              : undefined,
        };
      }

      return {
        folder_id: s.folder_id,
        name: s.name,
        protocol: s.protocol,
        host: s.host,
        port: s.port,
        remote_initial_path: s.remote_initial_path,
        local_initial_path: s.local_initial_path,
        passive_mode: s.passive_mode,
        accept_invalid_certs: s.accept_invalid_certs,
        sort_order: s.sort_order,
        action: s.action,
        credential,
      };
    });

    await onCommit({
      root_folder_name: trimmedRoot,
      folders: preview.folders,
      new_reusable_credentials: newReusables,
      sessions: commitSessions,
    });
  };

  const activeSessionsCount = sessions.filter((s) => s.action !== "skip").length;

  return (
    <div className="space-y-4">
      {/* Source badge + Root folder input */}
      <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
              {preview.source === "mobaxterm"
                ? t("portability.ext_source_mobaxterm")
                : t("portability.ext_source_rdm")}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {t("portability.sessions_section")}: {activeSessionsCount}/{sessions.length}
              {" · "}
              {t("portability.folders_section")}: {preview.folders.length + 1}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 shrink-0">
            <Folder className="w-3.5 h-3.5 text-indigo-500" />
            {t("portability.ext_root_folder_label")}:
          </label>
          <input
            type="text"
            value={rootFolderName}
            onChange={(e) => setRootFolderName(e.target.value)}
            placeholder={t("portability.ext_root_folder_placeholder")}
            className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Skipped unsupported protocols notice */}
      {preview.skipped.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30">
          <button
            type="button"
            onClick={() => setShowSkipped((v) => !v)}
            className="w-full px-3.5 py-2 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {t("portability.ext_skipped_summary", {
                count: preview.skipped.length,
              })}
            </span>
            {showSkipped ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
          {showSkipped && (
            <div className="px-3.5 pb-2.5 space-y-1 border-t border-amber-200/70 dark:border-amber-900/70 pt-2 max-h-36 overflow-y-auto">
              {preview.skipped.map((sk, i) => (
                <div
                  key={`${sk.name}-${i}`}
                  className="text-[11px] text-amber-900/80 dark:text-amber-200/80 flex items-center justify-between gap-2"
                >
                  <span className="truncate font-medium">{sk.name}</span>
                  <span className="shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/60">
                    {sk.original_type}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reusable credentials bar + bulk apply */}
      <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setPendingAssignSessionIdx(null);
              setShowNewCredForm((v) => !v);
              setFormError(null);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t("portability.ext_new_reusable_btn")}
          </button>

          {allReusableOptions.length > 0 && sessions.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {t("portability.ext_bulk_apply_label")}
              </span>
              <select
                value={bulkTarget}
                onChange={(e) => setBulkTarget(e.target.value)}
                className="px-2 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <option value="">{t("portability.ext_select_reusable")}</option>
                {allReusableOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!bulkTarget}
                onClick={handleBulkApply}
                className="px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                {t("portability.ext_bulk_apply_btn")}
              </button>
            </div>
          )}
        </div>

        {/* List of newly created reusable credentials */}
        {newReusables.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {newReusables.map((nc) => (
              <span
                key={nc.temp_id}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
              >
                <KeyRound className="w-3 h-3" />
                <span className="font-medium">{nc.name}</span>
                {nc.username && (
                  <span className="font-mono opacity-75">({nc.username})</span>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveNewReusable(nc.temp_id)}
                  className="p-0.5 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Inline new reusable credential creator */}
        {showNewCredForm && (
          <div className="p-3 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-zinc-900 space-y-2.5">
            <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              {t("portability.ext_new_reusable_title")}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={ncName}
                onChange={(e) => setNcName(e.target.value)}
                placeholder={t("credentials.name_placeholder")}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
              <input
                type="text"
                value={ncUsername}
                onChange={(e) => setNcUsername(e.target.value)}
                placeholder={t("credentials.username")}
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
              <select
                value={ncAuthType}
                onChange={(e) => setNcAuthType(e.target.value as AuthType)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="password">{t("credentials.type_password")}</option>
                <option value="ssh_key">{t("credentials.type_ssh_key")}</option>
                <option value="ssh_agent">{t("credentials.type_ssh_agent")}</option>
              </select>
            </div>

            {ncAuthType === "password" && (
              <input
                type="password"
                value={ncPassword}
                onChange={(e) => setNcPassword(e.target.value)}
                placeholder={t("credentials.password")}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            )}

            {ncAuthType === "ssh_key" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    {t("credentials.load_key_file")}
                    <input
                      type="file"
                      onChange={(e) => handleLoadKeyFile(e, setNcPrivateKey)}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="password"
                    value={ncPassphrase}
                    onChange={(e) => setNcPassphrase(e.target.value)}
                    placeholder={t("credentials.passphrase")}
                    className="flex-1 px-2.5 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
                <textarea
                  rows={2}
                  value={ncPrivateKey}
                  onChange={(e) => setNcPrivateKey(e.target.value)}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  className="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={resetNewCredForm}
                className="px-3 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {t("app.cancel")}
              </button>
              <button
                type="button"
                onClick={handleAddReusableCredential}
                className="px-3 py-1 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {t("portability.ext_new_reusable_add")}
              </button>
            </div>
          </div>
        )}
      </div>

      {formError && (
        <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
          {formError}
        </div>
      )}

      {/* Sessions list */}
      {sessions.length === 0 ? (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 text-center">
          {t("portability.ext_no_sessions")}
        </div>
      ) : (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            {t("portability.sessions_section")} ({sessions.length})
          </h4>
          <div className="space-y-2">
            {sessions.map((s, idx) => {
              const isSkipped = s.action === "skip";
              return (
                <div
                  key={s.id}
                  className={`p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2 transition-opacity ${
                    isSkipped
                      ? "opacity-50 bg-zinc-100/60 dark:bg-zinc-950/30"
                      : "bg-zinc-50/50 dark:bg-zinc-950/50"
                  }`}
                >
                  {/* Row 1: Connection details */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      title={
                        s.folder_path
                          ? `${rootFolderName} / ${s.folder_path}`
                          : rootFolderName
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 max-w-44 truncate"
                    >
                      <Folder className="w-3 h-3 shrink-0" />
                      {s.folder_path || t("portability.ext_folder_root")}
                    </span>

                    <input
                      type="text"
                      disabled={isSkipped}
                      value={s.name}
                      onChange={(e) =>
                        updateSession(idx, { name: e.target.value })
                      }
                      className="flex-1 min-w-32 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    />

                    <select
                      disabled={isSkipped}
                      value={s.protocol}
                      onChange={(e) => {
                        const nextProto = e.target.value as Protocol;
                        const oldDefault = defaultPortForProtocol(s.protocol);
                        updateSession(idx, {
                          protocol: nextProto,
                          port:
                            s.port === oldDefault
                              ? defaultPortForProtocol(nextProto)
                              : s.port,
                        });
                      }}
                      className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    >
                      {SUPPORTED_PROTOCOLS.map((p) => (
                        <option key={p} value={p}>
                          {p.toUpperCase()}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      disabled={isSkipped}
                      value={s.host}
                      onChange={(e) =>
                        updateSession(idx, { host: e.target.value })
                      }
                      className="w-36 px-2 py-1 text-xs font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    />

                    <input
                      type="number"
                      disabled={isSkipped}
                      value={s.port}
                      onChange={(e) =>
                        updateSession(idx, {
                          port: Number(e.target.value) || s.port,
                        })
                      }
                      className="w-16 px-2 py-1 text-xs font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    />

                    <select
                      value={s.action}
                      onChange={(e) =>
                        updateSession(idx, {
                          action: e.target.value as ImportAction,
                        })
                      }
                      className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    >
                      <option value="import">
                        {t("portability.action_import")}
                      </option>
                      <option value="skip">
                        {t("portability.action_skip")}
                      </option>
                    </select>
                  </div>

                  {/* Row 2: Per-connection credential selection */}
                  {!isSkipped && (
                    <div className="pt-1.5 border-t border-zinc-200/70 dark:border-zinc-800/70 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <KeyRound className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <select
                          value={s.credMode}
                          onChange={(e) =>
                            updateSession(idx, {
                              credMode: e.target
                                .value as EditableExternalSession["credMode"],
                            })
                          }
                          className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                        >
                          <option value="exclusive">
                            {t("portability.ext_cred_mode_exclusive")}
                          </option>
                          <option value="reusable">
                            {t("portability.ext_cred_mode_reusable")}
                          </option>
                          <option value="none">
                            {t("portability.ext_cred_mode_none")}
                          </option>
                        </select>

                        {s.credMode === "reusable" && (
                          <select
                            value={s.reusableTarget}
                            onChange={(e) => {
                              if (e.target.value === CREATE_NEW_SENTINEL) {
                                setPendingAssignSessionIdx(idx);
                                setNcUsername(s.exclusiveUsername || "");
                                setShowNewCredForm(true);
                                return;
                              }
                              updateSession(idx, {
                                reusableTarget: e.target.value,
                              });
                            }}
                            className="flex-1 min-w-48 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                          >
                            <option value="">
                              {t("portability.ext_select_reusable")}
                            </option>
                            {allReusableOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                            <option value={CREATE_NEW_SENTINEL}>
                              {t("portability.ext_create_reusable_option")}
                            </option>
                          </select>
                        )}

                        {s.credMode === "exclusive" && (
                          <>
                            <input
                              type="text"
                              value={s.exclusiveUsername}
                              onChange={(e) =>
                                updateSession(idx, {
                                  exclusiveUsername: e.target.value,
                                })
                              }
                              placeholder={t("credentials.username")}
                              className="w-36 px-2 py-1 text-xs font-mono rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            <select
                              value={s.exclusiveAuthType}
                              onChange={(e) =>
                                updateSession(idx, {
                                  exclusiveAuthType: e.target.value as AuthType,
                                })
                              }
                              className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            >
                              <option value="password">
                                {t("credentials.type_password")}
                              </option>
                              <option value="ssh_key">
                                {t("credentials.type_ssh_key")}
                              </option>
                              <option value="ssh_agent">
                                {t("credentials.type_ssh_agent")}
                              </option>
                            </select>
                            {s.exclusiveAuthType === "password" && (
                              <input
                                type="password"
                                value={s.exclusivePassword}
                                onChange={(e) =>
                                  updateSession(idx, {
                                    exclusivePassword: e.target.value,
                                  })
                                }
                                placeholder={t("credentials.password")}
                                className="flex-1 min-w-32 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                              />
                            )}
                            {s.exclusiveAuthType === "ssh_key" && (
                              <>
                                <label className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                                  <Upload className="w-3 h-3" />
                                  {s.exclusivePrivateKey
                                    ? "OK"
                                    : t("credentials.load_key_file")}
                                  <input
                                    type="file"
                                    onChange={(e) =>
                                      handleLoadKeyFile(e, (content) =>
                                        updateSession(idx, {
                                          exclusivePrivateKey: content,
                                        })
                                      )
                                    }
                                    className="hidden"
                                  />
                                </label>
                                <input
                                  type="password"
                                  value={s.exclusivePassphrase}
                                  onChange={(e) =>
                                    updateSession(idx, {
                                      exclusivePassphrase: e.target.value,
                                    })
                                  }
                                  placeholder={t("credentials.passphrase")}
                                  className="w-32 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                                />
                              </>
                            )}
                          </>
                        )}
                      </div>

                      {s.credMode === "exclusive" && s.detected_key_path && (
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 pl-5 truncate">
                          {t("portability.ext_detected_key_hint", {
                            path: s.detected_key_path,
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Commit button */}
      {sessions.length > 0 && (
        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={busy || activeSessionsCount === 0}
            onClick={handleCommitClick}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
          >
            {t("portability.import_commit")}
          </button>
        </div>
      )}
    </div>
  );
}
