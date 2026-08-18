const fs = require("fs");
const path = require("path");
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
} = require("docx");

async function extractPdfText(pdfBuffer) {
  // pdfjs v4 ESM；用动态 import 兼容 CommonJS
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const data = new Uint8Array(pdfBuffer);
  const loadingTask = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    disableWorker: true,
  });
  const pdf = await loadingTask.promise;
  const pages = [];

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lineMap = new Map();

    for (const item of content.items) {
      if (!item.str || !item.str.trim()) continue;
      const y = Math.round(item.transform?.[5] ?? 0);
      const prev = lineMap.get(y) || [];
      prev.push({ x: item.transform?.[4] ?? 0, str: item.str });
      lineMap.set(y, prev);
    }

    const lines = [...lineMap.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, parts]) =>
        parts
          .sort((a, b) => a.x - b.x)
          .map((p) => p.str)
          .join("")
          .replace(/\s+/g, " ")
          .trim()
      )
      .filter(Boolean);

    pages.push(lines.join("\n"));
  }

  return {
    text: pages.join("\n\n").trim(),
    numpages: pdf.numPages,
  };
}

/**
 * 将 PDF Buffer 转为 Word (.docx) Buffer
 * 适合文字型 PDF；扫描件需后续加 OCR
 */
async function convertPdfToDocx(pdfBuffer, originalName = "document") {
  const data = await extractPdfText(pdfBuffer);
  const rawText = (data.text || "").replace(/\r\n/g, "\n").trim();

  if (!rawText) {
    const err = new Error(
      "No text found in this PDF. Scanned images need OCR first."
    );
    err.code = "EMPTY_PDF";
    throw err;
  }

  const blocks = rawText
    .split(/\n{2,}/)
    .map((b) => b.replace(/[ \t]+\n/g, "\n").trim())
    .filter(Boolean);

  const children = [];

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: path.basename(originalName, path.extname(originalName)),
          bold: true,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      spacing: { after: 320 },
      children: [
        new TextRun({
          text: `Converted by Moyun · ${data.numpages || "?"} pages`,
          italics: true,
          size: 18,
          color: "667085",
        }),
      ],
    })
  );

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const isShortHeading =
      lines.length === 1 &&
      lines[0].length <= 40 &&
      !/[.。;；:：]$/.test(lines[0]);

    if (isShortHeading) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 280, after: 120 },
          children: [new TextRun({ text: lines[0], bold: true })],
        })
      );
      continue;
    }

    for (const line of lines) {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          alignment: AlignmentType.LEFT,
          children: [
            new TextRun({
              text: line,
              size: 22,
              font: "Microsoft YaHei",
            }),
          ],
        })
      );
    }

    children.push(new Paragraph({ children: [] }));
  }

  const doc = new Document({
    creator: "Moyun PDF2Word",
    title: originalName,
    description: "Converted from PDF by Moyun",
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

module.exports = { convertPdfToDocx, ensureDir };
