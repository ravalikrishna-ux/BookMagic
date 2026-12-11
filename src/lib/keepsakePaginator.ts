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
  child: string
): string {
  if (act.selectedChips.length > 0) {
    const joined = act.selectedChips.slice(0, 2).join(" & ");
    return `“${joined} — the moments that made us.”`;
  }
  const defaults: Record<number, string> = {
    1: `“Every small beginning was quietly leading to us.”`,
    2: `“Home was never a place — it was always ${recipient}.”`,
    3: `“Before we ever met ${child}, we already loved you.”`,
    4: `“Watching the two of you is my favorite view in the world.”`,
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
  const recipient = project.cast.recipientName.trim() || project.cast.recipientRole || "you";
  const creator = project.cast.creatorName.trim() || "Dad";
  const child = project.cast.childName.trim() || "our little one";

  const polishedActs = project.acts.map((act, idx): ActInput => {
    const actSpec = spec.acts[idx];
    const seed = getActSeedText(act, actSpec);
    const [b1, b2] = splitIntoTwoBeats(seed);

    const beat1 = b1;
    let beat2 = b2;

    if (!beat2) {
      if (project.cast.voiceStyle === "gentle_rhyme") {
        beat2 = `Through every quiet morning and every starry night,\nwith ${recipient} and ${child}, our whole world feels just right.`;
      } else if (project.cast.voiceStyle === "conversational") {
        beat2 = `Looking back now, it is the small, real details like this that ${creator} never wants to forget — the moments that turned us into the family we are today.`;
      } else {
        beat2 = `Time moves quickly, and days blur at the edges, yet this chapter stays bright — a quiet proof of how deeply ${recipient} and ${child} are loved.`;
      }
    }

    const pullQuote =
      act.pullQuote.trim() || makePullQuote(act, actSpec, recipient, child);

    const heroScenePrompt =
      act.heroScenePrompt?.trim() ||
      `Heartwarming storybook scene for "${act.chapterTitle.trim() || actSpec.title}": ${beat1}. Featuring ${recipient}, ${creator}, and ${child} in a warm, emotional composition.`;

    const companionScenePrompt =
      act.companionScenePrompt?.trim() ||
      `Complementary emotional storybook moment for "${act.chapterTitle.trim() || actSpec.title}": ${beat2}. Warm natural lighting, expressive faces, cozy storytelling detail.`;

    return {
      ...act,
      chapterTitle: act.chapterTitle.trim() || actSpec.title,
      polishedBeat1: act.polishedBeat1.trim() || beat1,
      polishedBeat2: act.polishedBeat2.trim() || beat2,
      pullQuote,
      heroScenePrompt,
      companionScenePrompt,
    };
  }) as [ActInput, ActInput, ActInput, ActInput, ActInput];

  const defaultDedication =
    project.cast.dedicationNote.trim() ||
    `For ${recipient} —\nFor every quiet sacrifice, every laugh, and the love you pour into ${child} every single day.\n\nWith all my heart,\n${creator}`;

  const coverScenePrompt =
    project.coverScenePrompt?.trim() ||
    `Joyful, luminous family cover scene for "${project.cast.bookTitle || spec.titlePresets[0].title}" celebrating ${recipient}, ${creator}, and ${child} together in golden-hour warmth, surrounded by subtle hints of their story.`;

  const closingScenePrompt =
    project.closingScenePrompt?.trim() ||
    `Tender closing family portrait of ${recipient}, ${creator}, and ${child} embracing warmly at twilight golden hour, peaceful smiles, timeless keepsake atmosphere.`;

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
  const recipient = project.cast.recipientName.trim() || project.cast.recipientRole || "You";
  const creator = project.cast.creatorName.trim() || "Dad";
  const child = project.cast.childName.trim() || "Our Little One";
  const year = new Date().getFullYear();

  const allUploadedIds = project.acts.flatMap((a) => a.photoIds);
  const pages: BookPageSpec[] = [];

  // Page 1: Title Page
  pages.push({
    pageNumber: 1,
    template: "title_page",
    kicker: spec.badge,
    headline: project.cast.bookTitle.trim() || spec.titlePresets[0].title,
    bodyText: project.cast.subtitle.trim() || spec.titlePresets[0].subtitle,
    pullQuote: `Made with love by ${creator}`,
    photoSlots: [],
  });

  // Page 2: Copyright & Family Press Imprint
  pages.push({
    pageNumber: 2,
    template: "copyright_imprint",
    kicker: "Heirloom First Edition",
    headline: project.cast.imprintName.trim() || "Our Family Press",
    bodyText: `First Printing, ${year}\nCrafted for ${recipient}, ${creator}, and ${child}.\nPrinted in 8.5" × 8.5" Hardcover Casewrap.`,
    photoSlots: [],
  });

  // Page 3: Personal Dedication
  pages.push({
    pageNumber: 3,
    template: "dedication",
    kicker: "Dedication",
    headline: `For ${recipient}`,
    bodyText:
      project.cast.dedicationNote.trim() ||
      `For ${recipient} — thank you for making our home the warmest place on earth.\n\nLove always, ${creator}`,
    photoSlots: [],
  });

  // Pages 4–23: 5 Acts × 4 Pages each
  project.acts.forEach((act, idx) => {
    const actSpec = spec.acts[idx];
    const basePage = 4 + idx * 4;
    const photos = act.photoIds || [];
    const originalHeroId = photos[0] || null;
    const secondaryPhotos = photos.slice(1, 4);

    const activeHeroId = act.generatedHeroAssetId || originalHeroId;
    const heroSourceIds =
      photos.length > 0 ? photos.slice(0, 2) : allUploadedIds.slice(0, 2);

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
          : allUploadedIds.slice(0, 2);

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
      pullQuote: act.pullQuote || makePullQuote(act, actSpec, recipient, child),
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
    kicker: "Our Favorite Portrait",
    photoSlots: [
      {
        slotId: "closing-portrait",
        assetId: closingAssetId,
        placeholderLabel: "Closing Family Portrait",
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
  pages.push({
    pageNumber: 25,
    template: "closing_letter",
    kicker: "In My Own Words",
    headline: `Always Yours, ${creator}`,
    bodyText:
      act5.polishedBeat1 && act5.polishedBeat2
        ? `${act5.polishedBeat1}\n\n${act5.polishedBeat2}`
        : `No matter how many chapters lie ahead, this one — with ${recipient} and ${child} — will always be my favorite.\n\nForever yours,\n${creator}`,
    pullQuote: `${spec.badge} • ${year}`,
    photoSlots: [],
  });

  // Page 26 (Left): Keepsake Milestones & Family Stats
  const collectedChips = project.acts
    .flatMap((a) => a.selectedChips)
    .slice(0, 6);
  const milestoneLines = [
    `Recipient: ${recipient}`,
    `Author: ${creator}`,
    `Little Star: ${child}${project.cast.childBirthdate ? ` (${project.cast.childBirthdate})` : ""}`,
    `Occasion: ${spec.badge} ${year}`,
    collectedChips.length > 0
      ? `Favorite Chapters: ${collectedChips.join(" • ")}`
      : `Chapters Captured: All 5 Family Acts`,
  ].join("\n");

  pages.push({
    pageNumber: 26,
    template: "keepsake_milestones",
    kicker: "Keepsake Time Capsule",
    headline: "Our Chapter at a Glance",
    bodyText: milestoneLines,
    photoSlots: [],
  });

  // Page 27 (Right): Handwritten Note / Physical Photo Tip-In Space
  pages.push({
    pageNumber: 27,
    template: "styled_placeholder",
    kicker: "A Space for Tomorrow",
    headline: "Paste a Print or Write a Note",
    bodyText:
      "Leave this archival frame open for a handwritten message, a Polaroid, or a memory still to come.",
    photoSlots: [
      {
        slotId: "keepsake-tipin",
        assetId: null,
        placeholderLabel: "Optional Keepsake Photo or Polaroid",
      },
    ],
  });

  // Page 28 (Left): Colophon
  pages.push({
    pageNumber: 28,
    template: "colophon",
    kicker: "Colophon",
    headline: project.cast.imprintName.trim() || "Our Family Press",
    bodyText: `Written and illustrated by ${creator} for ${recipient} and ${child}.\nCustom illustrations inspired by family memories.\n8.5" × 8.5" Hardcover Keepsake • 28 Pages.`,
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
