import { GoogleGenAI, Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { ART_STYLES } from "@/lib/constants";
import { AdventureFormData, FamilyFormData } from "@/lib/types";

export const maxDuration = 60;

const STORY_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
];

const STORY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "A charming, memorable children's book title.",
    },
    subtitle: {
      type: Type.STRING,
      description: "A warm one-line subtitle for the cover.",
    },
    coverPrompt: {
      type: Type.STRING,
      description:
        "A rich, text-free front-facing illustration scene prompt for the front cover where the main character's face is clearly and prominently visible.",
    },
    pages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          pageNumber: { type: Type.INTEGER },
          text: {
            type: Type.STRING,
            description: "The story text for this page.",
          },
          imagePrompt: {
            type: Type.STRING,
            description:
              "A vivid, text-free scene prompt for an AI illustrator matching this exact page, framed so the child's face is clearly visible (front or three-quarter view, never facing away).",
          },
        },
        required: ["pageNumber", "text", "imagePrompt"],
      },
    },
  },
  required: ["title", "subtitle", "coverPrompt", "pages"],
};

function resolveApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return headerKey || envKey || null;
}

function isModelNotFoundError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("no longer available") ||
    msg.includes("not found")
  );
}

export async function POST(req: NextRequest) {
  const apiKey = resolveApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key configured. Add GEMINI_API_KEY in Vercel Environment Variables or enter a key in Settings.",
        code: "MISSING_API_KEY",
      },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as
      | { kind: "adventure"; data: AdventureFormData }
      | { kind: "family"; data: FamilyFormData };

    const ai = new GoogleGenAI({ apiKey });

    let prompt = "";
    let systemInstruction =
      "You are an award-winning children's picture book author known for warmth, vivid sensory imagery, gentle rhythm, and emotional resonance. Never include markdown or extra commentary outside JSON.";

    if (body.kind === "adventure") {
      const d = body.data;
      const styleInfo =
        ART_STYLES.find((s) => s.id === d.artStyle)?.promptStyle ||
        ART_STYLES[0].promptStyle;
      const sentenceGuide =
        d.childAge <= 2
          ? "1 short, rhythmic sentence (6-12 words) per page suited for a toddler."
          : d.childAge <= 4
            ? "1-2 warm, simple sentences per page with playful read-aloud rhythm."
            : "2-3 vivid, engaging sentences per page for an early reader.";
      const photoNote = d.includePhotoSpots
        ? `Include at least two natural photo spots in the text formatted exactly as "[Photo of ${d.childName}]".`
        : "Do not include any photo placeholders in the text.";

      const coStars = (d.extraCharacters || [])
        .filter((c) => c.name.trim())
        .map((c) => `${c.name.trim()} (${c.role || "Co-star"})`)
        .join(", ");

      prompt = `
Create a personalized ${d.pageCount}-page children's picture book.

Book Details:
- Main Star (Child's Name): ${d.childName}
- Child's Age: ${d.childAge} years old
- Co-Stars to Feature Alongside ${d.childName}: ${coStars || "None"}
- Adventure Theme: ${d.theme}
- Learning Goal: ${d.goal} (${
        d.goal === "Skill"
          ? "gently model an everyday skill"
          : d.goal === "Knowledge"
            ? "weave in fun discovery like colors, counting, or nature"
            : "pure warmth, imagination, and giggles"
      })
- Occasion: ${d.occasion}
- Special Favorite Detail to Include: ${d.favoriteDetail || "None specified"}
- Photo Spots: ${photoNote}
- Visual Art Direction: ${styleInfo}

Requirements:
1. Return exactly ${d.pageCount} pages numbered 1 to ${d.pageCount}.
2. Mention "${d.childName}" naturally across the story (at least 3 times)${
        coStars ? ` and include ${coStars} warmly in the story and illustrations` : ""
      }.
3. Each page's text must follow: ${sentenceGuide}
4. CRITICAL FOR FACE CONSISTENCY: Every imagePrompt (and coverPrompt) MUST describe a warm medium or medium-close-up scene starring ${d.childName} (wearing the SAME signature cozy outfit throughout the whole book) facing toward the viewer or in clear three-quarter view so ${d.childName}'s face and expression are prominently visible — NEVER facing away or obscured. Specify "${styleInfo}" and explicitly avoid any text or letters inside the artwork.
5. Make the ending cozy, affirming, and celebratory for "${d.occasion}".
`;
    } else if (body.kind === "family") {
      const d = body.data;
      const styleInfo =
        ART_STYLES.find((s) => s.id === d.artStyle)?.promptStyle ||
        ART_STYLES[0].promptStyle;
      const parents = d.parents
        .map((p) => p.name.trim())
        .filter(Boolean)
        .join(" and ");
      const children = d.children
        .map((c) => c.name.trim())
        .filter(Boolean)
        .join(", ");

      systemInstruction =
        "You are a beloved children's picture book author who turns real family histories into tender, read-aloud heirloom keepsakes.";

      prompt = `
Create a heartwarming 6-page children's picture book titled around how this family came to be.

Family Details:
- Parents: ${parents || "Mom and Dad"}
- Children: ${children || "our little one"}
- Pets: ${d.pets || "None"}
- How Parents Met: ${d.meetingLocation || "a serendipitous day"} around ${d.meetingDate || "a bright season"}
- First Impression / Spark: ${d.firstImpression || "warm laughter and instant comfort"}
- Shared Hobbies: ${d.sharedHobbies.join(", ") || "cooking and adventuring together"}
- Big Milestones: ${d.bigMilestones.join(", ") || "building a warm home together"}
- Family Values: ${d.familyValues || "kindness, curiosity, and love"}
- Story Tone: ${d.tone}
- Visual Art Direction: ${styleInfo}

Requirements:
1. Return exactly 6 pages numbered 1 to 6 explaining to the children how their family was built with love.
2. Write 2-3 warm, read-aloud sentences per page matching the "${d.tone}" tone${d.tone === "Poetic" ? " with gentle rhyming cadence" : ""}.
3. Each imagePrompt (and coverPrompt) should describe a heartwarming front-or-three-quarter facing scene where the family's faces are clearly visible, in "${styleInfo}" style with NO text or letters in the artwork.
`;
    } else {
      return NextResponse.json(
        { error: "Invalid book kind requested." },
        { status: 400 }
      );
    }

    let lastError: unknown = null;
    for (const model of STORY_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: STORY_SCHEMA,
            temperature: 0.75,
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new Error("Gemini returned an empty story response.");
        }

        const parsed = JSON.parse(rawText);
        return NextResponse.json({ ...parsed, model });
      } catch (err) {
        lastError = err;
        if (isModelNotFoundError(err)) {
          console.warn(
            `[BookMagic] Story model ${model} unavailable, trying next fallback...`
          );
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error("No compatible Gemini story model available.");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate story.";
    console.error("[BookMagic] /api/generate-story error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
