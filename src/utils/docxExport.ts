import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ParagraphChild,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertInchesToTwip,
} from 'docx';

export interface DocxExportOptions {
  title: string;
  organizationName: string;
  toolName?: string;
  createdAt?: string;
  markdown: string;
}

type InlineStyle = {
  bold?: boolean;
  italics?: boolean;
  code?: boolean;
};

const CONTENT_WIDTH_DXA = 9360; // 8.5in page width minus 2 x 1in margins
const ORDERED_LIST_REF = 'launchpad-ordered-list';

function sanitizeFileName(title: string): string {
  const cleaned = title.replace(/[^a-z0-9]/gi, '_').toLowerCase().replace(/_+/g, '_').replace(/^_|_$/g, '');
  return `${cleaned || 'marketing_deliverable'}.docx`;
}

function makeTextRun(text: string, style: InlineStyle = {}, extra: Partial<{ color: string; size: number }> = {}): TextRun {
  if (style.code) {
    return new TextRun({
      text,
      bold: style.bold,
      italics: style.italics,
      font: 'Consolas',
      size: extra.size ?? 20,
      color: extra.color ?? '0F172A',
      shading: {
        type: ShadingType.CLEAR,
        fill: 'F1F5F9',
        color: 'auto',
      },
    });
  }
  return new TextRun({
    text,
    bold: style.bold,
    italics: style.italics,
    font: 'Calibri',
    size: extra.size ?? 22,
    color: extra.color ?? '1E293B',
  });
}

function parseInlineSegment(text: string, style: InlineStyle = {}): ParagraphChild[] {
  const normalized = text.replace(/<br\s*\/?>/gi, ' ');
  const results: ParagraphChild[] = [];
  // Matches: [label](https://...), `code`, ***bold italic***, **bold**, __bold__, *italic*, _italic_
  const tokenRegex =
    /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|\*\*\*([^*]+?)\*\*\*|___([^_]+?)___|\*\*([^*]+?)\*\*|__([^_]+?)__|\*([^*\n]+?)\*|(?<![a-zA-Z0-9])_([^_\n]+?)_(?![a-zA-Z0-9]))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      results.push(makeTextRun(normalized.slice(lastIndex, match.index), style));
    }

    if (match[2] !== undefined && match[3] !== undefined) {
      results.push(
        new ExternalHyperlink({
          link: match[3],
          children: [
            new TextRun({
              text: match[2],
              style: 'Hyperlink',
              bold: style.bold,
              italics: style.italics,
              font: 'Calibri',
              size: 22,
              color: 'E11D48',
              underline: {},
            }),
          ],
        })
      );
    } else if (match[4] !== undefined) {
      results.push(makeTextRun(match[4], { ...style, code: true }));
    } else if (match[5] !== undefined || match[6] !== undefined) {
      const inner = match[5] ?? match[6] ?? '';
      results.push(...parseInlineSegment(inner, { ...style, bold: true, italics: true }));
    } else if (match[7] !== undefined || match[8] !== undefined) {
      const inner = match[7] ?? match[8] ?? '';
      results.push(...parseInlineSegment(inner, { ...style, bold: true }));
    } else if (match[9] !== undefined || match[10] !== undefined) {
      const inner = match[9] ?? match[10] ?? '';
      results.push(...parseInlineSegment(inner, { ...style, italics: true }));
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    results.push(makeTextRun(normalized.slice(lastIndex), style));
  }

  return results;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  return stripped.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isDividerLine(line: string): boolean {
  return /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line);
}

function parseBulletLine(line: string): { level: number; text: string } | null {
  const m = line.match(/^(\s*)[-*+]\s+(.*)$/);
  if (!m) return null;
  const spaces = m[1].replace(/\t/g, '  ').length;
  const level = Math.min(Math.floor(spaces / 2), 3);
  return { level, text: m[2] };
}

function parseOrderedLine(line: string): { level: number; text: string } | null {
  const m = line.match(/^(\s*)\d+[.)]\s+(.*)$/);
  if (!m) return null;
  const spaces = m[1].replace(/\t/g, '  ').length;
  const level = Math.min(Math.floor(spaces / 2), 3);
  return { level, text: m[2] };
}

function parseHeadingLine(line: string): { level: 1 | 2 | 3; text: string } | null {
  const m = line.match(/^\s*(#{1,6})\s+(.+?)\s*#*$/);
  if (!m) return null;
  const hashes = m[1].length;
  const level: 1 | 2 | 3 = hashes <= 1 ? 1 : hashes === 2 ? 2 : 3;
  return { level, text: m[2] };
}

function buildDividerParagraph(): Paragraph {
  return new Paragraph({
    spacing: { before: 160, after: 160 },
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        size: 6,
        space: 1,
        color: 'CBD5E1',
      },
    },
    children: [],
  });
}

function buildDocxTable(headerCells: string[], bodyRows: string[][]): Table {
  const colCount = Math.max(
    headerCells.length,
    ...bodyRows.map((row) => row.length),
    1
  );
  const colWidth = Math.floor(CONTENT_WIDTH_DXA / colCount);
  const columnWidths = Array.from({ length: colCount }, (_, idx) =>
    idx === colCount - 1 ? CONTENT_WIDTH_DXA - colWidth * (colCount - 1) : colWidth
  );

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  };

  const makeCells = (cells: string[], isHeader: boolean): TableCell[] =>
    Array.from({ length: colCount }, (_, idx) => {
      const rawText = cells[idx] ?? '';
      return new TableCell({
        width: { size: columnWidths[idx], type: WidthType.DXA },
        borders: cellBorders,
        margins: { top: 100, bottom: 100, left: 140, right: 140 },
        shading: isHeader
          ? { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' }
          : undefined,
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0, line: 276 },
            children: parseInlineSegment(rawText, isHeader ? { bold: true } : {}),
          }),
        ],
      });
    });

  return new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    columnWidths,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: makeCells(headerCells, true),
      }),
      ...bodyRows.map(
        (row) =>
          new TableRow({
            cantSplit: true,
            children: makeCells(row, false),
          })
      ),
    ],
  });
}

function markdownToDocxBlocks(markdown: string): Array<Paragraph | Table> {
  const lines = (markdown || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: Array<Paragraph | Table> = [];
  let orderedListInstance = 1;
  let inOrderedList = false;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Blank line ends current ordered list block cleanly
    if (!line.trim()) {
      inOrderedList = false;
      i += 1;
      continue;
    }

    // Fenced code block
    if (/^\s*```/.test(line)) {
      inOrderedList = false;
      i += 1;
      const codeLines: string[] = [];
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && /^\s*```/.test(lines[i])) {
        i += 1;
      }
      for (const codeLine of codeLines.length > 0 ? codeLines : ['']) {
        blocks.push(
          new Paragraph({
            spacing: { before: 20, after: 20, line: 260 },
            indent: { left: 240, right: 240 },
            shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
            children: [
              new TextRun({
                text: codeLine || ' ',
                font: 'Consolas',
                size: 19,
                color: '0F172A',
              }),
            ],
          })
        );
      }
      continue;
    }

    // GFM Table: current line has pipes and next line is a separator line
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      inOrderedList = false;
      const headerCells = splitTableRow(line);
      i += 2; // Skip header + separator
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        bodyRows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push(buildDocxTable(headerCells, bodyRows));
      blocks.push(
        new Paragraph({
          spacing: { before: 0, after: 120 },
          children: [],
        })
      );
      continue;
    }

    // Horizontal divider
    if (isDividerLine(line)) {
      inOrderedList = false;
      blocks.push(buildDividerParagraph());
      i += 1;
      continue;
    }

    // Headings (H1 - H3)
    const heading = parseHeadingLine(line);
    if (heading) {
      inOrderedList = false;
      const headingLevelMap = {
        1: HeadingLevel.HEADING_1,
        2: HeadingLevel.HEADING_2,
        3: HeadingLevel.HEADING_3,
      } as const;
      blocks.push(
        new Paragraph({
          heading: headingLevelMap[heading.level],
          spacing: {
            before: heading.level === 1 ? 260 : heading.level === 2 ? 220 : 180,
            after: heading.level === 1 ? 120 : 80,
          },
          children: parseInlineSegment(heading.text, { bold: true }),
        })
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      inOrderedList = false;
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      const quoteText = quoteLines.join(' ').trim();
      blocks.push(
        new Paragraph({
          spacing: { before: 120, after: 120, line: 276 },
          indent: { left: 360 },
          border: {
            left: {
              style: BorderStyle.SINGLE,
              size: 18,
              space: 10,
              color: 'E11D48',
            },
          },
          shading: { fill: 'FFF1F2', type: ShadingType.CLEAR, color: 'auto' },
          children: parseInlineSegment(quoteText, { italics: true }),
        })
      );
      continue;
    }

    // Bullet list
    const bullet = parseBulletLine(line);
    if (bullet) {
      inOrderedList = false;
      blocks.push(
        new Paragraph({
          bullet: { level: bullet.level },
          spacing: { before: 40, after: 60, line: 276 },
          children: parseInlineSegment(bullet.text),
        })
      );
      i += 1;
      continue;
    }

    // Numbered list
    const ordered = parseOrderedLine(line);
    if (ordered) {
      if (!inOrderedList) {
        orderedListInstance += 1;
        inOrderedList = true;
      }
      blocks.push(
        new Paragraph({
          numbering: {
            reference: ORDERED_LIST_REF,
            level: ordered.level,
            instance: orderedListInstance,
          },
          spacing: { before: 40, after: 60, line: 276 },
          children: parseInlineSegment(ordered.text),
        })
      );
      i += 1;
      continue;
    }

    // Regular paragraph (combine adjacent plain lines)
    inOrderedList = false;
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !isDividerLine(lines[i]) &&
      !parseHeadingLine(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !parseBulletLine(lines[i]) &&
      !parseOrderedLine(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push(
        new Paragraph({
          spacing: { before: 0, after: 140, line: 288 },
          children: parseInlineSegment(paraLines.join(' ')),
        })
      );
    } else {
      i += 1;
    }
  }

  return blocks;
}

export function buildDocxDocument(options: DocxExportOptions): Document {
  const safeTitle = (options.title || 'Marketing Deliverable').trim();
  const safeOrg = (options.organizationName || 'Client').trim();
  const safeTool = (options.toolName || '').trim();
  const dateLabel = options.createdAt ? new Date(options.createdAt).toLocaleDateString() : '';

  const subtitleParts = [`Generated for ${safeOrg} with Marketing Launchpad by Millennium Agency`];
  if (safeTool) subtitleParts.push(safeTool);
  if (dateLabel) subtitleParts.push(dateLabel);

  const footerText = `Generated for ${safeOrg} with Marketing Launchpad by Millennium Agency • https://mill.agency`;

  return new Document({
    title: safeTitle,
    creator: 'Marketing Launchpad by Millennium Agency',
    description: `${safeTitle} for ${safeOrg}`,
    styles: {
      default: {
        document: {
          run: {
            font: 'Calibri',
            size: 22,
            color: '1E293B',
          },
        },
        heading1: {
          run: {
            font: 'Calibri',
            size: 36,
            bold: true,
            color: '0F172A',
          },
          paragraph: {
            spacing: { before: 240, after: 120 },
          },
        },
        heading2: {
          run: {
            font: 'Calibri',
            size: 28,
            bold: true,
            color: '0F172A',
          },
          paragraph: {
            spacing: { before: 200, after: 100 },
          },
        },
        heading3: {
          run: {
            font: 'Calibri',
            size: 24,
            bold: true,
            color: '0F172A',
          },
          paragraph: {
            spacing: { before: 160, after: 80 },
          },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: ORDERED_LIST_REF,
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: '%1.',
              alignment: AlignmentType.START,
              style: {
                paragraph: {
                  indent: { left: convertInchesToTwip(0.35), hanging: convertInchesToTwip(0.22) },
                },
              },
            },
            {
              level: 1,
              format: LevelFormat.LOWER_LETTER,
              text: '%2.',
              alignment: AlignmentType.START,
              style: {
                paragraph: {
                  indent: { left: convertInchesToTwip(0.7), hanging: convertInchesToTwip(0.22) },
                },
              },
            },
            {
              level: 2,
              format: LevelFormat.LOWER_ROMAN,
              text: '%3.',
              alignment: AlignmentType.START,
              style: {
                paragraph: {
                  indent: { left: convertInchesToTwip(1.05), hanging: convertInchesToTwip(0.22) },
                },
              },
            },
            {
              level: 3,
              format: LevelFormat.DECIMAL,
              text: '%4.',
              alignment: AlignmentType.START,
              style: {
                paragraph: {
                  indent: { left: convertInchesToTwip(1.4), hanging: convertInchesToTwip(0.22) },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(1),
              right: convertInchesToTwip(1),
              bottom: convertInchesToTwip(1),
              left: convertInchesToTwip(1),
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  top: {
                    style: BorderStyle.SINGLE,
                    size: 4,
                    space: 6,
                    color: 'E2E8F0',
                  },
                },
                children: [
                  new TextRun({
                    text: footerText,
                    font: 'Calibri',
                    size: 18,
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 0, after: 80 },
            children: [
              new TextRun({
                text: safeTitle,
                bold: true,
                font: 'Calibri',
                size: 40,
                color: '0F172A',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 140 },
            children: [
              new TextRun({
                text: subtitleParts.join(' • '),
                italics: true,
                font: 'Calibri',
                size: 20,
                color: '475569',
              }),
            ],
          }),
          buildDividerParagraph(),
          ...markdownToDocxBlocks(options.markdown),
        ],
      },
    ],
  });
}

export async function exportMarkdownToDocx(options: DocxExportOptions): Promise<void> {
  const doc = buildDocxDocument(options);
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeFileName(options.title);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
