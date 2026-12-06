import { describe, expect, it } from "vitest";
import {
  canNavBack,
  canNavForward,
  createNavHistory,
  pushNavHistory,
  stepNavBack,
  stepNavForward,
} from "./navHistory";

describe("navHistory", () => {
  it("tracks push, back, forward, and truncates forward branch on new push", () => {
    let state = createNavHistory();
    expect(canNavBack(state)).toBe(false);
    expect(canNavForward(state)).toBe(false);

    state = pushNavHistory(state, "/");
    state = pushNavHistory(state, "/var");
    state = pushNavHistory(state, "/var/www");
    expect(canNavBack(state)).toBe(true);
    expect(canNavForward(state)).toBe(false);

    // Duplicate push is a no-op
    const dup = pushNavHistory(state, "/var/www");
    expect(dup.entries).toEqual(["/", "/var", "/var/www"]);

    // Back twice
    let step = stepNavBack(state);
    expect(step.target).toBe("/var");
    state = step.next;
    expect(canNavForward(state)).toBe(true);

    step = stepNavBack(state);
    expect(step.target).toBe("/");
    state = step.next;
    expect(canNavBack(state)).toBe(false);

    // Forward once
    step = stepNavForward(state);
    expect(step.target).toBe("/var");
    state = step.next;

    // Push a new branch from /var truncates /var/www
    state = pushNavHistory(state, "/etc");
    expect(state.entries).toEqual(["/", "/var", "/etc"]);
    expect(canNavForward(state)).toBe(false);
  });

  it("caps history length at 50 entries", () => {
    let state = createNavHistory();
    for (let i = 0; i < 65; i += 1) {
      state = pushNavHistory(state, `/dir-${i}`);
    }
    expect(state.entries.length).toBe(50);
    expect(state.entries[0]).toBe("/dir-15");
    expect(state.entries[49]).toBe("/dir-64");
  });
});
