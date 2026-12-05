import { GoogleGenAI, Modality } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { ART_STYLES } from "@/lib/constants";
import { ArtStyle } from "@/lib/types";

export const maxDuration = 60;

const IMAGE_MODELS = [
  "gemini-nano-banana-2.1",
  "gemini-3.1-flash-lite-image",
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
];

function resolveApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return headerKey || envKey || null;
}

function isModelNotFoundError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("no longer available") ||
    msg.includes("not found")
  );
}

export async function POST(req: NextRequest) {
  const apiKey = resolveApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key configured. Add GEMINI_API_KEY in Vercel Environment Variables or enter a key in Settings.",
        code: "MISSING_API_KEY",
      },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      prompt: string;
      mode: "cover" | "page" | "portrait";
      artStyle?: ArtStyle;
      photo?: { base64: string; mimeType: string } | null;
    };

    const ai = new GoogleGenAI({ apiKey });
    const styleDirective =
      ART_STYLES.find((s) => s.id === body.artStyle)?.promptStyle ||
      ART_STYLES[0].promptStyle;

    let finalPrompt = "";
    if (body.mode === "portrait") {
      finalPrompt = `Transform this photo into a breathtaking heirloom children's studio portrait.
Theme direction: ${body.prompt}
Requirements:
- Keep the child from the uploaded photo recognizable as the joyful, peaceful central subject.
- Use warm, flattering fine-art studio lighting (soft window glow and gentle rim light).
- High detail, rich tactile textures, completely clean artwork with NO text, letters, or watermarks.`;
    } else if (body.mode === "cover") {
      finalPrompt = body.photo
        ? `Illustrate an enchanting children's picture book front cover starring a friendly illustrated storybook likeness of the child/family in the uploaded photo.
Scene: ${body.prompt}
Art style: ${styleDirective}.
Important: Full-bleed vertical storybook illustration, warm inviting lighting, keep the main character clearly recognizable in illustrated form, and do NOT include any text, letters, or words in the image.`
        : `Illustrate an enchanting children's picture book front cover.
Scene: ${body.prompt}
Art style: ${styleDirective}.
Important: Full-bleed storybook illustration, warm inviting lighting, heirloom publishing quality, and do NOT include any text, letters, or words in the image.`;
    } else {
      finalPrompt = body.photo
        ? `Illustrate a single children's picture book page starring a friendly illustrated likeness of the child/family in the uploaded photo.
Scene: ${body.prompt}
Art style: ${styleDirective}.
Important: Square storybook illustration on subtle warm cream paper texture, cohesive character likeness, expressive and gentle, with NO text, captions, or letters inside the artwork.`
        : `Illustrate a single children's picture book page.
Scene: ${body.prompt}
Art style: ${styleDirective}.
Important: Square storybook illustration on subtle warm cream paper texture, expressive and gentle, with NO text, captions, or letters inside the artwork.`;
    }

    const parts: Array<
      { inlineData: { data: string; mimeType: string } } | { text: string }
    > = [];

    if (body.photo?.base64 && body.photo?.mimeType) {
      parts.push({
        inlineData: {
          data: body.photo.base64,
          mimeType: body.photo.mimeType,
        },
      });
    }
    parts.push({ text: finalPrompt });

    let lastError: unknown = null;
    for (const model of IMAGE_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: { parts },
          config: {
            responseModalities: [Modality.IMAGE],
          },
        });

        const responseParts = response.candidates?.[0]?.content?.parts || [];
        for (const part of responseParts) {
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType || "image/png";
            return NextResponse.json({
              imageUrl: `data:${mime};base64,${part.inlineData.data}`,
              model,
            });
          }
        }
        throw new Error(`Model ${model} returned no image data.`);
      } catch (err) {
        lastError = err;
        if (isModelNotFoundError(err)) {
          console.warn(
            `[BookMagic] Image model ${model} unavailable, trying next fallback...`
          );
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error("No compatible Gemini image model available.");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate illustration.";
    console.error("[BookMagic] /api/generate-image error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
