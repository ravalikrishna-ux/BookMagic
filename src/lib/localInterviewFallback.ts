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
    low.includes("create my story") ||
    low.includes("ready to build") ||
    low.includes("looks good");

  if (low.includes("help me pick") && low.includes("edition")) {
    return {
      reply:
        "If this celebrates Mom or a relationship, choose 'A Keepsake Book for Mom' for tender daily rituals. If it's a family trip or milestone with kids, choose 'Lock Down a Big Memory' so it reads like a shared heirloom adventure.",
      stage: "occasion",
      progressPercent: 25,
      readyToBuildArc: false,
      quickReplies: [
        "A Mother's Day gift for Mom",
        "A family trip memory book",
        "Our love story / Anniversary",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (low.includes("pick an art style") || low.includes("choose an art style")) {
    return {
      reply:
        "For heirloom gifts, Warm Watercolor or Storybook Gouache gives portraits an editorial, painted warmth. If your photos have bright playful outdoor light, Pixar Realistic or Studio Ghibli keeps expressions crisp and vivid.",
      stage: "style_and_details",
      progressPercent: 45,
      readyToBuildArc: false,
      quickReplies: [
        "Warm Watercolor sounds timeless",
        "Pixar Realistic for crisp portraits",
        "Studio Ghibli in soft golden light",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (wantsToBuildNow || userTurnCount >= 4) {
    return {
      reply:
        "We have rich material to work with. Tap 'Create My Story' and I'll arrange your 5 chapters — we can still adjust photos, likeness details, or wording after you preview it.",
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
        "Wonderful choice — knowing who the book is honoring sets the entire visual direction. Could you tell me the names of the people starring in it (and children's ages, if they're part of the story)?",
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
        "Thank you — noted. Now share 1 or 2 real everyday moments, small rituals, or things they always say that will make the pages unmistakably theirs.",
      stage: "memories",
      progressPercent: 60,
      readyToBuildArc: false,
      quickReplies: [
        "Sunday pancakes & kitchen dancing",
        "Obsessed with hotel elevators & ice cream",
        "Evening walks & bedtime stories",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (userTurnCount === 3) {
    return {
      reply:
        "Those real-life details are what give illustrations heart. Which art style suits your photos best, and is there anything specific I should watch for in how someone looks — like removing glasses or keeping a favorite outfit?",
      stage: "style_and_details",
      progressPercent: 85,
      readyToBuildArc: true,
      quickReplies: [
        "Warm Watercolor & please remove my glasses",
        "Pixar Realistic, warm literary tone",
        uploadedPhotoCount === 0 ? "I'll add photos next!" : "Create my story now",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  return {
    reply:
      "Got it — noted on your blueprint. Ready for me to pull these pieces together into your 5-chapter story outline?",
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
        "You're looking at a text spread right now. Would you like me to apply that visual change to the Front Cover, or save it as a rule across all 12 illustrated spreads?",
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
      reply: `Add a studio key in Settings to have me rewrite spreads directly here — or click 'Edit Text' on Page ${editorialPage.pageNumber} right beside us to tweak it live.`,
      quickReplies: ["Open Settings", "Edit Cover art"],
      action: { type: "none" },
    };
  }

  return {
    reply:
      "You're in Preview Mode right now. Add a studio key in Settings if you'd like me to repaint spreads, adjust lighting, or rewrite pages directly on the canvas.",
    quickReplies: ["Remove my glasses on all pages", "Open Settings"],
    action: { type: "none" },
  };
}
