import { describe, expect, it } from "vitest";
import { evaluatePasswordStrength } from "./passwordStrength";

describe("evaluatePasswordStrength", () => {
  it("returns score 0 for empty password", () => {
    expect(evaluatePasswordStrength("")).toEqual({ score: 0, level: "weak" });
  });

  it("rates short or common passwords as weak", () => {
    expect(evaluatePasswordStrength("abc")).toEqual({ score: 1, level: "weak" });
    expect(evaluatePasswordStrength("password")).toEqual({ score: 1, level: "weak" });
    expect(evaluatePasswordStrength("12345678")).toEqual({ score: 1, level: "weak" });
    expect(evaluatePasswordStrength("aaaaaaaaaaaa")).toEqual({ score: 1, level: "weak" });
  });

  it("rates basic 8-char mixed password as fair", () => {
    expect(evaluatePasswordStrength("mysecret1")).toEqual({ score: 2, level: "fair" });
  });

  it("rates 10+ char multi-class password as good", () => {
    expect(evaluatePasswordStrength("MySecret99")).toEqual({ score: 3, level: "good" });
  });

  it("rates long high-variety password as strong", () => {
    expect(evaluatePasswordStrength("C0mpl3x!Vault#2026")).toEqual({
      score: 4,
      level: "strong",
    });
    expect(evaluatePasswordStrength("correct-horse-battery-staple")).toEqual({
      score: 4,
      level: "strong",
    });
  });
});
