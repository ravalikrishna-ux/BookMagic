import {
  AdventureFormData,
  BookPage,
  FamilyFormData,
  Storybook,
} from "./types";

const PREVIEW_ART_POOL = [
  "/images/cover-adventure.jpg",
  "/images/scene-kitchen.jpg",
  "/images/scene-space.jpg",
  "/images/scene-family.jpg",
  "/images/scene-bedtime.jpg",
  "/images/scene-dreamer.jpg",
];

function coverForAdventureTheme(theme: AdventureFormData["theme"]): string {
  switch (theme) {
    case "Cooking":
      return "/images/scene-kitchen.jpg";
    case "Bedtime":
      return "/images/scene-bedtime.jpg";
    case "Space Explorer":
      return "/images/scene-space.jpg";
    case "Social Skills":
      return "/images/scene-family.jpg";
    default:
      return "/images/cover-adventure.jpg";
  }
}

function stripTrailingPunctuation(value: string): string {
  return value.trim().replace(/[.!?,;:\s]+$/, "");
}

function lowercaseLeadingArticle(value: string): string {
  const cleaned = stripTrailingPunctuation(value);
  if (!cleaned) return "";
  return cleaned.replace(/^(A|An|The|Our|My|Some)\b/, (match) =>
    match.toLowerCase()
  );
}

function lowercasePhraseStart(value: string): string {
  const cleaned = stripTrailingPunctuation(value);
  if (!cleaned) return "";
  // Keep standalone "I" or acronyms uppercase
  if (/^I(\s|'|$)/.test(cleaned) || /^[A-Z]{2,}/.test(cleaned)) {
    return cleaned;
  }
  return cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
}

function joinNaturalList(items: string[]): string {
  const clean = items
    .map((item) => stripTrailingPunctuation(item).toLowerCase())
    .filter(Boolean);
  if (clean.length === 0) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")}, and ${clean[clean.length - 1]}`;
}

function formatImpressionSentence(raw: string): string {
  const cleaned = stripTrailingPunctuation(raw);
  if (!cleaned) {
    return "Right from the start, there was an instant spark of warmth and easy laughter.";
  }

  // If the user wrote a complete sentence (e.g. "We laughed so hard..."), present it cleanly as a memory quote/clause
  const startsLikeClause =
    /^(we|they|i|he|she|it|our|from|when|after|before|at|on|in)\b/i.test(
      cleaned
    );
  if (startsLikeClause) {
    const body = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    return `Right from the start, it was unforgettable: ${body.charAt(0).toLowerCase() + body.slice(1)}.`;
  }

  return `Right from the start, there was ${lowercasePhraseStart(cleaned)}.`;
}

export function buildPreviewAdventureBook(data: AdventureFormData): Storybook {
  const name = stripTrailingPunctuation(data.childName) || "Little Explorer";
  const cleanDetail = lowercaseLeadingArticle(data.favoriteDetail);
  const detailClause = cleanDetail ? ` with ${cleanDetail}` : "";
  const photoSpot = data.includePhotoSpots ? ` [Photo of ${name}]` : "";
  const occasionLabel = data.occasion.toLowerCase();
  const themeLabel = data.theme.toLowerCase();

  const goalLine =
    data.goal === "Skill"
      ? `Step by step, ${name} practiced something brand new and felt proud from head to toe.`
      : data.goal === "Knowledge"
        ? `${name} counted shiny pebbles, named every bright color, and asked wonderful questions.`
        : `${name} laughed a big sparkly giggle that made even the clouds smile back.`;

  const templates: Omit<BookPage, "pageNumber">[] = [
    {
      text: `Once upon a golden ${occasionLabel} morning, ${name} (age ${data.childAge}) woke up ready for a ${themeLabel} adventure${detailClause}!${photoSpot}`,
      imagePrompt: `${name} beginning a joyful ${themeLabel} adventure in ${data.artStyle} style`,
      imageUrl: coverForAdventureTheme(data.theme),
    },
    {
      text: `First, ${name} packed a tiny satchel with curiosity, kindness, and a favorite snack for the journey. Every sunlit path seemed to whisper, "Come and see!"`,
      imagePrompt: `${name} preparing warmly in a sunlit room in ${data.artStyle} style`,
      imageUrl: "/images/cover-adventure.jpg",
    },
    {
      text: goalLine,
      imagePrompt: `${name} discovering something delightful along the way in ${data.artStyle} style`,
      imageUrl: "/images/dreamer-hero.jpg",
    },
    {
      text: `High above the treetops, ${name} imagined soaring past twinkling golden stars and waving hello to friendly planets.${photoSpot}`,
      imagePrompt: `${name} imagining a magical starry sky in ${data.artStyle} style`,
      imageUrl: "/images/scene-space.jpg",
    },
    {
      text: `Soon it was time to share stories under the cherry tree with everyone ${name} loved most. Sharing the adventure made the magic twice as bright.`,
      imagePrompt: `${name} sharing happy moments with loving family outdoors in ${data.artStyle} style`,
      imageUrl: "/images/scene-family.jpg",
    },
    {
      text: `When twilight softly arrived, the smiling crescent moon peeked through the window. "Goodnight, brave ${name}," whispered the stars, "tomorrow holds another story."`,
      imagePrompt: `Cozy nursery at twilight with smiling crescent moon in ${data.artStyle} style`,
      imageUrl: "/images/scene-bedtime.jpg",
    },
    {
      text: `Tucked snugly inside a blanket of warm dreams, ${name} drifted peacefully while golden fireflies danced across the ceiling.`,
      imagePrompt: `Peaceful dreaming child among golden stars and soft clouds in ${data.artStyle} style`,
      imageUrl: "/images/scene-dreamer.jpg",
    },
    {
      text: `Happy ${data.occasion}, ${name}! Wherever your tiny footsteps wander, you are loved beyond the moon and back.`,
      imagePrompt: `Warm celebratory finale scene in ${data.artStyle} style`,
      imageUrl: coverForAdventureTheme(data.theme),
    },
  ];

  const selectedPages: BookPage[] = templates
    .slice(0, data.pageCount)
    .map((page, index) => ({
      ...page,
      pageNumber: index + 1,
      imageUrl: page.imageUrl || PREVIEW_ART_POOL[index % PREVIEW_ART_POOL.length],
    }));

  return {
    id: `book-${Date.now()}`,
    kind: "adventure",
    title: `${name}'s ${data.theme} Adventure`,
    subtitle: `A ${data.occasion} Storybook for ${name}`,
    dedication:
      data.dedication.trim() ||
      `For ${name}, with endless love on this special day.`,
    coverImageUrl: data.photo?.dataUrl || coverForAdventureTheme(data.theme),
    coverPrompt: `Book cover starring ${name} in a ${data.theme} adventure`,
    artStyle: data.artStyle,
    createdAt: new Date().toISOString(),
    mode: "preview",
    meta: {
      heroName: name,
      themeLabel: data.theme,
      occasionOrTone: data.occasion,
    },
    referencePhoto: data.photo,
    referenceFaces: [
      ...(data.photo
        ? [{ id: "main", name, role: "Main Star", photo: data.photo }]
        : []),
      ...data.extraCharacters.filter((c) => c.photo),
    ],
    pages: selectedPages,
  };
}

export function buildPreviewFamilyBook(data: FamilyFormData): Storybook {
  const parents = data.parents
    .map((p) => stripTrailingPunctuation(p.name))
    .filter(Boolean);
  const parentLine =
    parents.length >= 2
      ? `${parents[0]} and ${parents[1]}`
      : parents[0] || "Mom and Dad";

  const kids = data.children
    .map((c) => stripTrailingPunctuation(c.name))
    .filter(Boolean);
  const kidLine =
    kids.length > 1
      ? `${kids.slice(0, -1).join(", ")} and ${kids[kids.length - 1]}`
      : kids[0] || "our little one";

  const rawPlace = lowercaseLeadingArticle(data.meetingLocation);
  const placeClause = rawPlace
    ? `at ${rawPlace}`
    : "in a sunny corner of the world";
  const cleanDate = stripTrailingPunctuation(data.meetingDate);
  const whenClause = cleanDate ? ` in ${cleanDate}` : "";

  const impressionSentence = formatImpressionSentence(data.firstImpression);

  const hobbyText = joinNaturalList(data.sharedHobbies.slice(0, 4));
  const hobbySentence = hobbyText
    ? `They spent their favorite days enjoying ${hobbyText}, collecting memories they couldn't wait to share someday.`
    : "They spent their favorite days laughing, exploring, and collecting memories they couldn't wait to share someday.";

  const milestoneText = joinNaturalList(data.bigMilestones.slice(0, 4));
  const cleanPets = stripTrailingPunctuation(data.pets);
  const petsSentence = cleanPets
    ? ` Along the way, ${cleanPets} brought extra joy to every room.`
    : "";
  const milestoneSentence = milestoneText
    ? `Through milestones like ${milestoneText}, their dream of a warm home grew brighter with every season.${petsSentence}`
    : `Season after season, their dream of a warm, loving home grew brighter and closer.${petsSentence}`;

  const cleanValues = lowercasePhraseStart(data.familyValues);
  const valuesSentence = cleanValues
    ? `Above all, our family believes in ${cleanValues}.`
    : "Above all, our family believes in kindness, curiosity, and unconditional love.";

  const pages: BookPage[] = [
    {
      pageNumber: 1,
      text: `Every wonderful family begins with a tiny spark. Ours started when ${parentLine} first met ${placeClause}${whenClause}.`,
      imagePrompt: `Warm illustration of two parents meeting ${placeClause} in ${data.artStyle} style`,
      imageUrl: "/images/scene-family.jpg",
    },
    {
      pageNumber: 2,
      text: `${impressionSentence} Soon they knew how much brighter ordinary days felt side by side.`,
      imagePrompt: `Couple laughing warmly in golden hour light in ${data.artStyle} style`,
      imageUrl: "/images/cover-adventure.jpg",
    },
    {
      pageNumber: 3,
      text: hobbySentence,
      imagePrompt: `Warm family traditions and shared keepsake memories in ${data.artStyle} style`,
      imageUrl: "/images/dreamer-vintage.jpg",
    },
    {
      pageNumber: 4,
      text: milestoneSentence,
      imagePrompt: `Warm cozy woodland home milestones illustration in ${data.artStyle} style`,
      imageUrl: "/images/dreamer-woodland.jpg",
    },
    {
      pageNumber: 5,
      text: `And then came the sweetest chapter of all — welcoming ${kidLine}! Suddenly the whole house glowed with giggles, tiny socks, and bedtime whispers.`,
      imagePrompt: `Peaceful baby sleeping under crescent moon and fireflies in ${data.artStyle} style`,
      imageUrl: "/images/scene-dreamer.jpg",
    },
    {
      pageNumber: 6,
      text: `${valuesSentence} No matter how big you grow, ${kidLine}, you are our favorite story ever told.`,
      imagePrompt: `Cozy nursery twilight scene full of warmth and love in ${data.artStyle} style`,
      imageUrl: "/images/scene-bedtime.jpg",
    },
  ];

  return {
    id: `family-${Date.now()}`,
    kind: "family",
    title: "The Story of Us",
    subtitle: `How ${parentLine} Built a Home for ${kidLine}`,
    dedication:
      data.dedication.trim() ||
      `For ${kidLine} — our greatest joy and favorite adventure.`,
    coverImageUrl: data.photo?.dataUrl || "/images/scene-family.jpg",
    coverPrompt: `Family storybook cover celebrating ${parentLine} and ${kidLine}`,
    artStyle: data.artStyle,
    createdAt: new Date().toISOString(),
    mode: "preview",
    meta: {
      heroName: kidLine,
      themeLabel: "The Story of Us",
      occasionOrTone: data.tone,
    },
    referencePhoto: data.photo,
    referenceFaces: data.photo
      ? [
          {
            id: "family-photo",
            name: "Our Family",
            role: "Family Photo",
            photo: data.photo,
          },
        ]
      : [],
    pages,
  };
}
