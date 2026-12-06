import { useCallback, useRef, useState } from "react";

export interface NavHistoryState {
  entries: string[];
  index: number;
}

const MAX_HISTORY_ENTRIES = 50;

export function createNavHistory(initialPath?: string): NavHistoryState {
  if (initialPath && initialPath.trim().length > 0) {
    return { entries: [initialPath], index: 0 };
  }
  return { entries: [], index: -1 };
}

export function pushNavHistory(state: NavHistoryState, path: string): NavHistoryState {
  if (!path) return state;
  if (state.index >= 0 && state.entries[state.index] === path) {
    return state;
  }
  const truncated = state.entries.slice(0, state.index + 1);
  truncated.push(path);
  if (truncated.length > MAX_HISTORY_ENTRIES) {
    const overflow = truncated.length - MAX_HISTORY_ENTRIES;
    const trimmed = truncated.slice(overflow);
    return { entries: trimmed, index: trimmed.length - 1 };
  }
  return { entries: truncated, index: truncated.length - 1 };
}

export function stepNavBack(
  state: NavHistoryState
): { next: NavHistoryState; target: string | null } {
  if (state.index <= 0) {
    return { next: state, target: null };
  }
  const nextIndex = state.index - 1;
  return {
    next: { entries: state.entries, index: nextIndex },
    target: state.entries[nextIndex] ?? null,
  };
}

export function stepNavForward(
  state: NavHistoryState
): { next: NavHistoryState; target: string | null } {
  if (state.index < 0 || state.index >= state.entries.length - 1) {
    return { next: state, target: null };
  }
  const nextIndex = state.index + 1;
  return {
    next: { entries: state.entries, index: nextIndex },
    target: state.entries[nextIndex] ?? null,
  };
}

export function canNavBack(state: NavHistoryState): boolean {
  return state.index > 0;
}

export function canNavForward(state: NavHistoryState): boolean {
  return state.index >= 0 && state.index < state.entries.length - 1;
}

export function useNavHistory(initialPath?: string) {
  const [history, setHistory] = useState<NavHistoryState>(() =>
    createNavHistory(initialPath)
  );
  const historyRef = useRef<NavHistoryState>(history);
  historyRef.current = history;

  const push = useCallback((path: string) => {
    const next = pushNavHistory(historyRef.current, path);
    historyRef.current = next;
    setHistory(next);
  }, []);

  const back = useCallback((): string | null => {
    const { next, target } = stepNavBack(historyRef.current);
    historyRef.current = next;
    setHistory(next);
    return target;
  }, []);

  const forward = useCallback((): string | null => {
    const { next, target } = stepNavForward(historyRef.current);
    historyRef.current = next;
    setHistory(next);
    return target;
  }, []);

  return {
    canGoBack: canNavBack(history),
    canGoForward: canNavForward(history),
    push,
    back,
    forward,
  };
}
