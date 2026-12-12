import { NextRequest, NextResponse } from "next/server";
import {
  isValidJobId,
  loadJobManifest,
  loadSlotImage,
  verifyJobToken,
} from "@/lib/jobStorage";
import { isValidAsyncSlotKey } from "@/lib/jobTypes";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string; slotKey: string }> }
) {
  const { jobId, slotKey } = await params;

  if (!isValidJobId(jobId) || !isValidAsyncSlotKey(slotKey)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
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

  const slotRecord = manifest.slots.find((s) => s.key === slotKey);
  const img = await loadSlotImage(jobId, slotKey, slotRecord?.mimeType);
  if (!img) {
    return NextResponse.json({ error: "Asset not ready." }, { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": img.mimeType || "image/jpeg",
    "Cache-Control": "private, no-cache",
    "X-Content-Type-Options": "nosniff",
  };
  if (img.etag) {
    headers["ETag"] = img.etag;
  }

  return new NextResponse(new Uint8Array(img.buffer), {
    status: 200,
    headers,
  });
}
