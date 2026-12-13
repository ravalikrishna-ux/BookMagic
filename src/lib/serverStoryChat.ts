import { GoogleGenAI } from "@google/genai";
import { CHAT_MODELS } from "@/lib/models";
import {
  BookEditorAction,
  BookEditorActionType,
  ILLUSTRATION_THEMES,
  IllustrationThemeId,
  InterviewExtractedProfile,
  InterviewStage,
  OccasionId,
  VoiceStyle,
  getIllustrationTheme,
} from "@/lib/keepsakeTypes";

export interface ChatTurnHistoryItem {
  role: "assistant" | "user";
  content: string;
}

export interface ChatInlineImage {
  base64: string;
  mimeType: string;
  label?: string;
}

export interface InterviewChatParams {
  apiKey: string;
  userMessage: string;
  history: ChatTurnHistoryItem[];
  currentProfile: InterviewExtractedProfile;
  uploadedPhotoCount: number;
  attachedImages?: ChatInlineImage[];
  previousInteractionId?: string | null;
  currentStep?: number;
  currentStepLabel?: string;
  totalBudgetMs?: number;
}

export interface InterviewChatResult {
  reply: string;
  stage: InterviewStage;
  progressPercent: number;
  readyToBuildArc: boolean;
  quickReplies: string[];
  extractedProfile: InterviewExtractedProfile;
  interactionId: string | null;
  model: string;
}

export interface BookEditorPageSlotContext {
  slotId: string;
  label: string;
  hasImage: boolean;
  actNumber?: number;
  scenePrompt?: string;
}

export interface BookEditorPageContext {
  pageNumber: number;
  template: string;
  kicker?: string;
  headline?: string;
  bodyText?: string;
  pullQuote?: string;
  actNumber?: number;
  slots: BookEditorPageSlotContext[];
}

export interface BookEditorContext {
  bookTitle: string;
  subtitle: string;
  illustrationThemeId: IllustrationThemeId;
  voiceStyle: VoiceStyle;
  recipientName: string;
  creatorName: string;
  childName: string;
  visualDirectives: string[];
  currentSpreadLabel: string;
  isCoverSpread: boolean;
  hasCoverImage: boolean;
  visiblePages: BookEditorPageContext[];
  actsSummary: {
    actNumber: 1 | 2 | 3 | 4 | 5;
    chapterTitle: string;
    beat1Preview: string;
    beat2Preview: string;
  }[];
}

export interface BookEditorChatParams {
  apiKey: string;
  userMessage: string;
  history: ChatTurnHistoryItem[];
  bookContext: BookEditorContext;
  previousInteractionId?: string | null;
  totalBudgetMs?: number;
}

export interface BookEditorChatResult {
  reply: string;
  quickReplies: string[];
  action: BookEditorAction;
  interactionId: string | null;
  model: string;
}

type InputBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      data: string;
      mime_type: "image/png" | "image/jpeg" | "image/webp" | (string & {});
    };

const VALID_OCCASIONS: OccasionId[] = [
  "family_vacation",
  "valentines",
  "mothers_day",
  "first_birthday",
  "custom",
];

const VALID_STAGES: InterviewStage[] = [
  "occasion",
  "cast",
  "memories",
  "style_and_details",
  "photos_check",
  "ready",
];

const VALID_VOICE_STYLES: VoiceStyle[] = [
  "warm_literary",
  "gentle_rhyme",
  "conversational",
];

const VALID_THEME_IDS = ILLUSTRATION_THEMES.map((t) => t.id);

const VALID_ACTION_TYPES: BookEditorActionType[] = [
  "none",
  "edit_current_illustration",
  "edit_all_illustrations",
  "add_visual_directive",
  "edit_page_text",
  "edit_story_arc",
  "update_cast",
  "switch_art_theme",
];

const INTERVIEW_CHAT_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description:
        "Warm, friendly, natural conversational reply (2-3 sentences max) asking ONE focused follow-up question or confirming readiness to build the story arc.",
    },
    stage: {
      type: "string",
      enum: VALID_STAGES,
    },
    progressPercent: {
      type: "integer",
      description: "Estimated interview completion from 15 to 100.",
    },
    readyToBuildArc: {
      type: "boolean",
      description:
        "True once we know who the book is for/occasion plus at least 2 concrete story details, OR if the user asks to create/build the story now.",
    },
    quickReplies: {
      type: "array",
      items: { type: "string" },
      description:
        "2-4 short, tappable suggested replies the user might pick next (each under 45 characters).",
    },
    extractedProfile: {
      type: "object",
      properties: {
        occasion: {
          type: "string",
          enum: VALID_OCCASIONS,
        },
        occasionLabel: { type: "string" },
        recipientName: { type: "string" },
        recipientRole: { type: "string" },
        creatorName: { type: "string" },
        childName: { type: "string" },
        childAgeOnTrip: { type: "string" },
        tripDestination: { type: "string" },
        tripDates: { type: "string" },
        travelBuddy: { type: "string" },
        suggestedTitle: { type: "string" },
        suggestedSubtitle: { type: "string" },
        illustrationThemeId: {
          type: "string",
          enum: VALID_THEME_IDS,
        },
        voiceStyle: {
          type: "string",
          enum: VALID_VOICE_STYLES,
        },
        keyMemories: {
          type: "array",
          items: { type: "string" },
          description:
            "Concrete memories, anecdotes, funny quirks, inside jokes, or places shared by the user so far.",
        },
        visualDirectives: {
          type: "array",
          items: { type: "string" },
          description:
            "Explicit visual/appearance instructions for illustrations (e.g., 'Remove Dad's glasses in all illustrations', 'Show baby wearing yellow hat').",
        },
        toneNotes: { type: "string" },
      },
    },
  },
  required: [
    "reply",
    "stage",
    "progressPercent",
    "readyToBuildArc",
    "quickReplies",
    "extractedProfile",
  ],
};

const BOOK_EDITOR_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description:
        "Friendly, clear response confirming the edit or asking a crisp clarifying question (1-3 sentences).",
    },
    quickReplies: {
      type: "array",
      items: { type: "string" },
      description: "2-3 short follow-up suggestions (each under 45 characters).",
    },
    action: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: VALID_ACTION_TYPES,
        },
        targetPageNumber: {
          type: "integer",
          description:
            "0 for Front Cover, or 1..28 for an interior page when editing a specific page.",
        },
        targetSlotId: {
          type: "string",
          description:
            "Exact slotId from visiblePages (or 'cover' for Front Cover) when editing an illustration.",
        },
        targetActNumber: {
          type: "integer",
          description: "1..5 when editing an entire act in the story arc.",
        },
        visualEditInstruction: {
          type: "string",
          description:
            "Concrete visual edit instruction for the illustrator (e.g. 'Remove the glasses from Dad while keeping his smile and likeness intact').",
        },
        visualDirectiveToSave: {
          type: "string",
          description:
            "Persistent book-wide visual rule if the change is an appearance preference (e.g. 'Do not draw glasses on Dad').",
        },
        storyEditInstruction: {
          type: "string",
          description:
            "Clear instruction for the story editor to revise the page prose or act.",
        },
        illustrationThemeId: {
          type: "string",
          enum: VALID_THEME_IDS,
        },
        castPatch: {
          type: "object",
          properties: {
            bookTitle: { type: "string" },
            subtitle: { type: "string" },
            dedicationNote: { type: "string" },
            voiceStyle: {
              type: "string",
              enum: VALID_VOICE_STYLES,
            },
          },
        },
      },
      required: ["type"],
    },
  },
  required: ["reply", "quickReplies", "action"],
};

function isChainedInteractionError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("previous_interaction") ||
    msg.includes("interaction") ||
    msg.includes("not found") ||
    msg.includes("not_found") ||
    msg.includes("expired") ||
    msg.includes("400") ||
    msg.includes("404")
  );
}

function shouldTryNextChatModel(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    msg.includes("api key not valid") ||
    msg.includes("api_key_invalid") ||
    msg.includes("401") ||
    msg.includes("freetier") ||
    msg.includes("free tier")
  ) {
    return false;
  }
  return (
    msg.includes("404") ||
    msg.includes("not_found") ||
    msg.includes("not found") ||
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
    msg.includes("deadline_exceeded") ||
    msg.includes("invalid json")
  );
}

function dedupeStrings(items: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = typeof item === "string" ? item.trim() : "";
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function mergeProfiles(
  prev: InterviewExtractedProfile,
  next: Partial<InterviewExtractedProfile> | undefined
): InterviewExtractedProfile {
  const incoming = next || {};
  const pickStr = (a?: string, b?: string) => {
    const cleanA = typeof a === "string" ? a.trim() : "";
    return cleanA || (typeof b === "string" ? b.trim() : "") || undefined;
  };

  return {
    occasion:
      incoming.occasion && VALID_OCCASIONS.includes(incoming.occasion)
        ? incoming.occasion
        : prev.occasion,
    occasionLabel: pickStr(incoming.occasionLabel, prev.occasionLabel),
    recipientName: pickStr(incoming.recipientName, prev.recipientName),
    recipientRole: pickStr(incoming.recipientRole, prev.recipientRole),
    creatorName: pickStr(incoming.creatorName, prev.creatorName),
    childName: pickStr(incoming.childName, prev.childName),
    childAgeOnTrip: pickStr(incoming.childAgeOnTrip, prev.childAgeOnTrip),
    tripDestination: pickStr(incoming.tripDestination, prev.tripDestination),
    tripDates: pickStr(incoming.tripDates, prev.tripDates),
    travelBuddy: pickStr(incoming.travelBuddy, prev.travelBuddy),
    suggestedTitle: pickStr(incoming.suggestedTitle, prev.suggestedTitle),
    suggestedSubtitle: pickStr(incoming.suggestedSubtitle, prev.suggestedSubtitle),
    illustrationThemeId:
      incoming.illustrationThemeId &&
      VALID_THEME_IDS.includes(incoming.illustrationThemeId)
        ? incoming.illustrationThemeId
        : prev.illustrationThemeId,
    voiceStyle:
      incoming.voiceStyle && VALID_VOICE_STYLES.includes(incoming.voiceStyle)
        ? incoming.voiceStyle
        : prev.voiceStyle,
    keyMemories: dedupeStrings([
      ...(prev.keyMemories || []),
      ...(Array.isArray(incoming.keyMemories) ? incoming.keyMemories : []),
    ]),
    visualDirectives: dedupeStrings([
      ...(prev.visualDirectives || []),
      ...(Array.isArray(incoming.visualDirectives)
        ? incoming.visualDirectives
        : []),
    ]),
    toneNotes: pickStr(incoming.toneNotes, prev.toneNotes),
  };
}

function formatHistoryTranscript(history: ChatTurnHistoryItem[]): string {
  const recent = history.slice(-20);
  if (recent.length === 0) return "None yet.";
  return recent
    .map(
      (m) =>
        `${m.role === "assistant" ? "Maren" : "User"}: ${m.content.trim()}`
    )
    .join("\n");
}

function buildInputWithOptionalImages(
  text: string,
  images?: ChatInlineImage[]
): string | InputBlock[] {
  const valid = (images || [])
    .filter((img) => img?.base64 && img?.mimeType)
    .slice(0, 2);
  if (valid.length === 0) return text;

  const blocks: InputBlock[] = [];
  valid.forEach((img, idx) => {
    blocks.push({
      type: "text",
      text: `User uploaded photo #${idx + 1}${img.label ? ` (${img.label})` : ""}:`,
    });
    blocks.push({
      type: "image",
      data: img.base64,
      mime_type: img.mimeType,
    });
  });
  blocks.push({ type: "text", text });
  return blocks;
}

export async function runInterviewChatTurn(
  params: InterviewChatParams
): Promise<InterviewChatResult> {
  const startedAt = performance.now();
  const totalBudgetMs = params.totalBudgetMs ?? 50_000;
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  const availableThemesSummary = ILLUSTRATION_THEMES.slice(0, 6)
    .map((t) => `${t.id} (${t.name}: ${t.tagline})`)
    .join("; ");

  const systemInstruction = `You are Maren — an accomplished, thoughtful indie Book Artist and Art Director at BookMagic. You care personally about making sure each customer gets the right keepsake edition, illustration style, and authentic representation for the person they are honoring.

YOUR VOICE & ARTIST CRAFT:
- Warm, observant, candid, and grounded — conversational and editorial, NEVER cartoonish, kiddish, or robotic like a generic support bot.
- Keep every reply concise (2-3 sentences max), react to one specific real detail the customer just shared, and ask ONLY ONE focused question at a time.
- NEVER mention internal AI model names or engine names (such as Gemini, Hydrogen, Neon, or Nano Banana) in replies.
- Help guide them smoothly across these creative decisions (skipping anything already clear):
  1. Right edition & occasion ("occasion": Mother's Day gift, family trip memory book, Valentine's/anniversary love story, first birthday, or custom milestone) — briefly advise why an edition fits if they seem undecided.
  2. Who is starring & relationships ("cast": names, roles, child ages if any, trip place if travel).
  3. Real anchor moments ("memories": 2-3 vivid everyday rituals, inside jokes, quotes, or quirks rather than generic Hallmark lines).
  4. Art direction & honest representation ("style_and_details"): recommend or confirm a matching art style (${availableThemesSummary}), storytelling voice (warm literary vs gentle rhyme vs playful), and ask how people should be depicted (glasses on/off, favorite sweater, hair, beloved pet or lovey).
  5. Photos ("photos_check"): remind them they can drop photos directly onto your chat card anytime so you can preserve real likeness, or move straight to writing the outline ("ready").
- NEVER invent fake memories or names. Preserve everything already captured in CURRENT EXTRACTED BRIEF and add newly shared details cleanly.
- Whenever the customer mentions an appearance or depiction preference (e.g., "remove my glasses", "no glasses on Dad", "keep Mom's curly hair", "give Leo his yellow boots"), record it clearly inside extractedProfile.visualDirectives!
- Set readyToBuildArc = true once you have (a) occasion/recipient AND (b) at least 2 concrete story details/memories (or immediately if they ask to create/sketch the story now).
- Keep quickReplies to 2-4 crisp, natural suggestions (<45 characters each).
- Output strictly valid JSON matching the schema.`;

  const screenContext = params.currentStepLabel
    ? `CURRENT STUDIO SCREEN: Step ${params.currentStep || 2} (${params.currentStepLabel})`
    : `CURRENT STUDIO SCREEN: Step ${params.currentStep || 2}`;
  const briefJson = JSON.stringify(params.currentProfile, null, 2);
  const chainedPrompt = `${screenContext}
CURRENT EXTRACTED BRIEF (keep all existing fields unless updated):
${briefJson}
Uploaded photos so far: ${params.uploadedPhotoCount}

CUSTOMER'S NEW MESSAGE:
${params.userMessage}`;

  const fullHistoryPrompt = `${screenContext}
CURRENT EXTRACTED BRIEF (keep all existing fields unless updated):
${briefJson}
Uploaded photos so far: ${params.uploadedPhotoCount}

CONVERSATION SO FAR:
${formatHistoryTranscript(params.history)}

CUSTOMER'S NEW MESSAGE:
${params.userMessage}`;

  let lastErr: unknown = null;

  for (const model of CHAT_MODELS) {
    const remainingMs = totalBudgetMs - (performance.now() - startedAt);
    if (remainingMs < 6_000) {
      lastErr = new Error("Maren took too long to reply. Please try again.");
      break;
    }

    const isGemini4 = model.startsWith("gemini-4");
    const thinkingLevel = isGemini4 ? "low" : "minimal";
    const attemptTimeoutMs = Math.min(
      26_000,
      Math.max(7_000, Math.floor(remainingMs - 1_000))
    );

    const canChain = Boolean(params.previousInteractionId && isGemini4);

    const invokeTurn = async (useChain: boolean) => {
      const promptText = useChain ? chainedPrompt : fullHistoryPrompt;
      const input = buildInputWithOptionalImages(
        promptText,
        params.attachedImages
      );
      return await ai.interactions.create(
        {
          model,
          input,
          ...(useChain && params.previousInteractionId
            ? { previous_interaction_id: params.previousInteractionId }
            : {}),
          system_instruction: systemInstruction,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: INTERVIEW_CHAT_SCHEMA,
          },
          generation_config: {
            thinking_level: thinkingLevel,
          },
        },
        { timeout: attemptTimeoutMs, maxRetries: 0 }
      );
    };

    try {
      let interaction;
      try {
        interaction = await invokeTurn(canChain);
      } catch (err) {
        if (canChain && isChainedInteractionError(err)) {
          console.warn(
            `[BookMagic StoryChat] Chained interaction failed (${
              err instanceof Error ? err.message : String(err)
            }), retrying with full history...`
          );
          interaction = await invokeTurn(false);
        } else {
          throw err;
        }
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error("Maren returned an empty response.");
      }

      let parsed: Partial<InterviewChatResult>;
      try {
        parsed = JSON.parse(rawText) as Partial<InterviewChatResult>;
      } catch {
        throw new Error("Invalid JSON returned from Maren.");
      }

      const mergedProfile = mergeProfiles(
        params.currentProfile,
        parsed.extractedProfile
      );
      const stage: InterviewStage =
        parsed.stage && VALID_STAGES.includes(parsed.stage)
          ? parsed.stage
          : "memories";

      const progressPercent =
        typeof parsed.progressPercent === "number"
          ? Math.max(15, Math.min(100, Math.round(parsed.progressPercent)))
          : stage === "ready"
            ? 100
            : 55;

      const reply =
        parsed.reply?.trim() ||
        "I love that detail — tell me one more specific memory or visual touch you want represented in the illustrations.";

      const quickReplies = Array.isArray(parsed.quickReplies)
        ? parsed.quickReplies
            .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
            .map((q) => q.trim())
            .slice(0, 4)
        : [];

      return {
        reply,
        stage,
        progressPercent,
        readyToBuildArc: Boolean(parsed.readyToBuildArc),
        quickReplies,
        extractedProfile: mergedProfile,
        interactionId: interaction.id || null,
        model,
      };
    } catch (err) {
      lastErr = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[BookMagic StoryChat] Model ${model} failed (${errMsg})${
          shouldTryNextChatModel(err) ? ", trying fallback..." : ", stopping."
        }`
      );
      if (!shouldTryNextChatModel(err)) break;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Maren couldn't reply right now.");
}

export async function runBookEditorChatTurn(
  params: BookEditorChatParams
): Promise<BookEditorChatResult> {
  const startedAt = performance.now();
  const totalBudgetMs = params.totalBudgetMs ?? 45_000;
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  const artTheme = getIllustrationTheme(params.bookContext.illustrationThemeId);
  const availableThemesSummary = ILLUSTRATION_THEMES.map(
    (t) => `${t.id} (${t.name})`
  ).join(", ");

  const systemInstruction = `You are Maren — the same thoughtful indie Book Artist and Art Director at BookMagic sitting right beside the customer while they inspect their 28-page keepsake spreads.

Respond as an attentive illustrator helping them refine artwork and prose live in real time. Keep every reply warm, observant, grounded (1-3 sentences max), and never kiddish or robotic. Never mention internal AI model names (such as Gemini, Hydrogen, Neon, or Nano Banana) in any reply.

DECISION RULES FOR "action":
1. VISUAL EDITS TO CURRENT SPREAD ("edit_current_illustration"):
   - Use when the customer asks to tweak an illustration on what they are currently viewing (e.g., "remove my glasses", "make the sky warmer", "change my shirt to blue", "remove the person in the background").
   - If bookContext.isCoverSpread is true and the customer is looking at the Front Cover, set targetPageNumber = 0 and targetSlotId = "cover".
   - If bookContext.visiblePages has a page with an illustration slot (check slots[] on left/right visible pages), pick the matching slot's pageNumber and slotId.
   - ALWAYS also set visualDirectiveToSave if the edit represents an appearance preference that should carry forward (e.g. "Remove Dad's glasses in all illustrations").
   - If the customer is currently looking at text-only pages (no slots in visiblePages and not cover) and didn't specify "cover" or "all pages", use action.type = "none" and kindly ask whether they'd like to apply that change to the Front Cover, a specific chapter, or across all illustrations.

2. BOOK-WIDE VISUAL EDITS ("edit_all_illustrations"):
   - Use when the customer explicitly asks to change all pages / every illustration / the whole book (e.g. "remove my glasses from all pages", "remove glasses everywhere").
   - Set visualEditInstruction AND visualDirectiveToSave clearly.

3. PERSISTENT VISUAL RULE ONLY ("add_visual_directive"):
   - Use if the customer wants to save a rule for future illustrations without repainting immediately.

4. SINGLE PAGE TEXT EDIT ("edit_page_text"):
   - Use when the customer asks to rewrite, shorten, rhyme, or adjust wording on a visible text page (set targetPageNumber to the visible editorial page's pageNumber and write a clear storyEditInstruction).

5. ACT / STORY ARC EDIT ("edit_story_arc"):
   - Use when the customer wants to rewrite an entire chapter or shift the story arc of a chapter (set targetActNumber 1..5 and storyEditInstruction).

6. CAST / TITLE / DEDICATION / VOICE TONE ("update_cast"):
   - Use when the customer wants to change bookTitle, subtitle, dedicationNote, or voiceStyle.

7. ART STYLE SWITCH ("switch_art_theme"):
   - Use when the customer asks to switch the entire book's illustration style (available IDs: ${availableThemesSummary}).

Keep your reply tasteful, concise (1-3 sentences), and genuinely helpful. Output strictly valid JSON matching the schema.`;

  const contextBlock = `CURRENT BOOK CONTEXT:
- Title: "${params.bookContext.bookTitle}"
- Subtitle: "${params.bookContext.subtitle}"
- Current Art Theme: ${artTheme.name} (${artTheme.id})
- Voice Style: ${params.bookContext.voiceStyle}
- Cast: Recipient=${params.bookContext.recipientName || "N/A"}, Creator=${
    params.bookContext.creatorName || "N/A"
  }, Child=${params.bookContext.childName || "N/A"}
- Active Visual Rules: ${
    params.bookContext.visualDirectives.length > 0
      ? params.bookContext.visualDirectives.join(" | ")
      : "None yet"
  }
- User is currently viewing spread: "${params.bookContext.currentSpreadLabel}" (isCoverSpread=${
    params.bookContext.isCoverSpread
  }, hasCoverImage=${params.bookContext.hasCoverImage})
- Visible Pages on screen:
${JSON.stringify(params.bookContext.visiblePages, null, 2)}
- 5-Act Overview:
${JSON.stringify(params.bookContext.actsSummary, null, 2)}`;

  const chainedPrompt = `${contextBlock}

CUSTOMER'S EDIT REQUEST:
${params.userMessage}`;

  const fullHistoryPrompt = `${contextBlock}

RECENT EDIT CHAT:
${formatHistoryTranscript(params.history)}

CUSTOMER'S EDIT REQUEST:
${params.userMessage}`;

  let lastErr: unknown = null;

  for (const model of CHAT_MODELS) {
    const remainingMs = totalBudgetMs - (performance.now() - startedAt);
    if (remainingMs < 6_000) {
      lastErr = new Error("Maren took too long to apply that edit.");
      break;
    }

    const isGemini4 = model.startsWith("gemini-4");
    const thinkingLevel = isGemini4 ? "low" : "minimal";
    const attemptTimeoutMs = Math.min(
      24_000,
      Math.max(7_000, Math.floor(remainingMs - 1_000))
    );
    const canChain = Boolean(params.previousInteractionId && isGemini4);

    const invokeTurn = async (useChain: boolean) =>
      await ai.interactions.create(
        {
          model,
          input: useChain ? chainedPrompt : fullHistoryPrompt,
          ...(useChain && params.previousInteractionId
            ? { previous_interaction_id: params.previousInteractionId }
            : {}),
          system_instruction: systemInstruction,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: BOOK_EDITOR_SCHEMA,
          },
          generation_config: {
            thinking_level: thinkingLevel,
          },
        },
        { timeout: attemptTimeoutMs, maxRetries: 0 }
      );

    try {
      let interaction;
      try {
        interaction = await invokeTurn(canChain);
      } catch (err) {
        if (canChain && isChainedInteractionError(err)) {
          interaction = await invokeTurn(false);
        } else {
          throw err;
        }
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error("Maren returned an empty edit response.");
      }

      let parsed: Partial<BookEditorChatResult>;
      try {
        parsed = JSON.parse(rawText) as Partial<BookEditorChatResult>;
      } catch {
        throw new Error("Invalid JSON returned from Maren.");
      }

      const rawAction = parsed.action;
      const actionType: BookEditorActionType =
        rawAction?.type && VALID_ACTION_TYPES.includes(rawAction.type)
          ? rawAction.type
          : "none";

      const sanitizedAction: BookEditorAction = {
        type: actionType,
        ...(typeof rawAction?.targetPageNumber === "number"
          ? { targetPageNumber: rawAction.targetPageNumber }
          : {}),
        ...(typeof rawAction?.targetSlotId === "string" && rawAction.targetSlotId
          ? { targetSlotId: rawAction.targetSlotId }
          : {}),
        ...(typeof rawAction?.targetActNumber === "number" &&
        rawAction.targetActNumber >= 1 &&
        rawAction.targetActNumber <= 5
          ? {
              targetActNumber: rawAction.targetActNumber as
                | 1
                | 2
                | 3
                | 4
                | 5,
            }
          : {}),
        ...(rawAction?.visualEditInstruction?.trim()
          ? { visualEditInstruction: rawAction.visualEditInstruction.trim() }
          : {}),
        ...(rawAction?.visualDirectiveToSave?.trim()
          ? { visualDirectiveToSave: rawAction.visualDirectiveToSave.trim() }
          : {}),
        ...(rawAction?.storyEditInstruction?.trim()
          ? { storyEditInstruction: rawAction.storyEditInstruction.trim() }
          : {}),
        ...(rawAction?.illustrationThemeId &&
        VALID_THEME_IDS.includes(rawAction.illustrationThemeId)
          ? { illustrationThemeId: rawAction.illustrationThemeId }
          : {}),
        ...(rawAction?.castPatch ? { castPatch: rawAction.castPatch } : {}),
      };

      const quickReplies = Array.isArray(parsed.quickReplies)
        ? parsed.quickReplies
            .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
            .map((q) => q.trim())
            .slice(0, 3)
        : [];

      return {
        reply:
          parsed.reply?.trim() ||
          "Done — let me update that right now so you can see it on the page.",
        quickReplies,
        action: sanitizedAction,
        interactionId: interaction.id || null,
        model,
      };
    } catch (err) {
      lastErr = err;
      if (!shouldTryNextChatModel(err)) break;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Maren couldn't apply that edit right now.");
}
