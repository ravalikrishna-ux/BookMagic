import { CastMetadata, OccasionId } from "@/lib/keepsakeTypes";

export const ARTIST_NAME = "Maren";
export const ARTIST_ROLE = "Your Book Artist";
export const ARTIST_AVATAR_SRC = "/images/maren-artist.jpg";

export const ARTIST_PREVIEW_QUICK_CHIPS = [
  "Remove glasses",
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
      ? `Looking at ${options.spreadLabel} — want to adjust the light, look, or wording?`
      : "Want to refine a detail, lighting, or page text together?";
  }
  if (step === 4) {
    return options.isAsyncRunning
      ? "I'm painting your spreads now — feel free to open Preview while I finish."
      : "Everything is shaping up nicely — want to tweak anything?";
  }
  if (step === 3) {
    return "Drop your favorite photos right here — I'll help pace your chapters.";
  }
  if (step === 2) {
    if (options.creationMode === "form") {
      return "Want title ideas or help choosing an illustration style?";
    }
    if (options.hasOutline) {
      return "Your 5-chapter outline is ready — let me know if you'd like to adjust tone or details.";
    }
    return "Tell me who's in your book first — I'll help bring the story together.";
  }
  return "Hi! Enter your email and tell me who you're making a book for to get started.";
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
        ? `Hey! I'm ${ARTIST_NAME}, your book artist. I'm excited to help illustrate this trip for ${child}! Before we plan pages, tell me ${child}'s age, anyone else joining the story, and where you went.`
        : `Hey! I'm ${ARTIST_NAME}, your book artist. Trip books are so much fun to illustrate! Before we plan any pages, tell me who's in this book — your child's name and age (if kids are part of it), anyone else joining the story, and where you went.`,
      quickReplies: [
        "Just me and my child",
        "Whole family trip",
        "Help me pick an art style",
      ],
    };
  }

  if (occasion === "mothers_day") {
    return {
      content: recipient
        ? `Hey! I'm ${ARTIST_NAME}, your book artist. I'd love to make ${recipient}'s book feel deeply personal. First, who else is appearing in the book (you, children, or family)?`
        : `Hey! I'm ${ARTIST_NAME}, your book artist. I'd love to make this feel genuinely personal. First, who's in the book — what do you call Mom (or her name), who is it from, and are any kids part of the story?`,
      quickReplies: [
        "From me to Mom",
        "From me & the kids",
        "Her first Mother's Day",
      ],
    };
  }

  if (occasion === "valentines") {
    return {
      content: `Hey! I'm ${ARTIST_NAME}, your book artist. Let's start with the people at the heart of the story — what are your names, and is anyone else (like children or a pet) part of the book?`,
      quickReplies: [
        "Just the two of us",
        "Us plus our child(ren)",
        "Help me pick an art style",
      ],
    };
  }

  if (occasion === "first_birthday") {
    return {
      content: child
        ? `Hey! I'm ${ARTIST_NAME}, your book artist. Celebrating ${child}'s first year is going to be special! Before we plan scenes, tell me a bit about ${child}'s personality and who else should appear in the book.`
        : `Hey! I'm ${ARTIST_NAME}, your book artist. First-year books are the sweetest to illustrate! Tell me about the birthday star — their name, personality, and who else should appear in the book.`,
      quickReplies: [
        "Just the birthday star",
        "With parents & family",
        "Help me pick an art style",
      ],
    };
  }

  if (occasion === "custom") {
    return {
      content: `Hey! I'm ${ARTIST_NAME}, your book artist. Before we sketch anything out, tell me who this book is for and who should appear in it (names, ages if children are involved, or pets!).`,
      quickReplies: [
        "A milestone gift",
        "Family traditions",
        "Help me pick an art style",
      ],
    };
  }

  return {
    content: `Hey! I'm ${ARTIST_NAME}, your book artist. I'd love to help bring your book to life — who are we making this for?`,
    quickReplies: [
      "A book for my child",
      "A gift for Mom",
      "A family trip memory book",
      "A partner / anniversary gift",
      "Help me pick an edition",
    ],
  };
}
