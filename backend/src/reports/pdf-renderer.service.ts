import { Injectable } from '@nestjs/common';

export interface PdfSection {
  heading: string;
  lines: string[];
}

export interface WeeklyReportPdfPayload {
  title: string;
  subtitle: string;
  athleteName: string;
  disclaimer: string;
  sections: PdfSection[];
}

export function sanitizeAndEscapePdfLiteral(
  raw: string,
  maxLength = 300,
): string {
  const normalized = String(raw ?? '')
    .replace(/[\x00-\x1F\x7F]+/g, ' ')
    .replace(/[→➔]/g, '->')
    .replace(/[—–]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[·•]/g, '|')
    .replace(/±/g, '+/-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);

  return normalized
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars = 84): string[] {
  const clean = text.replace(/[\x00-\x1F\x7F]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    if (!line) {
      line = w;
    } else if (line.length + 1 + w.length <= maxChars) {
      line += ` ${w}`;
    } else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out;
}

@Injectable()
export class PdfRendererService {
  renderWeeklyReportPdf(payload: WeeklyReportPdfPayload): Buffer {
    type DrawRow = { text: string; size: number; bold: boolean; gapAfter: number };
    const rows: DrawRow[] = [];

    rows.push({ text: payload.title, size: 16, bold: true, gapAfter: 6 });
    rows.push({ text: payload.subtitle, size: 10, bold: false, gapAfter: 4 });
    rows.push({
      text: `Athlete: ${payload.athleteName}`,
      size: 10,
      bold: false,
      gapAfter: 12,
    });

    for (const section of payload.sections) {
      rows.push({ text: section.heading, size: 12, bold: true, gapAfter: 6 });
      for (const line of section.lines) {
        const wrapped = wrapText(line, 86);
        for (const chunk of wrapped) {
          rows.push({ text: chunk, size: 10, bold: false, gapAfter: 4 });
        }
      }
      rows.push({ text: '', size: 8, bold: false, gapAfter: 6 });
    }

    for (const dLine of wrapText(payload.disclaimer, 88)) {
      rows.push({ text: dLine, size: 8, bold: false, gapAfter: 4 });
    }

    // Paginate rows into A4 pages (595 x 842 pt)
    const pages: DrawRow[][] = [];
    let currentPage: DrawRow[] = [];
    let y = 788;
    const minY = 56;

    for (const row of rows) {
      const lineHeight = row.size + row.gapAfter + 2;
      if (y - lineHeight < minY && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [];
        y = 788;
      }
      currentPage.push(row);
      y -= lineHeight;
    }
    if (currentPage.length > 0) {
      pages.push(currentPage);
    }

    // Object numbering:
    // 1 = Catalog, 2 = Pages, 3 = Font Helvetica, 4 = Font Helvetica-Bold
    // Then each page i has Content object & Page object
    const objects: Array<{ id: number; body: string }> = [];
    const pageObjectIds: number[] = [];

    let nextObjId = 5;
    const pageObjects: Array<{ pageId: number; contentId: number; stream: string }> = [];

    for (const pageRows of pages) {
      const contentId = nextObjId++;
      const pageId = nextObjId++;
      pageObjectIds.push(pageId);

      let curY = 788;
      const ops: string[] = ['BT'];
      for (const row of pageRows) {
        if (row.text.length > 0) {
          const fontRef = row.bold ? '/F2' : '/F1';
          const escaped = sanitizeAndEscapePdfLiteral(row.text, 220);
          ops.push(`${fontRef} ${row.size} Tf`);
          ops.push(`1 0 0 1 48 ${curY} Tm`);
          ops.push(`(${escaped}) Tj`);
        }
        curY -= row.size + row.gapAfter + 2;
      }
      ops.push('ET');
      const stream = ops.join('\n');
      pageObjects.push({ pageId, contentId, stream });
    }

    objects.push({
      id: 1,
      body: `<< /Type /Catalog /Pages 2 0 R >>`,
    });
    objects.push({
      id: 2,
      body: `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`,
    });
    objects.push({
      id: 3,
      body: `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,
    });
    objects.push({
      id: 4,
      body: `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`,
    });

    for (const p of pageObjects) {
      const byteLen = Buffer.byteLength(p.stream, 'latin1');
      objects.push({
        id: p.contentId,
        body: `<< /Length ${byteLen} >>\nstream\n${p.stream}\nendstream`,
      });
      objects.push({
        id: p.pageId,
        body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${p.contentId} 0 R >>`,
      });
    }

    objects.sort((a, b) => a.id - b.id);

    const chunks: string[] = ['%PDF-1.4\n'];
    let offset = Buffer.byteLength(chunks[0], 'latin1');
    const offsets: number[] = [0];

    for (const obj of objects) {
      offsets[obj.id] = offset;
      const serialized = `${obj.id} 0 obj\n${obj.body}\nendobj\n`;
      chunks.push(serialized);
      offset += Buffer.byteLength(serialized, 'latin1');
    }

    const xrefStart = offset;
    const totalObjs = objects.length + 1;
    const xrefLines = [`xref\n0 ${totalObjs}\n0000000000 65535 f \n`];
    for (let i = 1; i < totalObjs; i++) {
      xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    const trailer = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

    return Buffer.from([...chunks, ...xrefLines, trailer].join(''), 'latin1');
  }
}
