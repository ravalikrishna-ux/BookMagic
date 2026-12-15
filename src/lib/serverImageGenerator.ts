import { GoogleGenAI } from "@google/genai";
import {
  IllustrationThemeId,
  KeepsakeThemeId,
  getIllustrationTheme,
  getKeepsakeTheme,
} from "@/lib/keepsakeTypes";
import { IMAGE_MODELS } from "@/lib/models";

export interface ServerInspirationPhoto {
  base64: string;
  mimeType: string;
}

export interface ServerImageGenerationParams {
  apiKey: string;
  scenePrompt: string;
  illustrationThemeId: IllustrationThemeId;
  paletteThemeId?: KeepsakeThemeId;
  mode: "cover" | "page";
  slotKey?: string;
  slotRole?: "cover" | "hero" | "companion" | "closing";
  actNumber?: number;
  avoidRepeatingScenes?: string[];
  chapterTitle?: string;
  locationContext?: string;
  timeOfDay?: string;
  cast?: {
    recipientName?: string;
    recipientRole?: string;
    creatorName?: string;
    childName?: string;
  };
  inspirationPhotos?: ServerInspirationPhoto[];
  styleAnchor?: ServerInspirationPhoto | null;
  visualDirectives?: string[];
  editInstruction?: string;
  baseImage?: ServerInspirationPhoto | null;
  recoveryPass?: boolean;
  totalBudgetMs?: number;
}

export interface ServerImageGenerationResult {
  base64: string;
  mimeType: string;
  imageUrl: string;
  model: string;
  usedSafeFallback: boolean;
  durationMs: number;
}

type InputBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      data: string;
      mime_type: "image/png" | "image/jpeg" | "image/webp" | (string & {});
    };

const DEFAULT_TOTAL_BUDGET_MS = 115_000;

function getUniqueFramingDirective(
  slotKey?: string,
  slotRole?: "cover" | "hero" | "companion" | "closing",
  actNumber?: number
): string {
  switch (slotKey) {
    case "cover":
      return "Iconic horizontal front-cover hero tableau with layered foreground and background depth and warm welcoming energy.";
    case "act-1-hero":
      return "Chapter 1 wide environmental establishing shot introducing the setting and the spark of the journey.";
    case "act-1-companion":
      return "Chapter 1 intimate close-up / medium-close focusing on tactile small details, props, and warm facial expressions.";
    case "act-2-hero":
      return "Chapter 2 dynamic three-quarter action medium shot mid-movement with crisp diagonal spatial depth.";
    case "act-2-companion":
      return "Chapter 2 playful high-three-quarter or side-angle storytelling vignette framed by local architectural or nature details.";
    case "act-3-hero":
      return "Chapter 3 sweeping panoramic centerpiece shot showcasing atmospheric scenery and natural framing.";
    case "act-3-companion":
      return "Chapter 3 cozy close two-shot interaction with soft golden side-lighting and gentle foreground framing.";
    case "act-4-hero":
      return "Chapter 4 dramatic perspective shift (low-angle wonder or scenic overlook) capturing a memorable turning point.";
    case "act-4-companion":
      return "Chapter 4 tender seated or sheltered quiet-closeness scene with warm ambient evening light.";
    case "act-5-hero":
      return "Chapter 5 joyful celebratory medium-wide composition bathed in radiant late-afternoon sunlight.";
    case "act-5-companion":
      return "Chapter 5 reflective keepsake vignette framed cleanly with meaningful personal props and gentle depth of field.";
    case "closing-portrait":
      return "Timeless golden-hour closing keepsake portrait with a fresh serene pose, backdrop, and camera angle distinct from the cover.";
    default:
      if (slotRole === "hero" && actNumber) {
        return `Chapter ${actNumber} signature medium-wide storytelling composition distinct from every other page.`;
      }
      if (slotRole === "companion" && actNumber) {
        return `Chapter ${actNumber} intimate close-up or alternate-angle companion vignette contrasting with the chapter opener.`;
      }
      if (slotRole === "closing") {
        return "Timeless closing portrait with a fresh composition, backdrop, and camera framing distinct from the cover.";
      }
      return "Distinct, original composition with fresh camera angle, character blocking, and setting details unique to this spread.";
  }
}

export function isFatalBillingOrAuthError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const msg = raw.toLowerCase();
  return (
    raw.includes("FreeTier") ||
    raw.includes("Free Tier") ||
    msg.includes("limit: 0") ||
    msg.includes("api key not valid") ||
    msg.includes("api_key_invalid") ||
    msg.includes("missing_api_key") ||
    msg.includes("401")
  );
}

export function isRateLimitError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes("429") || msg.includes("resource_exhausted") || msg.includes("rate limit");
}

function isSafetyOrNoImageError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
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

function isMimeType400Error(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    (msg.includes("400") || msg.includes("invalid_argument")) &&
    (msg.includes("mime_type") || msg.includes("mime type") || msg.includes("image/jpeg"))
  );
}

function shouldTryNextModel(err: unknown): boolean {
  if (isFatalBillingOrAuthError(err)) return false;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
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
    msg.includes("quota exceeded") ||
    msg.includes("fetch failed") ||
    msg.includes("econnreset")
  );
}

export function isTimeoutErrorList(errors: string[]): boolean {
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

export function formatServerImageErrors(errors: string[]): string {
  const joined = errors.join(" ");
  if (
    joined.includes("FreeTier") ||
    joined.includes("Free Tier") ||
    joined.includes("limit: 0")
  ) {
    return "Your API key is currently on a Free Tier without image generation enabled. Enable paid billing on your API key, then tap Retry.";
  }
  if (joined.includes("403") || joined.toLowerCase().includes("permission_denied")) {
    return "Image studio permission denied (403). Verify your API key has image generation enabled.";
  }
  if (joined.includes("RESOURCE_EXHAUSTED") || joined.includes("429")) {
    return "Illustration studio is briefly busy. Wait a few seconds and tap Retry.";
  }
  if (isTimeoutErrorList(errors)) {
    return "This illustration took too long. Tap Retry on this page.";
  }
  const first = errors[0] || "Illustration generation failed.";
  return first.length > 220 ? `${first.slice(0, 220)}...` : first;
}

function buildInputBlocks(
  params: ServerImageGenerationParams,
  options: {
    maxPhotos: number;
    includeStyleAnchor: boolean;
    textOnlyFallback: boolean;
    stylizedOnly?: boolean;
  }
): InputBlock[] {
  const artTheme = getIllustrationTheme(params.illustrationThemeId);
  const palette = getKeepsakeTheme(params.paletteThemeId || "warm_linen");
  const requestedMode = params.mode || "page";
  const inputBlocks: InputBlock[] = [];
  const omitRawPhotos = options.textOnlyFallback || Boolean(options.stylizedOnly);
  const cleanEdit = params.editInstruction?.trim() || "";
  const hasBaseImageForEdit = Boolean(
    !options.textOnlyFallback &&
      cleanEdit &&
      params.baseImage?.base64 &&
      params.baseImage?.mimeType
  );
  const directives = (params.visualDirectives || [])
    .map((d) => d.trim())
    .filter(Boolean);

  const validPhotos = omitRawPhotos
    ? []
    : (params.inspirationPhotos || [])
        .filter((p) => p?.base64 && p?.mimeType)
        .slice(0, options.maxPhotos);

  if (hasBaseImageForEdit && params.baseImage) {
    inputBlocks.push({
      type: "text",
      text: `CURRENT ILLUSTRATION TO EDIT — Preserve this exact artwork's composition, "${artTheme.promptLabel}" style, palette, poses, lighting, and setting, applying ONLY the requested edit below:`,
    });
    inputBlocks.push({
      type: "image",
      data: params.baseImage.base64,
      mime_type: params.baseImage.mimeType,
    });

    if (validPhotos.length > 0) {
      inputBlocks.push({
        type: "text",
        text: "ORIGINAL FAMILY REFERENCE PHOTO — Use only to keep facial features natural when revealing occluded areas (e.g. eyes behind removed glasses):",
      });
      inputBlocks.push({
        type: "image",
        data: validPhotos[0].base64,
        mime_type: validPhotos[0].mimeType,
      });
    }

    const directivesLine =
      directives.length > 0
        ? `\nAlso honor these persistent visual directives: ${directives.join("; ")}.`
        : "";

    const editPrompt = `Edit the CURRENT ILLUSTRATION TO EDIT above in "${artTheme.promptLabel}" style.
REQUESTED EDIT: ${cleanEdit}.${directivesLine}

CRITICAL EDIT RULES:
- Keep the exact same composition, character identities, outfits, poses, lighting, background, and "${artTheme.promptLabel}" art style — change ONLY what is requested in REQUESTED EDIT above.
- If removing glasses or accessories, render natural, warm, anatomically clean eyes and face matching the character.
- NEVER include any text, letters, titles, captions, borders, frames, or watermarks inside the artwork.`;

    inputBlocks.push({ type: "text", text: editPrompt });
    return inputBlocks;
  }

  validPhotos.forEach((photo, idx) => {
    inputBlocks.push({
      type: "text",
      text: `INSPIRATION PHOTO #${idx + 1} — Use this real family photo strictly as facial-likeness & warmth inspiration (preserve recognizable faces, hair, skin tones, and ages), while INVENTING a brand-new, unique pose, camera angle, framing, and environment specific to this page (never copy this photo's pose verbatim or repeat the same staging on multiple pages):`,
    });
    inputBlocks.push({
      type: "image",
      data: photo.base64,
      mime_type: photo.mimeType,
    });
  });

  if (directives.length > 0) {
    inputBlocks.push({
      type: "text",
      text: `MANDATORY USER VISUAL & APPEARANCE OVERRIDES (HIGHEST PRIORITY — STRICTLY OVERRIDE REFERENCE PHOTOS WHERE SPECIFIED):\n${directives
        .map((d) => `- ${d}`)
        .join("\n")}`,
    });
  }

  if (
    !options.textOnlyFallback &&
    options.includeStyleAnchor &&
    requestedMode === "page" &&
    params.styleAnchor?.base64 &&
    params.styleAnchor?.mimeType
  ) {
    inputBlocks.push({
      type: "text",
      text: `BOOK COVER STYLE ANCHOR (STYLE & CHARACTER DESIGN ONLY — DO NOT COPY COMPOSITION) — Match ONLY this "${artTheme.promptLabel}" art medium, brushwork, color harmony, and character likeness. NEVER repeat, mirror, or reuse the cover's pose, framing, camera angle, background setting, or props; paint a completely new, unique scene as directed below:`,
    });
    inputBlocks.push({
      type: "image",
      data: params.styleAnchor.base64,
      mime_type: params.styleAnchor.mimeType,
    });
  }

  const castParts = [
    params.cast?.recipientName
      ? `${params.cast.recipientName} (${params.cast.recipientRole || "Partner"})`
      : null,
    params.cast?.creatorName ? `${params.cast.creatorName} (Parent/Author)` : null,
    params.cast?.childName ? `${params.cast.childName} (Child)` : null,
  ].filter(Boolean);

  const monoColorNote =
    artTheme.id === "mono_color"
      ? `\nMONO COLOR PALETTE RULE: Strictly render the entire illustration in a single cohesive monochrome hue anchored to "${palette.name}" ink (${palette.accentHex} / ${palette.inkHex}) on warm cream paper (${palette.paperHex}) — NO rainbow or multi-color hues.`
      : "";

  const compositionHint =
    requestedMode === "cover"
      ? "Create a breathtaking full-bleed horizontal (4:3) keepsake storybook front-cover artwork."
      : "Create a breathtaking full-bleed square (1:1) keepsake storybook page illustration.";

  const framingDirective = getUniqueFramingDirective(
    params.slotKey,
    params.slotRole,
    params.actNumber
  );
  const avoidScenes = (params.avoidRepeatingScenes || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  const avoidBlock =
    avoidScenes.length > 0
      ? `\nSCENES ALREADY ILLUSTRATED ON OTHER PAGES (STRICTLY DO NOT REPEAT OR DUPLICATE THESE POSES, BACKGROUNDS, PROPS, OR FRAMINGS):\n${avoidScenes
          .map((s) => `- ${s}`)
          .join("\n")}`
      : "";

  const settingLine = [
    params.locationContext ? `Real Location: ${params.locationContext}` : null,
    params.timeOfDay ? `Time of Day & Light: ${params.timeOfDay}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const safeSubjectNote = omitRawPhotos
    ? "- Depict a heartwarming, whimsical storybook scene matching the family cast, place, and lighting described above as warm stylized painterly storybook characters (keep composition clean, wholesome, and child-friendly)."
    : validPhotos.length > 0
      ? "- Keep the family members' faces, smiles, hair, skin tones, and ages warmly recognizable from the Inspiration Photo(s) above, gracefully translated into the chosen art style."
      : "- Depict the family with warm, expressive, consistent storybook character designs.";

  const overrideRuleLine =
    directives.length > 0
      ? `\n- STRICTLY HONOR ALL VISUAL OVERRIDES ABOVE (even if an inspiration photo shows glasses, hats, or different accessories/clothing, follow the user's override literally): ${directives.join("; ")}.`
      : "";

  const editLine = cleanEdit
    ? `\nADDITIONAL EDIT REQUEST: ${cleanEdit}`
    : "";

  const finalPrompt = `${compositionHint}
${params.chapterTitle ? `Chapter: ${params.chapterTitle}\n` : ""}${
    settingLine ? `${settingLine}\n` : ""
  }${
    castParts.length > 0 ? `Family Cast: ${castParts.join(", ")}\n` : ""
  }Unique Page Framing & Staging: ${framingDirective}
Scene Direction: ${params.scenePrompt}${editLine}${avoidBlock}

ART THEME: ${artTheme.promptLabel}
Art Direction: ${artTheme.promptStyle}.${monoColorNote}

CRITICAL QUALITY & UNIQUENESS RULES:
- STRICT PHOTO & ILLUSTRATION UNIQUENESS: Every illustration across this 28-page book MUST be 100% visually unique — NEVER duplicate, mirror, or closely resemble the cover or any other page's composition, character poses, camera angle, background setting, lighting mood, or key props.
- Stage fresh, natural body language, a distinct camera distance/angle, and page-specific environmental storytelling tailored strictly to THIS page's Scene Direction in "${artTheme.promptLabel}" style.
${safeSubjectNote}${overrideRuleLine}
- Frame faces cleanly and well-lit (never cropped at the edges, ideal for 8.5" x 8.5" hardcover print bleed).
- NEVER include any text, letters, titles, captions, borders, frames, or watermarks inside the artwork.`;

  inputBlocks.push({ type: "text", text: finalPrompt });
  return inputBlocks;
}

interface TierSpec {
  model: string;
  timeoutMs: number;
  maxPhotos: number;
  includeStyleAnchor: boolean;
  stylizedOnly?: boolean;
  forceTextOnly?: boolean;
}

/**
 * Generates a custom keepsake illustration using Nano Banana 3 with a multi-tier fail-safe ladder
 * (NB3 photo-grounded -> NB3 stylizedOnly -> NB2.1 -> 3.1-flash-lite-image text-only).
 */
export async function generateKeepsakeSlotImage(
  params: ServerImageGenerationParams
): Promise<ServerImageGenerationResult> {
  const startedAt = performance.now();
  const totalBudgetMs = params.totalBudgetMs ?? DEFAULT_TOTAL_BUDGET_MS;
  const ai = new GoogleGenAI({ apiKey: params.apiKey, apiVersion: "v1beta" });
  const aspectRatio = params.mode === "cover" ? "4:3" : "1:1";
  const hasInputPhotos = (params.inspirationPhotos || []).some((p) =>
    Boolean(p?.base64 && p?.mimeType)
  );
  const timeoutScale =
    totalBudgetMs <= 55_000 ? totalBudgetMs / DEFAULT_TOTAL_BUDGET_MS : 1;

  const baseTiers: TierSpec[] = params.recoveryPass
    ? [
        {
          model: IMAGE_MODELS[0], // gemini-nano-banana-3 (cover-anchored stylized pass)
          timeoutMs: 38_000,
          maxPhotos: 0,
          includeStyleAnchor: true,
          stylizedOnly: true,
        },
        {
          model: IMAGE_MODELS[1], // gemini-nano-banana-2.1
          timeoutMs: 28_000,
          maxPhotos: 1,
          includeStyleAnchor: false,
        },
        {
          model: IMAGE_MODELS[2], // gemini-3.1-flash-lite-image
          timeoutMs: 22_000,
          maxPhotos: 0,
          includeStyleAnchor: false,
          forceTextOnly: true,
        },
      ]
    : [
        {
          model: IMAGE_MODELS[0], // gemini-nano-banana-3
          timeoutMs: 46_000,
          maxPhotos: 2,
          includeStyleAnchor: true,
        },
        {
          model: IMAGE_MODELS[1], // gemini-nano-banana-2.1
          timeoutMs: 30_000,
          maxPhotos: 1,
          includeStyleAnchor: true,
        },
        {
          model: IMAGE_MODELS[2], // gemini-3.1-flash-lite-image
          timeoutMs: 22_000,
          maxPhotos: 0,
          includeStyleAnchor: false,
          forceTextOnly: true,
        },
      ];

  const tiers = baseTiers.map((t) => ({
    ...t,
    timeoutMs: Math.max(10_000, Math.round(t.timeoutMs * timeoutScale)),
  }));

  const errors: string[] = [];
  let sawSafetyOrNoImage = false;
  let lastError: unknown = null;

  const runAttempt = async (opts: {
    model: string;
    maxPhotos: number;
    includeStyleAnchor: boolean;
    stylizedOnly: boolean;
    textOnlyFallback: boolean;
    timeoutMs: number;
  }): Promise<ServerImageGenerationResult> => {
    const inputBlocks = buildInputBlocks(params, {
      maxPhotos: opts.maxPhotos,
      includeStyleAnchor: opts.includeStyleAnchor,
      textOnlyFallback: opts.textOnlyFallback,
      stylizedOnly: opts.stylizedOnly,
    });

    const invokeModel = async (includeMimeType: boolean) => {
      const responseFormat = includeMimeType
        ? ({
            type: "image",
            aspect_ratio: aspectRatio,
            image_size: "1K",
            mime_type: "image/jpeg",
          } as const)
        : ({
            type: "image",
            aspect_ratio: aspectRatio,
            image_size: "1K",
          } as const);

      const isDirectEdit = Boolean(
        !opts.textOnlyFallback &&
          params.editInstruction?.trim() &&
          params.baseImage?.base64
      );
      return await ai.interactions.create(
        {
          model: opts.model,
          input: inputBlocks,
          generation_config: {
            thinking_level:
              isDirectEdit && opts.model === IMAGE_MODELS[0]
                ? "medium"
                : "minimal",
          },
          response_format: responseFormat,
        },
        { timeout: opts.timeoutMs, maxRetries: 0 }
      );
    };

    let interaction;
    try {
      interaction = await invokeModel(true);
    } catch (err) {
      if (isMimeType400Error(err)) {
        console.warn(
          `[BookMagic Keepsake] ${opts.model} rejected mime_type=image/jpeg, retrying without mime_type...`
        );
        interaction = await invokeModel(false);
      } else {
        throw err;
      }
    }

    const generated = interaction.output_image;
    if (!generated?.data) {
      throw new Error(
        `Model ${opts.model} returned no image (status: ${interaction.status || "unknown"}).`
      );
    }

    const mimeType = generated.mime_type || "image/jpeg";
    const durationMs = Math.round(performance.now() - startedAt);
    const approxKb = Math.round((generated.data.length * 3) / 4 / 1024);
    const usedSafeFallback =
      (opts.stylizedOnly || opts.textOnlyFallback) && hasInputPhotos;

    console.log(
      `[BookMagic Keepsake] Generated ${params.mode} image model=${opts.model} mime=${mimeType} sizeKb=${approxKb} durationMs=${durationMs} safeFallback=${usedSafeFallback}`
    );

    return {
      base64: generated.data,
      mimeType,
      imageUrl: `data:${mimeType};base64,${generated.data}`,
      model: opts.model,
      usedSafeFallback,
      durationMs,
    };
  };

  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    const remainingMs = totalBudgetMs - (performance.now() - startedAt);
    if (remainingMs < 8_000) {
      const budgetErr = new Error(
        `${tier.model}: Request time budget exceeded (timeout).`
      );
      errors.push(budgetErr.message);
      lastError = budgetErr;
      break;
    }

    const useTextOnly = Boolean(tier.forceTextOnly);
    const useStylizedOnly =
      Boolean(tier.stylizedOnly) || (sawSafetyOrNoImage && i > 0);
    const maxPhotosForTier =
      useStylizedOnly || useTextOnly ? 0 : tier.maxPhotos;

    const attemptTimeoutMs = Math.min(
      tier.timeoutMs,
      Math.max(8_000, Math.floor(remainingMs - 1_500))
    );

    try {
      return await runAttempt({
        model: tier.model,
        maxPhotos: maxPhotosForTier,
        includeStyleAnchor: tier.includeStyleAnchor,
        stylizedOnly: useStylizedOnly,
        textOnlyFallback: useTextOnly,
        timeoutMs: attemptTimeoutMs,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      errors.push(`${tier.model}: ${errMsg}`);
      lastError = err;

      if (isSafetyOrNoImageError(err)) {
        sawSafetyOrNoImage = true;
      }

      if (isFatalBillingOrAuthError(err)) {
        console.error(
          `[BookMagic Keepsake] Fatal billing/auth error on ${tier.model}: ${errMsg}`
        );
        throw err;
      }

      // Inline Tier 1b: if Tier 1 NB3 failed with safety/no-image while photos were attached,
      // immediately try NB3 stylizedOnly with styleAnchor preserved before downgrading model.
      const postSafetyRemainingMs =
        totalBudgetMs - (performance.now() - startedAt);
      if (
        !params.recoveryPass &&
        i === 0 &&
        !useStylizedOnly &&
        !useTextOnly &&
        hasInputPhotos &&
        isSafetyOrNoImageError(err) &&
        postSafetyRemainingMs >= 10_000
      ) {
        const tier1bTimeoutMs = Math.min(
          Math.max(10_000, Math.round(36_000 * timeoutScale)),
          Math.max(8_000, Math.floor(postSafetyRemainingMs - 1_500))
        );
        console.warn(
          `[BookMagic Keepsake] NB3 photo-grounded failed (${errMsg}), trying inline NB3 stylizedOnly pass...`
        );
        try {
          return await runAttempt({
            model: IMAGE_MODELS[0],
            maxPhotos: 0,
            includeStyleAnchor: true,
            stylizedOnly: true,
            textOnlyFallback: false,
            timeoutMs: tier1bTimeoutMs,
          });
        } catch (stylizedErr) {
          const stMsg =
            stylizedErr instanceof Error
              ? stylizedErr.message
              : String(stylizedErr);
          errors.push(`${IMAGE_MODELS[0]}-stylized: ${stMsg}`);
          lastError = stylizedErr;
          if (isFatalBillingOrAuthError(stylizedErr)) {
            throw stylizedErr;
          }
        }
      }

      // If final tier tried with a photo and failed with safety/no-image and budget remains, retry cleanly text-only
      const postRemainingMs = totalBudgetMs - (performance.now() - startedAt);
      if (
        i === tiers.length - 1 &&
        !useTextOnly &&
        isSafetyOrNoImageError(err) &&
        postRemainingMs >= 10_000
      ) {
        try {
          return await runAttempt({
            model: tier.model,
            maxPhotos: 0,
            includeStyleAnchor: false,
            stylizedOnly: false,
            textOnlyFallback: true,
            timeoutMs: Math.max(8_000, Math.floor(postRemainingMs - 1_500)),
          });
        } catch (fallbackErr) {
          const fbMsg =
            fallbackErr instanceof Error
              ? fallbackErr.message
              : String(fallbackErr);
          errors.push(`${tier.model}-textonly: ${fbMsg}`);
          lastError = fallbackErr;
        }
      }

      if (!shouldTryNextModel(err)) {
        console.warn(
          `[BookMagic Keepsake] Non-retriable error on ${tier.model}: ${errMsg}`
        );
        throw err;
      }
      console.warn(
        `[BookMagic Keepsake] Tier ${tier.model} failed (${errMsg}), advancing fail-safe ladder...`
      );
    }
  }

  const finalMessage = formatServerImageErrors(errors);
  const errToThrow = new Error(finalMessage);
  (errToThrow as Error & { errors?: string[]; cause?: unknown }).errors = errors;
  (errToThrow as Error & { cause?: unknown }).cause = lastError;
  throw errToThrow;
}
