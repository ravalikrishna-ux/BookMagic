import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { start } from "workflow/api";
import {
  isBlobStorageEnabled,
  saveJobManifest,
  saveJobRefs,
} from "@/lib/jobStorage";
import {
  AsyncBookCreatePayload,
  AsyncBookJobManifest,
  isValidAsyncSlotKey,
} from "@/lib/jobTypes";
import { isValidEmail } from "@/lib/keepsakeTypes";
import { generateBookWorkflow } from "@/workflows/generateBookWorkflow";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AsyncBookCreatePayload;
    const notifyEmail = (body.notifyEmail || "").trim();
    if (!isValidEmail(notifyEmail)) {
      metric("keepsake.job_created", 1, { outcome: "missing_email" });
      return NextResponse.json(
        {
          error: "A valid email address is required to generate your book.",
          code: "EMAIL_REQUIRED",
        },
        { status: 400 }
      );
    }

    const apiKey =
      process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
    if (!apiKey) {
      metric("keepsake.job_created", 1, { outcome: "no_key" });
      return NextResponse.json(
        {
          error: "Live studio features need an API key. Open Settings to add one.",
          code: "MISSING_API_KEY",
        },
        { status: 401 }
      );
    }

    const sessionCode = (body.sessionCode || "").trim().toUpperCase();
    if (!sessionCode || !body.cast || !Array.isArray(body.slots) || body.slots.length === 0) {
      return NextResponse.json(
        { error: "Invalid book generation job payload." },
        { status: 400 }
      );
    }

    if (
      body.slots.length > 12 ||
      body.slots.some((s) => !s?.key || !isValidAsyncSlotKey(s.key))
    ) {
      return NextResponse.json(
        { error: "Invalid illustration slot specification." },
        { status: 400 }
      );
    }

    const jobId = `job_${crypto.randomUUID()}`;
    const accessToken = crypto.randomBytes(24).toString("hex");
    const nowIso = new Date().toISOString();

    const manifest: AsyncBookJobManifest = {
      jobId,
      accessToken,
      projectId: body.projectId || `proj-${sessionCode}`,
      sessionCode,
      occasion: body.occasion || "family_vacation",
      cast: body.cast,
      tripStops: Array.isArray(body.tripStops) ? body.tripStops : [],
      tripDateRange: body.tripDateRange || "",
      actsSnapshot: Array.isArray(body.actsSnapshot) ? body.actsSnapshot : [],
      storyPolished: Boolean(body.storyPolished),
      polishedStory: null,
      slots: body.slots,
      status: "queued",
      fatalError: null,
      notifyEmail,
      resumeBaseUrl: body.resumeBaseUrl?.trim() || undefined,
      emailedReady: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      completedAt: null,
    };

    const refs = body.refs || { photosByAssetId: {}, polishActs: [] };

    await saveJobRefs(jobId, refs);
    await saveJobManifest(manifest);

    const run = await start(generateBookWorkflow, [jobId]);
    await saveJobManifest({
      ...manifest,
      runId: run.runId,
      updatedAt: new Date().toISOString(),
    });

    const storageMode = isBlobStorageEnabled() ? "blob" : "local";
    metric("keepsake.job_created", 1, {
      outcome: "success",
      storageMode,
    });

    return NextResponse.json(
      {
        ok: true,
        jobId,
        accessToken,
        runId: run.runId,
        status: "queued",
        storageMode,
      },
      { status: 202 }
    );
  } catch (err) {
    console.error("[BookMagic] POST /api/jobs error:", err);
    metric("keepsake.job_created", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not start background book generation.",
      },
      { status: 500 }
    );
  }
}
