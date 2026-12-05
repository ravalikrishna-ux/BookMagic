import { NextResponse } from "next/server";
import {
  IMAGE_MODELS,
  PRIMARY_IMAGE_MODEL,
  PRIMARY_STORY_MODEL,
  STORY_MODELS,
} from "@/lib/models";

export async function GET() {
  const hasServerKey = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim()
  );

  return NextResponse.json({
    status: "ok",
    hasServerKey,
    models: {
      story: PRIMARY_STORY_MODEL,
      image: PRIMARY_IMAGE_MODEL,
      storyFallbacks: STORY_MODELS.slice(1),
      imageFallbacks: IMAGE_MODELS.slice(1),
    },
  });
}
