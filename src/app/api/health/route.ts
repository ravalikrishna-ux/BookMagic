import { NextResponse } from "next/server";

export async function GET() {
  const hasServerKey = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim()
  );

  return NextResponse.json({
    status: "ok",
    hasServerKey,
    models: {
      story: "gemini-3.5-flash-lite",
      image: "gemini-nano-banana-2.1",
    },
  });
}
