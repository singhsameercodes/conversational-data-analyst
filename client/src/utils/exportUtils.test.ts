import { describe, expect, it } from "vitest";
import { formatAxisTick, formatValue, tableToCsv } from "./exportUtils";

describe("exportUtils", () => {
  it("formats text, null, undefined, non-finite numbers, INR currency, percent, and numbers", () => {
    expect(formatValue(null, "number")).toBe("—");
    expect(formatValue(undefined, "currency")).toBe("—");
    expect(formatValue(Number.NaN, "currency")).toBe("—");
    expect(formatValue(Number.POSITIVE_INFINITY, "number")).toBe("—");
    expect(formatValue("Retail", "text")).toBe("Retail");
    expect(formatValue(4820000, "currency")).toBe("₹48,20,000");
    expect(formatValue(32.14, "percent")).toBe("32.1%");
    expect(formatValue(123456, "number")).toBe("1,23,456");
  });

  it("formats axis ticks including Cr, L, k, negative values, percent, and NaN", () => {
    expect(formatAxisTick(Number.NaN, "currency")).toBe("");
    expect(formatAxisTick(25, "percent")).toBe("25%");
    expect(formatAxisTick(12386901, "currency")).toBe("₹1.2Cr");
    expect(formatAxisTick(-250000, "currency")).toBe("-₹2.5L");
    expect(formatAxisTick(4500, "currency")).toBe("₹5k");
    expect(formatAxisTick(2500, "number")).toBe("2.5k");
    expect(formatAxisTick(42, "number")).toBe("42");
  });

  it("escapes CSV cells with commas, quotes, newlines, CR, and nulls", () => {
    const csv = tableToCsv({
      columns: [
        { key: "name", label: "Customer, Name", format: "text" },
        { key: "note", label: "Note", format: "text" },
        { key: "val", label: "Value", format: "number" },
      ],
      rows: [
        { name: 'Acme "HQ", Ltd', note: "Line1\r\nLine2", val: null },
      ],
    });
    expect(csv).toBe('"Customer, Name",Note,Value\n"Acme ""HQ"", Ltd","Line1\r\nLine2",');
  });
});
