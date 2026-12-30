import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowUpFromLine,
  ArrowDownToLine,
  CheckSquare,
  Pause,
  Play,
  RotateCcw,
  X,
  Trash2,
  Square,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { formatBytes } from "../utils/format";
import type { TransferStatus } from "../types";

type QueueFilter = "all" | "active" | "completed" | "failed";

function formatSpeed(bps: number): string {
  if (bps <= 0) return "—";
  return `${formatBytes(bps)}/s`;
}

function formatEta(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s.toString().padStart(2, "0")}s` : `${s}s`;
}

const STATUS_BADGE: Record<TransferStatus, string> = {
  queued: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  in_progress: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  paused: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  waiting_conflict: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  skipped: "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  failed: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  cancelled: "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
};

export function TransferQueuePanel() {
  const { t } = useTranslation();
  const transfers = useAppStore((s) => s.transfers);
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [anchorIndex, setAnchorIndex] = useState<number | null>(null);
  const [cursorIndex, setCursorIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    hasTarget: boolean;
  } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [contextMenu]);

  const counts = useMemo(() => {
    let active = 0;
    let completed = 0;
    let failed = 0;
    let totalSpeed = 0;
    for (const item of transfers) {
      if (
        item.status === "queued" ||
        item.status === "in_progress" ||
        item.status === "paused" ||
        item.status === "waiting_conflict"
      ) {
        active++;
        if (item.status === "in_progress") totalSpeed += item.speed_bps;
      } else if (item.status === "completed") {
        completed++;
      } else if (item.status === "failed" || item.status === "cancelled") {
        failed++;
      }
    }
    return { active, completed, failed, totalSpeed };
  }, [transfers]);

  const filtered = useMemo(() => {
    return transfers
      .filter((item) => {
        if (filter === "all") return true;
        if (filter === "active") {
          return (
            item.status === "queued" ||
            item.status === "in_progress" ||
            item.status === "paused" ||
            item.status === "waiting_conflict"
          );
        }
        if (filter === "completed") return item.status === "completed";
        return item.status === "failed" || item.status === "cancelled";
      })
      .reverse();
  }, [transfers, filter]);

  // Prune selection when items disappear from the filtered list
  useEffect(() => {
    const validIds = new Set(filtered.map((item) => item.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
    if (cursorIndex !== null && cursorIndex >= filtered.length) {
      setCursorIndex(filtered.length > 0 ? filtered.length - 1 : null);
    }
    if (anchorIndex !== null && anchorIndex >= filtered.length) {
      setAnchorIndex(filtered.length > 0 ? filtered.length - 1 : null);
    }
  }, [filtered, cursorIndex, anchorIndex]);

  const scrollRowIntoView = (idx: number) => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-queue-row="${idx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  };

  const selectedItems = useMemo(
    () => filtered.filter((item) => selectedIds.has(item.id)),
    [filtered, selectedIds]
  );

  const handleRowContextMenu = (e: React.MouseEvent, index: number, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedIds.has(id)) {
      setSelectedIds(new Set([id]));
      setAnchorIndex(index);
      setCursorIndex(index);
    }
    setContextMenu({ x: e.clientX, y: e.clientY, hasTarget: true });
  };

  const handleEmptyContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, hasTarget: false });
  };

  const handleRowClick = (e: React.MouseEvent, index: number, id: string) => {
    if (e.shiftKey && anchorIndex !== null) {
      const start = Math.min(anchorIndex, index);
      const end = Math.max(anchorIndex, index);
      const next = new Set(e.ctrlKey || e.metaKey ? selectedIds : []);
      for (let i = start; i <= end; i++) {
        next.add(filtered[i].id);
      }
      setSelectedIds(next);
      setCursorIndex(index);
    } else if (e.ctrlKey || e.metaKey) {
      const next = new Set(selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setSelectedIds(next);
      setAnchorIndex(index);
      setCursorIndex(index);
    } else {
      setSelectedIds(new Set([id]));
      setAnchorIndex(index);
      setCursorIndex(index);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const isTyping =
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement;
    if (isTyping) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setSelectedIds(new Set(filtered.map((item) => item.id)));
      if (filtered.length > 0 && cursorIndex === null) {
        setCursorIndex(0);
        setAnchorIndex(0);
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && (e.code === "Space" || e.key === " ")) {
      e.preventDefault();
      if (filtered.length === 0) return;
      const idx = Math.min(
        filtered.length - 1,
        Math.max(0, cursorIndex ?? anchorIndex ?? 0)
      );
      const id = filtered[idx].id;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      setCursorIndex(idx);
      setAnchorIndex(idx);
      scrollRowIntoView(idx);
      return;
    }

    if (e.key === "Delete") {
      const idsToRemove = filtered
        .filter((item) => selectedIds.has(item.id))
        .map((item) => item.id);
      if (idsToRemove.length > 0) {
        e.preventDefault();
        void api.removeTransfers(idsToRemove);
      }
      return;
    }

    if (
      (e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Home" ||
        e.key === "End") &&
      filtered.length > 0
    ) {
      e.preventDefault();
      let nextIdx: number;
      if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = filtered.length - 1;
      } else {
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const baseIdx =
          cursorIndex ?? anchorIndex ?? (delta > 0 ? -1 : filtered.length);
        nextIdx = Math.max(0, Math.min(filtered.length - 1, baseIdx + delta));
      }

      if (e.shiftKey) {
        const anchor = anchorIndex ?? cursorIndex ?? nextIdx;
        const start = Math.min(anchor, nextIdx);
        const end = Math.max(anchor, nextIdx);
        const next = new Set(e.ctrlKey || e.metaKey ? selectedIds : []);
        for (let i = start; i <= end; i++) {
          next.add(filtered[i].id);
        }
        setSelectedIds(next);
        setAnchorIndex(anchor);
        setCursorIndex(nextIdx);
      } else if (e.ctrlKey || e.metaKey) {
        setCursorIndex(nextIdx);
      } else {
        setSelectedIds(new Set([filtered[nextIdx].id]));
        setAnchorIndex(nextIdx);
        setCursorIndex(nextIdx);
      }
      scrollRowIntoView(nextIdx);
    }
  };

  return (
    <section
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="h-full w-full bg-white dark:bg-zinc-950 flex flex-col focus:outline-none"
    >
      {/* Header & Controls */}
      <div className="px-3 py-1.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            {t("workspace.panel_queue")}
          </span>

          <div className="inline-flex rounded-md bg-zinc-200/70 dark:bg-zinc-800 p-0.5 text-[11px]">
            {(
              [
                ["all", transfers.length],
                ["active", counts.active],
                ["completed", counts.completed],
                ["failed", counts.failed],
              ] as [QueueFilter, number][]
            ).map(([key, cnt]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  filter === key
                    ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                {t(`queue.filter_${key}`)} ({cnt})
              </button>
            ))}
          </div>

          {counts.totalSpeed > 0 && (
            <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
              {formatSpeed(counts.totalSpeed)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title={t("queue.pause_all")}
            onClick={() => api.pauseAllTransfers()}
            className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={t("queue.resume_all")}
            onClick={() => api.resumeAllTransfers()}
            className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={t("queue.cancel_all")}
            onClick={() => api.cancelAllTransfers()}
            className="p-1 rounded hover:bg-red-500/15 text-red-600 dark:text-red-400 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={t("queue.clear_done")}
            onClick={() => api.clearCompletedTransfers()}
            className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Queue List */}
      <div
        ref={listRef}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedIds(new Set());
            setAnchorIndex(null);
            setCursorIndex(null);
          }
        }}
        onContextMenu={handleEmptyContextMenu}
        className="flex-1 min-h-0 overflow-y-auto select-none"
      >
        {filtered.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-zinc-400 px-4 text-center">
            {t("queue.empty")}
          </div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
              <tr>
                <th className="text-left font-medium px-3 py-1">{t("queue.col_file")}</th>
                <th className="text-left font-medium px-2 py-1 w-44">{t("queue.col_progress")}</th>
                <th className="text-right font-medium px-2 py-1 w-24">{t("queue.col_speed")}</th>
                <th className="text-right font-medium px-2 py-1 w-20">{t("queue.col_eta")}</th>
                <th className="text-left font-medium px-2 py-1 w-28">{t("queue.col_status")}</th>
                <th className="w-20 px-2 py-1" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
              {filtered.map((item, idx) => {
                const isSelected = selectedIds.has(item.id);
                const isFocused = cursorIndex === idx;
                const pct =
                  item.total_bytes > 0
                    ? Math.min(100, Math.round((item.transferred_bytes / item.total_bytes) * 100))
                    : item.status === "completed"
                    ? 100
                    : 0;

                return (
                  <tr
                    key={item.id}
                    data-queue-row={idx}
                    onClick={(e) => handleRowClick(e, idx, item.id)}
                    onContextMenu={(e) => handleRowContextMenu(e, idx, item.id)}
                    className={`cursor-default ${
                      isSelected
                        ? "bg-indigo-100/80 dark:bg-indigo-900/40"
                        : "hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                    } ${
                      isFocused
                        ? "outline-1 -outline-offset-1 outline-indigo-500/70 dark:outline-indigo-400/70"
                        : ""
                    }`}
                    title={item.error ?? `${item.local_path} ↔ ${item.remote_path}`}
                  >
                    <td className="px-3 py-1 flex items-center gap-2 min-w-0">
                      {item.direction === "upload" ? (
                        <ArrowUpFromLine className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      ) : (
                        <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                      <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                        {item.file_name}
                      </span>
                      {item.delete_source && (
                        <span className="text-[9px] font-semibold uppercase px-1 py-0.2 rounded bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 shrink-0">
                          {t("queue.move_badge")}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full transition-all ${
                              item.status === "completed"
                                ? "bg-emerald-500"
                                : item.status === "failed"
                                ? "bg-red-500"
                                : item.status === "paused"
                                ? "bg-amber-500"
                                : "bg-indigo-500"
                            }`}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-zinc-500 w-9 text-right">
                          {pct}%
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-zinc-400">
                        {formatBytes(item.transferred_bytes)} / {formatBytes(item.total_bytes)}
                      </div>
                    </td>
                    <td className="px-2 py-1 text-right font-mono text-[11px] text-zinc-500">
                      {item.status === "in_progress" ? formatSpeed(item.speed_bps) : "—"}
                    </td>
                    <td className="px-2 py-1 text-right font-mono text-[11px] text-zinc-500">
                      {item.status === "in_progress" ? formatEta(item.eta_seconds) : "—"}
                    </td>
                    <td className="px-2 py-1">
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          STATUS_BADGE[item.status]
                        }`}
                      >
                        {t(`queue.status_${item.status}`)}
                      </span>
                    </td>
                    <td className="px-2 py-1 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        {(item.status === "in_progress" || item.status === "queued") && (
                          <button
                            type="button"
                            title={t("queue.pause")}
                            onClick={() => api.pauseTransfer(item.id)}
                            className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                          >
                            <Pause className="w-3 h-3" />
                          </button>
                        )}
                        {item.status === "paused" && (
                          <button
                            type="button"
                            title={t("queue.resume")}
                            onClick={() => api.resumeTransfer(item.id)}
                            className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-indigo-600 dark:text-indigo-400 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                          </button>
                        )}
                        {(item.status === "failed" ||
                          item.status === "cancelled" ||
                          item.status === "skipped") && (
                          <button
                            type="button"
                            title={
                              item.status === "failed" && item.transferred_bytes > 0
                                ? t("queue.resume_from_offset")
                                : t("queue.retry")
                            }
                            onClick={() => api.retryTransfer(item.id)}
                            className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-indigo-600 dark:text-indigo-400 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                        {(item.status === "in_progress" ||
                          item.status === "queued" ||
                          item.status === "paused" ||
                          item.status === "waiting_conflict") && (
                          <button
                            type="button"
                            title={t("queue.cancel")}
                            onClick={() => api.cancelTransfer(item.id)}
                            className="p-1 rounded hover:bg-red-500/15 text-red-600 dark:text-red-400 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Queue Context Menu */}
      {contextMenu && (() => {
        const menuWidth = 224;
        const menuHeight = contextMenu.hasTarget ? 300 : 180;
        const left = Math.max(8, Math.min(contextMenu.x, window.innerWidth - menuWidth - 8));
        const top = Math.max(8, Math.min(contextMenu.y, window.innerHeight - menuHeight - 8));
        const itemClass =
          "w-full flex items-center justify-between gap-3 px-3 py-1.5 text-xs text-left hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-zinc-800 dark:text-zinc-200 transition-colors cursor-default";
        const dangerClass =
          "w-full flex items-center justify-between gap-3 px-3 py-1.5 text-xs text-left hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 transition-colors cursor-default";

        const pausable = selectedItems.filter(
          (i) => i.status === "queued" || i.status === "in_progress"
        );
        const resumable = selectedItems.filter((i) => i.status === "paused");
        const retryable = selectedItems.filter(
          (i) => i.status === "failed" || i.status === "cancelled" || i.status === "skipped"
        );
        const cancellable = selectedItems.filter(
          (i) =>
            i.status === "queued" ||
            i.status === "in_progress" ||
            i.status === "paused" ||
            i.status === "waiting_conflict"
        );

        return (
          <div
            ref={menuRef}
            style={{ left, top, width: menuWidth }}
            className="fixed z-50 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl select-none"
            onContextMenu={(e) => e.preventDefault()}
          >
            {contextMenu.hasTarget && selectedItems.length > 0 && (
              <>
                {pausable.length > 0 && (
                  <button
                    type="button"
                    className={itemClass}
                    onClick={() => {
                      for (const it of pausable) void api.pauseTransfer(it.id);
                      setContextMenu(null);
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <Pause className="w-3.5 h-3.5 text-zinc-500" />
                      {t("queue.pause")}
                      {pausable.length > 1 ? ` (${pausable.length})` : ""}
                    </span>
                  </button>
                )}

                {resumable.length > 0 && (
                  <button
                    type="button"
                    className={itemClass}
                    onClick={() => {
                      for (const it of resumable) void api.resumeTransfer(it.id);
                      setContextMenu(null);
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <Play className="w-3.5 h-3.5 text-indigo-500" />
                      {t("queue.resume")}
                      {resumable.length > 1 ? ` (${resumable.length})` : ""}
                    </span>
                  </button>
                )}

                {retryable.length > 0 && (
                  <button
                    type="button"
                    className={itemClass}
                    onClick={() => {
                      for (const it of retryable) void api.retryTransfer(it.id);
                      setContextMenu(null);
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <RotateCcw className="w-3.5 h-3.5 text-indigo-500" />
                      {t("queue.retry")}
                      {retryable.length > 1 ? ` (${retryable.length})` : ""}
                    </span>
                  </button>
                )}

                {cancellable.length > 0 && (
                  <button
                    type="button"
                    className={dangerClass}
                    onClick={() => {
                      for (const it of cancellable) void api.cancelTransfer(it.id);
                      setContextMenu(null);
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <X className="w-3.5 h-3.5" />
                      {t("queue.cancel")}
                      {cancellable.length > 1 ? ` (${cancellable.length})` : ""}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  className={dangerClass}
                  onClick={() => {
                    void api.removeTransfers(selectedItems.map((i) => i.id));
                    setContextMenu(null);
                  }}
                >
                  <span className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5" />
                    {t("queue.remove")}
                    {selectedItems.length > 1 ? ` (${selectedItems.length})` : ""}
                  </span>
                  <span className="text-[10px] opacity-60">Del</span>
                </button>

                <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              </>
            )}

            {filtered.length > 0 && (
              <button
                type="button"
                className={itemClass}
                onClick={() => {
                  setSelectedIds(new Set(filtered.map((item) => item.id)));
                  setContextMenu(null);
                }}
              >
                <span className="flex items-center gap-2">
                  <CheckSquare className="w-3.5 h-3.5 text-zinc-500" />
                  {t("workspace.ctx_select_all")}
                </span>
                <span className="text-[10px] text-zinc-400">Ctrl+A</span>
              </button>
            )}

            <button
              type="button"
              className={itemClass}
              onClick={() => {
                void api.pauseAllTransfers();
                setContextMenu(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Pause className="w-3.5 h-3.5 text-zinc-500" />
                {t("queue.pause_all")}
              </span>
            </button>

            <button
              type="button"
              className={itemClass}
              onClick={() => {
                void api.resumeAllTransfers();
                setContextMenu(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Play className="w-3.5 h-3.5 text-zinc-500" />
                {t("queue.resume_all")}
              </span>
            </button>

            <button
              type="button"
              className={dangerClass}
              onClick={() => {
                void api.cancelAllTransfers();
                setContextMenu(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Square className="w-3.5 h-3.5" />
                {t("queue.cancel_all")}
              </span>
            </button>

            <button
              type="button"
              className={itemClass}
              onClick={() => {
                void api.clearCompletedTransfers();
                setContextMenu(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-zinc-500" />
                {t("queue.clear_done")}
              </span>
            </button>
          </div>
        );
      })()}
    </section>
  );
}
