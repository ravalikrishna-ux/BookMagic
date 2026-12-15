import { GoogleGenAI } from "@google/genai";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { ART_STYLES } from "@/lib/constants";
import { IMAGE_MODELS } from "@/lib/models";
import { ArtStyle } from "@/lib/types";

export const maxDuration = 120;
const TOTAL_BUDGET_MS = 52_000;
const TIER_TIMEOUTS_MS = [24_000, 16_000, 12_000];

interface FaceReference {
  name: string;
  role: string;
  base64: string;
  mimeType: string;
}

type InputBlock =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mime_type: "image/png" | "image/jpeg" | "image/webp" | (string & {}) };

function resolveApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return headerKey || envKey || null;
}

function isSafetyOrNoImageError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes("returned no image") ||
    msg.includes("image_other") ||
    msg.includes("safety") ||
    msg.includes("policy") ||
    msg.includes("blocked") ||
    msg.includes("prohibited") ||
    msg.includes("400")
  );
}

function isMimeType400Error(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    (msg.includes("400") || msg.includes("invalid_argument")) &&
    (msg.includes("mime_type") || msg.includes("mime type") || msg.includes("image/jpeg"))
  );
}

function shouldTryNextModel(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes("403") ||
    msg.includes("permission_denied") ||
    msg.includes("404") ||
    msg.includes("not_found") ||
    msg.includes("no longer available") ||
    msg.includes("not found") ||
    msg.includes("returned no image") ||
    msg.includes("image_other") ||
    msg.includes("safety") ||
    msg.includes("policy") ||
    msg.includes("blocked") ||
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

function formatImageError(errors: string[]): string {
  const joined = errors.join(" ");
  if (
    joined.includes("FreeTier") ||
    joined.includes("Free Tier") ||
    joined.includes("limit: 0")
  ) {
    return "Your API key is currently on a Free Tier without image generation enabled. Enable paid billing on your API key, then tap Retry!";
  }
  if (joined.includes("RESOURCE_EXHAUSTED") || joined.includes("429")) {
    return "Illustration studio is briefly busy. Wait a moment and tap Retry.";
  }
  if (isTimeoutErrorList(errors)) {
    return "This illustration took too long. Tap Retry Illustration to try again.";
  }
  const first = errors[0] || "Image generation failed.";
  return first.length > 220 ? `${first.slice(0, 220)}...` : first;
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  const apiKey = resolveApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "Live studio features need an API key. Open Settings to add one.",
        code: "MISSING_API_KEY",
      },
      { status: 401 }
    );
  }

  let requestedMode = "page";
  let usedModel: string = IMAGE_MODELS[0];

  try {
    const body = (await req.json()) as {
      prompt: string;
      mode: "cover" | "page" | "portrait";
      artStyle?: ArtStyle;
      heroName?: string;
      photo?: { base64: string; mimeType: string } | null;
      faces?: FaceReference[];
      styleAnchor?: { base64: string; mimeType: string } | null;
    };

    requestedMode = body.mode || "page";
    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
    const styleDirective =
      ART_STYLES.find((s) => s.id === body.artStyle)?.promptStyle ||
      ART_STYLES[0].promptStyle;

    // Normalize faces array (supports both multi-face `faces` and legacy single `photo`)
    const faces: FaceReference[] = [];
    if (body.faces && body.faces.length > 0) {
      for (const f of body.faces) {
        if (f.base64 && f.mimeType) {
          faces.push(f);
        }
      }
    } else if (body.photo?.base64 && body.photo?.mimeType) {
      faces.push({
        name: body.heroName || "the child",
        role: "Main Character",
        base64: body.photo.base64,
        mimeType: body.photo.mimeType,
      });
    }

    const buildAttemptBlocks = (options: {
      maxFaces: number;
      includeStyleAnchor: boolean;
      textOnlyFallback: boolean;
      stylizedOnly?: boolean;
    }): InputBlock[] => {
      const blocks: InputBlock[] = [];
      const omitFaces = options.textOnlyFallback || Boolean(options.stylizedOnly);
      const activeFaces = omitFaces ? [] : faces.slice(0, options.maxFaces);

      activeFaces.forEach((face, idx) => {
        blocks.push({
          type: "text",
          text: `REFERENCE PHOTO #${idx + 1} — Character: "${face.name}" (${face.role}). Preserve this person's recognizable eyes, smile, skin tone, age, and hairstyle in the generated storybook illustration:`,
        });
        blocks.push({
          type: "image",
          data: face.base64,
          mime_type: face.mimeType,
        });
      });

      if (
        !options.textOnlyFallback &&
        options.includeStyleAnchor &&
        body.mode === "page" &&
        body.styleAnchor?.base64 &&
        body.styleAnchor?.mimeType
      ) {
        blocks.push({
          type: "text",
          text:
            activeFaces.length > 0
              ? "COVER STYLE & OUTFIT ANCHOR (STYLE & CHARACTER DESIGN ONLY — DO NOT COPY COMPOSITION) — Match ONLY this illustration style, brushwork, palette, and character/outfit design from the book cover. NEVER repeat, mirror, or reuse the cover's pose, framing, camera angle, or background setting; paint a completely new, unique scene:"
              : "COVER CHARACTER & STYLE ANCHOR (STYLE & CHARACTER DESIGN ONLY — DO NOT COPY COMPOSITION) — Match ONLY this illustration style, brushwork, palette, and character designs. NEVER repeat, mirror, or reuse the cover's pose, framing, camera angle, or background setting; paint a completely new, unique scene:",
        });
        blocks.push({
          type: "image",
          data: body.styleAnchor.base64,
          mime_type: body.styleAnchor.mimeType,
        });
      }

      const hasFaces = activeFaces.length > 0;
      const faceNames = faces.map((f) => f.name).filter(Boolean).join(" and ");
      let finalPrompt = "";

      if (body.mode === "portrait") {
        finalPrompt = hasFaces
          ? `Transform the child in REFERENCE PHOTO #1 into a breathtaking heirloom studio portrait.
Theme direction: ${body.prompt}
STRICT IDENTITY & UNIQUENESS REQUIREMENTS:
- Preserve the likeness of the child in Reference Photo #1 (eyes, cheeks, smile, skin tone, hair).
- Stage a brand-new, unique pose, framing, and studio atmosphere distinct from any reference snapshot or cover image.
- Render with warm fine-art studio lighting, rich tactile textures, and NO text, letters, or watermarks.`
          : `Create a warm heirloom storybook studio portrait with a unique, original pose and serene studio backdrop.
Theme direction: ${body.prompt}
Render with warm fine-art lighting, rich painterly textures, and NO text, letters, or watermarks.`;
      } else if (body.mode === "cover") {
        finalPrompt = hasFaces
          ? `Create a full-bleed vertical children's picture book front cover illustration starring ${faceNames}.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
CRITICAL RULES:
- Match the face(s) of ${faceNames} from the Reference Photo(s) above in "${body.artStyle || "Warm Watercolor"}" art style.
- Frame as an iconic, original wide medium shot with clear, front-facing, joyful expressions and distinctive storybook environment details.
- Do NOT render any text, titles, letters, or watermarks anywhere in the image.`
          : `Create a full-bleed vertical children's picture book front cover illustration${
              faceNames ? ` starring ${faceNames}` : ""
            }.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
Important: Iconic, original composition, warm inviting lighting, heirloom publishing quality, wholesome child-friendly composition, and do NOT include any text, letters, or words in the image.`;
      } else {
        finalPrompt = hasFaces
          ? `Create a square children's picture book page illustration starring ${faceNames}.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
CRITICAL RULES:
- Match the face(s) of ${faceNames} from the Reference Photo(s) above in "${body.artStyle || "Warm Watercolor"}" style.
- Compose a 100% UNIQUE, non-repeating scene: use a fresh camera angle, pose, lighting mood, and background distinct from the cover and every other page (never mirror or copy the cover artwork or reference photo framing).
- Keep ${faceNames}'s face clearly visible, well-lit, and expressive.
- Do NOT include any text, captions, speech bubbles, or letters inside the artwork.`
          : `Create a square children's picture book page illustration${
              faceNames ? ` starring ${faceNames}` : ""
            }.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
Important: Compose a 100% UNIQUE, non-repeating scene with a fresh camera angle, pose, lighting, and background distinct from the cover and every other page. Warm heirloom storybook art on subtle cream paper texture, expressive and wholesome, with NO text, captions, or letters inside the artwork.`;
      }

      blocks.push({ type: "text", text: finalPrompt });
      return blocks;
    };

    const aspectRatio = body.mode === "cover" ? "3:4" : "1:1";
    const errors: string[] = [];
    let sawSafetyOrNoImage = false;

    for (let i = 0; i < IMAGE_MODELS.length; i++) {
      const model = IMAGE_MODELS[i];
      const remainingMs = TOTAL_BUDGET_MS - (performance.now() - startedAt);
      if (remainingMs < 8_000) {
        errors.push(`${model}: Request time budget exceeded (timeout).`);
        break;
      }

      const maxFaces = i === 0 ? 2 : 1;
      const includeStyleAnchor = i < 2;
      const useTextOnly = i === IMAGE_MODELS.length - 1 && sawSafetyOrNoImage;
      const useStylizedOnly = sawSafetyOrNoImage && i > 0 && !useTextOnly;
      const tierCapMs = TIER_TIMEOUTS_MS[i] ?? 12_000;
      const attemptTimeoutMs = Math.min(
        tierCapMs,
        Math.max(8_000, Math.floor(remainingMs - 1_500))
      );

      usedModel = model;
      const executeAttempt = async (
        textOnlyFallback: boolean,
        stylizedOnly = false,
        customTimeoutMs = attemptTimeoutMs
      ) => {
        const blocks = buildAttemptBlocks({
          maxFaces,
          includeStyleAnchor,
          textOnlyFallback,
          stylizedOnly,
        });

        const invoke = async (includeMime: boolean) =>
          await ai.interactions.create(
            {
              model,
              input: blocks,
              generation_config: {
                thinking_level: "minimal",
              },
              response_format: includeMime
                ? {
                    type: "image",
                    aspect_ratio: aspectRatio,
                    image_size: "1K",
                    mime_type: "image/jpeg",
                  }
                : {
                    type: "image",
                    aspect_ratio: aspectRatio,
                    image_size: "1K",
                  },
            },
            { timeout: customTimeoutMs, maxRetries: 0 }
          );

        let interaction;
        try {
          interaction = await invoke(true);
        } catch (err) {
          if (isMimeType400Error(err)) {
            interaction = await invoke(false);
          } else {
            throw err;
          }
        }

        const generated = interaction.output_image;
        if (!generated?.data) {
          throw new Error(
            `Model ${model} returned no image (status: ${interaction.status || "unknown"}).`
          );
        }

        const mime = generated.mime_type || "image/jpeg";
        metric("image.generated", 1, {
          outcome: "success",
          mode: requestedMode,
          model,
        });
        metric("image.duration_ms", performance.now() - startedAt, {
          outcome: "success",
          mode: requestedMode,
          model,
        });
        return NextResponse.json({
          imageUrl: `data:${mime};base64,${generated.data}`,
          model,
        });
      };

      try {
        return await executeAttempt(useTextOnly, useStylizedOnly);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        errors.push(`${model}: ${errMsg}`);
        if (isSafetyOrNoImageError(err)) {
          sawSafetyOrNoImage = true;
        }

        const postSafetyRemainingMs = TOTAL_BUDGET_MS - (performance.now() - startedAt);
        if (
          i === 0 &&
          !useStylizedOnly &&
          !useTextOnly &&
          faces.length > 0 &&
          isSafetyOrNoImageError(err) &&
          postSafetyRemainingMs >= 10_000
        ) {
          try {
            return await executeAttempt(
              false,
              true,
              Math.min(16_000, Math.max(8_000, Math.floor(postSafetyRemainingMs - 1_500)))
            );
          } catch (stErr) {
            const stMsg = stErr instanceof Error ? stErr.message : String(stErr);
            errors.push(`${model}-stylized: ${stMsg}`);
          }
        }

        const postRemainingMs = TOTAL_BUDGET_MS - (performance.now() - startedAt);
        if (
          i === IMAGE_MODELS.length - 1 &&
          !useTextOnly &&
          isSafetyOrNoImageError(err) &&
          postRemainingMs >= 10_000
        ) {
          try {
            return await executeAttempt(true);
          } catch (fbErr) {
            const fbMsg = fbErr instanceof Error ? fbErr.message : String(fbErr);
            errors.push(`${model}-textonly: ${fbMsg}`);
          }
        }

        if (shouldTryNextModel(err)) {
          console.warn(
            `[BookMagic] Image model ${model} failed (${errMsg}), trying next fallback...`
          );
          continue;
        }
        throw err;
      }
    }

    metric("image.generated", 1, {
      outcome: "error",
      mode: requestedMode,
      model: usedModel,
    });
    metric("image.duration_ms", performance.now() - startedAt, {
      outcome: "error",
      mode: requestedMode,
      model: usedModel,
    });

    const friendlyMessage = formatImageError(errors);
    const statusCode = isTimeoutErrorList(errors)
      ? 504
      : errors.some((e) => e.includes("429") || e.includes("RESOURCE_EXHAUSTED"))
        ? 429
        : 500;
    return NextResponse.json({ error: friendlyMessage }, { status: statusCode });
  } catch (error) {
    metric("image.generated", 1, {
      outcome: "error",
      mode: requestedMode,
      model: usedModel,
    });
    metric("image.duration_ms", performance.now() - startedAt, {
      outcome: "error",
      mode: requestedMode,
      model: usedModel,
    });
    const raw =
      error instanceof Error ? error.message : "Failed to generate illustration.";
    console.error("[BookMagic] /api/generate-image error:", error);
    return NextResponse.json({ error: formatImageError([raw]) }, { status: 500 });
  }
}
