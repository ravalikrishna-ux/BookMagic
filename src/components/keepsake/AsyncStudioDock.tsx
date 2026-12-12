"use client";

import React from "react";
import {
  Camera,
  CheckCircle2,
  Clock,
  Cloud,
  LayoutGrid,
  Loader2,
  Mail,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { AsyncSlotKey } from "@/lib/jobTypes";
import { KeepsakeProject, LocalMediaAsset } from "@/lib/keepsakeTypes";
import { AsyncJobUiState } from "@/lib/useAsyncBookGenerator";

interface AsyncStudioDockProps {
  jobState: AsyncJobUiState;
  project: KeepsakeProject;
  mediaMeta?: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  getFallbackSlotUrl?: (
    assetId?: string | null,
    slotKey?: AsyncSlotKey
  ) => string | undefined;
  onJumpToSlot: (slotKey: AsyncSlotKey) => void;
  onOpenStudio: () => void;
  onRetryFailed: () => void;
  onOpenSaveModal: () => void;
  onDismiss: () => void;
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const AsyncStudioDock: React.FC<AsyncStudioDockProps> = ({
  jobState,
  project,
  mediaMeta,
  previewUrls,
  getFallbackSlotUrl,
  onJumpToSlot,
  onOpenStudio,
  onRetryFailed,
  onOpenSaveModal,
  onDismiss,
}) => {
  if (!jobState.active || jobState.bannerDismissed) {
    return null;
  }

  const isRunning =
    jobState.status === "queued" ||
    jobState.status === "polishing" ||
    jobState.status === "illustrating" ||
    jobState.status === "recovering";

  const isDone = jobState.status === "completed";
  const hasFailures = jobState.failedCount > 0 && jobState.generatingCount === 0;

  return (
    <section
      className={`ks-async-dock ${
        isDone ? "is-complete" : isRunning ? "is-running" : "is-partial"
      }`}
      aria-label="Live background illustration status"
    >
      <div className="ks-async-dock-top">
        <div className="ks-async-dock-title">
          <span className="ks-async-engine-pill">
            {jobState.mode === "server_workflow" ? (
              <>
                <Cloud size={13} /> Cloud Async &middot; Nano Banana 3
              </>
            ) : (
              <>
                <Sparkles size={13} /> Background Studio &middot; Nano Banana 3
              </>
            )}
          </span>
          <strong className="ks-async-dock-heading">
            {isDone ? (
              <>
                <CheckCircle2 size={15} className="ks-text-sage" />{" "}
                {jobState.stageMessage}
              </>
            ) : (
              <>
                {isRunning && <Loader2 size={15} className="ks-spin" />}{" "}
                {jobState.stageMessage}
              </>
            )}
          </strong>
          {isRunning && (
            <p className="ks-async-dock-sub">
              {jobState.mode === "server_workflow"
                ? "No need to wait — flip through spreads or edit text now, or save your resume link and close this tab anytime."
                : "No need to wait — illustrations paint in parallel while you browse and customize pages."}
            </p>
          )}
        </div>

        <div className="ks-async-dock-controls">
          {isRunning && (
            <span className="ks-elapsed-pill">
              <Clock size={12} /> {formatElapsed(jobState.elapsedSec)}
            </span>
          )}
          {!project.session?.email && (
            <button
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={onOpenSaveModal}
            >
              <Mail size={12} /> Save / Email Link
            </button>
          )}
          <button
            type="button"
            className="ks-btn ks-btn-ghost ks-btn-xs"
            onClick={onOpenStudio}
          >
            <LayoutGrid size={12} /> 12-Slot View
          </button>
          {hasFailures && (
            <button
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={onRetryFailed}
            >
              <RefreshCw size={12} /> Retry {jobState.failedCount} Failed
            </button>
          )}
          {!isRunning && (
            <button
              type="button"
              className="bm-icon-btn"
              aria-label="Dismiss status bar"
              onClick={onDismiss}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Live progress bar */}
      <div className="ks-async-dock-progress">
        <div
          className="ks-progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={jobState.progressPct}
        >
          <div
            className="ks-progress-fill"
            style={{ width: `${Math.max(4, jobState.progressPct)}%` }}
          />
        </div>
        <span className="ks-async-dock-pct">
          {jobState.doneCount}/12 ({jobState.progressPct}%)
        </span>
      </div>

      {/* Interactive 12-tile jump strip */}
      <div className="ks-async-dock-strip" aria-label="Jump to spread by slot">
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
            <button
              key={slot.key}
              type="button"
              className={`ks-async-mini-tile is-${slot.status}`}
              title={`${slot.label}${
                slot.status === "failed"
                  ? ` (${slot.error || "using photo fallback"} — click to open spread)`
                  : " (click to jump to spread)"
              }`}
              onClick={() => onJumpToSlot(slot.key)}
            >
              <span className="ks-async-mini-thumb">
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
                ) : slot.status === "generating" || slot.status === "retrying" ? (
                  <Loader2 size={13} className="ks-spin" />
                ) : slot.status === "failed" ? (
                  <Camera size={13} />
                ) : (
                  <Wand2 size={12} />
                )}
              </span>
              <span className="ks-async-mini-label">{slot.label}</span>
            </button>
          );
        })}
      </div>

      {jobState.warningNote && (
        <p className="ks-async-dock-warn">{jobState.warningNote}</p>
      )}
    </section>
  );
};
