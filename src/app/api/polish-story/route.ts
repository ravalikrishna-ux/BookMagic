import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import {
  CastMetadata,
  OccasionId,
} from "@/lib/keepsakeTypes";
import {
  PolishActInputPayload,
  isPolishTimeoutError,
  polishStoryWithGemini,
} from "@/lib/serverStoryPolisher";

export const maxDuration = 120;

interface PolishRequestBody {
  occasion: OccasionId;
  cast: CastMetadata;
  acts: PolishActInputPayload[];
  tripStops?: string[];
  tripDateRange?: string;
  apiKey?: string;
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = (await req.json()) as PolishRequestBody;
    const apiKey =
      body.apiKey?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.API_KEY?.trim();

    if (!apiKey) {
      metric("keepsake.polish", 1, { outcome: "no_key" });
      return NextResponse.json(
        { error: "Live studio features are not configured. Using local polish." },
        { status: 400 }
      );
    }

    try {
      const parsed = await polishStoryWithGemini({
        apiKey,
        occasion: body.occasion,
        cast: body.cast,
        acts: body.acts,
        tripStops: body.tripStops,
        tripDateRange: body.tripDateRange,
        totalBudgetMs: 95_000,
      });

      metric("keepsake.polish", 1, {
        outcome: "success",
        model: parsed.model || "unknown",
      });
      metric("keepsake.polish_ms", performance.now() - startedAt, {
        outcome: "success",
        model: parsed.model || "unknown",
      });

      return NextResponse.json(parsed);
    } catch (err) {
      metric("keepsake.polish", 1, { outcome: "error" });
      return NextResponse.json(
        {
          error: err instanceof Error ? err.message : "AI polish failed.",
        },
        { status: isPolishTimeoutError(err) ? 504 : 502 }
      );
    }
  } catch (err) {
    metric("keepsake.polish", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Invalid polish request.",
      },
      { status: 400 }
    );
  }
}
