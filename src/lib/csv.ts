/**
 * CSV helpers shared by the export and import routes.
 *
 * Spreadsheet applications execute a cell that begins with `=`, `+`, `-` or `@`,
 * so user-entered values (an asset named "=HYPERLINK(...)") are prefixed with an
 * apostrophe on export. The importer removes that guard again so a round-trip
 * stores the value the user actually typed.
 */

/** Excel, Sheets and LibreOffice treat a cell starting with one of these as a formula. */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

const QUOTE_REQUIRED = /[",\n\r]/;

/** Render one value as a safe CSV field. */
export function toCsvCell(value: unknown): string {
  if (value == null) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  const safe = FORMULA_PREFIX.test(text) ? `'${text}` : text;
  return QUOTE_REQUIRED.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Strip the formula guard added by `toCsvCell`, if present. */
export function unguardCell(value: string): string {
  return /^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value;
}

/** Strip a leading UTF-8 BOM, which spreadsheet apps add when saving a CSV. */
export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Parse RFC 4180-style CSV text (quoted fields, escaped quotes and CRLF rows)
 * into a matrix of cells. Fully blank rows are dropped.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return rows;
}

/** Serialise a header row plus body rows, CRLF-terminated, with a UTF-8 BOM. */
export function toCsv(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[],
): string {
  const table: readonly (readonly unknown[])[] = [headers, ...rows];
  const lines = table.map((row) => row.map(toCsvCell).join(","));
  return String.fromCharCode(0xfeff) + lines.join("\r\n");
}
