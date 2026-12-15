import {
  ActInput,
  ActTemplateSpec,
  BookPageSpec,
  KeepsakeProject,
  LocalMediaAsset,
  PageTemplateId,
  PreflightIssue,
  PreflightResult,
  getOccasionSpec,
  isVacationOccasion,
} from "./keepsakeTypes";

export function buildMadLibSentence(
  actSpec: ActTemplateSpec,
  values: Record<string, string>
): string {
  return actSpec.madLibParts
    .map((part) => {
      if (typeof part === "string") return part;
      const val = (values[part.key] || "").trim();
      return val || part.defaultValue;
    })
    .join("");
}

export function getActSeedText(
  act: ActInput,
  actSpec: ActTemplateSpec
): string {
  const transcript = act.rawTranscript.trim();
  const hasMadLibEdits = Object.values(act.madLibsValues || {}).some(
    (v) => v.trim().length > 0
  );
  const madLib = buildMadLibSentence(actSpec, act.madLibsValues || {});
  const chips = act.selectedChips.filter(Boolean);

  if (transcript && hasMadLibEdits) {
    return `${transcript} ${madLib}`;
  }
  if (transcript) return transcript;
  if (hasMadLibEdits || chips.length > 0) {
    const chipLine =
      chips.length > 0
        ? ` We will always remember ${chips.slice(0, 3).join(", ").toLowerCase()}.`
        : "";
    return `${madLib}${chipLine}`;
  }
  return madLib;
}

function splitIntoTwoBeats(raw: string): [string, string] {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    return [cleaned, ""];
  }
  const mid = Math.ceil(sentences.length / 2);
  return [sentences.slice(0, mid).join(" "), sentences.slice(mid).join(" ")];
}

function makePullQuote(
  act: ActInput,
  actSpec: ActTemplateSpec,
  recipient: string,
  child: string,
  isVacation: boolean,
  destination?: string
): string {
  if (act.selectedChips.length > 0) {
    const joined = act.selectedChips.slice(0, 2).join(" & ");
    return isVacation
      ? `“${joined} — the little details we never want to lose.”`
      : `“${joined} — the moments that made us.”`;
  }
  if (isVacation) {
    const place = destination || "this big, bright world";
    const vacationDefaults: Record<number, string> = {
      1: `“Your very first glimpse of ${place}, with eyes wide open.”`,
      2: `“If we could bottle one afternoon forever, it would be this one.”`,
      3: `“We came for the sights and fell in love with all the funny little moments.”`,
      4: `“The best part of ${place} was seeing it together through fresh eyes.”`,
      5: `“Whenever you look back on these pages, know how deeply treasured this season was.”`,
    };
    return vacationDefaults[act.actNumber] || `“${actSpec.subtitle}.”`;
  }
  const hasRecipient = Boolean(recipient.trim());
  const hasChild = Boolean(child.trim());
  const defaults: Record<number, string> = {
    1: `“Every small beginning was quietly leading right here.”`,
    2: hasRecipient
      ? `“Home was never a place — it was always ${recipient}.”`
      : `“Home was never a place — it was the quiet warmth built day by day.”`,
    3: hasChild
      ? `“Before we ever met ${child}, we already held you close in our hearts.”`
      : `“Every ordinary day became a chapter worth keeping.”`,
    4: `“These are the moments that make the whole story worth telling.”`,
    5: `“Today, tomorrow, and every ordinary morning after.”`,
  };
  return defaults[act.actNumber] || `“${actSpec.subtitle}.”`;
}

/**
 * Deterministic, 100% on-device story polish engine (zero network calls).
 * Transforms raw voice transcripts or Mad-Libs + Quick Chips into warm,
 * print-proportioned narrative beats.
 */
export function polishProjectLocally(project: KeepsakeProject): KeepsakeProject {
  const spec = getOccasionSpec(project.occasion);
  const isVacation = isVacationOccasion(project.occasion);
  const rawChild = project.cast.childName.trim();
  const rawRecipient = project.cast.recipientName.trim();
  const rawCreator = project.cast.creatorName.trim();
  const hasChild = Boolean(rawChild);
  const hasRecipient = Boolean(rawRecipient);
  const hasCreator = Boolean(rawCreator);
  const destination = project.cast.tripDestination?.trim() || "a brand-new place";
  const ageOnTrip = project.cast.childAgeOnTrip?.trim() || "";
  const confirmedCrew = Array.from(
    new Set(
      [rawChild, rawRecipient, rawCreator, project.cast.travelBuddy?.trim()].filter(
        Boolean
      )
    )
  );
  const crewLabel =
    confirmedCrew.length > 0
      ? confirmedCrew.join(", ")
      : "the confirmed characters from the story notes";

  const polishedActs = project.acts.map((act, idx): ActInput => {
    const actSpec = spec.acts[idx];
    const seed = getActSeedText(act, actSpec);
    const [b1, b2] = splitIntoTwoBeats(seed);
    const actPlace = act.locationSummary?.trim() || destination;
    const actDate = act.dateSummary?.trim();

    const beat1 = b1;
    let beat2 = b2;

    if (!beat2) {
      if (isVacation) {
        if (project.cast.voiceStyle === "gentle_rhyme") {
          beat2 = `Along the path we wandered through ${actPlace},\nwe saved this bright chapter in a timeless space.`;
        } else if (project.cast.voiceStyle === "conversational") {
          beat2 = `${hasCreator ? `${rawCreator} tucked this memory in right here` : "Every detail here was saved"} so ${actPlace}${
            actDate ? ` (${actDate})` : ""
          } stays vivid every time these pages open${hasChild ? `, ${rawChild}` : ""}.`;
        } else {
          beat2 = `Early memories fade like footprints in sand, yet every time these pages open, ${actPlace} comes rushing back to life${hasChild ? ` for ${rawChild}` : ""}.`;
        }
      } else if (project.cast.voiceStyle === "gentle_rhyme") {
        beat2 =
          hasRecipient && hasChild
            ? `Through every quiet morning and every starry night,\nwith ${rawRecipient} and ${rawChild}, the world feels bright.`
            : hasRecipient
              ? `Through every quiet morning and every starry night,\nwith ${rawRecipient}, every ordinary day feels bright.`
              : `Through every quiet morning and every starry night,\nthese shared small moments glow with golden light.`;
      } else if (project.cast.voiceStyle === "conversational") {
        beat2 = `Looking back now, it is the small, real details like this that ${
          hasCreator ? `${rawCreator} never wants` : "stay closest"
        } to heart — the moments that gave this story shape.`;
      } else {
        beat2 = `Time moves quickly, and days blur at the edges, yet this chapter stays bright${
          hasRecipient && hasChild
            ? ` — a quiet reflection of how deeply ${rawRecipient} and ${rawChild} are loved`
            : hasRecipient
              ? ` — a quiet reflection of how deeply ${rawRecipient} is loved`
              : hasChild
                ? ` — a quiet reflection of how deeply ${rawChild} is loved`
                : ""
        }.`;
      }
    }

    const pullQuote =
      act.pullQuote.trim() ||
      makePullQuote(act, actSpec, rawRecipient, rawChild, isVacation, actPlace);

    const chapterTitle =
      act.chapterTitle.trim() && act.chapterTitle.trim() !== actSpec.title
        ? act.chapterTitle.trim()
        : isVacation && act.locationSummary?.trim()
          ? `${actSpec.title}: ${act.locationSummary.split("→")[0].trim()}`
          : actSpec.title;

    const heroStagingCues = [
      "Wide establishing composition capturing the opening atmosphere, front three-quarter expressions, and welcoming spatial depth.",
      "Dynamic medium action composition mid-moment with lively movement, diagonal perspective, and local props.",
      "Sweeping scenic centerpiece shot surrounded by atmospheric details, natural framing, and expressive faces.",
      "Fresh low-three-quarter perspective highlighting a memorable turning point and vibrant light.",
      "Celebratory medium-wide composition bathed in warm afternoon glow and joyful family closeness.",
    ];
    const companionStagingCues = [
      "Intimate close-up vignette focusing on tactile tiny details, expressive eyes, and cozy warmth.",
      "Playful slightly-elevated or side-angle storytelling vignette framed by charming props and background details.",
      "Cozy quiet two-shot / close huddle with soft golden side-lighting and gentle foreground foliage or textures.",
      "Tender seated or sheltered twilight composition sharing quiet laughter under warm ambient light.",
      "Reflective heirloom keepsake vignette with meaningful mementos and soft golden bokeh.",
    ];
    const heroCue = heroStagingCues[idx % heroStagingCues.length];
    const companionCue = companionStagingCues[idx % companionStagingCues.length];

    const heroScenePrompt =
      act.heroScenePrompt?.trim() ||
      (isVacation
        ? `Heartwarming travel storybook scene in ${actPlace}${
            actDate ? ` (${actDate})` : ""
          } for "${chapterTitle}": ${beat1}. Featuring ONLY ${crewLabel}${ageOnTrip ? ` (${ageOnTrip})` : ""}. ${heroCue}`
        : `Heartwarming storybook scene for "${chapterTitle}": ${beat1}. Featuring ONLY ${crewLabel}. ${heroCue}`);

    const companionScenePrompt =
      act.companionScenePrompt?.trim() ||
      (isVacation
        ? `Distinct companion travel vignette in ${actPlace} for "${chapterTitle}" with ${crewLabel}: ${beat2}. ${companionCue}`
        : `Distinct companion emotional vignette for "${chapterTitle}" with ${crewLabel}: ${beat2}. ${companionCue}`);

    return {
      ...act,
      chapterTitle,
      polishedBeat1: act.polishedBeat1.trim() || beat1,
      polishedBeat2: act.polishedBeat2.trim() || beat2,
      pullQuote,
      heroScenePrompt,
      companionScenePrompt,
    };
  }) as [ActInput, ActInput, ActInput, ActInput, ActInput];

  const defaultDedication =
    project.cast.dedicationNote.trim() ||
    (isVacation
      ? `${hasChild ? `For ${rawChild} —\n` : ""}So the wonder of ${destination} stays bright across the years — every small detail kept here in these pages.${hasCreator ? `\n\nLove always,\n${rawCreator}` : ""}`
      : `${hasRecipient ? `For ${rawRecipient} —\n` : hasChild ? `For ${rawChild} —\n` : ""}For every quiet sacrifice, every laugh, and all the warmth captured in these pages.${hasCreator ? `\n\nWith all my heart,\n${rawCreator}` : ""}`);

  const coverScenePrompt =
    project.coverScenePrompt?.trim() ||
    (isVacation
      ? `Joyful, luminous travel storybook cover scene in ${destination} for "${project.cast.bookTitle || spec.titlePresets[0].title}" featuring ONLY ${crewLabel}${ageOnTrip ? ` (${ageOnTrip})` : ""} in golden-hour warmth with scenic travel details.`
      : `Joyful, luminous storybook cover scene for "${project.cast.bookTitle || spec.titlePresets[0].title}" featuring ONLY ${crewLabel} together in golden-hour warmth, surrounded by subtle hints of their story.`);

  const closingScenePrompt =
    project.closingScenePrompt?.trim() ||
    (isVacation
      ? `Tender closing storybook portrait featuring ONLY ${crewLabel} looking out over ${destination} at sunset golden hour, timeless keepsake atmosphere.`
      : `Tender closing storybook portrait featuring ONLY ${crewLabel} embracing warmly at twilight golden hour, peaceful smiles, timeless keepsake atmosphere.`);

  return {
    ...project,
    coverScenePrompt,
    closingScenePrompt,
    cast: {
      ...project.cast,
      dedicationNote: defaultDedication,
    },
    acts: polishedActs,
  };
}

function chooseSecondaryPhotoTemplate(extraCount: number): PageTemplateId {
  if (extraCount <= 0) return "styled_placeholder";
  if (extraCount === 1) return "full_bleed_photo";
  if (extraCount === 2) return "photo_duo_split";
  if (extraCount === 3) return "photo_trio_editorial";
  return "photo_quad_grid";
}

/**
 * Deterministic 28-page pagination engine (14 facing spreads) for an
 * 8.5" x 8.5" Square Hardcover keepsake book.
 */
export function assemble28Pages(project: KeepsakeProject): KeepsakeProject {
  const spec = getOccasionSpec(project.occasion);
  const isVacation = isVacationOccasion(project.occasion);
  const rawChild = project.cast.childName.trim();
  const rawRecipient = project.cast.recipientName.trim();
  const rawCreator = project.cast.creatorName.trim();
  const hasChild = Boolean(rawChild);
  const hasRecipient = Boolean(rawRecipient);
  const hasCreator = Boolean(rawCreator);
  const confirmedNames = Array.from(
    new Set([rawRecipient, rawCreator, rawChild].filter(Boolean))
  );
  const destination = project.cast.tripDestination?.trim() || "Our Adventure";
  const tripDates = project.cast.tripDates?.trim();
  const ageOnTrip = project.cast.childAgeOnTrip?.trim();
  const travelBuddy = project.cast.travelBuddy?.trim();
  const year = new Date().getFullYear();

  const allUploadedIds = project.acts.flatMap((a) => a.photoIds);
  const pages: BookPageSpec[] = [];

  const titlePullQuote = isVacation
    ? hasChild && hasCreator
      ? `Saved for ${rawChild} by ${rawCreator}`
      : hasChild
        ? `A Keepsake Story for ${rawChild}`
        : hasCreator
          ? `A Keepsake Adventure by ${rawCreator}`
          : "A Keepsake Adventure"
    : hasCreator
      ? `Made with love by ${rawCreator}`
      : hasRecipient
        ? `Crafted especially for ${rawRecipient}`
        : hasChild
          ? `Made for ${rawChild}`
          : "A Personal Keepsake Edition";

  // Page 1: Title Page
  pages.push({
    pageNumber: 1,
    template: "title_page",
    kicker: isVacation && tripDates ? `${destination} • ${tripDates}` : spec.badge,
    headline: project.cast.bookTitle.trim() || spec.titlePresets[0].title,
    bodyText: project.cast.subtitle.trim() || spec.titlePresets[0].subtitle,
    pullQuote: titlePullQuote,
    photoSlots: [],
  });

  // Page 2: Copyright & Family Press Imprint
  const imprintNames = confirmedNames.join(" • ");
  pages.push({
    pageNumber: 2,
    template: "copyright_imprint",
    kicker: isVacation ? "Vacation Time Capsule • First Edition" : "Heirloom First Edition",
    headline: project.cast.imprintName.trim() || "Our Family Press",
    bodyText: isVacation
      ? `First Printing, ${year}\n${imprintNames ? `Crafted for ${imprintNames} to remember ${destination}.` : `Crafted to remember ${destination}.`}\nPrinted in 8.5" × 8.5" Hardcover Casewrap.`
      : `First Printing, ${year}\n${imprintNames ? `Crafted for ${imprintNames}.` : "A personalized illustrated keepsake."}\nPrinted in 8.5" × 8.5" Hardcover Casewrap.`,
    photoSlots: [],
  });

  // Page 3: Personal Dedication
  const defaultDedicationText = isVacation
    ? `${hasChild ? `For ${rawChild} — ` : ""}so every moment from ${destination} stays bright in these pages.${hasCreator ? `\n\nLove always, ${rawCreator}` : ""}`
    : `${hasRecipient ? `For ${rawRecipient} — ` : hasChild ? `For ${rawChild} — ` : ""}thank you for every quiet moment that makes life warmer.${hasCreator ? `\n\nLove always, ${rawCreator}` : ""}`;

  pages.push({
    pageNumber: 3,
    template: "dedication",
    kicker: isVacation ? "Why We Made This Book" : "Dedication",
    headline: hasRecipient ? `For ${rawRecipient}` : hasChild ? `For ${rawChild}` : "With All My Heart",
    bodyText: project.cast.dedicationNote.trim() || defaultDedicationText,
    photoSlots: [],
  });

  // Pages 4–23: 5 Acts × 4 Pages each
  project.acts.forEach((act, idx) => {
    const actSpec = spec.acts[idx];
    const basePage = 4 + idx * 4;
    const photos = act.photoIds || [];
    const originalHeroId = photos[0] || null;
    const secondaryPhotos = photos.slice(1, 4);

    const rotatedHeroFallback =
      allUploadedIds.length > 0
        ? [allUploadedIds[(idx * 2) % allUploadedIds.length]]
        : [];
    const rotatedCompanionFallback =
      allUploadedIds.length > 0
        ? [allUploadedIds[(idx * 2 + 1) % allUploadedIds.length]]
        : [];

    const activeHeroId = act.generatedHeroAssetId || originalHeroId;
    const heroSourceIds =
      photos.length > 0 ? photos.slice(0, 2) : rotatedHeroFallback;

    // Offset +0 (Left): Act Opener + Beat 1 Story
    pages.push({
      pageNumber: basePage,
      actNumber: act.actNumber,
      template: "act_opener_text",
      kicker: `Act ${act.actNumber} of 5`,
      headline: act.chapterTitle || actSpec.title,
      bodyText: act.polishedBeat1 || getActSeedText(act, actSpec),
      photoSlots: [],
    });

    // Offset +1 (Right): Hero Illustration (or uploaded photo / placeholder)
    pages.push({
      pageNumber: basePage + 1,
      actNumber: act.actNumber,
      template: activeHeroId ? "full_bleed_photo" : "styled_placeholder",
      kicker: act.chapterTitle || actSpec.title,
      photoSlots: [
        {
          slotId: `act-${act.actNumber}-hero`,
          assetId: activeHeroId,
          placeholderLabel: actSpec.placeholderLabel,
          actNumber: act.actNumber,
          scenePrompt: act.heroScenePrompt,
          sourceAssetIds: heroSourceIds,
          originalAssetId: originalHeroId,
          generatedAssetId: act.generatedHeroAssetId || null,
          isGenerated: Boolean(act.generatedHeroAssetId),
        },
      ],
    });

    // Offset +2 (Left): Companion Illustration (full-bleed) or Secondary Photo Spread
    const companionSourceIds =
      secondaryPhotos.length > 0
        ? secondaryPhotos.slice(0, 2)
        : photos.length > 0
          ? photos.slice(0, 2)
          : rotatedCompanionFallback;

    if (act.generatedCompanionAssetId) {
      pages.push({
        pageNumber: basePage + 2,
        actNumber: act.actNumber,
        template: "full_bleed_photo",
        kicker: act.chapterTitle || actSpec.title,
        photoSlots: [
          {
            slotId: `act-${act.actNumber}-companion`,
            assetId: act.generatedCompanionAssetId,
            placeholderLabel: `${actSpec.title} — Companion Art`,
            actNumber: act.actNumber,
            scenePrompt: act.companionScenePrompt,
            sourceAssetIds: companionSourceIds,
            originalAssetId: secondaryPhotos[0] || originalHeroId,
            generatedAssetId: act.generatedCompanionAssetId,
            isGenerated: true,
          },
        ],
      });
    } else {
      const secondaryTemplate = chooseSecondaryPhotoTemplate(secondaryPhotos.length);
      const secondarySlots =
        secondaryPhotos.length > 0
          ? secondaryPhotos.map((assetId, sIdx) => ({
              slotId: `act-${act.actNumber}-photo-${sIdx + 2}`,
              assetId,
              placeholderLabel: `${actSpec.title} — Illustration ${sIdx + 2}`,
              actNumber: act.actNumber,
              scenePrompt: act.companionScenePrompt,
              sourceAssetIds: [assetId],
              originalAssetId: assetId,
              generatedAssetId: null,
              isGenerated: false,
            }))
          : [
              {
                slotId: `act-${act.actNumber}-secondary-placeholder`,
                assetId: null,
                placeholderLabel: `Illustrate or add photo for "${actSpec.title}"`,
                actNumber: act.actNumber,
                scenePrompt: act.companionScenePrompt,
                sourceAssetIds: companionSourceIds,
                originalAssetId: originalHeroId,
                generatedAssetId: null,
                isGenerated: false,
              },
            ];

      pages.push({
        pageNumber: basePage + 2,
        actNumber: act.actNumber,
        template: secondaryTemplate,
        kicker: act.chapterTitle || actSpec.title,
        photoSlots: secondarySlots,
      });
    }

    // Offset +3 (Right): Beat 2 Story + Pull-Quote
    pages.push({
      pageNumber: basePage + 3,
      actNumber: act.actNumber,
      template: "story_text_pullquote",
      kicker: actSpec.subtitle,
      bodyText:
        act.polishedBeat2 ||
        `These are the pages we will turn back to years from now, remembering how full our hearts were.`,
      pullQuote:
        act.pullQuote ||
        makePullQuote(
          act,
          actSpec,
          rawRecipient,
          rawChild,
          isVacation,
          destination
        ),
      photoSlots: [],
    });
  });

  // Auto-select cover & closing photos from generated/uploaded pool if unset
  const coverAssetId = project.coverAssetId || allUploadedIds[0] || null;
  const fallbackClosingOriginal =
    allUploadedIds[allUploadedIds.length - 1] || allUploadedIds[0] || null;
  const closingAssetId =
    project.closingAssetId || fallbackClosingOriginal || coverAssetId;
  const isClosingGenerated = Boolean(
    closingAssetId && closingAssetId.startsWith("gen-")
  );

  // Page 24 (Left): Closing Family Portrait
  pages.push({
    pageNumber: 24,
    template: closingAssetId ? "full_bleed_photo" : "styled_placeholder",
    kicker: "Favorite Portrait",
    photoSlots: [
      {
        slotId: "closing-portrait",
        assetId: closingAssetId,
        placeholderLabel: "Closing Portrait",
        scenePrompt: project.closingScenePrompt,
        sourceAssetIds: allUploadedIds.slice(-2),
        originalAssetId: fallbackClosingOriginal,
        generatedAssetId: isClosingGenerated ? closingAssetId : null,
        isGenerated: isClosingGenerated,
      },
    ],
  });

  // Page 25 (Right): Final Letter & Sign-off
  const act5 = project.acts[4];
  const closingPeopleText =
    confirmedNames.length > 0 ? `with ${confirmedNames.join(" & ")}` : "we've written together";
  pages.push({
    pageNumber: 25,
    template: "closing_letter",
    kicker: isVacation ? "For When You Go Back Someday" : "In My Own Words",
    headline: isVacation
      ? hasChild
        ? `Until You Return, ${rawChild}`
        : "For When You Go Back Someday"
      : hasCreator
        ? `Always Yours, ${rawCreator}`
        : "With All My Heart",
    bodyText:
      act5.polishedBeat1 && act5.polishedBeat2
        ? `${act5.polishedBeat1}\n\n${act5.polishedBeat2}`
        : isVacation
          ? `Whenever you look back on ${destination}, remember all the wonder held inside these pages.${hasCreator ? `\n\nWith love,\n${rawCreator}` : ""}`
          : `No matter how many chapters lie ahead, this one — ${closingPeopleText} — will always be treasured.${hasCreator ? `\n\nForever yours,\n${rawCreator}` : ""}`,
    pullQuote: isVacation
      ? `${destination} • ${tripDates || year}`
      : `${spec.badge} • ${year}`,
    photoSlots: [],
  });

  // Page 26 (Left): Keepsake Milestones & Highlights
  const collectedChips = project.acts
    .flatMap((a) => a.selectedChips)
    .slice(0, 6);
  const milestoneLines = isVacation
    ? [
        hasChild ? `For: ${rawChild}${ageOnTrip ? ` (${ageOnTrip})` : ""}` : null,
        `Destination: ${destination}`,
        `When: ${tripDates || year}`,
        hasCreator || travelBuddy
          ? `Written by: ${[rawCreator, travelBuddy].filter(Boolean).join(" + ")}`
          : null,
        collectedChips.length > 0
          ? `Trip Highlights: ${collectedChips.join(" • ")}`
          : `Memories Preserved: All 5 Chapters`,
        `Date I went back someday: _____________________`,
      ]
        .filter((l): l is string => Boolean(l))
        .join("\n")
    : [
        hasRecipient ? `For: ${rawRecipient}` : null,
        hasCreator ? `From: ${rawCreator}` : null,
        hasChild
          ? `Featuring: ${rawChild}${project.cast.childBirthdate ? ` (${project.cast.childBirthdate})` : ""}`
          : null,
        `Occasion: ${spec.badge} ${year}`,
        collectedChips.length > 0
          ? `Favorite Chapters: ${collectedChips.join(" • ")}`
          : `Chapters Captured: All 5 Story Acts`,
      ]
        .filter((l): l is string => Boolean(l))
        .join("\n");

  pages.push({
    pageNumber: 26,
    template: "keepsake_milestones",
    kicker: isVacation ? "Trip Passport & Time Capsule" : "Keepsake Time Capsule",
    headline: isVacation ? "Where We Went Together" : "Our Chapter at a Glance",
    bodyText: milestoneLines,
    photoSlots: [],
  });

  // Page 27 (Right): Handwritten Note / Physical Photo Tip-In Space
  pages.push({
    pageNumber: 27,
    template: "styled_placeholder",
    kicker: isVacation ? "For Your Return Trip" : "A Space for Tomorrow",
    headline: isVacation
      ? "Paste a Ticket Stub or Return Photo"
      : "Paste a Print or Write a Note",
    bodyText: isVacation
      ? `Save this frame for a boarding pass, a postcard from ${destination}, or a photo from the day you go back yourself.`
      : "Leave this archival frame open for a handwritten message, a Polaroid, or a memory still to come.",
    photoSlots: [
      {
        slotId: "keepsake-tipin",
        assetId: null,
        placeholderLabel: isVacation
          ? "Optional Return Trip Photo or Ticket Stub"
          : "Optional Keepsake Photo or Polaroid",
      },
    ],
  });

  // Page 28 (Left): Colophon
  const colophonHonorees = Array.from(
    new Set([rawRecipient, rawChild].filter(Boolean))
  ).join(" & ");
  pages.push({
    pageNumber: 28,
    template: "colophon",
    kicker: "Colophon",
    headline: project.cast.imprintName.trim() || "Our Family Press",
    bodyText: isVacation
      ? `${hasCreator ? `Saved by ${rawCreator}` : "Saved right here"}${
          hasChild ? ` for ${rawChild}` : ""
        }, so ${destination} is never forgotten.\nBuilt for 100 bedtime re-reads.\n8.5" × 8.5" Hardcover Keepsake • 28 Pages.`
      : `${hasCreator ? `Written by ${rawCreator}` : "Crafted with love"}${
          colophonHonorees ? ` for ${colophonHonorees}` : ""
        }.\nCustom illustrations inspired by real memories.\n8.5" × 8.5" Hardcover Keepsake • 28 Pages.`,
    photoSlots: [],
  });

  return {
    ...project,
    coverAssetId,
    closingAssetId,
    pages,
    assembledAt: new Date().toISOString(),
  };
}

/**
 * Re-flows a single act's 4 pages (pages 4..23) in place without disturbing
 * user edits on other spreads.
 */
export function reflowSingleActInPages(
  project: KeepsakeProject,
  actNumber: 1 | 2 | 3 | 4 | 5
): KeepsakeProject {
  if (project.pages.length !== 28) {
    return assemble28Pages(project);
  }
  const fresh = assemble28Pages(project);
  const startIdx = 3 + (actNumber - 1) * 4; // 0-indexed page 4 = index 3
  const mergedPages = [...project.pages];
  for (let i = 0; i < 4; i++) {
    mergedPages[startIdx + i] = fresh.pages[startIdx + i];
  }
  return {
    ...project,
    coverAssetId: project.coverAssetId || fresh.coverAssetId,
    closingAssetId: project.closingAssetId || fresh.closingAssetId,
    pages: mergedPages,
  };
}

const MAX_BODY_CHARS_SAFE = 460;

export function runPreflightChecks(
  project: KeepsakeProject,
  mediaMeta: Record<string, LocalMediaAsset>
): PreflightResult {
  const issues: PreflightIssue[] = [];
  let placeholderCount = 0;
  let lowDpiCount = 0;
  let overflowCount = 0;
  let generatedIllustrationCount = 0;

  if (
    project.coverAssetId &&
    (mediaMeta[project.coverAssetId]?.kind === "generated" ||
      project.coverAssetId.startsWith("gen-"))
  ) {
    generatedIllustrationCount++;
  }

  const actsWithPhotos = project.acts.filter(
    (a) => a.photoIds.length > 0 || Boolean(a.generatedHeroAssetId)
  ).length;

  for (const page of project.pages) {
    // Skip page 27 optional physical tip-in frame from placeholder warnings
    const isOptionalTipIn = page.pageNumber === 27;

    for (const slot of page.photoSlots) {
      if (!slot.assetId) {
        if (!isOptionalTipIn) {
          placeholderCount++;
          issues.push({
            id: `ph-${page.pageNumber}-${slot.slotId}`,
            severity: "warn",
            pageNumber: page.pageNumber,
            actNumber: slot.actNumber,
            title: `Page ${page.pageNumber}: Unfilled illustration slot`,
            detail: `"${slot.placeholderLabel}" will print as a styled keepsake frame unless you illustrate it or add a photo.`,
          });
        }
      } else {
        const asset = mediaMeta[slot.assetId];
        if (asset?.kind === "generated" || slot.isGenerated) {
          generatedIllustrationCount++;
        }
        if (asset && asset.dpiAtFullBleed < 150) {
          lowDpiCount++;
          issues.push({
            id: `dpi-${page.pageNumber}-${slot.slotId}`,
            severity: "warn",
            pageNumber: page.pageNumber,
            actNumber: slot.actNumber,
            title: `Page ${page.pageNumber}: Low resolution image (${asset.dpiAtFullBleed} DPI)`,
            detail: `${asset.fileName} is below 150 DPI for full-bleed printing and may look slightly soft.`,
          });
        }
      }
    }

    if (page.bodyText && page.bodyText.length > MAX_BODY_CHARS_SAFE) {
      overflowCount++;
      issues.push({
        id: `overflow-${page.pageNumber}`,
        severity: "error",
        pageNumber: page.pageNumber,
        actNumber: page.actNumber,
        title: `Page ${page.pageNumber}: Text exceeds print safe zone`,
        detail: `Trim ~${page.bodyText.length - MAX_BODY_CHARS_SAFE} characters so text stays comfortably inside the 0.5" margin.`,
      });
    }
  }

  return {
    ready: overflowCount === 0,
    placeholderCount,
    lowDpiCount,
    overflowCount,
    actsWithPhotos,
    generatedIllustrationCount,
    issues,
  };
}
