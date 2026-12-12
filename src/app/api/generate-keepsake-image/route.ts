import { GoogleGenAI } from "@google/genai";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import {
  IllustrationThemeId,
  KeepsakeThemeId,
  getIllustrationTheme,
  getKeepsakeTheme,
} from "@/lib/keepsakeTypes";
import { IMAGE_MODELS } from "@/lib/models";

export const maxDuration = 120;
const TOTAL_BUDGET_MS = 105_000;

interface InspirationPhoto {
  base64: string;
  mimeType: string;
}

interface KeepsakeImageRequest {
  scenePrompt: string;
  illustrationThemeId: IllustrationThemeId;
  paletteThemeId?: KeepsakeThemeId;
  mode: "cover" | "page";
  chapterTitle?: string;
  locationContext?: string;
  timeOfDay?: string;
  cast?: {
    recipientName?: string;
    recipientRole?: string;
    creatorName?: string;
    childName?: string;
  };
  inspirationPhotos?: InspirationPhoto[];
  styleAnchor?: InspirationPhoto | null;
  apiKey?: string;
}

type InputBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      data: string;
      mime_type: "image/png" | "image/jpeg" | "image/webp" | (string & {});
    };

function resolveApiKey(req: NextRequest, bodyKey?: string): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return bodyKey?.trim() || headerKey || envKey || null;
}

function shouldTryNextModel(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes("404") ||
    msg.includes("not_found") ||
    msg.includes("no longer available") ||
    msg.includes("not found") ||
    msg.includes("returned no image") ||
    msg.includes("image_other") ||
    msg.includes("400") ||
    msg.includes("429") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("abort") ||
    msg.includes("etimedout") ||
    msg.includes("deadline_exceeded") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota exceeded")
  );
}

function isTimeoutErrorList(errors: string[]): boolean {
  if (errors.length === 0) return false;
  return errors.every((e) => {
    const low = e.toLowerCase();
    return (
      low.includes("timeout") ||
      low.includes("timed out") ||
      low.includes("abort") ||
      low.includes("deadline_exceeded") ||
      low.includes("504")
    );
  });
}

function formatError(errors: string[]): string {
  const joined = errors.join(" ");
  if (
    joined.includes("FreeTier") ||
    joined.includes("Free Tier") ||
    joined.includes("limit: 0")
  ) {
    return "Your Gemini API key is on the Free Tier (0 image generations). Enable Paid Tier 1 billing at aistudio.google.com/projects, then tap Re-illustrate.";
  }
  if (joined.includes("RESOURCE_EXHAUSTED") || joined.includes("429")) {
    return "Gemini image rate limit reached. Wait a few seconds and tap Re-illustrate.";
  }
  if (isTimeoutErrorList(errors)) {
    return "Image generation timed out waiting for the AI model. Your other progress is saved — tap Re-illustrate on this page to retry.";
  }
  const first = errors[0] || "Illustration generation failed.";
  return first.length > 220 ? `${first.slice(0, 220)}...` : first;
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  let requestedMode = "page";
  let requestedTheme = "pixar_realistic";
  let usedModel: string = IMAGE_MODELS[0];

  try {
    const body = (await req.json()) as KeepsakeImageRequest;
    const apiKey = resolveApiKey(req, body.apiKey);

    if (!apiKey) {
      metric("keepsake.image", 1, { outcome: "no_key" });
      return NextResponse.json(
        {
          error:
            "No Gemini API key configured. Add GEMINI_API_KEY or enter your key in Settings to generate themed illustrations.",
          code: "MISSING_API_KEY",
        },
        { status: 401 }
      );
    }

    requestedMode = body.mode || "page";
    const artTheme = getIllustrationTheme(body.illustrationThemeId);
    requestedTheme = artTheme.id;
    const palette = getKeepsakeTheme(body.paletteThemeId || "warm_linen");

    const ai = new GoogleGenAI({ apiKey });
    const inputBlocks: InputBlock[] = [];

    const validPhotos = (body.inspirationPhotos || [])
      .filter((p) => p?.base64 && p?.mimeType)
      .slice(0, 3);

    validPhotos.forEach((photo, idx) => {
      inputBlocks.push({
        type: "text",
        text: `INSPIRATION PHOTO #${idx + 1} — Use this real family photo as creative inspiration: preserve the real people's recognizable facial likeness, hair, skin tones, ages, and emotional warmth, while COMPLETELY REIMAGINING the scene as a brand-new original illustration in "${artTheme.name}" style (NEVER a photographic filter, paste, or cutout of the original photo):`,
      });
      inputBlocks.push({
        type: "image",
        data: photo.base64,
        mime_type: photo.mimeType,
      });
    });

    if (
      requestedMode === "page" &&
      body.styleAnchor?.base64 &&
      body.styleAnchor?.mimeType
    ) {
      inputBlocks.push({
        type: "text",
        text: `BOOK COVER STYLE ANCHOR — Match this exact "${artTheme.name}" art medium, brushwork, lighting, and tonal harmony across the book while depicting the new scene below and keeping faces faithful to the Inspiration Photo(s):`,
      });
      inputBlocks.push({
        type: "image",
        data: body.styleAnchor.base64,
        mime_type: body.styleAnchor.mimeType,
      });
    }

    const castParts = [
      body.cast?.recipientName
        ? `${body.cast.recipientName} (${body.cast.recipientRole || "Partner"})`
        : null,
      body.cast?.creatorName ? `${body.cast.creatorName} (Author/Partner)` : null,
      body.cast?.childName ? `${body.cast.childName} (Child/Baby)` : null,
    ].filter(Boolean);

    const monoColorNote =
      artTheme.id === "mono_color"
        ? `\nMONO COLOR PALETTE RULE: Strictly render the entire illustration in a single cohesive monochrome hue anchored to "${palette.name}" ink (${palette.accentHex} / ${palette.inkHex}) on warm cream paper (${palette.paperHex}) — NO rainbow or multi-color hues.`
        : "";

    const compositionHint =
      requestedMode === "cover"
        ? "Create a breathtaking full-bleed horizontal (4:3) keepsake storybook front-cover artwork."
        : "Create a breathtaking full-bleed square (1:1) keepsake storybook page illustration.";

    const settingLine = [
      body.locationContext ? `Real Location: ${body.locationContext}` : null,
      body.timeOfDay ? `Time of Day & Light: ${body.timeOfDay}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    const finalPrompt = `${compositionHint}
${body.chapterTitle ? `Chapter: ${body.chapterTitle}\n` : ""}${
      settingLine ? `${settingLine}\n` : ""
    }${
      castParts.length > 0 ? `Family Cast: ${castParts.join(", ")}\n` : ""
    }Scene Direction: ${body.scenePrompt}

ART THEME: ${artTheme.name}
Art Direction: ${artTheme.promptStyle}.${monoColorNote}

CRITICAL QUALITY RULES:
- Create a BRAND-NEW, richly composed custom storybook illustration inspired by the uploaded family photo(s) — reimagine the environment, architecture, foliage, lighting, atmosphere, and storybook composition in "${artTheme.name}" style.
${
  validPhotos.length > 0
    ? "- Keep the family members' faces, smiles, hair, skin tones, and ages warmly recognizable from the Inspiration Photo(s) above, gracefully translated into the chosen art style."
    : "- Depict the family with warm, expressive, consistent storybook character designs."
}
- Frame faces cleanly and well-lit (never cropped at the edges, ideal for 8.5" × 8.5" hardcover print bleed).
- NEVER include any text, letters, titles, captions, borders, frames, or watermarks inside the artwork.`;

    inputBlocks.push({ type: "text", text: finalPrompt });

    const aspectRatio = requestedMode === "cover" ? "4:3" : "1:1";
    const errors: string[] = [];

    for (const model of IMAGE_MODELS) {
      const remainingMs = TOTAL_BUDGET_MS - (performance.now() - startedAt);
      if (remainingMs < 8_000) {
        errors.push(`${model}: Request time budget exceeded (timeout).`);
        break;
      }
      const attemptTimeoutMs = Math.min(
        45_000,
        Math.max(10_000, Math.floor(remainingMs - 2_000))
      );

      usedModel = model;
      try {
        const interaction = await ai.interactions.create(
          {
            model,
            input: inputBlocks,
            response_format: {
              type: "image",
              aspect_ratio: aspectRatio,
            },
          },
          { timeout: attemptTimeoutMs, maxRetries: 0 }
        );

        const generated = interaction.output_image;
        if (generated?.data) {
          const mime = generated.mime_type || "image/png";
          metric("keepsake.image", 1, {
            outcome: "success",
            mode: requestedMode,
            theme: requestedTheme,
            model,
          });
          metric("keepsake.image_ms", performance.now() - startedAt, {
            outcome: "success",
            mode: requestedMode,
            theme: requestedTheme,
            model,
          });
          return NextResponse.json({
            imageUrl: `data:${mime};base64,${generated.data}`,
            model,
            illustrationThemeId: artTheme.id,
          });
        }

        throw new Error(
          `Model ${model} returned no image (status: ${interaction.status || "unknown"}).`
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        errors.push(`${model}: ${errMsg}`);
        if (shouldTryNextModel(err)) {
          console.warn(
            `[BookMagic Keepsake] Image model ${model} failed (${errMsg}), trying fallback...`
          );
          continue;
        }
        throw err;
      }
    }

    metric("keepsake.image", 1, {
      outcome: "error",
      mode: requestedMode,
      theme: requestedTheme,
      model: usedModel,
    });
    const statusCode = isTimeoutErrorList(errors)
      ? 504
      : errors.some((e) => e.includes("429") || e.includes("RESOURCE_EXHAUSTED"))
        ? 429
        : 500;
    return NextResponse.json({ error: formatError(errors) }, { status: statusCode });
  } catch (error) {
    metric("keepsake.image", 1, {
      outcome: "error",
      mode: requestedMode,
      theme: requestedTheme,
      model: usedModel,
    });
    const raw =
      error instanceof Error ? error.message : "Failed to generate illustration.";
    console.error("[BookMagic Keepsake] /api/generate-keepsake-image error:", error);
    return NextResponse.json({ error: formatError([raw]) }, { status: 500 });
  }
}
