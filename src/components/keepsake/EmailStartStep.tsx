"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import {
  loadRememberedEmail,
  saveRememberedEmail,
} from "@/lib/keepsakeStorage";
import {
  KeepsakeProject,
  countGeneratedIllustrations,
  ensureProjectSession,
  getOccasionSpec,
  isVacationOccasion,
  isValidEmail,
} from "@/lib/keepsakeTypes";

interface EmailStartStepProps {
  project: KeepsakeProject;
  initialEmail?: string;
  isResumingDraft?: boolean;
  onBack: () => void;
  onConfirmEmail: (email: string, emailed: boolean, savedAt: string) => void;
}

export const EmailStartStep: React.FC<EmailStartStepProps> = ({
  project,
  initialEmail,
  isResumingDraft = false,
  onBack,
  onConfirmEmail,
}) => {
  const normalized = ensureProjectSession(project);
  const session = normalized.session!;
  const sessionCode = session.sessionCode;

  const [emailInput, setEmailInput] = useState(
    () => session.email || initialEmail || ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    if (emailInput.trim()) return;
    const remembered = loadRememberedEmail();
    if (!remembered) return;
    const timer = window.setTimeout(() => {
      if (active) {
        setEmailInput((curr) => (curr.trim() ? curr : remembered));
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // Hydrate remembered email once after mount if still empty
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isChatMode = project.creationMode === "chat";
  const spec = getOccasionSpec(project.occasion);
  const editionBadge = isVacationOccasion(project.occasion)
    ? "Memory Imprint"
    : project.cast.occasionLabel?.trim() || spec.badge;
  const totalSteps = isChatMode ? 4 : 5;

  const isEditingExisting = isValidEmail(session.email);
  const ctaLabel =
    isResumingDraft || isEditingExisting
      ? "Save & Continue"
      : isChatMode
        ? "Continue to Story with Maren"
        : "Continue to Book Details";

  const getResumeUrl = () => {
    if (typeof window === "undefined") return "";
    const url = new URL(window.location.href);
    url.searchParams.set("session", sessionCode);
    if (session.asyncJob?.jobId && session.asyncJob?.accessToken) {
      url.searchParams.set("job", session.asyncJob.jobId);
      url.searchParams.set("t", session.asyncJob.accessToken);
    }
    url.hash = "";
    return url.toString();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.trim();
    if (!isValidEmail(clean)) {
      setErrorMsg("Please enter a valid email address to start your book.");
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const progressDone =
      session.generationProgress?.done ?? countGeneratedIllustrations(project);
    const progressTotal = session.generationProgress?.total ?? 12;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8_000);

    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          sessionCode,
          projectId: project.id,
          email: clean,
          bookTitle: project.cast.bookTitle,
          occasion: project.occasion,
          currentStep: 0,
          progressDone,
          progressTotal,
          resumeUrl: getResumeUrl(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 400) {
          setErrorMsg(
            data?.error || "Please enter a valid email address to start your book."
          );
          inputRef.current?.focus();
          return;
        }
        const savedAt = new Date().toISOString();
        saveRememberedEmail(clean);
        onConfirmEmail(clean, false, savedAt);
        return;
      }

      const savedAt = data.savedAt || new Date().toISOString();
      const emailed = Boolean(data.emailed);
      saveRememberedEmail(clean);
      onConfirmEmail(clean, emailed, savedAt);
    } catch {
      const savedAt = new Date().toISOString();
      saveRememberedEmail(clean);
      onConfirmEmail(clean, false, savedAt);
    } finally {
      window.clearTimeout(timer);
      setSubmitting(false);
    }
  };

  return (
    <div className="bm-email-gate-shell">
      <div className="bm-step-back-row">
        <button type="button" className="ks-btn ks-btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} /> Back to Books
        </button>
      </div>

      <section
        className="bm-email-gate-card"
        aria-labelledby="email-gate-heading"
      >
        <div className="bm-email-gate-top">
          <div className="bm-email-gate-icon" aria-hidden="true">
            <Mail size={22} />
          </div>
          <span className="bm-session-code-pill">
            <ShieldCheck size={13} /> Session {sessionCode}
          </span>
        </div>

        <span className="bm-step-eyebrow">
          Step 1 of {totalSteps} &middot;{" "}
          {isResumingDraft ? "Required to Continue" : editionBadge}
        </span>

        <h1 id="email-gate-heading">
          {isResumingDraft
            ? "Confirm your email to continue"
            : "Where should we send your book?"}
        </h1>
        <p className="bm-email-gate-desc">
          Your email is required to start. We use it to save your session
          progress so you never lose your photos or story, and to send your
          finished illustrations and download link.
        </p>

        <form className="bm-email-gate-form" onSubmit={handleSubmit} noValidate>
          <label className="ks-field" htmlFor="workflow-email-input">
            <span>Email address (required)</span>
            <div className="bm-session-input-wrap bm-email-gate-input-wrap">
              <Mail size={16} className="bm-session-mail-icon" />
              <input
                ref={inputRef}
                id="workflow-email-input"
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={emailInput}
                placeholder="you@example.com"
                aria-required="true"
                aria-invalid={Boolean(errorMsg)}
                disabled={submitting}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
              />
            </div>
          </label>

          {errorMsg && (
            <p className="bm-session-error" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            id="workflow-email-continue-btn"
            type="submit"
            className="ks-btn ks-btn-primary ks-btn-lg bm-email-gate-submit"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="ks-spin" /> Saving your
                session...
              </>
            ) : (
              <>
                {ctaLabel} <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <p className="bm-email-gate-trust">
          Your photos stay private on your device unless you send your book to
          print or generate cloud art. No spam, ever.
        </p>
      </section>
    </div>
  );
};
