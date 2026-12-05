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

const LETTER_CREATURES: Record<
  string,
  { creature: string; sound: string; action: string; cue: string }
> = {
  A: {
    creature: "Accordion-Playing Albatross",
    sound: "OOM-PAH-WHEEE!",
    action: "played a breezy sea-shanty while juggling three golden acorns",
    cue: "Act It Out: Pretend to squeeze a giant musical accordion and flap your wings!",
  },
  B: {
    creature: "Bubble-Blowing Badger",
    sound: "BLOOP-POP!",
    action: "wore polka-dot suspenders and blew soap bubbles shaped like teapots",
    cue: "Look & Play: Blow three giant imaginary bubbles and pop them with one finger!",
  },
  C: {
    creature: "Cinnamon-Swirl Chameleon",
    sound: "SHIMMER-ZAP!",
    action: "turned polka-dotted purple whenever anyone told a silly joke",
    cue: "Play Along: Make your silliest face to see what color the chameleon turns!",
  },
  D: {
    creature: "Disco-Dancing Dragonfly",
    sound: "BZZZ-TWIRL!",
    action: "spun tiny rainbow loops right above a puddle of starlight",
    cue: "Act It Out: Give a tiny spin and buzz like a happy dragonfly!",
  },
  E: {
    creature: "Espresso-Sipping Elephant",
    sound: "TOOT-SIP!",
    action: "balanced a tiny porcelain teacup on the very tip of his trunk",
    cue: "Act It Out: Swing your arm like a long elephant trunk and give a friendly TOOT!",
  },
  F: {
    creature: "Flute-Tooting Fox",
    sound: "TOOTLE-LOO!",
    action: "wore a mossy explorer hat and guided paper boats down the stream",
    cue: "Look & Play: Can you wave hello and whistle a little fox tune?",
  },
  G: {
    creature: "Giggle-Powered Giraffe",
    sound: "HEE-HEE-HOOP!",
    action: "reached right up into the clouds to tickle a grumpy thunderpuff",
    cue: "Stretch High: Reach both hands up as tall as a giraffe!",
  },
  H: {
    creature: "Harmonica-Humming Hedgehog",
    sound: "HUM-DIDDLE!",
    action: "carried a tiny lantern and a pocket full of sweet blackberries",
    cue: "Act It Out: Curl up tiny like a cozy hedgehog, then pop out with a smile!",
  },
  I: {
    creature: "Ice-Cream-Scooping Iguana",
    sound: "SCOOP-SWIRL!",
    action: "stacked seven wobbly scoops of cloudberry swirl without dropping one",
    cue: "Story Question: What flavor of magic ice cream would you order?",
  },
  J: {
    creature: "Juggling Jellyfish",
    sound: "WIGGLE-GLOW!",
    action: "bounced glowing sea-lanterns to a gentle ocean beat",
    cue: "Wiggle Time: Wiggle all ten fingers like glowing jellyfish tentacles!",
  },
  K: {
    creature: "Kite-Flying Kangaroo",
    sound: "BOING-WHOOSH!",
    action: "bounded over buttercup hills with a starry kite tied to her pouch",
    cue: "Jump Together: Do two bouncy kangaroo hops right where you are!",
  },
  L: {
    creature: "Lantern-Lighting Llama",
    sound: "CLICK-TWINKLE!",
    action: "wore a cozy knit scarf and hummed lullabies to sleepy fireflies",
    cue: "Whisper Together: Cup your hands like a tiny glowing lantern!",
  },
  M: {
    creature: "Marshmallow-Juggling Moose",
    sound: "BOOP-BOOP-POP!",
    action: "wore fuzzy slippers and caught fluffy marshmallows on his antlers",
    cue: "Act It Out: Put both hands on your head like big moose antlers!",
  },
  N: {
    creature: "Navigation Narwhal",
    sound: "SPLISH-DING!",
    action: "pointed his shiny spiral tusk straight toward hidden treasure",
    cue: "Look & Play: Point your finger like a compass needle toward adventure!",
  },
  O: {
    creature: "Opera-Singing Otter",
    sound: "LA-LA-SPLASH!",
    action: "floated on his back singing high notes that made pebbles dance",
    cue: "Sing Along: Belt out your happiest, silliest \"LA-LA-LAAA!\"",
  },
  P: {
    creature: "Pancake-Flipping Penguin",
    sound: "FLIP-SIZZLE!",
    action: "wore an oversized chef hat and flipped berry pancakes sky-high",
    cue: "Act It Out: Pretend to flip a pancake high into the air and catch it!",
  },
  Q: {
    creature: "Quilt-Stitching Quail",
    sound: "SNIP-SWISH!",
    action: "sewed patches of sunrise and moonbeams into cozy blankets",
    cue: "Cozy Moment: Pull an imaginary starry quilt right up to your chin!",
  },
  R: {
    creature: "Roller-Skating Raccoon",
    sound: "ZOOOM-CLACK!",
    action: "glided along moonlit tree branches carrying a shiny brass bell",
    cue: "Act It Out: Glide your feet side to side like a roller-skating raccoon!",
  },
  S: {
    creature: "Stargazing Squirrel",
    sound: "TWINKLE-CHITTER!",
    action: "peered through a walnut-shell telescope searching for friendly comets",
    cue: "Look & Play: Make binoculars with your hands and spot something bright!",
  },
  T: {
    creature: "Teapot-Balancing Turtle",
    sound: "CLINK-TROT!",
    action: "took slow, steady steps so not a single drop of honey tea spilled",
    cue: "Balance Game: Walk three super-slow turtle steps without wobbling!",
  },
  U: {
    creature: "Umbrella-Sailing Unicorn",
    sound: "SWOOSH-SPARKLE!",
    action: "drifted across cotton-candy clouds beneath a polka-dot umbrella",
    cue: "Imagine Together: Where would you float if you had a flying umbrella?",
  },
  V: {
    creature: "Violin-Playing Vole",
    sound: "FIDDLE-DEE!",
    action: "played such a cheerful jig that even the mushrooms tapped their toes",
    cue: "Music Time: Tap your toes to the beat of a tiny woodland violin!",
  },
  W: {
    creature: "Whistling Walrus",
    sound: "WHEEE-SPLASH!",
    action: "wore a captain's cap and whistled up a warm tailwind",
    cue: "Act It Out: Puff out your cheeks and blow a gentle wind!",
  },
  X: {
    creature: "Xylophone-Tapping Fox",
    sound: "TING-TANG-TONG!",
    action: "tapped rainbow wooden keys that sent musical sparkles floating upward",
    cue: "Play Along: Tap three imaginary rainbow xylophone notes: ting, tang, tong!",
  },
  Y: {
    creature: "Yodeling Yak",
    sound: "YODEL-AY-HEE!",
    action: "wore a garland of alpine daisies and echoed giggles across the valley",
    cue: "Voice Play: Give your happiest little mountain echo: \"Hello-ooo!\"",
  },
  Z: {
    creature: "Zigzagging Zebra",
    sound: "CLIP-CLOP-ZIP!",
    action: "wore striped rain boots and painted joyful zigzags through the meadow",
    cue: "Trace It: Draw a giant invisible letter Z in the air with your finger!",
  },
};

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

  const startsLikeClause =
    /^(we|they|i|he|she|it|our|from|when|after|before|at|on|in)\b/i.test(
      cleaned
    );
  if (startsLikeClause) {
    const body = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
    return `Right from the start, it was unforgettable: ${body}.`;
  }

  return `Right from the start, there was ${lowercasePhraseStart(cleaned)}.`;
}

function buildNameQuestPages(
  data: AdventureFormData,
  name: string,
  qualitiesText: string,
  homePlace: string,
  photoSpot: string
): BookPage[] {
  const letters = name
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .split("");
  const safeLetters = letters.length > 0 ? letters : ["M", "A", "G", "I", "C"];
  const middleSlots = Math.max(1, data.pageCount - 2);
  const pages: BookPage[] = [];

  // Page 1: Inciting Mystery
  pages.push({
    pageNumber: 1,
    chapterBadge: "Part I • The Missing Name",
    soundEffect: "WHOOOSH-PLINK!",
    text: `One sunny ${data.occasion.toLowerCase()} morning, ${name} peeked at the door,\nAnd gasped — every letter had floated off to explore!\n"Oh my!" giggled ${name}, packing ${qualitiesText} tight,\n"Let's chase down each letter and bring back the light!"${photoSpot}\n\nLook closely ahead — who's waving past the trees?`,
    interactiveCue: `Spell Together: Can you trace the first letter "${safeLetters[0]}" in the air with your finger?`,
    imagePrompt: `${name} discovering glowing floating letters along a sunlit path in ${data.artStyle} style`,
    imageUrl: coverForAdventureTheme(data.theme),
  });

  // Middle pages: Meet whimsical creatures for the letters of the child's name
  const seenLetters = new Set<string>();
  const ALT_REPEAT_CREATURES: Record<
    string,
    { creature: string; sound: string; action: string; cue: string }
  > = {
    R: {
      creature: "Rainbow-Painting Rabbit",
      sound: "SWISH-SPLASH!",
      action: "dipped her fluffy tail in sunbeams to paint seven bright stripes",
      cue: "Color Hunt: Point to three different bright colors in the room right now!",
    },
    A: {
      creature: "Acorn-Tossing Armadillo",
      sound: "ROLL-BONK!",
      action: "curled into a shiny striped ball and bowled golden acorns",
      cue: "Act It Out: Roll your hands around and around like an armadillo!",
    },
    E: {
      creature: "Echo-Singing Eagle",
      sound: "SOAR-WHEEE!",
      action: "swooped through buttercream clouds wearing tiny brass goggles",
      cue: "Stretch Wide: Spread your arms wide and glide like an eagle!",
    },
    L: {
      creature: "Lemonade-Pouring Ladybug",
      sound: "FIZZ-POP!",
      action: "served fizzy berry lemonade in miniature daisy cups",
      cue: "Pretend Sip: Take a big pretend sip of fizzy magic lemonade!",
    },
    N: {
      creature: "Noodle-Twirling Newt",
      sound: "SLURP-TWIRL!",
      action: "wore a tiny chef scarf and spun starry spaghetti loops",
      cue: "Act It Out: Twirl an imaginary giant fork of starry noodles!",
    },
    S: {
      creature: "Sombrero-Wearing Sloth",
      sound: "YAAAWN-CHIME!",
      action: "waved in gentle slow motion from a hammock of wildflowers",
      cue: "Slow Motion: Wave both hands as slowly as a sleepy sloth!",
    },
  };

  for (let i = 0; i < middleSlots; i++) {
    const letter = safeLetters[i % safeLetters.length];
    const isRepeat = seenLetters.has(letter);
    seenLetters.add(letter);
    const entry =
      (isRepeat && ALT_REPEAT_CREATURES[letter]) ||
      LETTER_CREATURES[letter] ||
      LETTER_CREATURES.M;
    const article = /^[AEIOU]/i.test(entry.creature) ? "an" : "a";
    const isNextToLast = i === middleSlots - 1;
    pages.push({
      pageNumber: i + 2,
      chapterBadge: `Letter ${letter} • The ${entry.creature}`,
      soundEffect: entry.sound,
      text: `Around the next bend stood ${article} ${entry.creature},\nWho ${entry.action}!\n"${name}, your ${qualitiesText} made my whole morning glow —\nTake this shiny gold '${letter}' everywhere that you go!"\n\n${
        isNextToLast
          ? "WAIT A MINUTE! Put every bright letter in a row — what do they spell?"
          : `Step by step, with a spark so bright — ${name} followed the twinkling trail out of sight!`
      }`,
      interactiveCue: entry.cue,
      imagePrompt: `${name} meeting ${article} whimsical ${entry.creature} holding a glowing letter ${letter} in ${data.artStyle} style`,
      imageUrl: PREVIEW_ART_POOL[(i + 1) % PREVIEW_ART_POOL.length],
    });
  }

  // Final Page: Extraordinary Reveal & Cozy Home Landing
  pages.push({
    pageNumber: data.pageCount,
    chapterBadge: `Finale • ${name.toUpperCase()}!`,
    soundEffect: "TA-DAA-TWINKLE!",
    text: `Back home in ${homePlace}, the letters clicked bright:\n${safeLetters.join(" – ")}! Shimmering in luminous light!\nNot an ordinary kid — no, wondrous and true,\nThe whole wide world is brighter because it has YOU.\n\nHappy ${data.occasion}, dear ${name} — our favorite story of all.`,
    interactiveCue: `Celebrate Together: Shout "${name.toUpperCase()}!" together and share the biggest squeeze!`,
    imagePrompt: `${name} smiling warmly at home surrounded by golden stars in ${data.artStyle} style`,
    imageUrl: "/images/scene-bedtime.jpg",
  });

  return pages;
}

export function buildPreviewAdventureBook(data: AdventureFormData): Storybook {
  const name = stripTrailingPunctuation(data.childName) || "Little Explorer";
  const cleanDetail = lowercaseLeadingArticle(data.favoriteDetail);
  const detailClause = cleanDetail ? ` with ${cleanDetail}` : "";
  const photoSpot = data.includePhotoSpots ? ` [Photo of ${name}]` : "";
  const occasionLabel = data.occasion.toLowerCase();
  const themeLabel = data.theme.toLowerCase();
  const qualitiesText =
    joinNaturalList(data.qualities || []) || "curiosity and kindness";
  const cleanHome = lowercaseLeadingArticle(data.hometown || "");
  const homePlace = cleanHome || "their cozy bedroom";
  const refrain = `Step by step, with a spark so bright — ${name} brings magic to morning and night!`;

  if (data.narrativeStyle === "name-quest") {
    const questPages = buildNameQuestPages(
      data,
      name,
      qualitiesText,
      homePlace,
      photoSpot
    );
    return {
      id: `book-${Date.now()}`,
      kind: "adventure",
      title: `${name}'s Magical Name Quest`,
      subtitle: `A ${data.occasion} Letter-by-Letter Adventure`,
      dedication:
        data.dedication.trim() ||
        `For ${name} — remember you are never ordinary; you are extraordinary and endlessly loved.`,
      refrain,
      wonderWord: {
        word: "luminous",
        meaning: "glowing softly with warm, friendly light",
      },
      coverImageUrl: data.photo?.dataUrl || coverForAdventureTheme(data.theme),
      coverPrompt: `Book cover starring ${name} on a magical name quest`,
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
      pages: questPages,
    };
  }

  const goalStanza =
    data.goal === "Skill"
      ? `One steady try, then a proud little grin,\n${name} showed how brave brand-new skills can begin!\nWith ${qualitiesText} glowing bright as the sun,\nEven tricky big moments turned into fun.`
      : data.goal === "Knowledge"
        ? `One shiny pebble, two clouds floating high,\nThree curious questions tossed up to the sky!\nWith ${qualitiesText} lighting the way,\n${name} discovered new wonders all day.`
        : `A tumble, a twirl, and a bubbly giggle,\nEven the bushes began to wiggle!\nWith ${qualitiesText} leading the cheer,\nThe silliest magic came sparkling near.`;

  const templates: Omit<BookPage, "pageNumber">[] = [
    {
      chapterBadge: "Part I • The Golden Spark",
      soundEffect: "RUSTLE-PLINK!",
      text: `One honey-bright ${occasionLabel} morning at eight,\n${name} spotted a shimmering map by the gate${detailClause}!${photoSpot}\nA whistling red fox named Pip bowed low with a grin:\n"A ${themeLabel} mystery's waiting — let's dive right in!"\n\n${refrain}`,
      interactiveCue: `Look & Play: Wave hello to Pip the fox and guess what ${name} will discover next!`,
      imagePrompt: `${name} discovering a glowing adventure map on a ${themeLabel} morning in ${data.artStyle} style`,
      imageUrl: coverForAdventureTheme(data.theme),
    },
    {
      chapterBadge: "Part II • Curious Companions",
      soundEffect: "POOF-PUFF!",
      text: `${goalStanza}\n\nThen — WAIT A SECOND! What jingled behind the oak tree?\nA brass compass pointing straight toward something extraordinary!`,
      interactiveCue: `Act It Out: Put your hand above your eyes like a brave explorer and peek around the room!`,
      imagePrompt: `${name} smiling warmly during a playful ${themeLabel} discovery in ${data.artStyle} style`,
      imageUrl: "/images/dreamer-hero.jpg",
    },
    {
      chapterBadge: "Part III • Over Cloud & Star",
      soundEffect: "WHOOOSH!",
      text: `Up past the treetops where friendly stars wink,\nA cinnamon comet zoomed by in a blink!${photoSpot}\n"Hooray for ${name}!" sang the planets in tune,\n"Your ${qualitiesText} shines brighter than even the moon!"\n\n${refrain}`,
      interactiveCue: `Count Together: Point up high and count five luminous twinkling stars!`,
      imagePrompt: `${name} soaring happily past smiling planets and golden stars in ${data.artStyle} style`,
      imageUrl: "/images/scene-space.jpg",
    },
    {
      chapterBadge: "Part IV • Home & Extraordinary",
      soundEffect: "SHHH-TWINKLE...",
      text: `Back safe in ${homePlace}, the lantern glowed warm,\nThe crescent moon tucked away every last storm.\nNo ordinary kid could dream quite this wide —\nHappy ${data.occasion}, dear ${name}, our joy and our pride.\n\nWhenever you wonder how special you are:\nJust look in the mirror — you're our favorite star.`,
      interactiveCue: `Bedtime Whisper: Give someone beside you a cozy squeeze and whisper "Goodnight, Moon!"`,
      imagePrompt: `Cozy nursery at twilight with smiling crescent moon and warm lantern in ${data.artStyle} style`,
      imageUrl: "/images/scene-bedtime.jpg",
    },
    {
      chapterBadge: "Part V • The Picnic of Cheer",
      soundEffect: "CLINK-GIGGLE!",
      text: `Under blossoming branches all dappled in gold,\nEveryone cheered for the tale ${name} told!\nBecause sharing a story with people you love\nTurns ordinary days into magic above.`,
      interactiveCue: `Story Question: Who would you invite to your own celebratory picnic under the cherry tree?`,
      imagePrompt: `${name} celebrating with loving family beneath a blossoming tree in ${data.artStyle} style`,
      imageUrl: "/images/scene-family.jpg",
    },
    {
      chapterBadge: "Part VI • The Sweetest Kitchen Surprise",
      soundEffect: "FLIP-SIZZLE!",
      text: `Warm berry pancakes stacked tall to the sky,\nA puff of white flour went floating right by!\n${name} licked the spoon with a luminous grin —\nThe best adventures happen right where we've been.`,
      interactiveCue: `Act It Out: Pretend to stir a giant pancake bowl three times!`,
      imagePrompt: `Cheerful sunlit kitchen celebration with berries and pancakes in ${data.artStyle} style`,
      imageUrl: "/images/scene-kitchen.jpg",
    },
    {
      chapterBadge: "Part VII • Moonbeam Lullaby",
      soundEffect: "TWINKLE-GLOW...",
      text: `Tucked snug in a crescent of gossamer dreams,\nFireflies danced in soft golden beams.\nTomorrow holds mysteries waiting to start,\nAnd ${name} carries all of the magic at heart.`,
      interactiveCue: `Quiet Moment: Wiggle your fingers softly like tiny sleepy fireflies!`,
      imagePrompt: `Peaceful dreaming child among golden stars and soft clouds in ${data.artStyle} style`,
      imageUrl: "/images/scene-dreamer.jpg",
    },
    {
      chapterBadge: "Finale • Forever Loved",
      soundEffect: "TA-DAA!",
      text: `Happy ${data.occasion}, ${name} — brave, kind, and true!\nThere has never been anyone quite like you.\nFrom ${homePlace} out to the farthest bright star,\nYou are endlessly loved just the way that you are.`,
      interactiveCue: `Big Finish: Give a round of applause for ${name}, the star of the book!`,
      imagePrompt: `Warm celebratory heirloom storybook finale in ${data.artStyle} style`,
      imageUrl: coverForAdventureTheme(data.theme),
    },
  ];

  // Always ensure the last page is the heartwarming finale
  const selectedTemplates =
    data.pageCount === 4
      ? [templates[0], templates[1], templates[2], templates[3]]
      : data.pageCount === 6
        ? [
            templates[0],
            templates[1],
            templates[4],
            templates[2],
            templates[6],
            templates[3],
          ]
        : templates;

  const selectedPages: BookPage[] = selectedTemplates.map((page, index) => ({
    ...page,
    pageNumber: index + 1,
    imageUrl: page.imageUrl || PREVIEW_ART_POOL[index % PREVIEW_ART_POOL.length],
  }));

  const catalogTitle = data.catalogTitle?.trim();
  const bookTitle = catalogTitle
    ? `${catalogTitle}`
    : `${name}'s ${data.theme} Wonder`;
  const bookSubtitle = catalogTitle
    ? `Starring ${name}${data.outcomeBadge ? ` • ${data.outcomeBadge}` : ""}`
    : `A ${data.occasion} Storybook Starring ${name}`;

  return {
    id: `book-${Date.now()}`,
    kind: "adventure",
    title: bookTitle,
    subtitle: bookSubtitle,
    dedication:
      data.dedication.trim() ||
      `For ${name}, with endless love on this special day.`,
    refrain,
    wonderWord: {
      word: "luminous",
      meaning: "glowing softly with warm, friendly light",
    },
    coverImageUrl: data.photo?.dataUrl || coverForAdventureTheme(data.theme),
    coverPrompt: `Book cover starring ${name} in ${catalogTitle || `a ${data.theme} adventure`}`,
    artStyle: data.artStyle,
    createdAt: new Date().toISOString(),
    mode: "preview",
    meta: {
      heroName: name,
      themeLabel: catalogTitle || data.theme,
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
    : "in a sunlit corner of the world";
  const cleanDate = stripTrailingPunctuation(data.meetingDate);
  const whenClause = cleanDate ? ` in ${cleanDate}` : "";

  const impressionSentence = formatImpressionSentence(data.firstImpression);

  const hobbyText = joinNaturalList(data.sharedHobbies.slice(0, 4));
  const hobbySentence = hobbyText
    ? `They filled their weekends with ${hobbyText} —\nTurning ordinary days into memories they couldn't wait to tell.`
    : "They filled their weekends with laughter and little adventures —\nTurning ordinary days into stories they couldn't wait to tell.";

  const milestoneText = joinNaturalList(data.bigMilestones.slice(0, 4));
  const cleanPets = stripTrailingPunctuation(data.pets);
  const petsLine = cleanPets
    ? `\nEven ${cleanPets} padded right in to make the house feel extra cozy!`
    : "";
  const milestoneSentence = milestoneText
    ? `Through milestones like ${milestoneText}, their dream grew brighter with every passing season.${petsLine}\nYet one quiet wish still glowed softly in their hearts…`
    : `Season after season, their dream of a warm, loving home grew brighter and closer.${petsLine}\nYet one quiet wish still glowed softly in their hearts…`;

  const cleanValues = lowercasePhraseStart(data.familyValues);
  const valuesSentence = cleanValues
    ? `Above all, our family believes in ${cleanValues}.`
    : "Above all, our family believes in kindness, curiosity, and unconditional love.";

  const refrain =
    "Two hearts, one laugh, and a love that grew — all along, it was leading to you.";

  const pages: BookPage[] = [
    {
      pageNumber: 1,
      chapterBadge: "Chapter I • A Lucky Spark",
      soundEffect: "SPARK-CLINK!",
      text: `Every extraordinary family begins with a little serendipity.\nOurs began when ${parentLine} first met ${placeClause}${whenClause}.\n\n${refrain}`,
      interactiveCue:
        "Story Question: Can you guess what made Mom and Dad smile the biggest on that very first day?",
      imagePrompt: `Warm illustration of two parents meeting ${placeClause} in ${data.artStyle} style`,
      imageUrl: "/images/scene-family.jpg",
    },
    {
      pageNumber: 2,
      chapterBadge: "Chapter II • Best Friends First",
      soundEffect: "HA-HA-CHIME!",
      text: `${impressionSentence}\nSoon they discovered a secret: ordinary afternoons felt twice as golden side by side.\n\nWait — where would their adventures carry them next?`,
      interactiveCue:
        "Act It Out: Share your biggest, happiest laugh together right now!",
      imagePrompt: `Couple laughing warmly in golden hour light in ${data.artStyle} style`,
      imageUrl: "/images/cover-adventure.jpg",
    },
    {
      pageNumber: 3,
      chapterBadge: "Chapter III • Favorite Traditions",
      soundEffect: "ZIP-SNAP!",
      text: `${hobbySentence}\nEach tiny keepsake went straight into their memory suitcase for someday.`,
      interactiveCue:
        "Look & Play: Spot the vintage keepsake suitcase — what's one favorite thing our family loves doing?",
      imagePrompt: `Warm family traditions and shared keepsake memories in ${data.artStyle} style`,
      imageUrl: "/images/dreamer-vintage.jpg",
    },
    {
      pageNumber: 4,
      chapterBadge: "Chapter IV • Building Our Nest",
      soundEffect: "RUSTLE-GLOW!",
      text: milestoneSentence,
      interactiveCue:
        "Whisper Together: What do you think that secret wish was? Turn the page to see!",
      imagePrompt: `Warm cozy woodland home milestones illustration in ${data.artStyle} style`,
      imageUrl: "/images/dreamer-woodland.jpg",
    },
    {
      pageNumber: 5,
      chapterBadge: "Chapter V • Our Brightest Star",
      soundEffect: "TWINKLE-GLOW!",
      text: `And then came the sweetest chapter of all — welcoming ${kidLine}!\nSuddenly the whole house shimmered with giggles, tiny socks, and moonlit lullabies.\n\n${refrain}`,
      interactiveCue: `Sweet Moment: Count the glowing fireflies around the crescent moon and give ${kidLine} a cozy hug!`,
      imagePrompt: `Peaceful baby sleeping under crescent moon and fireflies in ${data.artStyle} style`,
      imageUrl: "/images/scene-dreamer.jpg",
    },
    {
      pageNumber: 6,
      chapterBadge: "Chapter VI • Forever & Always",
      soundEffect: "SHHH-COZY...",
      text: `${valuesSentence}\nNo matter how tall you grow or how far you roam, ${kidLine} —\nYou are never ordinary; you are our favorite story ever told.`,
      interactiveCue:
        "Together Time: Say together — \"We love you to the moon and back!\"",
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
    refrain,
    wonderWord: {
      word: "serendipity",
      meaning: "finding something wonderfully lucky when you least expect it",
    },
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
