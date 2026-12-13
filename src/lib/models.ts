/**
 * Single source of truth for Gemini model IDs used across API routes and UI.
 */
export const CHAT_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
] as const;

export const STORY_MODELS = [
  "gemini-4-neon",
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
] as const;

export const IMAGE_MODELS = [
  "gemini-nano-banana-3",
  "gemini-nano-banana-2.1",
  "gemini-3.1-flash-lite-image",
] as const;

export const PRIMARY_CHAT_MODEL = CHAT_MODELS[0];
export const PRIMARY_CHAT_MODEL_LABEL = "Gemini 4 Hydrogen";
export const FALLBACK_CHAT_MODELS_LABEL = CHAT_MODELS.slice(1).join(", ");

export const PRIMARY_STORY_MODEL = STORY_MODELS[0];
export const PRIMARY_STORY_MODEL_LABEL = "Gemini 4 Neon";
export const PRIMARY_IMAGE_MODEL = IMAGE_MODELS[0];
export const PRIMARY_IMAGE_MODEL_LABEL = "Nano Banana 3";
export const FALLBACK_STORY_MODELS_LABEL = STORY_MODELS.slice(1).join(", ");
export const FALLBACK_IMAGE_MODELS_LABEL = IMAGE_MODELS.slice(1).join(", ");
