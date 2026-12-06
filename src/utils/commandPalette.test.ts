import { describe, expect, it } from "vitest";
import { filterPaletteItems, type PaletteItemBase } from "./commandPalette";

const SAMPLE: PaletteItemBase[] = [
  { id: "a1", category: "action", title: "Settings", keywords: "preferences config" },
  { id: "s1", category: "session", title: "Production Web", subtitle: "sftp://10.0.0.10:22", badge: "SFTP" },
  { id: "s2", category: "session", title: "Staging DB", subtitle: "ssh://10.0.0.20:22", badge: "SSH" },
  { id: "t1", category: "tab", title: "Prod Terminal", subtitle: "ssh://10.0.0.10:22", badge: "SSH" },
];

describe("filterPaletteItems", () => {
  it("orders items by category (tabs -> sessions -> actions) when query is empty", () => {
    const res = filterPaletteItems(SAMPLE, "   ");
    expect(res.map((r) => r.id)).toEqual(["t1", "s1", "s2", "a1"]);
  });

  it("matches multi-token queries across title, subtitle, badge, and keywords", () => {
    expect(filterPaletteItems(SAMPLE, "prod sftp").map((r) => r.id)).toEqual(["s1"]);
    expect(filterPaletteItems(SAMPLE, "10.0.0.20").map((r) => r.id)).toEqual(["s2"]);
    expect(filterPaletteItems(SAMPLE, "config").map((r) => r.id)).toEqual(["a1"]);
  });

  it("ranks prefix matches above substring matches", () => {
    const items: PaletteItemBase[] = [
      { id: "sub", category: "session", title: "My Prod Server" },
      { id: "pre", category: "session", title: "Prod Server" },
    ];
    expect(filterPaletteItems(items, "prod").map((r) => r.id)).toEqual(["pre", "sub"]);
  });

  it("returns empty array when no item matches all tokens", () => {
    expect(filterPaletteItems(SAMPLE, "nonexistent xyz")).toEqual([]);
  });
});
