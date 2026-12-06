import { PDFDocument, PDFImage, StandardFonts, rgb, degrees } from "pdf-lib";
import { LuluPrintConfig, computeLuluSpecs } from "./lulu";
import { Storybook } from "./types";

const PT_PER_IN = 72;

// Warm archival heirloom palette
const COLOR_CREAM = rgb(0.985, 0.969, 0.938);
const COLOR_LINEN = rgb(0.945, 0.914, 0.855);
const COLOR_INK = rgb(0.122, 0.141, 0.169);
const COLOR_MUTED = rgb(0.35, 0.38, 0.42);
const DEFAULT_COLOR_ACCENT = rgb(0.784, 0.333, 0.239);
const COLOR_GOLD = rgb(0.722, 0.541, 0.243);
const COLOR_SAGE = rgb(0.247, 0.4, 0.345);
const COLOR_SAGE_BG = rgb(0.902, 0.941, 0.925);
const COLOR_WHITE = rgb(1, 1, 1);

function resolveAccentPdfColor(hex?: string) {
  const clean = (hex || "").replace("#", "").trim();
  if (/^[0-9A-Fa-f]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return rgb(r, g, b);
  }
  return DEFAULT_COLOR_ACCENT;
}

/**
 * Normalizes Unicode characters to WinAnsi-safe equivalents for pdf-lib StandardFonts.
 */
function sanitizePdfText(raw: string): string {
  return (raw || "")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, " - ")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "")
    .trim();
}

function wrapLines(
  text: string,
  font: { widthOfTextAtSize: (t: string, size: number) => number },
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizePdfText(text);
  const paragraphs = safe.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

async function embedImageFromUrl(
  pdfDoc: PDFDocument,
  url: string | null | undefined
): Promise<PDFImage | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const arrayBuffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    // Check magic bytes for PNG or JPEG
    const isPng =
      bytes.length >= 4 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
    const isJpg =
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;

    if (isPng) return await pdfDoc.embedPng(bytes);
    if (isJpg) return await pdfDoc.embedJpg(bytes);

    // Re-encode WebP or other formats to JPEG via offscreen canvas in browser
    if (typeof document !== "undefined") {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      const jpgBytes = await new Promise<Uint8Array>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas unavailable"));
          ctx.drawImage(img, 0, 0);
          const out = canvas.toDataURL("image/jpeg", 0.92).split(",")[1] || "";
          const bin = atob(out);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(arr);
        };
        img.onerror = reject;
        img.src = dataUrl;
      });
      return await pdfDoc.embedJpg(jpgBytes);
    }
    return null;
  } catch {
    return null;
  }
}

function drawCoverFitImage(
  page: ReturnType<PDFDocument["addPage"]>,
  img: PDFImage,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = boxW / boxH;
  let drawW = boxW;
  let drawH = boxH;
  if (imgRatio > boxRatio) {
    drawH = boxW / imgRatio;
  } else {
    drawW = boxH * imgRatio;
  }
  const offsetX = boxX + (boxW - drawW) / 2;
  const offsetY = boxY + (boxH - drawH) / 2;
  page.drawImage(img, { x: offsetX, y: offsetY, width: drawW, height: drawH });
}

/**
 * Generates a Lulu-compliant single-page Interior PDF sized at Trim + 0.125" bleed
 * on all four sides (NO crop marks) and padded cleanly to meet Lulu's minimum page count.
 */
export async function generateLuluInteriorPdf(
  book: Storybook,
  config: LuluPrintConfig
): Promise<{ bytes: Uint8Array; filename: string; pageCount: number }> {
  const specs = computeLuluSpecs(config, book.pages.length);
  const pub = book.publishSettings || {};
  const COLOR_ACCENT = resolveAccentPdfColor(pub.accentColorHex);
  const publisherName =
    sanitizePdfText(pub.imprintPublisher || "") ||
    "BookMagic Keepsake Publishing";
  const editionKicker =
    sanitizePdfText(
      pub.coverKicker ||
        (pub.imprintPublisher
          ? pub.imprintPublisher
          : "BOOKMAGIC PERSONALIZED EDITION")
    ).toUpperCase();

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizePdfText(book.title));
  pdfDoc.setAuthor(publisherName);
  pdfDoc.setSubject(`Lulu POD ${specs.podPackageId}`);

  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageW = specs.interiorWidthIn * PT_PER_IN;
  const pageH = specs.interiorHeightIn * PT_PER_IN;
  // 0.125" bleed + 0.55" safe area = 0.675" from PDF outer edge
  const safeMargin = 0.675 * PT_PER_IN;
  const innerW = pageW - safeMargin * 2;

  const newCreamPage = () => {
    const p = pdfDoc.addPage([pageW, pageH]);
    p.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: COLOR_CREAM });
    return p;
  };

  const drawCenteredLines = (
    page: ReturnType<PDFDocument["addPage"]>,
    lines: string[],
    font: typeof fontSerif,
    size: number,
    startY: number,
    lineHeight: number,
    color = COLOR_INK
  ) => {
    let y = startY;
    for (const line of lines) {
      if (line) {
        const w = font.widthOfTextAtSize(line, size);
        page.drawText(line, {
          x: (pageW - w) / 2,
          y,
          size,
          font,
          color,
        });
      }
      y -= lineHeight;
    }
    return y;
  };

  // --- PAGE 1: Half-Title Page ---
  {
    const p = newCreamPage();
    const titleLines = wrapLines(book.title, fontSerifBold, 24, innerW);
    drawCenteredLines(p, titleLines, fontSerifBold, 24, pageH * 0.6, 32, COLOR_INK);
    const sub = sanitizePdfText(
      pub.imprintPublisher
        ? `${pub.imprintPublisher} • For ${book.meta.heroName}`
        : `A Keepsake Edition for ${book.meta.heroName}`
    );
    drawCenteredLines(p, [sub], fontSerifItalic, 13, pageH * 0.48, 20, COLOR_MUTED);
  }

  // --- PAGE 2: Copyright / Imprint Page ---
  {
    const p = newCreamPage();
    const year = new Date().getFullYear();
    const cityYearLine = sanitizePdfText(pub.imprintCityYear || "");
    const lines = [
      sanitizePdfText(book.title),
      sanitizePdfText(book.subtitle),
      ...(cityYearLine ? [cityYearLine] : []),
      "",
      `Created exclusively for ${sanitizePdfText(book.meta.heroName)}.`,
      `Illustration Style: ${sanitizePdfText(book.artStyle)}`,
      `Print Specification: Lulu ${specs.trim.dimensionsLabel}`,
      `POD Package ID: ${specs.podPackageId}`,
      "",
      `Copyright (c) ${year} ${publisherName}.`,
      "Printed on demand via Lulu Press. All personal memories reserved.",
    ];
    let y = safeMargin + 165;
    for (const line of lines) {
      if (line) {
        p.drawText(line, {
          x: safeMargin,
          y,
          size: 9.5,
          font: fontSans,
          color: COLOR_MUTED,
        });
      }
      y -= 15;
    }
  }

  // --- PAGE 3: Full Title Page ---
  {
    const p = newCreamPage();
    p.drawRectangle({
      x: safeMargin,
      y: safeMargin,
      width: innerW,
      height: pageH - safeMargin * 2,
      borderColor: COLOR_GOLD,
      borderWidth: 1,
    });
    if (editionKicker) {
      drawCenteredLines(
        p,
        [editionKicker],
        fontSansBold,
        9.5,
        pageH * 0.76,
        14,
        COLOR_GOLD
      );
    }
    const titleLines = wrapLines(book.title, fontSerifBold, 30, innerW - 40);
    const afterTitleY = drawCenteredLines(
      p,
      titleLines,
      fontSerifBold,
      30,
      pageH * 0.64,
      38,
      COLOR_INK
    );
    const subLines = wrapLines(book.subtitle, fontSerifItalic, 15, innerW - 48);
    drawCenteredLines(p, subLines, fontSerifItalic, 15, afterTitleY - 12, 22, COLOR_MUTED);
    if (book.refrain) {
      const refLines = wrapLines(`"${book.refrain}"`, fontSerifItalic, 12, innerW - 60);
      drawCenteredLines(p, refLines, fontSerifItalic, 12, safeMargin + 68, 18, COLOR_ACCENT);
    }
  }

  // --- PAGE 4: Dedication Page ---
  {
    const p = newCreamPage();
    drawCenteredLines(p, ["WITH ALL OUR LOVE"], fontSansBold, 10, pageH * 0.68, 16, COLOR_GOLD);
    const dedLines = wrapLines(
      `"${book.dedication}"`,
      fontSerifItalic,
      17,
      innerW - 48
    );
    drawCenteredLines(p, dedLines, fontSerifItalic, 17, pageH * 0.58, 26, COLOR_INK);
  }

  // --- STORY SPREADS (Left = Story Text / Gift Letter; Right = Full Illustration / Framed Photo) ---
  for (const scene of book.pages) {
    if (scene.layout === "gift-letter") {
      // Left Page: Verbatim Heirloom Letter Stationery
      const letterPage = newCreamPage();
      letterPage.drawRectangle({
        x: safeMargin,
        y: safeMargin,
        width: innerW,
        height: pageH - safeMargin * 2,
        color: COLOR_WHITE,
        borderColor: COLOR_GOLD,
        borderWidth: 1.25,
      });
      letterPage.drawRectangle({
        x: safeMargin + 6,
        y: safeMargin + 6,
        width: innerW - 12,
        height: pageH - safeMargin * 2 - 12,
        borderColor: COLOR_LINEN,
        borderWidth: 0.75,
      });

      const letterKicker = sanitizePdfText(
        scene.chapterBadge || "A NOTE IN MY OWN WORDS"
      ).toUpperCase();
      drawCenteredLines(
        letterPage,
        [letterKicker],
        fontSansBold,
        9.5,
        pageH - safeMargin - 42,
        14,
        COLOR_GOLD
      );

      // Decorative horizontal rule
      const ruleW = 72;
      letterPage.drawLine({
        start: { x: (pageW - ruleW) / 2, y: pageH - safeMargin - 56 },
        end: { x: (pageW + ruleW) / 2, y: pageH - safeMargin - 56 },
        thickness: 0.8,
        color: COLOR_GOLD,
      });

      const letterLines = wrapLines(
        scene.text,
        fontSerifItalic,
        16,
        innerW - 64
      );
      const lineHeight = 25;
      const totalTextHeight = letterLines.length * lineHeight;
      const startY = Math.min(
        pageH - safeMargin - 92,
        pageH / 2 + totalTextHeight / 2 - 10
      );
      drawCenteredLines(
        letterPage,
        letterLines,
        fontSerifItalic,
        16,
        startY,
        lineHeight,
        COLOR_INK
      );

      const letterPageNum = `${pdfDoc.getPageCount()}`;
      letterPage.drawText(letterPageNum, {
        x: (pageW - fontSans.widthOfTextAtSize(letterPageNum, 9)) / 2,
        y: safeMargin - 12,
        size: 9,
        font: fontSans,
        color: COLOR_MUTED,
      });

      // Right Page: Matted Gallery-Framed Real Couple Photo (or keepsake portrait)
      const framePage = newCreamPage();
      const photoSource =
        scene.framedPhotoUrl ||
        book.valentineMeta?.couplePhotoDataUrl ||
        scene.imageUrl;
      const framedImg = await embedImageFromUrl(pdfDoc, photoSource);

      const matSize = Math.min(innerW - 18, pageH - safeMargin * 2 - 36);
      const matX = (pageW - matSize) / 2;
      const matY = (pageH - matSize) / 2 + 10;

      // Cream gallery mat with gold trim
      framePage.drawRectangle({
        x: matX,
        y: matY,
        width: matSize,
        height: matSize,
        color: COLOR_WHITE,
        borderColor: COLOR_GOLD,
        borderWidth: 1.5,
      });

      const matPad = 18;
      const photoSize = matSize - matPad * 2;
      if (framedImg) {
        drawCoverFitImage(
          framePage,
          framedImg,
          matX + matPad,
          matY + matPad,
          photoSize,
          photoSize
        );
        framePage.drawRectangle({
          x: matX + matPad,
          y: matY + matPad,
          width: photoSize,
          height: photoSize,
          borderColor: COLOR_LINEN,
          borderWidth: 1,
        });
      } else {
        drawCenteredLines(
          framePage,
          ["[Your Framed Couple Photo]"],
          fontSerifItalic,
          13,
          pageH / 2,
          18,
          COLOR_MUTED
        );
      }

      if (scene.framedPhotoCaption) {
        drawCenteredLines(
          framePage,
          [sanitizePdfText(scene.framedPhotoCaption)],
          fontSerifItalic,
          11.5,
          matY - 18,
          16,
          COLOR_MUTED
        );
      }

      const framePageNum = `${pdfDoc.getPageCount()}`;
      framePage.drawText(framePageNum, {
        x: (pageW - fontSans.widthOfTextAtSize(framePageNum, 9)) / 2,
        y: safeMargin - 12,
        size: 9,
        font: fontSans,
        color: COLOR_MUTED,
      });
      continue;
    }

    // Left Page: Story Text
    const textPage = newCreamPage();
    let cursorY = pageH - safeMargin - 16;

    if (scene.chapterBadge) {
      textPage.drawText(sanitizePdfText(scene.chapterBadge).toUpperCase(), {
        x: safeMargin,
        y: cursorY,
        size: 9.5,
        font: fontSansBold,
        color: COLOR_GOLD,
      });
      cursorY -= 26;
    }

    if (scene.soundEffect) {
      textPage.drawText(sanitizePdfText(scene.soundEffect), {
        x: safeMargin,
        y: cursorY,
        size: 16,
        font: fontSerifBold,
        color: COLOR_ACCENT,
      });
      cursorY -= 30;
    }

    const storyLines = wrapLines(scene.text, fontSerif, 15.5, innerW);
    for (const line of storyLines) {
      if (line) {
        textPage.drawText(line, {
          x: safeMargin,
          y: cursorY,
          size: 15.5,
          font: fontSerif,
          color: COLOR_INK,
        });
      }
      cursorY -= 23;
    }

    if (scene.interactiveCue) {
      const cueLines = wrapLines(scene.interactiveCue, fontSans, 10.5, innerW - 24);
      const boxH = Math.max(46, cueLines.length * 15 + 20);
      const boxY = safeMargin + 22;
      textPage.drawRectangle({
        x: safeMargin,
        y: boxY,
        width: innerW,
        height: boxH,
        color: COLOR_SAGE_BG,
        borderColor: COLOR_SAGE,
        borderWidth: 1,
      });
      let cueY = boxY + boxH - 18;
      for (const cl of cueLines) {
        textPage.drawText(cl, {
          x: safeMargin + 12,
          y: cueY,
          size: 10.5,
          font: fontSans,
          color: COLOR_SAGE,
        });
        cueY -= 15;
      }
    }

    const pageNumText = `${pdfDoc.getPageCount()}`;
    textPage.drawText(pageNumText, {
      x: (pageW - fontSans.widthOfTextAtSize(pageNumText, 9)) / 2,
      y: safeMargin - 12,
      size: 9,
      font: fontSans,
      color: COLOR_MUTED,
    });

    // Right Page: Illustration
    const artPage = newCreamPage();
    const img = await embedImageFromUrl(pdfDoc, scene.imageUrl);
    if (img) {
      const artBoxSize = Math.min(innerW, pageH - safeMargin * 2 - 20);
      const artX = (pageW - artBoxSize) / 2;
      const artY = (pageH - artBoxSize) / 2 + 6;
      drawCoverFitImage(artPage, img, artX, artY, artBoxSize, artBoxSize);
      artPage.drawRectangle({
        x: artX,
        y: artY,
        width: artBoxSize,
        height: artBoxSize,
        borderColor: COLOR_LINEN,
        borderWidth: 1.5,
      });
    } else {
      drawCenteredLines(
        artPage,
        ["[Illustration Space]"],
        fontSerifItalic,
        14,
        pageH / 2,
        20,
        COLOR_MUTED
      );
    }

    const artPageNum = `${pdfDoc.getPageCount()}`;
    artPage.drawText(artPageNum, {
      x: (pageW - fontSans.widthOfTextAtSize(artPageNum, 9)) / 2,
      y: safeMargin - 12,
      size: 9,
      font: fontSans,
      color: COLOR_MUTED,
    });
  }

  // --- CLOSING PAGE 1: The End & Tonight's Extraordinary Word ---
  {
    const p = newCreamPage();
    const closingTitle =
      sanitizePdfText(pub.closingHeading || "THE END").toUpperCase();
    drawCenteredLines(
      p,
      [closingTitle],
      fontSerifBold,
      28,
      pageH * 0.68,
      34,
      COLOR_INK
    );
    const endLines = wrapLines(
      pub.closingSubline || `Bound with endless love for ${book.meta.heroName}.`,
      fontSerifItalic,
      14,
      innerW - 40
    );
    drawCenteredLines(p, endLines, fontSerifItalic, 14, pageH * 0.59, 20, COLOR_MUTED);

    if (book.wonderWord) {
      const cardW = Math.min(innerW - 24, 340);
      const cardH = 110;
      const cardX = (pageW - cardW) / 2;
      const cardY = pageH * 0.28;
      p.drawRectangle({
        x: cardX,
        y: cardY,
        width: cardW,
        height: cardH,
        color: COLOR_LINEN,
        borderColor: COLOR_GOLD,
        borderWidth: 1,
      });
      drawCenteredLines(
        p,
        ["TONIGHT'S EXTRAORDINARY WORD"],
        fontSansBold,
        8.5,
        cardY + cardH - 22,
        12,
        COLOR_GOLD
      );
      drawCenteredLines(
        p,
        [sanitizePdfText(book.wonderWord.word)],
        fontSerifBold,
        20,
        cardY + cardH - 48,
        24,
        COLOR_INK
      );
      const defLines = wrapLines(book.wonderWord.meaning, fontSerifItalic, 11.5, cardW - 28);
      drawCenteredLines(p, defLines, fontSerifItalic, 11.5, cardY + cardH - 72, 16, COLOR_MUTED);
    }
  }

  // --- INTERACTIVE KEEPSAKE / ACTIVITY PAGES (to satisfy Lulu min page count cleanly!) ---
  const remainingForMin = specs.finalPageCount - pdfDoc.getPageCount() - 1; // save 1 final colophon page
  const activityTemplates = [
    {
      kicker: "KEEPSAKE READING LOG",
      title: `Who Read With ${sanitizePdfText(book.meta.heroName)}?`,
      subtitle: "Write the date and name each time you share this story together:",
      type: "lines" as const,
    },
    {
      kicker: "YOUR TURN TO ILLUSTRATE!",
      title: "Draw Your Next Adventure",
      subtitle: `Where should ${sanitizePdfText(book.meta.heroName)} explore next? Sketch it below!`,
      type: "frame" as const,
    },
    {
      kicker: "FAMILY MEMORY NOTE",
      title: "A Letter for Future You",
      subtitle: "Jot down your favorite giggles, milestones, or bedtime quotes from this year:",
      type: "lines" as const,
    },
    {
      kicker: "CREATURE CREATOR",
      title: "Invent a New Storybook Friend",
      subtitle: "Draw a silly companion creature and give them a magical sound effect!",
      type: "frame" as const,
    },
  ];

  for (let i = 0; i < Math.max(0, remainingForMin); i++) {
    const tpl = activityTemplates[i % activityTemplates.length];
    const p = newCreamPage();
    drawCenteredLines(p, [tpl.kicker], fontSansBold, 9.5, pageH - safeMargin - 16, 14, COLOR_GOLD);
    drawCenteredLines(p, [tpl.title], fontSerifBold, 20, pageH - safeMargin - 44, 26, COLOR_INK);
    const subLines = wrapLines(tpl.subtitle, fontSerifItalic, 12, innerW - 24);
    drawCenteredLines(p, subLines, fontSerifItalic, 12, pageH - safeMargin - 74, 18, COLOR_MUTED);

    const areaTop = pageH - safeMargin - 118;
    const areaBottom = safeMargin + 24;
    if (tpl.type === "frame") {
      p.drawRectangle({
        x: safeMargin + 8,
        y: areaBottom,
        width: innerW - 16,
        height: Math.max(120, areaTop - areaBottom),
        color: COLOR_WHITE,
        borderColor: COLOR_GOLD,
        borderWidth: 1.2,
      });
    } else {
      for (let lineY = areaTop; lineY >= areaBottom; lineY -= 28) {
        p.drawLine({
          start: { x: safeMargin + 12, y: lineY },
          end: { x: pageW - safeMargin - 12, y: lineY },
          thickness: 0.7,
          color: COLOR_LINEN,
        });
      }
    }
  }

  // --- FINAL PAGE: Clean Colophon (Bottom-right kept clear for Lulu barcode) ---
  {
    const p = newCreamPage();
    const colophonMark = sanitizePdfText(
      pub.imprintPublisher || "BOOKMAGIC"
    ).toUpperCase();
    const colophonSub = sanitizePdfText(
      pub.imprintCityYear || "Personalized Stories Made With Love"
    );
    drawCenteredLines(
      p,
      [colophonMark],
      fontSerifBold,
      14,
      pageH * 0.56,
      20,
      COLOR_ACCENT
    );
    drawCenteredLines(
      p,
      [colophonSub],
      fontSerifItalic,
      11,
      pageH * 0.51,
      16,
      COLOR_MUTED
    );
  }

  const bytes = await pdfDoc.save();
  const slug = sanitizePdfText(book.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "bookmagic";

  return {
    bytes,
    filename: `${slug}-lulu-interior-${specs.finalPageCount}p.pdf`,
    pageCount: pdfDoc.getPageCount(),
  };
}

/**
 * Generates a single-page Lulu Wraparound Cover PDF:
 * [Wrap/Bleed] [Back Cover] [Spine] [Front Cover] [Wrap/Bleed]
 * Accepts optional live coverDimensions returned by Lulu's /cover-dimensions/ API.
 */
export async function generateLuluCoverPdf(
  book: Storybook,
  config: LuluPrintConfig,
  overrideCoverDims?: { widthIn: number; heightIn: number }
): Promise<{ bytes: Uint8Array; filename: string }> {
  const specs = computeLuluSpecs(config, book.pages.length);
  const pub = book.publishSettings || {};
  const COLOR_ACCENT = resolveAccentPdfColor(pub.accentColorHex);
  const publisherName =
    sanitizePdfText(pub.imprintPublisher || "") || "BookMagic Publishing";

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${sanitizePdfText(book.title)} - Lulu Cover`);
  pdfDoc.setAuthor(publisherName);

  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fontSansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const totalW = (overrideCoverDims?.widthIn || specs.coverWidthIn) * PT_PER_IN;
  const totalH = (overrideCoverDims?.heightIn || specs.coverHeightIn) * PT_PER_IN;
  const wrapPt = specs.binding.coverWrapIn * PT_PER_IN;
  const trimW = specs.trim.widthIn * PT_PER_IN;
  const trimH = specs.trim.heightIn * PT_PER_IN;
  const spineW = Math.max(0, totalW - trimW * 2 - wrapPt * 2);

  const page = pdfDoc.addPage([totalW, totalH]);

  // Full wraparound heirloom bookcloth background
  page.drawRectangle({
    x: 0,
    y: 0,
    width: totalW,
    height: totalH,
    color: COLOR_CREAM,
  });

  // Subtle decorative spine band
  const spineX = wrapPt + trimW;
  if (spineW > 4) {
    page.drawRectangle({
      x: spineX,
      y: 0,
      width: spineW,
      height: totalH,
      color: COLOR_ACCENT,
    });
    if (spineW >= 16) {
      const spineTitle = sanitizePdfText(pub.spineTitle || book.title);
      const fontSize = Math.min(11, Math.max(7.5, spineW * 0.45));
      const textW = fontSerifBold.widthOfTextAtSize(spineTitle, fontSize);
      page.drawText(spineTitle, {
        x: spineX + spineW / 2 - fontSize * 0.35,
        y: (totalH + textW) / 2,
        size: fontSize,
        font: fontSerifBold,
        color: COLOR_WHITE,
        rotate: degrees(-90),
      });
    }
  }

  // --- RIGHT PANEL: FRONT COVER ---
  const frontX = spineX + spineW;
  const frontSafe = 0.55 * PT_PER_IN;
  const frontInnerW = trimW - frontSafe * 2;
  const coverImg = await embedImageFromUrl(pdfDoc, book.coverImageUrl);

  // Subtle framed border on front cover
  page.drawRectangle({
    x: frontX + frontSafe * 0.65,
    y: wrapPt + frontSafe * 0.65,
    width: trimW - frontSafe * 1.3,
    height: trimH - frontSafe * 1.3,
    borderColor: COLOR_GOLD,
    borderWidth: 1.2,
  });

  if (coverImg) {
    const imgBoxW = frontInnerW - 12;
    const imgBoxH = trimH * 0.54;
    const imgBoxX = frontX + (trimW - imgBoxW) / 2;
    const imgBoxY = wrapPt + trimH * 0.27;
    drawCoverFitImage(page, coverImg, imgBoxX, imgBoxY, imgBoxW, imgBoxH);
  }

  // Title above/below cover art inside safe area
  const titleLines = wrapLines(book.title, fontSerifBold, 24, frontInnerW - 12);
  let ty = wrapPt + trimH - frontSafe - 24;
  for (const line of titleLines) {
    const w = fontSerifBold.widthOfTextAtSize(line, 24);
    page.drawText(line, {
      x: frontX + (trimW - w) / 2,
      y: ty,
      size: 24,
      font: fontSerifBold,
      color: COLOR_INK,
    });
    ty -= 29;
  }

  const subLines = wrapLines(book.subtitle, fontSerifItalic, 12.5, frontInnerW - 16);
  let sy = wrapPt + trimH * 0.21;
  for (const line of subLines) {
    const w = fontSerifItalic.widthOfTextAtSize(line, 12.5);
    page.drawText(line, {
      x: frontX + (trimW - w) / 2,
      y: sy,
      size: 12.5,
      font: fontSerifItalic,
      color: COLOR_MUTED,
    });
    sy -= 18;
  }

  // --- LEFT PANEL: BACK COVER ---
  const backX = wrapPt;
  const backSafe = 0.65 * PT_PER_IN;
  const backInnerW = trimW - backSafe * 2;
  const blurb =
    pub.backCoverBlurb ||
    book.refrain ||
    `A one-of-a-kind keepsake starring ${book.meta.heroName} — crafted with love to be read aloud again and again.`;

  const kicker = sanitizePdfText(
    pub.coverKicker ||
      (pub.imprintPublisher
        ? pub.imprintPublisher
        : "A PERSONALIZED KEEPSAKE EDITION")
  ).toUpperCase();
  if (kicker) {
    const kickerW = fontSansBold.widthOfTextAtSize(kicker, 8.5);
    page.drawText(kicker, {
      x: backX + (trimW - kickerW) / 2,
      y: wrapPt + trimH * 0.68,
      size: 8.5,
      font: fontSansBold,
      color: COLOR_GOLD,
    });
  }

  const blurbLines = wrapLines(`"${blurb}"`, fontSerifItalic, 14, backInnerW);
  let by = wrapPt + trimH * 0.61;
  for (const line of blurbLines) {
    const w = fontSerifItalic.widthOfTextAtSize(line, 14);
    page.drawText(line, {
      x: backX + (trimW - w) / 2,
      y: by,
      size: 14,
      font: fontSerifItalic,
      color: COLOR_INK,
    });
    by -= 21;
  }

  // Keep lower-right back cover clear for Lulu's printer barcode; place colophon on lower-left
  page.drawText(publisherName, {
    x: backX + backSafe,
    y: wrapPt + backSafe,
    size: 9,
    font: fontSans,
    color: COLOR_MUTED,
  });

  const bytes = await pdfDoc.save();
  const slug = sanitizePdfText(book.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "bookmagic";

  return {
    bytes,
    filename: `${slug}-lulu-cover-${config.binding.toLowerCase()}.pdf`,
  };
}
