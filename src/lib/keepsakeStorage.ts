import {
  KeepsakeProject,
  LocalMediaAsset,
  ensureProjectSession,
} from "./keepsakeTypes";
import { extractPhotoSignals } from "./photoMetadata";

const DB_NAME = "BookMagicKeepsakeDB";
const DB_VERSION = 1;
const PROJECTS_STORE = "projects";
const MEDIA_META_STORE = "media_meta";
const MEDIA_BLOBS_STORE = "media_blobs";
const ACTIVE_SESSION_KEY = "bookmagic_active_session_v1";
const SAVED_EMAIL_KEY = "bookmagic_saved_email_v1";

export interface ActiveSessionPointer {
  projectId: string;
  sessionCode: string;
  email?: string;
  updatedAt: string;
}

export function saveActiveSessionPointer(
  pointer: ActiveSessionPointer | null
): void {
  if (typeof window === "undefined") return;
  try {
    if (!pointer) {
      window.localStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(pointer));
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function loadActiveSessionPointer(): ActiveSessionPointer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSessionPointer;
    if (parsed?.projectId && parsed?.sessionCode) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveRememberedEmail(email: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = email.trim();
    if (clean) {
      window.localStorage.setItem(SAVED_EMAIL_KEY, clean);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadRememberedEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(SAVED_EMAIL_KEY) || "";
  } catch {
    return "";
  }
}

export interface StoredMediaBlobs {
  id: string;
  printBlob: Blob;
  previewBlob: Blob;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openKeepsakeDb(): Promise<IDBDatabase> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.reject(new Error("IndexedDB unavailable in this environment."));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        db.createObjectStore(PROJECTS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(MEDIA_META_STORE)) {
        db.createObjectStore(MEDIA_META_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(MEDIA_BLOBS_STORE)) {
        db.createObjectStore(MEDIA_BLOBS_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
  return dbPromise;
}

export async function saveKeepsakeProject(project: KeepsakeProject): Promise<void> {
  const db = await openKeepsakeDb();
  const nowIso = new Date().toISOString();
  const normalized = ensureProjectSession(project);
  const payload: KeepsakeProject = {
    ...normalized,
    updatedAt: nowIso,
    session: {
      ...normalized.session!,
      lastSavedAt: nowIso,
    },
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, "readwrite");
    tx.objectStore(PROJECTS_STORE).put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllKeepsakeProjects(): Promise<KeepsakeProject[]> {
  try {
    const db = await openKeepsakeDb();
    return await new Promise<KeepsakeProject[]>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, "readonly");
      const req = tx.objectStore(PROJECTS_STORE).getAll();
      req.onsuccess = () => {
        const list = ((req.result as KeepsakeProject[]) || []).map((p) =>
          ensureProjectSession(p)
        );
        list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function loadKeepsakeProjectBySessionCode(
  sessionCode: string
): Promise<KeepsakeProject | null> {
  const clean = sessionCode.trim().toUpperCase();
  if (!clean) return null;
  const projects = await loadAllKeepsakeProjects();
  return (
    projects.find(
      (p) => p.session?.sessionCode?.trim().toUpperCase() === clean
    ) || null
  );
}

export async function deleteKeepsakeProject(projectId: string): Promise<void> {
  const db = await openKeepsakeDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, "readwrite");
    tx.objectStore(PROJECTS_STORE).delete(projectId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllMediaMeta(): Promise<Record<string, LocalMediaAsset>> {
  try {
    const db = await openKeepsakeDb();
    const list = await new Promise<LocalMediaAsset[]>((resolve, reject) => {
      const tx = db.transaction(MEDIA_META_STORE, "readonly");
      const req = tx.objectStore(MEDIA_META_STORE).getAll();
      req.onsuccess = () => resolve((req.result as LocalMediaAsset[]) || []);
      req.onerror = () => reject(req.error);
    });
    const map: Record<string, LocalMediaAsset> = {};
    for (const item of list) {
      map[item.id] = item;
    }
    return map;
  } catch {
    return {};
  }
}

export async function saveMediaMeta(asset: LocalMediaAsset): Promise<void> {
  const db = await openKeepsakeDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(MEDIA_META_STORE, "readwrite");
    tx.objectStore(MEDIA_META_STORE).put(asset);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMediaBlobs(
  id: string
): Promise<StoredMediaBlobs | null> {
  try {
    const db = await openKeepsakeDb();
    return await new Promise<StoredMediaBlobs | null>((resolve, reject) => {
      const tx = db.transaction(MEDIA_BLOBS_STORE, "readonly");
      const req = tx.objectStore(MEDIA_BLOBS_STORE).get(id);
      req.onsuccess = () =>
        resolve((req.result as StoredMediaBlobs | undefined) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteMediaAsset(id: string): Promise<void> {
  const db = await openKeepsakeDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([MEDIA_META_STORE, MEDIA_BLOBS_STORE], "readwrite");
    tx.objectStore(MEDIA_META_STORE).delete(id);
    tx.objectStore(MEDIA_BLOBS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveMediaMetaBatch(
  assets: LocalMediaAsset[]
): Promise<void> {
  if (assets.length === 0) return;
  const db = await openKeepsakeDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(MEDIA_META_STORE, "readwrite");
    const store = tx.objectStore(MEDIA_META_STORE);
    for (const asset of assets) {
      store.put(asset);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

type DecodedDrawable = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function decodeImageSafely(blob: Blob): Promise<DecodedDrawable> {
  // 1. Prefer createImageBitmap with EXIF orientation
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback without options (some browsers reject imageOrientation)
      try {
        const bitmap = await createImageBitmap(blob);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        };
      } catch {
        // Fall through to HTMLImageElement decoder
      }
    }
  }

  // 2. Fallback to HTMLImageElement via temporary object URL
  const tempUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new Error(
            "Unsupported image format (if this is an iPhone HEIC file, convert to JPG/PNG or use Safari)."
          )
        );
      el.src = tempUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => {
        URL.revokeObjectURL(tempUrl);
      },
    };
  } catch (err) {
    URL.revokeObjectURL(tempUrl);
    throw err;
  }
}

async function renderScaledJpeg(
  drawable: DecodedDrawable,
  maxEdge: number,
  quality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxEdge / Math.max(drawable.width, drawable.height));
  const width = Math.max(1, Math.round(drawable.width * scale));
  const height = Math.max(1, Math.round(drawable.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(drawable.source, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to encode image"))),
        "image/jpeg",
        quality
      );
    });
    return { blob, width, height };
  } finally {
    // Release backing store immediately to prevent GPU/RAM OOM on bulk uploads
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Ingests a user photo strictly on-device:
 * - Extracts EXIF capture timestamp & GPS coordinates BEFORE canvas re-encoding
 * - Safely decodes and normalizes orientation with fallback decoders
 * - Stores print-master JPEG (up to 2200px) + lightweight preview JPEG (720px) in IndexedDB
 * - Releases canvas memory immediately to avoid browser crashes on bulk uploads
 */
export async function ingestLocalPhoto(
  file: File,
  actNumber: 0 | 1 | 2 | 3 | 4 | 5
): Promise<{ asset: LocalMediaAsset; previewUrl: string }> {
  const lowerName = (file.name || "").toLowerCase();
  const looksLikeImage =
    file.type.startsWith("image/") ||
    /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(lowerName);

  if (!looksLikeImage) {
    throw new Error("Not an image file");
  }

  // Extract EXIF timestamp & GPS before canvas strips metadata
  const signals = await extractPhotoSignals(file);

  const decoded = await decodeImageSafely(file);

  try {
    const printResult = await renderScaledJpeg(decoded, 2200, 0.9);
    const previewResult = await renderScaledJpeg(decoded, 720, 0.8);

    const id = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const minEdge = Math.min(printResult.width, printResult.height);
    const dpiAtFullBleed = Math.round(minEdge / 8.75);

    const asset: LocalMediaAsset = {
      id,
      actNumber,
      fileName: file.name,
      width: printResult.width,
      height: printResult.height,
      aspectRatio: Number((printResult.width / printResult.height).toFixed(3)),
      dpiAtFullBleed,
      focalPoint: { x: 0.5, y: 0.5 },
      caption: "",
      createdAt: new Date().toISOString(),
      kind: "uploaded",
      capturedAt: signals.capturedAt,
      capturedAtSource: signals.capturedAtSource,
      gps: signals.gps,
      locationName: null,
      locationCity: null,
      locationRegion: null,
      locationCountry: null,
    };

    const db = await openKeepsakeDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [MEDIA_META_STORE, MEDIA_BLOBS_STORE],
        "readwrite"
      );
      tx.objectStore(MEDIA_META_STORE).put(asset);
      tx.objectStore(MEDIA_BLOBS_STORE).put({
        id,
        printBlob: printResult.blob,
        previewBlob: previewResult.blob,
      } satisfies StoredMediaBlobs);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    const previewUrl = URL.createObjectURL(previewResult.blob);
    return { asset, previewUrl };
  } finally {
    decoded.cleanup();
  }
}

export interface IngestGeneratedOptions {
  label: string;
  illustrationThemeId: LocalMediaAsset["illustrationThemeId"];
  sourceAssetIds?: string[];
  scenePrompt?: string;
  remoteAssetUrl?: string;
}

/**
 * Stores a newly AI-generated themed illustration (from a raw Blob) in IndexedDB
 * with both print-master and preview blobs, falling back gracefully to remoteAssetUrl
 * or an in-memory object URL if canvas decoding or IndexedDB fails.
 */
export async function ingestGeneratedIllustrationBlob(
  rawBlob: Blob,
  actNumber: 0 | 1 | 2 | 3 | 4 | 5,
  options: IngestGeneratedOptions
): Promise<{ asset: LocalMediaAsset; previewUrl: string }> {
  const id = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const safeFileBase =
    options.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "illustration";

  let width = 1024;
  let height = 1024;
  let printBlob: Blob = rawBlob;
  let previewBlob: Blob = rawBlob;

  try {
    const decoded = await decodeImageSafely(rawBlob);
    try {
      const printResult = await renderScaledJpeg(decoded, 2200, 0.92);
      const previewResult = await renderScaledJpeg(decoded, 760, 0.85);
      width = printResult.width;
      height = printResult.height;
      printBlob = printResult.blob;
      previewBlob = previewResult.blob;
    } finally {
      decoded.cleanup();
    }
  } catch (decodeErr) {
    console.warn(
      "[BookMagic] Canvas re-encode skipped for generated illustration, keeping original blob:",
      decodeErr
    );
  }

  const minEdge = Math.min(width, height);
  // AI-generated illustrations are crisp vector/painterly art; floor effective DPI display reasonably
  const dpiAtFullBleed = Math.max(180, Math.round(minEdge / 8.75));

  const asset: LocalMediaAsset = {
    id,
    actNumber,
    fileName: `${safeFileBase}.jpg`,
    width,
    height,
    aspectRatio: Number((width / Math.max(1, height)).toFixed(3)),
    dpiAtFullBleed,
    focalPoint: { x: 0.5, y: 0.5 },
    caption: options.label,
    createdAt: new Date().toISOString(),
    kind: "generated",
    illustrationThemeId: options.illustrationThemeId,
    sourceAssetIds: options.sourceAssetIds || [],
    scenePrompt: options.scenePrompt || "",
    remoteAssetUrl: options.remoteAssetUrl,
  };

  try {
    const db = await openKeepsakeDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [MEDIA_META_STORE, MEDIA_BLOBS_STORE],
        "readwrite"
      );
      tx.objectStore(MEDIA_META_STORE).put(asset);
      tx.objectStore(MEDIA_BLOBS_STORE).put({
        id,
        printBlob,
        previewBlob,
      } satisfies StoredMediaBlobs);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (dbErr) {
    console.warn(
      "[BookMagic] IndexedDB persist failed for generated illustration; keeping in-memory/cloud URL:",
      dbErr
    );
  }

  let previewUrl = options.remoteAssetUrl || "";
  try {
    if (previewBlob && previewBlob.size > 0) {
      previewUrl = URL.createObjectURL(previewBlob);
    }
  } catch {
    // Keep remoteAssetUrl fallback if createObjectURL fails
  }

  return { asset, previewUrl };
}

/**
 * Stores a newly AI-generated themed illustration (from a data URL) in IndexedDB
 * with both print-master and preview blobs, so spread preview and Lulu PDF export
 * treat it seamlessly alongside uploaded photos.
 */
export async function ingestGeneratedIllustration(
  dataUrl: string,
  actNumber: 0 | 1 | 2 | 3 | 4 | 5,
  options: IngestGeneratedOptions
): Promise<{ asset: LocalMediaAsset; previewUrl: string }> {
  const res = await fetch(dataUrl);
  const rawBlob = await res.blob();
  return ingestGeneratedIllustrationBlob(rawBlob, actNumber, options);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error("Failed to read image blob"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Reads a stored asset's previewBlob as a compact base64 JPEG (optionally
 * downscaled further, e.g., 384px for story vision or 720px for illustration)
 * so Gemini API payloads stay small, fast, and reliable.
 */
export async function getAssetBase64ForAi(
  assetId: string,
  maxEdge = 720
): Promise<{ base64: string; mimeType: string } | null> {
  const blobs = await getMediaBlobs(assetId);
  let blob = blobs?.previewBlob || blobs?.printBlob;
  if (!blob) return null;

  if (maxEdge < 700) {
    try {
      const decoded = await decodeImageSafely(blob);
      try {
        const resized = await renderScaledJpeg(decoded, maxEdge, 0.72);
        blob = resized.blob;
      } finally {
        decoded.cleanup();
      }
    } catch {
      // Use existing previewBlob if resize fails
    }
  }

  const base64 = await blobToBase64(blob);
  if (!base64) return null;
  return {
    base64,
    mimeType: blob.type || "image/jpeg",
  };
}

export async function checkLocalStorageQuota(): Promise<{
  usedMb: number;
  quotaMb: number;
  lowSpace: boolean;
}> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return { usedMb: 0, quotaMb: 500, lowSpace: false };
  }
  try {
    const est = await navigator.storage.estimate();
    const usedMb = Math.round(((est.usage || 0) / (1024 * 1024)) * 10) / 10;
    const quotaMb = Math.round(((est.quota || 0) / (1024 * 1024)) * 10) / 10;
    const remainingMb = quotaMb > 0 ? quotaMb - usedMb : 500;
    return { usedMb, quotaMb, lowSpace: remainingMb < 50 };
  } catch {
    return { usedMb: 0, quotaMb: 500, lowSpace: false };
  }
}

export function getDpiBadge(dpi: number): {
  label: string;
  tone: "good" | "ok" | "warn";
} {
  if (dpi >= 200) return { label: `Print Ready (${dpi} DPI)`, tone: "good" };
  if (dpi >= 150) return { label: `Good (${dpi} DPI)`, tone: "ok" };
  return { label: `Low Res (${dpi} DPI — Best in Grid)`, tone: "warn" };
}
