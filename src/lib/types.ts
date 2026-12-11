export type StudioView =
  | "keepsake"
  | "landing"
  | "adventure"
  | "family"
  | "valentine"
  | "dreamers"
  | "reader"
  | "bookshelf";

export type BookKind = "adventure" | "family" | "valentine";

export type AdventureTheme =
  | "Travel"
  | "Cooking"
  | "Social Skills"
  | "Bedtime"
  | "Enchanted Forest"
  | "Space Explorer";

export type LearningGoal = "Skill" | "Knowledge" | "Fun";

export type Occasion =
  | "Birthday"
  | "New Baby"
  | "Holiday"
  | "Milestone"
  | "Just Because";

export type ArtStyle =
  | "Warm Watercolor"
  | "Whimsical Gouache"
  | "3D Animated Storybook"
  | "Classic Storybook"
  | "Playful Paper Cutout"
  | "Storybook Anime";

export type StoryTone = "Sentimental" | "Funny" | "Adventurous" | "Poetic";

export type NarrativeStyle = "rhyme" | "name-quest" | "lyrical";

export type ChildQuality =
  | "Bravery"
  | "Curiosity"
  | "Kindness"
  | "Imagination"
  | "Big Giggles"
  | "Gentle Heart";

export interface PhotoPayload {
  base64: string;
  mimeType: string;
  dataUrl: string;
}

export interface CharacterFace {
  id: string;
  name: string;
  role: string;
  photo: PhotoPayload | null;
}

export interface AdventureFormData {
  childName: string;
  childAge: number;
  theme: AdventureTheme;
  goal: LearningGoal;
  occasion: Occasion;
  artStyle: ArtStyle;
  narrativeStyle: NarrativeStyle;
  qualities: ChildQuality[];
  hometown: string;
  pageCount: 4 | 6 | 8;
  dedication: string;
  favoriteDetail: string;
  photo: PhotoPayload | null;
  extraCharacters: CharacterFace[];
  includePhotoSpots: boolean;
  catalogBookId?: string;
  catalogTitle?: string;
  catalogPremise?: string;
  outcomeBadge?: string;
}

export interface SavedHeroProfile {
  id: string;
  name: string;
  age: number;
  photo: PhotoPayload | null;
  updatedAt: string;
}

export type CatalogCategory =
  | "All"
  | "Best Sellers"
  | "Bedtime & Routines"
  | "Emotions & Character"
  | "Facing Fears"
  | "Better Together"
  | "Birthdays & Holidays";

export interface CatalogBook {
  id: string;
  title: string;
  outcomeBadge: string;
  description: string;
  coverImage: string;
  ageRange: string;
  category: Exclude<CatalogCategory, "All" | "Best Sellers">;
  isBestSeller?: boolean;
  kind: BookKind;
  coStarLabel: string;
  defaultCoStarRole?: string;
  oneTimePrice: number;
  sampleSpreadText: string;
  sampleSpreadCue: string;
  preset: {
    theme: AdventureTheme;
    goal: LearningGoal;
    occasion: Occasion;
    artStyle: ArtStyle;
    narrativeStyle: NarrativeStyle;
    qualities: ChildQuality[];
    premise: string;
  };
}

export interface FamilyMember {
  id: string;
  name: string;
  role: "Parent" | "Child" | "Pet";
}

export interface FamilyFormData {
  parents: FamilyMember[];
  children: FamilyMember[];
  pets: string;
  meetingLocation: string;
  meetingDate: string;
  firstImpression: string;
  sharedHobbies: string[];
  bigMilestones: string[];
  familyValues: string;
  tone: StoryTone;
  artStyle: ArtStyle;
  dedication: string;
  photo: PhotoPayload | null;
}

export type ValentineMeetingChip =
  | "coffee shop"
  | "work"
  | "dating app"
  | "through friends"
  | "college"
  | "other";

export type ValentineHardChapterChip =
  | "long distance"
  | "a move"
  | "a tough year"
  | "waiting for our baby"
  | "we almost didn't make it"
  | "other";

export type ValentinePrivateLanguageKind = "nickname" | "phrase";

export type ValentineArrivalStyle = "universal" | "pregnancy" | "adoption";

export type ValentineCharacterMode = "photos" | "illustrated";

export interface ValentineGenericAppearance {
  giverLook: string;
  partnerLook: string;
  childLook: string;
  extraNote: string;
}

export interface ValentineFormData {
  giverName: string;
  partnerName: string;
  childName: string;
  bookTitlePresetId?: string;
  customTitle?: string;
  customSubtitle?: string;
  closingLine?: string;
  occasionSignOff?: string;
  imprintPublisher?: string;
  meetingChip: ValentineMeetingChip;
  meetingPlace: string;
  detailOnlyYouKnow: string;
  privateLanguageKind: ValentinePrivateLanguageKind;
  privateLanguage: string;
  hardChapterChip: ValentineHardChapterChip;
  hardChapterNote: string;
  ordinaryMagic: string;
  childTraitGiver: string;
  childTraitPartner: string;
  arrivalStyle: ValentineArrivalStyle;
  knewItWasYouWhen: string;
  artStyle: ArtStyle;
  characterMode: ValentineCharacterMode;
  genericAppearance: ValentineGenericAppearance;
  couplePhoto: PhotoPayload | null;
  couplePhotoCue: string;
  childPhoto: PhotoPayload | null;
}

export interface DreamerTheme {
  id: string;
  name: string;
  tagline: string;
  description: string;
  prompt: string;
  accent: string;
  previewImage: string;
}

export interface WonderWord {
  word: string;
  meaning: string;
}

export interface PublishSettings {
  coverKicker?: string;
  spineTitle?: string;
  backCoverBlurb?: string;
  imprintPublisher?: string;
  imprintCityYear?: string;
  closingHeading?: string;
  closingSubline?: string;
  accentColorHex?: string;
}

export interface BookPage {
  pageNumber: number;
  chapterBadge?: string;
  soundEffect?: string;
  text: string;
  interactiveCue?: string;
  imagePrompt: string;
  imageUrl: string;
  imageError?: string;
  isGeneratingImage?: boolean;
  layout?: "standard" | "gift-letter";
  framedPhotoUrl?: string;
  framedPhotoCaption?: string;
  isVerbatim?: boolean;
}

export interface Storybook {
  id: string;
  kind: BookKind;
  title: string;
  subtitle: string;
  dedication: string;
  refrain?: string;
  wonderWord?: WonderWord;
  publishSettings?: PublishSettings;
  coverImageUrl: string;
  coverImageError?: string;
  isRegeneratingCover?: boolean;
  coverPrompt: string;
  artStyle: ArtStyle;
  createdAt: string;
  mode: "gemini" | "preview";
  imageModel?: string;
  meta: {
    heroName: string;
    themeLabel: string;
    occasionOrTone: string;
  };
  valentineMeta?: {
    giverName: string;
    partnerName: string;
    childName: string;
    motif: string;
    verbatimGiftNote: string;
    couplePhotoDataUrl?: string;
  };
  referencePhoto?: PhotoPayload | null;
  referenceFaces?: CharacterFace[];
  pages: BookPage[];
}

export interface SavedPortrait {
  id: string;
  themeId: string;
  themeName: string;
  originalDataUrl: string;
  generatedDataUrl: string;
  createdAt: string;
  mode: "gemini" | "preview";
}
