import { describe, expect, it } from "vitest";
import { parseCsv, stripBom, toCsv, toCsvCell, unguardCell } from "./csv";

describe("toCsvCell", () => {
  it("renders primitives and maps nullish values to an empty cell", () => {
    expect(toCsvCell("Dell")).toBe("Dell");
    expect(toCsvCell(42)).toBe("42");
    expect(toCsvCell(null)).toBe("");
    expect(toCsvCell(undefined)).toBe("");
  });

  it("quotes fields that contain a comma, quote or newline", () => {
    expect(toCsvCell("Chair, ergonomic")).toBe('"Chair, ergonomic"');
    expect(toCsvCell('He said "hi"')).toBe('"He said ""hi"""');
    expect(toCsvCell("line one\nline two")).toBe('"line one\nline two"');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(toCsvCell("=1+1")).toBe("'=1+1");
    expect(toCsvCell("+SUM(A1)")).toBe("'+SUM(A1)");
    expect(toCsvCell("-cmd")).toBe("'-cmd");
    expect(toCsvCell("@import")).toBe("'@import");
  });

  it("escapes a guard character inside a formula-like field", () => {
    expect(toCsvCell("=HYPERLINK(\"http://x\",\"y\")")).toBe(
      '"\'=HYPERLINK(""http://x"",""y"")"',
    );
  });

  it("leaves harmless text untouched", () => {
    expect(toCsvCell("Laptop - spare")).toBe("Laptop - spare");
  });
});

describe("unguardCell", () => {
  it("removes the export guard from formula-like values", () => {
    expect(unguardCell("'=1+1")).toBe("=1+1");
    expect(unguardCell("'+SUM(A1)")).toBe("+SUM(A1)");
  });

  it("leaves a value without the guard unchanged", () => {
    expect(unguardCell("Dell")).toBe("Dell");
    expect(unguardCell("'quoted name")).toBe("'quoted name");
  });
});

describe("parseCsv", () => {
  it("splits plain rows and drops blank lines", () => {
    expect(parseCsv("a,b\r\n1,2\r\n\r\n3,4")).toEqual([
      ["a", "b"],
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  it("handles quoted commas and escaped quotes", () => {
    expect(parseCsv('name,note\n"Chair, ergonomic","He said ""hi"""')).toEqual([
      ["name", "note"],
      ["Chair, ergonomic", 'He said "hi"'],
    ]);
  });

  it("handles quoted newlines inside a field", () => {
    expect(parseCsv('name\n"line one\nline two"')).toEqual([
      ["name"],
      ["line one\nline two"],
    ]);
  });
});

describe("round trip", () => {
  it("preserves a formula-looking asset name through export and import", () => {
    const csv = toCsv(["name", "assetTag"], [["=HYPERLINK(\"x\")", "AST-1"]]);
    const rows = parseCsv(stripBom(csv));
    expect(rows[1][0]).toBe("'=HYPERLINK(\"x\")");
    expect(unguardCell(rows[1][0])).toBe('=HYPERLINK("x")');
  });

  it("strips only a leading BOM", () => {
    expect(stripBom(String.fromCharCode(0xfeff) + "name,tag")).toBe("name,tag");
    expect(stripBom("name,tag")).toBe("name,tag");
  });
});
