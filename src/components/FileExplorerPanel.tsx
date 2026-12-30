import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  FilePlus,
  FolderPlus,
  FolderTree,
  RefreshCw,
  Loader2,
  AlertCircle,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  Search,
  X,
} from "lucide-react";
import { BreadcrumbBar } from "./BreadcrumbBar";
import { DirectoryTreePane } from "./DirectoryTreePane";
import { formatBytes } from "../utils/format";
import { FileIcon } from "./FileIcon";
import { FileContextMenu, type ContextMenuState } from "./FileContextMenu";
import {
  EMPTY_TYPE_AHEAD,
  resolveTypeAhead,
  type TypeAheadState,
} from "../utils/typeAhead";
import type { FileEntry } from "../types";

type SortKey = "name" | "size" | "permissions" | "modified";
type SortDir = "asc" | "desc";

interface FileExplorerPanelProps {
  title: string;
  path: string;
  entries: FileEntry[];
  loading: boolean;
  error: string | null;
  onDismissError?: () => void;
  isRemote: boolean;
  disabled?: boolean;
  onNavigate: (path: string) => void;
  onFetchSubdirs: (path: string) => Promise<FileEntry[]>;
  onParentDir: () => void;
  onRefresh: () => void;
  onNewFolder: () => void;
  onNewFile: () => void;
  onRename: (entry: FileEntry) => void;
  onDelete: (entries: FileEntry[]) => void;
  onProperties: (entries: FileEntry[]) => void;
  onTransfer?: (entries: FileEntry[]) => void;
  onMove?: (entries: FileEntry[]) => void;
  onDropFromOpposite?: (entries: FileEntry[]) => void;
  onEditInline?: (entry: FileEntry) => void;
  onOpenExternal?: (entry: FileEntry) => void;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onGoBack?: () => void;
  onGoForward?: () => void;
}

function isEntryHidden(entry: FileEntry): boolean {
  return Boolean(entry.is_hidden || entry.name.startsWith("."));
}

function formatModified(raw: string | null): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString(undefined, {
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function FileExplorerPanel({
  title,
  path,
  entries,
  loading,
  error,
  onDismissError,
  isRemote,
  disabled = false,
  onNavigate,
  onFetchSubdirs,
  onParentDir,
  onRefresh,
  onNewFolder,
  onNewFile,
  onRename,
  onDelete,
  onProperties,
  onTransfer,
  onMove,
  onDropFromOpposite,
  onEditInline,
  onOpenExternal,
  canGoBack = false,
  canGoForward = false,
  onGoBack,
  onGoForward,
}: FileExplorerPanelProps) {
  const { t } = useTranslation();

  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [showTree, setShowTree] = useState(true);
  const [showHidden, setShowHidden] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [anchorIndex, setAnchorIndex] = useState<number | null>(null);
  const [cursorIndex, setCursorIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [isDragOverPanel, setIsDragOverPanel] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [copiedPath, setCopiedPath] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const typeAheadRef = useRef<TypeAheadState>(EMPTY_TYPE_AHEAD);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Reset selection and quick filter when directory changes
  useEffect(() => {
    setSelectedPaths(new Set());
    setAnchorIndex(null);
    setCursorIndex(null);
    setContextMenu(null);
    setFilterQuery("");
    typeAheadRef.current = EMPTY_TYPE_AHEAD;
  }, [path]);

  const handleCopyCurrentPath = () => {
    if (!path) return;
    navigator.clipboard
      .writeText(path)
      .then(() => {
        setCopiedPath(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => setCopiedPath(false), 1500);
      })
      .catch(() => {});
  };

  const openFilterBar = () => {
    setShowFilter(true);
    window.setTimeout(() => {
      filterInputRef.current?.focus();
      filterInputRef.current?.select();
    }, 0);
  };

  const closeFilterBar = () => {
    setShowFilter(false);
    setFilterQuery("");
    sectionRef.current?.focus();
  };

  const visibleBaseEntries = useMemo(
    () => (showHidden ? entries : entries.filter((e) => !isEntryHidden(e))),
    [entries, showHidden]
  );

  const sortedEntries = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const copy = q
      ? visibleBaseEntries.filter((e) => e.name.toLowerCase().includes(q))
      : [...visibleBaseEntries];
    copy.sort((a, b) => {
      // Keep directories grouped first
      if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
      let cmp = 0;
      switch (sortKey) {
        case "name":
          cmp = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
          break;
        case "size":
          cmp = a.size - b.size;
          break;
        case "permissions":
          cmp = (a.permissions ?? "").localeCompare(b.permissions ?? "");
          break;
        case "modified":
          cmp = (a.modified ?? "").localeCompare(b.modified ?? "");
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [visibleBaseEntries, filterQuery, sortKey, sortDir]);

  const rowVirtualizer = useVirtualizer({
    count: sortedEntries.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 22,
    overscan: 20,
  });

  const selectedEntries = useMemo(
    () => sortedEntries.filter((e) => selectedPaths.has(e.path)),
    [sortedEntries, selectedPaths]
  );

  const selectedTotalBytes = useMemo(
    () => selectedEntries.reduce((acc, e) => acc + (e.is_dir ? 0 : e.size), 0),
    [selectedEntries]
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const handleRowClick = (e: React.MouseEvent, index: number, entry: FileEntry) => {
    if (e.shiftKey && anchorIndex !== null) {
      const start = Math.min(anchorIndex, index);
      const end = Math.max(anchorIndex, index);
      const next = new Set(e.ctrlKey || e.metaKey ? selectedPaths : []);
      for (let i = start; i <= end; i++) {
        next.add(sortedEntries[i].path);
      }
      setSelectedPaths(next);
      setCursorIndex(index);
    } else if (e.ctrlKey || e.metaKey) {
      const next = new Set(selectedPaths);
      if (next.has(entry.path)) next.delete(entry.path);
      else next.add(entry.path);
      setSelectedPaths(next);
      setAnchorIndex(index);
      setCursorIndex(index);
    } else {
      setSelectedPaths(new Set([entry.path]));
      setAnchorIndex(index);
      setCursorIndex(index);
    }
  };

  const handleRowContextMenu = (
    e: React.MouseEvent,
    index: number,
    entry: FileEntry
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedPaths.has(entry.path)) {
      setSelectedPaths(new Set([entry.path]));
      setAnchorIndex(index);
      setCursorIndex(index);
    }
    setContextMenu({ x: e.clientX, y: e.clientY, target: entry });
  };

  const handleEmptyContextMenu = (e: React.MouseEvent) => {
    if (disabled) return;
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, target: null });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
      e.preventDefault();
      e.stopPropagation();
      openFilterBar();
      return;
    }
    if (e.altKey && e.key === "ArrowLeft" && canGoBack && onGoBack) {
      e.preventDefault();
      onGoBack();
      return;
    }
    if (e.altKey && e.key === "ArrowRight" && canGoForward && onGoForward) {
      e.preventDefault();
      onGoForward();
      return;
    }

    const isTypingInInput =
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement;
    if (isTypingInInput) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setSelectedPaths(new Set(sortedEntries.map((item) => item.path)));
      if (sortedEntries.length > 0 && cursorIndex === null) {
        setCursorIndex(0);
        setAnchorIndex(0);
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.code === "Space" || e.key === " ")) {
      e.preventDefault();
      if (sortedEntries.length === 0) return;
      const idx = Math.min(
        sortedEntries.length - 1,
        Math.max(0, cursorIndex ?? anchorIndex ?? 0)
      );
      const target = sortedEntries[idx];
      setSelectedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(target.path)) next.delete(target.path);
        else next.add(target.path);
        return next;
      });
      setCursorIndex(idx);
      setAnchorIndex(idx);
      rowVirtualizer.scrollToIndex(idx);
      return;
    }
    if (e.key === "F5") {
      e.preventDefault();
      onRefresh();
      return;
    }
    if (e.key === "F6") {
      e.preventDefault();
      if (onMove && selectedEntries.length > 0) {
        onMove(selectedEntries);
      }
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      onParentDir();
      return;
    }
    if (e.key === "F2" && selectedEntries.length === 1) {
      e.preventDefault();
      onRename(selectedEntries[0]);
      return;
    }
    if (e.key === "Delete" && selectedEntries.length > 0) {
      e.preventDefault();
      onDelete(selectedEntries);
      return;
    }
    if (e.altKey && e.key === "Enter" && selectedEntries.length > 0) {
      e.preventDefault();
      onProperties(selectedEntries);
      return;
    }
    if (e.key === "Enter" && !e.altKey && selectedEntries.length > 0) {
      e.preventDefault();
      if (selectedEntries.length === 1 && selectedEntries[0].is_dir) {
        onNavigate(selectedEntries[0].path);
      } else if (onTransfer) {
        onTransfer(selectedEntries);
      }
      return;
    }
    if (
      (e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Home" ||
        e.key === "End") &&
      sortedEntries.length > 0
    ) {
      e.preventDefault();
      let nextIdx: number;
      if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = sortedEntries.length - 1;
      } else {
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const baseIdx =
          cursorIndex ?? anchorIndex ?? (delta > 0 ? -1 : sortedEntries.length);
        nextIdx = Math.max(0, Math.min(sortedEntries.length - 1, baseIdx + delta));
      }

      if (e.shiftKey) {
        const anchor = anchorIndex ?? cursorIndex ?? nextIdx;
        const start = Math.min(anchor, nextIdx);
        const end = Math.max(anchor, nextIdx);
        const next = new Set(e.ctrlKey || e.metaKey ? selectedPaths : []);
        for (let i = start; i <= end; i++) {
          next.add(sortedEntries[i].path);
        }
        setSelectedPaths(next);
        setAnchorIndex(anchor);
        setCursorIndex(nextIdx);
      } else if (e.ctrlKey || e.metaKey) {
        setCursorIndex(nextIdx);
      } else {
        setSelectedPaths(new Set([sortedEntries[nextIdx].path]));
        setAnchorIndex(nextIdx);
        setCursorIndex(nextIdx);
      }
      rowVirtualizer.scrollToIndex(nextIdx);
      typeAheadRef.current = EMPTY_TYPE_AHEAD;
      return;
    }

    // Type-ahead navigation on printable characters
    if (
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      sortedEntries.length > 0
    ) {
      const { nextIndex, nextState } = resolveTypeAhead(
        sortedEntries.map((item) => item.name),
        cursorIndex ?? anchorIndex,
        e.key,
        typeAheadRef.current
      );
      typeAheadRef.current = nextState;
      if (nextIndex !== null) {
        e.preventDefault();
        setSelectedPaths(new Set([sortedEntries[nextIndex].path]));
        setAnchorIndex(nextIndex);
        setCursorIndex(nextIndex);
        rowVirtualizer.scrollToIndex(nextIndex);
      }
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 opacity-30" />;
    return sortDir === "asc" ? (
      <ChevronUp className="w-3 h-3 text-indigo-500" />
    ) : (
      <ChevronDown className="w-3 h-3 text-indigo-500" />
    );
  };

  const handlePanelDragOver = (e: React.DragEvent) => {
    if (disabled || !onDropFromOpposite) return;
    if (e.dataTransfer.types.includes("application/x-cd-transfer")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setIsDragOverPanel(true);
    }
  };

  const handlePanelDrop = (e: React.DragEvent) => {
    setIsDragOverPanel(false);
    if (disabled || !onDropFromOpposite) return;
    const raw = e.dataTransfer.getData("application/x-cd-transfer");
    if (!raw) return;
    e.preventDefault();
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== "object" ||
        !("source" in parsed) ||
        !("entries" in parsed) ||
        !Array.isArray((parsed as { entries: unknown }).entries)
      ) {
        return;
      }
      const { source, entries } = parsed as { source: unknown; entries: unknown[] };
      const expectedSource = isRemote ? "local" : "remote";
      const validEntries = entries.filter(
        (entry): entry is FileEntry =>
          !!entry &&
          typeof entry === "object" &&
          typeof (entry as FileEntry).name === "string" &&
          typeof (entry as FileEntry).path === "string" &&
          typeof (entry as FileEntry).is_dir === "boolean"
      );
      if (source === expectedSource && validEntries.length > 0) {
        onDropFromOpposite(validEntries);
      }
    } catch {
      // ignore invalid payload
    }
  };

  return (
    <section
      ref={sectionRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onDragOver={handlePanelDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragOverPanel(false);
        }
      }}
      onDrop={handlePanelDrop}
      className={`h-full w-full min-w-0 flex flex-col bg-white dark:bg-zinc-950 focus:outline-none relative ${
        isDragOverPanel ? "ring-2 ring-inset ring-indigo-500" : ""
      }`}
    >
      {/* Header & Breadcrumb Bar */}
      <div className="px-2.5 py-1.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex items-center gap-1 shrink-0">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 shrink-0 mr-0.5">
          {title}
        </span>

        {onGoBack && onGoForward && (
          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={disabled || !canGoBack}
              title={t("workspace.nav_back")}
              onClick={onGoBack}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={disabled || !canGoForward}
              title={t("workspace.nav_forward")}
              onClick={onGoForward}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer shrink-0"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <BreadcrumbBar
          path={path}
          isLocal={!isRemote}
          disabled={disabled}
          onNavigate={onNavigate}
        />

        <button
          type="button"
          disabled={disabled || !path}
          title={copiedPath ? t("workspace.path_copied") : t("workspace.ctx_copy_path")}
          onClick={handleCopyCurrentPath}
          className={`p-1 rounded cursor-pointer shrink-0 transition-colors disabled:opacity-40 ${
            copiedPath
              ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
              : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
          }`}
        >
          {copiedPath ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          disabled={disabled}
          title={t("workspace.quick_filter_tooltip")}
          onClick={() => (showFilter ? closeFilterBar() : openFilterBar())}
          className={`p-1 rounded cursor-pointer shrink-0 transition-colors disabled:opacity-40 ${
            showFilter || filterQuery
              ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400"
              : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
          }`}
        >
          <Search className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={t("workspace.toggle_tree")}
          onClick={() => setShowTree((v) => !v)}
          className={`p-1 rounded cursor-pointer shrink-0 transition-colors ${
            showTree
              ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400"
              : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
          }`}
        >
          <FolderTree className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={showHidden ? t("workspace.hide_hidden") : t("workspace.show_hidden")}
          onClick={() => setShowHidden((v) => !v)}
          className={`p-1 rounded cursor-pointer shrink-0 transition-colors ${
            showHidden
              ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400"
              : "hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
          }`}
        >
          {showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          disabled={disabled}
          title={t("workspace.parent_dir")}
          onClick={onParentDir}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled}
          title={t("workspace.new_file")}
          onClick={onNewFile}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <FilePlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled}
          title={t("workspace.new_folder")}
          onClick={onNewFolder}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <FolderPlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled}
          title={t("workspace.refresh")}
          onClick={onRefresh}
          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Tree + File List Area */}
      <div className="flex-1 min-h-0 flex flex-col">
        <PanelGroup direction="vertical">
          {showTree && (
            <>
              <Panel id={isRemote ? "remote-tree" : "local-tree"} order={1} defaultSize={30} minSize={12}>
                <DirectoryTreePane
                  currentPath={path}
                  currentEntries={entries}
                  isRemote={isRemote}
                  showHidden={showHidden}
                  disabled={disabled}
                  onNavigate={onNavigate}
                  onFetchSubdirs={onFetchSubdirs}
                />
              </Panel>
              <PanelResizeHandle className="h-1 bg-zinc-200 dark:bg-zinc-800 hover:bg-indigo-500/70 active:bg-indigo-500 transition-colors cursor-row-resize" />
            </>
          )}

          <Panel id={isRemote ? "remote-list" : "local-list"} order={2} defaultSize={70} minSize={25}>
            <div className="h-full w-full flex flex-col">
              {/* Quick Filter Bar (Ctrl+F) */}
              {showFilter && (
                <div className="px-2.5 py-1 border-b border-zinc-200 dark:border-zinc-800 bg-indigo-50/40 dark:bg-indigo-950/20 flex items-center gap-1.5 shrink-0">
                  <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <input
                    ref={filterInputRef}
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        closeFilterBar();
                      }
                    }}
                    placeholder={t("workspace.filter_placeholder")}
                    className="flex-1 min-w-0 bg-transparent text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none"
                  />
                  {filterQuery.trim() && (
                    <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                      {sortedEntries.length}/{visibleBaseEntries.length}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={closeFilterBar}
                    title={t("app.close")}
                    className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Column Headers */}
              <div className="grid grid-cols-[1fr_76px_88px_116px] items-center px-3 py-1 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 text-[11px] font-medium text-zinc-500 shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => toggleSort("name")}
                  className="flex items-center gap-1 text-left hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {t("workspace.col_name")}
                  {renderSortIcon("name")}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort("size")}
                  className="flex items-center justify-end gap-1 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {t("workspace.col_size")}
                  {renderSortIcon("size")}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort("permissions")}
                  className="flex items-center gap-1 pl-2 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {t("workspace.col_perms")}
                  {renderSortIcon("permissions")}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort("modified")}
                  className="flex items-center justify-end gap-1 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {t("workspace.col_modified")}
                  {renderSortIcon("modified")}
                </button>
              </div>

              {/* Virtualized File List */}
              <div
                ref={scrollRef}
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setSelectedPaths(new Set());
                    setAnchorIndex(null);
                    setCursorIndex(null);
                  }
                }}
                onContextMenu={handleEmptyContextMenu}
                className="flex-1 min-h-0 overflow-y-auto relative"
              >
                {error && (
                  <div className="m-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="flex-1 break-all">{error}</span>
                    {onDismissError && (
                      <button
                        type="button"
                        onClick={onDismissError}
                        aria-label={t("app.close")}
                        className="p-0.5 rounded hover:bg-red-200/60 dark:hover:bg-red-900/60 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {loading ? (
                  <div className="h-full flex items-center justify-center text-xs text-zinc-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                ) : sortedEntries.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-zinc-400">
                    {t("workspace.empty_dir")}
                  </div>
                ) : (
                  <div
                    style={{
                      height: `${rowVirtualizer.getTotalSize()}px`,
                      width: "100%",
                      position: "relative",
                    }}
                  >
                    {rowVirtualizer.getVirtualItems().map((vRow) => {
                      const entry = sortedEntries[vRow.index];
                      const isSelected = selectedPaths.has(entry.path);
                      const isFocused = cursorIndex === vRow.index;

                      return (
                        <div
                          key={entry.path}
                          draggable={!disabled}
                          onDragStart={(e) => {
                            const itemsToDrag = selectedPaths.has(entry.path)
                              ? selectedEntries
                              : [entry];
                            e.dataTransfer.setData(
                              "application/x-cd-transfer",
                              JSON.stringify({
                                source: isRemote ? "remote" : "local",
                                entries: itemsToDrag,
                              })
                            );
                            e.dataTransfer.effectAllowed = "copy";
                          }}
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            height: `${vRow.size}px`,
                            transform: `translateY(${vRow.start}px)`,
                          }}
                          onClick={(e) => handleRowClick(e, vRow.index, entry)}
                          onDoubleClick={() => {
                            if (entry.is_dir) {
                              onNavigate(entry.path);
                            } else if (isRemote && onEditInline) {
                              onEditInline(entry);
                            }
                          }}
                          onContextMenu={(e) => handleRowContextMenu(e, vRow.index, entry)}
                          className={`grid grid-cols-[1fr_76px_88px_116px] items-center px-3 text-xs cursor-default select-none border-b border-zinc-100/70 dark:border-zinc-900/70 ${
                            isSelected
                              ? "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-950 dark:text-indigo-50"
                              : "hover:bg-zinc-100/80 dark:hover:bg-zinc-900/70 text-zinc-800 dark:text-zinc-200"
                          } ${
                            isFocused
                              ? "ring-1 ring-inset ring-indigo-500/70 dark:ring-indigo-400/70"
                              : ""
                          }`}
                        >
                          <div
                            className={`flex items-center gap-2 min-w-0 pr-2 ${
                              isEntryHidden(entry) ? "opacity-65" : ""
                            }`}
                          >
                            <FileIcon entry={entry} />
                            <span className="truncate">{entry.name}</span>
                          </div>
                          <div className="text-right font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                            {entry.is_dir ? "—" : formatBytes(entry.size)}
                          </div>
                          <div className="pl-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {entry.permissions ?? "—"}
                          </div>
                          <div className="text-right font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {formatModified(entry.modified)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </Panel>
        </PanelGroup>
      </div>

      {/* Panel Footer Status */}
      <div className="h-6 px-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex items-center justify-between text-[11px] text-zinc-500 shrink-0 select-none">
        <span>{t("workspace.items_count", { count: sortedEntries.length })}</span>
        {selectedEntries.length > 0 && (
          <span className="font-medium text-indigo-600 dark:text-indigo-400">
            {t("workspace.selected_count", { count: selectedEntries.length })}
            {selectedTotalBytes > 0 ? ` (${formatBytes(selectedTotalBytes)})` : ""}
          </span>
        )}
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <FileContextMenu
          menu={contextMenu}
          selectedEntries={selectedEntries}
          isRemote={isRemote}
          currentPath={path}
          onClose={() => setContextMenu(null)}
          onOpenFolder={(entry) => onNavigate(entry.path)}
          onNewFolder={onNewFolder}
          onNewFile={onNewFile}
          onRename={onRename}
          onDelete={onDelete}
          onProperties={onProperties}
          onCopyPath={(p) => navigator.clipboard.writeText(p).catch(() => {})}
          onRefresh={onRefresh}
          onSelectAll={() =>
            setSelectedPaths(new Set(sortedEntries.map((item) => item.path)))
          }
          onTransfer={onTransfer}
          onMove={onMove}
          onEditInline={onEditInline}
          onOpenExternal={onOpenExternal}
        />
      )}

      {isDragOverPanel && (
        <div className="pointer-events-none absolute inset-0 z-20 bg-indigo-500/10 flex items-center justify-center">
          <div className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-medium shadow-lg">
            {isRemote ? t("workspace.drop_to_upload") : t("workspace.drop_to_download")}
          </div>
        </div>
      )}
    </section>
  );
}
