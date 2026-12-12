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

export const maxDuration = 120;
const TOTAL_BUDGET_MS = 105_000;

interface PhotoSignalSummary {
  capturedAt?: string | null;
  timeOfDay?: string;
  locationName?: string | null;
  gps?: { lat: number; lng: number } | null;
  caption?: string;
}

interface PolishActPayload {
  actNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  seedText: string;
  selectedChips: string[];
  locationSummary?: string;
  dateSummary?: string;
  photoSignals?: PhotoSignalSummary[];
  samplePhoto?: { base64: string; mimeType: string } | null;
}

interface PolishRequestBody {
  occasion: OccasionId;
  cast: CastMetadata;
  acts: PolishActPayload[];
  tripStops?: string[];
  tripDateRange?: string;
  apiKey?: string;
}

type InputBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      data: string;
      mime_type: "image/png" | "image/jpeg" | "image/webp" | (string & {});
    };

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
              "A vivid, concrete 1-2 sentence visual scene description for this act's main illustration based on polishedBeat1 and the detected location/photos (describe setting, lighting, poses, and mood; never mention art style or text).",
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
    msg.includes("not_found") ||
    msg.includes("unsupported") ||
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("unavailable") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("abort") ||
    msg.includes("etimedout") ||
    msg.includes("deadline_exceeded")
  );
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
      .map((a) => {
        const photoLines = (a.photoSignals || [])
          .slice(0, 6)
          .map((ps, pIdx) => {
            const bits = [
              ps.capturedAt ? `time=${ps.capturedAt}` : null,
              ps.timeOfDay ? `light=${ps.timeOfDay}` : null,
              ps.locationName
                ? `place=${ps.locationName}`
                : ps.gps
                  ? `gps=${ps.gps.lat.toFixed(4)},${ps.gps.lng.toFixed(4)}`
                  : null,
              ps.caption ? `caption="${ps.caption}"` : null,
            ].filter(Boolean);
            return `  • Photo ${pIdx + 1}: ${bits.join(" | ") || "family photo"}`;
          })
          .join("\n");

        return `Act ${a.actNumber} (${a.title}):
- Detected location(s): ${a.locationSummary || "not specified"}
- Detected date/timeline: ${a.dateSummary || "not specified"}
- Parent's notes/captions: ${a.seedText || "none"}
- Quick chips: ${a.selectedChips.join(", ") || "none"}${
          photoLines ? `\n- Photo timeline & GPS signals:\n${photoLines}` : ""
        }`;
      })
      .join("\n\n");

    const tripRouteLine =
      body.tripStops && body.tripStops.length > 0
        ? `\n- Detected Chronological Route: ${body.tripStops.join(" → ")}`
        : "";
    const tripDatesLine =
      body.tripDateRange || body.cast.tripDates
        ? ` (${body.tripDateRange || body.cast.tripDates})`
        : "";

    const castBlock = isVacation
      ? `CAST & TRIP:
- Child (Book Hero & Recipient): ${body.cast.childName || body.cast.recipientName || "our little explorer"}${body.cast.childAgeOnTrip ? ` (${body.cast.childAgeOnTrip} on this trip)` : ""}
- Destination: ${body.cast.tripDestination || (body.tripStops?.[0] ?? "our family vacation")}${tripDatesLine}${tripRouteLine}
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
      ? `\nVACATION TIME-CAPSULE & TIMELINE GOAL:
- This book turns a real family trip into a beloved bedtime storybook so a young child never forgets where they went.
- Use the chronological timeline, GPS-detected places, time-of-day light, and visual details from the attached reference photos to weave a cohesive beginning-to-end travel narrative across all 5 chapters.
- Give each act a memorable, location-aware chapterTitle (e.g. "First Morning in Shibuya" or "Golden Hour at Waikiki") when real places are detected.
- Address the child warmly in second person ("you").
- Make the dedication note explain why we made this book ("You were too little to keep this trip in your head, so we kept it in these pages until you go back someday").
- Ground every heroScenePrompt and companionScenePrompt in the real detected location, scenery, time-of-day lighting, and what you observe in the photos — describe custom illustrated storybook scenes, never raw photo snapshots.`
      : "";

    const prompt = `
Polish these 5 personal family memory acts into a cohesive 28-page illustrated hardcover keepsake book for ${spec.badge}.

${castBlock}

VOICE & STYLE:
${voiceGuide}${vacationGuidance}

STRICT RULES:
1. Ground the story in the real detected GPS locations, timestamps, attached photos, and parent captions — NEVER invent fake cities or events that contradict the signals.
2. Preserve all exact names, funny quotes, and sentimental phrases from the notes.
3. Keep polishedBeat1 between 35 and 60 words, and polishedBeat2 between 35 and 60 words, so they fit cleanly inside an 8.5" x 8.5" print safe zone.
4. Keep pullQuote under 16 words.
5. For coverScenePrompt, closingScenePrompt, and each act's heroScenePrompt & companionScenePrompt, write vivid, visual, storybook scene descriptions grounded in the family's real memories, detected locations, and attached reference photos (no text/words in scenes; do not name an art medium — the image generator applies "${artTheme.name}").
6. Return strictly valid JSON matching the schema for all 5 acts (actNumber 1..5).

RAW MEMORIES & PHOTO SIGNALS:
${actsSummary}
`;

    // Build multimodal input when representative act thumbnails are provided
    const inputBlocks: InputBlock[] = [];
    for (const act of body.acts) {
      if (act.samplePhoto?.base64 && act.samplePhoto?.mimeType) {
        inputBlocks.push({
          type: "text",
          text: `Reference photo for Act ${act.actNumber}${
            act.locationSummary ? ` (${act.locationSummary})` : ""
          }${act.dateSummary ? ` [${act.dateSummary}]` : ""}:`,
        });
        inputBlocks.push({
          type: "image",
          data: act.samplePhoto.base64,
          mime_type: act.samplePhoto.mimeType,
        });
      }
    }
    inputBlocks.push({ type: "text", text: prompt });

    const ai = new GoogleGenAI({ apiKey });
    let lastErr: unknown = null;

    for (const model of STORY_MODELS) {
      const remainingMs = TOTAL_BUDGET_MS - (performance.now() - startedAt);
      if (remainingMs < 8_000) {
        lastErr = new Error("Story polish timed out within time budget.");
        break;
      }
      const attemptTimeoutMs = Math.min(
        35_000,
        Math.max(10_000, Math.floor(remainingMs - 2_000))
      );

      try {
        const isGemini4 = model.startsWith("gemini-4");
        const interaction = await ai.interactions.create(
          {
            model,
            input: inputBlocks.length > 1 ? inputBlocks : prompt,
            system_instruction: isVacation
              ? "You are an heirloom children's travel-book author turning a family's real trip photos, GPS locations, timeline, and captions into a cohesive bedtime storybook. Use the visual details and real places faithfully. Output strictly valid JSON."
              : "You are an heirloom family-book editor polishing a parent's real memories and photos into print-ready keepsake spreads. Never fabricate facts. Output strictly valid JSON.",
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: POLISH_SCHEMA,
            },
            generation_config: {
              thinking_level: isGemini4 ? "low" : "minimal",
            },
          },
          { timeout: attemptTimeoutMs, maxRetries: 0 }
        );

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
      { status: isTimeoutError(lastErr) ? 504 : 502 }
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
