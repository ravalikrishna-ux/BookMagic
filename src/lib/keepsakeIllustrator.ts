import {
  getAssetBase64ForAi,
  ingestGeneratedIllustration,
} from "./keepsakeStorage";
import {
  CastMetadata,
  IllustrationThemeId,
  KeepsakeThemeId,
  LocalMediaAsset,
} from "./keepsakeTypes";

export interface GenerateKeepsakeSlotParams {
  scenePrompt: string;
  illustrationThemeId: IllustrationThemeId;
  paletteThemeId?: KeepsakeThemeId;
  mode: "cover" | "page";
  actNumber: 0 | 1 | 2 | 3 | 4 | 5;
  label: string;
  chapterTitle?: string;
  locationContext?: string;
  timeOfDay?: string;
  cast: Pick<
    CastMetadata,
    "recipientName" | "recipientRole" | "creatorName" | "childName"
  >;
  sourceAssetIds: string[];
  styleAnchorAssetId?: string | null;
  customApiKey?: string;
  base64Cache?: Map<string, { base64: string; mimeType: string } | null>;
}

export interface GenerateKeepsakeSlotResult {
  asset: LocalMediaAsset;
  previewUrl: string;
  model?: string;
}

async function loadCachedBase64(
  assetId: string,
  cache?: Map<string, { base64: string; mimeType: string } | null>
): Promise<{ base64: string; mimeType: string } | null> {
  if (cache?.has(assetId)) {
    return cache.get(assetId) || null;
  }
  const result = await getAssetBase64ForAi(assetId, 720);
  cache?.set(assetId, result);
  return result;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

/**
 * Generates a single themed illustration via /api/generate-keepsake-image
 * using the user's uploaded photos + detected location & lighting as inspiration,
 * then persists the new artwork in IndexedDB so preview & Lulu PDF export use it directly.
 */
export async function generateKeepsakeIllustration(
  params: GenerateKeepsakeSlotParams
): Promise<GenerateKeepsakeSlotResult> {
  const uniqueSources = Array.from(
    new Set((params.sourceAssetIds || []).filter(Boolean))
  ).slice(0, 3);

  const inspirationPhotos = (
    await Promise.all(
      uniqueSources.map((id) => loadCachedBase64(id, params.base64Cache))
    )
  ).filter((p): p is { base64: string; mimeType: string } => Boolean(p));

  const styleAnchor =
    params.mode === "page" && params.styleAnchorAssetId
      ? await loadCachedBase64(params.styleAnchorAssetId, params.base64Cache)
      : null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (params.customApiKey?.trim()) {
    headers["x-gemini-api-key"] = params.customApiKey.trim();
  }

  const payload = JSON.stringify({
    scenePrompt: params.scenePrompt,
    illustrationThemeId: params.illustrationThemeId,
    paletteThemeId: params.paletteThemeId,
    mode: params.mode,
    chapterTitle: params.chapterTitle,
    locationContext: params.locationContext,
    timeOfDay: params.timeOfDay,
    cast: params.cast,
    inspirationPhotos,
    styleAnchor,
    apiKey: params.customApiKey?.trim() || undefined,
  });

  let data: { imageUrl?: string; model?: string; error?: string } = {};
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("/api/generate-keepsake-image", {
        method: "POST",
        headers,
        body: payload,
      });
      data = await res.json().catch(() => ({}));
      if (res.ok && data?.imageUrl) {
        lastError = null;
        break;
      }
      lastError = new Error(
        data?.error || `Illustration failed (HTTP ${res.status}).`
      );
      if (attempt === 0 && isRetryableStatus(res.status)) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      break;
    } catch (err) {
      lastError =
        err instanceof Error ? err : new Error("Network error generating illustration.");
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
    }
  }

  if (lastError || !data?.imageUrl) {
    throw lastError || new Error("Illustration generation failed.");
  }

  const { asset, previewUrl } = await ingestGeneratedIllustration(
    data.imageUrl,
    params.actNumber,
    {
      label: params.label,
      illustrationThemeId: params.illustrationThemeId,
      sourceAssetIds: uniqueSources,
      scenePrompt: params.scenePrompt,
    }
  );

  return {
    asset,
    previewUrl,
    model: data.model,
  };
}
