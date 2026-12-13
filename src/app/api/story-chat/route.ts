import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { CHAT_MODELS } from "@/lib/models";
import { InterviewExtractedProfile } from "@/lib/keepsakeTypes";
import {
  BookEditorContext,
  ChatInlineImage,
  ChatTurnHistoryItem,
  runBookEditorChatTurn,
  runInterviewChatTurn,
} from "@/lib/serverStoryChat";

export const maxDuration = 60;

interface StoryChatRequestBody {
  mode?: "interview" | "book_editor";
  userMessage: string;
  history?: ChatTurnHistoryItem[];
  currentProfile?: InterviewExtractedProfile;
  uploadedPhotoCount?: number;
  attachedImages?: ChatInlineImage[];
  previousInteractionId?: string | null;
  currentStep?: number;
  currentStepLabel?: string;
  bookContext?: BookEditorContext;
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
  let mode: "interview" | "book_editor" = "interview";
  let usedModel: string = CHAT_MODELS[0];

  try {
    const body = (await req.json()) as StoryChatRequestBody;
    mode = body.mode === "book_editor" ? "book_editor" : "interview";
    const apiKey = resolveApiKey(req, body.apiKey);

    if (!apiKey) {
      metric("story_chat.turn", 1, {
        mode,
        outcome: "no_key",
        model: usedModel,
      });
      return NextResponse.json(
        {
          error:
            "Live studio features need an API key. Open Settings to add one.",
          code: "MISSING_API_KEY",
        },
        { status: 401 }
      );
    }

    const userMessage = (body.userMessage || "").trim();
    if (!userMessage) {
      return NextResponse.json(
        { error: "Please enter a message for Maren." },
        { status: 400 }
      );
    }

    if (mode === "book_editor") {
      if (!body.bookContext) {
        return NextResponse.json(
          { error: "Book preview context is required for editor chat." },
          { status: 400 }
        );
      }

      const result = await runBookEditorChatTurn({
        apiKey,
        userMessage,
        history: Array.isArray(body.history) ? body.history : [],
        bookContext: body.bookContext,
        previousInteractionId: body.previousInteractionId,
        totalBudgetMs: 45_000,
      });
      usedModel = result.model;

      metric("story_chat.turn", 1, {
        mode,
        outcome: "success",
        model: usedModel,
      });
      metric("story_chat.duration_ms", performance.now() - startedAt, {
        mode,
        outcome: "success",
        model: usedModel,
      });

      return NextResponse.json(result);
    }

    const result = await runInterviewChatTurn({
      apiKey,
      userMessage,
      history: Array.isArray(body.history) ? body.history : [],
      currentProfile: body.currentProfile || {},
      uploadedPhotoCount:
        typeof body.uploadedPhotoCount === "number"
          ? body.uploadedPhotoCount
          : 0,
      attachedImages: Array.isArray(body.attachedImages)
        ? body.attachedImages
        : [],
      previousInteractionId: body.previousInteractionId,
      currentStep:
        typeof body.currentStep === "number" ? body.currentStep : undefined,
      currentStepLabel:
        typeof body.currentStepLabel === "string"
          ? body.currentStepLabel
          : undefined,
      totalBudgetMs: 50_000,
    });
    usedModel = result.model;

    metric("story_chat.turn", 1, {
      mode,
      outcome: "success",
      model: usedModel,
    });
    metric("story_chat.duration_ms", performance.now() - startedAt, {
      mode,
      outcome: "success",
      model: usedModel,
    });

    return NextResponse.json(result);
  } catch (err) {
    metric("story_chat.turn", 1, {
      mode,
      outcome: "error",
      model: usedModel,
    });
    metric("story_chat.duration_ms", performance.now() - startedAt, {
      mode,
      outcome: "error",
      model: usedModel,
    });

    console.error("[BookMagic] /api/story-chat error:", err);
    const message =
      err instanceof Error ? err.message : "Maren couldn't reply right now.";
    return NextResponse.json(
      { error: message },
      { status: isTimeoutError(err) ? 504 : 500 }
    );
  }
}
