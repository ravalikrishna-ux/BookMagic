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
  slotKey?: string;
  slotRole?: "cover" | "hero" | "companion" | "closing";
  avoidRepeatingScenes?: string[];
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
  visualDirectives?: string[];
  editInstruction?: string;
  baseImageAssetId?: string | null;
  baseImageFallbackUrl?: string | null;
  customApiKey?: string;
  base64Cache?: Map<string, { base64: string; mimeType: string } | null>;
  signal?: AbortSignal;
  timeoutMs?: number;
  recoveryPass?: boolean;
}

export interface GenerateKeepsakeSlotResult {
  asset: LocalMediaAsset;
  previewUrl: string;
  model?: string;
  usedSafeFallback?: boolean;
}

async function loadCachedBase64(
  assetId: string,
  cache?: Map<string, { base64: string; mimeType: string } | null>
): Promise<{ base64: string; mimeType: string } | null> {
  if (cache?.has(assetId)) {
    return cache.get(assetId) || null;
  }
  const result = await getAssetBase64ForAi(assetId, 512);
  cache?.set(assetId, result);
  return result;
}

async function loadBaseImageForEdit(
  baseImageAssetId?: string | null,
  baseImageFallbackUrl?: string | null
): Promise<{ base64: string; mimeType: string } | null> {
  if (baseImageAssetId) {
    const local = await getAssetBase64ForAi(baseImageAssetId, 1024).catch(
      () => null
    );
    if (local) return local;
  }
  if (!baseImageFallbackUrl) return null;
  try {
    const res = await fetch(baseImageFallbackUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("Read failed"));
      reader.readAsDataURL(blob);
    });
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx < 0) return null;
    const mimeMatch = dataUrl.slice(0, commaIdx).match(/data:([^;]+);/);
    return {
      base64: dataUrl.slice(commaIdx + 1),
      mimeType: mimeMatch?.[1] || blob.type || "image/jpeg",
    };
  } catch {
    return null;
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === "AbortError"
    : err instanceof Error && err.name === "AbortError";
}

function abortableDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Generates a single themed illustration via /api/generate-keepsake-image
 * using compact 512px reference photos + detected location & lighting as inspiration,
 * then persists the new artwork in IndexedDB so preview & Lulu PDF export use it directly.
 */
export async function generateKeepsakeIllustration(
  params: GenerateKeepsakeSlotParams
): Promise<GenerateKeepsakeSlotResult> {
  if (params.signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const uniqueSources = Array.from(
    new Set((params.sourceAssetIds || []).filter(Boolean))
  ).slice(0, 2);

  const inspirationPhotos = (
    await Promise.all(
      uniqueSources.map((id) => loadCachedBase64(id, params.base64Cache))
    )
  ).filter((p): p is { base64: string; mimeType: string } => Boolean(p));

  if (params.signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const styleAnchor =
    params.mode === "page" && params.styleAnchorAssetId
      ? await loadCachedBase64(params.styleAnchorAssetId, params.base64Cache)
      : null;

  const baseImage =
    params.editInstruction?.trim() &&
    (params.baseImageAssetId || params.baseImageFallbackUrl)
      ? await loadBaseImageForEdit(
          params.baseImageAssetId,
          params.baseImageFallbackUrl
        )
      : null;

  if (params.signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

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
    slotKey: params.slotKey,
    slotRole: params.slotRole,
    actNumber: params.actNumber,
    avoidRepeatingScenes: params.avoidRepeatingScenes,
    chapterTitle: params.chapterTitle,
    locationContext: params.locationContext,
    timeOfDay: params.timeOfDay,
    cast: params.cast,
    inspirationPhotos,
    styleAnchor,
    visualDirectives: params.visualDirectives,
    editInstruction: params.editInstruction,
    baseImage,
    recoveryPass: params.recoveryPass,
    apiKey: params.customApiKey?.trim() || undefined,
  });

  const attemptTimeoutMs = params.timeoutMs ?? 95_000;
  let data: {
    imageUrl?: string;
    model?: string;
    usedSafeFallback?: boolean;
    error?: string;
  } = {};
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (params.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const attemptController = new AbortController();
    let timedOut = false;

    const onParentAbort = () => attemptController.abort();
    params.signal?.addEventListener("abort", onParentAbort, { once: true });

    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      attemptController.abort();
    }, attemptTimeoutMs);

    try {
      const res = await fetch("/api/generate-keepsake-image", {
        method: "POST",
        headers,
        body: payload,
        signal: attemptController.signal,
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
        await abortableDelay(1500, params.signal);
        continue;
      }
      break;
    } catch (err) {
      if (params.signal?.aborted || (isAbortError(err) && !timedOut)) {
        throw new DOMException("Aborted", "AbortError");
      }
      if (timedOut) {
        lastError = new Error(
          "Image generation timed out — tap Retry to try again."
        );
        break;
      }
      lastError =
        err instanceof Error
          ? err
          : new Error("Network error generating illustration.");
      if (attempt === 0) {
        await abortableDelay(1500, params.signal);
        continue;
      }
    } finally {
      clearTimeout(timeoutHandle);
      params.signal?.removeEventListener("abort", onParentAbort);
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
    usedSafeFallback: Boolean(data.usedSafeFallback),
  };
}
