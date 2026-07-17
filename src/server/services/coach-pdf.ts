import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";

const PAGE_SIZE: [number, number] = [595, 842];
const MARGIN = 52;

function safePdfText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = safePdfText(text).split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

export async function buildWeeklyReflectionPdf(input: {
  userName: string;
  weekLabel: string;
  content: Record<string, unknown>;
}) {
  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);

  const cover = document.addPage(PAGE_SIZE);
  cover.drawText("VitaMind AI", {
    x: MARGIN,
    y: 720,
    size: 30,
    font: bold,
    color: rgb(0.12, 0.23, 0.4),
  });
  cover.drawText("Weekly Wellness Reflection", {
    x: MARGIN,
    y: 670,
    size: 22,
    font: bold,
  });
  cover.drawText(safePdfText(input.userName), {
    x: MARGIN,
    y: 625,
    size: 14,
    font: regular,
  });
  cover.drawText(safePdfText(input.weekLabel), {
    x: MARGIN,
    y: 600,
    size: 12,
    font: regular,
    color: rgb(0.35, 0.35, 0.4),
  });
  cover.drawText("Educational, non-diagnostic wellness guidance", {
    x: MARGIN,
    y: 90,
    size: 10,
    font: regular,
    color: rgb(0.4, 0.4, 0.45),
  });

  let page: PDFPage = document.addPage(PAGE_SIZE);
  let y = 790;
  const newPage = () => {
    page = document.addPage(PAGE_SIZE);
    y = 790;
  };
  const drawLines = (text: string, size = 11, font = regular) => {
    for (const line of wrap(text, font, size, PAGE_SIZE[0] - MARGIN * 2)) {
      if (y < 60) newPage();
      page.drawText(line, { x: MARGIN, y, size, font, color: rgb(0.1, 0.1, 0.16) });
      y -= size + 5;
    }
  };

  for (const [section, value] of Object.entries(input.content)) {
    if (y < 100) newPage();
    drawLines(
      section.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase()),
      15,
      bold,
    );
    const values = Array.isArray(value)
      ? value
      : typeof value === "object" && value
        ? Object.entries(value).map(([key, nested]) => `${key}: ${String(nested)}`)
        : [String(value ?? "")];
    for (const item of values) {
      drawLines(`- ${String(item)}`);
      y -= 3;
    }
    y -= 12;
  }

  return document.save();
}
