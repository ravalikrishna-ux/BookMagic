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

export function buildPreviewAdventureBook(data: AdventureFormData): Storybook {
  const name = data.childName.trim() || "Little Explorer";
  const detail = data.favoriteDetail.trim()
    ? ` with ${data.favoriteDetail.trim()}`
    : "";
  const photoSpot = data.includePhotoSpots ? ` [Photo of ${name}]` : "";

  const goalLine =
    data.goal === "Skill"
      ? `Step by step, ${name} practiced something brand new and felt proud from head to toe.`
      : data.goal === "Knowledge"
        ? `${name} counted shiny pebbles, named every bright color, and asked wonderful questions.`
        : `${name} laughed a big sparkly giggle that made even the clouds smile back.`;

  const templates: Omit<BookPage, "pageNumber">[] = [
    {
      text: `Once upon a golden ${data.occasion.toLowerCase()} morning, ${name} (age ${data.childAge}) woke up ready for a ${data.theme.toLowerCase()} adventure${detail}!${photoSpot}`,
      imagePrompt: `${name} beginning a joyful ${data.theme.toLowerCase()} adventure in ${data.artStyle} style`,
      imageUrl: coverForAdventureTheme(data.theme),
    },
    {
      text: `First, ${name} packed a tiny satchel with curiosity, kindness, and a snack for the journey. Every corner of the world seemed to whisper, "Come and see!"`,
      imagePrompt: `${name} preparing warmly in a sunlit room in ${data.artStyle} style`,
      imageUrl: "/images/scene-kitchen.jpg",
    },
    {
      text: goalLine,
      imagePrompt: `${name} discovering something delightful along the way in ${data.artStyle} style`,
      imageUrl: "/images/cover-adventure.jpg",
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
    .map((p) => p.name.trim())
    .filter(Boolean);
  const parentLine =
    parents.length >= 2
      ? `${parents[0]} and ${parents[1]}`
      : parents[0] || "Mom and Dad";

  const kids = data.children
    .map((c) => c.name.trim())
    .filter(Boolean);
  const kidLine =
    kids.length > 1
      ? `${kids.slice(0, -1).join(", ")} and ${kids[kids.length - 1]}`
      : kids[0] || "our little one";

  const place = data.meetingLocation.trim() || "a sunny corner of the world";
  const when = data.meetingDate.trim() ? ` back in ${data.meetingDate.trim()}` : "";
  const vibe =
    data.firstImpression.trim() ||
    "an instant spark of warmth and easy laughter";
  const hobbies =
    data.sharedHobbies.length > 0
      ? data.sharedHobbies.slice(0, 3).join(", ").toLowerCase()
      : "cooking, exploring, and laughing together";
  const milestones =
    data.bigMilestones.length > 0
      ? data.bigMilestones.slice(0, 3).join(", ").toLowerCase()
      : "big adventures and building a cozy home";
  const petsLine = data.pets.trim()
    ? ` Even ${data.pets.trim()} joined in with happy paws!`
    : "";
  const values =
    data.familyValues.trim() || "kindness, curiosity, and unconditional love";

  const pages: BookPage[] = [
    {
      pageNumber: 1,
      text: `Every wonderful family begins with a tiny spark. Ours started when ${parentLine} first met at ${place}${when}.`,
      imagePrompt: `Warm illustration of two parents meeting at ${place} in ${data.artStyle} style`,
      imageUrl: "/images/scene-family.jpg",
    },
    {
      pageNumber: 2,
      text: `Right from the start, there was ${vibe}. Soon they discovered how much brighter ordinary days felt side by side.`,
      imagePrompt: `Couple laughing warmly in golden hour light in ${data.artStyle} style`,
      imageUrl: "/images/cover-adventure.jpg",
    },
    {
      pageNumber: 3,
      text: `They spent weekends ${hobbies}, filling their kitchen and backpacks with stories they couldn't wait to tell someday.`,
      imagePrompt: `Cozy kitchen and travel memories in ${data.artStyle} style`,
      imageUrl: "/images/scene-kitchen.jpg",
    },
    {
      pageNumber: 4,
      text: `Through ${milestones}, their little dream grew bigger and warmer with every passing season.${petsLine}`,
      imagePrompt: `Starry sky of family dreams and milestones in ${data.artStyle} style`,
      imageUrl: "/images/scene-space.jpg",
    },
    {
      pageNumber: 5,
      text: `And then came the sweetest chapter of all — welcoming ${kidLine}! Suddenly the whole house glowed with giggles, tiny socks, and bedtime whispers.`,
      imagePrompt: `Peaceful baby sleeping under crescent moon and fireflies in ${data.artStyle} style`,
      imageUrl: "/images/scene-dreamer.jpg",
    },
    {
      pageNumber: 6,
      text: `Above all, our family believes in ${values}. No matter how big you grow, ${kidLine}, you are our favorite story ever told.`,
      imagePrompt: `Cozy nursery twilight scene full of warmth and love in ${data.artStyle} style`,
      imageUrl: "/images/scene-bedtime.jpg",
    },
  ];

  return {
    id: `family-${Date.now()}`,
    kind: "family",
    title: `The Story of Us`,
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
    pages,
  };
}
