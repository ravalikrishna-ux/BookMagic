import { NextRequest, NextResponse } from "next/server";
import {
  isValidJobId,
  loadJobManifest,
  mergeLatestSlotStatuses,
  saveJobManifest,
  verifyJobToken,
} from "@/lib/jobStorage";
import { AsyncBookJobPublicSnapshot, AsyncSlotKey } from "@/lib/jobTypes";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function extractToken(req: NextRequest): string {
  return (
    req.nextUrl.searchParams.get("token")?.trim() ||
    req.headers.get("x-job-token")?.trim() ||
    ""
  );
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  if (!isValidJobId(jobId)) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const manifest = await loadJobManifest(jobId);
  if (!manifest) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const token = extractToken(req);
  if (!verifyJobToken(manifest, token)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const isTerminal =
    manifest.status === "completed" ||
    manifest.status === "partial" ||
    manifest.status === "failed";

  let slots = manifest.slots;
  if (!isTerminal) {
    const knownParam = req.nextUrl.searchParams.get("known") || "";
    const knownSet = new Set(
      knownParam
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
    );
    const keysToCheck = manifest.slots
      .filter((s) => s.status !== "done" && !knownSet.has(s.key))
      .map((s) => s.key) as AsyncSlotKey[];

    if (keysToCheck.length > 0) {
      slots = await mergeLatestSlotStatuses(manifest, keysToCheck);
    }
  }

  const encodedToken = encodeURIComponent(token);
  const publicSlots = slots.map((s) => ({
    ...s,
    assetUrl:
      s.status === "done"
        ? `/api/jobs/${encodeURIComponent(jobId)}/asset/${encodeURIComponent(s.key)}?token=${encodedToken}`
        : undefined,
  }));

  const doneCount = publicSlots.filter((s) => s.status === "done").length;
  const failedCount = publicSlots.filter((s) => s.status === "failed").length;
  const generatingCount = publicSlots.filter(
    (s) => s.status === "generating" || s.status === "retrying"
  ).length;

  const snapshot: AsyncBookJobPublicSnapshot = {
    jobId: manifest.jobId,
    runId: manifest.runId,
    projectId: manifest.projectId,
    sessionCode: manifest.sessionCode,
    occasion: manifest.occasion,
    cast: manifest.cast,
    tripStops: manifest.tripStops,
    tripDateRange: manifest.tripDateRange,
    actsSnapshot: manifest.actsSnapshot,
    storyPolished: manifest.storyPolished,
    polishedStory: manifest.polishedStory,
    slots: publicSlots,
    status: manifest.status,
    doneCount,
    failedCount,
    generatingCount,
    fatalError: manifest.fatalError,
    notifyEmail: manifest.notifyEmail,
    emailedReady: manifest.emailedReady,
    createdAt: manifest.createdAt,
    updatedAt: manifest.updatedAt,
    completedAt: manifest.completedAt,
  };

  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  if (!isValidJobId(jobId)) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  const manifest = await loadJobManifest(jobId);
  if (!manifest) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const token = extractToken(req);
  if (!verifyJobToken(manifest, token)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      notifyEmail?: string;
      resumeBaseUrl?: string;
    };
    const nextEmail = (body.notifyEmail || "").trim();
    if (nextEmail && !EMAIL_REGEX.test(nextEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const updated = {
      ...manifest,
      notifyEmail: nextEmail || manifest.notifyEmail,
      resumeBaseUrl: body.resumeBaseUrl?.trim() || manifest.resumeBaseUrl,
      updatedAt: new Date().toISOString(),
    };
    await saveJobManifest(updated);

    return NextResponse.json({
      ok: true,
      notifyEmail: updated.notifyEmail || "",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid update body." },
      { status: 400 }
    );
  }
}
