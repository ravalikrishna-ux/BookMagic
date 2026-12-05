import { GoogleGenAI, Modality } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { ART_STYLES } from "@/lib/constants";
import { IMAGE_MODELS } from "@/lib/models";
import { ArtStyle } from "@/lib/types";

export const maxDuration = 60;

interface FaceReference {
  name: string;
  role: string;
  base64: string;
  mimeType: string;
}

function resolveApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  const envKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  return headerKey || envKey || null;
}

function shouldTryNextModel(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("no longer available") ||
    msg.includes("not found") ||
    msg.includes("returned no image") ||
    msg.includes("IMAGE_OTHER") ||
    msg.includes("400") ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("Quota exceeded")
  );
}

function formatImageError(errors: string[]): string {
  const joined = errors.join(" ");
  if (
    joined.includes("FreeTier") ||
    joined.includes("Free Tier") ||
    joined.includes("limit: 0")
  ) {
    return "Your Gemini API key is on Google's Free Tier, which allows 0 image generations. Enable Paid Tier 1 billing at aistudio.google.com/projects (a full illustrated book costs ~$0.25), then tap Retry!";
  }
  if (joined.includes("RESOURCE_EXHAUSTED") || joined.includes("429")) {
    return "Gemini image rate limit reached. Wait a moment and tap Retry Illustration.";
  }
  const first = errors[0] || "Image generation failed.";
  return first.length > 220 ? `${first.slice(0, 220)}...` : first;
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
      heroName?: string;
      photo?: { base64: string; mimeType: string } | null;
      faces?: FaceReference[];
      styleAnchor?: { base64: string; mimeType: string } | null;
    };

    const ai = new GoogleGenAI({ apiKey });
    const styleDirective =
      ART_STYLES.find((s) => s.id === body.artStyle)?.promptStyle ||
      ART_STYLES[0].promptStyle;

    // Normalize faces array (supports both multi-face `faces` and legacy single `photo`)
    const faces: FaceReference[] = [];
    if (body.faces && body.faces.length > 0) {
      for (const f of body.faces) {
        if (f.base64 && f.mimeType) {
          faces.push(f);
        }
      }
    } else if (body.photo?.base64 && body.photo?.mimeType) {
      faces.push({
        name: body.heroName || "the child",
        role: "Main Character",
        base64: body.photo.base64,
        mimeType: body.photo.mimeType,
      });
    }

    const parts: Array<
      { inlineData: { data: string; mimeType: string } } | { text: string }
    > = [];

    // Attach labeled reference face photos so Nano Banana 2.1 preserves exact facial identity
    faces.forEach((face, idx) => {
      parts.push({
        text: `REFERENCE FACE PHOTO #${idx + 1} — Character: "${face.name}" (${face.role}). Use this EXACT person's real face, eyes, eyebrows, nose, cheeks, smile, skin tone, age, and hairstyle in the generated illustration:`,
      });
      parts.push({
        inlineData: {
          data: face.base64,
          mimeType: face.mimeType,
        },
      });
    });

    // Attach the book cover as a visual consistency anchor for interior pages
    if (body.mode === "page" && body.styleAnchor?.base64 && body.styleAnchor?.mimeType) {
      parts.push({
        text:
          faces.length > 0
            ? "COVER STYLE & OUTFIT ANCHOR — Match this exact illustration style, brushwork, color palette, and the main character's outfit from the book cover, while keeping the face(s) 100% faithful to the Reference Face Photo(s) above:"
            : "COVER CHARACTER & STYLE ANCHOR — Match this exact illustration style, brushwork, color palette, and keep the illustrated characters' faces, hair, skin tones, and cozy outfits consistent with the book cover:",
      });
      parts.push({
        inlineData: {
          data: body.styleAnchor.base64,
          mimeType: body.styleAnchor.mimeType,
        },
      });
    }

    let finalPrompt = "";
    const hasFaces = faces.length > 0;
    const faceNames = faces.map((f) => f.name).join(" and ");

    if (body.mode === "portrait") {
      finalPrompt = `Transform the child in REFERENCE FACE PHOTO #1 into a breathtaking heirloom studio portrait.
Theme direction: ${body.prompt}
STRICT IDENTITY REQUIREMENTS:
- Preserve the EXACT facial likeness of the child in Reference Face Photo #1 (identical eyes, nose, cheeks, smile, skin tone, hair color, and hair texture). The parent must instantly recognize their own child.
- Keep the child's face well-lit, crisp, and clearly visible as the central focus.
- Render with warm fine-art studio lighting, rich tactile textures, and NO text, letters, or watermarks.`;
    } else if (body.mode === "cover") {
      finalPrompt = hasFaces
        ? `Create a full-bleed vertical children's picture book front cover illustration starring ${faceNames}.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
CRITICAL FACE-PRESERVATION RULES:
- The face(s) of ${faceNames} MUST faithfully match the Reference Face Photo(s) provided above — preserve their exact eyes, nose, cheeks, mouth, skin tone, age, and hairstyle, gently translated into the chosen "${body.artStyle || "Warm Watercolor"}" art style so a parent instantly recognizes their own child!
- Frame the composition as a warm medium shot with ${faceNames}'s face large, well-lit, front-facing, and joyful.
- Do NOT render any text, titles, letters, or watermarks anywhere in the image.`
        : `Create a full-bleed vertical children's picture book front cover illustration.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
Important: Warm inviting lighting, heirloom publishing quality, and do NOT include any text, letters, or words in the image.`;
    } else {
      finalPrompt = hasFaces
        ? `Create a square children's picture book page illustration starring ${faceNames}.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
CRITICAL FACE-PRESERVATION RULES:
- The face(s) of ${faceNames} MUST faithfully match the Reference Face Photo(s) above — preserve their exact eyes, eyebrows, nose, cheeks, smile, skin tone, age, and hairstyle in "${body.artStyle || "Warm Watercolor"}" style so it is unmistakably the same child on every page!
- Keep ${faceNames}'s face clearly visible (front or three-quarter view, never hidden or turned away), well-lit, and expressive.
- Match the art medium and character outfit established in the Cover Anchor.
- Do NOT include any text, captions, speech bubbles, or letters inside the artwork.`
        : `Create a square children's picture book page illustration.
Scene: ${body.prompt}
Art Style: ${styleDirective}.
Important: Warm heirloom storybook art on subtle cream paper texture, expressive and gentle, with NO text, captions, or letters inside the artwork.`;
    }

    parts.push({ text: finalPrompt });

    const aspectRatio = body.mode === "cover" ? "3:4" : "1:1";
    const errors: string[] = [];

    for (const model of IMAGE_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: { parts },
          config: {
            responseModalities: [Modality.TEXT, Modality.IMAGE],
            imageConfig: {
              aspectRatio,
            },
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
        const finishReason = response.candidates?.[0]?.finishReason;
        throw new Error(
          `Model ${model} returned no image (finishReason: ${finishReason || "unknown"}).`
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        errors.push(`${model}: ${errMsg}`);
        if (shouldTryNextModel(err)) {
          console.warn(
            `[BookMagic] Image model ${model} failed (${errMsg}), trying next fallback...`
          );
          continue;
        }
        throw err;
      }
    }

    const friendlyMessage = formatImageError(errors);
    const statusCode = errors.some(
      (e) => e.includes("429") || e.includes("RESOURCE_EXHAUSTED")
    )
      ? 429
      : 500;
    return NextResponse.json({ error: friendlyMessage }, { status: statusCode });
  } catch (error) {
    const raw =
      error instanceof Error ? error.message : "Failed to generate illustration.";
    console.error("[BookMagic] /api/generate-image error:", error);
    return NextResponse.json({ error: formatImageError([raw]) }, { status: 500 });
  }
}
