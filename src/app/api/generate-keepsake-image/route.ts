import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import {
  formatServerImageErrors,
  generateKeepsakeSlotImage,
  isFatalBillingOrAuthError,
  isRateLimitError,
  isTimeoutErrorList,
} from "@/lib/serverImageGenerator";
import {
  IllustrationThemeId,
  KeepsakeThemeId,
  getIllustrationTheme,
} from "@/lib/keepsakeTypes";
import { IMAGE_MODELS } from "@/lib/models";

export const maxDuration = 120;

interface InspirationPhoto {
  base64: string;
  mimeType: string;
}

interface KeepsakeImageRequest {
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
  inspirationPhotos?: InspirationPhoto[];
  styleAnchor?: InspirationPhoto | null;
  visualDirectives?: string[];
  editInstruction?: string;
  baseImage?: InspirationPhoto | null;
  recoveryPass?: boolean;
  apiKey?: string;
}

function resolveApiKey(req: NextRequest, bodyKey?: string): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return bodyKey?.trim() || headerKey || envKey || null;
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  let requestedMode: "cover" | "page" = "page";
  let requestedTheme = "pixar_realistic";
  let isEdit = "false";

  try {
    const body = (await req.json()) as KeepsakeImageRequest;
    const apiKey = resolveApiKey(req, body.apiKey);
    isEdit = body.editInstruction?.trim() ? "true" : "false";

    if (!apiKey) {
      metric("keepsake.image", 1, { outcome: "no_key", edit: isEdit });
      return NextResponse.json(
        {
          error:
            "Live studio features need an API key. Open Settings to add one.",
          code: "MISSING_API_KEY",
        },
        { status: 401 }
      );
    }

    requestedMode = body.mode || "page";
    const artTheme = getIllustrationTheme(body.illustrationThemeId);
    requestedTheme = artTheme.id;

    const result = await generateKeepsakeSlotImage({
      apiKey,
      scenePrompt: body.scenePrompt,
      illustrationThemeId: artTheme.id,
      paletteThemeId: body.paletteThemeId,
      mode: requestedMode,
      slotKey: body.slotKey,
      slotRole: body.slotRole,
      actNumber: body.actNumber,
      avoidRepeatingScenes: body.avoidRepeatingScenes,
      chapterTitle: body.chapterTitle,
      locationContext: body.locationContext,
      timeOfDay: body.timeOfDay,
      cast: body.cast,
      inspirationPhotos: body.inspirationPhotos,
      styleAnchor: body.styleAnchor,
      visualDirectives: body.visualDirectives,
      editInstruction: body.editInstruction,
      baseImage: body.baseImage,
      recoveryPass: body.recoveryPass,
      totalBudgetMs: 52_000,
    });

    metric("keepsake.image", 1, {
      outcome: "success",
      mode: requestedMode,
      theme: requestedTheme,
      model: result.model,
      edit: isEdit,
    });
    metric("keepsake.image_ms", performance.now() - startedAt, {
      outcome: "success",
      mode: requestedMode,
      theme: requestedTheme,
      model: result.model,
      edit: isEdit,
    });

    return NextResponse.json({
      imageUrl: result.imageUrl,
      model: result.model,
      illustrationThemeId: artTheme.id,
      usedSafeFallback: result.usedSafeFallback,
    });
  } catch (error) {
    metric("keepsake.image", 1, {
      outcome: "error",
      mode: requestedMode,
      theme: requestedTheme,
      model: IMAGE_MODELS[0],
      edit: isEdit,
    });
    const attached = (error as Error & { errors?: string[] })?.errors;
    const raw =
      error instanceof Error ? error.message : "Failed to generate illustration.";
    const errors = attached && attached.length > 0 ? attached : [raw];
    console.error("[BookMagic Keepsake] /api/generate-keepsake-image error:", error);

    const status = isFatalBillingOrAuthError(error)
      ? 401
      : isTimeoutErrorList(errors)
        ? 504
        : isRateLimitError(error)
          ? 429
          : 500;
    return NextResponse.json(
      { error: formatServerImageErrors(errors) },
      { status }
    );
  }
}
