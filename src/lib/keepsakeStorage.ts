import { KeepsakeProject, LocalMediaAsset } from "./keepsakeTypes";

const DB_NAME = "BookMagicKeepsakeDB";
const DB_VERSION = 1;
const PROJECTS_STORE = "projects";
const MEDIA_META_STORE = "media_meta";
const MEDIA_BLOBS_STORE = "media_blobs";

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
  const payload: KeepsakeProject = {
    ...project,
    updatedAt: new Date().toISOString(),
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
        const list = (req.result as KeepsakeProject[]) || [];
        list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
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

async function renderScaledJpeg(
  bitmap: ImageBitmap,
  maxEdge: number,
  quality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode image"))),
      "image/jpeg",
      quality
    );
  });
  return { blob, width, height };
}

/**
 * Ingests a user photo strictly on-device:
 * - EXIF-normalizes via createImageBitmap
 * - Stores print-master JPEG (up to 3000px) + lightweight preview JPEG (900px) in IndexedDB
 * - Computes effective DPI at 8.75" full-bleed square print size
 */
export async function ingestLocalPhoto(
  file: File,
  actNumber: 0 | 1 | 2 | 3 | 4 | 5
): Promise<{ asset: LocalMediaAsset; previewUrl: string }> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });

  try {
    const printResult = await renderScaledJpeg(bitmap, 3000, 0.92);
    const previewResult = await renderScaledJpeg(bitmap, 900, 0.82);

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
    bitmap.close();
  }
}

/**
 * Stores a newly AI-generated themed illustration (from a data URL) in IndexedDB
 * with both print-master and preview blobs, so spread preview and Lulu PDF export
 * treat it seamlessly alongside uploaded photos.
 */
export async function ingestGeneratedIllustration(
  dataUrl: string,
  actNumber: 0 | 1 | 2 | 3 | 4 | 5,
  options: {
    label: string;
    illustrationThemeId: LocalMediaAsset["illustrationThemeId"];
    sourceAssetIds?: string[];
    scenePrompt?: string;
  }
): Promise<{ asset: LocalMediaAsset; previewUrl: string }> {
  const res = await fetch(dataUrl);
  const rawBlob = await res.blob();
  const bitmap = await createImageBitmap(rawBlob);

  try {
    const printResult = await renderScaledJpeg(bitmap, 2600, 0.94);
    const previewResult = await renderScaledJpeg(bitmap, 900, 0.86);

    const id = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const minEdge = Math.min(printResult.width, printResult.height);
    // AI-generated illustrations are crisp vector/painterly art; floor effective DPI display reasonably
    const dpiAtFullBleed = Math.max(180, Math.round(minEdge / 8.75));

    const asset: LocalMediaAsset = {
      id,
      actNumber,
      fileName: `${options.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.jpg`,
      width: printResult.width,
      height: printResult.height,
      aspectRatio: Number((printResult.width / printResult.height).toFixed(3)),
      dpiAtFullBleed,
      focalPoint: { x: 0.5, y: 0.5 },
      caption: options.label,
      createdAt: new Date().toISOString(),
      kind: "generated",
      illustrationThemeId: options.illustrationThemeId,
      sourceAssetIds: options.sourceAssetIds || [],
      scenePrompt: options.scenePrompt || "",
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
    bitmap.close();
  }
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
 * Reads a stored asset's lightweight previewBlob (<= 900px JPEG) as base64
 * so it can be sent to Gemini as an inspiration photo or style anchor.
 */
export async function getAssetBase64ForAi(
  assetId: string
): Promise<{ base64: string; mimeType: string } | null> {
  const blobs = await getMediaBlobs(assetId);
  const blob = blobs?.previewBlob || blobs?.printBlob;
  if (!blob) return null;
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
