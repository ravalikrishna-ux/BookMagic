import { CastMetadata, OccasionId } from "@/lib/keepsakeTypes";

export const ARTIST_NAME = "Maren";
export const ARTIST_ROLE = "Book Artist & Art Director";
export const ARTIST_AVATAR_SRC = "/images/maren-artist.jpg";

export const ARTIST_PREVIEW_QUICK_CHIPS = [
  "Remove my glasses",
  "Warmer golden light",
  "Make this page rhyme",
];

export interface StepWhisperOptions {
  creationMode?: "chat" | "form";
  spreadLabel?: string;
  isAsyncRunning?: boolean;
  hasOutline?: boolean;
}

export function getStepWhisper(
  step: number,
  options: StepWhisperOptions = {}
): string | null {
  if (step === 6) {
    // Keep print & checkout uncluttered and serene
    return null;
  }
  if (step === 5) {
    return options.spreadLabel
      ? `Looking at ${options.spreadLabel} — want to adjust the light, likeness, or words?`
      : "Want to refine a face detail, lighting, or page text together?";
  }
  if (step === 4) {
    return options.isAsyncRunning
      ? "I'm painting your spreads — feel free to open Preview while I finish."
      : "Every illustration is shaping up — want to tweak anything?";
  }
  if (step === 3) {
    return "Drop favorite photos right here — I can help pace your chapters and captions.";
  }
  if (step === 2) {
    if (options.creationMode === "form") {
      return "Want title ideas or advice on which art style flatters your photos?";
    }
    if (options.hasOutline) {
      return "Your 5-chapter outline is ready — tell me if you want to shift the tone or pacing.";
    }
    return "Share a real memory or drop photos — I'll shape your book live.";
  }
  return "Not sure which book fits the moment? Tell me who it's for.";
}

export function getInitialArtistGreeting(
  occasion?: OccasionId | null,
  initialCast?: Partial<CastMetadata>
): { content: string; quickReplies: string[] } {
  const recipient = initialCast?.recipientName?.trim();
  const child = initialCast?.childName?.trim();

  if (occasion === "family_vacation") {
    return {
      content: child
        ? `Hi, I'm ${ARTIST_NAME}. I love illustrating trips with ${child} — the best books hold onto the quirky little moments before they fade. Where did you go, and what's one detail that shouldn't get forgotten?`
        : `Hi, I'm ${ARTIST_NAME}. A trip book is one of the most rewarding keepsakes to illustrate — it keeps the small in-between details alive. Who was on the trip, how old are your kids, and where did you go?`,
      quickReplies: [
        "We took Leo (age 3) to Disney!",
        "Our family trip to Japan",
        "A coastal beach week together",
      ],
    };
  }

  if (occasion === "mothers_day") {
    return {
      content: recipient
        ? `Hi, I'm ${ARTIST_NAME}. Let's make something for ${recipient} that feels deeply personal — never like a generic template card. Who else is in her story, and what's a small everyday moment that sums her up?`
        : `Hi, I'm ${ARTIST_NAME}. When I art-direct a book for Mom, it shines when we capture real rituals instead of clichés. Who is starring in this gift (Mom's name, your name, and your kids)?`,
      quickReplies: [
        "Mom is Maya, I'm Sam, baby Leo",
        "Her very first Mother's Day",
        "Help me pick an art style",
      ],
    };
  }

  if (occasion === "valentines") {
    return {
      content: `Hi, I'm ${ARTIST_NAME}. When I illustrate a love story, it's the quiet, true details that give the pages soul. What are your names, and what's one small habit or memory that always makes you both smile?`,
      quickReplies: [
        "Maya & Jordan, Sunday coffee runs",
        "Our story plus our baby",
        "Warm literary tone, not cheesy",
      ],
    };
  }

  if (occasion === "first_birthday") {
    return {
      content: child
        ? `Hi, I'm ${ARTIST_NAME}. Illustrating ${child}'s first year is such a treat — let's gather the little milestones and quirks while they're still fresh. What were ${child}'s biggest obsessions or funniest faces this year?`
        : `Hi, I'm ${ARTIST_NAME}. First-year books feel timeless when we focus on personality over generic milestones. What's the birthday star's name, and what's something they're totally obsessed with right now?`,
      quickReplies: [
        "Our son Leo turns 1 this month",
        "Obsessed with puppies and wooden spoons",
        "Help me choose an art style",
      ],
    };
  }

  return {
    content: `Hi, I'm ${ARTIST_NAME} — your book artist here at BookMagic. Tell me who you're celebrating or what moment you want to preserve, and I'll help you choose the right edition, art style, and visual details.`,
    quickReplies: [
      "A Mother's Day gift for Mom",
      "A family trip memory book",
      "Help me pick the right edition",
      "Our love story / Anniversary",
    ],
  };
}
