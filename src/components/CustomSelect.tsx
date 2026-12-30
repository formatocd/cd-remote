import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<SelectOption>;
  disabled?: boolean;
  title?: string;
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  "aria-label"?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  minWidth: number;
  maxHeight: number;
  openUpward: boolean;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  disabled = false,
  title,
  placeholder,
  className = "",
  menuClassName = "",
  "aria-label": ariaLabel,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value]
  );

  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const findNextEnabledIndex = useCallback(
    (start: number, step: 1 | -1): number => {
      if (options.length === 0) return -1;
      let idx = start;
      for (let i = 0; i < options.length; i++) {
        idx = (idx + step + options.length) % options.length;
        if (!options[idx].disabled) return idx;
      }
      return -1;
    },
    [options]
  );

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const margin = 8;
    const gap = 4;

    const spaceBelow = viewportHeight - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const estimatedHeight = Math.min(260, options.length * 34 + 10);
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      96,
      Math.min(260, openUpward ? spaceAbove : spaceBelow)
    );
    const minWidth = Math.max(rect.width, 110);
    const clampedLeft = Math.max(
      margin,
      Math.min(rect.left, viewportWidth - minWidth - margin)
    );

    setPosition({
      top: openUpward ? rect.top - gap : rect.bottom + gap,
      left: clampedLeft,
      minWidth,
      maxHeight,
      openUpward,
    });
  }, [options.length]);

  const openMenu = useCallback(
    (initialHighlight?: number) => {
      if (disabled || options.length === 0) return;
      const startIdx =
        initialHighlight !== undefined && initialHighlight >= 0
          ? initialHighlight
          : selectedIndex >= 0 && !options[selectedIndex]?.disabled
            ? selectedIndex
            : findNextEnabledIndex(-1, 1);
      setHighlightedIndex(startIdx);
      updatePosition();
      setOpen(true);
    },
    [disabled, options, selectedIndex, findNextEnabledIndex, updatePosition]
  );

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const commitSelection = useCallback(
    (idx: number) => {
      const opt = options[idx];
      if (!opt || opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [options, onChange, closeMenu]
  );

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) || menuRef.current?.contains(target))
      ) {
        return;
      }
      closeMenu(false);
    };

    const handleReposition = (e: Event) => {
      if (
        e.type === "scroll" &&
        e.target instanceof Node &&
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      updatePosition();
    };

    const handleBlur = () => closeMenu(false);

    document.addEventListener("mousedown", handleMouseDown, true);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("blur", handleBlur);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown, true);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("blur", handleBlur);
    };
  }, [open, closeMenu, updatePosition]);

  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [open, highlightedIndex]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (!open) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        openMenu(
          selectedIndex >= 0
            ? findNextEnabledIndex(selectedIndex, 1)
            : findNextEnabledIndex(-1, 1)
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        openMenu(
          selectedIndex >= 0
            ? findNextEnabledIndex(selectedIndex, -1)
            : findNextEnabledIndex(0, -1)
        );
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((prev) => findNextEnabledIndex(prev, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((prev) => findNextEnabledIndex(prev, -1));
        break;
      case "Home":
        e.preventDefault();
        setHighlightedIndex(findNextEnabledIndex(-1, 1));
        break;
      case "End":
        e.preventDefault();
        setHighlightedIndex(findNextEnabledIndex(0, -1));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (highlightedIndex >= 0) {
          commitSelection(highlightedIndex);
        }
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        break;
      case "Tab":
        closeMenu(false);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const ch = e.key.toLowerCase();
          const start = highlightedIndex >= 0 ? highlightedIndex : -1;
          for (let i = 1; i <= options.length; i++) {
            const idx = (start + i) % options.length;
            if (
              !options[idx].disabled &&
              options[idx].label.toLowerCase().startsWith(ch)
            ) {
              setHighlightedIndex(idx);
              break;
            }
          }
        }
        break;
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        title={title}
        disabled={disabled}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`inline-flex items-center justify-between gap-2 text-left text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${className}`}
      >
        <span className="truncate">
          {selectedOption ? selectedOption.label : placeholder ?? ""}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-zinc-500 dark:text-zinc-400 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              top: position.openUpward ? undefined : position.top,
              bottom: position.openUpward
                ? window.innerHeight - position.top
                : undefined,
              left: position.left,
              minWidth: position.minWidth,
              maxWidth: Math.min(window.innerWidth - 16, Math.max(position.minWidth, 340)),
              maxHeight: position.maxHeight,
              zIndex: 9999,
            }}
            className={`overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xl py-1 ${menuClassName}`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onMouseEnter={() => !opt.disabled && setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => commitSelection(idx)}
                  className={`flex items-center justify-between gap-2 w-full px-3 py-1.5 text-left text-xs transition-colors ${
                    opt.disabled
                      ? "opacity-40 cursor-not-allowed"
                      : isHighlighted
                        ? "bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-200 cursor-pointer"
                        : isSelected
                          ? "bg-zinc-100/80 dark:bg-zinc-800/70 text-zinc-900 dark:text-zinc-100 cursor-pointer"
                          : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
