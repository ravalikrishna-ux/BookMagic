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
  OCCASION_SPECS,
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

function cleanExtractedName(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const word = raw.trim().replace(/[^a-zA-Z'-]/g, "");
  if (word.length < 2 || word.length > 22) return undefined;
  const stopWords = new Set([
    "a",
    "an",
    "the",
    "my",
    "our",
    "your",
    "his",
    "her",
    "their",
    "this",
    "that",
    "is",
    "was",
    "are",
    "be",
    "am",
    "me",
    "you",
    "we",
    "us",
    "they",
    "them",
    "it",
    "he",
    "she",
    "who",
    "turning",
    "turns",
    "turn",
    "age",
    "old",
    "years",
    "year",
    "child",
    "children",
    "kid",
    "kids",
    "son",
    "daughter",
    "baby",
    "toddler",
    "little",
    "mom",
    "dad",
    "parent",
    "parents",
    "family",
    "book",
    "gift",
    "trip",
    "story",
    "memory",
    "home",
    "and",
    "or",
    "for",
    "with",
    "from",
    "to",
    "in",
    "at",
    "on",
    "plus",
    "just",
    "only",
    "one",
    "two",
  ]);
  if (stopWords.has(word.toLowerCase())) return undefined;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function detectOccasion(text: string, current?: OccasionId): OccasionId | undefined {
  const low = text.toLowerCase();
  if (
    low.includes("mother") ||
    low.includes("for mom") ||
    low.includes("to mom") ||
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
    low.includes("paris") ||
    low.includes("aquarium")
  ) {
    return "family_vacation";
  }
  if (
    low.includes("valentine") ||
    low.includes("love story") ||
    low.includes("anniversary") ||
    low.includes("partner")
  ) {
    return "valentines";
  }
  if (low.includes("first birthday") || low.includes("1st birthday") || low.includes("turning one")) {
    return "first_birthday";
  }
  if (low.includes("for my child") || low.includes("milestone gift")) {
    return current || "custom";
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

  // Natural freeform extraction for child name, age, recipient, creator, and companions
  const recipientMatch =
    clean.match(/mom\s*(?:is|named|:)\s*([a-zA-Z'-]+)/i) ||
    clean.match(/\bfor\s+(?:my\s+)?(?:partner|wife|husband|mom|friend)\s+([a-zA-Z'-]+)/i);
  const creatorMatch =
    clean.match(/(?:i'm|i am|my name is)\s+([a-zA-Z'-]+)/i) ||
    clean.match(/\bfrom\s+([a-zA-Z'-]+)/i);
  const childMatch =
    clean.match(
      /(?:daughter|son|child|kid|baby|toddler|nephew|niece|grandchild)\s+(?:named\s+|is\s+)?([a-zA-Z'-]+)/i
    ) ||
    clean.match(/\b(?:took|for)\s+([A-Z][a-zA-Z'-]+)\s*\(?\s*(?:age|is\s+\d|,?\s*\d)/i);
  const ageMatch =
    clean.match(/\bage\s*(\d{1,2})\b/i) ||
    clean.match(/(\d{1,2})\s*(?:-?\s*years?\s*old|\s*yr\s*old|\s*yo\b)/i) ||
    clean.match(
      /(?:daughter|son|child|kid|baby)\s+[a-zA-Z'-]+(?:\s+is|,)?\s+(\d{1,2})\b/i
    );
  const companionMatch = clean.match(
    /\bwith\s+(?:(?:my|our|her|his)\s+)?((?:grandma|grandmother|grandpa|grandfather|nana|papa|aunt|auntie|uncle|sister|brother)\s+[a-zA-Z'-]+)/i
  );
  const destMatch = clean.match(
    /\b(?:to|in|at|visited)\s+(Disney(?:\s+World)?|Japan|Hawaii|Paris|the aquarium|the beach|the zoo|the mountains|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/
  );

  const parsedRecipient =
    cleanExtractedName(recipientMatch?.[1]) ||
    (/\bfrom me to mom\b|\bgift for mom\b/i.test(clean) && !currentProfile.recipientName
      ? "Mom"
      : undefined);
  const parsedCreator = cleanExtractedName(creatorMatch?.[1]);
  const parsedChild = cleanExtractedName(childMatch?.[1]);
  const parsedAge = ageMatch
    ? (ageMatch[1] || ageMatch[2] || ageMatch[3] || "").trim()
    : undefined;
  const parsedBuddy = companionMatch?.[1]?.trim();

  const isMenuButton =
    low === "a book for my child" ||
    low === "a gift for mom" ||
    low === "a family trip memory book" ||
    low === "a partner / anniversary gift" ||
    low === "help me pick an edition" ||
    low === "help me pick an art style" ||
    low === "just me and my child" ||
    low === "whole family trip" ||
    low === "from me to mom" ||
    low === "from me & the kids" ||
    low === "her first mother's day" ||
    low === "just the two of us" ||
    low === "us plus our child(ren)" ||
    low === "just the birthday star" ||
    low === "with parents & family";

  const shouldRecordMemory =
    !isMenuButton &&
    !detectedDirective &&
    (userTurnCount >= 2 ||
      clean.length > 35 ||
      low.includes("remember") ||
      low.includes("favorite") ||
      low.includes("always") ||
      low.includes("loved") ||
      low.includes("laughed"));

  const nextMemories = dedupeList([
    ...(currentProfile.keyMemories || []),
    shouldRecordMemory ? clean : undefined,
  ]);

  const rawDest = destMatch?.[1]?.trim();
  const validDest =
    rawDest &&
    !/^(Mom|Dad|My|Me|Us|The|A|Home)$/i.test(rawDest)
      ? rawDest.replace(/^the\s+/i, "")
      : undefined;

  const updatedProfile: InterviewExtractedProfile = {
    ...currentProfile,
    occasion: nextOccasion,
    illustrationThemeId: nextTheme,
    voiceStyle: nextVoice,
    recipientName: parsedRecipient || currentProfile.recipientName,
    creatorName: parsedCreator || currentProfile.creatorName,
    childName: parsedChild || currentProfile.childName,
    childAgeOnTrip: parsedAge || currentProfile.childAgeOnTrip,
    travelBuddy: parsedBuddy || currentProfile.travelBuddy,
    tripDestination: validDest || currentProfile.tripDestination,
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
        "If this book celebrates Mom or your partner, start with the Keepsake Book for Mom edition. If you want to capture a trip or childhood season for your child, go with Memory Book so it feels like a story made just for them!",
      stage: "occasion",
      progressPercent: 20,
      readyToBuildArc: false,
      quickReplies: [
        "A book for my child",
        "A gift for Mom",
        "A family trip memory book",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (low.includes("pick an art style") || low.includes("choose an art style")) {
    return {
      reply:
        "Warm Watercolor or Storybook Gouache gives portraits an airy, hand-painted keepsake warmth. Pixar Realistic or Studio Ghibli works wonderfully if you want crisp expressions and glowing outdoor color!",
      stage: "style_and_details",
      progressPercent: 50,
      readyToBuildArc: false,
      quickReplies: [
        "Warm Watercolor",
        "Pixar Realistic",
        "Studio Ghibli",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  const hasConfirmedPeople = Boolean(
    updatedProfile.childName ||
      updatedProfile.recipientName ||
      updatedProfile.creatorName ||
      updatedProfile.travelBuddy
  );

  if (!hasConfirmedPeople && !wantsToBuildNow) {
    let castQuestion =
      "I'd love to help craft this! Before we sketch any pages, tell me who's actually in the book — names, your child's age (if children are in it), and anyone else joining the story.";
    if (low.includes("child") || nextOccasion === "family_vacation" || nextOccasion === "first_birthday") {
      castQuestion =
        "I'd love to illustrate a book for your child! First, tell me a bit about them — what's their name, how old are they, and is anyone else joining them in the story?";
    } else if (nextOccasion === "mothers_day") {
      castQuestion =
        "Let's make Mom's book feel unmistakably personal! Before we plan pages, tell me what you call Mom (or her name), who the book is from, and if any children are included.";
    } else if (nextOccasion === "valentines") {
      castQuestion =
        "Let's start with the people in the story! Tell me your names, and whether anyone else (like children or a pet) should be included.";
    }

    return {
      reply: castQuestion,
      stage: "cast",
      progressPercent: 30,
      readyToBuildArc: false,
      quickReplies: [],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (wantsToBuildNow || (userTurnCount >= 4 && hasConfirmedPeople)) {
    return {
      reply:
        "I have everything I need to put your 5-chapter draft together! Hit 'Create My Story' whenever you're ready, and you can still tweak every line, photo, or detail afterwards.",
      stage: "ready",
      progressPercent: 100,
      readyToBuildArc: true,
      quickReplies: [
        "Create my story now",
        "Remove glasses in illustrations",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  const starringSummary = dedupeList([
    updatedProfile.childName
      ? `${updatedProfile.childName}${updatedProfile.childAgeOnTrip ? ` (${updatedProfile.childAgeOnTrip})` : ""}`
      : undefined,
    updatedProfile.recipientName,
    updatedProfile.creatorName,
    updatedProfile.travelBuddy,
  ]).join(", ");

  if (userTurnCount <= 2 || nextMemories.length === 0) {
    const promptSubject =
      updatedProfile.childName || updatedProfile.recipientName || starringSummary || "everyone";
    return {
      reply: `Got it — ${starringSummary || "your cast"} ${
        updatedProfile.tripDestination ? `in ${updatedProfile.tripDestination}` : ""
      } is on the canvas! Now tell me 1 or 2 real moments, quirky habits, or favorite memories with ${promptSubject} so the scenes feel genuinely theirs.`,
      stage: "memories",
      progressPercent: 60,
      readyToBuildArc: false,
      quickReplies: [
        "A funny everyday moment",
        "Something they always say",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  if (userTurnCount === 3) {
    return {
      reply:
        "Those details are going to make the illustrations come alive! Which art style fits best, and are there any visual notes I should keep in mind (like removing glasses or keeping a favorite outfit)?",
      stage: "style_and_details",
      progressPercent: 85,
      readyToBuildArc: true,
      quickReplies: [
        "Warm Watercolor",
        "Pixar Realistic",
        uploadedPhotoCount === 0 ? "I'll add photos next" : "Create my story now",
      ],
      extractedProfile: updatedProfile,
      model: "studio",
    };
  }

  return {
    reply:
      "I've saved all of that to your blueprint! Ready for me to weave these details into your 5-chapter story outline?",
    stage: "ready",
    progressPercent: 95,
    readyToBuildArc: true,
    quickReplies: ["Create my story now", "Add one more detail"],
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

  const otherSpecs = OCCASION_SPECS.filter((s) => s.id !== occasion);

  const staleTitle =
    !project.cast.bookTitle.trim() ||
    otherSpecs.some((s) =>
      s.titlePresets.some((p) => p.title === project.cast.bookTitle)
    );
  const staleSubtitle =
    !project.cast.subtitle.trim() ||
    otherSpecs.some((s) =>
      s.titlePresets.some((p) => p.subtitle === project.cast.subtitle)
    );
  const staleRole =
    !project.cast.recipientRole.trim() ||
    otherSpecs.some((s) => s.defaultRecipientRole === project.cast.recipientRole);
  const staleOccasionLabel =
    !project.cast.occasionLabel?.trim() ||
    otherSpecs.some((s) => s.title === project.cast.occasionLabel);

  const destinationTitle = profile.tripDestination
    ? profile.tripDestination
        .replace(/^(the|a|an)\s+/i, "")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : "";
  const personalizedDefaultTitle =
    occasion === "family_vacation" && profile.childName && destinationTitle
      ? `${profile.childName}'s ${destinationTitle} Adventure`
      : spec.titlePresets[0].title;

  const normalizedActs = seededActs.map((act, idx) => {
    const staleChapter =
      !act.chapterTitle.trim() ||
      otherSpecs.some((s) => s.acts[idx]?.title === act.chapterTitle);
    return staleChapter && spec.acts[idx]
      ? { ...act, chapterTitle: spec.acts[idx].title }
      : act;
  }) as typeof seededActs;

  const seededProject: KeepsakeProject = {
    ...project,
    occasion,
    cast: {
      ...project.cast,
      occasionLabel:
        profile.occasionLabel ||
        (staleOccasionLabel ? spec.title : project.cast.occasionLabel),
      recipientName: profile.recipientName || project.cast.recipientName,
      recipientRole:
        profile.recipientRole ||
        (staleRole ? spec.defaultRecipientRole : project.cast.recipientRole),
      creatorName: profile.creatorName || project.cast.creatorName,
      childName: profile.childName || project.cast.childName,
      childAgeOnTrip: profile.childAgeOnTrip || project.cast.childAgeOnTrip,
      tripDestination: profile.tripDestination || project.cast.tripDestination,
      tripDates: profile.tripDates || project.cast.tripDates,
      travelBuddy: profile.travelBuddy || project.cast.travelBuddy,
      bookTitle:
        profile.suggestedTitle ||
        (staleTitle ? personalizedDefaultTitle : project.cast.bookTitle),
      subtitle:
        profile.suggestedSubtitle ||
        (staleSubtitle ? spec.titlePresets[0].subtitle : project.cast.subtitle),
      illustrationThemeId:
        profile.illustrationThemeId || project.cast.illustrationThemeId,
      voiceStyle: profile.voiceStyle || project.cast.voiceStyle,
      visualDirectives: directives,
    },
    acts: normalizedActs,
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
      polished.cast.recipientName || polished.cast.childName || "the people you love"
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
