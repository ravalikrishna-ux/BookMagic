import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { STORY_MODELS } from "@/lib/models";
import {
  CastMetadata,
  GeneratedStoryArc,
  InterviewExtractedProfile,
  OccasionId,
} from "@/lib/keepsakeTypes";
import { PolishPhotoSignalSummary } from "@/lib/serverStoryPolisher";
import {
  ArcSamplePhoto,
  buildStoryArcWithGemini,
} from "@/lib/serverStoryArcBuilder";

export const maxDuration = 120;

interface BuildStoryArcRequestBody {
  occasion: OccasionId;
  cast: CastMetadata;
  interviewMessages: { role: "assistant" | "user"; content: string }[];
  extractedProfile: InterviewExtractedProfile;
  photoSignals?: PolishPhotoSignalSummary[];
  samplePhotos?: ArcSamplePhoto[];
  currentStoryArc?: GeneratedStoryArc | null;
  revisionInstruction?: string;
  apiKey?: string;
}

function resolveApiKey(req: NextRequest, bodyKey?: string): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return bodyKey?.trim() || headerKey || envKey || null;
}

function isTimeoutError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("abort") ||
    msg.includes("deadline_exceeded") ||
    msg.includes("504")
  );
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  let isRevision = "false";
  let usedModel: string = STORY_MODELS[0];

  try {
    const body = (await req.json()) as BuildStoryArcRequestBody;
    isRevision = body.revisionInstruction?.trim() ? "true" : "false";
    const apiKey = resolveApiKey(req, body.apiKey);

    if (!apiKey) {
      metric("story_arc.built", 1, {
        outcome: "no_key",
        model: usedModel,
        revision: isRevision,
      });
      return NextResponse.json(
        {
          error:
            "No Gemini API key configured. Add GEMINI_API_KEY in Vercel Environment Variables or enter a key in Settings.",
          code: "MISSING_API_KEY",
        },
        { status: 401 }
      );
    }

    const result = await buildStoryArcWithGemini({
      apiKey,
      occasion: body.occasion || "custom",
      cast: body.cast,
      interviewMessages: Array.isArray(body.interviewMessages)
        ? body.interviewMessages
        : [],
      extractedProfile: body.extractedProfile || {},
      photoSignals: body.photoSignals,
      samplePhotos: body.samplePhotos,
      currentStoryArc: body.currentStoryArc,
      revisionInstruction: body.revisionInstruction,
      totalBudgetMs: 95_000,
    });
    usedModel = result.model || STORY_MODELS[0];

    metric("story_arc.built", 1, {
      outcome: "success",
      model: usedModel,
      revision: isRevision,
    });
    metric("story_arc.duration_ms", performance.now() - startedAt, {
      outcome: "success",
      model: usedModel,
      revision: isRevision,
    });

    return NextResponse.json(result);
  } catch (err) {
    metric("story_arc.built", 1, {
      outcome: "error",
      model: usedModel,
      revision: isRevision,
    });
    metric("story_arc.duration_ms", performance.now() - startedAt, {
      outcome: "error",
      model: usedModel,
      revision: isRevision,
    });

    console.error("[BookMagic] /api/build-story-arc error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to build story arc.";
    return NextResponse.json(
      { error: message },
      { status: isTimeoutError(err) ? 504 : 500 }
    );
  }
}
