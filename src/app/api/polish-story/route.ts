import { GoogleGenAI } from "@google/genai";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { STORY_MODELS } from "@/lib/models";
import {
  CastMetadata,
  OccasionId,
  getIllustrationTheme,
  getOccasionSpec,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";

export const maxDuration = 60;

interface PolishActPayload {
  actNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  seedText: string;
  selectedChips: string[];
}

interface PolishRequestBody {
  occasion: OccasionId;
  cast: CastMetadata;
  acts: PolishActPayload[];
  apiKey?: string;
}

const POLISH_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    dedicationNote: {
      type: "string",
      description:
        "A heartfelt 25-45 word dedication note from the creator to the recipient.",
    },
    coverScenePrompt: {
      type: "string",
      description:
        "A vivid 1-2 sentence visual scene description for the front cover illustration featuring the family together (do not mention an art style or any text/words).",
    },
    closingScenePrompt: {
      type: "string",
      description:
        "A tender 1-2 sentence visual scene description for the closing family portrait illustration (do not mention an art style or any text/words).",
    },
    acts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          actNumber: { type: "integer" },
          chapterTitle: { type: "string" },
          polishedBeat1: {
            type: "string",
            description:
              "35-60 words of warm, print-ready prose for the left-hand chapter opener page.",
          },
          polishedBeat2: {
            type: "string",
            description:
              "35-60 words of resonant continuation prose for the act's closing text page.",
          },
          pullQuote: {
            type: "string",
            description:
              "A single memorable line (<= 16 words) wrapped in quotation marks.",
          },
          heroScenePrompt: {
            type: "string",
            description:
              "A vivid, concrete 1-2 sentence visual scene description for this act's main illustration based on polishedBeat1 (describe setting, lighting, poses, and mood; never mention art style or text).",
          },
          companionScenePrompt: {
            type: "string",
            description:
              "A complementary 1-2 sentence visual scene description for this act's second illustration based on polishedBeat2 (a distinct angle or tender moment; never mention art style or text).",
          },
        },
        required: [
          "actNumber",
          "chapterTitle",
          "polishedBeat1",
          "polishedBeat2",
          "pullQuote",
          "heroScenePrompt",
          "companionScenePrompt",
        ],
      },
    },
  },
  required: ["dedicationNote", "coverScenePrompt", "closingScenePrompt", "acts"],
};

function shouldTryNextModel(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("404") ||
    msg.includes("not found") ||
    msg.includes("unsupported") ||
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("unavailable") ||
    msg.includes("503")
  );
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = (await req.json()) as PolishRequestBody;
    const apiKey = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      metric("keepsake.polish", 1, { outcome: "no_key" });
      return NextResponse.json(
        { error: "No Gemini API key configured. Using local polish." },
        { status: 400 }
      );
    }

    const spec = getOccasionSpec(body.occasion);
    const isVacation = isVacationOccasion(body.occasion);
    const artTheme = getIllustrationTheme(body.cast.illustrationThemeId);
    const voiceGuide = isVacation
      ? body.cast.voiceStyle === "gentle_rhyme"
        ? "Write in effortless, joyful, bedtime-ready rhyming couplets addressed directly to the child ('you') — memorable enough to be read aloud 100 times."
        : body.cast.voiceStyle === "conversational"
          ? "Write in a warm, playful, loving parent storytelling voice addressed directly to the child ('you'), celebrating the funny little detours as much as the big sights."
          : "Write in warm, luminous heirloom picture-book prose addressed directly to the child ('you') — vivid sensory details so this trip stays alive long after childhood amnesia."
      : body.cast.voiceStyle === "gentle_rhyme"
        ? "Write in effortless, tender, literary rhyming couplets with natural meter (never childish)."
        : body.cast.voiceStyle === "conversational"
          ? "Write in warm, honest, down-to-earth everyday prose — like a thoughtful husband speaking from the heart."
          : "Write in understated, literary, heirloom picture-book prose — warm, specific, and timeless, never greeting-card clichés.";

    const actsSummary = body.acts
      .map(
        (a) =>
          `Act ${a.actNumber} (${a.title}):\n- Parent's raw memory/notes: ${a.seedText}\n- Quick chips: ${a.selectedChips.join(", ") || "none"}`
      )
      .join("\n\n");

    const castBlock = isVacation
      ? `CAST & TRIP:
- Child (Book Hero & Recipient): ${body.cast.childName || body.cast.recipientName || "our little explorer"}${body.cast.childAgeOnTrip ? ` (${body.cast.childAgeOnTrip} on this trip)` : ""}
- Destination: ${body.cast.tripDestination || "our family vacation"}${body.cast.tripDates ? ` (${body.cast.tripDates})` : ""}
- Travel Crew / Authors: ${body.cast.creatorName || "Mom & Dad"}${body.cast.travelBuddy ? ` + ${body.cast.travelBuddy}` : ""}
- Book Title: ${body.cast.bookTitle}
- Book Illustration Theme: ${artTheme.name} (${artTheme.tagline})`
      : `CAST:
- Recipient: ${body.cast.recipientName || body.cast.recipientRole} (${body.cast.recipientRole})
- Author/Creator: ${body.cast.creatorName || "Dad"}
- Baby/Child: ${body.cast.childName || "our little one"}${body.cast.childBirthdate ? ` (born ${body.cast.childBirthdate})` : ""}
- Book Title: ${body.cast.bookTitle}
- Book Illustration Theme: ${artTheme.name} (${artTheme.tagline})`;

    const vacationGuidance = isVacation
      ? `\nVACATION TIME-CAPSULE GOAL:
- This book exists because young kids forget early vacations unless parents turn them into a beloved bedtime storybook—and a time capsule for when the child eventually goes back there themselves someday.
- Address the child warmly in second person ("you").
- Make the dedication note explain why we made this book ("You were too little to keep this trip in your head, so we kept it in these pages until you go back someday").
- Ground every scene prompt in the real destination's scenery, light, and travel atmosphere.`
      : "";

    const prompt = `
Polish these 5 personal family memory acts into a cohesive 28-page illustrated hardcover keepsake book for ${spec.badge}.

${castBlock}

VOICE & STYLE:
${voiceGuide}${vacationGuidance}

STRICT RULES:
1. NEVER invent specific events, places, or dates that are not in the parent's raw memory/notes.
2. Preserve all exact names, funny quotes, and sentimental phrases from the notes.
3. Keep polishedBeat1 between 35 and 60 words, and polishedBeat2 between 35 and 60 words, so they fit cleanly inside an 8.5" x 8.5" print safe zone.
4. Keep pullQuote under 16 words.
5. For coverScenePrompt, closingScenePrompt, and each act's heroScenePrompt & companionScenePrompt, write vivid, visual, storybook scene descriptions grounded in the family's real memories (no text/words in scenes; do not name an art medium — the image generator applies "${artTheme.name}").
6. Return strictly valid JSON matching the schema for all 5 acts (actNumber 1..5).

RAW MEMORIES:
${actsSummary}
`;

    const ai = new GoogleGenAI({ apiKey });
    let lastErr: unknown = null;

    for (const model of STORY_MODELS) {
      try {
        const isGemini4 = model.startsWith("gemini-4");
        const interaction = await ai.interactions.create({
          model,
          input: prompt,
          system_instruction: isVacation
            ? "You are an heirloom children's travel-book editor turning a parent's real vacation voice memories into a bedtime storybook so a young child never forgets the trip. Never fabricate facts. Output strictly valid JSON."
            : "You are an heirloom family-book editor polishing a parent's real voice transcripts into print-ready keepsake spreads. Never fabricate facts. Output strictly valid JSON.",
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: POLISH_SCHEMA,
          },
          generation_config: {
            thinking_level: isGemini4 ? "low" : "minimal",
          },
        });

        const raw = interaction.output_text?.trim();
        if (!raw) throw new Error("Empty response from Gemini.");
        const parsed = JSON.parse(raw);

        metric("keepsake.polish", 1, { outcome: "success", model });
        metric("keepsake.polish_ms", performance.now() - startedAt, {
          outcome: "success",
          model,
        });

        return NextResponse.json({ ...parsed, model });
      } catch (err) {
        lastErr = err;
        if (!shouldTryNextModel(err)) break;
      }
    }

    metric("keepsake.polish", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          lastErr instanceof Error ? lastErr.message : "AI polish failed.",
      },
      { status: 502 }
    );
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
