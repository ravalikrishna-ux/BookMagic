import { CatalogBook, CatalogCategory } from "./types";

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  "Best Sellers",
  "All",
  "Bedtime & Routines",
  "Emotions & Character",
  "Facing Fears",
  "Better Together",
  "Birthdays & Holidays",
];

export const ONE_TIME_PRICE = 44.99;

export const CATALOG_BOOKS: CatalogBook[] = [
  {
    id: "look-what-love-made",
    title: "Look What Love Made",
    outcomeBadge: "Valentine's Edition • New Parents",
    description:
      "Your love story — from the day you met to the third person in your Sunday ritual. Built from six true things, with Page 11 printed verbatim in your own words.",
    coverImage: "/images/scene-family.jpg",
    ageRange: "For New Parents (1 Child)",
    category: "Birthdays & Holidays",
    isBestSeller: true,
    kind: "valentine",
    coStarLabel: "Starring Both of You + Baby",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "Now Sunday morning pancakes has a third person in it. The house is messier. The hearts are not — the hearts are exactly full.",
    sampleSpreadCue:
      "Page 11 is printed verbatim in your words, opposite your real couple photo.",
    preset: {
      theme: "Social Skills",
      goal: "Fun",
      occasion: "Holiday",
      artStyle: "Warm Watercolor",
      narrativeStyle: "lyrical",
      qualities: ["Kindness", "Gentle Heart"],
      premise:
        "A 12-spread heirloom Valentine's couples book for new parents built from six true things, closing with a verbatim love letter on Page 11.",
    },
  },
  {
    id: "even-moonbeams-sleep",
    title: "Even Moonbeams Go to Sleep",
    outcomeBadge: "Makes Bedtime Easier",
    description:
      "Your child drifts across a starlit cloud sea discovering how sleepy whales, owls, and fireflies tuck in — turning bedtime stalls into cozy yawns.",
    coverImage: "/images/scene-bedtime.jpg",
    ageRange: "Ages 1–6",
    category: "Bedtime & Routines",
    isBestSeller: true,
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "Even the ocean's biggest whale curls beneath a silver blanket of waves — and high above the willow tree, a little crescent moon waits just for you.",
    sampleSpreadCue: "Whisper Together: Let's give our biggest sleepy whale yawn!",
    preset: {
      theme: "Bedtime",
      goal: "Skill",
      occasion: "Just Because",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "rhyme",
      qualities: ["Gentle Heart", "Imagination"],
      premise:
        "A soothing bedtime voyage where the child meets gentle sleepy animals (a lullaby whale, a pillow-fluffing owl, and lantern fireflies) and discovers why every big explorer needs rest.",
    },
  },
  {
    id: "two-of-a-kind-pet",
    title: "Two of a Kind",
    outcomeBadge: "Celebrates Friendship",
    description:
      "Put your child and their real furry best friend together in a joyful keepsake about morning nose boops, backyard quests, and loyalty.",
    coverImage: "/images/catalog-pet-friends.jpg",
    ageRange: "Ages 1–8",
    category: "Better Together",
    isBestSeller: true,
    kind: "adventure",
    coStarLabel: "Starring Child + Pet",
    defaultCoStarRole: "Pet",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "Nose to nose and paw in hand, no two explorers in the land could ever match the giggle-sound when best friends tumble on the ground!",
    sampleSpreadCue: "Look & Play: Point to three fluttering butterflies on the meadow blanket!",
    preset: {
      theme: "Enchanted Forest",
      goal: "Fun",
      occasion: "Just Because",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "rhyme",
      qualities: ["Kindness", "Big Giggles"],
      premise:
        "A heartwarming celebration of the bond between the child and their beloved pet, following them from sunny morning cuddles through a backyard treasure picnic to cozy bedtime snuggles.",
    },
  },
  {
    id: "i-love-you-grandma",
    title: "I Love You, Grandma",
    outcomeBadge: "Celebrates Grandma",
    description:
      "Star your child and Grandma side by side in cookie-baking flour puffs, secret garden stories, and the warm hugs only Grandma gives.",
    coverImage: "/images/catalog-grandma-love.jpg",
    ageRange: "Ages 1–8",
    category: "Better Together",
    isBestSeller: true,
    kind: "adventure",
    coStarLabel: "Starring Child + Grandma",
    defaultCoStarRole: "Grandparent",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "POOF went the flour in a snowy white cloud! Grandma giggled softly, and the little chef cheered loud!",
    sampleSpreadCue: "Act It Out: Roll the pretend cookie dough together and sprinkle invisible star sugar!",
    preset: {
      theme: "Cooking",
      goal: "Fun",
      occasion: "Milestone",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "lyrical",
      qualities: ["Kindness", "Gentle Heart"],
      premise:
        "A tender keepsake starring the child and Grandma sharing favorite traditions — baking warm cookies, reading by the sunlit window, and celebrating how Grandma's love stays in their pocket forever.",
    },
  },
  {
    id: "no-such-thing-night-shadows",
    title: "No Such Thing as Night Shadows",
    outcomeBadge: "Conquers Fear of Dark",
    description:
      "Armed with a golden flashlight, your child investigates mysterious bedtime bumps and turns spooky shadows into friendly fireflies.",
    coverImage: "/images/catalog-night-brave.jpg",
    ageRange: "Ages 2–8",
    category: "Facing Fears",
    isBestSeller: true,
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "CLICK went the flashlight — a warm golden beam! That giant horned monster? Just a sweater and seam!",
    sampleSpreadCue: "Act It Out: Shine an imaginary flashlight around the room and spot something cozy!",
    preset: {
      theme: "Bedtime",
      goal: "Skill",
      occasion: "Just Because",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "rhyme",
      qualities: ["Bravery", "Curiosity"],
      premise:
        "A courage-building nighttime adventure where the child uses a glowing flashlight and curiosity to investigate shadowy shapes and sounds, discovering every 'monster' is just a friendly bedtime object.",
    },
  },
  {
    id: "dino-mite-birthday",
    title: "The Dino-Mite Birthday Quest",
    outcomeBadge: "Birthday Keepsake",
    description:
      "Friendly baby dinosaurs crash your child's birthday garden with pastel balloons, a glowing cake, and the loudest birthday cheer in prehistory.",
    coverImage: "/images/catalog-dino-birthday.jpg",
    ageRange: "Ages 1–8",
    category: "Birthdays & Holidays",
    isBestSeller: true,
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "STOMP-STOMP-HOORAY! A triceratops in a polka-dot hat balanced three glowing candles without dropping a single sparkle!",
    sampleSpreadCue: "Count Together: Count all the birthday candles and take a giant dino breath to blow them out!",
    preset: {
      theme: "Enchanted Forest",
      goal: "Fun",
      occasion: "Birthday",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "rhyme",
      qualities: ["Big Giggles", "Imagination"],
      premise:
        "A festive personalized birthday adventure where friendly baby dinosaurs throw a surprise garden party honoring everything that makes the birthday child extraordinary.",
    },
  },
  {
    id: "lost-letters-name-quest",
    title: "The Magical Name Quest",
    outcomeBadge: "Boosts Confidence",
    description:
      "Every letter of your child's name floats into an enchanted world! Meet quirky creatures letter-by-letter to bring their name home.",
    coverImage: "/images/cover-adventure.jpg",
    ageRange: "Ages 2–8",
    category: "Facing Fears",
    isBestSeller: true,
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "Each glowing letter hides with a wonderfully silly friend — until your child spells out the bravest, brightest name in the whole wide world.",
    sampleSpreadCue: "Look & Play: Trace the first letter of your name in the air with your finger!",
    preset: {
      theme: "Travel",
      goal: "Knowledge",
      occasion: "Birthday",
      artStyle: "Warm Watercolor",
      narrativeStyle: "name-quest",
      qualities: ["Bravery", "Curiosity"],
      premise:
        "A Wonderbly-inspired Name-Letter Quest where the glowing letters of the child's name drift away and quirky alphabetical creatures help return every single letter.",
    },
  },
  {
    id: "feeling-lantern",
    title: "The Lantern of Big Feelings",
    outcomeBadge: "Builds Emotional IQ",
    description:
      "Join a gentle woodland fox and a calm owl to name storm-cloud anger, blue-rain sadness, and sunshine pride with deep breaths.",
    coverImage: "/images/dreamer-woodland.jpg",
    ageRange: "Ages 2–7",
    category: "Emotions & Character",
    isBestSeller: true,
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "When thunder rumbled inside their chest, the little fox whispered: 'Breathe in the pine trees, blow out the gray cloud.'",
    sampleSpreadCue: "Act It Out: Take one slow belly breath in like smelling cocoa, and blow out like cooling a pie!",
    preset: {
      theme: "Social Skills",
      goal: "Skill",
      occasion: "Just Because",
      artStyle: "Whimsical Gouache",
      narrativeStyle: "lyrical",
      qualities: ["Gentle Heart", "Bravery"],
      premise:
        "An emotional-intelligence storybook where the child carries a color-changing lantern through a friendly woodland, learning to name big feelings (frustration, worry, joy, pride) and calm stormy moments.",
    },
  },
  {
    id: "pancakes-take-patience",
    title: "Pancakes Take Patience",
    outcomeBadge: "Builds Patience",
    description:
      "Wait for the golden bubbles, stir with care, and discover why the sweetest mornings happen when we slow down and share.",
    coverImage: "/images/scene-kitchen.jpg",
    ageRange: "Ages 2–7",
    category: "Emotions & Character",
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "SIZZLE-POP! Not too fast, wait for three tiny bubbles on top — that's the secret chef signal for a golden flip!",
    sampleSpreadCue: "Count Together: Count to three slowly before doing a giant pretend pancake flip!",
    preset: {
      theme: "Cooking",
      goal: "Skill",
      occasion: "Just Because",
      artStyle: "Warm Watercolor",
      narrativeStyle: "rhyme",
      qualities: ["Curiosity", "Kindness"],
      premise:
        "A joyful kitchen adventure teaching patience, waiting your turn, and teamwork as the child helps whip up the fluffiest Sunday pancakes for everyone they love.",
    },
  },
  {
    id: "pajama-rocket-blastoff",
    title: "The Pajama Starlight Rocket",
    outcomeBadge: "Sparks Curiosity",
    description:
      "Blast past smiling planets and moon craters in a cardboard starship, learning real space wonders before landing softly in bed.",
    coverImage: "/images/scene-space.jpg",
    ageRange: "Ages 3–8",
    category: "Bedtime & Routines",
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "3… 2… 1… WHOOOSH! Past Saturn's glittery hula-hoop rings soared Captain Pajamas on a mission to catch a wish!",
    sampleSpreadCue: "Count Together: Count backward from 5 to 1 for a cozy rocket countdown!",
    preset: {
      theme: "Space Explorer",
      goal: "Knowledge",
      occasion: "Just Because",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "rhyme",
      qualities: ["Curiosity", "Imagination"],
      premise:
        "A starry space voyage in a homemade rocket ship introducing playful facts about the moon, stars, and ringed planets before parachuting gently back to bedtime.",
    },
  },
  {
    id: "tiny-cape-kindness",
    title: "The Kindness Cape",
    outcomeBadge: "Teaches Kindness",
    description:
      "Your little superhero learns that the mightiest superpower isn't flying fast — it's helping a friend stand back up and sharing.",
    coverImage: "/images/dreamer-hero.jpg",
    ageRange: "Ages 2–7",
    category: "Emotions & Character",
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "SWOOSH! A red cape fluttered, not to race ahead — but to pause, lend a hand, and share extra warm bread!",
    sampleSpreadCue: "Act It Out: Put your hands on your hips in your bravest superhero pose!",
    preset: {
      theme: "Social Skills",
      goal: "Skill",
      occasion: "Milestone",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "rhyme",
      qualities: ["Kindness", "Bravery"],
      premise:
        "A playful superhero story where the child discovers that everyday kindness, sharing, and helping friends are the strongest superpowers in the whole neighborhood.",
    },
  },
  {
    id: "crown-within",
    title: "The Crown Within",
    outcomeBadge: "Celebrates Self-Worth",
    description:
      "Show your child that courage, curiosity, and a generous heart already shine brighter than any storybook crown.",
    coverImage: "/images/dreamer-royal.jpg",
    ageRange: "Ages 2–8",
    category: "Facing Fears",
    kind: "adventure",
    coStarLabel: "Starring Your Child",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "You don't need a castle of marble and gold when your heart is this curious, gentle, and bold.",
    sampleSpreadCue: "Whisper Together: Tell each other one brave thing you did this week!",
    preset: {
      theme: "Enchanted Forest",
      goal: "Skill",
      occasion: "Birthday",
      artStyle: "3D Animated Storybook",
      narrativeStyle: "lyrical",
      qualities: ["Bravery", "Gentle Heart"],
      premise:
        "An empowering royal fairytale showing the child that true royalty comes from speaking up, helping others, and believing in their own voice.",
    },
  },
  {
    id: "side-by-side-parents",
    title: "Side by Side with Mom & Dad",
    outcomeBadge: "Celebrates Parents",
    description:
      "A tear-jerking gift starring your child alongside Mom or Dad through rainy-day puddles, piggyback rides, and bedtime whispers.",
    coverImage: "/images/scene-family.jpg",
    ageRange: "Ages 1–8",
    category: "Better Together",
    kind: "adventure",
    coStarLabel: "Starring Child + Parent",
    defaultCoStarRole: "Mom",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "Through splashy blue puddles and picnics of gold, my favorite adventure is the hand that I hold.",
    sampleSpreadCue: "Look & Play: Give your favorite grown-up a giant bear squeeze right now!",
    preset: {
      theme: "Travel",
      goal: "Fun",
      occasion: "Holiday",
      artStyle: "Warm Watercolor",
      narrativeStyle: "rhyme",
      qualities: ["Gentle Heart", "Big Giggles"],
      premise:
        "A tender parent-and-child keepsake celebrating everyday adventures together — from pancake mornings and park giggles to starry bedtime tuck-ins.",
    },
  },
  {
    id: "the-story-of-us",
    title: "The Story of Us",
    outcomeBadge: "Family Origin Keepsake",
    description:
      "Tell your children how your family came to be — from the day parents met to shared hobbies, milestones, pets, and welcoming baby.",
    coverImage: "/images/hero-storybook.jpg",
    ageRange: "All Ages",
    category: "Better Together",
    isBestSeller: true,
    kind: "family",
    coStarLabel: "Whole Family Keepsake",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "Long before bedtime stories and giggles down the hall, two hearts bumped into one lucky spark that began it all.",
    sampleSpreadCue: "Share Together: Tell your child one funny memory from the day you first met!",
    preset: {
      theme: "Social Skills",
      goal: "Fun",
      occasion: "Milestone",
      artStyle: "Warm Watercolor",
      narrativeStyle: "lyrical",
      qualities: ["Gentle Heart", "Kindness"],
      premise: "A personalized family origin book celebrating how your family began.",
    },
  },
  {
    id: "welcome-little-dreamer",
    title: "Welcome, Little Dreamer",
    outcomeBadge: "New Baby Gift",
    description:
      "A moonlit lullaby welcoming a brand-new baby to the world with stardust wishes, firefly blessings, and a handwritten family dedication.",
    coverImage: "/images/scene-dreamer.jpg",
    ageRange: "Ages 0–3",
    category: "Birthdays & Holidays",
    kind: "adventure",
    coStarLabel: "Starring Baby",
    oneTimePrice: ONE_TIME_PRICE,
    sampleSpreadText:
      "The stars leaned down from their velvet sky the night you arrived, whispering: 'Welcome home, tiny miracle.'",
    sampleSpreadCue: "Whisper Together: Gently kiss the top of your little dreamer's head.",
    preset: {
      theme: "Bedtime",
      goal: "Fun",
      occasion: "New Baby",
      artStyle: "Warm Watercolor",
      narrativeStyle: "lyrical",
      qualities: ["Gentle Heart", "Imagination"],
      premise:
        "A serene, heirloom new-baby welcome book full of moonlit wishes, gentle lullaby imagery, and promises of unconditional love.",
    },
  },
];

export const PARENT_REVIEWS = [
  {
    id: "rev-1",
    author: "Hannah R.",
    location: "Seattle, WA",
    bookTitle: "Even Moonbeams Go to Sleep",
    quote:
      "My 3-year-old gasped the second she saw her own curly hair and grin on the cover. She carries it to bed every single night now.",
  },
  {
    id: "rev-2",
    author: "Marcus T.",
    location: "Austin, TX",
    bookTitle: "I Love You, Grandma",
    quote:
      "We uploaded one photo of our son and one of my mom. Grandma literally teared up on page two. The thick hardcover feels like a real bookstore heirloom.",
  },
  {
    id: "rev-3",
    author: "Priya K.",
    location: "Chicago, IL",
    bookTitle: "No Such Thing as Night Shadows",
    quote:
      "Seeing himself be the brave flashlight hero actually worked — bedtime monster checks turned into giggles the very first week.",
  },
  {
    id: "rev-4",
    author: "Elena M.",
    location: "Denver, CO",
    bookTitle: "Two of a Kind",
    quote:
      "Putting both our daughter and our golden retriever in the same story was pure magic. Best birthday gift we have ever ordered.",
  },
];

export const PARENT_FAQS = [
  {
    q: "How does a personalized BookMagic book work?",
    a: "Pick any story from our shelf, upload one clear front-facing photo of your child, and enter their name. Gemini 4 Hydrogen writes your personalized edition and illustrates your child's recognizable likeness across every spread.",
  },
  {
    q: "Can I see a free personalized preview before buying a hardcover?",
    a: "Yes! Preview your personalized book right in your browser for free — no account or credit card required. You can edit any line of text, redraw a page illustration, and flip through every spread together before ordering a hardcover.",
  },
  {
    q: "Is my child's photo safe and private?",
    a: "Absolutely. Your child's photo is used solely to create your book's illustrations. Photos stay private in your browser library and are never sold, shared publicly, or used to train AI models.",
  },
  {
    q: "How does ordering a printed hardcover work?",
    a: "Every BookMagic book is a simple one-time purchase ($44.99 for a thick 24+ page hardcover). You always preview your personalized book for free in your browser before deciding to order.",
  },
  {
    q: "What is the hardcover print quality and delivery time?",
    a: "Every hardcover is printed to order via Lulu Direct on thick 80# coated full-color pages with sturdy casewrap binding (24+ pages). Printing takes 3–5 business days, with standard US delivery in 5–10 business days.",
  },
  {
    q: "Can I include a parent, grandparent, sibling, or family pet?",
    a: "Yes! Choose any 'Better Together' title (like I Love You, Grandma or Two of a Kind) or tap '+ Add a Co-Star' on any book to include up to 3 extra loved ones right alongside your child.",
  },
];
