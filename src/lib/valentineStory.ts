import { ART_STYLES } from "./constants";
import {
  BookPage,
  Storybook,
  ValentineArrivalStyle,
  ValentineFormData,
  ValentineHardChapterChip,
  ValentineMeetingChip,
} from "./types";

export const VALENTINE_MEETING_CHIPS: {
  id: ValentineMeetingChip;
  label: string;
  defaultPlace: string;
}[] = [
  { id: "coffee shop", label: "Coffee shop", defaultPlace: "a crowded corner coffee shop" },
  { id: "work", label: "Work", defaultPlace: "the office where everything started" },
  { id: "dating app", label: "Dating app", defaultPlace: "a tiny screen that turned into real life" },
  { id: "through friends", label: "Through friends", defaultPlace: "a friend's living room" },
  { id: "college", label: "College", defaultPlace: "a sunlit campus walkway" },
  { id: "other", label: "Other", defaultPlace: "the place our paths finally crossed" },
];

export const VALENTINE_HARD_CHAPTER_CHIPS: {
  id: ValentineHardChapterChip;
  label: string;
  proseClause: string;
  artDirection: string;
}[] = [
  {
    id: "long distance",
    label: "Long distance",
    proseClause: "the miles between them — goodbyes at gates, glowing screens, and counting down days",
    artDirection:
      "Two figures on opposite edges of a warm twilight window scene connected by a glowing golden horizon line, facing toward each other.",
  },
  {
    id: "a move",
    label: "A move",
    proseClause: "the boxes, the unfamiliar streets, and starting over when nothing felt steady yet",
    artDirection:
      "Two figures sitting side by side on unpacked moving boxes by a rain-speckled window at dusk, shoulder to shoulder looking out.",
  },
  {
    id: "a tough year",
    label: "A tough year",
    proseClause: "a heavy, stretched-thin year that asked more of them than they thought they had",
    artDirection:
      "Quiet, honest twilight scene of the couple standing side by side at a warm window looking out at passing rain, hands gently linked.",
  },
  {
    id: "waiting for our baby",
    label: "Waiting for our baby",
    proseClause: "the long, aching wait — hoping, counting months, and holding each other through quiet nights",
    artDirection:
      "Quiet, tender scene of the couple sitting together on a window seat under a soft evening sky, foreheads resting close, a soft warm lamp nearby.",
  },
  {
    id: "we almost didn't make it",
    label: "We almost didn't make it",
    proseClause: "a season when the road nearly split in two — and staying meant choosing each other all over again",
    artDirection:
      "Quiet, honest dusk scene of two figures standing together on the same side of an open doorway, reaching for each other's hand and facing the same warm light.",
  },
  {
    id: "other",
    label: "Other",
    proseClause: "a hard chapter that tested every quiet promise they had made",
    artDirection:
      "Quiet, honest scene of the couple standing side by side at a window at dusk, facing the same direction with gentle resolve.",
  },
];

export const VALENTINE_ARRIVAL_OPTIONS: {
  id: ValentineArrivalStyle;
  label: string;
  hint: string;
  artDirection: string;
}[] = [
  {
    id: "universal",
    label: "Cozy nursery wait",
    hint: "Folded blanket, tiny empty chair, warm light",
    artDirection:
      "Hopeful quiet nursery preparation scene: the couple arranging a folded knit blanket beside a small empty rocking chair and tiny baby shoes in soft morning sunlight.",
  },
  {
    id: "pregnancy",
    label: "Hands on a bump",
    hint: "Two pairs of hands resting gently on a growing belly",
    artDirection:
      "Tender hopeful scene: the couple standing by a sunlit window with both of their hands resting gently on a pregnant belly, a folded baby blanket and tiny shoes nearby.",
  },
  {
    id: "adoption",
    label: "Welcome home / arrival",
    hint: "Open arms, welcome blanket, ready nursery",
    artDirection:
      "Tender hopeful homecoming preparation scene: the couple preparing a cozy crib and neatly folded welcome blanket beside a sunlit front window, waiting with full hearts.",
  },
];

export const VALENTINE_INSPIRATION = {
  detail: [
    "a spilled iced latte",
    "the rainstorm outside",
    "a borrowed green jacket",
    "two mismatched mugs",
    "the song on the radio",
  ],
  privateLanguageNickname: [
    "Honeybee",
    "Bug",
    "Babe",
    "Captain",
    "Sunshine",
  ],
  privateLanguagePhrase: [
    "Same team, always",
    "Did you lock the door?",
    "Five more minutes",
    "You're my favorite weirdo",
  ],
  ordinaryMagic: [
    "Sunday morning pancakes",
    "late-night takeout on the couch",
    "our evening walk around the block",
    "coffee in bed before anyone wakes up",
    "re-watching our comfort show",
  ],
  knewItWasYou: [
    "you laughed until you cried over burnt toast and didn't care at all",
    "you drove across town in the rain just to bring me soup",
    "sitting in traffic with you felt better than being anywhere else",
    "you held my hand without saying a word and the whole room got quieter",
  ],
};

export interface CharacterLookPreset {
  id: string;
  label: string;
  skinSwatch: string;
  hairSwatch: string;
  adultPrompt: string;
  childPrompt: string;
}

export const VALENTINE_CHARACTER_LOOKS: CharacterLookPreset[] = [
  {
    id: "classic",
    label: "Classic Storybook",
    skinSwatch: "#E8C3A4",
    hairSwatch: "#5A3D2B",
    adultPrompt: "warm storybook character with gentle brown hair and cozy timeless knitwear",
    childPrompt: "sweet storybook baby/toddler with soft fluffy hair and cozy knit romper",
  },
  {
    id: "fair-golden",
    label: "Fair • Golden Hair",
    skinSwatch: "#F4D6C1",
    hairSwatch: "#C99A4E",
    adultPrompt: "fair-skinned adult with soft golden-blonde hair and warm eyes",
    childPrompt: "fair-skinned little one with soft golden curls and rosy cheeks",
  },
  {
    id: "fair-auburn",
    label: "Fair • Warm Brown",
    skinSwatch: "#F0CCB5",
    hairSwatch: "#6F3F2A",
    adultPrompt: "fair-skinned adult with warm chestnut-brown hair and friendly smile",
    childPrompt: "fair-skinned little one with soft chestnut hair and bright eyes",
  },
  {
    id: "olive-dark",
    label: "Olive • Dark Wavy",
    skinSwatch: "#D8A984",
    hairSwatch: "#2C211B",
    adultPrompt: "warm olive-skinned adult with dark wavy hair and expressive eyes",
    childPrompt: "warm olive-skinned little one with soft dark wavy hair and big bright eyes",
  },
  {
    id: "tan-black",
    label: "Warm Brown • Black",
    skinSwatch: "#B67D55",
    hairSwatch: "#1D1A18",
    adultPrompt: "warm brown-skinned adult with thick dark black hair and a radiant smile",
    childPrompt: "warm brown-skinned little one with soft dark hair and joyful cheeks",
  },
  {
    id: "deep-coily",
    label: "Deep Brown • Curly",
    skinSwatch: "#7A4C32",
    hairSwatch: "#181412",
    adultPrompt: "deep brown-skinned adult with natural curly black hair and warm expressive eyes",
    childPrompt: "deep brown-skinned little one with soft natural dark curls and a beaming grin",
  },
  {
    id: "east-asian",
    label: "Warm Ivory • Sleek Dark",
    skinSwatch: "#ECC9AD",
    hairSwatch: "#1E1B1A",
    adultPrompt: "warm ivory-skinned adult with sleek dark black hair and gentle kind eyes",
    childPrompt: "warm ivory-skinned little one with soft dark hair and sweet round cheeks",
  },
];

export function describeValentineCharacters(data: ValentineFormData): {
  isGeneric: boolean;
  coupleDesc: string;
  familyDesc: string;
} {
  const giver = (data.giverName || "").trim() || "Alex";
  const partner = (data.partnerName || "").trim() || "Sam";
  const child = (data.childName || "").trim() || "Milo";
  const isGeneric =
    data.characterMode === "illustrated" ||
    (!data.couplePhoto && !data.childPhoto);

  if (!isGeneric) {
    return {
      isGeneric: false,
      coupleDesc: data.couplePhotoCue.trim()
        ? `Match ${giver} and ${partner} faithfully from the couple reference photo (${data.couplePhotoCue.trim()}).`
        : `Match ${giver} and ${partner} faithfully from the couple reference photo.`,
      familyDesc: `Match ${giver}, ${partner}, and ${child} faithfully from their uploaded reference photos.`,
    };
  }

  const gLook =
    VALENTINE_CHARACTER_LOOKS.find(
      (l) => l.id === data.genericAppearance?.giverLook
    ) || VALENTINE_CHARACTER_LOOKS[0];
  const pLook =
    VALENTINE_CHARACTER_LOOKS.find(
      (l) => l.id === data.genericAppearance?.partnerLook
    ) || VALENTINE_CHARACTER_LOOKS[0];
  const cLook =
    VALENTINE_CHARACTER_LOOKS.find(
      (l) => l.id === data.genericAppearance?.childLook
    ) || VALENTINE_CHARACTER_LOOKS[0];
  const extra = (data.genericAppearance?.extraNote || "").trim();
  const extraSuffix = extra ? ` Extra visual details: ${extra}.` : "";

  const coupleDesc = `Illustrated characters (no photo needed — keep consistent across every page): ${giver} is a ${gLook.adultPrompt}; ${partner} is a ${pLook.adultPrompt}.${extraSuffix}`;
  const familyDesc = `${coupleDesc} Their child ${child} is a ${cLook.childPrompt}.`;
  return { isGeneric: true, coupleDesc, familyDesc };
}

export interface KeepsakeTitleOption {
  id: string;
  title: string;
  vibe: string;
  rationale: string;
  closingLine: string;
}

export const DEFAULT_VALENTINE_TITLE_ID = "six-true-things";

export const VALENTINE_TITLE_OPTIONS: KeepsakeTitleOption[] = [
  {
    id: "six-true-things",
    title: "Six True Things",
    vibe: "Literary & Intimate",
    rationale:
      "Honors the six real details that built your life together — feels like an indie memoir, never a greeting card.",
    closingLine: "Every word of it is ours.",
  },
  {
    id: "before-and-after-you",
    title: "Before & After You",
    vibe: "Romantic & Partner-First",
    rationale:
      "Keeps the emotional spotlight on the two of you — who you were before, and who you have become together.",
    closingLine: "Before, after, and always — it's you.",
  },
  {
    id: "then-there-were-three",
    title: "And Then There Were Three",
    vibe: "Warm & Timeless",
    rationale:
      "Classic heirloom cadence capturing the arc from two separate lives to a fuller, louder home of three.",
    closingLine: "Two lives, one home, and then there were three.",
  },
  {
    id: "same-team-always",
    title: "Same Team, Always",
    vibe: "Honest & Modern",
    rationale:
      "Grounded and unsentimental — made for couples who weathered real chapters and 3 a.m. hallways side by side.",
    closingLine: "Same team, always.",
  },
  {
    id: "still-being-written",
    title: "Still Being Written",
    vibe: "Poetic & Forward-Looking",
    rationale:
      "Echoes Page 12's closing promise, framing your hardcover as Chapter One of a love story still unfolding.",
    closingLine: "Our best chapters are still being written.",
  },
  {
    id: "how-we-became-us",
    title: "How We Became Us",
    vibe: "Evergreen Family Origin",
    rationale:
      "Works just as beautifully for anniversaries, first Mother's or Father's Day, or reading aloud years from now.",
    closingLine: "This is how we became us.",
  },
  {
    id: "all-our-ordinary-days",
    title: "All Our Ordinary Days",
    vibe: "Quiet Everyday Magic",
    rationale:
      "Celebrates spilled lattes, burnt toast, and Sunday pancakes — the small rituals where real love actually lives.",
    closingLine: "Every ordinary day with you is my favorite.",
  },
  {
    id: "its-been-you",
    title: "It's Been You the Whole Time",
    vibe: "Deeply Romantic",
    rationale:
      "Drawn straight from Page 6's quiet realization — turns the front cover itself into a personal confession.",
    closingLine: "It's been you the whole time.",
  },
];

export const VALENTINE_SIGNOFF_OPTIONS = [
  "Happy Valentine's Day.",
  "Happy Anniversary.",
  "Happy First Mother's Day.",
  "Happy First Father's Day.",
  "Forever & always yours.",
] as const;

export const DEFAULT_VALENTINE_DATA: ValentineFormData = {
  giverName: "",
  partnerName: "",
  childName: "",
  bookTitlePresetId: DEFAULT_VALENTINE_TITLE_ID,
  customTitle: "Six True Things",
  customSubtitle: "",
  closingLine: "Every word of it is ours.",
  occasionSignOff: "Happy Valentine's Day.",
  imprintPublisher: "",
  meetingChip: "coffee shop",
  meetingPlace: "",
  detailOnlyYouKnow: "",
  privateLanguageKind: "nickname",
  privateLanguage: "",
  hardChapterChip: "a tough year",
  hardChapterNote: "",
  ordinaryMagic: "",
  childTraitGiver: "",
  childTraitPartner: "",
  arrivalStyle: "universal",
  knewItWasYouWhen: "",
  artStyle: "Warm Watercolor",
  characterMode: "photos",
  genericAppearance: {
    giverLook: "classic",
    partnerLook: "classic",
    childLook: "classic",
    extraNote: "",
  },
  couplePhoto: null,
  couplePhotoCue: "",
  childPhoto: null,
};

export const VALENTINE_PREBUILT_COVER = "/images/valentine/cover.jpg";

/**
 * Cohesive prebuilt Warm Watercolor illustrations for the universal spreads
 * in the couples keepsake edition. Reused in generic-character mode to eliminate
 * ~80% of LLM & image tokens (only Pages 2, 4, and 10 are generated live).
 */
export const VALENTINE_PREBUILT_PAGE_ART: Record<number, string> = {
  1: "/images/valentine/page-01.jpg",
  3: "/images/valentine/page-03.jpg",
  5: "/images/valentine/page-05.jpg",
  6: "/images/valentine/page-06.jpg",
  7: "/images/valentine/page-07.jpg",
  8: "/images/valentine/page-08.jpg",
  9: "/images/valentine/page-09.jpg",
  11: "/images/valentine/page-11.jpg",
  12: "/images/valentine/page-12.jpg",
};

/**
 * Only these 3 visually bespoke spreads (The Meeting + Detail, Ordinary Magic
 * before baby, and Ordinary Magic after baby) require live image generation
 * when using generic characters.
 */
export const VALENTINE_CUSTOM_AI_PAGES = [2, 4, 10] as const;

export function canUsePrebuiltValentinePages(data: ValentineFormData): boolean {
  return (
    data.characterMode === "illustrated" ||
    (!data.couplePhoto && !data.childPhoto)
  );
}

const VALENTINE_PREVIEW_ART = [
  VALENTINE_PREBUILT_PAGE_ART[1],
  "/images/valentine/page-03.jpg",
  VALENTINE_PREBUILT_PAGE_ART[3],
  "/images/valentine/page-07.jpg",
  VALENTINE_PREBUILT_PAGE_ART[5],
  VALENTINE_PREBUILT_PAGE_ART[6],
  VALENTINE_PREBUILT_PAGE_ART[7],
  VALENTINE_PREBUILT_PAGE_ART[8],
  VALENTINE_PREBUILT_PAGE_ART[9],
  "/images/valentine/page-09.jpg",
  VALENTINE_PREBUILT_PAGE_ART[11],
  VALENTINE_PREBUILT_PAGE_ART[12],
];

function cleanTrim(raw: string): string {
  return (raw || "").trim().replace(/[.!?,;:\s]+$/, "");
}

function cleanSentenceBody(raw: string): string {
  return (raw || "").trim().replace(/[.!?\s]+$/, "");
}

function resolveNames(data: ValentineFormData) {
  return {
    giver: cleanTrim(data.giverName) || "Alex",
    partner: cleanTrim(data.partnerName) || "Sam",
    child: cleanTrim(data.childName) || "Milo",
  };
}

function resolveDetail(data: ValentineFormData): string {
  return cleanTrim(data.detailOnlyYouKnow) || "a spilled iced coffee in the rain";
}

function resolveMeetingPlace(data: ValentineFormData): string {
  const custom = cleanTrim(data.meetingPlace);
  if (custom) return custom;
  const chip = VALENTINE_MEETING_CHIPS.find((c) => c.id === data.meetingChip);
  return chip?.defaultPlace || "that unforgettable afternoon";
}

function resolvePrivateLanguage(data: ValentineFormData): {
  kind: "nickname" | "phrase";
  value: string;
} {
  const custom = cleanTrim(data.privateLanguage);
  if (custom) {
    return { kind: data.privateLanguageKind, value: custom };
  }
  return data.privateLanguageKind === "phrase"
    ? { kind: "phrase", value: "Same team, always" }
    : { kind: "nickname", value: "Honeybee" };
}

function resolveHardChapter(data: ValentineFormData): {
  prose: string;
  artDirection: string;
} {
  const chip =
    VALENTINE_HARD_CHAPTER_CHIPS.find((c) => c.id === data.hardChapterChip) ||
    VALENTINE_HARD_CHAPTER_CHIPS[2];
  const note = cleanTrim(data.hardChapterNote);
  if (note) {
    const startsClause =
      /^(we|they|i|it|when|after|before|there|during)\b/i.test(note);
    if (startsClause) {
      return {
        prose: `${chip.proseClause} — ${note.charAt(0).toLowerCase() + note.slice(1)}`,
        artDirection: chip.artDirection,
      };
    }
    return {
      prose: note.charAt(0).toLowerCase() + note.slice(1),
      artDirection: chip.artDirection,
    };
  }
  return { prose: chip.proseClause, artDirection: chip.artDirection };
}

function resolveRitual(data: ValentineFormData): string {
  return cleanTrim(data.ordinaryMagic) || "Sunday morning pancakes";
}

function looksLikeClause(value: string): boolean {
  return /^(we|they|i|he|she|it|when|how|that|someone|everyone|you)\b/i.test(
    value.trim()
  );
}

function ensureTerminalPunctuation(line: string): string {
  const trimmed = (line || "").trim();
  if (!trimmed) return "";
  return /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

export function resolveValentinePublishingMeta(data: ValentineFormData): {
  title: string;
  subtitle: string;
  closingLine: string;
  signOff: string;
  refrain: string;
  dedication: string;
  imprintPublisher?: string;
} {
  const { giver, partner, child } = resolveNames(data);
  const preset =
    VALENTINE_TITLE_OPTIONS.find(
      (opt) => opt.id === (data.bookTitlePresetId || DEFAULT_VALENTINE_TITLE_ID)
    ) || VALENTINE_TITLE_OPTIONS[0];

  const title = (data.customTitle || "").trim() || preset.title;
  const subtitle =
    (data.customSubtitle || "").trim() ||
    `For ${partner}, from ${giver} — with ${child} in the newest chapter`;
  const closingLine = ensureTerminalPunctuation(
    (data.closingLine || "").trim() || preset.closingLine
  );
  const signOff = ensureTerminalPunctuation(
    (data.occasionSignOff || "").trim() || "Happy Valentine's Day."
  );
  const dedication = `For ${partner} — every ordinary day with you and ${child} is my favorite story. ${signOff}`;
  const imprintPublisher = (data.imprintPublisher || "").trim() || undefined;

  return {
    title,
    subtitle,
    closingLine,
    signOff,
    refrain: closingLine,
    dedication,
    imprintPublisher,
  };
}

/**
 * Page 11 text is strictly templated verbatim (never AI-paraphrased),
 * honoring the user's chosen closing line and occasion sign-off.
 */
export function buildVerbatimPage11Text(data: ValentineFormData): string {
  const { giver, partner } = resolveNames(data);
  const pubMeta = resolveValentinePublishingMeta(data);
  const rawSentence = cleanSentenceBody(data.knewItWasYouWhen);
  const sentence = rawSentence
    ? rawSentence.replace(/^i knew it was you when\s+/i, "")
    : "even an ordinary Tuesday felt like home the second you walked in";

  return [
    `A note, from ${giver} to ${partner}:`,
    `I knew it was you when ${sentence}.`,
    `I was right.`,
    pubMeta.closingLine,
    pubMeta.signOff,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Page 12 text is strictly templated verbatim (never AI-paraphrased),
 * with safe handling if the detail is written as a clause vs. noun phrase.
 */
export function buildVerbatimPage12Text(data: ValentineFormData): string {
  const { child } = resolveNames(data);
  const detail = resolveDetail(data);
  const opening = looksLikeClause(detail)
    ? `This was the story of two people — and the day ${detail.charAt(0).toLowerCase() + detail.slice(1)}.`
    : `This was the story of two people and ${detail}.`;

  return `${opening}\n\nNow it's the story of three. And the best part — the very best part — is that ${child} gets to grow up inside a love story that's still being written.`;
}

function buildTraitLine(data: ValentineFormData): string {
  const t1 = cleanTrim(data.childTraitGiver);
  const t2 = cleanTrim(data.childTraitPartner);
  if (t1 && t2) {
    return `With ${t1} and ${t2}, and a face that somehow looked like the whole story so far.`;
  }
  if (t1) {
    return `With ${t1}, and a face that somehow looked like the whole story so far.`;
  }
  if (t2) {
    return `With ${t2}, and a face that somehow looked like the whole story so far.`;
  }
  return `With a little piece of each of them, and a face that somehow looked like the whole story so far.`;
}

/**
 * Free Preview Mode generator for the 12-spread Couples & New Parents Keepsake (30 print PDF pages).
 */
export function buildPreviewValentineBook(data: ValentineFormData): Storybook {
  const { giver, partner, child } = resolveNames(data);
  const pubMeta = resolveValentinePublishingMeta(data);
  const detail = resolveDetail(data);
  const detailIsClause = looksLikeClause(detail);
  const meetingPlace = resolveMeetingPlace(data);
  const privateLang = resolvePrivateLanguage(data);
  const hardChapter = resolveHardChapter(data);
  const ritual = resolveRitual(data);
  const ritualCap = ritual.charAt(0).toUpperCase() + ritual.slice(1);
  const arrival =
    VALENTINE_ARRIVAL_OPTIONS.find((a) => a.id === data.arrivalStyle) ||
    VALENTINE_ARRIVAL_OPTIONS[0];
  const styleInfo =
    ART_STYLES.find((s) => s.id === data.artStyle)?.promptStyle ||
    ART_STYLES[0].promptStyle;

  const page1Text = detailIsClause
    ? `Before there was an us, there were two separate lives, in two separate places — and neither of them knew that the moment ${detail.charAt(0).toLowerCase() + detail.slice(1)} was about to change everything.`
    : `Before there was an us, there were two separate lives, in two separate places — and neither of them knew that ${detail} was about to change everything.`;

  const page2Text = `Then came ${meetingPlace}.\n${partner} was there. ${giver} was there.\nAnd ${detail} — exactly as it really happened, the way they still tell it.`;

  const page3Text =
    privateLang.kind === "nickname"
      ? `There was talking until the lights nearly went out. There was the laugh — you know the one.\n\nBy the end of it, ${giver} had a new name for ${partner}: "${privateLang.value}." It stuck. It's still stuck.`
      : `There was talking until the lights nearly went out. There was the laugh — you know the one.\n\nSoon they had a language all their own: "${privateLang.value}." It stuck. It's still stuck.`;

  const page6Text = detailIsClause
    ? `And one day, in the middle of an ordinary moment — thinking back to ${detail.charAt(0).toLowerCase() + detail.slice(1)}, right on cue — ${giver} understood:\n\n"Oh. It's you. It's been you the whole time."`
    : `And one day, in the middle of an ordinary moment — ${detail}, again, right on cue — ${giver} understood:\n\n"Oh. It's you. It's been you the whole time."`;

  const page10Lang =
    privateLang.kind === "nickname"
      ? `Now "${privateLang.value}" gets whispered in a smaller, sleepier voice at 3 a.m.`
      : `Now "${privateLang.value}" gets whispered half-asleep in the hallway at 3 a.m.`;

  const useRealPhotos = data.characterMode === "photos";
  const charInfo = describeValentineCharacters(data);

  const pages: BookPage[] = [
    {
      pageNumber: 1,
      chapterBadge: "Before Us",
      text: page1Text,
      imagePrompt: `Split-scene storybook illustration showing ${giver} and ${partner} in two separate sunlit everyday places before they met; a small visual motif of "${detail}" woven subtly across both halves like a golden thread. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[0],
    },
    {
      pageNumber: 2,
      chapterBadge: "The Meeting",
      text: page2Text,
      imagePrompt: `Warm illustration of ${giver} and ${partner} meeting for the first time at ${meetingPlace}, facing toward each other with bright sparks of recognition, with "${detail}" front and center in the scene. Couple only, no baby yet. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[1],
    },
    {
      pageNumber: 3,
      chapterBadge: "Closing Time",
      text: page3Text,
      imagePrompt: `Intimate warm closing-time light scene of ${giver} and ${partner} leaning across a small table mid-laugh, talking as the last golden glow settles around them, clear affectionate expressions. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[2],
    },
    {
      pageNumber: 4,
      chapterBadge: "Ordinary Magic",
      text: `Days became their days.\n\n${ritualCap} — that became their thing, the way they always found their way back to each other, no matter what the week had done.`,
      imagePrompt: `Cozy, richly detailed illustration of ${giver} and ${partner} enjoying their favorite ritual together: ${ritual}. Couple only, no baby yet. Warm golden home lighting, relaxed joy, clear faces. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[3],
    },
    {
      pageNumber: 5,
      chapterBadge: "The Hard Chapter",
      text: `It wasn't all easy. There was ${hardChapter.prose}.\n\nThere were nights it would have been simpler to stop. They didn't stop. That's not a small thing. That's the whole thing.`,
      imagePrompt: `${hardChapter.artDirection} Starring ${giver} and ${partner}. Gentle, honest emotion, soft warm interior glow against twilight. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[4],
    },
    {
      pageNumber: 6,
      chapterBadge: "The Quiet Promise",
      text: page6Text,
      imagePrompt: `Understated, luminous moment of quiet realization between ${giver} and ${partner} in everyday light, looking warmly at each other while the small motif of "${detail}" subtly reappears in the frame. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[5],
    },
    {
      pageNumber: 7,
      chapterBadge: "Brick by Brick",
      text: `So they built a life: brick by ordinary brick.\n\nBills and birthdays, bad haircuts and great dinners, a home that slowly started to sound like both of them.`,
      imagePrompt: `Storybook montage around one sunlit home window as seasons pass outside — ${giver} and ${partner} sharing birthday candles, cooking dinner, hanging pictures, laughing together in a lived-in cozy home. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[6],
    },
    {
      pageNumber: 8,
      chapterBadge: "Making Room",
      text: `And then the two of them did the bravest, softest thing two people can do.\n\nThey made room — in the house, and in the middle of everything — for someone they hadn't met yet.`,
      imagePrompt: `${arrival.artDirection} Featuring ${giver} and ${partner}, full of quiet anticipation and gentle golden light. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[7],
    },
    {
      pageNumber: 9,
      chapterBadge: `Welcome, ${child}`,
      text: `And then — ${child}. Small, loud, and instantly in charge.\n\n${buildTraitLine(data)}`,
      imagePrompt: `Luminous, heartwarming first-holding scene bathed in soft morning light: ${giver} and ${partner} cradling baby ${child} close, all three faces clearly visible and radiant with wonder. ${charInfo.familyDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[8],
    },
    {
      pageNumber: 10,
      chapterBadge: "Ordinary Magic, Plus One",
      text: `Now ${ritual} has a third person in it.\n\n${page10Lang} The house is messier. The hearts are not — the hearts are exactly full.`,
      imagePrompt: `Callback to Page 4's cozy scene of "${ritual}" — same beloved setting with ${giver} and ${partner}, now joyfully crowded with baby ${child} right in the middle of the beautiful, warm chaos. All three faces clearly visible. ${charInfo.familyDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[9],
    },
    {
      pageNumber: 11,
      chapterBadge: "In My Own Words",
      text: buildVerbatimPage11Text(data),
      imagePrompt: `Delicate botanical watercolor keepsake frame with soft cream cotton paper, tiny pressed sprigs, and warm golden light framing a tender portrait of ${giver} and ${partner} smiling together. ${charInfo.coupleDesc} ${styleInfo}. No text.`,
      imageUrl:
        useRealPhotos && data.couplePhoto?.dataUrl
          ? data.couplePhoto.dataUrl
          : VALENTINE_PREVIEW_ART[10],
      layout: "gift-letter",
      framedPhotoUrl: useRealPhotos ? data.couplePhoto?.dataUrl : undefined,
      framedPhotoCaption: `${giver} & ${partner}`,
      isVerbatim: true,
    },
    {
      pageNumber: 12,
      chapterBadge: "Still Being Written",
      text: buildVerbatimPage12Text(data),
      imagePrompt: `Golden morning-light finale illustration of ${giver}, ${partner}, and ${child} together stepping warmly into a bright morning path, all three faces smiling toward the viewer, with a tiny signature motif of "${detail}" nestled gently in the corner. ${charInfo.familyDesc} ${styleInfo}. No text.`,
      imageUrl: VALENTINE_PREVIEW_ART[11],
      isVerbatim: true,
    },
  ];

  return {
    id: `valentine-preview-${Date.now()}`,
    kind: "valentine",
    title: pubMeta.title,
    subtitle: pubMeta.subtitle,
    dedication: pubMeta.dedication,
    refrain: pubMeta.refrain,
    publishSettings: pubMeta.imprintPublisher
      ? { imprintPublisher: pubMeta.imprintPublisher }
      : undefined,
    coverImageUrl: VALENTINE_PREBUILT_COVER,
    coverPrompt: `Heirloom picture-book front cover of ${giver}, ${partner}, and ${child} wrapped in a warm sunlit embrace, all three faces clearly visible and joyful, with a subtle golden motif of "${detail}" nearby. ${charInfo.familyDesc} ${styleInfo}. No text.`,
    artStyle: data.artStyle,
    createdAt: new Date().toISOString(),
    mode: "preview",
    meta: {
      heroName: `${giver}, ${partner} & ${child}`,
      themeLabel: "Couples Keepsake Edition",
      occasionOrTone: pubMeta.signOff.replace(/\.$/, ""),
    },
    valentineMeta: {
      giverName: giver,
      partnerName: partner,
      childName: child,
      motif: detail,
      verbatimGiftNote: buildVerbatimPage11Text(data),
      couplePhotoDataUrl: useRealPhotos ? data.couplePhoto?.dataUrl : undefined,
    },
    referencePhoto: useRealPhotos ? data.couplePhoto || data.childPhoto : null,
    referenceFaces: useRealPhotos
      ? [
          ...(data.couplePhoto
            ? [
                {
                  id: "couple-face",
                  name: `${giver} & ${partner}`,
                  role: data.couplePhotoCue.trim()
                    ? `The Couple (${data.couplePhotoCue.trim()})`
                    : "The Couple (Parents)",
                  photo: data.couplePhoto,
                },
              ]
            : []),
          ...(data.childPhoto
            ? [
                {
                  id: "child-face",
                  name: child,
                  role: "Their Baby / Child",
                  photo: data.childPhoto,
                },
              ]
            : []),
        ]
      : [],
    pages,
  };
}

/**
 * Gemini 4 Neon prompt contract for the 12-spread Couples Keepsake Edition.
 * Keeps Pages 11–12 verbatim (enforced again server-side) while weaving
 * the Six True Things naturally into Pages 1–10 with zero grammar seams.
 */
export function buildValentineGeminiPrompt(data: ValentineFormData): string {
  const { giver, partner, child } = resolveNames(data);
  const pubMeta = resolveValentinePublishingMeta(data);
  const detail = resolveDetail(data);
  const meetingPlace = resolveMeetingPlace(data);
  const privateLang = resolvePrivateLanguage(data);
  const hardChapter = resolveHardChapter(data);
  const ritual = resolveRitual(data);
  const arrival =
    VALENTINE_ARRIVAL_OPTIONS.find((a) => a.id === data.arrivalStyle) ||
    VALENTINE_ARRIVAL_OPTIONS[0];
  const traitLine = buildTraitLine(data);
  const styleInfo =
    ART_STYLES.find((s) => s.id === data.artStyle)?.promptStyle ||
    ART_STYLES[0].promptStyle;
  const page11Exact = buildVerbatimPage11Text(data);
  const page12Exact = buildVerbatimPage12Text(data);
  const charInfo = describeValentineCharacters(data);

  return `
Craft the 12-spread personalized keepsake picture book titled "${pubMeta.title}" for new parents.
Buyer / Giver: ${giver}
Recipient / Partner: ${partner}
Their Child: ${child}
CHARACTER APPEARANCE GUIDANCE:
- Couple (Pages 1–8 & 11): ${charInfo.coupleDesc}
- Family (Cover & Pages 9, 10, 12): ${charInfo.familyDesc}

THE SIX TRUE THINGS (EVERY SINGLE ONE HAS A DESIGNATED JOB — NEVER OMIT OR GENERICIZE):
1. THE MEETING: ${meetingPlace} (category: ${data.meetingChip}) -> Page 2
2. THE DETAIL ONLY THEY KNOW (RECURRING MOTIF): "${detail}" -> Pages 1, 2, 6, 12. Pick ONE small, recognizable visual object/cue representing "${detail}" and thread it consistently into the art prompts on Pages 1, 2, 6, and 12.
3. PRIVATE LANGUAGE (${privateLang.kind}): "${privateLang.value}" -> Pages 3 & 10. Keep the exact quote "${privateLang.value}" verbatim in dialogue.
4. THE HARD CHAPTER: ${hardChapter.prose} -> Page 5 ONLY. Tell it gently, honestly, without melodrama or clichés.
5. THE ORDINARY MAGIC (THEIR RITUAL): "${ritual}" -> Page 4 (just the two of them) AND Page 10 (the exact same ritual, now with ${child} added).
6. THE CHILD: ${child}. Traits: ${traitLine} -> Pages 8–10 (Page 8 arrival style: ${arrival.label} — ${arrival.artDirection}).

EXACT 12-PAGE SPINE (RETURN EXACTLY 12 PAGES, NUMBERED 1 TO 12):
- Page 1 ("Before Us"): Two separate lives in two separate places before they met; weave "${detail}" grammatically and naturally into the opening hook. Art: Split scene showing ${giver} and ${partner} in two separate places, with the visual motif of "${detail}" bridging both halves. (COUPLE ONLY — NO BABY YET.)
- Page 2 ("The Meeting"): Meeting at ${meetingPlace}, ${partner} was there, ${giver} was there, and "${detail}" exactly as they still tell it. Art: The meeting scene with ${giver} and ${partner} facing each other, "${detail}" front and center. (COUPLE ONLY.)
- Page 3 ("Closing Time"): Talking until the lights nearly went out, "the laugh — you know the one", and naturally introducing "${privateLang.value}" as their ${privateLang.kind === "nickname" ? "nickname that stuck" : "private phrase that stuck"}. Art: Warm closing-time conversation, golden light. (COUPLE ONLY.)
- Page 4 ("Ordinary Magic"): Days became their days; celebrate "${ritual}" as the way they always found their way back to each other. Art: Cozy specific scene of ${giver} and ${partner} sharing "${ritual}". (COUPLE ONLY.)
- Page 5 ("The Hard Chapter"): Honest, quiet, tender page about ${hardChapter.prose}. End with: "They didn't stop. That's not a small thing. That's the whole thing." Art: ${hardChapter.artDirection} (COUPLE ONLY.)
- Page 6 ("The Quiet Promise"): An ordinary moment where "${detail}" appears again right on cue, and ${giver} realizes: "Oh. It's you. It's been you the whole time." Art: Understated, warm everyday realization with the "${detail}" motif returning. (COUPLE ONLY.)
- Page 7 ("Brick by Brick"): Building a shared life — bills and birthdays, bad haircuts and great dinners, a home starting to sound like both of them. Art: Sunlit window montage of seasons passing as ${giver} and ${partner} build a home. (COUPLE ONLY.)
- Page 8 ("Making Room"): The bravest, softest thing two people can do — making room in the house and in the middle of everything for someone they hadn't met yet. Art: ${arrival.artDirection} (COUPLE ONLY — NO BABY YET.)
- Page 9 ("Welcome, ${child}"): "And then — ${child}. Small, loud, and instantly in charge." Weave in: ${traitLine} Art: Radiant first-holding scene with ${giver}, ${partner}, and baby ${child} all clearly visible in warm morning light. (ALL THREE.)
- Page 10 ("Ordinary Magic, Plus One"): Callback to Page 4 — now "${ritual}" has a third person in it, and "${privateLang.value}" gets whispered in a sleepier voice at 3 a.m. Close with: "The house is messier. The hearts are not — the hearts are exactly full." Art: Same cozy "${ritual}" scene from Page 4 redrawn with ${child} right in the middle of the joyful chaos. (ALL THREE.)
- Page 11 ("In My Own Words"): USE THIS EXACT VERBATIM TEXT (do not change a single word):
"""
${page11Exact}
"""
Art: Delicate botanical watercolor keepsake frame portrait of ${giver} and ${partner}.
- Page 12 ("Still Being Written"): USE THIS EXACT VERBATIM TEXT (do not change a single word):
"""
${page12Exact}
"""
Art: ${giver}, ${partner}, and ${child} walking together toward golden morning light, faces smiling toward the viewer, with the tiny "${detail}" motif tucked into the corner like a signature. (ALL THREE.)

TONE & QUALITY GUARDRAILS:
- Write with intimate, understated literary warmth — honest and deeply moving, NEVER cheesy, NEVER greeting-card rhyme, NEVER toddler sound effects.
- Keep each page SHORT: 2–3 sentences, 18–32 words total, as a single brief paragraph. The text is overlaid on a full-page illustration, so every sentence must earn its place.
- Set 'title' to "${pubMeta.title}", 'subtitle' to "${pubMeta.subtitle}", 'refrain' to "${pubMeta.refrain}".
- Leave 'soundEffect' as an empty string "" and 'interactiveCue' as an empty string "" on EVERY page (this is an intimate adult/couples keepsake, not a toddler activity book).
- Set 'wonderWord' to { word: "Keepsake", meaning: "A story held close for all the years still to come." }.
- Every 'imagePrompt' (and 'coverPrompt') MUST depict a completely unique, non-repeating composition with distinct camera angles, poses, lighting, and background details across the entire book (even on Page 10's ritual callback to Page 4, clearly shift camera framing, lighting, and the added family interaction with ${child}), include the character appearance details above, specify "${styleInfo}", frame faces clearly (front or three-quarter view), keep ${giver} and ${partner} in consistent appearance across all 12 spreads, NEVER put ${child} in Pages 1–8, and strictly forbid any text or letters inside the artwork.
`;
}

export const SAMPLE_VALENTINE_BOOK: Storybook = {
  ...buildPreviewValentineBook({
    giverName: "Jordan",
    partnerName: "Maya",
    childName: "Leo",
    bookTitlePresetId: "six-true-things",
    customTitle: "Six True Things",
    customSubtitle: "For Maya, from Jordan — with Leo in the newest chapter",
    closingLine: "Every word of it is ours.",
    occasionSignOff: "Happy Valentine's Day.",
    imprintPublisher: "",
    meetingChip: "coffee shop",
    meetingPlace: "Blue Bottle on 4th Street",
    detailOnlyYouKnow: "a spilled iced latte",
    privateLanguageKind: "nickname",
    privateLanguage: "Honeybee",
    hardChapterChip: "long distance",
    hardChapterNote: "two years of Sunday airport goodbyes",
    ordinaryMagic: "Sunday morning pancakes",
    childTraitGiver: "his eyebrows",
    childTraitPartner: "her stubbornness",
    arrivalStyle: "universal",
    knewItWasYouWhen:
      "you laughed until you cried over burnt toast and didn't care at all",
    artStyle: "Warm Watercolor",
    characterMode: "illustrated",
    genericAppearance: {
      giverLook: "olive-dark",
      partnerLook: "fair-auburn",
      childLook: "classic",
      extraNote: "",
    },
    couplePhoto: null,
    couplePhotoCue: "",
    childPhoto: null,
  }),
  id: "sample-valentine-six-true-things",
  createdAt: "2026-12-05T00:00:00.000Z",
};


