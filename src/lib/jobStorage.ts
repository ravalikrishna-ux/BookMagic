import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";
import {
  ALL_ASYNC_SLOT_KEYS,
  AsyncBookJobManifest,
  AsyncJobRefsPayload,
  AsyncSlotKey,
  AsyncSlotRecord,
  AsyncSlotStatusPatch,
  isValidAsyncSlotKey,
} from "@/lib/jobTypes";

const LOCAL_ROOT = "/tmp/bookmagic-jobs";
const JOB_ID_RE = /^job_[a-zA-Z0-9_-]{8,64}$/;

export function isValidJobId(jobId: string): boolean {
  return JOB_ID_RE.test(jobId);
}

export function assertValidJobId(jobId: string): string {
  if (!isValidJobId(jobId)) {
    throw new Error("Invalid job ID.");
  }
  return jobId;
}

export function assertValidSlotKey(slotKey: string): AsyncSlotKey {
  if (!isValidAsyncSlotKey(slotKey)) {
    throw new Error("Invalid illustration slot key.");
  }
  return slotKey;
}

export function isBlobStorageEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function verifyJobToken(
  manifest: Pick<AsyncBookJobManifest, "accessToken">,
  rawToken: string | null | undefined
): boolean {
  const token = (rawToken || "").trim();
  if (!token || !manifest.accessToken) return false;
  const a = Buffer.from(manifest.accessToken, "utf8");
  const b = Buffer.from(token, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function blobPath(jobId: string, relPath: string): string {
  assertValidJobId(jobId);
  return `bookmagic-jobs/${jobId}/${relPath}`;
}

function localFilePath(jobId: string, relPath: string): string {
  assertValidJobId(jobId);
  const resolved = path.resolve(LOCAL_ROOT, jobId, relPath);
  const expectedPrefix = path.resolve(LOCAL_ROOT, jobId) + path.sep;
  if (!resolved.startsWith(expectedPrefix)) {
    throw new Error("Invalid local job path.");
  }
  return resolved;
}

async function writeJsonObject(
  jobId: string,
  relPath: string,
  data: unknown
): Promise<void> {
  const serialized = JSON.stringify(data);
  if (isBlobStorageEnabled()) {
    await put(blobPath(jobId, relPath), serialized, {
      access: "private",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
    });
    return;
  }

  const target = localFilePath(jobId, relPath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, serialized, "utf8");
}

async function readJsonObject<T>(
  jobId: string,
  relPath: string
): Promise<T | null> {
  if (!isValidJobId(jobId)) return null;

  if (isBlobStorageEnabled()) {
    try {
      const result = await get(blobPath(jobId, relPath), {
        access: "private",
        useCache: false,
      });
      if (!result || result.statusCode !== 200 || !result.stream) {
        return null;
      }
      const text = await new Response(result.stream).text();
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  }

  try {
    const raw = await fs.readFile(localFilePath(jobId, relPath), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function saveJobManifest(
  manifest: AsyncBookJobManifest
): Promise<void> {
  await writeJsonObject(manifest.jobId, "manifest.json", manifest);
}

export async function loadJobManifest(
  jobId: string
): Promise<AsyncBookJobManifest | null> {
  return readJsonObject<AsyncBookJobManifest>(jobId, "manifest.json");
}

export async function saveJobRefs(
  jobId: string,
  refs: AsyncJobRefsPayload
): Promise<void> {
  await writeJsonObject(jobId, "refs.json", refs);
}

export async function loadJobRefs(
  jobId: string
): Promise<AsyncJobRefsPayload | null> {
  return readJsonObject<AsyncJobRefsPayload>(jobId, "refs.json");
}

export async function saveSlotStatus(
  jobId: string,
  patch: AsyncSlotStatusPatch
): Promise<void> {
  assertValidSlotKey(patch.key);
  await writeJsonObject(jobId, `slot-status/${patch.key}.json`, patch);
}

export async function loadSlotStatus(
  jobId: string,
  slotKey: AsyncSlotKey
): Promise<AsyncSlotStatusPatch | null> {
  assertValidSlotKey(slotKey);
  return readJsonObject<AsyncSlotStatusPatch>(
    jobId,
    `slot-status/${slotKey}.json`
  );
}

export async function saveSlotImage(
  jobId: string,
  slotKey: AsyncSlotKey,
  buffer: Buffer,
  mimeType: string
): Promise<void> {
  assertValidSlotKey(slotKey);
  const safeMime = mimeType || "image/png";

  if (isBlobStorageEnabled()) {
    await put(blobPath(jobId, `slots/${slotKey}`), buffer, {
      access: "private",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: safeMime,
    });
    return;
  }

  const target = localFilePath(jobId, `slots/${slotKey}.bin`);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
  await fs.writeFile(`${target}.mime`, safeMime, "utf8");
}

export async function loadSlotImage(
  jobId: string,
  slotKey: AsyncSlotKey,
  mimeTypeHint?: string
): Promise<{ buffer: Buffer; mimeType: string; etag?: string } | null> {
  if (!isValidJobId(jobId) || !isValidAsyncSlotKey(slotKey)) {
    return null;
  }

  if (isBlobStorageEnabled()) {
    try {
      const result = await get(blobPath(jobId, `slots/${slotKey}`), {
        access: "private",
        useCache: false,
      });
      if (!result || result.statusCode !== 200 || !result.stream) {
        return null;
      }
      const arr = await new Response(result.stream).arrayBuffer();
      return {
        buffer: Buffer.from(arr),
        mimeType: result.blob?.contentType || mimeTypeHint || "image/jpeg",
        etag: result.blob?.etag,
      };
    } catch {
      return null;
    }
  }

  try {
    const target = localFilePath(jobId, `slots/${slotKey}.bin`);
    const buffer = await fs.readFile(target);
    let mimeType = mimeTypeHint || "image/jpeg";
    try {
      mimeType = (await fs.readFile(`${target}.mime`, "utf8")).trim() || mimeType;
    } catch {
      // ignore missing mime file
    }
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

export async function mergeLatestSlotStatuses(
  manifest: AsyncBookJobManifest,
  onlyCheckKeys?: AsyncSlotKey[]
): Promise<AsyncSlotRecord[]> {
  const keysToCheck = onlyCheckKeys ?? [...ALL_ASYNC_SLOT_KEYS];
  const patchMap = new Map<AsyncSlotKey, AsyncSlotStatusPatch>();

  await Promise.all(
    keysToCheck.map(async (k) => {
      const patch = await loadSlotStatus(manifest.jobId, k);
      if (patch) {
        patchMap.set(k, patch);
      }
    })
  );

  return manifest.slots.map((slot) => {
    const patch = patchMap.get(slot.key);
    if (!patch) return slot;
    return {
      ...slot,
      status: patch.status,
      model: patch.model ?? slot.model,
      mimeType: patch.mimeType ?? slot.mimeType,
      usedSafeFallback: patch.usedSafeFallback ?? slot.usedSafeFallback,
      error: patch.status === "done" ? undefined : patch.error ?? slot.error,
      updatedAt: patch.updatedAt ?? slot.updatedAt,
    };
  });
}
