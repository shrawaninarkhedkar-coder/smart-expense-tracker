import { describe, expect, it } from "vitest";
import { convertCurrency } from "../src/lib/fx.js";
import { suggestCategory } from "../src/lib/categorize.js";
import { computeNextRun } from "../src/worker.js";

describe("fx converter", () => {
  it("returns unchanged amount for identical currency", () => {
    expect(convertCurrency(250, "INR", "INR")).toBe(250);
  });

  it("converts USD to INR using reference rate", () => {
    expect(convertCurrency(10, "USD", "INR")).toBe(835);
  });

  it("converts EUR to USD cleanly", () => {
    expect(convertCurrency(92, "EUR", "USD")).toBe(100);
  });
});

describe("keyword auto-categorizer", () => {
  it("matches transport keywords", () => {
    expect(suggestCategory("Uber Airport Trip")).toEqual({ name: "Transport", type: "EXPENSE" });
  });

  it("matches food keywords", () => {
    expect(suggestCategory("Zomato lunch order")).toEqual({ name: "Food", type: "EXPENSE" });
  });

  it("matches salary income keywords", () => {
    expect(suggestCategory("Monthly Salary Credit")).toEqual({ name: "Salary", type: "INCOME" });
  });

  it("returns null for unknown descriptions", () => {
    expect(suggestCategory("Miscellaneous transfer XYZ")).toBeNull();
  });
});

describe("recurring schedule nextRun calculation", () => {
  it("advances monthly pattern by 1 month", () => {
    const base = new Date("2026-03-01T06:00:00.000Z");
    const next = computeNextRun(base, "monthly:1");
    expect(next.toISOString().slice(0, 10)).toBe("2026-04-01");
  });

  it("advances weekly pattern by 7 days", () => {
    const base = new Date("2026-03-01T06:00:00.000Z");
    const next = computeNextRun(base, "weekly:1");
    expect(next.toISOString().slice(0, 10)).toBe("2026-03-08");
  });
});
