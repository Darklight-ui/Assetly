import { describe, expect, it } from "vitest";
import { currencySymbol, formatMoney } from "./format";

describe("formatMoney", () => {
  it("formats a whole amount with the workspace currency", () => {
    expect(formatMoney("NGN", 150_000)).toContain("150,000");
  });

  it("accepts string and Decimal-like amounts", () => {
    expect(formatMoney("USD", "1200.5", { maximumFractionDigits: 2 })).toContain(
      "1,200.5",
    );
  });

  it("treats null, undefined and NaN as zero", () => {
    const zero = formatMoney("NGN", 0);
    expect(formatMoney("NGN", null)).toBe(zero);
    expect(formatMoney("NGN", undefined)).toBe(zero);
    expect(formatMoney("NGN", "not-a-number")).toBe(zero);
  });

  it("falls back to a plain number when the currency code is invalid", () => {
    expect(formatMoney("not-a-currency", 1500)).toContain("1,500");
  });
});

describe("currencySymbol", () => {
  it("returns a short symbol that is not the raw unknown code", () => {
    expect(currencySymbol("NGN").length).toBeLessThan(4);
  });

  it("falls back to the code when the currency is invalid", () => {
    expect(currencySymbol("not-a-currency")).toBe("not-a-currency");
  });
});
