import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

function wrapTextLines(text: string, maxCharsPerLine: number): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      out.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > maxCharsPerLine) {
        if (line) out.push(line);
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

// WinAnsi safe sanitizer for pdf-lib standard fonts
function toPdfSafeText(input: string): string {
  return input
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/•/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

export async function generatePdfExport(title: string, subject: string, content: string): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 54;
  const lineHeight = 16;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  // Header brand
  page.drawText('EDUVERSE AI  |  VELTRIX-AETHER', {
    x: margin,
    y,
    size: 9,
    font: fontBold,
    color: rgb(0.28, 0.34, 0.68),
  });
  y -= 24;

  // Title
  const safeTitle = toPdfSafeText(title).slice(0, 120);
  page.drawText(safeTitle, {
    x: margin,
    y,
    size: 18,
    font: fontBold,
    color: rgb(0.08, 0.1, 0.16),
  });
  y -= 20;

  page.drawText(toPdfSafeText(`Subject: ${subject || 'General'}   |   Generated ${new Date().toISOString().slice(0, 10)}`), {
    x: margin,
    y,
    size: 10,
    font: fontRegular,
    color: rgb(0.4, 0.45, 0.55),
  });
  y -= 14;

  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.84, 0.86, 0.92),
  });
  y -= 22;

  const lines = wrapTextLines(toPdfSafeText(content), 84);
  for (const rawLine of lines) {
    if (y < margin + 32) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }

    const isHeading = rawLine.startsWith('#');
    const cleanLine = rawLine.replace(/^#+\s*/, '');
    if (!cleanLine) {
      y -= 8;
      continue;
    }

    page.drawText(cleanLine, {
      x: margin,
      y,
      size: isHeading ? 13 : 10.5,
      font: isHeading ? fontBold : fontRegular,
      color: isHeading ? rgb(0.12, 0.16, 0.32) : rgb(0.16, 0.18, 0.24),
    });
    y -= isHeading ? lineHeight + 4 : lineHeight;
  }

  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`Page ${idx + 1} of ${pages.length}`, {
      x: pageWidth - margin - 70,
      y: 26,
      size: 9,
      font: fontRegular,
      color: rgb(0.5, 0.54, 0.62),
    });
  });

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

export async function generateDocxExport(title: string, subject: string, content: string): Promise<Buffer> {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const paragraphs: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Subject: ${subject || 'General'}  •  EDUVERSE AI by VELTRIX-AETHER`,
          italics: true,
          color: '64748B',
          size: 20,
        }),
      ],
      spacing: { after: 280 },
    }),
  ];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      paragraphs.push(new Paragraph({ text: '', spacing: { after: 120 } }));
      continue;
    }
    if (trimmed.startsWith('## ')) {
      paragraphs.push(
        new Paragraph({
          text: trimmed.replace(/^##\s+/, ''),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
        }),
      );
    } else if (trimmed.startsWith('# ')) {
      paragraphs.push(
        new Paragraph({
          text: trimmed.replace(/^#\s+/, ''),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 },
        }),
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      paragraphs.push(
        new Paragraph({
          text: trimmed.slice(2),
          bullet: { level: 0 },
          spacing: { after: 80 },
        }),
      );
    } else {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: trimmed, size: 22 })],
          spacing: { after: 120 },
        }),
      );
    }
  }

  const doc = new Document({
    sections: [{ children: paragraphs }],
  });

  return Packer.toBuffer(doc);
}
