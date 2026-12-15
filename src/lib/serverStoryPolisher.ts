import { GoogleGenAI } from "@google/genai";
import { STORY_MODELS } from "@/lib/models";
import {
  CastMetadata,
  OccasionId,
  getIllustrationTheme,
  getOccasionSpec,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";
import { PolishedStoryResult } from "@/lib/jobTypes";

export interface PolishPhotoSignalSummary {
  capturedAt?: string | null;
  timeOfDay?: string;
  locationName?: string | null;
  gps?: { lat: number; lng: number } | null;
  caption?: string;
}

export interface PolishActInputPayload {
  actNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  seedText: string;
  selectedChips: string[];
  locationSummary?: string;
  dateSummary?: string;
  photoSignals?: PolishPhotoSignalSummary[];
  samplePhoto?: { base64: string; mimeType: string } | null;
}

export interface PolishStoryParams {
  apiKey: string;
  occasion: OccasionId;
  cast: CastMetadata;
  acts: PolishActInputPayload[];
  tripStops?: string[];
  tripDateRange?: string;
  totalBudgetMs?: number;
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
        "A vivid, 100% unique 1-2 sentence visual scene description for the front cover illustration featuring the family together (distinct setting, camera framing, and poses not repeated on any interior page; do not mention an art style, trademarked studio names, or any text/words).",
    },
    closingScenePrompt: {
      type: "string",
      description:
        "A tender, 100% unique 1-2 sentence visual scene description for the closing family portrait illustration with a fresh composition, backdrop, and pose distinct from the cover and chapters (do not mention an art style, trademarked studio names, or any text/words).",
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
              "A vivid, concrete, unique 1-2 sentence visual scene description for this act's main illustration based on polishedBeat1 and the detected location/photos (specify a distinct micro-location, camera distance, poses, lighting, and props not repeated in any other act or slot; never mention art style, trademarked studio names, or text).",
          },
          companionScenePrompt: {
            type: "string",
            description:
              "A complementary, visually distinct 1-2 sentence scene description for this act's second illustration based on polishedBeat2 (must differ clearly from heroScenePrompt and all other pages in camera angle, pose, activity, lighting, and background; never mention art style, trademarked studio names, or text).",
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

export function isPolishTimeoutError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("abort") ||
    msg.includes("deadline_exceeded") ||
    msg.includes("504")
  );
}

export async function polishStoryWithGemini(
  params: PolishStoryParams
): Promise<PolishedStoryResult> {
  const startedAt = performance.now();
  const totalBudgetMs = params.totalBudgetMs ?? 65_000;
  const spec = getOccasionSpec(params.occasion);
  const isVacation = isVacationOccasion(params.occasion);
  const artTheme = getIllustrationTheme(params.cast.illustrationThemeId);

  const voiceGuide = isVacation
    ? params.cast.voiceStyle === "gentle_rhyme"
      ? "Write in effortless, joyful, bedtime-ready rhyming couplets addressed directly to the child ('you') — memorable enough to be read aloud 100 times."
      : params.cast.voiceStyle === "conversational"
        ? "Write in a warm, playful, loving parent storytelling voice addressed directly to the child ('you'), celebrating the funny little detours as much as the big sights."
        : "Write in warm, luminous heirloom picture-book prose addressed directly to the child ('you') — vivid sensory details so this trip stays alive long after childhood amnesia."
    : params.cast.voiceStyle === "gentle_rhyme"
      ? "Write in effortless, tender, literary rhyming couplets with natural meter (never childish)."
      : params.cast.voiceStyle === "conversational"
        ? "Write in warm, honest, down-to-earth everyday prose — like a thoughtful parent speaking from the heart."
        : "Write in understated, literary, heirloom picture-book prose — warm, specific, and timeless, never greeting-card clichés.";

  const actsSummary = params.acts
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
    params.tripStops && params.tripStops.length > 0
      ? `\n- Detected Chronological Route: ${params.tripStops.join(" → ")}`
      : "";
  const tripDatesLine =
    params.tripDateRange || params.cast.tripDates
      ? ` (${params.tripDateRange || params.cast.tripDates})`
      : "";

  const visualDirectives = (params.cast.visualDirectives || [])
    .map((d) => d.trim())
    .filter(Boolean);
  const visualDirectiveBlock =
    visualDirectives.length > 0
      ? `\n- Mandatory Visual / Appearance Rules (WEAVE INTO ALL SCENE PROMPTS): ${visualDirectives.join("; ")}`
      : "";

  const confirmedRecipient = params.cast.recipientName?.trim() || "";
  const confirmedCreator = params.cast.creatorName?.trim() || "";
  const confirmedChild = params.cast.childName?.trim() || "";

  const castBlock = isVacation
    ? `CAST & TRIP (ONLY INCLUDE CONFIRMED PEOPLE — DO NOT ASSUME OR INVENT UNLISTED FAMILY MEMBERS):
- Child (Book Hero & Recipient): ${confirmedChild || confirmedRecipient || "Not specified — address warmly as \"you\" unless a child is confirmed in notes"}${params.cast.childAgeOnTrip ? ` (${params.cast.childAgeOnTrip} on this trip)` : ""}
- Destination: ${params.cast.tripDestination || (params.tripStops?.[0] ?? "shared family trip")}${tripDatesLine}${tripRouteLine}
- Author / Travel Companion(s): ${confirmedCreator || "Not specified — do NOT invent Mom, Dad, or a partner unless confirmed"}${params.cast.travelBuddy ? ` + ${params.cast.travelBuddy}` : ""}
- Book Title: ${params.cast.bookTitle}
- Book Visual Direction: ${artTheme.promptLabel}${visualDirectiveBlock}`
    : `CAST (ONLY INCLUDE CONFIRMED PEOPLE — DO NOT ASSUME OR INVENT UNLISTED FAMILY MEMBERS):
- Recipient: ${confirmedRecipient || "Not specified — do NOT invent a name"}
- Author/Creator: ${confirmedCreator || "Not specified — do NOT invent Mom, Dad, or a name"}
- Child: ${confirmedChild || "Not specified — do NOT invent or include a child unless confirmed in captions/notes"}${params.cast.childBirthdate ? ` (born ${params.cast.childBirthdate})` : ""}
- Book Title: ${params.cast.bookTitle}
- Book Visual Direction: ${artTheme.promptLabel}${visualDirectiveBlock}`;

  const vacationGuidance = isVacation
    ? `\nVACATION TIME-CAPSULE & TIMELINE GOAL:
- This book turns a real trip into a beloved keepsake storybook.
- Use the chronological timeline, GPS-detected places, time-of-day light, and visual details from the attached reference photos to weave a cohesive beginning-to-end travel narrative across all 5 chapters.
- Give each act a memorable, location-aware chapterTitle (e.g. "First Morning in Shibuya" or "Golden Hour at Waikiki") when real places are detected.
- Address the recipient warmly in second person ("you").
- Make the dedication note explain why you made this book without inventing names or roles not provided above.
- Ground every heroScenePrompt and companionScenePrompt in the real detected location, scenery, time-of-day lighting, and what you observe in the photos — describe custom illustrated storybook scenes, never raw photo snapshots.`
    : "";

  const prompt = `
Polish these 5 personal memory acts into a cohesive 28-page illustrated hardcover keepsake book for ${spec.badge}.

${castBlock}

VOICE & STYLE:
${voiceGuide}${vacationGuidance}

STRICT RULES:
1. Ground the story in the real detected GPS locations, timestamps, attached photos, and captions — NEVER invent fake cities or events that contradict the signals.
2. NEVER invent names or assume unconfirmed people (do not add Mom, Dad, spouse, children, siblings, or pets unless confirmed in CAST or captions/notes).
3. Preserve all exact names, funny quotes, and sentimental phrases from the notes.
4. Keep polishedBeat1 between 35 and 60 words, and polishedBeat2 between 35 and 60 words, so they fit cleanly inside an 8.5" x 8.5" print safe zone.
5. Keep pullQuote under 16 words.
6. For coverScenePrompt, closingScenePrompt, and each act's heroScenePrompt & companionScenePrompt, describe ONLY the confirmed people, write vivid wholesome storybook scenes grounded in the real memories and attached photos (honor all Mandatory Visual / Appearance Rules explicitly; no text/words in scenes; do not name an art medium or trademarked studio — the image generator applies "${artTheme.promptLabel}").
7. UNIQUE VISUAL SCENES RULE (ALL 12 ILLUSTRATIONS MUST BE DISTINCT): Ensure every one of the 12 scene prompts (coverScenePrompt, closingScenePrompt, and all 5 acts' heroScenePrompt + companionScenePrompt) depicts a completely unique, non-repeating moment with distinct micro-locations, camera framings (wide scenic, medium action, close-up detail, three-quarter angle, low-angle wonder), character poses, lighting, and props. Within each act, heroScenePrompt and companionScenePrompt MUST show clearly different moments and compositions.
8. Return strictly valid JSON matching the schema for all 5 acts (actNumber 1..5).

RAW MEMORIES & PHOTO SIGNALS:
${actsSummary}
`;

  const inputBlocks: InputBlock[] = [];
  for (const act of params.acts) {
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

  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  let lastErr: unknown = null;

  for (const model of STORY_MODELS) {
    const remainingMs = totalBudgetMs - (performance.now() - startedAt);
    if (remainingMs < 8_000) {
      lastErr = new Error("Story polish timed out within time budget.");
      break;
    }
    const maxPerModelMs = model === STORY_MODELS[0] ? 45_000 : 28_000;
    const attemptTimeoutMs = Math.min(
      maxPerModelMs,
      Math.max(8_000, Math.floor(remainingMs - 1_500))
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
            thinking_level: isGemini4 ? "medium" : "minimal",
          },
        },
        { timeout: attemptTimeoutMs, maxRetries: 0 }
      );

      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error("Empty response from Gemini.");
      const parsed = JSON.parse(raw) as PolishedStoryResult;
      if (!Array.isArray(parsed?.acts) || parsed.acts.length !== 5) {
        throw new Error("Invalid story polish structure returned from Gemini.");
      }

      console.log(
        `[BookMagic StoryPolisher] Polished 5 acts model=${model} durationMs=${Math.round(
          performance.now() - startedAt
        )}`
      );

      return { ...parsed, model };
    } catch (err) {
      lastErr = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[BookMagic StoryPolisher] Model ${model} failed (${errMsg}), ${
          shouldTryNextModel(err) ? "trying next fallback..." : "stopping."
        }`
      );
      if (!shouldTryNextModel(err)) break;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("AI story polish failed.");
}
