/**
 * @file exportData.js
 * @description Utilitas murni tanpa dependensi eksternal untuk menghasilkan file
 * Microsoft Excel (.xlsx - Office Open XML) dan dokumen PDF (.pdf - PDF 1.4)
 * langsung di browser atau Node.js, lengkap dengan sanitasi formula Excel & pagination PDF.
 */

const textEncoder = new TextEncoder();

// ============================================================================
// 1. Helpers Sanitasi & Format
// ============================================================================

/**
 * Mencegah Excel Formula Injection (=, +, -, @, tab, CR di awal teks).
 * @param {string} str
 * @returns {string}
 */
export function sanitizeSpreadsheetText(str) {
  const value = String(str ?? '');
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSheetName(name, fallbackIndex = 1) {
  const cleaned = String(name || `Sheet${fallbackIndex}`)
    .replace(/[:\\/?*[\]]/g, ' ')
    .trim()
    .slice(0, 31);
  return cleaned || `Sheet${fallbackIndex}`;
}

function columnIndexToLetters(index) {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/**
 * Mengonversi teks agar aman untuk font standar PDF (Helvetica / WinAnsi).
 * @param {unknown} input
 * @returns {string}
 */
function toPdfSafeText(input) {
  return String(input ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\r?\n/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
}

function escapePdfString(str) {
  return toPdfSafeText(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateText(text, maxChars) {
  const clean = toPdfSafeText(text);
  if (clean.length <= maxChars) return clean;
  if (maxChars <= 3) return clean.slice(0, maxChars);
  return `${clean.slice(0, maxChars - 3)}...`;
}

export function formatExportDateStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ============================================================================
// 2. CRC32 & ZIP Builder (STORE / Method 0) untuk File .xlsx Asli
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(files) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = textEncoder.encode(file.name);
    const dataBytes =
      file.data instanceof Uint8Array ? file.data : textEncoder.encode(String(file.data));
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // method 0 = STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralChunks.reduce((sum, c) => sum + c.length, 0);

  // End of Central Directory (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalLength);
  let cursor = 0;

  for (const chunk of localChunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  for (const chunk of centralChunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  output.set(eocd, cursor);
  return output;
}

function buildWorksheetXml(columns, rows) {
  const safeCols = Array.isArray(columns) ? columns : [];
  const safeRows = Array.isArray(rows) ? rows : [];

  const colWidths = safeCols.map((col, colIdx) => {
    let maxLen = String(col.label || '').length;
    for (const row of safeRows) {
      const rawVal = Array.isArray(row) ? row[colIdx] : row?.[col.key];
      const len = String(rawVal ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return Math.min(Math.max(maxLen + 4, col.minWidth || 12), col.maxWidth || 45);
  });

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const headerCells = safeCols
    .map((col, colIdx) => {
      const ref = `${columnIndexToLetters(colIdx)}1`;
      const safeLabel = escapeXml(sanitizeSpreadsheetText(col.label));
      return `<c r="${ref}" t="inlineStr" s="1"><is><t>${safeLabel}</t></is></c>`;
    })
    .join('');

  const dataRowsXml = safeRows
    .map((row, rowIdx) => {
      const excelRowNum = rowIdx + 2;
      const cellsXml = safeCols
        .map((col, colIdx) => {
          const ref = `${columnIndexToLetters(colIdx)}${excelRowNum}`;
          const rawVal = Array.isArray(row) ? row[colIdx] : row?.[col.key];

          if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
            return `<c r="${ref}" t="n"><v>${rawVal}</v></c>`;
          }
          const safeText = escapeXml(sanitizeSpreadsheetText(rawVal ?? ''));
          return `<c r="${ref}" t="inlineStr"><is><t>${safeText}</t></is></c>`;
        })
        .join('');
      return `<row r="${excelRowNum}">${cellsXml}</row>`;
    })
    .join('');

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>` +
    `<row r="1" ht="22" customHeight="1">${headerCells}</row>` +
    `${dataRowsXml}` +
    `</sheetData>` +
    `</worksheet>`
  );
}

/**
 * Menghasilkan byte array file Excel (.xlsx) asli dengan dukungan multi-worksheet.
 *
 * @param {Array<{ name: string, columns: Array<{ key: string, label: string }>, rows: Array<Object> }>} sheets
 * @returns {Uint8Array}
 */
export function generateXlsxBytes(sheets) {
  const safeSheets =
    Array.isArray(sheets) && sheets.length > 0
      ? sheets
      : [{ name: 'Data', columns: [{ key: 'info', label: 'Info' }], rows: [] }];

  const sheetOverrides = safeSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `${sheetOverrides}` +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookSheetsXml = safeSheets
    .map((sheet, i) => {
      const sheetName = escapeXml(sanitizeSheetName(sheet.name, i + 1));
      return `<sheet name="${sheetName}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`;
    })
    .join('');

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>${workbookSheetsXml}</sheets>` +
    `</workbook>`;

  const workbookRelsEntries = safeSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('');

  const stylesRelId = safeSheets.length + 1;
  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `${workbookRelsEntries}` +
    `<Relationship Id="rId${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2">` +
    `<font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="3">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF4F46E5"/><bgColor indexed="64"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="2">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `</cellXfs>` +
    `</styleSheet>`;

  const archiveFiles = [
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'xl/workbook.xml', data: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
    { name: 'xl/styles.xml', data: stylesXml },
  ];

  safeSheets.forEach((sheet, i) => {
    archiveFiles.push({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: buildWorksheetXml(sheet.columns, sheet.rows),
    });
  });

  return buildZipArchive(archiveFiles);
}

// ============================================================================
// 3. Generator Dokumen PDF 1.4 Vektor Multi-Halaman (A4 Landscape)
// ============================================================================

/**
 * Menghasilkan byte array dokumen PDF (.pdf) vektor dengan header NowPlaying,
 * ringkasan metrik opsional, tabel bergaris zebra, dan pagination otomatis.
 *
 * @param {Object} report
 * @param {string} report.title - Judul laporan
 * @param {string} [report.subtitle] - Subjudul laporan
 * @param {Array<{ label: string, value: string|number }>} [report.summary] - Ringkasan KPI
 * @param {Array<{ key: string, label: string, weight?: number }>} report.columns - Kolom tabel
 * @param {Array<Object>} report.rows - Baris data
 * @returns {Uint8Array}
 */
export function generatePdfBytes({ title, subtitle = '', summary = [], columns = [], rows = [] }) {
  const PAGE_W = 842; // A4 Landscape width (pt)
  const PAGE_H = 595; // A4 Landscape height (pt)
  const MARGIN_X = 36;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const ROW_H = 22;
  const HEADER_ROW_H = 24;
  const BOTTOM_LIMIT = 46;

  const safeCols = Array.isArray(columns) && columns.length > 0
    ? columns
    : [{ key: 'info', label: 'Data', weight: 1 }];
  const totalWeight = safeCols.reduce((acc, col) => acc + (col.weight || 1), 0);
  const colWidths = safeCols.map((col) => ((col.weight || 1) / totalWeight) * CONTENT_W);

  const pagesContent = [];
  let cmds = [];
  let cursorY = PAGE_H - 36;

  const drawText = (x, y, text, { font = 'F1', size = 9, rgb = '0.1 0.12 0.18' } = {}) => {
    cmds.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${escapePdfString(text)}) Tj ET`);
  };

  const drawRect = (x, y, w, h, fillRgb) => {
    cmds.push(`${fillRgb} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  };

  const drawLine = (x1, y1, x2, y2, strokeRgb = '0.86 0.88 0.92', width = 0.6) => {
    cmds.push(`${strokeRgb} RG ${width} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
  };

  const drawTableHeader = () => {
    const topY = cursorY - HEADER_ROW_H;
    drawRect(MARGIN_X, topY, CONTENT_W, HEADER_ROW_H, '0.31 0.27 0.90'); // Indigo-600
    let colX = MARGIN_X;
    safeCols.forEach((col, idx) => {
      const maxChars = Math.max(4, Math.floor((colWidths[idx] - 10) / 5.2));
      drawText(colX + 6, topY + 8, truncateText(col.label, maxChars), {
        font: 'F2',
        size: 9,
        rgb: '1 1 1',
      });
      colX += colWidths[idx];
    });
    cursorY = topY;
  };

  const startNewPage = (isFirstPage = false) => {
    if (!isFirstPage && cmds.length > 0) {
      pagesContent.push(cmds);
      cmds = [];
    }

    cursorY = PAGE_H - 34;

    if (isFirstPage) {
      // Banner header gelap NowPlaying
      const bannerH = 62;
      const bannerY = PAGE_H - 28 - bannerH;
      drawRect(MARGIN_X, bannerY, CONTENT_W, bannerH, '0.07 0.09 0.16');
      drawText(MARGIN_X + 16, bannerY + 37, `NowPlaying - ${title || 'Laporan Media'}`, {
        font: 'F2',
        size: 16,
        rgb: '1 1 1',
      });
      const subLine = subtitle
        ? `${subtitle}  |  Diekspor: ${formatExportDateStamp()}`
        : `Diekspor pada: ${formatExportDateStamp()}`;
      drawText(MARGIN_X + 16, bannerY + 17, subLine, {
        font: 'F1',
        size: 9,
        rgb: '0.78 0.82 0.94',
      });
      cursorY = bannerY - 14;

      // Strip ringkasan KPI jika tersedia
      if (Array.isArray(summary) && summary.length > 0) {
        const cardH = 38;
        const gap = 10;
        const cardW = (CONTENT_W - gap * (summary.length - 1)) / summary.length;
        const cardY = cursorY - cardH;

        summary.forEach((item, idx) => {
          const cx = MARGIN_X + idx * (cardW + gap);
          drawRect(cx, cardY, cardW, cardH, '0.95 0.96 0.99');
          drawLine(cx, cardY, cx + cardW, cardY, '0.82 0.84 0.92', 0.8);
          drawText(cx + 10, cardY + 24, truncateText(item.label, 28), {
            font: 'F1',
            size: 8,
            rgb: '0.35 0.40 0.50',
          });
          drawText(cx + 10, cardY + 9, truncateText(String(item.value ?? '-'), 28), {
            font: 'F2',
            size: 11,
            rgb: '0.12 0.16 0.25',
          });
        });

        cursorY = cardY - 14;
      }
    } else {
      drawText(MARGIN_X, cursorY - 6, `NowPlaying - ${title || 'Laporan Media'} (Lanjutan)`, {
        font: 'F2',
        size: 11,
        rgb: '0.20 0.24 0.35',
      });
      cursorY -= 20;
    }

    drawTableHeader();
  };

  startNewPage(true);

  const safeRows = Array.isArray(rows) ? rows : [];
  if (safeRows.length === 0) {
    const emptyY = cursorY - ROW_H;
    drawRect(MARGIN_X, emptyY, CONTENT_W, ROW_H, '0.98 0.98 0.99');
    drawText(MARGIN_X + 8, emptyY + 7, 'Tidak ada data untuk ditampilkan.', {
      font: 'F1',
      size: 9,
      rgb: '0.45 0.48 0.55',
    });
  } else {
    safeRows.forEach((row, rowIdx) => {
      if (cursorY - ROW_H < BOTTOM_LIMIT) {
        startNewPage(false);
      }

      const rowBottomY = cursorY - ROW_H;
      if (rowIdx % 2 === 1) {
        drawRect(MARGIN_X, rowBottomY, CONTENT_W, ROW_H, '0.96 0.97 0.99');
      }
      drawLine(MARGIN_X, rowBottomY, MARGIN_X + CONTENT_W, rowBottomY, '0.89 0.91 0.94', 0.5);

      let colX = MARGIN_X;
      safeCols.forEach((col, colIdx) => {
        const rawVal = Array.isArray(row) ? row[colIdx] : row?.[col.key];
        const maxChars = Math.max(4, Math.floor((colWidths[colIdx] - 10) / 4.8));
        drawText(colX + 6, rowBottomY + 7, truncateText(rawVal ?? '-', maxChars), {
          font: 'F1',
          size: 8.5,
          rgb: '0.14 0.17 0.24',
        });
        colX += colWidths[colIdx];
      });

      cursorY = rowBottomY;
    });
  }

  pagesContent.push(cmds);

  // Tambahkan footer nomor halaman ke setiap halaman
  const totalPages = pagesContent.length;
  const finalPageStreams = pagesContent.map((pageCmds, idx) => {
    const footer = [
      `0.85 0.87 0.91 RG 0.5 w ${MARGIN_X} 34 m ${PAGE_W - MARGIN_X} 34 l S`,
      `BT /F1 8 Tf 0.45 0.50 0.58 rg 1 0 0 1 ${MARGIN_X} 20 Tm (${escapePdfString(
        'NowPlaying Media & Literacy Tracker'
      )}) Tj ET`,
      `BT /F1 8 Tf 0.45 0.50 0.58 rg 1 0 0 1 ${PAGE_W - MARGIN_X - 75} 20 Tm (${escapePdfString(
        `Halaman ${idx + 1} / ${totalPages}`
      )}) Tj ET`,
    ];
    return [...pageCmds, ...footer].join('\n');
  });

  // Susun objek PDF 1.4:
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold,
  // 5.. : pasangan (Page obj, Content stream obj)
  const objects = [];
  const pageObjectIds = [];

  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(''); // placeholder Pages object (id 2)
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  for (const streamText of finalPageStreams) {
    const pageObjId = objects.length + 1;
    const contentObjId = pageObjId + 1;
    pageObjectIds.push(pageObjId);

    const streamBytesLength = textEncoder.encode(streamText).length;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    objects.push(`<< /Length ${streamBytesLength} >>\nstream\n${streamText}\nendstream`);
  }

  objects[1] = `<< /Type /Pages /Kids [${pageObjectIds
    .map((id) => `${id} 0 R`)
    .join(' ')}] /Count ${pageObjectIds.length} >>`;

  const chunks = [];
  const offsets = [0];
  let byteOffset = 0;

  const pushStr = (s) => {
    const bytes = textEncoder.encode(s);
    chunks.push(bytes);
    byteOffset += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  objects.forEach((body, idx) => {
    offsets.push(byteOffset);
    pushStr(`${idx + 1} 0 obj\n${body}\nendobj\n`);
  });

  const xrefOffset = byteOffset;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const result = new Uint8Array(byteOffset);
  let pos = 0;
  for (const chunk of chunks) {
    result.set(chunk, pos);
    pos += chunk.length;
  }
  return result;
}

// ============================================================================
// 4. Browser Download Helpers
// ============================================================================

function triggerBrowserDownload(bytes, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Mengekspor data ke file Microsoft Excel (.xlsx) dan memicu unduhan di browser.
 * @param {string} baseFilename - Nama file tanpa ekstensi
 * @param {Array<{ name: string, columns: Array<Object>, rows: Array<Object> }>} sheets
 */
export function exportToExcel(baseFilename, sheets) {
  const bytes = generateXlsxBytes(sheets);
  const safeBase = String(baseFilename || 'nowplaying-export').replace(/[^a-zA-Z0-9_-]/g, '-');
  triggerBrowserDownload(
    bytes,
    `${safeBase}-${formatExportDateStamp()}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  return bytes;
}

/**
 * Mengekspor laporan ke file PDF (.pdf) dan memicu unduhan di browser.
 * @param {string} baseFilename - Nama file tanpa ekstensi
 * @param {Object} report - Konfigurasi laporan PDF ({ title, subtitle, summary, columns, rows })
 */
export function exportToPdf(baseFilename, report) {
  const bytes = generatePdfBytes(report);
  const safeBase = String(baseFilename || 'nowplaying-export').replace(/[^a-zA-Z0-9_-]/g, '-');
  triggerBrowserDownload(
    bytes,
    `${safeBase}-${formatExportDateStamp()}.pdf`,
    'application/pdf'
  );
  return bytes;
}
