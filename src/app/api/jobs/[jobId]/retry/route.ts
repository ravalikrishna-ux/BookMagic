import { NextRequest, NextResponse } from "next/server";
import { start } from "workflow/api";
import {
  isValidJobId,
  loadJobManifest,
  mergeLatestSlotStatuses,
  saveJobManifest,
  saveSlotStatus,
  verifyJobToken,
} from "@/lib/jobStorage";
import { AsyncSlotKey, isValidAsyncSlotKey } from "@/lib/jobTypes";
import { retryFailedSlotsWorkflow } from "@/workflows/generateBookWorkflow";

export const maxDuration = 60;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "Live studio features need an API key. Open Settings to add one.",
        code: "MISSING_API_KEY",
      },
      { status: 401 }
    );
  }

  const { jobId } = await params;
  if (!isValidJobId(jobId)) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const manifest = await loadJobManifest(jobId);
  if (!manifest) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const token =
    req.nextUrl.searchParams.get("token")?.trim() ||
    req.headers.get("x-job-token")?.trim() ||
    "";
  if (!verifyJobToken(manifest, token)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    slotKeys?: string[];
  };

  const mergedSlots = await mergeLatestSlotStatuses(manifest);
  const requestedSet =
    Array.isArray(body.slotKeys) && body.slotKeys.length > 0
      ? new Set(body.slotKeys.filter(isValidAsyncSlotKey))
      : null;

  const retryingKeys = mergedSlots
    .filter((s) =>
      requestedSet ? requestedSet.has(s.key) : s.status !== "done"
    )
    .map((s) => s.key) as AsyncSlotKey[];

  if (retryingKeys.length === 0) {
    return NextResponse.json({
      ok: true,
      retryingKeys: [],
      status: manifest.status,
    });
  }

  const retrySet = new Set(retryingKeys);
  const nowIso = new Date().toISOString();

  await Promise.all(
    retryingKeys.map((k) =>
      saveSlotStatus(jobId, {
        key: k,
        status: "pending",
        error: undefined,
        updatedAt: nowIso,
      })
    )
  );

  const resetSlots = mergedSlots.map((s) =>
    retrySet.has(s.key)
      ? { ...s, status: "pending" as const, error: undefined, updatedAt: nowIso }
      : s
  );

  await saveJobManifest({
    ...manifest,
    slots: resetSlots,
    status: "illustrating",
    fatalError: null,
    completedAt: null,
    updatedAt: nowIso,
  });

  const run = await start(retryFailedSlotsWorkflow, [jobId, retryingKeys]);
  await saveJobManifest({
    ...manifest,
    runId: run.runId,
    slots: resetSlots,
    status: "illustrating",
    fatalError: null,
    completedAt: null,
    updatedAt: new Date().toISOString(),
  });

  return NextResponse.json(
    {
      ok: true,
      retryingKeys,
      runId: run.runId,
      status: "illustrating",
    },
    { status: 202 }
  );
}
