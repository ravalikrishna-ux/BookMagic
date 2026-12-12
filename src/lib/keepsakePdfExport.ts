import { PDFDocument, PDFImage, StandardFonts, degrees, rgb } from "pdf-lib";
import { getMediaBlobs } from "./keepsakeStorage";
import {
  BookPageSpec,
  KeepsakeProject,
  LocalMediaAsset,
  getKeepsakeTheme,
} from "./keepsakeTypes";
import { computeLuluSpecs } from "./lulu";

const PT_PER_IN = 72;
const TRIM_IN = 8.5;
const BLEED_IN = 0.125;
const PAGE_PT = (TRIM_IN + BLEED_IN * 2) * PT_PER_IN; // 630pt = 8.75in
const SAFE_PT = (BLEED_IN + 0.55) * PT_PER_IN; // ~48.6pt
const GUTTER_PT = (BLEED_IN + 0.65) * PT_PER_IN; // ~55.8pt

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "").trim();
  if (/^[0-9A-Fa-f]{6}$/.test(clean)) {
    return rgb(
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255
    );
  }
  return rgb(0.12, 0.14, 0.17);
}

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

async function decodeBlobForPdfCrop(blob: Blob): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement decoder
    }
  }

  const tempUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image for PDF export."));
      el.src = tempUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(tempUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(tempUrl);
    throw err;
  }
}

/**
 * Crops a printBlob around its normalized focalPoint to match the target
 * box aspect ratio cleanly without stretching.
 */
async function cropBlobForBox(
  blob: Blob,
  targetAspect: number,
  focalPoint: { x: number; y: number }
): Promise<Uint8Array> {
  const decoded = await decodeBlobForPdfCrop(blob);
  const canvas = document.createElement("canvas");
  try {
    const srcW = decoded.width;
    const srcH = decoded.height;
    const srcAspect = srcW / Math.max(1, srcH);

    let cropW = srcW;
    let cropH = srcH;
    if (srcAspect > targetAspect) {
      cropW = Math.round(srcH * targetAspect);
    } else {
      cropH = Math.round(srcW / targetAspect);
    }

    const cx = Math.round(focalPoint.x * srcW);
    const cy = Math.round(focalPoint.y * srcH);
    const sx = Math.max(0, Math.min(srcW - cropW, Math.round(cx - cropW / 2)));
    const sy = Math.max(0, Math.min(srcH - cropH, Math.round(cy - cropH / 2)));

    const outScale = Math.min(1, 2600 / Math.max(1, cropW, cropH));
    canvas.width = Math.max(1, Math.round(cropW * outScale));
    canvas.height = Math.max(1, Math.round(cropH * outScale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable for PDF crop.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      decoded.source,
      sx,
      sy,
      cropW,
      cropH,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const outBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to encode cropped JPEG"))),
        "image/jpeg",
        0.92
      );
    });
    return new Uint8Array(await outBlob.arrayBuffer());
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    decoded.cleanup();
  }
}

async function embedCroppedAsset(
  pdfDoc: PDFDocument,
  assetId: string | null,
  mediaMeta: Record<string, LocalMediaAsset>,
  targetAspect: number
): Promise<PDFImage | null> {
  if (!assetId) return null;
  const blobs = await getMediaBlobs(assetId);
  let sourceBlob: Blob | null = blobs?.printBlob || blobs?.previewBlob || null;

  if (!sourceBlob) {
    const remoteUrl = mediaMeta[assetId]?.remoteAssetUrl;
    if (remoteUrl) {
      try {
        const res = await fetch(remoteUrl, { cache: "no-store" });
        if (res.ok) {
          sourceBlob = await res.blob();
        }
      } catch {
        // Ignore network failure and fall back to frame
      }
    }
  }

  if (!sourceBlob) return null;
  const focal = mediaMeta[assetId]?.focalPoint || { x: 0.5, y: 0.5 };
  const bytes = await cropBlobForBox(sourceBlob, targetAspect, focal);
  return await pdfDoc.embedJpg(bytes);
}

function drawTipInFrame(
  page: ReturnType<PDFDocument["addPage"]>,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  colors: { surface: ReturnType<typeof rgb>; accent: ReturnType<typeof rgb>; muted: ReturnType<typeof rgb> },
  fontItalic: Awaited<ReturnType<PDFDocument["embedFont"]>>
) {
  page.drawRectangle({
    x,
    y,
    width: w,
    height: h,
    color: colors.surface,
    borderColor: colors.accent,
    borderWidth: 1,
    borderOpacity: 0.45,
  });

  // Inner archival mat line
  const inset = 10;
  if (w > inset * 4 && h > inset * 4) {
    page.drawRectangle({
      x: x + inset,
      y: y + inset,
      width: w - inset * 2,
      height: h - inset * 2,
      borderColor: colors.muted,
      borderWidth: 0.5,
      borderOpacity: 0.35,
    });
  }

  const safeLabel = sanitizePdfText(label || "Keepsake Photo Frame");
  const size = 10;
  const textW = fontItalic.widthOfTextAtSize(safeLabel, size);
  page.drawText(safeLabel, {
    x: x + (w - textW) / 2,
    y: y + h / 2 - 4,
    size,
    font: fontItalic,
    color: colors.muted,
  });
}

export async function generateKeepsakeInteriorPdf(
  project: KeepsakeProject,
  mediaMeta: Record<string, LocalMediaAsset>,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const theme = getKeepsakeTheme(project.cast.themeId);

  const paper = hexToRgb(theme.paperHex);
  const surface = hexToRgb(theme.surfaceHex);
  const ink = hexToRgb(theme.inkHex);
  const muted = hexToRgb(theme.mutedHex);
  const accent = hexToRgb(theme.accentHex);
  const secondary = hexToRgb(theme.secondaryHex);

  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = project.pages;
  for (let i = 0; i < pages.length; i++) {
    const spec: BookPageSpec = pages[i];
    onProgress?.(Math.round(((i + 1) / pages.length) * 100));

    const page = pdfDoc.addPage([PAGE_PT, PAGE_PT]);
    page.drawRectangle({ x: 0, y: 0, width: PAGE_PT, height: PAGE_PT, color: paper });

    const isLeftPage = spec.pageNumber % 2 === 0;
    const leftMargin = isLeftPage ? SAFE_PT : GUTTER_PT;
    const rightMargin = isLeftPage ? GUTTER_PT : SAFE_PT;
    const contentW = PAGE_PT - leftMargin - rightMargin;

    if (spec.template === "full_bleed_photo") {
      const slot = spec.photoSlots[0];
      const img = await embedCroppedAsset(pdfDoc, slot?.assetId || null, mediaMeta, 1);
      if (img) {
        page.drawImage(img, { x: 0, y: 0, width: PAGE_PT, height: PAGE_PT });
      } else {
        drawTipInFrame(
          page,
          leftMargin,
          SAFE_PT,
          contentW,
          PAGE_PT - SAFE_PT * 2,
          slot?.placeholderLabel || "Photo Frame",
          { surface, accent, muted },
          fontSerifItalic
        );
      }
      continue;
    }

    if (
      spec.template === "photo_duo_split" ||
      spec.template === "photo_trio_editorial" ||
      spec.template === "photo_quad_grid"
    ) {
      const gap = 14;
      const boxY = SAFE_PT + 18;
      const boxH = PAGE_PT - SAFE_PT * 2 - 28;
      const slots = spec.photoSlots;

      if (spec.template === "photo_duo_split") {
        const slotH = (boxH - gap) / 2;
        for (let s = 0; s < 2; s++) {
          const yPos = boxY + (1 - s) * (slotH + gap);
          const img = await embedCroppedAsset(
            pdfDoc,
            slots[s]?.assetId || null,
            mediaMeta,
            contentW / slotH
          );
          if (img) {
            page.drawImage(img, { x: leftMargin, y: yPos, width: contentW, height: slotH });
          } else {
            drawTipInFrame(
              page,
              leftMargin,
              yPos,
              contentW,
              slotH,
              slots[s]?.placeholderLabel || "Photo",
              { surface, accent, muted },
              fontSerifItalic
            );
          }
        }
      } else if (spec.template === "photo_trio_editorial") {
        const topH = boxH * 0.56;
        const botH = boxH - topH - gap;
        const halfW = (contentW - gap) / 2;
        const boxes = [
          { x: leftMargin, y: boxY + botH + gap, w: contentW, h: topH },
          { x: leftMargin, y: boxY, w: halfW, h: botH },
          { x: leftMargin + halfW + gap, y: boxY, w: halfW, h: botH },
        ];
        for (let s = 0; s < 3; s++) {
          const b = boxes[s];
          const img = await embedCroppedAsset(
            pdfDoc,
            slots[s]?.assetId || null,
            mediaMeta,
            b.w / b.h
          );
          if (img) {
            page.drawImage(img, { x: b.x, y: b.y, width: b.w, height: b.h });
          } else {
            drawTipInFrame(
              page,
              b.x,
              b.y,
              b.w,
              b.h,
              slots[s]?.placeholderLabel || "Photo",
              { surface, accent, muted },
              fontSerifItalic
            );
          }
        }
      } else {
        const halfW = (contentW - gap) / 2;
        const halfH = (boxH - gap) / 2;
        const boxes = [
          { x: leftMargin, y: boxY + halfH + gap, w: halfW, h: halfH },
          { x: leftMargin + halfW + gap, y: boxY + halfH + gap, w: halfW, h: halfH },
          { x: leftMargin, y: boxY, w: halfW, h: halfH },
          { x: leftMargin + halfW + gap, y: boxY, w: halfW, h: halfH },
        ];
        for (let s = 0; s < 4; s++) {
          const b = boxes[s];
          const img = await embedCroppedAsset(
            pdfDoc,
            slots[s]?.assetId || null,
            mediaMeta,
            b.w / b.h
          );
          if (img) {
            page.drawImage(img, { x: b.x, y: b.y, width: b.w, height: b.h });
          } else {
            drawTipInFrame(
              page,
              b.x,
              b.y,
              b.w,
              b.h,
              slots[s]?.placeholderLabel || "Photo",
              { surface, accent, muted },
              fontSerifItalic
            );
          }
        }
      }
    } else if (spec.template === "styled_placeholder") {
      const slot = spec.photoSlots[0];
      const img = await embedCroppedAsset(pdfDoc, slot?.assetId || null, mediaMeta, 1);
      if (img) {
        page.drawImage(img, { x: 0, y: 0, width: PAGE_PT, height: PAGE_PT });
        continue;
      }
      drawTipInFrame(
        page,
        leftMargin + 12,
        SAFE_PT + 42,
        contentW - 24,
        PAGE_PT - SAFE_PT * 2 - 84,
        slot?.placeholderLabel || spec.headline || "Keepsake Photo Frame",
        { surface, accent, muted },
        fontSerifItalic
      );
      if (spec.bodyText) {
        const noteLines = wrapLines(spec.bodyText, fontSerifItalic, 10.5, contentW - 40);
        let ny = SAFE_PT + 28;
        for (const line of noteLines.slice(0, 2)) {
          const w = fontSerifItalic.widthOfTextAtSize(line, 10.5);
          page.drawText(line, {
            x: leftMargin + (contentW - w) / 2,
            y: ny,
            size: 10.5,
            font: fontSerifItalic,
            color: muted,
          });
          ny -= 14;
        }
      }
    } else if (spec.template === "title_page") {
      // Decorative archival border
      page.drawRectangle({
        x: leftMargin,
        y: SAFE_PT,
        width: contentW,
        height: PAGE_PT - SAFE_PT * 2,
        borderColor: secondary,
        borderWidth: 1,
        borderOpacity: 0.6,
      });

      const kicker = sanitizePdfText((spec.kicker || "").toUpperCase());
      if (kicker) {
        const kw = fontSans.widthOfTextAtSize(kicker, 9);
        page.drawText(kicker, {
          x: leftMargin + (contentW - kw) / 2,
          y: PAGE_PT * 0.68,
          size: 9,
          font: fontSans,
          color: accent,
        });
      }

      const titleLines = wrapLines(spec.headline || "", fontSerifBold, 28, contentW - 48);
      let ty = PAGE_PT * 0.6;
      for (const line of titleLines) {
        const w = fontSerifBold.widthOfTextAtSize(line, 28);
        page.drawText(line, {
          x: leftMargin + (contentW - w) / 2,
          y: ty,
          size: 28,
          font: fontSerifBold,
          color: ink,
        });
        ty -= 34;
      }

      const subLines = wrapLines(spec.bodyText || "", fontSerifItalic, 13, contentW - 64);
      ty -= 10;
      for (const line of subLines) {
        const w = fontSerifItalic.widthOfTextAtSize(line, 13);
        page.drawText(line, {
          x: leftMargin + (contentW - w) / 2,
          y: ty,
          size: 13,
          font: fontSerifItalic,
          color: muted,
        });
        ty -= 18;
      }

      if (spec.pullQuote) {
        const pq = sanitizePdfText(spec.pullQuote);
        const w = fontSans.widthOfTextAtSize(pq, 10);
        page.drawText(pq, {
          x: leftMargin + (contentW - w) / 2,
          y: SAFE_PT + 36,
          size: 10,
          font: fontSans,
          color: muted,
        });
      }
      continue;
    } else {
      // Text-forward editorial layouts: copyright_imprint, dedication, act_opener_text,
      // story_text_pullquote, closing_letter, keepsake_milestones, colophon
      const isCentered =
        spec.template === "dedication" ||
        spec.template === "copyright_imprint" ||
        spec.template === "colophon";

      let cursorY = PAGE_PT - SAFE_PT - 36;

      if (spec.kicker) {
        const kicker = sanitizePdfText(spec.kicker.toUpperCase());
        const kw = fontSans.widthOfTextAtSize(kicker, 8.5);
        page.drawText(kicker, {
          x: isCentered ? leftMargin + (contentW - kw) / 2 : leftMargin,
          y: cursorY,
          size: 8.5,
          font: fontSans,
          color: accent,
        });
        cursorY -= 26;
      }

      if (spec.headline) {
        const headSize = spec.template === "act_opener_text" ? 23 : 20;
        const headLines = wrapLines(spec.headline, fontSerifBold, headSize, contentW);
        for (const line of headLines) {
          const w = fontSerifBold.widthOfTextAtSize(line, headSize);
          page.drawText(line, {
            x: isCentered ? leftMargin + (contentW - w) / 2 : leftMargin,
            y: cursorY,
            size: headSize,
            font: fontSerifBold,
            color: ink,
          });
          cursorY -= headSize + 6;
        }
        // Subtle accent rule
        const ruleW = 48;
        page.drawRectangle({
          x: isCentered ? leftMargin + (contentW - ruleW) / 2 : leftMargin,
          y: cursorY + 2,
          width: ruleW,
          height: 1.5,
          color: secondary,
        });
        cursorY -= 26;
      }

      if (spec.bodyText) {
        const bodySize = spec.template === "copyright_imprint" || spec.template === "colophon" ? 10.5 : 13.5;
        const lineHeight = bodySize * 1.65;
        const bodyFont = spec.template === "dedication" ? fontSerifItalic : fontSerif;
        const bodyLines = wrapLines(spec.bodyText, bodyFont, bodySize, contentW);
        for (const line of bodyLines) {
          if (cursorY < SAFE_PT + 54) break;
          if (line) {
            const w = bodyFont.widthOfTextAtSize(line, bodySize);
            page.drawText(line, {
              x: isCentered ? leftMargin + (contentW - w) / 2 : leftMargin,
              y: cursorY,
              size: bodySize,
              font: bodyFont,
              color: ink,
            });
          }
          cursorY -= lineHeight;
        }
      }

      if (spec.pullQuote) {
        const pqLines = wrapLines(spec.pullQuote, fontSerifItalic, 13, contentW - 24);
        let pqY = Math.min(cursorY - 18, SAFE_PT + 66);
        for (const line of pqLines.slice(0, 3)) {
          page.drawText(line, {
            x: leftMargin + 12,
            y: pqY,
            size: 13,
            font: fontSerifItalic,
            color: accent,
          });
          pqY -= 18;
        }
      }
    }

    // Subtle page folio (pages 4–27)
    if (spec.pageNumber >= 4 && spec.pageNumber <= 27) {
      const folio = String(spec.pageNumber);
      const fw = fontSans.widthOfTextAtSize(folio, 8.5);
      page.drawText(folio, {
        x: isLeftPage ? leftMargin : PAGE_PT - rightMargin - fw,
        y: SAFE_PT - 18,
        size: 8.5,
        font: fontSans,
        color: muted,
      });
    }
  }

  return await pdfDoc.save();
}

export async function generateKeepsakeCoverPdf(
  project: KeepsakeProject,
  mediaMeta: Record<string, LocalMediaAsset>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const theme = getKeepsakeTheme(project.cast.themeId);

  const luluSpecs = computeLuluSpecs(
    {
      trim: "square_85",
      binding: "CW",
      colorQuality: "PRE",
      finish: "M",
      linenColor: "N",
      foilStamp: "G",
      quantity: 1,
    },
    28
  );

  const coverW = luluSpecs.coverWidthIn * PT_PER_IN;
  const coverH = luluSpecs.coverHeightIn * PT_PER_IN;
  const wrapPt = 0.75 * PT_PER_IN;
  const panelW = TRIM_IN * PT_PER_IN;
  const spineW = luluSpecs.spineWidthIn * PT_PER_IN;

  const page = pdfDoc.addPage([coverW, coverH]);
  const paper = hexToRgb(theme.paperHex);
  const ink = hexToRgb(theme.inkHex);
  const muted = hexToRgb(theme.mutedHex);
  const accent = hexToRgb(theme.accentHex);
  const secondary = hexToRgb(theme.secondaryHex);

  page.drawRectangle({ x: 0, y: 0, width: coverW, height: coverH, color: paper });

  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Back Cover (Left panel)
  const backCenterX = wrapPt + panelW / 2;
  const blurb = sanitizePdfText(
    project.cast.dedicationNote ||
      `A custom keepsake book created by ${project.cast.creatorName || "Dad"} for ${project.cast.recipientName || "our family"}.`
  );
  const blurbLines = wrapLines(blurb, fontSerifItalic, 12, panelW - 140);
  let by = coverH * 0.56;
  for (const line of blurbLines.slice(0, 6)) {
    const w = fontSerifItalic.widthOfTextAtSize(line, 12);
    page.drawText(line, {
      x: backCenterX - w / 2,
      y: by,
      size: 12,
      font: fontSerifItalic,
      color: muted,
    });
    by -= 18;
  }
  const imprint = sanitizePdfText(project.cast.imprintName || "Our Family Press");
  const iw = fontSans.widthOfTextAtSize(imprint, 9);
  page.drawText(imprint, {
    x: backCenterX - iw / 2,
    y: wrapPt + 42,
    size: 9,
    font: fontSans,
    color: accent,
  });

  // Spine (Center)
  const spineCenterX = wrapPt + panelW + spineW / 2;
  const spineTitle = sanitizePdfText(project.cast.bookTitle || "Our Keepsake Book");
  const stw = fontSans.widthOfTextAtSize(spineTitle, 8.5);
  page.drawText(spineTitle, {
    x: spineCenterX - 3,
    y: coverH / 2 + stw / 2,
    size: 8.5,
    font: fontSans,
    color: ink,
    rotate: degrees(-90),
  });

  // Front Cover (Right panel)
  const frontX = wrapPt + panelW + spineW;
  const frontCenterX = frontX + panelW / 2;

  const coverImg = await embedCroppedAsset(
    pdfDoc,
    project.coverAssetId,
    mediaMeta,
    4 / 3
  );

  if (coverImg) {
    const imgW = panelW - 110;
    const imgH = imgW * 0.75;
    page.drawImage(coverImg, {
      x: frontCenterX - imgW / 2,
      y: coverH * 0.44,
      width: imgW,
      height: imgH,
    });
    page.drawRectangle({
      x: frontCenterX - imgW / 2,
      y: coverH * 0.44,
      width: imgW,
      height: imgH,
      borderColor: secondary,
      borderWidth: 1.2,
    });
  } else {
    page.drawRectangle({
      x: frontX + 42,
      y: wrapPt + 42,
      width: panelW - 84,
      height: TRIM_IN * PT_PER_IN - 84,
      borderColor: secondary,
      borderWidth: 1.2,
    });
  }

  const titleLines = wrapLines(
    project.cast.bookTitle || "Our Keepsake Book",
    fontSerifBold,
    26,
    panelW - 96
  );
  let fty = coverImg ? coverH * 0.34 : coverH * 0.62;
  for (const line of titleLines.slice(0, 3)) {
    const w = fontSerifBold.widthOfTextAtSize(line, 26);
    page.drawText(line, {
      x: frontCenterX - w / 2,
      y: fty,
      size: 26,
      font: fontSerifBold,
      color: ink,
    });
    fty -= 32;
  }

  const subLines = wrapLines(
    project.cast.subtitle || "",
    fontSerifItalic,
    12.5,
    panelW - 110
  );
  fty -= 4;
  for (const line of subLines.slice(0, 2)) {
    const w = fontSerifItalic.widthOfTextAtSize(line, 12.5);
    page.drawText(line, {
      x: frontCenterX - w / 2,
      y: fty,
      size: 12.5,
      font: fontSerifItalic,
      color: muted,
    });
    fty -= 17;
  }

  return await pdfDoc.save();
}

export function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
