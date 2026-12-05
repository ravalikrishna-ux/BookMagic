import {
  AdventureFormData,
  AdventureTheme,
  ArtStyle,
  ChildQuality,
  DreamerTheme,
  FamilyFormData,
  LearningGoal,
  NarrativeStyle,
  Occasion,
  StoryTone,
  Storybook,
} from "./types";

export const MAX_NAME_LENGTH = 35;

export const NARRATIVE_STYLES: {
  id: NarrativeStyle;
  label: string;
  description: string;
}[] = [
  {
    id: "rhyme",
    label: "Bouncy Rhyme",
    description:
      "Musical read-aloud couplets, playful sound effects, and a catchy refrain.",
  },
  {
    id: "name-quest",
    label: "Name-Letter Quest",
    description:
      "Meet quirky creatures for each letter of your child's name to solve a mystery!",
  },
  {
    id: "lyrical",
    label: "Cozy Storybook",
    description:
      "Warm, sensory picture-book prose with page-turn surprises and heart.",
  },
];

export const CHILD_QUALITIES: ChildQuality[] = [
  "Bravery",
  "Curiosity",
  "Kindness",
  "Imagination",
  "Big Giggles",
  "Gentle Heart",
];

export const ADVENTURE_THEMES: {
  id: AdventureTheme;
  label: string;
  description: string;
  artwork: string;
}[] = [
  {
    id: "Travel",
    label: "Grand Travels",
    description: "Paper boats, friendly trails, and wondrous places near and far.",
    artwork: "/images/cover-adventure.jpg",
  },
  {
    id: "Cooking",
    label: "Kitchen Magic",
    description: "Warm pancakes, flour puffs, and tasty teamwork in the kitchen.",
    artwork: "/images/scene-kitchen.jpg",
  },
  {
    id: "Bedtime",
    label: "Cozy Bedtime",
    description: "Smiling crescent moons, soft quilts, and gentle drift-off dreams.",
    artwork: "/images/scene-bedtime.jpg",
  },
  {
    id: "Social Skills",
    label: "Kind Hearts",
    description: "Sharing, friendship, big feelings, and everyday kindness.",
    artwork: "/images/scene-family.jpg",
  },
  {
    id: "Space Explorer",
    label: "Starlight Rocket",
    description: "Cardboard rockets, smiling planets, and twinkling stardust.",
    artwork: "/images/scene-space.jpg",
  },
  {
    id: "Enchanted Forest",
    label: "Woodland Wonder",
    description: "Curious little foxes, glowing lanterns, and forest discovery.",
    artwork: "/images/cover-adventure.jpg",
  },
];

export const LEARNING_GOALS: {
  id: LearningGoal;
  title: string;
  description: string;
}[] = [
  {
    id: "Fun",
    title: "Pure Joy & Giggles",
    description: "Playful imagination, silly surprises, and warm read-aloud delight.",
  },
  {
    id: "Skill",
    title: "Build a Gentle Skill",
    description: "Brushing teeth, tidying toys, trying new foods, or taking turns.",
  },
  {
    id: "Knowledge",
    title: "Discover Something New",
    description: "Colors, counting, gentle animals, nature, or how things work.",
  },
];

export const OCCASIONS: Occasion[] = [
  "Birthday",
  "Just Because",
  "New Baby",
  "Holiday",
  "Milestone",
];

export const ART_STYLES: {
  id: ArtStyle;
  label: string;
  promptStyle: string;
  description: string;
}[] = [
  {
    id: "Warm Watercolor",
    label: "Warm Watercolor",
    promptStyle:
      "soft hand-painted watercolor children's picture book illustration on textured cotton paper, warm golden sunlit tones, gentle expressive ink linework, faithful storybook portrait likeness",
    description: "Delicate brushwork on textured cream cotton paper.",
  },
  {
    id: "3D Animated Storybook",
    label: "3D Animated Film",
    promptStyle:
      "heartwarming 3D animated feature film storybook illustration in the style of Pixar and Disney picture books, soft cinematic lighting, rich tactile fabrics, highly recognizable stylized facial likeness",
    description: "Luminous Pixar-inspired 3D storybook characters.",
  },
  {
    id: "Whimsical Gouache",
    label: "Whimsical Gouache",
    promptStyle:
      "cozy matte gouache children's storybook illustration, rich terracotta, sage green, and honey gold palette, modern heirloom picture book aesthetic with clear expressive faces",
    description: "Rich velvety color and modern heirloom charm.",
  },
  {
    id: "Classic Storybook",
    label: "Classic Ink & Wash",
    promptStyle:
      "timeless Beatrix Potter and classic golden-age picture book illustration, fine ink outlines, soft pastel washes, heartwarming detail and recognizable facial features",
    description: "Timeless ink-and-wash art built to be passed down.",
  },
  {
    id: "Storybook Anime",
    label: "Ghibli Picture Book",
    promptStyle:
      "warm hand-painted Studio Ghibli inspired storybook illustration, lush sunlit backgrounds, gentle expressive eyes and faithful likeness, cozy nostalgic atmosphere",
    description: "Lush hand-painted anime picture book warmth.",
  },
  {
    id: "Playful Paper Cutout",
    label: "Paper Cutout",
    promptStyle:
      "layered tactile paper collage and pastel picture book illustration, vibrant playful shapes, soft handcrafted shadows, with a charming clearly illustrated face",
    description: "Tactile layered shapes full of toddler-friendly color.",
  },
];

export const STORY_TONES: {
  id: StoryTone;
  label: string;
  description: string;
}[] = [
  {
    id: "Sentimental",
    label: "Heartwarming",
    description: "Tender, cozy, and full of love.",
  },
  {
    id: "Funny",
    label: "Playful & Funny",
    description: "Lighthearted giggles and silly family moments.",
  },
  {
    id: "Adventurous",
    label: "Adventurous",
    description: "A sweeping journey of milestones and discovery.",
  },
  {
    id: "Poetic",
    label: "Gentle Rhyme",
    description: "Musical read-aloud cadence for bedtime.",
  },
];

export const HOBBY_OPTIONS = [
  "Traveling",
  "Cooking",
  "Hiking",
  "Movie Nights",
  "Music & Dancing",
  "Board Games",
  "Reading Together",
  "Beach Days",
  "Gardening",
  "Sunday Pancakes",
];

export const MILESTONE_OPTIONS = [
  "First Trip",
  "First Apartment",
  "Getting a Pet",
  "The Proposal",
  "Wedding Day",
  "Buying a Home",
  "Welcoming Baby",
  "Big Move",
];

export const DREAMER_THEMES: DreamerTheme[] = [
  {
    id: "whimsical",
    name: "Whimsical Fairy",
    tagline: "Enchanted Petals & Fireflies",
    description:
      "Delicate wings, giant meadow blooms, and warm golden fireflies in a moonlit forest.",
    prompt:
      "A whimsical heirloom fairy tale portrait. The child has delicate translucent fairy wings, peacefully resting among giant soft watercolor blossoms in an enchanted sunlit forest with tiny glowing fireflies. Warm pastel palette, ethereal storybook lighting, photorealistic gentle skin detail.",
    accent: "#D95D48",
    previewImage: "/images/dreamer-fairy.jpg",
  },
  {
    id: "space",
    name: "Moonbeam Voyager",
    tagline: "Crescent Moon & Starlight",
    description:
      "Tucked snugly into a golden crescent moon drifting past soft clouds and twinkling stars.",
    prompt:
      "A dreamy celestial nursery portrait. The child is wearing a cozy cream knit sweater and cap, resting peacefully on a glowing golden crescent moon surrounded by fluffy cream clouds and gentle twinkling stars in a warm twilight indigo sky. Studio softbox lighting, magical and serene.",
    accent: "#3B527A",
    previewImage: "/images/scene-dreamer.jpg",
  },
  {
    id: "nature",
    name: "Woodland Nest",
    tagline: "Moss, Ferns & Soft Light",
    description:
      "Nestled in a cozy woven woodland basket surrounded by soft sage leaves and wildflowers.",
    prompt:
      "A rustic botanical newborn studio portrait. The child is nestled comfortably in a soft woven willow basket lined with cream linen and gentle sage leaves and tiny chamomile wildflowers. Soft dappled window light, organic earthy tones, peaceful heirloom photography.",
    accent: "#466B5E",
    previewImage: "/images/dreamer-woodland.jpg",
  },
  {
    id: "hero",
    name: "Tiny Cape Hero",
    tagline: "Cloud-Top Adventure",
    description:
      "A miniature linen superhero cape floating joyfully above golden sunset clouds.",
    prompt:
      "A joyful, heartwarming tiny superhero portrait. The child is wearing a cute handmade terracotta linen superhero cape and tiny star emblem, smiling above fluffy golden clouds overlooking a whimsical storybook skyline. Cinematic warm golden-hour studio lighting, adorable and crisp.",
    accent: "#B85C38",
    previewImage: "/images/dreamer-hero.jpg",
  },
  {
    id: "royal",
    name: "Storybook Crown",
    tagline: "Velvet & Antique Gold",
    description:
      "A miniature spun-gold crown resting on heirloom velvet cushions in a sunlit conservatory.",
    prompt:
      "A warm regal storybook portrait. The child wears a delicate tiny antique-gold crown and rests on a plush cream-and-terracotta velvet cushion with soft tassels inside a sunlit castle conservatory. Rich warm tones, timeless fine-art portrait lighting.",
    accent: "#B08235",
    previewImage: "/images/dreamer-royal.jpg",
  },
  {
    id: "vintage",
    name: "Heirloom Classic",
    tagline: "Linen, Lace & Warm Film",
    description:
      "Soft sepia-warmth, antique lace wraps, and a nostalgic heirloom keepsake feel.",
    prompt:
      "A timeless vintage fine-art children's portrait. The child is wrapped in heirloom cream knit and delicate antique lace beside a vintage leather keepsake suitcase and dried botanicals. Warm muted film tones, delicate grain, nostalgic museum-quality portrait.",
    accent: "#7A5C48",
    previewImage: "/images/dreamer-vintage.jpg",
  },
];

export const DEFAULT_ADVENTURE_DATA: AdventureFormData = {
  childName: "",
  childAge: 3,
  theme: "Bedtime",
  goal: "Fun",
  occasion: "Just Because",
  artStyle: "3D Animated Storybook",
  narrativeStyle: "rhyme",
  qualities: ["Curiosity", "Kindness"],
  hometown: "",
  pageCount: 4,
  dedication:
    "To our little explorer — may every page of your life be filled with wonder, kindness, and big giggles.",
  favoriteDetail: "",
  photo: null,
  extraCharacters: [],
  includePhotoSpots: false,
};

export const DEFAULT_FAMILY_DATA: FamilyFormData = {
  parents: [
    { id: "p1", name: "", role: "Parent" },
    { id: "p2", name: "", role: "Parent" },
  ],
  children: [{ id: "c1", name: "", role: "Child" }],
  pets: "",
  meetingLocation: "",
  meetingDate: "",
  firstImpression: "",
  sharedHobbies: [],
  bigMilestones: [],
  familyValues: "Kindness, curiosity, and always laughing together.",
  tone: "Sentimental",
  artStyle: "Warm Watercolor",
  dedication:
    "Before you ever arrived, our hearts were already saving a place just for you.",
  photo: null,
};

export const LOADING_MESSAGES_WITH_PHOTO = [
  "Studying your uploaded photo to keep every smile recognizable...",
  "Weaving rhyming rhythm, playful sound effects, and curious companions...",
  "Painting the illustrated book cover in your chosen art style...",
  "Drawing every page with your child as the unmistakable hero...",
  "Binding your pages with gold thread...",
];

export const LOADING_MESSAGES_NO_PHOTO = [
  "Opening the inkwell and warming the archival paper...",
  "Weaving rhyming rhythm, playful sound effects, and curious companions...",
  "Painting the illustrated book cover in your chosen art style...",
  "Composing warm storybook illustrations for each page...",
  "Binding your pages with gold thread...",
];

export const SAMPLE_BOOKS: Storybook[] = [
  {
    id: "sample-milo-adventure",
    kind: "adventure",
    title: "Milo & the Paper Boat Mystery",
    subtitle: "A Personalized Woodland Quest in Rhyme",
    dedication:
      "For our dearest Milo on your 3rd birthday — remember you are never ordinary; you are wondrous, brave, and deeply loved. Love, Mom & Dad",
    refrain: "Step by step, with a spark so bright — Milo can make any puzzle right!",
    wonderWord: {
      word: "luminous",
      meaning: "glowing softly with warm, friendly light in the dark",
    },
    coverImageUrl: "/images/cover-adventure.jpg",
    coverPrompt: "Milo walking along a sunlit woodland stream with a little red fox",
    artStyle: "Warm Watercolor",
    createdAt: "2026-11-20T10:00:00.000Z",
    mode: "preview",
    meta: {
      heroName: "Milo",
      themeLabel: "Travel",
      occasionOrTone: "Birthday",
    },
    pages: [
      {
        pageNumber: 1,
        chapterBadge: "Part I • The Whispering Map",
        soundEffect: "RUSTLE-PLINK!",
        text: "One honey-gold morning, just after eight,\nMilo found four paper boats by the gate!\nA red fox named Pip bowed low with a grin:\n\"Our river's lost sparkles — hop aboard, let's begin!\"\n\nStep by step, with a spark so bright —\nMilo can make any puzzle right!",
        interactiveCue:
          "Look & Play: Can you count the floating paper boats on the stream and wave hello to Pip the fox?",
        imagePrompt:
          "Toddler walking on a sunlit forest trail with a friendly little red fox and paper boats",
        imageUrl: "/images/cover-adventure.jpg",
      },
      {
        pageNumber: 2,
        chapterBadge: "Part II • The Flour-Cloud Kitchen",
        soundEffect: "POOF-PUFF!",
        text: "First stop: a kitchen that smelled sweet and warm,\nWhere berries went dancing in a cinnamon storm.\nMilo stirred pancakes with a big wooden spoon,\nWhile Marmalade Cat hummed a whisk-whirling tune!\n\nWAIT A SECOND — what shimmered inside the bowl?\nA tiny brass star map, tucked safe as a goal!",
        interactiveCue:
          "Act It Out: Pretend to stir a giant pancake bowl three times and puff flour off your nose!",
        imagePrompt:
          "Toddler in a polka dot apron mixing pancake batter with a curious cat",
        imageUrl: "/images/scene-kitchen.jpg",
      },
      {
        pageNumber: 3,
        chapterBadge: "Part III • Across the Starry Sky",
        soundEffect: "WHOOOSH!",
        text: "With a cardboard-and-brass rocket strapped snug to his back,\nMilo zoomed up the luminous, star-sprinkled track.\nA giggly green planet tipped its shiny gold ring:\n\"The sparkles you're seeking? They're the kindness you bring!\"\n\nStep by step, with a spark so bright —\nMilo had carried the magic in sight!",
        interactiveCue:
          "Count Together: Point to the smiling comet and count five twinkling golden stars!",
        imagePrompt:
          "Child with a cardboard rocket flying among smiling planets and stars",
        imageUrl: "/images/scene-space.jpg",
      },
      {
        pageNumber: 4,
        chapterBadge: "Part IV • Home & Extraordinary",
        soundEffect: "SHHH-TWINKLE...",
        text: "Back in his bedroom, the crescent moon smiled,\nSoft golden lantern light warming the child.\nPip tucked the boats neatly beside Teddy's paw;\nMilo was braver than anyone saw.\n\nNo ordinary kid could dream quite this wide —\nHappy Birthday, dear Milo, our joy and our pride.",
        interactiveCue:
          "Bedtime Whisper: Give Teddy (or someone beside you) a cozy squeeze and whisper \"Goodnight, Moon!\"",
        imagePrompt:
          "Cozy nursery at twilight with smiling crescent moon and teddy bear",
        imageUrl: "/images/scene-bedtime.jpg",
      },
    ],
  },
  {
    id: "sample-story-of-us",
    kind: "family",
    title: "The Day Our Hearts Found Home",
    subtitle: "The Story of Priya, Daniel & Little Maya",
    dedication:
      "Every winding road we walked led us straight to our favorite wonder of all — becoming your parents.",
    refrain: "Two hearts, one laugh, and a love that grew — all along, it was leading to you.",
    wonderWord: {
      word: "serendipity",
      meaning: "finding something wonderfully lucky when you least expect it",
    },
    coverImageUrl: "/images/scene-family.jpg",
    coverPrompt: "Loving family picnicking beneath a blossoming cherry tree",
    artStyle: "Warm Watercolor",
    createdAt: "2026-11-18T10:00:00.000Z",
    mode: "preview",
    meta: {
      heroName: "Maya",
      themeLabel: "Family Origin",
      occasionOrTone: "Sentimental",
    },
    pages: [
      {
        pageNumber: 1,
        chapterBadge: "Chapter I • A Lucky Spark",
        soundEffect: "CLINK-CLINK!",
        text: "Long before tiny sneakers lined up by our door,\nPriya met Daniel one day — and what's more,\nTwo mugs of warm cocoa went clinking in cheer,\nAnd a grand serendipity started right here!\n\nTwo hearts, one laugh, and a love that grew —\nAll along, it was leading to you.",
        interactiveCue:
          "Story Question: Can you point to the blossoming tree and imagine what the picnic sandwiches taste like?",
        imagePrompt:
          "Happy couple sharing a warm golden moment under a blooming tree",
        imageUrl: "/images/scene-family.jpg",
      },
      {
        pageNumber: 2,
        chapterBadge: "Chapter II • Suitcases & Secrets",
        soundEffect: "ZIP-SNAP!",
        text: "They packed a brown suitcase with sweaters and maps,\nTook windy-day hikes and cozy porch naps.\nEach funny mishap turned into a song,\nBecause side by side was where they belonged.\n\nYet one empty space stayed tucked in their heart —\nWaiting for someone to make the best part...",
        interactiveCue:
          "Look & Play: Spot the little brown keepsake suitcase and guess where your next family trip should be!",
        imagePrompt:
          "Keepsake heirloom storybook scene with vintage suitcase and wildflowers",
        imageUrl: "/images/dreamer-vintage.jpg",
      },
      {
        pageNumber: 3,
        chapterBadge: "Chapter III • Our Brightest Star",
        soundEffect: "TWINKLE-GLOW!",
        text: "Then came the morning the whole world stood still —\nYou arrived with a coo and a magic-sized thrill!\nEven the moon leaned down low from the sky,\nTo hum you our very first soft lullaby.\n\nTwo hearts, one laugh, and a love that grew —\nOur favorite miracle, Maya, is YOU.",
        interactiveCue:
          "Sweet Moment: Count the glowing fireflies around the crescent moon and give a big bedtime hug!",
        imagePrompt:
          "Sleeping baby tucked inside a golden crescent moon",
        imageUrl: "/images/scene-dreamer.jpg",
      },
      {
        pageNumber: 4,
        chapterBadge: "Chapter IV • Forever & Always",
        soundEffect: "SHHH-COZY...",
        text: "Now muddy-boot trails and pancakes at dawn,\nAnd bedtime-book giggles go on and on.\nWhenever you wonder how families are made:\nIt's patience, and laughter, and love that won't fade.\n\nNo matter how tall or how far you may roam,\nRight here in our arms is your forever home.",
        interactiveCue:
          "Together Time: Say together — \"We love you to the moon and back!\"",
        imagePrompt:
          "Cozy nursery bedroom at twilight under a smiling crescent moon",
        imageUrl: "/images/scene-bedtime.jpg",
      },
    ],
  },
];
