import { NextResponse } from "next/server";
import {
  CHAT_MODELS,
  IMAGE_MODELS,
  PRIMARY_CHAT_MODEL,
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
      chat: PRIMARY_CHAT_MODEL,
      story: PRIMARY_STORY_MODEL,
      image: PRIMARY_IMAGE_MODEL,
      chatFallbacks: CHAT_MODELS.slice(1),
      storyFallbacks: STORY_MODELS.slice(1),
      imageFallbacks: IMAGE_MODELS.slice(1),
    },
  });
}
