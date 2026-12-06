export type PaletteCategory = "tab" | "session" | "action";

export interface PaletteItemBase {
  id: string;
  category: PaletteCategory;
  title: string;
  subtitle?: string;
  badge?: string;
  keywords?: string;
}

const CATEGORY_ORDER: Record<PaletteCategory, number> = {
  tab: 0,
  session: 1,
  action: 2,
};

/**
 * Filters and ranks Command Palette items using case-insensitive multi-token matching.
 * Exact / prefix title matches rank highest, followed by title substring matches,
 * then subtitle/keyword matches.
 */
export function filterPaletteItems<T extends PaletteItemBase>(
  items: T[],
  rawQuery: string
): T[] {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return [...items].sort(
      (a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]
    );
  }

  const scored: Array<{ item: T; score: number }> = [];

  for (const item of items) {
    const titleLower = item.title.toLowerCase();
    const haystack = [
      titleLower,
      item.subtitle?.toLowerCase() ?? "",
      item.badge?.toLowerCase() ?? "",
      item.keywords?.toLowerCase() ?? "",
    ].join(" ");

    let allMatch = true;
    let score = 0;

    for (const token of tokens) {
      if (!haystack.includes(token)) {
        allMatch = false;
        break;
      }
      if (titleLower === token) {
        score += 100;
      } else if (titleLower.startsWith(token)) {
        score += 60;
      } else if (titleLower.includes(token)) {
        score += 30;
      } else {
        score += 10;
      }
    }

    if (allMatch) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return CATEGORY_ORDER[a.item.category] - CATEGORY_ORDER[b.item.category];
  });

  return scored.map((entry) => entry.item);
}
