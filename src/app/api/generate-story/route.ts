import { GoogleGenAI } from "@google/genai";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { ART_STYLES } from "@/lib/constants";
import { STORY_MODELS } from "@/lib/models";
import {
  AdventureFormData,
  FamilyFormData,
  ValentineFormData,
} from "@/lib/types";
import {
  buildValentineGeminiPrompt,
  buildVerbatimPage11Text,
  buildVerbatimPage12Text,
  resolveValentinePublishingMeta,
} from "@/lib/valentineStory";

export const maxDuration = 120;
const TOTAL_BUDGET_MS = 105_000;

const STORY_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description:
        "A captivating, gift-worthy book title (e.g., 'Rory & the Whispering Star Map' or 'Six True Things').",
    },
    subtitle: {
      type: "string",
      description: "A warm one-line subtitle for the cover.",
    },
    refrain: {
      type: "string",
      description:
        "A short, resonant recurring 1-line refrain woven across the book.",
    },
    wonderWord: {
      type: "object",
      description:
        "One delicious, age-appropriate 'stretch word' featured naturally in the story (such as luminous, serendipity, frothy, or valiant).",
      properties: {
        word: { type: "string" },
        meaning: {
          type: "string",
          description: "A warm, clear 6-12 word definition.",
        },
      },
      required: ["word", "meaning"],
    },
    coverPrompt: {
      type: "string",
      description:
        "A rich, text-free, 100% unique front-facing illustration scene prompt for the front cover where the main character's face is clearly visible, distinct in staging from every interior page.",
    },
    pages: {
      type: "array",
      items: {
        type: "object",
        properties: {
          pageNumber: { type: "integer" },
          chapterBadge: {
            type: "string",
            description:
              "A short spread header (e.g., 'Before Us' or 'Part I • The Missing Spark').",
          },
          soundEffect: {
            type: "string",
            description:
              "A fun read-aloud sound word matching this page's action (or empty string for adult keepsakes).",
          },
          text: {
            type: "string",
            description:
              "The rich read-aloud story text for this page. Use \\n line breaks for poetic stanzas or rhythmic beats.",
          },
          interactiveCue: {
            type: "string",
            description:
              "A parent-child interactive prompt (or empty string for adult keepsakes).",
          },
          imagePrompt: {
            type: "string",
            description:
              "A vivid, text-free, 100% unique scene prompt for an AI illustrator matching this exact page with its own distinct location, pose, camera angle, lighting, and props not repeated on any other page or the cover, framed so faces are clearly visible (front or three-quarter view, never facing away).",
          },
        },
        required: [
          "pageNumber",
          "chapterBadge",
          "soundEffect",
          "text",
          "interactiveCue",
          "imagePrompt",
        ],
      },
    },
  },
  required: [
    "title",
    "subtitle",
    "refrain",
    "wonderWord",
    "coverPrompt",
    "pages",
  ],
};

function resolveApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return headerKey || envKey || null;
}

function shouldTryNextStoryModel(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes("404") ||
    msg.includes("not_found") ||
    msg.includes("403") ||
    msg.includes("permission_denied") ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota exceeded") ||
    msg.includes("freetier") ||
    msg.includes("free tier") ||
    msg.includes("paid tier") ||
    msg.includes("not available") ||
    msg.includes("no longer available") ||
    msg.includes("not found") ||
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

function isTimeoutError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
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
  const apiKey = resolveApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "Live studio features need an API key. Open Settings to add one.",
        code: "MISSING_API_KEY",
      },
      { status: 401 }
    );
  }

  let requestedKind = "unknown";
  let usedModel: string = STORY_MODELS[0];

  try {
    const body = (await req.json()) as
      | { kind: "adventure"; data: AdventureFormData }
      | { kind: "family"; data: FamilyFormData }
      | { kind: "valentine"; data: ValentineFormData };

    requestedKind = body.kind || "unknown";
    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });

    let prompt = "";
    let systemInstruction =
      "You are an acclaimed Wonderbly-caliber children's picture book author. You craft unforgettable, read-aloud personalized books that kids demand 'READ IT AGAIN!' and parents tear up over. Your writing blends crisp rhythmic meter, irresistible page-turn curiosity hooks, delightfully quirky named companion creatures, vivid sensory details, one tasty 'wonder word' kids feel proud learning, interactive Look & Play prompts, and a heartwarming 'you are extraordinary' emotional landing. Output strictly valid JSON matching the schema.";

    if (body.kind === "adventure") {
      const d = body.data;
      const styleInfo =
        ART_STYLES.find((s) => s.id === d.artStyle)?.promptStyle ||
        ART_STYLES[0].promptStyle;

      const narrativeStyle = d.narrativeStyle || "rhyme";
      const qualities =
        d.qualities && d.qualities.length > 0
          ? d.qualities.join(" and ")
          : "Curiosity and Kindness";
      const hometown = d.hometown?.trim() || "";
      const catalogContext =
        d.catalogTitle || d.catalogPremise
          ? `\nCHOSEN BOOK BLUEPRINT (HONOR THIS EXACT CONCEPT):\n- Book Series / Title Inspiration: ${d.catalogTitle || d.theme}\n- Outcome / Growing-Up Focus: ${d.outcomeBadge || d.goal}\n- Core Story Premise: ${d.catalogPremise || "A magical personalized adventure"}\n`
          : "";

      const ageCraft =
        d.childAge <= 2
          ? "Toddler read-aloud (age 1–2): 2 short bouncy lines per page, playful repetition, warm sensory words, crystal-clear rhythm."
          : d.childAge <= 4
            ? "Preschool read-aloud (age 3–4): 2–3 musical lines per page with vivid imagery, quirky dialogue, and a page-turn surprise."
            : "Early reader adventure (age 5–8): 3–4 rich, imaginative lines per page with clever humor, juicy vocabulary, and a heartfelt climax.";

      const styleCraft =
        narrativeStyle === "name-quest"
          ? `NAME-LETTER QUEST FORMAT (inspired by Wonderbly's 'Lost My Name'):
- Build the entire quest around the letters of "${d.childName.trim().toUpperCase()}"!
- On Page 1, introduce a magical mystery (the glowing letters of ${d.childName}'s name have floated off into a wondrous ${d.theme.toLowerCase()} world!).
- Across the middle pages, ${d.childName} meets quirky, delightfully specific creatures whose names start with the letters of "${d.childName.trim().toUpperCase()}" (for example, a Roller-skating Raccoon, an Opera-singing Otter, a Marshmallow-juggling Moose) and each gifts a glowing letter after ${d.childName} uses ${qualities}!
- Set each page's chapterBadge to highlight the letter(s) discovered (e.g., "Letter ${d.childName.trim().charAt(0).toUpperCase()} • ...").
- Write in bouncy, musical read-aloud rhyming couplets (AABB with crisp meter and \\n line breaks).`
          : narrativeStyle === "rhyme"
            ? `BOUNCY WONDERBLY VERSE FORMAT:
- Write every page in joyful, true-meter rhyming couplets (AABB or ABCB) formatted with \\n line breaks so parents naturally bounce when reading aloud!
- Never force clunky rhymes — keep the cadence effortless like Julia Donaldson & Wonderbly bestsellers.
- Weave the recurring 'refrain' naturally into at least 2 spreads so kids can chant along!`
            : `LYRICAL STORYBOOK PROSE FORMAT:
- Write lush, rhythmic, read-aloud picture book prose with vivid sensory details, quirky dialogue, and a memorable repeating refrain woven across spreads.`;

      const photoNote = d.includePhotoSpots
        ? `Include at least two natural photo spots in the text formatted exactly as "[Photo of ${d.childName}]".`
        : "Do not include any photo placeholders in the text.";

      const coStars = (d.extraCharacters || [])
        .filter((c) => c.name.trim())
        .map((c) => `${c.name.trim()} (${c.role || "Co-star"})`)
        .join(", ");

      prompt = `
Craft a Wonderbly-caliber ${d.pageCount}-page personalized children's picture book.
${catalogContext}
BOOK PERSONALIZATION:
- Main Star: ${d.childName} (Age ${d.childAge})
- Co-Stars Alongside ${d.childName}: ${coStars || "None"}
- Adventure World / Book Type: ${d.theme}
- Story Focus / Goal: ${d.goal} (${
        d.goal === "Skill"
          ? "gently model an everyday skill with pride and playfulness"
          : d.goal === "Knowledge"
            ? "weave in joyful discovery (colors, counting, nature, or how things work)"
            : "pure wonder, giggles, and imaginative magic"
      })
- Special Qualities / Superpowers to Celebrate: ${qualities}
- Occasion: ${d.occasion}
- Favorite Toy / Detail to Weave In: ${d.favoriteDetail || "None specified"}
- Child's Real-World Hometown / Cozy Place (bring them home here on the final page!): ${hometown || "their cozy bedroom"}
- Photo Spots: ${photoNote}
- Visual Art Direction: ${styleInfo}

${styleCraft}

WONDERBLY STORYTELLING RULES (FOLLOW ALL):
1. Return EXACTLY ${d.pageCount} pages numbered 1 to ${d.pageCount}.
2. TRUE NARRATIVE ARC (never a flat list of disconnected scenes!):
   - Page 1 (The Inciting Spark): Open with an irresistible surprise or mystery right away and end with a page-turn hook.
   - Middle Pages (Escalating Wonder): Introduce delightfully specific, quirky companion characters (NOT generic "a bear" — e.g. "Barnaby the tea-pouring badger in striped socks"), celebrate ${d.childName}'s ${qualities}, and end each spread with a curiosity bridge pulling the reader to turn the page!
   - Final Page (The Parent-Melting Landing): Bring ${d.childName} safely back to ${hometown || "their cozy home"} with an emotional Wonderbly payoff reminding them they are never ordinary — they are extraordinary and deeply loved on this ${d.occasion}.
3. AGE-CALIBRATED READING LEVEL: ${ageCraft}
4. DELICIOUS WONDER WORD: Choose ONE delightful stretch word (like "luminous", "magnificent", "whimsical", "jubilant", "intrepid") and use it naturally in the story, then explain it warmly in 'wonderWord'.
5. PLAYFUL SOUND EFFECTS & INTERACTIVE CUES: Give EVERY page a distinct read-aloud 'soundEffect' (e.g., "WHOOOSH!", "POOF-PUFF!") and a warm 'interactiveCue' inviting the child to point, count, act out, or whisper something with their parent!
6. CRITICAL FOR FACE CONSISTENCY & IMAGE UNIQUENESS: Every 'imagePrompt' (and 'coverPrompt') MUST depict a 100% unique, non-repeating visual scene with distinct settings, camera angles, poses, props, and lighting across the entire book, featuring ${d.childName} (wearing the SAME signature cozy outfit throughout the whole book) facing toward the viewer or in clear three-quarter view so ${d.childName}'s face and joyful expression are prominently visible — NEVER facing away or obscured. Include the page's quirky companion/prop in the art prompt so the interactiveCue matches the picture! Specify "${styleInfo}" and explicitly forbid any text or letters inside the artwork.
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

      prompt = `
Craft a Wonderbly-caliber 6-page personalized family origin picture book ("The Story of Us") that makes children giggle and parents tear up with joy.

FAMILY DETAILS:
- Parents: ${parents || "Mom and Dad"}
- Children: ${children || "our little one"}
- Pets: ${d.pets || "None"}
- How Parents Met: ${d.meetingLocation || "a serendipitous afternoon"} around ${d.meetingDate || "a bright season"}
- First Impression / Spark: ${d.firstImpression || "warm laughter and instant comfort"}
- Shared Hobbies: ${d.sharedHobbies.join(", ") || "exploring and laughing together"}
- Big Milestones: ${d.bigMilestones.join(", ") || "building a warm home together"}
- Family Values: ${d.familyValues || "kindness, curiosity, and love"}
- Story Tone: ${d.tone}
- Visual Art Direction: ${styleInfo}

WONDERBLY FAMILY BOOK CRAFT RULES:
1. Return EXACTLY 6 pages numbered 1 to 6 tracing a real emotional arc:
   - Page 1: The lucky spark before the kids arrived (how ${parents || "Mom and Dad"} met).
   - Page 2: The laughter & first-impression magic that made them a team.
   - Page 3: Their favorite shared adventures and everyday traditions.
   - Page 4: Big milestones & building a cozy nest (with a tender teaser: "something wonderful was still missing...").
   - Page 5: The showstopping arrival of ${children || "our little one"} — the brightest star in the whole sky!
   - Page 6: Heart-melting finale weaving in their family values ("${d.familyValues || "kindness, curiosity, and love"}") and reminding ${children || "our little one"} they are the heart of the story.
2. ${
        d.tone === "Poetic" || d.tone === "Sentimental"
          ? "Write in warm, musical rhyming couplets with \\n line breaks and a tender repeating 'refrain' woven across spreads."
          : `Write in lively, sensory read-aloud prose matching the "${d.tone}" tone with a warm repeating 'refrain' and natural \\n rhythm breaks.`
      }
3. Include a delightful 'wonderWord' (such as "serendipity", "belonging", or "treasured"), a distinct 'soundEffect', a 'chapterBadge', and a warm parent-child 'interactiveCue' (like giving a squeeze, pointing to a detail, or sharing a family memory) on EVERY page.
4. Each 'imagePrompt' (and 'coverPrompt') MUST depict a 100% unique, non-repeating visual scene with its own distinct setting, camera angle, pose, props, and lighting across the book, showing the family in a heartwarming front-or-three-quarter facing scene where faces are clearly visible, in "${styleInfo}" style with NO text or letters in the artwork.
`;
    } else if (body.kind === "valentine") {
      systemInstruction =
        "You are an acclaimed literary picture-book author writing an intimate, heirloom keepsake book for a couple who are new parents. Your prose is understated, honest, warm, and deeply specific — never greeting-card clichés, never childish rhyme, never cheesy sound effects. You weave the couple's six real details gracefully into grammatically natural, emotionally resonant spreads while preserving exact quotes and motifs. Output strictly valid JSON matching the schema.";
      prompt = buildValentineGeminiPrompt(body.data);
    } else {
      return NextResponse.json(
        { error: "Invalid book kind requested." },
        { status: 400 }
      );
    }

    let lastError: unknown = null;
    for (const model of STORY_MODELS) {
      const remainingMs = TOTAL_BUDGET_MS - (performance.now() - startedAt);
      if (remainingMs < 8_000) {
        lastError = new Error("Story generation timed out within time budget.");
        break;
      }
      const attemptTimeoutMs = Math.min(
        35_000,
        Math.max(10_000, Math.floor(remainingMs - 2_000))
      );

      usedModel = model;
      try {
        const isGemini4 = model.startsWith("gemini-4");
        const interaction = await ai.interactions.create(
          {
            model,
            input: prompt,
            system_instruction: systemInstruction,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: STORY_JSON_SCHEMA,
            },
            generation_config: {
              thinking_level: isGemini4 ? "medium" : "low",
            },
          },
          { timeout: attemptTimeoutMs, maxRetries: 0 }
        );

        const rawText = interaction.output_text?.trim();
        if (!rawText) {
          throw new Error("Story generation returned an empty response.");
        }

        const parsed = JSON.parse(rawText);

        // Hard guardrail: for Couples Keepsakes, Pages 11 & 12 are ALWAYS verbatim
        // (never AI-paraphrased), user-chosen title/subtitle/refrain are preserved,
        // and toddler chrome (sound effects / cues) is stripped.
        if (body.kind === "valentine" && Array.isArray(parsed.pages)) {
          const pubMeta = resolveValentinePublishingMeta(body.data);
          const exact11 = buildVerbatimPage11Text(body.data);
          const exact12 = buildVerbatimPage12Text(body.data);
          parsed.title = pubMeta.title;
          parsed.subtitle = pubMeta.subtitle;
          parsed.refrain = pubMeta.refrain;
          parsed.wonderWord = undefined;
          parsed.pages = parsed.pages.map(
            (
              p: {
                pageNumber?: number;
                chapterBadge?: string;
                soundEffect?: string;
                text?: string;
                interactiveCue?: string;
                imagePrompt?: string;
              },
              idx: number
            ) => {
              const pageNum = p.pageNumber || idx + 1;
              const isPage11 = pageNum === 11 || idx === 10;
              const isPage12 = pageNum === 12 || idx === 11;
              return {
                ...p,
                pageNumber: pageNum,
                soundEffect: "",
                interactiveCue: "",
                text: isPage11 ? exact11 : isPage12 ? exact12 : p.text || "",
                chapterBadge: isPage11
                  ? "In My Own Words"
                  : isPage12
                    ? "Still Being Written"
                    : p.chapterBadge || "",
                layout: isPage11 ? "gift-letter" : "standard",
                isVerbatim: isPage11 || isPage12,
              };
            }
          );
        }

        metric("story.generated", 1, {
          outcome: "success",
          kind: requestedKind,
          model,
        });
        metric("story.duration_ms", performance.now() - startedAt, {
          outcome: "success",
          kind: requestedKind,
          model,
        });

        return NextResponse.json({ ...parsed, model });
      } catch (err) {
        lastError = err;
        if (shouldTryNextStoryModel(err)) {
          console.warn(
            `[BookMagic] Story model ${model} unavailable, trying next fallback...`
          );
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error("Story generation is temporarily unavailable.");
  } catch (error) {
    metric("story.generated", 1, {
      outcome: "error",
      kind: requestedKind,
      model: usedModel,
    });
    metric("story.duration_ms", performance.now() - startedAt, {
      outcome: "error",
      kind: requestedKind,
      model: usedModel,
    });
    const message =
      error instanceof Error ? error.message : "Failed to generate story.";
    console.error("[BookMagic] /api/generate-story error:", error);
    return NextResponse.json(
      { error: message },
      { status: isTimeoutError(error) ? 504 : 500 }
    );
  }
}
