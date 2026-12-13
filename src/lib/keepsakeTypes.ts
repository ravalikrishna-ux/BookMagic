export type OccasionId =
  | "family_vacation"
  | "valentines"
  | "mothers_day"
  | "first_birthday"
  | "custom";

export type VoiceStyle = "warm_literary" | "gentle_rhyme" | "conversational";

export type KeepsakeThemeId =
  | "warm_linen"
  | "midnight_ink"
  | "botanical_sage"
  | "blush_heirloom";

export type IllustrationThemeId =
  | "pixar_realistic"
  | "studio_ghibli"
  | "bob_ross"
  | "crayon"
  | "mono_color"
  | "warm_watercolor"
  | "storybook_gouache"
  | "paper_cutout";

export type InputMode = "voice" | "madlibs" | "mixed";

export type ActStatus = "empty" | "skipped_placeholder" | "complete";

export interface IllustrationThemeSpec {
  id: IllustrationThemeId;
  name: string;
  promptLabel: string;
  badge: string;
  tagline: string;
  swatchColors: [string, string, string];
  promptStyle: string;
}

export interface KeepsakeThemeSpec {
  id: KeepsakeThemeId;
  name: string;
  tagline: string;
  paperHex: string;
  surfaceHex: string;
  inkHex: string;
  mutedHex: string;
  accentHex: string;
  secondaryHex: string;
}

export const KEEPSAKE_THEMES: KeepsakeThemeSpec[] = [
  {
    id: "warm_linen",
    name: "Warm Linen",
    tagline: "Cream archival paper & terracotta ink",
    paperHex: "#FAF6EE",
    surfaceHex: "#F1E9DA",
    inkHex: "#1F242B",
    mutedHex: "#5C636D",
    accentHex: "#C8553D",
    secondaryHex: "#B88A3E",
  },
  {
    id: "botanical_sage",
    name: "Botanical Sage",
    tagline: "Soft ivory & heirloom eucalyptus",
    paperHex: "#F7F9F6",
    surfaceHex: "#E8EFE9",
    inkHex: "#1D2824",
    mutedHex: "#52635B",
    accentHex: "#3F6658",
    secondaryHex: "#B08D57",
  },
  {
    id: "blush_heirloom",
    name: "Blush Heirloom",
    tagline: "Rose-tinted cotton & dusty plum",
    paperHex: "#FCF7F6",
    surfaceHex: "#F4E7E5",
    inkHex: "#2B2024",
    mutedHex: "#6D5A60",
    accentHex: "#B25864",
    secondaryHex: "#C5976E",
  },
  {
    id: "midnight_ink",
    name: "Midnight Keepsake",
    tagline: "Deep slate cloth & warm gold foil",
    paperHex: "#F8F6F1",
    surfaceHex: "#EAE6DD",
    inkHex: "#18202C",
    mutedHex: "#4E5868",
    accentHex: "#2B3D5B",
    secondaryHex: "#C29648",
  },
];

export const ILLUSTRATION_THEMES: IllustrationThemeSpec[] = [
  {
    id: "pixar_realistic",
    name: "Pixar Realistic",
    promptLabel: "3D Animated Cinema",
    badge: "3D Cinema",
    tagline: "Luminous 3D animated film realism & warm studio light",
    swatchColors: ["#F6A95C", "#4E7AB5", "#243454"],
    promptStyle:
      "cinematic 3D animated feature-film still, soft subsurface skin lighting, richly textured knitted fabrics and natural hair strands, expressive warm eyes, shallow depth of field, golden-hour film glow, heartfelt family storybook aesthetic",
  },
  {
    id: "studio_ghibli",
    name: "Studio Ghibli",
    promptLabel: "Hand-Painted Anime Storybook",
    badge: "Hand-Painted",
    tagline: "Lush hand-painted anime storybook & sunlit skies",
    swatchColors: ["#6AA67A", "#E9B76B", "#527C99"],
    promptStyle:
      "lush hand-painted Japanese animated feature-film storybook illustration, soft gouache and watercolor clouds, dappled golden sunlight through leaves, cozy lived-in domestic details, gentle expressive faces, nostalgic painted picture-book atmosphere",
  },
  {
    id: "bob_ross",
    name: "Bob Ross Painting",
    promptLabel: "Wet-on-Wet Oil Painting",
    badge: "Oil on Canvas",
    tagline: "Wet-on-wet oil brushstrokes, happy clouds & golden glow",
    swatchColors: ["#5D8266", "#D9A45B", "#3B526B"],
    promptStyle:
      "warm traditional wet-on-wet oil painting on stretched linen canvas, lush palette-knife foliage, glowing sunlit clouds, soft misty mountains and cozy woodland warmth, rich impasto oil brush textures, painterly portrait warmth",
  },
  {
    id: "crayon",
    name: "Wax Crayon",
    promptLabel: "Wax Crayon & Colored Pencil",
    badge: "Playful",
    tagline: "Charming hand-drawn wax crayon on warm cream paper",
    swatchColors: ["#E46552", "#F1C44F", "#4B8CC9"],
    promptStyle:
      "charming nostalgic wax crayon and colored pencil picture-book illustration on heavy textured cream drawing paper, visible waxy grain and joyful hand-drawn strokes, warm playful primary and pastel hues, tender handcrafted storybook charm",
  },
  {
    id: "mono_color",
    name: "Mono Color",
    promptLabel: "Monochrome Ink & Tonal Wash",
    badge: "Editorial",
    tagline: "Timeless single-hue fine-art ink & tonal wash",
    swatchColors: ["#232A34", "#6B7482", "#D9D4CA"],
    promptStyle:
      "timeless monochrome fine-art editorial storybook illustration rendered in a single cohesive ink-and-wash tonal palette, luminous highlights, expressive charcoal and ink-wash shading on warm archival cotton paper, gallery-grade heirloom print aesthetic",
  },
  {
    id: "warm_watercolor",
    name: "Warm Watercolor",
    promptLabel: "Warm Hand-Painted Watercolor",
    badge: "Heirloom",
    tagline: "Delicate hand-painted watercolor washes & soft ink",
    swatchColors: ["#D9886A", "#E8C58E", "#7C9B8A"],
    promptStyle:
      "delicate hand-painted watercolor children's picture-book illustration on cold-press cotton paper, translucent sunlit washes, soft blooming pigment edges, fine expressive sepia ink outlines, warm heirloom nursery aesthetic",
  },
  {
    id: "storybook_gouache",
    name: "Storybook Gouache",
    promptLabel: "Velvety Matte Gouache",
    badge: "Modern Print",
    tagline: "Velvety matte gouache & rich modern picture-book color",
    swatchColors: ["#C8553D", "#4F7464", "#E5B96F"],
    promptStyle:
      "rich velvety matte gouache picture-book illustration, warm terracotta, sage green, and honey gold color harmony, crisp painterly shapes, cozy modern indie-press heirloom children's book aesthetic",
  },
  {
    id: "paper_cutout",
    name: "Paper Cutout",
    promptLabel: "Layered Paper-Cutout Diorama",
    badge: "Tactile 3D",
    tagline: "Layered handcrafted paper diorama with soft shadows",
    swatchColors: ["#D96B52", "#598C7B", "#F2D59B"],
    promptStyle:
      "intricate layered handmade paper-cutout collage and miniature diorama illustration, textured colored cardstock edges, soft natural studio drop shadows between depth layers, tactile handcrafted storybook artistry",
  },
];

export interface MadLibBlank {
  key: string;
  placeholder: string;
  defaultValue: string;
}

export interface ActTemplateSpec {
  actNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  voicePrompt: string;
  photoHint: string;
  placeholderLabel: string;
  madLibParts: (string | MadLibBlank)[];
  quickChips: string[];
}

export interface OccasionSpec {
  id: OccasionId;
  badge: string;
  title: string;
  subtitle: string;
  defaultRecipientRole: string;
  defaultCreatorRole: string;
  titlePresets: { title: string; subtitle: string }[];
  acts: [
    ActTemplateSpec,
    ActTemplateSpec,
    ActTemplateSpec,
    ActTemplateSpec,
    ActTemplateSpec,
  ];
}

export const OCCASION_SPECS: OccasionSpec[] = [
  {
    id: "family_vacation",
    badge: "Vacation Time Capsule",
    title: "Before They Forget This Trip",
    subtitle:
      "Toddlers & young kids lose almost every early travel memory—until they go back on their own someday. Turn your trip into the bedtime book they'll keep forever.",
    defaultRecipientRole: "Little Explorer",
    defaultCreatorRole: "Mom & Dad",
    titlePresets: [
      {
        title: "The Trip You'll Always Remember",
        subtitle: "So You Never Forget Where We Went Together",
      },
      {
        title: "For When You Go Back Someday",
        subtitle: "Our First Big Adventure Together",
      },
      {
        title: "Little Feet, Big World",
        subtitle: "A Bedtime Travel Keepsake",
      },
    ],
    acts: [
      {
        actNumber: 1,
        title: "Getting There & First Sight",
        subtitle: "The journey & the moment their eyes went wide",
        voicePrompt:
          "How did you get there, and what was the very first thing that made their eyes go wide when you arrived?",
        photoHint: "Airport or road-trip snaps, stroller adventures, or first sight of the destination",
        placeholderLabel: "The Journey & First Sight",
        madLibParts: [
          "We packed ",
          { key: "packed", placeholder: "way too many snacks", defaultValue: "a suitcase full of snacks" },
          ", traveled by ",
          { key: "transport", placeholder: "airplane", defaultValue: "airplane" },
          ", and the moment we arrived, you stared in wonder at ",
          { key: "firstSight", placeholder: "the giant sparkling waves", defaultValue: "a whole brand-new world" },
          ".",
        ],
        quickChips: [
          "Window seat",
          "Airport snacks",
          "Stroller sprint",
          "First sight of the ocean",
          "Fell asleep on arrival",
          "New bed excitement",
        ],
      },
      {
        actNumber: 2,
        title: "The Big Wonder Moment",
        subtitle: "The magic you don't want them to lose",
        voicePrompt:
          "What was the single most magical moment of the whole trip—the one you wish they could remember forever?",
        photoHint: "The signature landmark, beach, mountain, or joyful wide-eyed moment",
        placeholderLabel: "The Big Wonder Moment",
        madLibParts: [
          "I wish you could remember the afternoon at ",
          { key: "spot", placeholder: "the sunny beach", defaultValue: "our favorite spot" },
          ", when you ",
          { key: "action", placeholder: "chased the tiny waves", defaultValue: "lit up with pure wonder" },
          " and laughed so hard ",
          { key: "reaction", placeholder: "everyone nearby smiled", defaultValue: "we wished we could freeze time" },
          ".",
        ],
        quickChips: [
          "Pure awe",
          "Sand between toes",
          "First time seeing animals",
          "Sunset magic",
          "Wouldn't leave",
          "Core memory",
        ],
      },
      {
        actNumber: 3,
        title: "The Tiny Obsession",
        subtitle: "What they actually cared about (and the funniest detour)",
        voicePrompt:
          "What silly, unexpected little thing did they obsess over—or what hilarious detour became your favorite story?",
        photoHint: "Funny candid moments, treats, hotel elevators, pigeons, or puddle-jumping",
        placeholderLabel: "The Tiny Obsession",
        madLibParts: [
          "We traveled all that way, and your absolute favorite thing was ",
          { key: "obsession", placeholder: "the hotel elevator and chasing pigeons", defaultValue: "the smallest, funniest surprise" },
          ". You kept saying \"",
          { key: "quote", placeholder: "again, again!", defaultValue: "look at that!" },
          "\" everywhere we went.",
        ],
        quickChips: [
          "Hotel elevator",
          "Pigeons & bugs",
          "Ice cream every day",
          "Pool > sightseeing",
          "Epic nap anywhere",
          "Refused to wear shoes",
        ],
      },
      {
        actNumber: 4,
        title: "Us, Out in the World",
        subtitle: "Quiet closeness in a brand-new place",
        voicePrompt:
          "Describe a quiet, tender moment together—shoulder rides, bedtime in a new room, or sharing a favorite meal.",
        photoHint: "Holding hands, shoulder rides, cozy dinners, or sleepy travel cuddles",
        placeholderLabel: "Us, Out in the World",
        madLibParts: [
          "At the end of a long day, with you tucked on ",
          { key: "cozySpot", placeholder: "Dad's shoulders", defaultValue: "our shoulders" },
          ", we realized the best part of the trip wasn't the view—it was ",
          { key: "realization", placeholder: "seeing the world through your eyes", defaultValue: "seeing everything through your eyes" },
          ".",
        ],
        quickChips: [
          "Shoulder rides",
          "Sleepy bedtime story",
          "New favorite food",
          "Holding tiny hands",
          "Rainy-day cuddle",
          "Matching outfits",
        ],
      },
      {
        actNumber: 5,
        title: "For When You Go Back Someday",
        subtitle: "A time-capsule note for their future self",
        voicePrompt:
          "Leave a note for the day they visit this place again as a grown-up. What should they look for, and what do you want them to know?",
        photoHint: "Your favorite family portrait from the trip",
        placeholderLabel: "For When You Go Back Someday",
        madLibParts: [
          "One day, you'll go back on your own two feet. When you do, visit ",
          { key: "returnSpot", placeholder: "that little ice cream shop by the water", defaultValue: "the place where we stood together" },
          ", order ",
          { key: "treat", placeholder: "a giant scoop of strawberry", defaultValue: "your favorite treat" },
          ", and remember that long before you could remember, ",
          { key: "promise", placeholder: "we were right here holding your hand", defaultValue: "we were right here holding your hand" },
          ".",
        ],
        quickChips: [
          "Go back at sunset",
          "Order the same treat",
          "You were so brave",
          "We held your hand",
          "First of many trips",
          "Take us with you",
        ],
      },
    ],
  },
  {
    id: "valentines",
    badge: "Valentine's Day",
    title: "Our Love Story, Now With Three",
    subtitle:
      "How you met, what you built, welcoming baby, and a love letter she'll keep forever.",
    defaultRecipientRole: "My Love",
    defaultCreatorRole: "Dad",
    titlePresets: [
      {
        title: "Every Road Led to You",
        subtitle: "A Valentine's Keepsake for Our Growing Family",
      },
      {
        title: "Six True Things About Us",
        subtitle: "Our Story — Then, Now, and Always",
      },
      {
        title: "Our Favorite Chapter Yet",
        subtitle: "From Two Hearts to Three",
      },
    ],
    acts: [
      {
        actNumber: 1,
        title: "How We Began",
        subtitle: "The first meeting & the spark",
        voicePrompt:
          "Tell me about where you first met and the exact moment you knew she was special.",
        photoHint: "Early date selfies, where you met, or a favorite early trip",
        placeholderLabel: "Early Days & First Spark",
        madLibParts: [
          "We met at ",
          { key: "place", placeholder: "a corner coffee shop", defaultValue: "a crowded coffee shop" },
          " and I knew everything had changed the moment you ",
          { key: "moment", placeholder: "laughed at my terrible joke", defaultValue: "lit up the whole room" },
          ".",
        ],
        quickChips: [
          "Coffee shop",
          "Through friends",
          "Instant chemistry",
          "Talked for hours",
          "Rainy night",
          "First trip together",
        ],
      },
      {
        actNumber: 2,
        title: "What We Built",
        subtitle: "Home, adventures, or weathering a hard chapter",
        voicePrompt:
          "What's a memory or tough season that made you realize you were truly a team?",
        photoHint: "Moving in, wedding/milestone moments, or everyday home life",
        placeholderLabel: "Building Our Life Together",
        madLibParts: [
          "Through ",
          { key: "season", placeholder: "a big move and busy years", defaultValue: "all the busy seasons" },
          ", you turned our ordinary days into ",
          { key: "feeling", placeholder: "the safest place on earth", defaultValue: "my favorite place to come home to" },
          ".",
        ],
        quickChips: [
          "Long distance",
          "Moving in together",
          "Sunday pancakes",
          "A tough year",
          "Building a home",
          "Road trips",
        ],
      },
      {
        actNumber: 3,
        title: "Waiting for Baby",
        subtitle: "Anticipation, nursery nights & growing hope",
        voicePrompt:
          "What do you remember most about waiting for your baby to arrive?",
        photoHint: "Baby bump, setting up the nursery, or hospital bag day",
        placeholderLabel: "Waiting for Our Little One",
        madLibParts: [
          "While we waited for ",
          { key: "baby", placeholder: "our little one", defaultValue: "our baby" },
          ", I loved watching you ",
          { key: "detail", placeholder: "fold tiny onesies by the window", defaultValue: "prepare our home with so much love" },
          ".",
        ],
        quickChips: [
          "Nursery setup",
          "Tiny shoes",
          "Late-night cravings",
          "First ultrasound",
          "Counting down days",
          "Quiet anticipation",
        ],
      },
      {
        actNumber: 4,
        title: "Us as Three",
        subtitle: "Watching her become a mother",
        voicePrompt:
          "Describe a quiet moment watching her with your baby that melted your heart.",
        photoHint: "First cuddles, family walks, sleepy morning snuggles",
        placeholderLabel: "Our New World as Three",
        madLibParts: [
          "Seeing you hold our baby during ",
          { key: "time", placeholder: "quiet 2 a.m. feeds", defaultValue: "sleepy early mornings" },
          " showed me a kind of ",
          { key: "quality", placeholder: "grace and fierce love", defaultValue: "magic" },
          " I never knew existed.",
        ],
        quickChips: [
          "2 a.m. lullabies",
          "First family walk",
          "Morning snuggles",
          "Baby's first giggle",
          "Fierce mama love",
          "Golden hour",
        ],
      },
      {
        actNumber: 5,
        title: "My Promise to You",
        subtitle: "Your Valentine's sign-off",
        voicePrompt:
          "What is the one thing you want her to always remember on this Valentine's Day?",
        photoHint: "Your favorite photo of the two of you or the whole family",
        placeholderLabel: "Always & Forever",
        madLibParts: [
          "Even on the tired days, I choose ",
          { key: "promise", placeholder: "you, this messy kitchen, and this life", defaultValue: "you and this beautiful life we made" },
          " — today and every Valentine's to come.",
        ],
        quickChips: [
          "Forever my Valentine",
          "You amaze me daily",
          "Best mom & partner",
          "Still falling for you",
          "Our greatest adventure",
        ],
      },
    ],
  },
  {
    id: "mothers_day",
    badge: "Mother's Day",
    title: "To the Heart of Our Home",
    subtitle:
      "Celebrate her quiet strength, 2 a.m. tenderness, and the way baby looks at Mom.",
    defaultRecipientRole: "Mom",
    defaultCreatorRole: "Dad",
    titlePresets: [
      {
        title: "To the Heart of Our Home",
        subtitle: "A Mother's Day Keepsake",
      },
      {
        title: "All the Ways You Are Magic",
        subtitle: "Watching You Become Mom",
      },
      {
        title: "Our Favorite Person in the World",
        subtitle: "Happy Mother's Day, With All Our Love",
      },
    ],
    acts: [
      {
        actNumber: 1,
        title: "Before You Were \"Mom\"",
        subtitle: "The woman I fell in love with",
        voicePrompt:
          "What qualities did you love about her long before motherhood, that make her an incredible mom today?",
        photoHint: "A favorite portrait of her or a joyful pre-baby memory",
        placeholderLabel: "The Woman Who Stole My Heart",
        madLibParts: [
          "Even before motherhood, your ",
          { key: "trait", placeholder: "warm laugh and steady heart", defaultValue: "kindness and warmth" },
          " made everyone around you feel ",
          { key: "effect", placeholder: "completely seen and loved", defaultValue: "right at home" },
          ".",
        ],
        quickChips: [
          "Warmest laugh",
          "Fierce kindness",
          "Quiet strength",
          "Thoughtful details",
          "Always shows up",
        ],
      },
      {
        actNumber: 2,
        title: "Becoming a Mother",
        subtitle: "First days & quiet strength",
        voicePrompt:
          "Tell me about the moment you watched her step into motherhood in those first few days.",
        photoHint: "Hospital first hold, coming home, or first week together",
        placeholderLabel: "Your First Days as Mom",
        madLibParts: [
          "The day you became a mother, I watched you ",
          { key: "action", placeholder: "calm every cry with just your voice", defaultValue: "wrap our baby in pure peace" },
          " and I was in complete awe.",
        ],
        quickChips: [
          "First skin-to-skin",
          "Coming home day",
          "Natural instinct",
          "Brave & tender",
          "Tears of joy",
        ],
      },
      {
        actNumber: 3,
        title: "The Little Moments",
        subtitle: "2 a.m. lullabies & everyday magic",
        voicePrompt:
          "What everyday thing does she do for baby that she probably thinks no one notices?",
        photoHint: "Candid bath time, rocking chair, stroller walks, or story time",
        placeholderLabel: "Everyday Magic",
        madLibParts: [
          "I notice the quiet things — ",
          { key: "detail", placeholder: "your whispered songs at 2 a.m.", defaultValue: "your gentle songs and endless patience" },
          " — and how you give your whole heart without ever asking for applause.",
        ],
        quickChips: [
          "2 a.m. lullabies",
          "Silly baby voices",
          "Rocking chair naps",
          "Storytime cuddles",
          "Endless patience",
        ],
      },
      {
        actNumber: 4,
        title: "Through Baby's Eyes",
        subtitle: "How they look at you",
        voicePrompt:
          "How does baby react when Mom walks into the room or smiles at them?",
        photoHint: "Baby staring up at Mom, big giggles, or reaching hands",
        placeholderLabel: "Mom Is My Whole World",
        madLibParts: [
          "Whenever you walk into the room, ",
          { key: "reaction", placeholder: "those tiny arms reach straight for you", defaultValue: "our baby's whole face lights up" },
          " because your arms are home.",
        ],
        quickChips: [
          "Instant smile",
          "Reaching tiny hands",
          "Biggest giggles",
          "Safe in Mom's arms",
          "Eyes following Mom",
        ],
      },
      {
        actNumber: 5,
        title: "Thank You, Always",
        subtitle: "Your Mother's Day letter",
        voicePrompt:
          "What do you want to thank her for this Mother's Day?",
        photoHint: "A glowing photo of Mom & baby together",
        placeholderLabel: "Happy Mother's Day",
        madLibParts: [
          "Thank you for being ",
          { key: "gratitude", placeholder: "the heartbeat of our little family", defaultValue: "the heart and warmth of our home" },
          ". We love you more than words can hold.",
        ],
        quickChips: [
          "Heart of our home",
          "Forever grateful",
          "Luckiest family",
          "You are enough",
          "Loved beyond measure",
        ],
      },
    ],
  },
  {
    id: "first_birthday",
    badge: "1st Birthday",
    title: "Year One With You",
    subtitle:
      "Capture arrival day, tiny firsts, funny quirks, and your wishes for the years ahead.",
    defaultRecipientRole: "Mom",
    defaultCreatorRole: "Dad",
    titlePresets: [
      {
        title: "Year One With You",
        subtitle: "Twelve Months of Tiny Miracles",
      },
      {
        title: "Our First Trip Around the Sun",
        subtitle: "A First Birthday Keepsake",
      },
      {
        title: "The Year You Changed Everything",
        subtitle: "Celebrating Your First Birthday",
      },
    ],
    acts: [
      {
        actNumber: 1,
        title: "The Day You Arrived",
        subtitle: "Welcome to the world",
        voicePrompt:
          "Tell me about the day your baby arrived — what was the very first thing you noticed?",
        photoHint: "Newborn arrival, tiny fingers/toes, or hospital bassinet",
        placeholderLabel: "Hello, World",
        madLibParts: [
          "The moment you arrived, we couldn't stop staring at ",
          { key: "feature", placeholder: "your tiny fingers and wide curious eyes", defaultValue: "your tiny hands and sleepy smile" },
          ". Our whole world changed in a heartbeat.",
        ],
        quickChips: [
          "Tiny fingers & toes",
          "First cry",
          "Wide curious eyes",
          "Instant love",
          "Hospital swaddle",
        ],
      },
      {
        actNumber: 2,
        title: "Tiny Firsts",
        subtitle: "First smile, giggle, roll, or step",
        voicePrompt:
          "Which 'first' this year made you laugh out loud or tear up with pride?",
        photoHint: "First gummy smile, tummy time, sitting up, or first bites",
        placeholderLabel: "So Many Firsts",
        madLibParts: [
          "We cheered so loud the day you ",
          { key: "milestone", placeholder: "let out your first big belly laugh", defaultValue: "gave us your first big smile" },
          " — every week brought a brand-new wonder.",
        ],
        quickChips: [
          "First real smile",
          "Belly giggles",
          "First solid food",
          "Rolling over",
          "First tooth",
          "Wobbly steps",
        ],
      },
      {
        actNumber: 3,
        title: "Your Favorite Things",
        subtitle: "Quirks, songs & daily joys",
        voicePrompt:
          "What funny little habits, songs, or toys guarantee a smile right now?",
        photoHint: "Favorite plushie, messy mealtime, bath splashes, or reading",
        placeholderLabel: "All Your Little Quirks",
        madLibParts: [
          "Nothing makes you happier than ",
          { key: "favorite", placeholder: "splashing in the tub and dancing to music", defaultValue: "music, peek-a-boo, and cozy books" },
          " — we never want to forget this exact stage.",
        ],
        quickChips: [
          "Peek-a-boo",
          "Bath time splashes",
          "Favorite stuffed animal",
          "Dancing to music",
          "Messy snacks",
          "Bedtime books",
        ],
      },
      {
        actNumber: 4,
        title: "Our Family Rhythm",
        subtitle: "Weekends, walks & love",
        voicePrompt:
          "What does a favorite weekend morning look like for your family now?",
        photoHint: "Park stroller walks, morning coffee with baby, family cuddles",
        placeholderLabel: "Our Favorite Days",
        madLibParts: [
          "Our favorite weekends are slow mornings filled with ",
          { key: "ritual", placeholder: "stroller walks, giggles, and warm pancakes", defaultValue: "snuggles, neighborhood walks, and laughter" },
          " — just the three of us.",
        ],
        quickChips: [
          "Morning snuggles",
          "Park walks",
          "Weekend pancakes",
          "Bedtime routine",
          "Family adventures",
        ],
      },
      {
        actNumber: 5,
        title: "My Wish for Your Future",
        subtitle: "A first-birthday blessing",
        voicePrompt:
          "When your child reads this years from now, what do you hope they always know?",
        photoHint: "Birthday portrait, smash cake, or family hug",
        placeholderLabel: "Happy First Birthday",
        madLibParts: [
          "As you turn one, my wish for you is ",
          { key: "wish", placeholder: "a curious mind, a brave heart, and endless joy", defaultValue: "a life full of wonder, kindness, and laughter" },
          " — and to always know how fiercely you are loved.",
        ],
        quickChips: [
          "Stay curious",
          "Be brave & kind",
          "Always our baby",
          "Fiercely loved",
          "Big adventures ahead",
        ],
      },
    ],
  },
  {
    id: "custom",
    badge: "Custom Keepsake",
    title: "Our Family Memory Book",
    subtitle:
      "A timeless 5-chapter keepsake for anniversaries, holidays, or just because.",
    defaultRecipientRole: "Partner",
    defaultCreatorRole: "Dad",
    titlePresets: [
      {
        title: "The Story of Us",
        subtitle: "A Family Keepsake Edition",
      },
      {
        title: "Little Moments, Big Love",
        subtitle: "Chapters We Never Want to Forget",
      },
    ],
    acts: [
      {
        actNumber: 1,
        title: "Where It Started",
        subtitle: "The beginning of this chapter",
        voicePrompt: "Set the scene — where does this favorite chapter of your story begin?",
        photoHint: "2–4 photos from the start of this memory",
        placeholderLabel: "Chapter One",
        madLibParts: [
          "Every great story starts somewhere, and ours began with ",
          { key: "start", placeholder: "one unforgettable day", defaultValue: "a moment we'll always treasure" },
          ".",
        ],
        quickChips: ["New beginnings", "Favorite place", "First spark", "Unforgettable day"],
      },
      {
        actNumber: 2,
        title: "Along the Way",
        subtitle: "Adventures & laughter",
        voicePrompt: "What's a funny or heartwarming memory from along the way?",
        photoHint: "Candid moments, trips, or shared hobbies",
        placeholderLabel: "Chapter Two",
        madLibParts: [
          "Along the way, we learned that the best memories come from ",
          { key: "detail", placeholder: "laughing through the unexpected", defaultValue: "showing up for each other" },
          ".",
        ],
        quickChips: ["Big laughs", "Road trips", "Cozy weekends", "Inside jokes"],
      },
      {
        actNumber: 3,
        title: "What Matters Most",
        subtitle: "The quiet heart of our home",
        voicePrompt: "Describe a small everyday detail about your family you hope never changes.",
        photoHint: "Everyday home life, morning routines, or candid smiles",
        placeholderLabel: "Chapter Three",
        madLibParts: [
          "What I treasure most is ",
          { key: "treasure", placeholder: "our quiet evenings together", defaultValue: "the warmth inside our home" },
          ".",
        ],
        quickChips: ["Quiet evenings", "Kitchen dancing", "Bedtime stories", "Simple joys"],
      },
      {
        actNumber: 4,
        title: "Growing Together",
        subtitle: "How far we've come",
        voicePrompt: "What makes you proudest when you look at your family today?",
        photoHint: "Recent family favorites",
        placeholderLabel: "Chapter Four",
        madLibParts: [
          "Looking at us today, I am proudest of ",
          { key: "pride", placeholder: "the love and kindness we share", defaultValue: "the life we've built together" },
          ".",
        ],
        quickChips: ["Stronger together", "Growing family", "Full hearts", "So proud"],
      },
      {
        actNumber: 5,
        title: "For All Our Tomorrows",
        subtitle: "A closing note",
        voicePrompt: "Share a closing note or promise for the years ahead.",
        photoHint: "Your favorite closing family portrait",
        placeholderLabel: "Chapter Five",
        madLibParts: [
          "Here's to ",
          { key: "future", placeholder: "every chapter still ahead of us", defaultValue: "a lifetime of memories together" },
          " — always with love.",
        ],
        quickChips: ["Always & forever", "Best is yet to come", "With all my love", "Grateful every day"],
      },
    ],
  },
];

export interface CastMetadata {
  recipientName: string;
  recipientRole: string;
  creatorName: string;
  childName: string;
  childBirthdate: string;
  tripDestination?: string;
  tripDates?: string;
  childAgeOnTrip?: string;
  travelBuddy?: string;
  bookTitle: string;
  subtitle: string;
  themeId: KeepsakeThemeId;
  illustrationThemeId: IllustrationThemeId;
  voiceStyle: VoiceStyle;
  imprintName: string;
  dedicationNote: string;
  occasionLabel?: string;
  visualDirectives?: string[];
}

export interface MemoryPhotoItem {
  id: string;
  assetId: string;
  caption: string;
  generatedAssetId?: string | null;
}

export interface PhotoGpsCoords {
  lat: number;
  lng: number;
}

export interface LocalMediaAsset {
  id: string;
  actNumber: 0 | 1 | 2 | 3 | 4 | 5;
  fileName: string;
  width: number;
  height: number;
  aspectRatio: number;
  dpiAtFullBleed: number;
  focalPoint: { x: number; y: number };
  caption: string;
  createdAt: string;
  kind?: "uploaded" | "generated";
  illustrationThemeId?: IllustrationThemeId;
  sourceAssetIds?: string[];
  scenePrompt?: string;
  remoteAssetUrl?: string;
  capturedAt?: string | null;
  capturedAtSource?: "exif" | "file" | null;
  gps?: PhotoGpsCoords | null;
  locationName?: string | null;
  locationCity?: string | null;
  locationRegion?: string | null;
  locationCountry?: string | null;
}

export interface ActInput {
  actNumber: 1 | 2 | 3 | 4 | 5;
  status: ActStatus;
  inputMode: InputMode;
  photoIds: string[];
  rawTranscript: string;
  madLibsValues: Record<string, string>;
  selectedChips: string[];
  chapterTitle: string;
  polishedBeat1: string;
  polishedBeat2: string;
  pullQuote: string;
  heroScenePrompt?: string;
  companionScenePrompt?: string;
  generatedHeroAssetId?: string | null;
  generatedCompanionAssetId?: string | null;
  locationSummary?: string;
  dateSummary?: string;
}

export type PageTemplateId =
  | "title_page"
  | "copyright_imprint"
  | "dedication"
  | "act_opener_text"
  | "full_bleed_photo"
  | "photo_duo_split"
  | "photo_trio_editorial"
  | "photo_quad_grid"
  | "styled_placeholder"
  | "story_text_pullquote"
  | "closing_letter"
  | "keepsake_milestones"
  | "colophon";

export interface PhotoSlotSpec {
  slotId: string;
  assetId: string | null;
  placeholderLabel: string;
  actNumber?: 1 | 2 | 3 | 4 | 5;
  scenePrompt?: string;
  sourceAssetIds?: string[];
  originalAssetId?: string | null;
  generatedAssetId?: string | null;
  isGenerated?: boolean;
}

export interface BookPageSpec {
  pageNumber: number; // 1..28
  actNumber?: 1 | 2 | 3 | 4 | 5;
  template: PageTemplateId;
  kicker?: string;
  headline?: string;
  bodyText?: string;
  pullQuote?: string;
  photoSlots: PhotoSlotSpec[];
}

export interface AsyncJobReference {
  jobId: string;
  accessToken: string;
  runId?: string;
  mode: "server_workflow" | "client_parallel";
  startedAt: string;
  status:
    | "queued"
    | "polishing"
    | "illustrating"
    | "recovering"
    | "completed"
    | "partial"
    | "failed";
  ingestedSlots: string[];
}

export interface KeepsakeSessionInfo {
  sessionCode: string;
  email?: string;
  emailSavedAt?: string | null;
  emailPromptDismissed?: boolean;
  lastSavedAt?: string | null;
  generationStatus?:
    | "idle"
    | "queued"
    | "polishing"
    | "illustrating"
    | "recovering"
    | "paused"
    | "partial"
    | "completed"
    | "failed";
  generationProgress?: {
    done: number;
    total: number;
    failed: number;
    storyPolished: boolean;
  };
  asyncJob?: AsyncJobReference | null;
  editedPageNumbers?: number[];
}

export type InterviewStage =
  | "occasion"
  | "cast"
  | "memories"
  | "style_and_details"
  | "photos_check"
  | "ready";

export interface InterviewChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
  quickReplies?: string[];
  attachedAssetIds?: string[];
  model?: string;
  actionLabel?: string;
}

export interface InterviewExtractedProfile {
  occasion?: OccasionId;
  occasionLabel?: string;
  recipientName?: string;
  recipientRole?: string;
  creatorName?: string;
  childName?: string;
  childAgeOnTrip?: string;
  tripDestination?: string;
  tripDates?: string;
  travelBuddy?: string;
  suggestedTitle?: string;
  suggestedSubtitle?: string;
  illustrationThemeId?: IllustrationThemeId;
  voiceStyle?: VoiceStyle;
  keyMemories?: string[];
  visualDirectives?: string[];
  toneNotes?: string;
}

export interface StoryArcActPlan {
  actNumber: 1 | 2 | 3 | 4 | 5;
  arcRole: string;
  chapterTitle: string;
  beatSummary: string;
  polishedBeat1: string;
  polishedBeat2: string;
  pullQuote: string;
  heroScenePrompt: string;
  companionScenePrompt: string;
}

export interface GeneratedStoryArc {
  bookTitle: string;
  subtitle: string;
  arcSummary: string;
  emotionalTheme: string;
  visualStyleNotes: string;
  dedicationNote: string;
  coverScenePrompt: string;
  closingScenePrompt: string;
  acts: [
    StoryArcActPlan,
    StoryArcActPlan,
    StoryArcActPlan,
    StoryArcActPlan,
    StoryArcActPlan,
  ];
  model?: string;
  generatedAt?: string;
}

export type BookEditorActionType =
  | "none"
  | "edit_current_illustration"
  | "edit_all_illustrations"
  | "add_visual_directive"
  | "edit_page_text"
  | "edit_story_arc"
  | "update_cast"
  | "switch_art_theme";

export interface BookEditorAction {
  type: BookEditorActionType;
  targetPageNumber?: number;
  targetSlotId?: string;
  targetActNumber?: 1 | 2 | 3 | 4 | 5;
  visualEditInstruction?: string;
  visualDirectiveToSave?: string;
  storyEditInstruction?: string;
  illustrationThemeId?: IllustrationThemeId;
  castPatch?: {
    bookTitle?: string;
    subtitle?: string;
    dedicationNote?: string;
    voiceStyle?: VoiceStyle;
  };
}

export interface StoryInterviewState {
  messages: InterviewChatMessage[];
  stage: InterviewStage;
  progressPercent: number;
  readyToBuildArc: boolean;
  lastInteractionId?: string | null;
  extractedProfile: InterviewExtractedProfile;
  storyArc?: GeneratedStoryArc | null;
  editMessages?: InterviewChatMessage[];
  editInteractionId?: string | null;
}

export interface KeepsakeProject {
  id: string;
  occasion: OccasionId;
  creationMode?: "chat" | "form";
  cast: CastMetadata;
  acts: [ActInput, ActInput, ActInput, ActInput, ActInput];
  memoryPhotos?: MemoryPhotoItem[];
  pages: BookPageSpec[];
  coverAssetId: string | null;
  coverScenePrompt?: string;
  closingAssetId: string | null;
  closingScenePrompt?: string;
  currentStep: 1 | 2 | 3 | 4 | 5 | 6;
  activeAct: 1 | 2 | 3 | 4 | 5;
  assembledAt: string | null;
  updatedAt: string;
  session?: KeepsakeSessionInfo;
  interview?: StoryInterviewState;
}

export interface PreflightIssue {
  id: string;
  severity: "warn" | "error";
  pageNumber?: number;
  actNumber?: 1 | 2 | 3 | 4 | 5;
  title: string;
  detail: string;
}

export interface PreflightResult {
  ready: boolean;
  placeholderCount: number;
  lowDpiCount: number;
  overflowCount: number;
  actsWithPhotos: number;
  generatedIllustrationCount: number;
  issues: PreflightIssue[];
}

export function isVacationOccasion(occasion: OccasionId): boolean {
  return occasion === "family_vacation";
}

export function getOccasionSpec(id: OccasionId): OccasionSpec {
  return OCCASION_SPECS.find((o) => o.id === id) || OCCASION_SPECS[0];
}

export function getKeepsakeTheme(id: KeepsakeThemeId): KeepsakeThemeSpec {
  return KEEPSAKE_THEMES.find((t) => t.id === id) || KEEPSAKE_THEMES[0];
}

export function getIllustrationTheme(
  id?: IllustrationThemeId | null
): IllustrationThemeSpec {
  return (
    ILLUSTRATION_THEMES.find((t) => t.id === id) || ILLUSTRATION_THEMES[0]
  );
}

const SESSION_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateSessionCode(): string {
  let part1 = "";
  let part2 = "";
  for (let i = 0; i < 4; i++) {
    part1 +=
      SESSION_CODE_CHARS[
        Math.floor(Math.random() * SESSION_CODE_CHARS.length)
      ];
  }
  for (let i = 0; i < 2; i++) {
    part2 +=
      SESSION_CODE_CHARS[
        Math.floor(Math.random() * SESSION_CODE_CHARS.length)
      ];
  }
  return `BM-${part1}-${part2}`;
}

export function countGeneratedIllustrations(project: KeepsakeProject): number {
  let count = 0;
  if (project.coverAssetId && project.coverAssetId.startsWith("gen-")) {
    count += 1;
  }
  for (const act of project.acts) {
    if (act.generatedHeroAssetId && act.generatedHeroAssetId.startsWith("gen-")) {
      count += 1;
    }
    if (
      act.generatedCompanionAssetId &&
      act.generatedCompanionAssetId.startsWith("gen-")
    ) {
      count += 1;
    }
  }
  if (project.closingAssetId && project.closingAssetId.startsWith("gen-")) {
    count += 1;
  }
  return count;
}

export function ensureProjectSession(
  project: KeepsakeProject
): KeepsakeProject {
  const existing = project.session;
  const generatedDone = countGeneratedIllustrations(project);
  if (existing && existing.sessionCode) {
    return {
      ...project,
      session: {
        ...existing,
        generationStatus: existing.generationStatus || "idle",
        generationProgress: existing.generationProgress || {
          done: generatedDone,
          total: 12,
          failed: 0,
          storyPolished: Boolean(
            project.acts.every(
              (a) => a.polishedBeat1.trim() && a.polishedBeat2.trim()
            )
          ),
        },
      },
    };
  }
  return {
    ...project,
    session: {
      sessionCode: generateSessionCode(),
      lastSavedAt: project.updatedAt || new Date().toISOString(),
      generationStatus: generatedDone >= 12 ? "completed" : "idle",
      generationProgress: {
        done: generatedDone,
        total: 12,
        failed: 0,
        storyPolished: Boolean(
          project.acts.every(
            (a) => a.polishedBeat1.trim() && a.polishedBeat2.trim()
          )
        ),
      },
    },
  };
}

export function createDefaultKeepsakeProject(
  occasion: OccasionId = "family_vacation"
): KeepsakeProject {
  const spec = getOccasionSpec(occasion);
  const firstPreset = spec.titlePresets[0];
  const acts = spec.acts.map((a): ActInput => {
    const madLibsValues: Record<string, string> = {};
    for (const part of a.madLibParts) {
      if (typeof part !== "string") {
        madLibsValues[part.key] = "";
      }
    }
    return {
      actNumber: a.actNumber,
      status: "empty",
      inputMode: "voice",
      photoIds: [],
      rawTranscript: "",
      madLibsValues,
      selectedChips: [],
      chapterTitle: a.title,
      polishedBeat1: "",
      polishedBeat2: "",
      pullQuote: "",
      heroScenePrompt: "",
      companionScenePrompt: "",
      generatedHeroAssetId: null,
      generatedCompanionAssetId: null,
    };
  }) as [ActInput, ActInput, ActInput, ActInput, ActInput];

  const nowIso = new Date().toISOString();

  return {
    id: `keepsake-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    occasion,
    cast: {
      recipientName: "",
      recipientRole: spec.defaultRecipientRole,
      creatorName: occasion === "family_vacation" ? "Mom & Dad" : "",
      childName: "",
      childBirthdate: "",
      tripDestination: "",
      tripDates: "",
      childAgeOnTrip: "",
      travelBuddy: "",
      bookTitle: firstPreset.title,
      subtitle: firstPreset.subtitle,
      themeId: "warm_linen",
      illustrationThemeId: "pixar_realistic",
      voiceStyle: occasion === "family_vacation" ? "gentle_rhyme" : "warm_literary",
      imprintName: "Our Family Press",
      dedicationNote: "",
      occasionLabel: occasion === "family_vacation" ? "Memory Imprint" : "Mother's Day",
      visualDirectives: [],
    },
    acts,
    memoryPhotos: [],
    pages: [],
    coverAssetId: null,
    coverScenePrompt: "",
    closingAssetId: null,
    closingScenePrompt: "",
    currentStep: 1,
    activeAct: 1,
    assembledAt: null,
    updatedAt: nowIso,
    session: {
      sessionCode: generateSessionCode(),
      lastSavedAt: nowIso,
      generationStatus: "idle",
      generationProgress: {
        done: 0,
        total: 12,
        failed: 0,
        storyPolished: false,
      },
    },
  };
}

export function createInitialInterviewState(
  occasion?: OccasionId | null,
  initialCast?: Partial<CastMetadata>
): StoryInterviewState {
  const nowIso = new Date().toISOString();
  let greeting =
    "Hi there! I'm your BookMagic Story Guide. Before we craft your story arc, I'd love to ask a few quick questions so your book feels unmistakably yours. Who are we making this book for, and what's the occasion or memory you want to capture?";
  let quickReplies: string[] = [
    "A Mother's Day gift for Mom",
    "Our toddler's vacation memory book",
    "A birthday keepsake",
    "Our love story for Valentine's / Anniversary",
  ];

  if (occasion === "family_vacation") {
    greeting =
      "Hi! Let's capture this trip before the little moments fade. Before I design your story arc, tell me a bit about your hero: what's your child's name, roughly how old were they on the trip, and where did you go?";
    quickReplies = [
      "We took Leo (age 3) to Disney!",
      "Our family trip to Japan",
      "A sunny beach trip together",
    ];
  } else if (occasion === "mothers_day") {
    greeting =
      "Hi there! Making a keepsake book for Mom is such a thoughtful gift. Before we build the story arc, tell me the names of who's starring — what's Mom's name, your name, and your child's name (or names)?";
    quickReplies = [
      "Mom is Maya, I'm Sam, and baby is Leo",
      "It's for her 1st Mother's Day!",
      "A birthday keepsake for Mom",
    ];
  } else if (occasion === "valentines") {
    greeting =
      "Hi! I'd love to help weave your love story into a keepsake hardcover. Before we sketch the story arc, what are your names (you, your partner, and your child if you have one), and where did you two first meet?";
    quickReplies = [
      "We met at a coffee shop!",
      "We met through friends",
      "Tell you all about us",
    ];
  } else if (occasion === "first_birthday") {
    greeting =
      "Happy almost first birthday! Before we shape your Year One story arc, what's your little one's name, who's giving the book, and what's one tiny memory from arrival day or their first giggle?";
    quickReplies = [
      "Our baby Maya is turning one!",
      "First belly laughs & bedtime songs",
    ];
  } else if (occasion === "custom") {
    greeting =
      "Hi! I'm excited to help craft your custom keepsake book. Before we build the story arc, who is starring in this story, and what chapter or family memory are we celebrating?";
    quickReplies = [
      "Our family's favorite traditions",
      "A special milestone gift",
      "A bedtime story starring our child",
    ];
  }

  return {
    messages: [
      {
        id: `msg-welcome-${Date.now()}`,
        role: "assistant",
        content: greeting,
        createdAt: nowIso,
        quickReplies,
      },
    ],
    stage: occasion ? "cast" : "occasion",
    progressPercent: occasion ? 20 : 12,
    readyToBuildArc: false,
    lastInteractionId: null,
    extractedProfile: {
      ...(occasion ? { occasion } : {}),
      ...(initialCast?.occasionLabel
        ? { occasionLabel: initialCast.occasionLabel }
        : {}),
      ...(initialCast?.recipientName
        ? { recipientName: initialCast.recipientName }
        : {}),
      ...(initialCast?.creatorName
        ? { creatorName: initialCast.creatorName }
        : {}),
      ...(initialCast?.childName ? { childName: initialCast.childName } : {}),
      ...(initialCast?.tripDestination
        ? { tripDestination: initialCast.tripDestination }
        : {}),
      keyMemories: [],
      visualDirectives: initialCast?.visualDirectives || [],
    },
    storyArc: null,
    editMessages: [],
    editInteractionId: null,
  };
}
