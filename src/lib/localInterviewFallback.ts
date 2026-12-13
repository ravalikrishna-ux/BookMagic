import { polishProjectLocally } from "./keepsakePaginator";
import {
  ActInput,
  BookEditorAction,
  BookPageSpec,
  GeneratedStoryArc,
  ILLUSTRATION_THEMES,
  IllustrationThemeId,
  InterviewExtractedProfile,
  InterviewStage,
  KeepsakeProject,
  OccasionId,
  StoryArcActPlan,
  getOccasionSpec,
} from "./keepsakeTypes";
import type { BookEditorContext } from "./serverStoryChat";

export interface LocalInterviewTurnResult {
  reply: string;
  stage: InterviewStage;
  progressPercent: number;
  readyToBuildArc: boolean;
  quickReplies: string[];
  extractedProfile: InterviewExtractedProfile;
  model: string;
}

function dedupeList(items: (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item?.trim() || "";
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function extractVisualDirective(text: string): string | null {
  const lower = text.toLowerCase();
  if (
    lower.includes("remove my glasses") ||
    lower.includes("no glasses") ||
    lower.includes("without glasses") ||
    lower.includes("remove glasses") ||
    lower.includes("take off glasses") ||
    lower.includes("take off my glasses")
  ) {
    return "Remove glasses in all illustrations";
  }
  if (
    lower.includes("remove") ||
    lower.includes("without ") ||
    lower.includes("no hats") ||
    lower.includes("change shirt") ||
    lower.includes("change hair") ||
    lower.includes("wear ") ||
    lower.includes("wearing ")
  ) {
    return text.trim().slice(0, 120);
  }
  return null;
}

function detectOccasion(text: string, current?: OccasionId): OccasionId | undefined {
  const low = text.toLowerCase();
  if (
    low.includes("mother") ||
    low.includes("mom") ||
    low.includes("mama")
  ) {
    return "mothers_day";
  }
  if (
    low.includes("trip") ||
    low.includes("vacation") ||
    low.includes("disney") ||
    low.includes("japan") ||
    low.includes("beach") ||
    low.includes("travel") ||
    low.includes("hawaii") ||
    low.includes("paris")
  ) {
    return "family_vacation";
  }
  if (low.includes("valentine") || low.includes("love story") || low.includes("anniversary")) {
    return "valentines";
  }
  if (low.includes("first birthday") || low.includes("1st birthday") || low.includes("turning one")) {
    return "first_birthday";
  }
  return current;
}

function detectThemeId(
  text: string,
  current?: IllustrationThemeId
): IllustrationThemeId | undefined {
  const low = text.toLowerCase();
  for (const theme of ILLUSTRATION_THEMES) {
    if (low.includes(theme.name.toLowerCase()) || low.includes(theme.id)) {
      return theme.id;
    }
  }
  if (low.includes("pixar") || low.includes("3d")) return "pixar_realistic";
  if (low.includes("ghibli") || low.includes("anime")) return "studio_ghibli";
  if (low.includes("watercolor")) return "warm_watercolor";
  if (low.includes("gouache")) return "storybook_gouache";
  if (low.includes("crayon")) return "crayon";
  if (low.includes("bob ross") || low.includes("oil")) return "bob_ross";
  return current;
}

export function runLocalInterviewFallback(
  userText: string,
  currentProfile: InterviewExtractedProfile,
  userTurnCount: number,
  uploadedPhotoCount: number
): LocalInterviewTurnResult {
  const clean = userText.trim();
  const low = clean.toLowerCase();

  const nextOccasion = detectOccasion(clean, currentProfile.occasion);
  const nextTheme = detectThemeId(clean, currentProfile.illustrationThemeId);
  const nextVoice =
    low.includes("rhyme")
      ? "gentle_rhyme"
      : low.includes("playful") || low.includes("funny")
        ? "conversational"
        : currentProfile.voiceStyle;

  const detectedDirective = extractVisualDirective(clean);
  const nextDirectives = dedupeList([
    ...(currentProfile.visualDirectives || []),
    detectedDirective || undefined,
  ]);

  // Capture names if formatted simply (e.g. "Mom is Maya, I'm Sam, baby is Leo")
  const recipientMatch = clean.match(/mom\s*(?:is|named|:)\s*([A-Z][a-z]+)/i);
  const creatorMatch = clean.match(/(?:i'm|i am|dad is|from)\s+([A-Z][a-z]+)/i);
  const childMatch = clean.match(
    /(?:baby|child|son|daughter|kid|took)\s+(?:is\s+|named\s+)?([A-Z][a-z]+)/i
  );
  const destMatch = clean.match(/(?:to|in|at)\s+(Disney(?:\s+World)?|Japan|Hawaii|Paris|the beach|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);

  const shouldRecordMemory =
    userTurnCount >= 2 ||
    clean.length > 35 ||
    low.includes("remember") ||
    low.includes("favorite") ||
    low.includes("always") ||
    low.includes("laughed");

  const nextMemories = dedupeList([
    ...(currentProfile.keyMemories || []),
    shouldRecordMemory && !detectedDirective ? clean : undefined,
  ]);

  const updatedProfile: InterviewExtractedProfile = {
    ...currentProfile,
    occasion: nextOccasion,
    illustrationThemeId: nextTheme,
    voiceStyle: nextVoice,
    recipientName: recipientMatch?.[1] || currentProfile.recipientName,
    creatorName: creatorMatch?.[1] || currentProfile.creatorName,
    childName: childMatch?.[1] || currentProfile.childName,
    tripDestination:
      destMatch?.[1] && !["Mom", "Dad"].includes(destMatch[1])
        ? destMatch[1]
        : currentProfile.tripDestination,
    keyMemories: nextMemories,
    visualDirectives: nextDirectives,
  };

  const wantsToBuildNow =
    low.includes("build the story") ||
    low.includes("build story") ||
    low.includes("ready to build") ||
    low.includes("looks good");

  if (wantsToBuildNow || userTurnCount >= 4) {
    return {
      reply:
        "I have everything I need! Tap 'Create My Story' whenever you're ready — you can still add photos or make tweaks anytime.",
      stage: "ready",
      progressPercent: 100,
      readyToBuildArc: true,
      quickReplies: [
        "Create my story now",
        "Remove my glasses in illustrations",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (userTurnCount <= 1 && !updatedProfile.childName && !updatedProfile.recipientName) {
    return {
      reply:
        "That sounds wonderful! Who are the main stars of the book — could you share their names (and your child's age if they're in it)?",
      stage: "cast",
      progressPercent: 35,
      readyToBuildArc: false,
      quickReplies: [
        "Mom is Maya, I'm Sam, baby Leo (age 2)",
        "My daughter Mia, age 3",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (userTurnCount <= 2) {
    return {
      reply:
        "Love those names! Now share 1 or 2 real favorite memories, funny quirks, or little quotes you want woven into the story.",
      stage: "memories",
      progressPercent: 60,
      readyToBuildArc: false,
      quickReplies: [
        "Sunday pancakes & kitchen dancing",
        "Obsessed with hotel elevators & ice cream",
        "First big belly laugh at bedtime",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (userTurnCount === 3) {
    return {
      reply:
        "Those details are pure gold! Which illustration style & tone feels right (like Pixar 3D, Studio Ghibli, or Watercolor), and are there any visual tweaks you'd like — like removing glasses or changing an outfit?",
      stage: "style_and_details",
      progressPercent: 85,
      readyToBuildArc: true,
      quickReplies: [
        "Pixar 3D & please remove my glasses",
        "Studio Ghibli in bedtime rhyme",
        uploadedPhotoCount === 0 ? "I'll upload photos next!" : "Ready to create my story!",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  return {
    reply:
      "Got it — saved! Ready to turn this into your 5-chapter story?",
    stage: "ready",
    progressPercent: 95,
    readyToBuildArc: true,
    quickReplies: ["Create my story now", "Add one more memory"],
    extractedProfile: updatedProfile,
    model: "studio",
  };
}

export function buildLocalStoryArcFallback(
  project: KeepsakeProject,
  profile: InterviewExtractedProfile,
  revisionInstruction?: string
): GeneratedStoryArc & { updatedVisualDirectives: string[] } {
  const occasion = profile.occasion || project.occasion;
  const spec = getOccasionSpec(occasion);
  const directives = dedupeList([
    ...(project.cast.visualDirectives || []),
    ...(profile.visualDirectives || []),
    revisionInstruction ? extractVisualDirective(revisionInstruction) || undefined : undefined,
  ]);

  const memories = profile.keyMemories || [];
  const seededActs = project.acts.map((act, idx): ActInput => {
    const mem = memories[idx] || "";
    const combinedTranscript =
      [act.rawTranscript.trim(), mem].filter(Boolean).join(" ") ||
      act.rawTranscript;
    return {
      ...act,
      rawTranscript: combinedTranscript,
    };
  }) as KeepsakeProject["acts"];

  const seededProject: KeepsakeProject = {
    ...project,
    occasion,
    cast: {
      ...project.cast,
      occasionLabel: profile.occasionLabel || project.cast.occasionLabel,
      recipientName: profile.recipientName || project.cast.recipientName,
      recipientRole: profile.recipientRole || project.cast.recipientRole,
      creatorName: profile.creatorName || project.cast.creatorName,
      childName: profile.childName || project.cast.childName,
      childAgeOnTrip: profile.childAgeOnTrip || project.cast.childAgeOnTrip,
      tripDestination: profile.tripDestination || project.cast.tripDestination,
      tripDates: profile.tripDates || project.cast.tripDates,
      travelBuddy: profile.travelBuddy || project.cast.travelBuddy,
      bookTitle:
        profile.suggestedTitle ||
        project.cast.bookTitle ||
        spec.titlePresets[0].title,
      subtitle:
        profile.suggestedSubtitle ||
        project.cast.subtitle ||
        spec.titlePresets[0].subtitle,
      illustrationThemeId:
        profile.illustrationThemeId || project.cast.illustrationThemeId,
      voiceStyle: profile.voiceStyle || project.cast.voiceStyle,
      visualDirectives: directives,
    },
    acts: seededActs,
  };

  const polished = polishProjectLocally(seededProject);
  const arcRoles = [
    "Opening Spark",
    "Rising Wonder",
    "Heart of the Story",
    "Quiet Closeness",
    "Warm Resolution",
  ];

  const directiveSuffix =
    directives.length > 0 ? ` Visual rule: ${directives.join("; ")}.` : "";
  const revNote = revisionInstruction?.trim();

  const acts = polished.acts.map((act, idx): StoryArcActPlan => {
    const revApplied =
      revNote && !extractVisualDirective(revNote) && idx === 2
        ? `${act.polishedBeat1} (${revNote})`
        : act.polishedBeat1;
    return {
      actNumber: act.actNumber,
      arcRole: arcRoles[idx] || `Act ${act.actNumber}`,
      chapterTitle: act.chapterTitle,
      beatSummary:
        memories[idx] || spec.acts[idx]?.subtitle || `Chapter ${act.actNumber}`,
      polishedBeat1: revApplied,
      polishedBeat2: act.polishedBeat2,
      pullQuote: act.pullQuote,
      heroScenePrompt: `${act.heroScenePrompt}${directiveSuffix}`,
      companionScenePrompt: `${act.companionScenePrompt}${directiveSuffix}`,
    };
  }) as GeneratedStoryArc["acts"];

  return {
    bookTitle: polished.cast.bookTitle,
    subtitle: polished.cast.subtitle,
    arcSummary: `A 5-act keepsake crafted from your interview for ${
      polished.cast.recipientName || polished.cast.childName || "your family"
    }.${revNote ? ` Latest edit applied: "${revNote}".` : ""}`,
    emotionalTheme:
      occasion === "family_vacation"
        ? "Memories held before they fade"
        : "Everyday love, bound for keeps",
    visualStyleNotes:
      directives.length > 0
        ? `Honoring visual rules: ${directives.join("; ")}.`
        : "Warm, cohesive storybook lighting and expressive faces.",
    dedicationNote: polished.cast.dedicationNote,
    coverScenePrompt: `${polished.coverScenePrompt || ""}${directiveSuffix}`,
    closingScenePrompt: `${polished.closingScenePrompt || ""}${directiveSuffix}`,
    acts,
    updatedVisualDirectives: directives,
    model: "studio",
    generatedAt: new Date().toISOString(),
  };
}

export function runLocalBookEditorFallback(
  userText: string,
  context: BookEditorContext,
  visiblePages: BookPageSpec[]
): { reply: string; quickReplies: string[]; action: BookEditorAction } {
  const clean = userText.trim();
  const low = clean.toLowerCase();

  const wantsAll =
    low.includes("all pages") ||
    low.includes("every page") ||
    low.includes("whole book") ||
    low.includes("everywhere");

  const directive = extractVisualDirective(clean);

  if (directive || low.includes("glasses") || low.includes("shirt") || low.includes("hat")) {
    if (wantsAll) {
      return {
        reply: `Got it! I saved "${directive || clean}" for your book. Choose below to update all pages, or connect your studio key in Settings for live artwork editing.`,
        quickReplies: ["Edit just this spread", "Open Settings"],
        action: {
          type: "edit_all_illustrations",
          visualEditInstruction: clean,
          visualDirectiveToSave: directive || clean,
        },
      };
    }

    if (context.isCoverSpread) {
      return {
        reply: `Applying "${clean}" to the Front Cover and saving it as a book-wide visual rule.`,
        quickReplies: ["Apply to all pages too", "Check Chapter 1"],
        action: {
          type: "edit_current_illustration",
          targetPageNumber: 0,
          targetSlotId: "cover",
          visualEditInstruction: clean,
          visualDirectiveToSave: directive || clean,
        },
      };
    }

    const pageWithSlot = visiblePages.find((p) => p.photoSlots.length > 0);
    if (pageWithSlot && pageWithSlot.photoSlots[0]) {
      return {
        reply: `Applying "${clean}" to Page ${pageWithSlot.pageNumber} and saving it as a visual rule for future art.`,
        quickReplies: ["Apply to all 12 pages", "Undo"],
        action: {
          type: "edit_current_illustration",
          targetPageNumber: pageWithSlot.pageNumber,
          targetSlotId: pageWithSlot.photoSlots[0].slotId,
          visualEditInstruction: clean,
          visualDirectiveToSave: directive || clean,
        },
      };
    }

    return {
      reply:
        "You're currently viewing text-only pages. Would you like me to apply that visual edit to the Front Cover, or save it and update all 12 illustrations?",
      quickReplies: ["Apply to all 12 illustrations", "Go to Front Cover"],
      action: {
        type: "add_visual_directive",
        visualDirectiveToSave: directive || clean,
      },
    };
  }

  const editorialPage = visiblePages.find(
    (p) => p.bodyText && p.photoSlots.length === 0
  );
  if (editorialPage && (low.includes("rhyme") || low.includes("warm") || low.includes("short") || low.includes("text"))) {
    return {
      reply: `Add a studio key in Settings to rewrite pages via chat — or tap 'Edit Text' directly on Page ${editorialPage.pageNumber}!`,
      quickReplies: ["Open Settings", "Edit Cover art"],
      action: { type: "none" },
    };
  }

  return {
    reply:
      "You're in Preview Mode right now. Add a studio key in Settings for live chat edits, story rewrites, and artwork tweaks like 'remove my glasses'!",
    quickReplies: ["Remove my glasses on all pages", "Open Settings"],
    action: { type: "none" },
  };
}
