"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Edit2,
  Loader2,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  loadRememberedEmail,
  saveRememberedEmail,
} from "@/lib/keepsakeStorage";
import {
  KeepsakeProject,
  countGeneratedIllustrations,
  ensureProjectSession,
} from "@/lib/keepsakeTypes";

interface SessionSaveCardProps {
  project: KeepsakeProject;
  variant?: "inline" | "compact" | "modal";
  headline?: string;
  description?: string;
  onEmailSaved: (email: string, emailed: boolean, savedAt: string) => void;
  onDismiss?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SessionSaveCard: React.FC<SessionSaveCardProps> = ({
  project,
  variant = "inline",
  headline,
  description,
  onEmailSaved,
  onDismiss,
}) => {
  const normalized = ensureProjectSession(project);
  const session = normalized.session!;
  const sessionCode = session.sessionCode;

  const [emailInput, setEmailInput] = useState(
    () => session.email || loadRememberedEmail()
  );
  const [editingEmail, setEditingEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailedFlag, setEmailedFlag] = useState(false);
  const [copied, setCopied] = useState(false);

  const isEditing = !session.email || editingEmail;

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

  const handleCopyLink = async () => {
    const link = getResumeUrl();
    if (!link || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.trim();
    if (!EMAIL_PATTERN.test(clean)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const progressDone =
      session.generationProgress?.done ?? countGeneratedIllustrations(project);
    const progressTotal = session.generationProgress?.total ?? 12;

    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionCode,
          projectId: project.id,
          email: clean,
          bookTitle: project.cast.bookTitle,
          occasion: project.occasion,
          currentStep: project.currentStep,
          progressDone,
          progressTotal,
          resumeUrl: getResumeUrl(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 400) {
          setErrorMsg(data?.error || "Could not save session email.");
          return;
        }
        const savedAt = new Date().toISOString();
        saveRememberedEmail(clean);
        setEmailedFlag(false);
        setEditingEmail(false);
        onEmailSaved(clean, false, savedAt);
        return;
      }

      const savedAt = data.savedAt || new Date().toISOString();
      const emailed = Boolean(data.emailed);
      saveRememberedEmail(clean);
      setEmailedFlag(emailed);
      setEditingEmail(false);
      onEmailSaved(clean, emailed, savedAt);
    } catch {
      // Fallback: still preserve email locally so user's work is tracked
      const savedAt = new Date().toISOString();
      saveRememberedEmail(clean);
      setEmailedFlag(false);
      setEditingEmail(false);
      onEmailSaved(clean, false, savedAt);
    } finally {
      setSubmitting(false);
    }
  };

  const lastSavedText = session.lastSavedAt
    ? new Date(session.lastSavedAt).toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  const hasCloudJob = Boolean(
    session.asyncJob?.mode === "server_workflow" && session.asyncJob?.jobId
  );

  const defaultHeadline = session.email
    ? "Your session is saved"
    : "Save your work & resume anytime";
  const defaultDescription = session.email
    ? emailedFlag
      ? `Saved & emailed your resume link to ${session.email}.`
      : hasCloudJob
        ? `Saved to ${session.email} (Session ${sessionCode}). Your illustrations continue painting in the cloud — copy your link to resume on any device.`
        : `Saved to ${session.email} on this browser (Session ${sessionCode}). Copy your resume link below to jump right back in.`
    : hasCloudJob
      ? "Enter your email so you can pick up your cloud-generated illustrations anytime — even if you close this tab or switch devices."
      : "Enter your email to keep track of this session so you never lose your photos, captions, or illustrations.";

  return (
    <div
      className={`bm-session-card is-${variant}`}
      aria-label="Session save and email capture"
    >
      <div className="bm-session-card-head">
        <div className="bm-session-badges">
          <span className="bm-session-code-pill">
            <ShieldCheck size={13} /> Session {sessionCode}
          </span>
          {lastSavedText && (
            <span className="bm-session-saved-time">
              Auto-saved {lastSavedText}
            </span>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            className="bm-icon-btn"
            aria-label="Dismiss save prompt"
            onClick={onDismiss}
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="bm-session-card-copy">
        <strong>{headline || defaultHeadline}</strong>
        <p>{description || defaultDescription}</p>
      </div>

      {isEditing ? (
        <form className="bm-session-form" onSubmit={handleSubmit}>
          <div className="bm-session-input-wrap">
            <Mail size={15} className="bm-session-mail-icon" />
            <input
              type="email"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="you@example.com"
              aria-label="Email address to save your session"
              disabled={submitting}
            />
          </div>
          <button
            type="submit"
            className="ks-btn ks-btn-primary ks-btn-xs"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 size={13} className="ks-spin" /> Saving...
              </>
            ) : (
              "Save My Session"
            )}
          </button>
          {editingEmail && session.email && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-xs"
              onClick={() => {
                setEditingEmail(false);
                setErrorMsg(null);
              }}
              disabled={submitting}
            >
              Cancel
            </button>
          )}
        </form>
      ) : (
        <div className="bm-session-saved-actions">
          <button
            type="button"
            className="ks-btn ks-btn-secondary ks-btn-xs"
            onClick={handleCopyLink}
          >
            {copied ? (
              <>
                <Check size={13} /> Copied Resume Link
              </>
            ) : (
              <>
                <Copy size={13} /> Copy Resume Link
              </>
            )}
          </button>
          <button
            type="button"
            className="ks-btn ks-btn-ghost ks-btn-xs"
            onClick={() => {
              setEmailInput(session.email || "");
              setEditingEmail(true);
            }}
          >
            <Edit2 size={12} /> Edit email
          </button>
        </div>
      )}

      {errorMsg && <p className="bm-session-error">{errorMsg}</p>}
    </div>
  );
};
