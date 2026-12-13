import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { STORY_MODELS } from "@/lib/models";
import { CastMetadata } from "@/lib/keepsakeTypes";
import { editStoryWithGemini } from "@/lib/serverStoryArcBuilder";

export const maxDuration = 90;

interface EditStoryRequestBody {
  scope: "page" | "act";
  instruction: string;
  cast: CastMetadata;
  page?: {
    pageNumber: number;
    kicker?: string;
    headline?: string;
    bodyText?: string;
    pullQuote?: string;
  };
  act?: {
    actNumber: 1 | 2 | 3 | 4 | 5;
    chapterTitle: string;
    polishedBeat1: string;
    polishedBeat2: string;
    pullQuote: string;
    heroScenePrompt?: string;
    companionScenePrompt?: string;
  };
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
  let scope: "page" | "act" = "page";
  let usedModel: string = STORY_MODELS[0];

  try {
    const body = (await req.json()) as EditStoryRequestBody;
    scope = body.scope === "act" ? "act" : "page";
    const apiKey = resolveApiKey(req, body.apiKey);

    if (!apiKey) {
      metric("story_edit.applied", 1, {
        scope,
        outcome: "no_key",
        model: usedModel,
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

    if (!body.instruction?.trim()) {
      return NextResponse.json(
        { error: "Please enter an edit instruction." },
        { status: 400 }
      );
    }

    const result = await editStoryWithGemini({
      apiKey,
      scope,
      instruction: body.instruction.trim(),
      cast: body.cast,
      page: body.page,
      act: body.act,
      totalBudgetMs: 55_000,
    });
    usedModel = result.model;

    metric("story_edit.applied", 1, {
      scope,
      outcome: "success",
      model: usedModel,
    });
    metric("story_edit.duration_ms", performance.now() - startedAt, {
      scope,
      outcome: "success",
      model: usedModel,
    });

    return NextResponse.json(result);
  } catch (err) {
    metric("story_edit.applied", 1, {
      scope,
      outcome: "error",
      model: usedModel,
    });
    metric("story_edit.duration_ms", performance.now() - startedAt, {
      scope,
      outcome: "error",
      model: usedModel,
    });

    console.error("[BookMagic] /api/edit-story error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to apply story edit.";
    return NextResponse.json(
      { error: message },
      { status: isTimeoutError(err) ? 504 : 500 }
    );
  }
}
