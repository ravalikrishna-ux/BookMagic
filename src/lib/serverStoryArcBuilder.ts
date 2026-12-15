import { GoogleGenAI } from "@google/genai";
import { STORY_MODELS } from "@/lib/models";
import {
  CastMetadata,
  GeneratedStoryArc,
  InterviewExtractedProfile,
  OccasionId,
  StoryArcActPlan,
  getIllustrationTheme,
  getOccasionSpec,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";
import { PolishPhotoSignalSummary } from "@/lib/serverStoryPolisher";

export interface ArcSamplePhoto {
  base64: string;
  mimeType: string;
  label?: string;
}

export interface BuildStoryArcParams {
  apiKey: string;
  occasion: OccasionId;
  cast: CastMetadata;
  interviewMessages: { role: "assistant" | "user"; content: string }[];
  extractedProfile: InterviewExtractedProfile;
  photoSignals?: PolishPhotoSignalSummary[];
  samplePhotos?: ArcSamplePhoto[];
  currentStoryArc?: GeneratedStoryArc | null;
  revisionInstruction?: string;
  totalBudgetMs?: number;
}

export interface BuildStoryArcResult extends GeneratedStoryArc {
  updatedVisualDirectives?: string[];
}

export interface EditStoryParams {
  apiKey: string;
  scope: "page" | "act";
  instruction: string;
  cast: CastMetadata;
  page?: {
    pageNumber: number;
    kicker?: string;
    headline?: string;
    bodyText?: string;
    pullQuote?: string;
  };
  act?: {
    actNumber: 1 | 2 | 3 | 4 | 5;
    chapterTitle: string;
    polishedBeat1: string;
    polishedBeat2: string;
    pullQuote: string;
    heroScenePrompt?: string;
    companionScenePrompt?: string;
  };
  totalBudgetMs?: number;
}

export interface EditStoryResult {
  scope: "page" | "act";
  pageNumber?: number;
  actNumber?: 1 | 2 | 3 | 4 | 5;
  headline?: string;
  bodyText?: string;
  pullQuote?: string;
  chapterTitle?: string;
  polishedBeat1?: string;
  polishedBeat2?: string;
  heroScenePrompt?: string;
  companionScenePrompt?: string;
  model: string;
}

type InputBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      data: string;
      mime_type: "image/png" | "image/jpeg" | "image/webp" | (string & {});
    };

const STORY_ARC_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    bookTitle: { type: "string" },
    subtitle: { type: "string" },
    arcSummary: {
      type: "string",
      description:
        "A cohesive 2-3 sentence overview of the entire 5-act narrative arc.",
    },
    emotionalTheme: {
      type: "string",
      description:
        "Short 3-6 word thematic heartbeat (e.g., 'Wonder before words fade').",
    },
    visualStyleNotes: {
      type: "string",
      description:
        "Cohesive visual notes for the illustrator, explicitly repeating every appearance directive (e.g., 'Do not draw glasses on Dad').",
    },
    updatedVisualDirectives: {
      type: "array",
      items: { type: "string" },
      description:
        "All active appearance/visual directives including any new visual tweak requested in this revision (e.g., 'Remove Dad's glasses in all illustrations').",
    },
    dedicationNote: {
      type: "string",
      description: "25-45 word heartfelt dedication note.",
    },
    coverScenePrompt: {
      type: "string",
      description:
        "Rich, 100% unique 1-2 sentence visual scene description for the cover with its own iconic composition, pose, and setting not repeated inside the book (honor all visualDirectives; no art style name, no text/words).",
    },
    closingScenePrompt: {
      type: "string",
      description:
        "Tender, 100% unique 1-2 sentence visual scene description for the closing family portrait with a distinct composition, backdrop, and pose from the cover and chapters (honor all visualDirectives; no art style name, no text/words).",
    },
    acts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          actNumber: { type: "integer" },
          arcRole: {
            type: "string",
            description:
              "Short story-arc structural role (e.g. 'Opening Spark', 'Rising Wonder', 'Heart of the Story', 'Turning Point', 'Warm Resolution').",
          },
          chapterTitle: { type: "string" },
          beatSummary: {
            type: "string",
            description: "One-sentence summary of what happens in this act.",
          },
          polishedBeat1: {
            type: "string",
            description:
              "35-60 words of warm, print-ready prose for the act opener page.",
          },
          polishedBeat2: {
            type: "string",
            description:
              "35-60 words of resonant continuation prose for the act closing text page.",
          },
          pullQuote: {
            type: "string",
            description: "Memorable quote under 16 words wrapped in quotation marks.",
          },
          heroScenePrompt: {
            type: "string",
            description:
              "1-2 sentence visually unique scene description for the act's hero illustration specifying a distinct micro-location, camera distance, poses, props, and lighting not repeated on any other page (must honor all visualDirectives; no art style names, no text).",
          },
          companionScenePrompt: {
            type: "string",
            description:
              "1-2 sentence visually distinct scene description for the act's companion illustration that clearly differs from heroScenePrompt and all other pages in camera framing, pose, activity, lighting, and setting (must honor all visualDirectives; no art style names, no text).",
          },
        },
        required: [
          "actNumber",
          "arcRole",
          "chapterTitle",
          "beatSummary",
          "polishedBeat1",
          "polishedBeat2",
          "pullQuote",
          "heroScenePrompt",
          "companionScenePrompt",
        ],
      },
    },
  },
  required: [
    "bookTitle",
    "subtitle",
    "arcSummary",
    "emotionalTheme",
    "visualStyleNotes",
    "updatedVisualDirectives",
    "dedicationNote",
    "coverScenePrompt",
    "closingScenePrompt",
    "acts",
  ],
};

const EDIT_PAGE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    headline: { type: "string" },
    bodyText: {
      type: "string",
      description:
        "Revised print-ready prose under 440 characters so it fits safely inside an 8.5x8.5 hardcover margin.",
    },
    pullQuote: { type: "string" },
  },
  required: ["headline", "bodyText", "pullQuote"],
};

const EDIT_ACT_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    chapterTitle: { type: "string" },
    polishedBeat1: {
      type: "string",
      description: "35-60 words of warm, print-ready prose.",
    },
    polishedBeat2: {
      type: "string",
      description: "35-60 words of resonant continuation prose.",
    },
    pullQuote: { type: "string" },
    heroScenePrompt: { type: "string" },
    companionScenePrompt: { type: "string" },
  },
  required: [
    "chapterTitle",
    "polishedBeat1",
    "polishedBeat2",
    "pullQuote",
    "heroScenePrompt",
    "companionScenePrompt",
  ],
};

function shouldTryNextStoryModel(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    msg.includes("api key not valid") ||
    msg.includes("api_key_invalid") ||
    msg.includes("401")
  ) {
    return false;
  }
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
    msg.includes("deadline_exceeded") ||
    msg.includes("invalid json")
  );
}

export async function buildStoryArcWithGemini(
  params: BuildStoryArcParams
): Promise<BuildStoryArcResult> {
  const startedAt = performance.now();
  const totalBudgetMs = params.totalBudgetMs ?? 95_000;
  const spec = getOccasionSpec(params.occasion);
  const isVacation = isVacationOccasion(params.occasion);
  const artTheme = getIllustrationTheme(
    params.extractedProfile.illustrationThemeId ||
      params.cast.illustrationThemeId
  );
  const voiceStyle =
    params.extractedProfile.voiceStyle || params.cast.voiceStyle;

  const voiceGuide = isVacation
    ? voiceStyle === "gentle_rhyme"
      ? "Write in effortless, joyful, bedtime-ready rhyming couplets addressed directly to the child ('you') — memorable enough to be read aloud 100 times."
      : voiceStyle === "conversational"
        ? "Write in a warm, playful, loving parent storytelling voice addressed directly to the child ('you'), celebrating funny little detours as much as big sights."
        : "Write in warm, luminous heirloom picture-book prose addressed directly to the child ('you') with vivid sensory details."
    : voiceStyle === "gentle_rhyme"
      ? "Write in effortless, tender, literary rhyming couplets with natural meter (never childish)."
      : voiceStyle === "conversational"
        ? "Write in warm, honest, down-to-earth prose — like a thoughtful parent or partner speaking from the heart."
        : "Write in understated, literary, heirloom picture-book prose — warm, specific, and timeless, never greeting-card clichés.";

  const combinedDirectives = Array.from(
    new Set(
      [
        ...(params.cast.visualDirectives || []),
        ...(params.extractedProfile.visualDirectives || []),
      ]
        .map((d) => d.trim())
        .filter(Boolean)
    )
  );

  const interviewTranscript = (params.interviewMessages || [])
    .slice(-24)
    .map(
      (m) =>
        `${m.role === "assistant" ? "Maren" : "User"}: ${m.content.trim()}`
    )
    .join("\n");

  const photoSignalsText =
    params.photoSignals && params.photoSignals.length > 0
      ? params.photoSignals
          .slice(0, 12)
          .map((ps, idx) => {
            const parts = [
              ps.capturedAt ? `time=${ps.capturedAt}` : null,
              ps.timeOfDay ? `light=${ps.timeOfDay}` : null,
              ps.locationName
                ? `place=${ps.locationName}`
                : ps.gps
                  ? `gps=${ps.gps.lat.toFixed(4)},${ps.gps.lng.toFixed(4)}`
                  : null,
              ps.caption ? `caption="${ps.caption}"` : null,
            ].filter(Boolean);
            return `• Photo ${idx + 1}: ${parts.join(" | ") || "family photo"}`;
          })
          .join("\n")
      : "No photo metadata attached yet.";

  const revisionBlock =
    params.currentStoryArc && params.revisionInstruction?.trim()
      ? `\nREVISION MODE — APPLY THE USER'S EDIT REQUEST TO THE EXISTING STORY ARC:
USER REVISION REQUEST: "${params.revisionInstruction.trim()}"
INSTRUCTIONS FOR REVISION:
- Keep all parts of the existing story arc that the user did NOT ask to change.
- Apply the requested edit cleanly and thoroughly to the relevant title, prose, acts, or visual scene prompts.
- If the edit is a visual preference (such as "remove my glasses"), add it to updatedVisualDirectives, mention it explicitly in visualStyleNotes, AND reflect it inside coverScenePrompt, closingScenePrompt, and all 5 acts' heroScenePrompt & companionScenePrompt!

EXISTING STORY ARC JSON TO REVISE:
${JSON.stringify(params.currentStoryArc, null, 2)}
`
      : "";

  const confirmedRecipient =
    params.extractedProfile.recipientName?.trim() ||
    params.cast.recipientName?.trim() ||
    "";
  const confirmedCreator =
    params.extractedProfile.creatorName?.trim() ||
    params.cast.creatorName?.trim() ||
    "";
  const confirmedChild =
    params.extractedProfile.childName?.trim() ||
    params.cast.childName?.trim() ||
    "";
  const confirmedChildAge =
    params.extractedProfile.childAgeOnTrip?.trim() ||
    params.cast.childAgeOnTrip?.trim() ||
    "";

  const prompt = `
Craft a cohesive 5-act keepsake storybook arc (28-page print layout) for "${spec.badge}".

CAST & PREFERENCES (ONLY INCLUDE CONFIRMED PEOPLE — NEVER INVENT NAMES OR ASSUME UNCONFIRMED FAMILY MEMBERS):
- Occasion: ${params.extractedProfile.occasionLabel || params.cast.occasionLabel || spec.badge}
- Recipient: ${confirmedRecipient || "Not specified — do NOT invent or assume a name or role"}
- Author/Creator: ${confirmedCreator || "Not specified — do NOT invent or assume Mom, Dad, partner, or a name"}
- Child: ${confirmedChild ? `${confirmedChild}${confirmedChildAge ? ` (age ${confirmedChildAge})` : ""}` : "Not specified — do NOT invent a child or assume kids unless confirmed in the interview below"}
- Destination / Setting: ${params.extractedProfile.tripDestination || params.cast.tripDestination || "Not specified yet"}
- Preferred Title (if provided): ${params.extractedProfile.suggestedTitle || params.cast.bookTitle}
- Art Direction: ${artTheme.promptLabel}
- Tone & Voice Notes: ${params.extractedProfile.toneNotes || "Heartfelt, authentic, specific"}
- Active Visual & Appearance Directives (MUST BE HONORED IN ALL SCENE PROMPTS):
${
  combinedDirectives.length > 0
    ? combinedDirectives.map((d) => `  • ${d}`).join("\n")
    : "  • None specified yet"
}

KEY MEMORIES CAPTURED:
${
  params.extractedProfile.keyMemories && params.extractedProfile.keyMemories.length > 0
    ? params.extractedProfile.keyMemories.map((m) => `• ${m}`).join("\n")
    : "• Use details from the interview transcript below."
}

INTERVIEW CONVERSATION:
${interviewTranscript || "No chat transcript provided."}

UPLOADED PHOTO SIGNALS:
${photoSignalsText}
${revisionBlock}

VOICE & CRAFT RULES:
1. ${voiceGuide}
2. Return EXACTLY 5 acts (actNumber 1..5) forming a complete emotional arc (Opening Spark -> Rising Wonder -> Heart of the Story -> Turning Point / Quiet Closeness -> Warm Resolution).
3. Keep polishedBeat1 between 35 and 60 words, and polishedBeat2 between 35 and 60 words, so they fit cleanly in an 8.5" x 8.5" print safe zone.
4. Keep pullQuote under 16 words, wrapped in quotation marks.
5. STRICT CAST & GROUNDING RULE: ONLY include people, names, and family roles (such as Mom, Dad, partner, child, sibling, grandparent, pet) that the customer explicitly confirmed in CAST or the INTERVIEW CONVERSATION. NEVER invent names, NEVER insert unconfirmed family members, and NEVER contradict the interview.
6. Every coverScenePrompt, closingScenePrompt, heroScenePrompt, and companionScenePrompt must describe ONLY the confirmed people from the story, be vivid and front/three-quarter facing so faces are clear, free of text/words/watermarks, and MUST explicitly enforce every visual directive (e.g., if user asked to remove glasses, explicitly state "without glasses" in scene prompts).
7. UNIQUE VISUAL SCENES RULE (ALL 12 ILLUSTRATIONS MUST BE DISTINCT): Every single one of the 12 scene prompts (coverScenePrompt, closingScenePrompt, and all 5 acts' heroScenePrompt + companionScenePrompt) MUST depict a 100% unique visual moment — vary the exact micro-location/setting, camera framing (wide scenic, medium action, close-up intimate detail, three-quarter angle, low-angle wonder), character poses/activities, time-of-day lighting, and signature props across all 12 scenes. Within each act, heroScenePrompt and companionScenePrompt MUST show clearly different moments, angles, and compositions (never two similar portraits or repeated backgrounds).
8. Output strictly valid JSON matching the schema.`;

  const inputBlocks: InputBlock[] = [];
  const validPhotos = (params.samplePhotos || [])
    .filter((p) => p?.base64 && p?.mimeType)
    .slice(0, 5);

  validPhotos.forEach((p, idx) => {
    inputBlocks.push({
      type: "text",
      text: `Family reference photo #${idx + 1}${p.label ? ` (${p.label})` : ""}:`,
    });
    inputBlocks.push({
      type: "image",
      data: p.base64,
      mime_type: p.mimeType,
    });
  });
  inputBlocks.push({ type: "text", text: prompt });

  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  let lastErr: unknown = null;

  for (const model of STORY_MODELS) {
    const remainingMs = totalBudgetMs - (performance.now() - startedAt);
    if (remainingMs < 8_000) {
      lastErr = new Error("Story arc creation timed out within budget.");
      break;
    }

    const isGemini4 = model.startsWith("gemini-4");
    const maxPerModelMs = model === STORY_MODELS[0] ? 50_000 : 30_000;
    const attemptTimeoutMs = Math.min(
      maxPerModelMs,
      Math.max(8_000, Math.floor(remainingMs - 1_500))
    );

    try {
      const interaction = await ai.interactions.create(
        {
          model,
          input: validPhotos.length > 0 ? inputBlocks : prompt,
          system_instruction:
            "You are BookMagic's acclaimed picture-book story architect. You transform a family's conversational interview and photos into a deeply moving, print-ready 5-act keepsake story arc while honoring every visual directive faithfully. Never mention internal AI model names. Output strictly valid JSON.",
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: STORY_ARC_SCHEMA,
          },
          generation_config: {
            thinking_level: isGemini4 ? "medium" : "minimal",
          },
        },
        { timeout: attemptTimeoutMs, maxRetries: 0 }
      );

      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error("Empty response from story builder.");

      let parsed: BuildStoryArcResult;
      try {
        parsed = JSON.parse(raw) as BuildStoryArcResult;
      } catch {
        throw new Error("Invalid JSON returned from Story Arc Builder.");
      }

      if (!Array.isArray(parsed?.acts) || parsed.acts.length !== 5) {
        throw new Error("Story Arc must contain exactly 5 acts.");
      }

      const sortedActs = [...parsed.acts]
        .sort((a, b) => a.actNumber - b.actNumber)
        .map((a, idx) => ({
          ...a,
          actNumber: (idx + 1) as 1 | 2 | 3 | 4 | 5,
        })) as [
        StoryArcActPlan,
        StoryArcActPlan,
        StoryArcActPlan,
        StoryArcActPlan,
        StoryArcActPlan,
      ];

      console.log(
        `[BookMagic StoryArcBuilder] Built 5-act arc model=${model} durationMs=${Math.round(
          performance.now() - startedAt
        )}`
      );

      return {
        ...parsed,
        acts: sortedActs,
        updatedVisualDirectives: Array.from(
          new Set([
            ...combinedDirectives,
            ...(Array.isArray(parsed.updatedVisualDirectives)
              ? parsed.updatedVisualDirectives.map((d) => d.trim()).filter(Boolean)
              : []),
          ])
        ),
        model,
        generatedAt: new Date().toISOString(),
      };
    } catch (err) {
      lastErr = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[BookMagic StoryArcBuilder] Model ${model} failed (${errMsg})${
          shouldTryNextStoryModel(err) ? ", trying fallback..." : ", stopping."
        }`
      );
      if (!shouldTryNextStoryModel(err)) break;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Failed to build story arc.");
}

export async function editStoryWithGemini(
  params: EditStoryParams
): Promise<EditStoryResult> {
  const startedAt = performance.now();
  const totalBudgetMs = params.totalBudgetMs ?? 55_000;
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  const isPageScope = params.scope === "page" && params.page;
  const schema = isPageScope ? EDIT_PAGE_SCHEMA : EDIT_ACT_SCHEMA;

  const directives = (params.cast.visualDirectives || [])
    .map((d) => d.trim())
    .filter(Boolean);

  const prompt = isPageScope
    ? `Revise this single storybook page according to the user's request.

BOOK CONTEXT:
- Title: ${params.cast.bookTitle}
- Voice Style: ${params.cast.voiceStyle}
- Recipient: ${params.cast.recipientName || params.cast.recipientRole}
- Creator: ${params.cast.creatorName}
- Child: ${params.cast.childName}

CURRENT PAGE ${params.page!.pageNumber} (${params.page!.kicker || "Story Page"}):
- Headline: ${params.page!.headline || ""}
- Body Text: ${params.page!.bodyText || ""}
- Pull Quote: ${params.page!.pullQuote || ""}

USER'S EDIT REQUEST:
"${params.instruction}"

RULES:
- Keep bodyText concise and print-safe (strictly <= 440 characters).
- Preserve real names and details unless the user explicitly asks to change them.
- Return strictly valid JSON matching the schema.`
    : `Revise Act ${params.act?.actNumber || 1} of this keepsake book according to the user's request.

BOOK CONTEXT:
- Title: ${params.cast.bookTitle}
- Voice Style: ${params.cast.voiceStyle}
- Recipient: ${params.cast.recipientName || params.cast.recipientRole}
- Creator: ${params.cast.creatorName}
- Child: ${params.cast.childName}
- Active Visual Directives: ${directives.join(" | ") || "None"}

CURRENT ACT ${params.act?.actNumber || 1}:
- Chapter Title: ${params.act?.chapterTitle || ""}
- Beat 1: ${params.act?.polishedBeat1 || ""}
- Beat 2: ${params.act?.polishedBeat2 || ""}
- Pull Quote: ${params.act?.pullQuote || ""}
- Hero Scene Prompt: ${params.act?.heroScenePrompt || ""}
- Companion Scene Prompt: ${params.act?.companionScenePrompt || ""}

USER'S EDIT REQUEST:
"${params.instruction}"

RULES:
- Keep polishedBeat1 between 35 and 60 words, polishedBeat2 between 35 and 60 words, and pullQuote under 16 words.
- Keep heroScenePrompt and companionScenePrompt vivid, text-free, honoring all visual directives, and depicting two clearly distinct visual moments with different poses, camera angles, lighting, and backgrounds.
- Return strictly valid JSON matching the schema.`;

  let lastErr: unknown = null;

  for (const model of STORY_MODELS) {
    const remainingMs = totalBudgetMs - (performance.now() - startedAt);
    if (remainingMs < 7_000) {
      lastErr = new Error("Story edit timed out.");
      break;
    }

    const isGemini4 = model.startsWith("gemini-4");
    const attemptTimeoutMs = Math.min(
      32_000,
      Math.max(8_000, Math.floor(remainingMs - 1_000))
    );

    try {
      const interaction = await ai.interactions.create(
        {
          model,
          input: prompt,
          system_instruction:
            "You are BookMagic's heirloom storybook editor. Apply user edits accurately while maintaining warm literary cadence and print-safe word counts. Never mention internal AI model names. Output strictly valid JSON.",
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
          generation_config: {
            thinking_level: isGemini4 ? "low" : "minimal",
          },
        },
        { timeout: attemptTimeoutMs, maxRetries: 0 }
      );

      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error("Empty response from story editor.");

      const parsed = JSON.parse(raw) as Record<string, string>;

      if (isPageScope) {
        return {
          scope: "page",
          pageNumber: params.page!.pageNumber,
          headline: parsed.headline ?? params.page!.headline,
          bodyText: parsed.bodyText ?? params.page!.bodyText,
          pullQuote: parsed.pullQuote ?? params.page!.pullQuote,
          model,
        };
      }

      return {
        scope: "act",
        actNumber: params.act?.actNumber || 1,
        chapterTitle: parsed.chapterTitle ?? params.act?.chapterTitle,
        polishedBeat1: parsed.polishedBeat1 ?? params.act?.polishedBeat1,
        polishedBeat2: parsed.polishedBeat2 ?? params.act?.polishedBeat2,
        pullQuote: parsed.pullQuote ?? params.act?.pullQuote,
        heroScenePrompt: parsed.heroScenePrompt ?? params.act?.heroScenePrompt,
        companionScenePrompt:
          parsed.companionScenePrompt ?? params.act?.companionScenePrompt,
        model,
      };
    } catch (err) {
      lastErr = err;
      if (!shouldTryNextStoryModel(err)) break;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Failed to apply story edit.");
}
