"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  PauseCircle,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { AsyncSlotKey } from "@/lib/jobTypes";
import {
  KeepsakeProject,
  LocalMediaAsset,
  getIllustrationTheme,
} from "@/lib/keepsakeTypes";
import { AsyncJobUiState } from "@/lib/useAsyncBookGenerator";
import { SessionSaveCard } from "./SessionSaveCard";

interface StoryAssemblyStepProps {
  project: KeepsakeProject;
  mediaMeta?: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  jobState: AsyncJobUiState;
  getFallbackSlotUrl?: (
    assetId?: string | null,
    slotKey?: AsyncSlotKey
  ) => string | undefined;
  onBrowsePreview: () => void;
  onRetryFailed: (onlyKeys?: AsyncSlotKey[]) => void;
  onStartMissing?: () => void;
  onSaveSessionEmail: (email: string, emailed: boolean, savedAt: string) => void;
  onDismissEmailPrompt: () => void;
  onPauseAndExit?: () => void;
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const StoryAssemblyStep: React.FC<StoryAssemblyStepProps> = ({
  project,
  mediaMeta,
  previewUrls,
  jobState,
  getFallbackSlotUrl,
  onBrowsePreview,
  onRetryFailed,
  onStartMissing,
  onSaveSessionEmail,
  onDismissEmailPrompt,
  onPauseAndExit,
}) => {
  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const [showSaveCard, setShowSaveCard] = useState(
    Boolean(project.session?.email)
  );

  const isRunning =
    jobState.status === "queued" ||
    jobState.status === "polishing" ||
    jobState.status === "illustrating" ||
    jobState.status === "recovering";

  const isDone = jobState.status === "completed";
  const hasAnyMissing =
    jobState.slots.length > 0
      ? jobState.doneCount < 12
      : true;

  const progressPct =
    jobState.slots.length > 0 ? jobState.progressPct : 100;

  return (
    <div className="ks-step ks-assembly-step">
      <div className="ks-assembly-card ks-assembly-card-wide">
        <div className="ks-assembly-icon">
          {isDone ? (
            <CheckCircle2 size={38} />
          ) : isRunning ? (
            <Loader2 size={38} className="ks-spin" />
          ) : (
            <Sparkles size={36} />
          )}
        </div>
        <span className="ks-kicker">
          Illustrating Your Book &middot; {artTheme.name}
        </span>
        <h2>Creating &ldquo;{project.cast.bookTitle}&rdquo;</h2>
        <p className="ks-muted">
          {jobState.stageMessage ||
            `Painting your 28-page ${artTheme.name} storybook — you can preview and edit pages anytime.`}
        </p>

        {/* Always-visible overall progress bar across every stage */}
        <div className="ks-progress-wrap" role="status" aria-live="polite">
          <div
            className="ks-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
          >
            <div
              className="ks-progress-fill"
              style={{ width: `${Math.max(5, progressPct)}%` }}
            />
          </div>
          <div className="ks-progress-meta">
            <span className="ks-progress-label">
              {jobState.status === "polishing"
                ? `Polishing your story & scene direction (${progressPct}%)`
                : isDone
                  ? `All 12 / 12 illustrations complete (100%)`
                  : `${jobState.doneCount} / 12 illustrations painted (${progressPct}%)`}
            </span>
            <span className="ks-elapsed-pill">
              <Clock size={12} /> Elapsed {formatElapsed(jobState.elapsedSec)}
            </span>
          </div>
        </div>

        {/* 12-slot live grid */}
        {jobState.slots.length > 0 && (
          <div className="ks-slot-progress-grid" aria-label="Illustration slots">
            {jobState.slots.map((slot) => {
              const cloudFallback =
                slot.status === "done"
                  ? getFallbackSlotUrl?.(slot.assetId, slot.key)
                  : undefined;
              const thumbUrl =
                slot.previewUrl ||
                (slot.assetId
                  ? previewUrls[slot.assetId] ||
                    mediaMeta?.[slot.assetId]?.remoteAssetUrl
                  : undefined) ||
                cloudFallback;
              return (
                <div
                  key={slot.key}
                  className={`ks-slot-tile is-${slot.status}`}
                  title={slot.error || slot.label}
                >
                  <div className="ks-slot-tile-media">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={slot.label}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (
                            cloudFallback &&
                            img.dataset.fallbackTried !== "1" &&
                            img.src !== cloudFallback
                          ) {
                            img.dataset.fallbackTried = "1";
                            img.src = cloudFallback;
                          }
                        }}
                      />
                    ) : slot.status === "generating" ||
                      slot.status === "retrying" ? (
                      <Loader2 size={18} className="ks-spin" />
                    ) : slot.status === "failed" ? (
                      <div className="ks-slot-tile-fail-inner">
                        <AlertTriangle size={15} />
                        {slot.error && (
                          <span
                            style={{
                              fontSize: "0.62rem",
                              lineHeight: 1.15,
                              padding: "0 4px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                            }}
                          >
                            {slot.error.slice(0, 60)}
                          </span>
                        )}
                        <button
                          type="button"
                          className="ks-slot-tile-retry"
                          onClick={() => onRetryFailed([slot.key])}
                        >
                          Retry
                        </button>
                      </div>
                    ) : (
                      <Wand2 size={14} />
                    )}
                  </div>
                  <span className="ks-slot-tile-label">{slot.label}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Primary zero-wait studio actions */}
        <div className="ks-assembly-actions">
          <button
            type="button"
            className="ks-btn ks-btn-primary"
            onClick={onBrowsePreview}
          >
            {isRunning
              ? "Preview & Edit Your Book"
              : "Open Book Preview"}{" "}
            <ArrowRight size={14} />
          </button>

          {jobState.failedCount > 0 && jobState.generatingCount === 0 && (
            <button
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={() => onRetryFailed()}
            >
              <RefreshCw size={13} /> Retry {jobState.failedCount} Failed
            </button>
          )}

          {!isRunning &&
            jobState.status === "idle" &&
            hasAnyMissing &&
            onStartMissing && (
              <button
                type="button"
                className="ks-btn ks-btn-secondary ks-btn-xs"
                onClick={onStartMissing}
              >
                <Wand2 size={13} /> Paint Remaining Art
              </button>
            )}

          {onPauseAndExit && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-xs"
              onClick={onPauseAndExit}
            >
              <PauseCircle size={13} /> Save &amp; Continue Later
            </button>
          )}
        </div>

        {/* Collapsible Session Save Card */}
        {(!project.session?.emailPromptDismissed ||
          Boolean(project.session?.email)) && (
          <div style={{ marginTop: 16 }}>
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-xs"
              aria-expanded={showSaveCard}
              onClick={() => setShowSaveCard((v) => !v)}
            >
              <Mail size={13} />{" "}
              {project.session?.email
                ? `Resume link saved (${project.session.email})`
                : showSaveCard
                  ? "Hide save & email link"
                  : "Save or email a resume link"}
            </button>

            {showSaveCard && (
              <div style={{ marginTop: 12, textAlign: "left" }}>
                <SessionSaveCard
                  project={project}
                  variant="inline"
                  headline={
                    project.session?.email
                      ? "Session saved — return anytime"
                      : "Want to save your work & pick up later?"
                  }
                  onEmailSaved={onSaveSessionEmail}
                  onDismiss={
                    project.session?.email
                      ? undefined
                      : () => {
                          setShowSaveCard(false);
                          onDismissEmailPrompt();
                        }
                  }
                />
              </div>
            )}
          </div>
        )}

        {jobState.warningNote && (
          <div
            className="ks-inline-alert"
            style={{ marginTop: 14, textAlign: "left" }}
          >
            <AlertTriangle size={15} />
            <span>{jobState.warningNote}</span>
          </div>
        )}
      </div>
    </div>
  );
};
