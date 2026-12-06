import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Search,
  Terminal,
  FolderSync,
  Zap,
  CornerDownLeft,
  Layers,
} from "lucide-react";
import {
  filterPaletteItems,
  type PaletteCategory,
  type PaletteItemBase,
} from "../utils/commandPalette";

export interface CommandPaletteItem extends PaletteItemBase {
  active?: boolean;
  onSelect: () => void;
}

interface CommandPaletteProps {
  items: CommandPaletteItem[];
  onClose: () => void;
}

export function CommandPalette({ items, onClose }: CommandPaletteProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(
    () => filterPaletteItems(items, query),
    [items, query]
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-palette-index="${selectedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const executeItem = (item: CommandPaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.onSelect();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filtered.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filtered.length);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filtered.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      executeItem(filtered[selectedIndex]);
    }
  };

  const categoryLabel = (category: PaletteCategory): string => {
    switch (category) {
      case "tab":
        return t("command_palette.category_tabs");
      case "session":
        return t("command_palette.category_sessions");
      case "action":
        return t("command_palette.category_actions");
    }
  };

  const categoryIcon = (item: CommandPaletteItem) => {
    if (item.category === "tab") {
      return <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />;
    }
    if (item.category === "action") {
      return <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
    }
    if (item.badge === "SSH" || item.badge === "LOCAL") {
      return <Terminal className="w-3.5 h-3.5 text-purple-500 shrink-0" />;
    }
    return <FolderSync className="w-3.5 h-3.5 text-sky-500 shrink-0" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[70vh]"
      >
        {/* Search Input */}
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("command_palette.placeholder")}
            className="flex-1 min-w-0 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border border-zinc-200 dark:border-zinc-700">
            Esc
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="flex-1 overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              {t("command_palette.empty")}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const showCategoryHeader =
                idx === 0 || filtered[idx - 1].category !== item.category;
              const isSelected = idx === selectedIndex;
              return (
                <div key={item.id}>
                  {showCategoryHeader && (
                    <div className="px-4 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 select-none">
                      {categoryLabel(item.category)}
                    </div>
                  )}
                  <button
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => executeItem(item)}
                    className={`w-full px-4 py-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-950 dark:text-indigo-50"
                        : "text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                    }`}
                  >
                    {categoryIcon(item)}
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate flex items-center gap-2">
                        <span className="truncate">{item.title}</span>
                        {item.active && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-normal shrink-0">
                            {t("command_palette.active_tab")}
                          </span>
                        )}
                      </div>
                      {item.subtitle && (
                        <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">
                        {item.badge}
                      </span>
                    )}
                    {isSelected && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 flex items-center justify-between text-[11px] text-zinc-500 select-none">
          <div className="flex items-center gap-3">
            <span>↑↓ {t("command_palette.hint_navigate")}</span>
            <span>↵ {t("command_palette.hint_select")}</span>
          </div>
          <span>Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
