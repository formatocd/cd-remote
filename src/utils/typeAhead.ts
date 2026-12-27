export interface TypeAheadState {
  query: string;
  lastKeyAt: number;
}

export const EMPTY_TYPE_AHEAD: TypeAheadState = { query: "", lastKeyAt: 0 };

const TYPE_AHEAD_TIMEOUT_MS = 800;

/**
 * Resolves the next matching item index for file-explorer type-ahead navigation.
 *
 * - Typing characters quickly builds a prefix query (e.g. "f" -> "fe" -> "fed").
 * - Pressing the same initial letter again when already on a matching item cycles
 *   to the next matching item (wrapping around).
 */
export function resolveTypeAhead(
  names: string[],
  currentIndex: number | null,
  key: string,
  state: TypeAheadState,
  now = Date.now()
): { nextIndex: number | null; nextState: TypeAheadState } {
  if (names.length === 0) {
    return { nextIndex: null, nextState: EMPTY_TYPE_AHEAD };
  }

  const char = key.toLowerCase();
  const expired = now - state.lastKeyAt > TYPE_AHEAD_TIMEOUT_MS;
  const prevQuery = expired ? "" : state.query;

  if (!prevQuery && char === " ") {
    return { nextIndex: null, nextState: EMPTY_TYPE_AHEAD };
  }

  const findFrom = (prefix: string, startIdx: number): number | null => {
    for (let offset = 0; offset < names.length; offset++) {
      const idx = (startIdx + offset) % names.length;
      if (names[idx].toLowerCase().startsWith(prefix)) {
        return idx;
      }
    }
    return null;
  };

  if (prevQuery.length > 0) {
    const combined = prevQuery + char;
    const start = currentIndex !== null ? currentIndex : 0;
    const matchCombined = findFrom(combined, start);
    if (matchCombined !== null) {
      return {
        nextIndex: matchCombined,
        nextState: { query: combined, lastKeyAt: now },
      };
    }

    if (prevQuery.length === 1 && prevQuery === char) {
      const nextStart = currentIndex !== null ? (currentIndex + 1) % names.length : 0;
      const cycled = findFrom(char, nextStart);
      return {
        nextIndex: cycled,
        nextState: { query: char, lastKeyAt: now },
      };
    }

    if (char !== " ") {
      const nextStart = currentIndex !== null ? (currentIndex + 1) % names.length : 0;
      const single = findFrom(char, nextStart);
      return {
        nextIndex: single,
        nextState: { query: char, lastKeyAt: now },
      };
    }

    return { nextIndex: null, nextState: { query: prevQuery, lastKeyAt: now } };
  }

  // Fresh single-character query
  const currentStartsWith =
    currentIndex !== null &&
    currentIndex >= 0 &&
    currentIndex < names.length &&
    names[currentIndex].toLowerCase().startsWith(char);

  const startIdx = currentStartsWith ? (currentIndex + 1) % names.length : 0;
  const matched = findFrom(char, startIdx);
  return {
    nextIndex: matched,
    nextState: { query: char, lastKeyAt: now },
  };
}
