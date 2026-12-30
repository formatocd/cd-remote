import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  CopyPlus,
  Folder as FolderIcon,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Pencil,
  Trash2,
  FolderTree,
  Search,
  Play,
  X,
} from "lucide-react";
import { api } from "../services/tauri";
import { useAppStore } from "../store/useAppStore";
import { ConfirmActionModal } from "./FileActionModals";
import { CustomSelect } from "./CustomSelect";
import { IconColorPicker, resolveIconColor } from "./IconColorPicker";
import { TerminalSolidIcon } from "./TerminalSolidIcon";
import { isTerminalProtocol } from "../utils/protocols";
import type { Folder, Protocol, Session, SessionKind } from "../types";

interface SidebarProps {
  onNewSession: (folderId: string | null, kind: SessionKind) => void;
  onEditSession: (session: Session) => void;
  onDuplicateSession: (session: Session) => void;
}

type DragPayload =
  | { kind: "folder" | "session"; id: string; label: string }
  | { kind: "multi"; folderIds: string[]; sessionIds: string[]; label: string };

type DropIndicator =
  | { type: "root" }
  | { type: "folder-inside"; folderId: string }
  | { type: "folder-edge"; folderId: string; position: "before" | "after" }
  | { type: "session-edge"; sessionId: string; position: "before" | "after" }
  | null;

type SelectedKey = `folder:${string}` | `session:${string}`;

type SidebarContextMenu =
  | { x: number; y: number; kind: "session"; session: Session }
  | { x: number; y: number; kind: "folder"; folder: Folder }
  | { x: number; y: number; kind: "multi" }
  | { x: number; y: number; kind: "empty" };

type TreeRow =
  | {
      type: "folder";
      key: SelectedKey;
      folder: Folder;
      depth: number;
      hasChildren: boolean;
      isOpen: boolean;
      activeCount: number;
    }
  | {
      type: "session";
      key: SelectedKey;
      session: Session;
      depth: number;
      openCount: number;
      isActiveTab: boolean;
    };

const PROTOCOL_BADGE: Record<Protocol, string> = {
  ftp: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  ftps_explicit: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  ftps_implicit: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  sftp: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  ssh: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
  local_shell: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
};

const PROTOCOL_LABEL: Record<Protocol, string> = {
  ftp: "FTP",
  ftps_explicit: "FTPS",
  ftps_implicit: "FTPS-I",
  sftp: "SFTP",
  ssh: "SSH",
  local_shell: "LOCAL",
};

function sameDropIndicator(a: DropIndicator, b: DropIndicator): boolean {
  if (a === b) return true;
  if (!a || !b || a.type !== b.type) return false;
  switch (a.type) {
    case "root":
      return true;
    case "folder-inside":
      return b.type === "folder-inside" && a.folderId === b.folderId;
    case "folder-edge":
      return (
        b.type === "folder-edge" &&
        a.folderId === b.folderId &&
        a.position === b.position
      );
    case "session-edge":
      return (
        b.type === "session-edge" &&
        a.sessionId === b.sessionId &&
        a.position === b.position
      );
  }
}

export function Sidebar({
  onNewSession,
  onEditSession,
  onDuplicateSession,
}: SidebarProps) {
  const { t } = useTranslation();
  const {
    folders,
    sessions,
    credentials,
    tabs,
    activeTabId,
    refreshVaultData,
    openSessionTab,
  } = useAppStore(
    useShallow((s) => ({
      folders: s.folders,
      sessions: s.sessions,
      credentials: s.credentials,
      tabs: s.tabs,
      activeTabId: s.activeTabId,
      refreshVaultData: s.refreshVaultData,
      openSessionTab: s.openSessionTab,
    }))
  );

  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selectedKeys, setSelectedKeys] = useState<Set<SelectedKey>>(new Set());
  const [anchorKey, setAnchorKey] = useState<SelectedKey | null>(null);
  const [creatingFolderParent, setCreatingFolderParent] = useState<string | null | undefined>(
    undefined
  );
  const [folderNameInput, setFolderNameInput] = useState("");
  const [folderColorInput, setFolderColorInput] = useState<string | null>(null);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState("");
  const [draggingPayload, setDraggingPayload] = useState<DragPayload | null>(null);
  const [dragGhostPos, setDragGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropIndicator>(null);
  const [moveModalState, setMoveModalState] = useState<{
    folderIds: string[];
    sessionIds: string[];
    targetFolderId: string;
  } | null>(null);

  const suppressClickRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const scrollParentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const validKeys = new Set<SelectedKey>([
      ...folders.map((f): SelectedKey => `folder:${f.id}`),
      ...sessions.map((s): SelectedKey => `session:${s.id}`),
    ]);
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<SelectedKey>();
      for (const k of prev) {
        if (validKeys.has(k)) next.add(k);
        else changed = true;
      }
      return changed ? next : prev;
    });
    setAnchorKey((prev) => (prev && validKeys.has(prev) ? prev : null));
  }, [folders, sessions]);

  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "folder"; item: Folder }
    | { kind: "session"; item: Session }
    | { kind: "multi"; folders: Folder[]; sessions: Session[] }
    | null
  >(null);
  const [deleteFolderChildren, setDeleteFolderChildren] = useState(false);
  const [contextMenu, setContextMenu] = useState<SidebarContextMenu | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [contextMenu]);

  // --- O(N) Precomputed Indexes ---
  const folderById = useMemo(() => {
    const map = new Map<string, Folder>();
    for (const f of folders) map.set(f.id, f);
    return map;
  }, [folders]);

  const foldersByParent = useMemo(() => {
    const map = new Map<string | null, Folder[]>();
    for (const f of folders) {
      const parentKey = f.parent_id && folderById.has(f.parent_id) ? f.parent_id : null;
      const list = map.get(parentKey);
      if (list) list.push(f);
      else map.set(parentKey, [f]);
    }
    return map;
  }, [folders, folderById]);

  const sessionsByFolder = useMemo(() => {
    const map = new Map<string | null, Session[]>();
    for (const s of sessions) {
      const folderKey = s.folder_id && folderById.has(s.folder_id) ? s.folder_id : null;
      const list = map.get(folderKey);
      if (list) list.push(s);
      else map.set(folderKey, [s]);
    }
    return map;
  }, [sessions, folderById]);

  const credentialUsernameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of credentials) {
      if (c.username) map.set(c.id, c.username.toLowerCase());
    }
    return map;
  }, [credentials]);

  const folderPathById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of folders) {
      const parts: string[] = [];
      let curr: Folder | undefined = f;
      const seen = new Set<string>();
      while (curr && !seen.has(curr.id)) {
        seen.add(curr.id);
        parts.push(curr.name);
        curr = curr.parent_id ? folderById.get(curr.parent_id) : undefined;
      }
      parts.reverse();
      map.set(f.id, parts.join(" / ").toLowerCase());
    }
    return map;
  }, [folders, folderById]);

  // --- Active / Open Session Indicators ---
  const { openCountBySessionId, activeSessionId } = useMemo(() => {
    const counts = new Map<string, number>();
    let activeSid: string | null = null;
    for (const tab of tabs) {
      const sid = tab.session.id;
      counts.set(sid, (counts.get(sid) ?? 0) + 1);
      if (tab.tabId === activeTabId) {
        activeSid = sid;
      }
    }
    return { openCountBySessionId: counts, activeSessionId: activeSid };
  }, [tabs, activeTabId]);

  const activeCountByFolderId = useMemo(() => {
    const map = new Map<string, number>();
    if (openCountBySessionId.size === 0) return map;
    for (const s of sessions) {
      const count = openCountBySessionId.get(s.id) ?? 0;
      if (count === 0) continue;
      let fid = s.folder_id;
      const seen = new Set<string>();
      while (fid && !seen.has(fid)) {
        seen.add(fid);
        map.set(fid, (map.get(fid) ?? 0) + count);
        fid = folderById.get(fid)?.parent_id ?? null;
      }
    }
    return map;
  }, [sessions, openCountBySessionId, folderById]);

  // --- Hierarchical Search ---
  const normalizedSearch = search.trim().toLowerCase();

  const { visibleRows, matchedSessionCount } = useMemo(() => {
    if (!normalizedSearch) {
      const rows: TreeRow[] = [];
      const visit = (parentId: string | null, depth: number) => {
        const childFolders = foldersByParent.get(parentId) ?? [];
        const childSessions = sessionsByFolder.get(parentId) ?? [];
        for (const folder of childFolders) {
          const hasChildren =
            (foldersByParent.get(folder.id)?.length ?? 0) > 0 ||
            (sessionsByFolder.get(folder.id)?.length ?? 0) > 0;
          const isOpen = expanded[folder.id] ?? true;
          rows.push({
            type: "folder",
            key: `folder:${folder.id}`,
            folder,
            depth,
            hasChildren,
            isOpen,
            activeCount: activeCountByFolderId.get(folder.id) ?? 0,
          });
          if (isOpen && hasChildren) {
            visit(folder.id, depth + 1);
          }
        }
        for (const session of childSessions) {
          rows.push({
            type: "session",
            key: `session:${session.id}`,
            session,
            depth,
            openCount: openCountBySessionId.get(session.id) ?? 0,
            isActiveTab: activeSessionId === session.id,
          });
        }
      };
      visit(null, 0);
      return { visibleRows: rows, matchedSessionCount: sessions.length };
    }

    const matchingFolderIds = new Set<string>();
    const directMatchingFolderIds = new Set<string>();
    const matchingSessionIds = new Set<string>();

    const markAncestors = (folderId: string | null) => {
      let curr = folderId;
      const seen = new Set<string>();
      while (curr && !seen.has(curr)) {
        seen.add(curr);
        matchingFolderIds.add(curr);
        curr = folderById.get(curr)?.parent_id ?? null;
      }
    };

    for (const f of folders) {
      if (f.name.toLowerCase().includes(normalizedSearch)) {
        directMatchingFolderIds.add(f.id);
        markAncestors(f.id);
      }
    }

    for (const s of sessions) {
      const username = s.credential_id
        ? credentialUsernameById.get(s.credential_id) ?? ""
        : "";
      const folderPath = s.folder_id ? folderPathById.get(s.folder_id) ?? "" : "";
      const protoLabel = PROTOCOL_LABEL[s.protocol].toLowerCase();

      const matches =
        s.name.toLowerCase().includes(normalizedSearch) ||
        s.host.toLowerCase().includes(normalizedSearch) ||
        username.includes(normalizedSearch) ||
        s.protocol.toLowerCase().includes(normalizedSearch) ||
        protoLabel.includes(normalizedSearch) ||
        folderPath.includes(normalizedSearch);

      if (matches) {
        matchingSessionIds.add(s.id);
        markAncestors(s.folder_id);
      }
    }

    const rows: TreeRow[] = [];
    const visitFiltered = (
      parentId: string | null,
      depth: number,
      ancestorMatched: boolean
    ) => {
      const childFolders = foldersByParent.get(parentId) ?? [];
      const childSessions = sessionsByFolder.get(parentId) ?? [];
      for (const folder of childFolders) {
        const directMatch = directMatchingFolderIds.has(folder.id);
        if (!ancestorMatched && !matchingFolderIds.has(folder.id)) continue;
        const subAncestorMatched = ancestorMatched || directMatch;
        const hasVisibleChildren =
          (foldersByParent.get(folder.id) ?? []).some(
            (cf) => subAncestorMatched || matchingFolderIds.has(cf.id)
          ) ||
          (sessionsByFolder.get(folder.id) ?? []).some(
            (cs) => subAncestorMatched || matchingSessionIds.has(cs.id)
          );
        rows.push({
          type: "folder",
          key: `folder:${folder.id}`,
          folder,
          depth,
          hasChildren: hasVisibleChildren,
          isOpen: true,
          activeCount: activeCountByFolderId.get(folder.id) ?? 0,
        });
        if (hasVisibleChildren) {
          visitFiltered(folder.id, depth + 1, subAncestorMatched);
        }
      }
      for (const session of childSessions) {
        if (!ancestorMatched && !matchingSessionIds.has(session.id)) continue;
        rows.push({
          type: "session",
          key: `session:${session.id}`,
          session,
          depth,
          openCount: openCountBySessionId.get(session.id) ?? 0,
          isActiveTab: activeSessionId === session.id,
        });
      }
    };

    visitFiltered(null, 0, false);
    const totalMatched = rows.reduce((acc, r) => acc + (r.type === "session" ? 1 : 0), 0);
    return { visibleRows: rows, matchedSessionCount: totalMatched };
  }, [
    normalizedSearch,
    folders,
    sessions,
    foldersByParent,
    sessionsByFolder,
    folderById,
    credentialUsernameById,
    folderPathById,
    expanded,
    openCountBySessionId,
    activeSessionId,
    activeCountByFolderId,
  ]);

  const visibleTreeKeys = useMemo(
    () => visibleRows.map((r) => r.key),
    [visibleRows]
  );

  const rowVirtualizer = useVirtualizer({
    count: visibleRows.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 28,
    overscan: 12,
  });

  const toggleFolder = useCallback((id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  }, []);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderNameInput.trim()) return;
    await api.createFolder({
      parent_id: creatingFolderParent ?? null,
      name: folderNameInput.trim(),
      icon_color: folderColorInput,
    });
    setCreatingFolderParent(undefined);
    setFolderNameInput("");
    setFolderColorInput(null);
    await refreshVaultData();
  };

  const handleRenameFolder = async (folder: Folder) => {
    if (!editingFolderName.trim()) {
      setEditingFolderId(null);
      return;
    }
    await api.updateFolder(folder.id, {
      parent_id: folder.parent_id,
      name: editingFolderName.trim(),
      sort_order: folder.sort_order,
      icon_color: folder.icon_color ?? null,
    });
    setEditingFolderId(null);
    await refreshVaultData();
  };

  const handleChangeFolderColor = async (folder: Folder, hex: string | null) => {
    await api.bulkUpdateIconColor([folder.id], [], hex);
    setContextMenu(null);
    await refreshVaultData();
  };

  const handleChangeSessionColor = async (session: Session, hex: string | null) => {
    await api.bulkUpdateIconColor([], [session.id], hex);
    setContextMenu(null);
    await refreshVaultData();
  };

  const handleChangeSelectedColor = async (
    targetFolders: Folder[],
    targetSessions: Session[],
    hex: string | null
  ) => {
    await api.bulkUpdateIconColor(
      targetFolders.map((f) => f.id),
      targetSessions.map((s) => s.id),
      hex
    );
    setContextMenu(null);
    await refreshVaultData();
  };

  const handleBulkCloneSessions = async (targetSessions: Session[]) => {
    if (targetSessions.length === 0) return;
    setContextMenu(null);
    await api.bulkCloneSessions(
      targetSessions.map((s) => s.id),
      t("session.copy_suffix")
    );
    await refreshVaultData();
  };

  const confirmMoveToFolder = async () => {
    if (!moveModalState) return;
    const { folderIds, sessionIds, targetFolderId } = moveModalState;
    setMoveModalState(null);
    try {
      await api.bulkMoveTreeItems(
        folderIds,
        sessionIds,
        targetFolderId ? targetFolderId : null
      );
      if (targetFolderId) {
        setExpanded((prev) => ({ ...prev, [targetFolderId]: true }));
      }
      await refreshVaultData();
    } catch (err) {
      console.error("Bulk move failed:", err);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    const cascade = deleteFolderChildren;
    setPendingDelete(null);
    setDeleteFolderChildren(false);
    if (target.kind === "folder") {
      await api.deleteFolder(target.item.id, cascade);
    } else if (target.kind === "session") {
      await api.deleteSession(target.item.id);
    } else {
      await api.bulkDeleteTreeItems(
        target.folders.map((f) => f.id),
        target.sessions.map((s) => s.id),
        cascade
      );
      setSelectedKeys(new Set());
      setAnchorKey(null);
    }
    await refreshVaultData();
  };

  const reorderSiblingList = (
    siblingIds: string[],
    draggedId: string,
    targetId: string,
    position: "before" | "after"
  ): string[] => {
    const filtered = siblingIds.filter((x) => x !== draggedId);
    const targetIdx = filtered.indexOf(targetId);
    if (targetIdx === -1) {
      filtered.push(draggedId);
      return filtered;
    }
    const insertIdx = position === "before" ? targetIdx : targetIdx + 1;
    filtered.splice(insertIdx, 0, draggedId);
    return filtered;
  };

  const commitTreeDrop = async (payload: DragPayload, indicator: DropIndicator) => {
    if (!indicator) return;
    try {
      if (payload.kind === "multi") {
        const targetFolderId =
          indicator.type === "folder-inside"
            ? indicator.folderId
            : indicator.type === "root"
              ? null
              : undefined;
        if (targetFolderId === undefined) return;
        await api.bulkMoveTreeItems(
          payload.folderIds,
          payload.sessionIds,
          targetFolderId
        );
        if (targetFolderId) {
          setExpanded((prev) => ({ ...prev, [targetFolderId]: true }));
        }
        await refreshVaultData();
        return;
      }

      if (indicator.type === "root") {
        if (payload.kind === "session") {
          const siblings = (sessionsByFolder.get(null) ?? [])
            .filter((s) => s.id !== payload.id)
            .map((s) => s.id);
          siblings.push(payload.id);
          await api.reorderTreeItems("session", null, siblings);
          await refreshVaultData();
        } else {
          const siblings = (foldersByParent.get(null) ?? [])
            .filter((f) => f.id !== payload.id)
            .map((f) => f.id);
          siblings.push(payload.id);
          await api.reorderTreeItems("folder", null, siblings);
          await refreshVaultData();
        }
        return;
      }

      if (indicator.type === "session-edge" && payload.kind === "session") {
        const targetSession = sessions.find((s) => s.id === indicator.sessionId);
        if (!targetSession || payload.id === targetSession.id) return;
        const siblingIds = (sessionsByFolder.get(targetSession.folder_id) ?? []).map(
          (s) => s.id
        );
        const nextOrder = reorderSiblingList(
          siblingIds,
          payload.id,
          targetSession.id,
          indicator.position
        );
        await api.reorderTreeItems("session", targetSession.folder_id, nextOrder);
        await refreshVaultData();
        return;
      }

      if (indicator.type === "folder-edge" && payload.kind === "folder") {
        const targetFolder = folderById.get(indicator.folderId);
        if (!targetFolder || payload.id === targetFolder.id) return;
        const siblingIds = (foldersByParent.get(targetFolder.parent_id) ?? []).map(
          (f) => f.id
        );
        const nextOrder = reorderSiblingList(
          siblingIds,
          payload.id,
          targetFolder.id,
          indicator.position
        );
        await api.reorderTreeItems("folder", targetFolder.parent_id, nextOrder);
        await refreshVaultData();
        return;
      }

      if (indicator.type === "folder-inside") {
        const targetFolderId = indicator.folderId;
        if (payload.kind === "session") {
          const siblings = (sessionsByFolder.get(targetFolderId) ?? [])
            .filter((s) => s.id !== payload.id)
            .map((s) => s.id);
          siblings.push(payload.id);
          await api.reorderTreeItems("session", targetFolderId, siblings);
          setExpanded((prev) => ({ ...prev, [targetFolderId]: true }));
          await refreshVaultData();
        } else {
          if (payload.id === targetFolderId) return;
          const siblings = (foldersByParent.get(targetFolderId) ?? [])
            .filter((f) => f.id !== payload.id)
            .map((f) => f.id);
          siblings.push(payload.id);
          await api.reorderTreeItems("folder", targetFolderId, siblings);
          setExpanded((prev) => ({ ...prev, [targetFolderId]: true }));
          await refreshVaultData();
        }
      }
    } catch (err) {
      console.error("Tree drop failed:", err);
    }
  };

  const selectedFolders = useMemo(
    () => folders.filter((f) => selectedKeys.has(`folder:${f.id}`)),
    [folders, selectedKeys]
  );
  const selectedSessions = useMemo(
    () => sessions.filter((s) => selectedKeys.has(`session:${s.id}`)),
    [sessions, selectedKeys]
  );
  const selectedFolderId =
    selectedFolders.length === 1 && selectedSessions.length === 0
      ? selectedFolders[0].id
      : null;

  const startPointerDrag = (e: React.PointerEvent, singleItem: { kind: "folder" | "session"; id: string; label: string }) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest("input, button")) return;

    const itemKey: SelectedKey = `${singleItem.kind}:${singleItem.id}`;
    const isMultiDrag = selectedKeys.has(itemKey) && selectedKeys.size > 1;
    const payload: DragPayload = isMultiDrag
      ? {
          kind: "multi",
          folderIds: selectedFolders.map((f) => f.id),
          sessionIds: selectedSessions.map((s) => s.id),
          label: t("workspace.selected_count", {
            count: selectedFolders.length + selectedSessions.length,
          }),
        }
      : singleItem;

    const startX = e.clientX;
    const startY = e.clientY;
    let active = false;
    let latestIndicator: DropIndicator = null;
    let rafId: number | null = null;
    let pendingX = startX;
    let pendingY = startY;

    const computeIndicator = (clientX: number, clientY: number): DropIndicator => {
      const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
      if (!el) return null;

      const row = el.closest("[data-tree-kind]") as HTMLElement | null;
      if (row) {
        const targetKind = row.dataset.treeKind;
        const targetId = row.dataset.treeId;
        if (payload.kind === "multi") {
          if (targetKind === "folder" && targetId) {
            if (payload.folderIds.includes(targetId)) return null;
            return { type: "folder-inside", folderId: targetId };
          }
          if (el.closest("[data-tree-root='true']")) {
            return { type: "root" };
          }
          return null;
        }
        if (targetKind === "session" && targetId) {
          if (payload.kind !== "session" || payload.id === targetId) return null;
          const rect = row.getBoundingClientRect();
          const position: "before" | "after" =
            clientY - rect.top < rect.height / 2 ? "before" : "after";
          return { type: "session-edge", sessionId: targetId, position };
        }
        if (targetKind === "folder" && targetId) {
          if (payload.kind === "folder" && payload.id === targetId) return null;
          if (payload.kind === "folder") {
            const rect = row.getBoundingClientRect();
            const relY = (clientY - rect.top) / rect.height;
            if (relY < 0.25) {
              return { type: "folder-edge", folderId: targetId, position: "before" };
            }
            if (relY > 0.75) {
              return { type: "folder-edge", folderId: targetId, position: "after" };
            }
          }
          return { type: "folder-inside", folderId: targetId };
        }
      }

      if (el.closest("[data-tree-root='true']")) {
        return { type: "root" };
      }
      return null;
    };

    const flushMove = () => {
      rafId = null;
      setDragGhostPos({ x: pendingX, y: pendingY });
      const nextInd = computeIndicator(pendingX, pendingY);
      if (!sameDropIndicator(latestIndicator, nextInd)) {
        latestIndicator = nextInd;
        setDropIndicator(nextInd);
      }
    };

    const onMove = (moveEv: PointerEvent) => {
      pendingX = moveEv.clientX;
      pendingY = moveEv.clientY;
      if (!active) {
        if (Math.hypot(pendingX - startX, pendingY - startY) < 5) {
          return;
        }
        active = true;
        setDraggingPayload(payload);
      }
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flushMove);
      }
    };

    const cleanup = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (dragCleanupRef.current === cleanup) {
        dragCleanupRef.current = null;
      }
    };

    const onUp = () => {
      cleanup();
      if (active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 50);
        const indicatorToApply = latestIndicator;
        setDraggingPayload(null);
        setDragGhostPos(null);
        setDropIndicator(null);
        void commitTreeDrop(payload, indicatorToApply);
      }
    };

    dragCleanupRef.current?.();
    dragCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const commonSelectedColor = useMemo<string | null>(() => {
    const colors = [
      ...selectedFolders.map((f) =>
        resolveIconColor(f.icon_color, "#f59e0b").toLowerCase()
      ),
      ...selectedSessions.map((s) =>
        resolveIconColor(
          s.icon_color,
          s.protocol === "local_shell"
            ? "#10b981"
            : s.protocol === "ssh"
              ? "#a855f7"
              : "#38bdf8"
        ).toLowerCase()
      ),
    ];
    if (colors.length === 0) return null;
    const first = colors[0];
    return colors.every((c) => c === first) ? first : null;
  }, [selectedFolders, selectedSessions]);

  const handleTreeItemClick = (e: React.MouseEvent, key: SelectedKey) => {
    e.stopPropagation();
    if (suppressClickRef.current) return;
    if (e.shiftKey && anchorKey) {
      const anchorIdx = visibleTreeKeys.indexOf(anchorKey);
      const targetIdx = visibleTreeKeys.indexOf(key);
      if (anchorIdx !== -1 && targetIdx !== -1) {
        const start = Math.min(anchorIdx, targetIdx);
        const end = Math.max(anchorIdx, targetIdx);
        const next = new Set<SelectedKey>(e.ctrlKey || e.metaKey ? selectedKeys : []);
        for (let i = start; i <= end; i++) {
          next.add(visibleTreeKeys[i]);
        }
        setSelectedKeys(next);
        return;
      }
    }
    if (e.ctrlKey || e.metaKey) {
      const next = new Set(selectedKeys);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      setSelectedKeys(next);
      setAnchorKey(key);
      return;
    }
    setSelectedKeys(new Set([key]));
    setAnchorKey(key);
  };

  // Destination options for "Move to folder..." modal (excluding selected folders & their descendants)
  const moveDestinationOptions = useMemo(() => {
    if (!moveModalState) return [];
    const excluded = new Set<string>(moveModalState.folderIds);
    const addDescendants = (parentId: string) => {
      for (const child of foldersByParent.get(parentId) ?? []) {
        if (!excluded.has(child.id)) {
          excluded.add(child.id);
          addDescendants(child.id);
        }
      }
    };
    for (const fid of moveModalState.folderIds) {
      addDescendants(fid);
    }

    const opts: Array<{ value: string; label: string }> = [
      { value: "", label: t("session.folder_root") },
    ];
    const visit = (parentId: string | null, depth: number) => {
      for (const f of foldersByParent.get(parentId) ?? []) {
        if (excluded.has(f.id)) continue;
        const prefix = depth > 0 ? `${"— ".repeat(depth)}` : "";
        opts.push({ value: f.id, label: `${prefix}${f.name}` });
        visit(f.id, depth + 1);
      }
    };
    visit(null, 0);
    return opts;
  }, [moveModalState, foldersByParent, t]);

  const isRowDragging = (kind: "folder" | "session", id: string): boolean => {
    if (!draggingPayload) return false;
    if (draggingPayload.kind === "multi") {
      return kind === "folder"
        ? draggingPayload.folderIds.includes(id)
        : draggingPayload.sessionIds.includes(id);
    }
    return draggingPayload.kind === kind && draggingPayload.id === id;
  };

  const menuItemClass =
    "w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-zinc-800 dark:text-zinc-200 transition-colors cursor-default";
  const menuDangerClass =
    "w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 transition-colors cursor-default";

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="px-3 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {t("sidebar.title")}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title={t("sidebar.new_folder")}
            onClick={() => {
              setCreatingFolderParent(selectedFolderId);
              setFolderNameInput("");
              if (selectedFolderId) {
                setExpanded((prev) => ({ ...prev, [selectedFolderId]: true }));
              }
            }}
            className="p-1.5 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={t("sidebar.new_transfer")}
            onClick={() => onNewSession(selectedFolderId, "transfer")}
            className="p-1.5 rounded-md bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
          >
            <FolderTree className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={t("sidebar.new_ssh")}
            onClick={() => onNewSession(selectedFolderId, "ssh")}
            className="p-1.5 rounded-md bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
          >
            <TerminalSolidIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-2 border-b border-zinc-200/70 dark:border-zinc-800/70 space-y-1">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("sidebar.search_placeholder")}
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="p-0.5 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {normalizedSearch && (
          <div className="flex items-center justify-between px-1 text-[10px] text-zinc-500 dark:text-zinc-400">
            <span>
              {matchedSessionCount} / {sessions.length}
            </span>
          </div>
        )}
      </div>

      {creatingFolderParent !== undefined && (
        <form
          onSubmit={handleCreateFolder}
          className="p-2 border-b border-zinc-200 dark:border-zinc-800 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-2"
        >
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={folderNameInput}
              onChange={(e) => setFolderNameInput(e.target.value)}
              placeholder={t("sidebar.folder_name_placeholder")}
              autoFocus
              className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-indigo-400 bg-white dark:bg-zinc-950 focus:outline-none"
            />
            <button
              type="submit"
              className="px-2 py-1 text-xs rounded bg-indigo-600 text-white hover:bg-indigo-700"
            >
              {t("app.create")}
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingFolderParent(undefined);
                setFolderColorInput(null);
              }}
              className="px-1.5 py-1 text-xs rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"
            >
              ✕
            </button>
          </div>
          <IconColorPicker
            value={folderColorInput}
            defaultHex="#f59e0b"
            onChange={setFolderColorInput}
            compact
          />
        </form>
      )}

      <div
        ref={scrollParentRef}
        data-tree-root="true"
        className={`flex-1 overflow-y-auto p-1.5 ${
          dropIndicator?.type === "root"
            ? "bg-indigo-50/50 dark:bg-indigo-950/25 ring-1 ring-inset ring-indigo-400/60"
            : ""
        }`}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedKeys(new Set());
            setAnchorKey(null);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setContextMenu({ x: e.clientX, y: e.clientY, kind: "empty" });
        }}
      >
        {folders.length === 0 && sessions.length === 0 ? (
          <p className="text-xs text-zinc-400 dark:text-zinc-500 text-center px-4 py-8 leading-relaxed">
            {t("sidebar.empty")}
          </p>
        ) : visibleRows.length === 0 && normalizedSearch ? (
          <p className="text-xs text-zinc-400 dark:text-zinc-500 text-center px-4 py-8 leading-relaxed">
            {t("sidebar.no_matches", { query: search.trim() })}
          </p>
        ) : (
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const row = visibleRows[virtualRow.index];
              if (!row) return null;

              if (row.type === "folder") {
                const { folder, depth, hasChildren, isOpen, activeCount } = row;
                const itemKey = row.key;
                const isInside =
                  dropIndicator?.type === "folder-inside" &&
                  dropIndicator.folderId === folder.id;
                const isBefore =
                  dropIndicator?.type === "folder-edge" &&
                  dropIndicator.folderId === folder.id &&
                  dropIndicator.position === "before";
                const isAfter =
                  dropIndicator?.type === "folder-edge" &&
                  dropIndicator.folderId === folder.id &&
                  dropIndicator.position === "after";
                const isDragging = isRowDragging("folder", folder.id);
                const isSelected = selectedKeys.has(itemKey);

                return (
                  <div
                    key={itemKey}
                    data-tree-kind="folder"
                    data-tree-id={folder.id}
                    onPointerDown={(e) => {
                      if (
                        normalizedSearch ||
                        editingFolderId === folder.id ||
                        e.ctrlKey ||
                        e.metaKey ||
                        e.shiftKey
                      ) {
                        return;
                      }
                      startPointerDrag(e, {
                        kind: "folder",
                        id: folder.id,
                        label: folder.name,
                      });
                    }}
                    onClick={(e) => handleTreeItemClick(e, itemKey)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (editingFolderId === folder.id || normalizedSearch) return;
                      if (hasChildren) toggleFolder(folder.id);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (selectedKeys.has(itemKey) && selectedKeys.size > 1) {
                        setContextMenu({ x: e.clientX, y: e.clientY, kind: "multi" });
                      } else {
                        setSelectedKeys(new Set([itemKey]));
                        setAnchorKey(itemKey);
                        setContextMenu({
                          x: e.clientX,
                          y: e.clientY,
                          kind: "folder",
                          folder,
                        });
                      }
                    }}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                      paddingLeft: `${depth * 16 + 6}px`,
                    }}
                    className={`flex items-center gap-1.5 pr-2 text-xs rounded-md cursor-default select-none transition-colors ${
                      isDragging ? "opacity-40" : ""
                    } ${
                      isInside
                        ? "bg-indigo-100 dark:bg-indigo-950/60 ring-1 ring-indigo-500"
                        : isSelected
                          ? "bg-indigo-100/80 dark:bg-indigo-950/50 text-indigo-950 dark:text-indigo-100 ring-1 ring-indigo-400/60 dark:ring-indigo-500/50"
                          : "hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80"
                    } ${isBefore ? "border-t-2 border-indigo-500" : ""} ${
                      isAfter ? "border-b-2 border-indigo-500" : ""
                    }`}
                  >
                    <span
                      onPointerDown={(e) => {
                        if (hasChildren) e.stopPropagation();
                      }}
                      onClick={(e) => {
                        if (!hasChildren || normalizedSearch) return;
                        e.stopPropagation();
                        toggleFolder(folder.id);
                      }}
                      className={`w-4 h-4 flex items-center justify-center shrink-0 rounded ${
                        hasChildren && !normalizedSearch
                          ? "cursor-pointer text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                          : "text-zinc-400"
                      }`}
                    >
                      {hasChildren ? (
                        isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )
                      ) : null}
                    </span>
                    {isOpen && hasChildren ? (
                      <FolderOpen
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: resolveIconColor(folder.icon_color, "#f59e0b") }}
                      />
                    ) : (
                      <FolderIcon
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: resolveIconColor(folder.icon_color, "#f59e0b") }}
                      />
                    )}

                    {editingFolderId === folder.id ? (
                      <input
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        onBlur={() => handleRenameFolder(folder)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameFolder(folder);
                          if (e.key === "Escape") setEditingFolderId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        autoFocus
                        className="flex-1 min-w-0 px-1.5 py-0.5 text-xs rounded bg-white dark:bg-zinc-950 border border-indigo-500 focus:outline-none"
                      />
                    ) : (
                      <span className="truncate flex-1 font-medium text-zinc-700 dark:text-zinc-300">
                        {folder.name}
                      </span>
                    )}

                    {!isOpen && activeCount > 0 && (
                      <span
                        title={t("sidebar.active_tabs_tooltip", { count: activeCount })}
                        className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                      />
                    )}
                  </div>
                );
              }

              // Session row
              const { session, depth, openCount, isActiveTab } = row;
              const itemKey = row.key;
              const isSelected = selectedKeys.has(itemKey);
              const isBefore =
                dropIndicator?.type === "session-edge" &&
                dropIndicator.sessionId === session.id &&
                dropIndicator.position === "before";
              const isAfter =
                dropIndicator?.type === "session-edge" &&
                dropIndicator.sessionId === session.id &&
                dropIndicator.position === "after";
              const isDragging = isRowDragging("session", session.id);

              return (
                <div
                  key={itemKey}
                  data-tree-kind="session"
                  data-tree-id={session.id}
                  onPointerDown={(e) => {
                    if (normalizedSearch || e.ctrlKey || e.metaKey || e.shiftKey) return;
                    startPointerDrag(e, {
                      kind: "session",
                      id: session.id,
                      label: session.name,
                    });
                  }}
                  onClick={(e) => handleTreeItemClick(e, itemKey)}
                  onDoubleClick={() => openSessionTab(session)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (selectedKeys.has(itemKey) && selectedKeys.size > 1) {
                      setContextMenu({ x: e.clientX, y: e.clientY, kind: "multi" });
                    } else {
                      setSelectedKeys(new Set([itemKey]));
                      setAnchorKey(itemKey);
                      setContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: "session",
                        session,
                      });
                    }
                  }}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                    paddingLeft: `${depth * 16 + 6}px`,
                  }}
                  className={`flex items-center gap-1.5 pr-2 text-xs rounded-md cursor-default select-none transition-colors ${
                    isDragging ? "opacity-40" : ""
                  } ${
                    isSelected
                      ? "bg-indigo-100/80 dark:bg-indigo-950/50 text-indigo-950 dark:text-indigo-100 ring-1 ring-indigo-400/60 dark:ring-indigo-500/50"
                      : isActiveTab
                        ? "bg-emerald-50/80 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50"
                        : "hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80"
                  } ${isBefore ? "border-t-2 border-indigo-500" : ""} ${
                    isAfter ? "border-b-2 border-indigo-500" : ""
                  }`}
                >
                  <span className="w-4 flex items-center justify-center shrink-0">
                    {openCount > 0 && (
                      <span
                        title={t("sidebar.active_tabs_tooltip", { count: openCount })}
                        className={`w-2 h-2 rounded-full ${
                          isActiveTab
                            ? "bg-emerald-500 ring-2 ring-emerald-500/35"
                            : "bg-emerald-500/80"
                        }`}
                      />
                    )}
                  </span>
                  {isTerminalProtocol(session.protocol) ? (
                    <TerminalSolidIcon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{
                        color: resolveIconColor(
                          session.icon_color,
                          session.protocol === "local_shell" ? "#10b981" : "#a855f7"
                        ),
                      }}
                    />
                  ) : (
                    <FolderTree
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: resolveIconColor(session.icon_color, "#38bdf8") }}
                    />
                  )}
                  <span
                    className={`truncate flex-1 ${
                      openCount > 0
                        ? "font-semibold text-zinc-900 dark:text-zinc-100"
                        : "font-medium text-zinc-800 dark:text-zinc-200"
                    }`}
                  >
                    {session.name}
                  </span>
                  {openCount > 1 && (
                    <span
                      title={t("sidebar.active_tabs_tooltip", { count: openCount })}
                      className="text-[10px] font-mono font-semibold px-1 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0"
                    >
                      ×{openCount}
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                      PROTOCOL_BADGE[session.protocol]
                    }`}
                  >
                    {PROTOCOL_LABEL[session.protocol]}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating drag ghost */}
      {draggingPayload && dragGhostPos && (
        <div
          style={{
            left: dragGhostPos.x + 12,
            top: dragGhostPos.y + 12,
          }}
          className="fixed z-50 pointer-events-none px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium shadow-xl flex items-center gap-1.5 max-w-48 truncate"
        >
          <span className="truncate">{draggingPayload.label}</span>
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          style={{
            left: Math.max(8, Math.min(contextMenu.x, window.innerWidth - 210)),
            top: Math.max(8, Math.min(contextMenu.y, window.innerHeight - 250)),
            width: 202,
          }}
          className="fixed z-50 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl select-none"
          onContextMenu={(e) => e.preventDefault()}
        >
          {contextMenu.kind === "session" && (
            <>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  openSessionTab(contextMenu.session);
                  setContextMenu(null);
                }}
              >
                <Play className="w-3.5 h-3.5 text-indigo-500" />
                {t("sidebar.connect")}
              </button>
              {(openCountBySessionId.get(contextMenu.session.id) ?? 0) > 0 && (
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    openSessionTab(contextMenu.session, undefined, { forceNew: true });
                    setContextMenu(null);
                  }}
                >
                  <CopyPlus className="w-3.5 h-3.5 text-emerald-500" />
                  {t("sidebar.open_additional_tab")}
                </button>
              )}
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  onEditSession(contextMenu.session);
                  setContextMenu(null);
                }}
              >
                <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                {t("app.edit")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  onDuplicateSession(contextMenu.session);
                  setContextMenu(null);
                }}
              >
                <Copy className="w-3.5 h-3.5 text-zinc-500" />
                {t("sidebar.duplicate")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  setMoveModalState({
                    folderIds: [],
                    sessionIds: [contextMenu.session.id],
                    targetFolderId: contextMenu.session.folder_id ?? "",
                  });
                  setContextMenu(null);
                }}
              >
                <FolderInput className="w-3.5 h-3.5 text-zinc-500" />
                {t("sidebar.move_to_folder")}
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <div className="px-3 py-1.5 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {t("sidebar.icon_color")}
                </div>
                <IconColorPicker
                  value={contextMenu.session.icon_color}
                  defaultHex={
                    contextMenu.session.protocol === "local_shell"
                      ? "#10b981"
                      : contextMenu.session.protocol === "ssh"
                        ? "#a855f7"
                        : "#38bdf8"
                  }
                  onChange={(hex) => handleChangeSessionColor(contextMenu.session, hex)}
                  compact
                />
              </div>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <button
                type="button"
                className={menuDangerClass}
                onClick={() => {
                  setPendingDelete({ kind: "session", item: contextMenu.session });
                  setContextMenu(null);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t("app.delete")}
              </button>
            </>
          )}

          {contextMenu.kind === "folder" && (
            <>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  onNewSession(contextMenu.folder.id, "ssh");
                  setContextMenu(null);
                }}
              >
                <TerminalSolidIcon className="w-3.5 h-3.5 text-purple-500" />
                {t("sidebar.new_ssh")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  onNewSession(contextMenu.folder.id, "transfer");
                  setContextMenu(null);
                }}
              >
                <FolderTree className="w-3.5 h-3.5 text-sky-500" />
                {t("sidebar.new_transfer")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  setCreatingFolderParent(contextMenu.folder.id);
                  setFolderNameInput("");
                  setContextMenu(null);
                }}
              >
                <FolderPlus className="w-3.5 h-3.5 text-zinc-500" />
                {t("sidebar.new_folder")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  setEditingFolderId(contextMenu.folder.id);
                  setEditingFolderName(contextMenu.folder.name);
                  setContextMenu(null);
                }}
              >
                <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                {t("workspace.rename")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  setMoveModalState({
                    folderIds: [contextMenu.folder.id],
                    sessionIds: [],
                    targetFolderId: contextMenu.folder.parent_id ?? "",
                  });
                  setContextMenu(null);
                }}
              >
                <FolderInput className="w-3.5 h-3.5 text-zinc-500" />
                {t("sidebar.move_to_folder")}
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <div className="px-3 py-1.5 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {t("sidebar.icon_color")}
                </div>
                <IconColorPicker
                  value={contextMenu.folder.icon_color}
                  defaultHex="#f59e0b"
                  onChange={(hex) => handleChangeFolderColor(contextMenu.folder, hex)}
                  compact
                />
              </div>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <button
                type="button"
                className={menuDangerClass}
                onClick={() => {
                  setDeleteFolderChildren(false);
                  setPendingDelete({ kind: "folder", item: contextMenu.folder });
                  setContextMenu(null);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t("app.delete")}
              </button>
            </>
          )}

          {contextMenu.kind === "multi" && (
            <>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {t("workspace.selected_count", {
                  count: selectedFolders.length + selectedSessions.length,
                })}
              </div>
              {selectedFolders.length === 0 && selectedSessions.length > 0 && (
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    selectedSessions.forEach((s) => openSessionTab(s));
                    setContextMenu(null);
                  }}
                >
                  <Play className="w-3.5 h-3.5 text-indigo-500" />
                  {t("sidebar.connect")}
                </button>
              )}
              {selectedSessions.length > 0 && (
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => handleBulkCloneSessions(selectedSessions)}
                >
                  <Copy className="w-3.5 h-3.5 text-zinc-500" />
                  {t("sidebar.duplicate_selected")}
                </button>
              )}
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  setMoveModalState({
                    folderIds: selectedFolders.map((f) => f.id),
                    sessionIds: selectedSessions.map((s) => s.id),
                    targetFolderId: "",
                  });
                  setContextMenu(null);
                }}
              >
                <FolderInput className="w-3.5 h-3.5 text-zinc-500" />
                {t("sidebar.move_to_folder")}
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <div className="px-3 py-1.5 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {t("sidebar.icon_color")}
                </div>
                <IconColorPicker
                  value={commonSelectedColor}
                  defaultHex=""
                  onChange={(hex) =>
                    handleChangeSelectedColor(selectedFolders, selectedSessions, hex)
                  }
                  compact
                />
              </div>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <button
                type="button"
                className={menuDangerClass}
                onClick={() => {
                  setDeleteFolderChildren(false);
                  setPendingDelete({
                    kind: "multi",
                    folders: selectedFolders,
                    sessions: selectedSessions,
                  });
                  setContextMenu(null);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t("app.delete")}
              </button>
            </>
          )}

          {contextMenu.kind === "empty" && (
            <>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  onNewSession(null, "ssh");
                  setContextMenu(null);
                }}
              >
                <TerminalSolidIcon className="w-3.5 h-3.5 text-purple-500" />
                {t("sidebar.new_ssh")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  onNewSession(null, "transfer");
                  setContextMenu(null);
                }}
              >
                <FolderTree className="w-3.5 h-3.5 text-sky-500" />
                {t("sidebar.new_transfer")}
              </button>
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  setCreatingFolderParent(null);
                  setFolderNameInput("");
                  setContextMenu(null);
                }}
              >
                <FolderPlus className="w-3.5 h-3.5 text-zinc-500" />
                {t("sidebar.new_folder")}
              </button>
            </>
          )}
        </div>
      )}

      {moveModalState && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMoveModalState(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t("sidebar.move_to_folder_title")}
              </h3>
              <button
                type="button"
                onClick={() => setMoveModalState(null)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t("sidebar.move_to_folder_label")}
              </label>
              <CustomSelect
                value={moveModalState.targetFolderId}
                onChange={(v) =>
                  setMoveModalState((prev) =>
                    prev ? { ...prev, targetFolderId: v } : null
                  )
                }
                options={moveDestinationOptions}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMoveModalState(null)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {t("app.cancel")}
              </button>
              <button
                type="button"
                onClick={confirmMoveToFolder}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {t("sidebar.move_confirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <ConfirmActionModal
          title={t("workspace.confirm_delete_title")}
          message={
            pendingDelete.kind === "folder"
              ? t("sidebar.confirm_delete_folder", { name: pendingDelete.item.name })
              : pendingDelete.kind === "session"
                ? t("sidebar.confirm_delete_session", { name: pendingDelete.item.name })
                : t("workspace.confirm_delete_many", {
                    count: pendingDelete.folders.length + pendingDelete.sessions.length,
                  })
          }
          checkboxLabel={
            pendingDelete.kind === "folder" ||
            (pendingDelete.kind === "multi" && pendingDelete.folders.length > 0)
              ? t("sidebar.delete_folder_children")
              : undefined
          }
          checkboxChecked={deleteFolderChildren}
          onCheckboxChange={setDeleteFolderChildren}
          onConfirm={confirmDelete}
          onCancel={() => {
            setPendingDelete(null);
            setDeleteFolderChildren(false);
          }}
        />
      )}
    </div>
  );
}
