import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

interface SessionSaveRequest {
  sessionCode?: string;
  projectId?: string;
  email?: string;
  bookTitle?: string;
  occasion?: string;
  currentStep?: number;
  progressDone?: number;
  progressTotal?: number;
  resumeUrl?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SessionSaveRequest;
    const email = (body.email || "").trim();
    const sessionCode = (body.sessionCode || "").trim().toUpperCase();

    if (!sessionCode) {
      return NextResponse.json(
        { error: "Session code is required." },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const savedAt = new Date().toISOString();
    const step = typeof body.currentStep === "number" ? body.currentStep : 0;

    metric("keepsake.session_save", 1, {
      step: String(step),
      hasEmail: "true",
    });

    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromAddress =
      process.env.SESSION_EMAIL_FROM?.trim() || "BookMagic <noreply@bookmagic.app>";
    const bookTitle = (body.bookTitle || "Your Keepsake Book").trim();
    const resumeUrl = (body.resumeUrl || "").trim();
    const progressLine =
      typeof body.progressDone === "number" && typeof body.progressTotal === "number"
        ? `${body.progressDone} of ${body.progressTotal} illustrations painted`
        : "Saved in progress";

    let emailed = false;

    if (resendKey && resumeUrl) {
      try {
        const html = `
          <div style="font-family: Georgia, serif; max-width: 540px; margin: 0 auto; padding: 24px; color: #1F242B; background: #FAF6EE; border-radius: 12px; border: 1px solid #E5DEC9;">
            <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #C8553D; margin: 0 0 8px;">BookMagic Keepsake Session</p>
            <h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(bookTitle)}</h1>
            <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">
              Your keepsake book progress (${escapeHtml(progressLine)}) is saved under session code <strong>${escapeHtml(sessionCode)}</strong>.
            </p>
            <p style="margin: 0 0 20px;">
              <a href="${escapeHtml(resumeUrl)}" style="display: inline-block; padding: 12px 20px; background: #C8553D; color: #FFFFFF; text-decoration: none; border-radius: 999px; font-weight: bold;">
                Resume My Book
              </a>
            </p>
            <p style="font-size: 12px; color: #5C636D; margin: 0;">
              Note: Uploaded family photos are stored locally in your browser on the device where you uploaded them. Open this link in that same browser to pick up right where you left off.
            </p>
          </div>
        `;

        const text = [
          `BookMagic Keepsake Session: ${sessionCode}`,
          `Book: ${bookTitle} (${progressLine})`,
          `Resume link: ${resumeUrl}`,
          `Note: Uploaded photos are stored locally in the browser where you uploaded them.`,
        ].join("\n\n");

        const emailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [email],
            subject: `Resume "${bookTitle}" (${sessionCode})`,
            html,
            text,
          }),
          signal: AbortSignal.timeout(6000),
        });

        emailed = emailRes.ok;
      } catch {
        emailed = false;
      }
    }

    return NextResponse.json({
      ok: true,
      emailed,
      sessionCode,
      email,
      savedAt,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save session.",
      },
      { status: 400 }
    );
  }
}
