import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import {
  FolderTree,
  X,
  FolderOpen,
  Upload,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  Laptop,
  Globe,
  Download,
  Loader2,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { IconColorPicker, resolveIconColor } from "./IconColorPicker";
import { TerminalSolidIcon } from "./TerminalSolidIcon";
import { CustomSelect } from "./CustomSelect";
import {
  defaultPortForProtocol,
  extractErrorMessage,
  type AuthType,
  type LinuxEnvProgressEvent,
  type LinuxEnvStatus,
  type LocalShellOption,
  type Protocol,
  type Session,
  type SessionKind,
} from "../types";

interface SessionModalProps {
  mode: "create" | "edit" | "duplicate" | "quick";
  sessionKind: SessionKind;
  initialFolderId?: string | null;
  session?: Session | null;
  initialAuth?: { username?: string; password?: string } | null;
  onClose: () => void;
}

type SessionAuthMode = "manual" | "reusable" | "none";

export function SessionModal({
  mode,
  sessionKind,
  initialFolderId = null,
  session = null,
  initialAuth = null,
  onClose,
}: SessionModalProps) {
  const { t } = useTranslation();
  const { folders, credentials, refreshVaultData, openSessionTab } = useAppStore(
    useShallow((s) => ({
      folders: s.folders,
      credentials: s.credentials,
      refreshVaultData: s.refreshVaultData,
      openSessionTab: s.openSessionTab,
    }))
  );

  const isSsh = sessionKind === "ssh";
  const defaultProtocol: Protocol = isSsh
    ? session?.protocol === "local_shell"
      ? "local_shell"
      : "ssh"
    : session && session.protocol !== "ssh" && session.protocol !== "local_shell"
    ? session.protocol
    : "sftp";

  const reusableCredentials = credentials.filter((c) => c.reusable);
  const existingLinkedCred = session?.credential_id
    ? credentials.find((c) => c.id === session.credential_id) ?? null
    : null;
  const sourcePrivateCred =
    existingLinkedCred && !existingLinkedCred.reusable ? existingLinkedCred : null;
  const editingPrivateCred = mode === "edit" ? sourcePrivateCred : null;
  const duplicatingPrivateCred = mode === "duplicate" ? sourcePrivateCred : null;

  const initialAuthMode: SessionAuthMode = existingLinkedCred
    ? existingLinkedCred.reusable
      ? "reusable"
      : "manual"
    : mode === "create" || mode === "quick"
    ? "manual"
    : "none";

  const [name, setName] = useState(
    mode === "duplicate" && session
      ? `${session.name} (${t("session.copy_suffix")})`
      : session?.name ?? ""
  );
  const [folderId, setFolderId] = useState<string>(
    session?.folder_id ?? initialFolderId ?? ""
  );
  const [protocol, setProtocol] = useState<Protocol>(defaultProtocol);
  const [host, setHost] = useState(
    defaultProtocol === "local_shell" ? "" : session?.host ?? ""
  );
  const [port, setPort] = useState<number>(
    session?.port ?? defaultPortForProtocol(defaultProtocol)
  );
  const [sshKeepaliveInterval, setSshKeepaliveInterval] = useState<string>(
    session?.ssh_keepalive_interval_secs != null
      ? String(session.ssh_keepalive_interval_secs)
      : ""
  );
  const [localShells, setLocalShells] = useState<LocalShellOption[]>([]);
  const [localShellChoice, setLocalShellChoice] = useState<string>(
    defaultProtocol === "local_shell" ? session?.host || "auto" : "auto"
  );
  const [customShellPath, setCustomShellPath] = useState<string>("");
  const [linuxEnvStatus, setLinuxEnvStatus] = useState<LinuxEnvStatus | null>(null);
  const [installingLinuxEnv, setInstallingLinuxEnv] = useState(false);
  const [linuxEnvProgress, setLinuxEnvProgress] = useState<LinuxEnvProgressEvent | null>(null);
  const [linuxEnvError, setLinuxEnvError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSsh) return;
    let cancelled = false;
    api
      .listLocalShells()
      .then((shells) => {
        if (cancelled) return;
        setLocalShells(shells);
        if (defaultProtocol === "local_shell" && session?.host) {
          const saved = session.host.trim();
          const isKnown =
            saved === "auto" ||
            saved === "msys2" ||
            shells.some((s) => s.id === saved);
          if (!isKnown) {
            setLocalShellChoice("custom");
            setCustomShellPath(saved);
          }
        }
      })
      .catch(() => {});
    api
      .getLinuxEnvStatus()
      .then((status) => {
        if (!cancelled) setLinuxEnvStatus(status);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isSsh, defaultProtocol, session]);

  useEffect(() => {
    if (!installingLinuxEnv) return;
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    listen<LinuxEnvProgressEvent>("linux-env-progress", (event) => {
      if (!cancelled) {
        setLinuxEnvProgress(event.payload);
      }
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unlisten = fn;
      }
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [installingLinuxEnv]);

  const handleInstallLinuxEnv = async () => {
    setLinuxEnvError(null);
    setLinuxEnvProgress(null);
    setInstallingLinuxEnv(true);
    try {
      const updatedStatus = await api.installLinuxEnv();
      setLinuxEnvStatus(updatedStatus);
      const shells = await api.listLocalShells();
      setLocalShells(shells);
      if (shells.some((s) => s.id === "msys2")) {
        setLocalShellChoice("msys2");
      }
    } catch (err) {
      setLinuxEnvError(extractErrorMessage(err));
    } finally {
      setInstallingLinuxEnv(false);
    }
  };

  const handleImportLinuxEnv = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "MSYS2 Archive",
            extensions: ["exe", "zip", "xz", "zst", "gz", "tar"],
          },
        ],
      });
      if (typeof selected !== "string") return;
      setLinuxEnvError(null);
      setLinuxEnvProgress(null);
      setInstallingLinuxEnv(true);
      try {
        const updatedStatus = await api.importLinuxEnvArchive(selected);
        setLinuxEnvStatus(updatedStatus);
        const shells = await api.listLocalShells();
        setLocalShells(shells);
        if (shells.some((s) => s.id === "msys2")) {
          setLocalShellChoice("msys2");
        }
      } catch (err) {
        setLinuxEnvError(extractErrorMessage(err));
      } finally {
        setInstallingLinuxEnv(false);
      }
    } catch {
      // ignore if dialog cancelled
    }
  };

  const isWindows = Boolean(linuxEnvStatus?.is_windows);
  const isMsys2Installed = Boolean(linuxEnvStatus?.installed);
  const needsMsys2Install =
    protocol === "local_shell" &&
    isWindows &&
    localShellChoice === "msys2" &&
    !isMsys2Installed;

  // Auth state
  const [authMode, setAuthMode] = useState<SessionAuthMode>(initialAuthMode);
  const [credentialId, setCredentialId] = useState<string>(
    existingLinkedCred?.reusable ? existingLinkedCred.id : ""
  );
  const [manualUsername, setManualUsername] = useState(
    sourcePrivateCred ? sourcePrivateCred.username : initialAuth?.username ?? ""
  );
  const [manualAuthType, setManualAuthType] = useState<AuthType>(
    sourcePrivateCred ? sourcePrivateCred.auth_type : "password"
  );
  const [manualPassword, setManualPassword] = useState(initialAuth?.password ?? "");
  const [rememberPassword, setRememberPassword] = useState<boolean>(
    sourcePrivateCred ? sourcePrivateCred.has_secret : true
  );
  const [manualPrivateKey, setManualPrivateKey] = useState("");
  const [manualPassphrase, setManualPassphrase] = useState("");
  const [manualTlsCert, setManualTlsCert] = useState("");
  const [manualTlsKey, setManualTlsKey] = useState("");
  const [promoting, setPromoting] = useState(false);
  const [promotedNotice, setPromotedNotice] = useState<string | null>(null);

  const [remotePath, setRemotePath] = useState(session?.remote_initial_path ?? "");
  const [localPath, setLocalPath] = useState(session?.local_initial_path ?? "");
  const [passiveMode, setPassiveMode] = useState(session?.passive_mode ?? true);
  const [acceptInvalidCerts, setAcceptInvalidCerts] = useState(
    session?.accept_invalid_certs ?? false
  );
  const [iconColor, setIconColor] = useState<string | null>(
    session?.icon_color ?? null
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleProtocolChange = (next: Protocol) => {
    const oldDefault = defaultPortForProtocol(protocol);
    setProtocol(next);
    if (port === oldDefault) {
      setPort(defaultPortForProtocol(next));
    }
    const nextSupportsSsh = next === "ssh" || next === "sftp";
    const nextSupportsTls = next === "ftps_explicit" || next === "ftps_implicit";
    if ((manualAuthType === "ssh_key" || manualAuthType === "ssh_agent") && !nextSupportsSsh) {
      setManualAuthType("password");
    } else if (manualAuthType === "tls_cert" && !nextSupportsTls) {
      setManualAuthType("password");
    }
  };

  const handleBrowseLocal = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (typeof selected === "string") {
        setLocalPath(selected);
      }
    } catch {
      // ignore if cancelled
    }
  };

  const handleLoadTextFile =
    (setter: (val: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setter(reader.result);
        }
      };
      reader.readAsText(file);
    };

  const handlePromoteToReusable = async () => {
    setError(null);
    setPromotedNotice(null);
    setPromoting(true);
    try {
      const alias =
        name.trim() ||
        (manualUsername.trim() && host.trim()
          ? `${manualUsername.trim()}@${host.trim()}`
          : manualUsername.trim() || host.trim() || "Credential");

      const keepExisting =
        !!sourcePrivateCred &&
        sourcePrivateCred.auth_type === manualAuthType &&
        ((manualAuthType === "password" && rememberPassword && !manualPassword) ||
          (manualAuthType === "ssh_key" && !manualPrivateKey && !manualPassphrase) ||
          (manualAuthType === "tls_cert" && !manualTlsCert && !manualTlsKey && !manualPassword));

      const credPayload = {
        name: alias,
        username: manualUsername.trim(),
        auth_type: manualAuthType,
        password:
          (manualAuthType === "password" && rememberPassword) ||
          manualAuthType === "tls_cert"
            ? manualPassword
            : undefined,
        private_key: manualAuthType === "ssh_key" ? manualPrivateKey : undefined,
        passphrase: manualAuthType === "ssh_key" ? manualPassphrase : undefined,
        tls_cert: manualAuthType === "tls_cert" ? manualTlsCert : undefined,
        tls_key: manualAuthType === "tls_cert" ? manualTlsKey : undefined,
        keep_existing_secret: keepExisting,
        clone_from_credential_id:
          duplicatingPrivateCred && keepExisting ? duplicatingPrivateCred.id : undefined,
        reusable: true,
      };

      const savedCred = editingPrivateCred
        ? await api.updateCredential(editingPrivateCred.id, credPayload)
        : await api.createCredential(credPayload);

      await refreshVaultData();
      setCredentialId(savedCred.id);
      setAuthMode("reusable");
      setPromotedNotice(t("session.promoted_success"));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setPromoting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent, connectAfter = false) => {
    e.preventDefault();
    setError(null);

    const isLocalShell = protocol === "local_shell";
    if (needsMsys2Install) {
      setError(t("session.linux_env_required_error"));
      return;
    }
    const resolvedHost = isLocalShell
      ? localShellChoice === "custom"
        ? customShellPath.trim()
        : localShellChoice || "auto"
      : host.trim();

    if (!resolvedHost) return;

    const parsedKeepalive =
      (protocol === "ssh" || protocol === "sftp") && sshKeepaliveInterval.trim() !== ""
        ? Math.min(3600, Math.max(0, Number(sshKeepaliveInterval) || 0))
        : null;

    if (mode === "quick") {
      const tempSession: Session = {
        id: `quick-${crypto.randomUUID()}`,
        folder_id: null,
        credential_id:
          !isLocalShell && authMode === "reusable" ? credentialId || null : null,
        name: name.trim() || resolvedHost,
        protocol,
        host: resolvedHost,
        port: isLocalShell ? 0 : port,
        remote_initial_path: isLocalShell ? "" : remotePath,
        local_initial_path: localPath,
        passive_mode: passiveMode,
        accept_invalid_certs: acceptInvalidCerts,
        sort_order: 0,
        icon_color: iconColor,
        ssh_keepalive_interval_secs: parsedKeepalive,
      };
      openSessionTab(
        tempSession,
        !isLocalShell && authMode === "manual" && manualUsername.trim()
          ? { username: manualUsername.trim(), password: manualPassword }
          : undefined
      );
      onClose();
      return;
    }

    setSaving(true);
    try {
      let finalCredentialId: string | null = null;
      const oldPrivateCredId = editingPrivateCred ? editingPrivateCred.id : null;

      if (!isLocalShell) {
        if (authMode === "reusable") {
          finalCredentialId = credentialId || null;
        } else if (authMode === "manual") {
          const keepExisting =
            !!sourcePrivateCred &&
            sourcePrivateCred.auth_type === manualAuthType &&
            ((manualAuthType === "password" &&
              rememberPassword &&
              !manualPassword) ||
              (manualAuthType === "ssh_key" &&
                !manualPrivateKey &&
                !manualPassphrase) ||
              (manualAuthType === "tls_cert" &&
                !manualTlsCert &&
                !manualTlsKey &&
                !manualPassword));

          const credPayload = {
            name: `[session] ${name.trim() || resolvedHost}`,
            username: manualUsername.trim(),
            auth_type: manualAuthType,
            password:
              (manualAuthType === "password" && rememberPassword) ||
              manualAuthType === "tls_cert"
                ? manualPassword
                : undefined,
            private_key: manualAuthType === "ssh_key" ? manualPrivateKey : undefined,
            passphrase: manualAuthType === "ssh_key" ? manualPassphrase : undefined,
            tls_cert: manualAuthType === "tls_cert" ? manualTlsCert : undefined,
            tls_key: manualAuthType === "tls_cert" ? manualTlsKey : undefined,
            keep_existing_secret: keepExisting,
            clone_from_credential_id:
              duplicatingPrivateCred && keepExisting
                ? duplicatingPrivateCred.id
                : undefined,
            reusable: false,
          };

          if (oldPrivateCredId) {
            const updated = await api.updateCredential(oldPrivateCredId, credPayload);
            finalCredentialId = updated.id;
          } else {
            const created = await api.createCredential(credPayload);
            finalCredentialId = created.id;
          }
        }
      }

      const input = {
        folder_id: folderId || null,
        credential_id: finalCredentialId,
        name: name.trim() || resolvedHost,
        protocol,
        host: resolvedHost,
        port: isLocalShell ? 0 : port,
        remote_initial_path: isLocalShell ? "" : remotePath,
        local_initial_path: localPath,
        passive_mode: passiveMode,
        accept_invalid_certs: acceptInvalidCerts,
        icon_color: iconColor,
        ssh_keepalive_interval_secs: parsedKeepalive,
      };

      const saved =
        mode === "edit" && session
          ? await api.updateSession(session.id, input)
          : await api.createSession(input);

      // Clean up replaced private credential if user switched away from it
      if (oldPrivateCredId && oldPrivateCredId !== finalCredentialId) {
        await api.deleteCredential(oldPrivateCredId).catch(() => {});
      }

      await refreshVaultData();
      if (connectAfter) {
        openSessionTab(saved);
      }
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const isFtpLike =
    protocol === "ftp" ||
    protocol === "ftps_explicit" ||
    protocol === "ftps_implicit";
  const isFtps = protocol === "ftps_explicit" || protocol === "ftps_implicit";

  const title = isSsh
    ? mode === "quick"
      ? t("session.quick_ssh_title")
      : mode === "edit"
      ? t("session.edit_ssh_title")
      : t("session.new_ssh_title")
    : mode === "quick"
    ? t("session.quick_transfer_title")
    : mode === "edit"
    ? t("session.edit_transfer_title")
    : t("session.new_transfer_title");

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[90vh] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {isSsh ? (
              <TerminalSolidIcon
                className="w-5 h-5"
                style={{
                  color: resolveIconColor(
                    iconColor,
                    protocol === "local_shell" ? "#10b981" : "#a855f7"
                  ),
                }}
              />
            ) : (
              <FolderTree
                className="w-5 h-5"
                style={{ color: resolveIconColor(iconColor, "#38bdf8") }}
              />
            )}
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {title}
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

        <form
          onSubmit={(e) => handleSubmit(e, mode === "quick")}
          className="p-6 space-y-4 overflow-y-auto"
        >
          {mode !== "quick" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {t("session.name")} *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("session.name_placeholder")}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {t("session.folder")}
                  </label>
                  <CustomSelect
                    value={folderId}
                    onChange={(v) => setFolderId(v)}
                    options={[
                      { value: "", label: t("session.folder_root") },
                      ...folders.map((f) => ({ value: f.id, label: f.name })),
                    ]}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t("sidebar.icon_color")}
                </label>
                <IconColorPicker
                  value={iconColor}
                  defaultHex={
                    protocol === "local_shell"
                      ? "#10b981"
                      : protocol === "ssh"
                        ? "#a855f7"
                        : "#38bdf8"
                  }
                  onChange={setIconColor}
                />
              </div>
            </>
          )}

          {isSsh && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => handleProtocolChange("ssh")}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  protocol === "ssh"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-purple-500" />
                {t("session.ssh_mode_remote")}
              </button>
              <button
                type="button"
                onClick={() => handleProtocolChange("local_shell")}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  protocol === "local_shell"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <Laptop className="w-3.5 h-3.5 text-emerald-500" />
                {t("session.ssh_mode_local")}
              </button>
            </div>
          )}

          {protocol === "local_shell" ? (
            <div className="space-y-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("session.local_shell")}
                </label>
                <CustomSelect
                  value={localShellChoice}
                  onChange={(v) => setLocalShellChoice(v)}
                  options={[
                    {
                      value: "auto",
                      label: isMsys2Installed
                        ? t("session.shell_auto_msys2")
                        : t("session.shell_auto"),
                    },
                    ...(isWindows
                      ? [{ value: "msys2", label: t("session.shell_msys2") }]
                      : []),
                    ...localShells
                      .filter((sh) => sh.id !== "msys2")
                      .map((sh) => ({ value: sh.id, label: sh.label })),
                    { value: "custom", label: t("session.shell_custom") },
                  ]}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                />
                <p className="text-[11px] text-zinc-500 mt-1">
                  {t("session.local_shell_hint")}
                </p>
              </div>

              {needsMsys2Install && linuxEnvStatus && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-amber-900 dark:text-amber-200">
                      {t("session.linux_env_title")}
                    </div>
                    <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
                      {t("session.linux_env_desc")}
                    </p>
                  </div>

                  {installingLinuxEnv ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] text-zinc-700 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                          {linuxEnvProgress?.stage
                            ? t(`session.linux_env_stage_${linuxEnvProgress.stage}`, {
                                defaultValue: linuxEnvProgress.message,
                              })
                            : t("session.linux_env_stage_downloading")}
                        </span>
                        {typeof linuxEnvProgress?.percent === "number" && (
                          <span className="font-mono">{linuxEnvProgress.percent}%</span>
                        )}
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 transition-all duration-200"
                          style={{
                            width: `${linuxEnvProgress?.percent ?? 15}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleInstallLinuxEnv}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t("session.linux_env_download_btn", {
                          size: linuxEnvStatus.estimated_size_mb,
                        })}
                      </button>
                      <button
                        type="button"
                        onClick={handleImportLinuxEnv}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {t("session.linux_env_import_btn")}
                      </button>
                    </div>
                  )}

                  {linuxEnvError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">
                      {linuxEnvError}
                    </p>
                  )}
                </div>
              )}

              {localShellChoice === "custom" && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {t("session.shell_custom")} *
                  </label>
                  <input
                    type="text"
                    required
                    value={customShellPath}
                    onChange={(e) => setCustomShellPath(e.target.value)}
                    placeholder={t("session.shell_custom_placeholder")}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("session.local_path")}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    placeholder="C:\Users\..."
                    className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleBrowseLocal}
                    title={t("session.browse")}
                    className="px-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-12 gap-3">
            {!isSsh && (
              <div className="col-span-4">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("session.protocol")}
                </label>
                <CustomSelect
                  value={protocol}
                  onChange={(v) => handleProtocolChange(v as Protocol)}
                  options={[
                    { value: "sftp", label: "SFTP (SSH)" },
                    { value: "ftps_explicit", label: "FTPS (Explicit)" },
                    { value: "ftps_implicit", label: "FTPS (Implicit)" },
                    { value: "ftp", label: "FTP" },
                  ]}
                  className="w-full px-2.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            )}

            <div className={isSsh ? "col-span-9" : "col-span-6"}>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {t("session.host")} *
              </label>
              <input
                type="text"
                required
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder={t("session.host_placeholder")}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className={isSsh ? "col-span-3" : "col-span-2"}>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {t("session.port")}
              </label>
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) =>
                  setPort(Number(e.target.value) || defaultPortForProtocol(protocol))
                }
                className="w-full px-2.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Authentication Section */}
          <div className="space-y-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t("session.credential")}
              </label>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg bg-zinc-200/70 dark:bg-zinc-800 p-0.5 text-[11px]">
                  {(["manual", "reusable", "none"] as SessionAuthMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setAuthMode(m);
                        setPromotedNotice(null);
                      }}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                        authMode === m
                          ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                          : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                      }`}
                    >
                      {t(`session.auth_mode_${m}`)}
                    </button>
                  ))}
                </div>

                {/* Icon-only button with hover tooltip to promote manual -> reusable */}
                {authMode === "manual" && mode !== "quick" && (
                  <div className="relative group">
                    <button
                      type="button"
                      disabled={promoting}
                      onClick={handlePromoteToReusable}
                      aria-label={t("session.promote_to_reusable_tooltip")}
                      className="p-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 text-zinc-600 dark:text-zinc-300 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 z-20 whitespace-nowrap rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-medium px-2 py-1 shadow-lg">
                      {t("session.promote_to_reusable_tooltip")}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {promotedNotice && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {promotedNotice}
              </div>
            )}

            {authMode === "reusable" && (
              <CustomSelect
                value={credentialId}
                onChange={(v) => setCredentialId(v)}
                options={[
                  { value: "", label: t("session.credential_select_placeholder") },
                  ...reusableCredentials.map((c) => ({
                    value: c.id,
                    label: `${c.name} (${c.username || "—"})`,
                  })),
                ]}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            )}

            {authMode === "none" && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("session.credential_none")}
              </p>
            )}

            {authMode === "manual" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t("credentials.username")}
                    </label>
                    <input
                      type="text"
                      value={manualUsername}
                      onChange={(e) => setManualUsername(e.target.value)}
                      placeholder={t("credentials.username_placeholder")}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t("credentials.auth_type")}
                    </label>
                    <CustomSelect
                      value={manualAuthType}
                      onChange={(v) => setManualAuthType(v as AuthType)}
                      options={[
                        { value: "password", label: t("credentials.type_password") },
                        ...(protocol === "ssh" || protocol === "sftp"
                          ? [
                              { value: "ssh_key", label: t("credentials.type_ssh_key") },
                              { value: "ssh_agent", label: t("credentials.type_ssh_agent") },
                            ]
                          : []),
                        ...(isFtps
                          ? [{ value: "tls_cert", label: t("credentials.type_tls_cert") }]
                          : []),
                      ]}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    />
                  </div>
                </div>

                {manualAuthType === "password" && (
                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          {t("credentials.password")}
                        </label>
                        {sourcePrivateCred?.has_secret && rememberPassword && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {t("session.password_saved_badge")}
                          </span>
                        )}
                      </div>
                      <input
                        type="password"
                        disabled={mode !== "quick" && !rememberPassword}
                        value={manualPassword}
                        onChange={(e) => setManualPassword(e.target.value)}
                        placeholder={
                          sourcePrivateCred?.has_secret && rememberPassword
                            ? `•••••••• (${t("credentials.keep_secret_hint")})`
                            : ""
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    {mode !== "quick" && (
                      <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rememberPassword}
                          onChange={(e) => {
                            setRememberPassword(e.target.checked);
                            if (!e.target.checked) setManualPassword("");
                          }}
                          className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        {t("session.remember_password")}
                      </label>
                    )}
                  </div>
                )}

                {manualAuthType === "ssh_key" && (
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          {t("credentials.private_key")}
                        </label>
                        <label className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {t("credentials.load_key_file")}
                          <input
                            type="file"
                            onChange={handleLoadTextFile(setManualPrivateKey)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <textarea
                        rows={3}
                        value={manualPrivateKey}
                        onChange={(e) => setManualPrivateKey(e.target.value)}
                        placeholder={
                          sourcePrivateCred?.has_secret
                            ? t("credentials.keep_secret_hint")
                            : "-----BEGIN OPENSSH PRIVATE KEY-----"
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("credentials.passphrase")}
                      </label>
                      <input
                        type="password"
                        value={manualPassphrase}
                        onChange={(e) => setManualPassphrase(e.target.value)}
                        placeholder={
                          sourcePrivateCred?.has_passphrase
                            ? t("credentials.keep_secret_hint")
                            : ""
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}

                {manualAuthType === "ssh_agent" && (
                  <div className="p-2.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs text-indigo-800 dark:text-indigo-200 leading-relaxed">
                    {t("credentials.ssh_agent_hint")}
                  </div>
                )}

                {manualAuthType === "tls_cert" && (
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          {t("credentials.tls_cert")}
                        </label>
                        <label className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {t("credentials.load_cert_file")}
                          <input
                            type="file"
                            accept=".pem,.crt,.cer"
                            onChange={handleLoadTextFile(setManualTlsCert)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <textarea
                        rows={3}
                        value={manualTlsCert}
                        onChange={(e) => setManualTlsCert(e.target.value)}
                        placeholder={
                          sourcePrivateCred?.has_secret
                            ? t("credentials.keep_secret_hint")
                            : "-----BEGIN CERTIFICATE-----"
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          {t("credentials.tls_key")}
                        </label>
                        <label className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {t("credentials.load_key_file")}
                          <input
                            type="file"
                            accept=".pem,.key"
                            onChange={handleLoadTextFile(setManualTlsKey)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <textarea
                        rows={3}
                        value={manualTlsKey}
                        onChange={(e) => setManualTlsKey(e.target.value)}
                        placeholder={
                          sourcePrivateCred?.has_secret
                            ? t("credentials.keep_secret_hint")
                            : "-----BEGIN PRIVATE KEY-----"
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t("credentials.tls_optional_password")}
                      </label>
                      <input
                        type="password"
                        value={manualPassword}
                        onChange={(e) => setManualPassword(e.target.value)}
                        placeholder={
                          sourcePrivateCred?.has_secret
                            ? t("credentials.keep_secret_hint")
                            : ""
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
            </>
          )}

          {protocol !== "ssh" && protocol !== "local_shell" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("session.remote_path")}
                </label>
                <input
                  type="text"
                  value={remotePath}
                  onChange={(e) => setRemotePath(e.target.value)}
                  placeholder="/var/www"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("session.local_path")}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    placeholder="C:\Users\..."
                    className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleBrowseLocal}
                    title={t("session.browse")}
                    className="px-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {(protocol === "ssh" || protocol === "sftp") && (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t("session.keepalive_interval")}
              </label>
              <input
                type="number"
                min={0}
                max={3600}
                value={sshKeepaliveInterval}
                onChange={(e) => setSshKeepaliveInterval(e.target.value)}
                placeholder={t("session.keepalive_global_default")}
                className="w-full sm:w-52 px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {t("session.keepalive_hint")}
              </p>
            </div>
          )}

          {isFtpLike && (
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={passiveMode}
                  onChange={(e) => setPassiveMode(e.target.checked)}
                  className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                />
                {t("session.passive_mode")}
              </label>
              {isFtps && (
                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptInvalidCerts}
                    onChange={(e) => setAcceptInvalidCerts(e.target.checked)}
                    className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  {t("session.accept_invalid_certs")}
                </label>
              )}
            </div>
          )}

          {error && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {t("app.cancel")}
            </button>
            {mode === "quick" ? (
              <button
                type="submit"
                disabled={saving || installingLinuxEnv || needsMsys2Install}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white cursor-pointer"
              >
                {t("session.connect_now")}
              </button>
            ) : (
              <>
                <button
                  type="submit"
                  disabled={saving || installingLinuxEnv || needsMsys2Install}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-indigo-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {t("app.save")}
                </button>
                <button
                  type="button"
                  disabled={saving || installingLinuxEnv || needsMsys2Install}
                  onClick={(e) => handleSubmit(e, true)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white cursor-pointer"
                >
                  {t("session.save_and_connect")}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
