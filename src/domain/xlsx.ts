/**
 * Lightweight, zero-dependency OpenXML (.xlsx) workbook generator.
 * Produces strict Excel-compliant OOXML spreadsheets with real numeric cells,
 * currency/percentage number formats, live Excel formulas (with cached values
 * for mobile previewers), styled headers, and explicit column widths.
 */

export type CellStyle =
  | "default"
  | "title"
  | "subtitle"
  | "sectionHeader"
  | "tableHeader"
  | "tableHeaderRight"
  | "text"
  | "muted"
  | "euro"
  | "mutedEuro"
  | "qty"
  | "integer"
  | "percent"
  | "subtotalLabel"
  | "subtotalEuro"
  | "grandTotalLabel"
  | "grandTotalEuro";

const STYLE_INDEX: Record<CellStyle, number> = {
  default: 0,
  title: 1,
  subtitle: 2,
  sectionHeader: 3,
  tableHeader: 4,
  tableHeaderRight: 5,
  text: 6,
  muted: 7,
  euro: 8,
  mutedEuro: 9,
  qty: 10,
  integer: 11,
  percent: 12,
  subtotalLabel: 13,
  subtotalEuro: 14,
  grandTotalLabel: 15,
  grandTotalEuro: 16,
};

export type XlsxCell =
  | null
  | { kind: "string"; value: string; style?: CellStyle }
  | { kind: "number"; value: number; style?: CellStyle }
  | { kind: "formula"; formula: string; cachedValue: number; style?: CellStyle };

export interface XlsxSheetSpec {
  name: string;
  /** Column widths in Excel character units (1-indexed). */
  columnWidths: number[];
  rows: {
    height?: number;
    cells: XlsxCell[];
  }[];
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Converts 0-based column index to Excel column letters (0 -> A, 25 -> Z, 26 -> AA). */
export function colLetters(colIdx: number): string {
  let n = colIdx + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildStylesXml(): string {
  return [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`,
    `<numFmts count="3">`,
    `<numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/>`,
    `<numFmt numFmtId="165" formatCode="0.0%"/>`,
    `<numFmt numFmtId="166" formatCode="#,##0.##"/>`,
    `</numFmts>`,
    `<fonts count="6">`,
    `<font><sz val="11"/><color rgb="FF1D1D1F"/><name val="Calibri"/><family val="2"/></font>`,
    `<font><b/><sz val="15"/><color rgb="FF1D1D1F"/><name val="Calibri"/><family val="2"/></font>`,
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>`,
    `<font><b/><sz val="11"/><color rgb="FF1D1D1F"/><name val="Calibri"/><family val="2"/></font>`,
    `<font><i/><sz val="10.5"/><color rgb="FF6E6E73"/><name val="Calibri"/><family val="2"/></font>`,
    `<font><b/><sz val="12"/><color rgb="FF1E3A8A"/><name val="Calibri"/><family val="2"/></font>`,
    `</fonts>`,
    `<fills count="5">`,
    `<fill><patternFill patternType="none"/></fill>`,
    `<fill><patternFill patternType="gray125"/></fill>`,
    `<fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/><bgColor indexed="64"/></patternFill></fill>`,
    `<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>`,
    `<fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor indexed="64"/></patternFill></fill>`,
    `</fills>`,
    `<borders count="4">`,
    `<border><left/><right/><top/><bottom/><diagonal/></border>`,
    `<border><left/><right/><top/><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>`,
    `<border><left/><right/><top style="thin"><color rgb="FF94A3B8"/></top><bottom style="thin"><color rgb="FF94A3B8"/></bottom><diagonal/></border>`,
    `<border><left/><right/><top style="thin"><color rgb="FF1E3A8A"/></top><bottom style="double"><color rgb="FF1E3A8A"/></bottom><diagonal/></border>`,
    `</borders>`,
    `<cellStyleXfs count="1">`,
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>`,
    `</cellStyleXfs>`,
    `<cellXfs count="17">`,
    // 0: default
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`,
    // 1: title
    `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>`,
    // 2: subtitle / meta
    `<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>`,
    // 3: sectionHeader
    `<xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>`,
    // 4: tableHeader (left)
    `<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`,
    // 5: tableHeaderRight
    `<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    // 6: text
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
    // 7: muted
    `<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
    // 8: euro
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    // 9: mutedEuro
    `<xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    // 10: qty
    `<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    // 11: integer
    `<xf numFmtId="1" fontId="3" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    // 12: percent
    `<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    // 13: subtotalLabel
    `<xf numFmtId="0" fontId="3" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    // 14: subtotalEuro
    `<xf numFmtId="164" fontId="3" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    // 15: grandTotalLabel
    `<xf numFmtId="0" fontId="5" fillId="4" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    // 16: grandTotalEuro
    `<xf numFmtId="164" fontId="5" fillId="4" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `</cellXfs>`,
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>`,
    `</styleSheet>`,
  ].join("");
}

function buildWorksheetXml(sheet: XlsxSheetSpec): string {
  const colsXml =
    sheet.columnWidths.length > 0
      ? `<cols>${sheet.columnWidths
          .map(
            (w, idx) =>
              `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`,
          )
          .join("")}</cols>`
      : "";

  const rowsXml = sheet.rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const htAttr = row.height ? ` ht="${row.height}" customHeight="1"` : "";
      const cellsXml = row.cells
        .map((cell, cIdx) => {
          if (!cell) return "";
          const ref = `${colLetters(cIdx)}${rowNum}`;
          const s = STYLE_INDEX[cell.style ?? "default"];
          if (cell.kind === "string") {
            return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(
              cell.value,
            )}</t></is></c>`;
          }
          if (cell.kind === "number") {
            const finite = Number.isFinite(cell.value) ? cell.value : 0;
            return `<c r="${ref}" s="${s}"><v>${finite}</v></c>`;
          }
          const cached = Number.isFinite(cell.cachedValue) ? cell.cachedValue : 0;
          return `<c r="${ref}" s="${s}"><f>${escapeXml(cell.formula)}</f><v>${cached}</v></c>`;
        })
        .join("");
      return `<row r="${rowNum}"${htAttr}>${cellsXml}</row>`;
    })
    .join("");

  return [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`,
    `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`,
    colsXml,
    `<sheetData>${rowsXml}</sheetData>`,
    `<pageSetup orientation="landscape" paperSize="9"/>`,
    `</worksheet>`,
  ].join("");
}

/** Precomputed IEEE 802.3 CRC-32 lookup table for PKZIP archive generation. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Packs UTF-8 files into a standard PKZIP buffer (Stored mode, 100% portable). */
function createZipArchive(files: { path: string; content: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const entries = files.map((f) => {
    const nameBytes = enc.encode(f.path);
    const dataBytes = enc.encode(f.content);
    return {
      nameBytes,
      dataBytes,
      crc: crc32(dataBytes),
      offset: 0,
    };
  });

  let localTotal = 0;
  for (const e of entries) {
    e.offset = localTotal;
    localTotal += 30 + e.nameBytes.length + e.dataBytes.length;
  }

  let centralTotal = 0;
  for (const e of entries) {
    centralTotal += 46 + e.nameBytes.length;
  }

  const out = new Uint8Array(localTotal + centralTotal + 22);
  const view = new DataView(out.buffer);
  let pos = 0;

  // Fixed valid DOS date/time (2026-01-01 12:00:00) for deterministic archives
  const dosTime = (12 << 11) | (0 << 5) | 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const e of entries) {
    view.setUint32(pos, 0x04034b50, true); // Local file header signature
    view.setUint16(pos + 4, 20, true); // Version needed (2.0)
    view.setUint16(pos + 6, 0x0800, true); // UTF-8 filename flag
    view.setUint16(pos + 8, 0, true); // Compression method: 0 (Store)
    view.setUint16(pos + 10, dosTime, true);
    view.setUint16(pos + 12, dosDate, true);
    view.setUint32(pos + 14, e.crc, true);
    view.setUint32(pos + 18, e.dataBytes.length, true);
    view.setUint32(pos + 22, e.dataBytes.length, true);
    view.setUint16(pos + 26, e.nameBytes.length, true);
    view.setUint16(pos + 28, 0, true);
    pos += 30;
    out.set(e.nameBytes, pos);
    pos += e.nameBytes.length;
    out.set(e.dataBytes, pos);
    pos += e.dataBytes.length;
  }

  const centralStart = pos;
  for (const e of entries) {
    view.setUint32(pos, 0x02014b50, true); // Central directory file header signature
    view.setUint16(pos + 4, 20, true); // Version made by
    view.setUint16(pos + 6, 20, true); // Version needed
    view.setUint16(pos + 8, 0x0800, true); // UTF-8 filename flag
    view.setUint16(pos + 10, 0, true); // Store
    view.setUint16(pos + 12, dosTime, true);
    view.setUint16(pos + 14, dosDate, true);
    view.setUint32(pos + 16, e.crc, true);
    view.setUint32(pos + 20, e.dataBytes.length, true);
    view.setUint32(pos + 24, e.dataBytes.length, true);
    view.setUint16(pos + 28, e.nameBytes.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, e.offset, true);
    pos += 46;
    out.set(e.nameBytes, pos);
    pos += e.nameBytes.length;
  }

  // End of central directory record
  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, entries.length, true);
  view.setUint16(pos + 10, entries.length, true);
  view.setUint32(pos + 12, centralTotal, true);
  view.setUint32(pos + 16, centralStart, true);
  view.setUint16(pos + 20, 0, true);

  return out;
}

/** Builds a complete single-sheet .xlsx file buffer from a sheet specification. */
export function buildXlsxWorkbook(sheet: XlsxSheetSpec): Uint8Array {
  // Excel sheet names max 31 chars, no : \ / ? * [ ]
  const safeSheetName =
    sheet.name.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31) || "Sheet1";

  const contentTypes = [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`,
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`,
    `<Default Extension="xml" ContentType="application/xml"/>`,
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`,
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
    `</Types>`,
  ].join("");

  const rootRels = [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`,
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>`,
    `</Relationships>`,
  ].join("");

  const workbookXml = [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`,
    `<sheets><sheet name="${escapeXml(safeSheetName)}" sheetId="1" r:id="rId1"/></sheets>`,
    `</workbook>`,
  ].join("");

  const workbookRels = [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`,
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>`,
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    `</Relationships>`,
  ].join("");

  return createZipArchive([
    { path: "[Content_Types].xml", content: contentTypes },
    { path: "_rels/.rels", content: rootRels },
    { path: "xl/workbook.xml", content: workbookXml },
    { path: "xl/_rels/workbook.xml.rels", content: workbookRels },
    { path: "xl/styles.xml", content: buildStylesXml() },
    { path: "xl/worksheets/sheet1.xml", content: buildWorksheetXml(sheet) },
  ]);
}
