"use client";

import React, { useState } from "react";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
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
  onOpenStudio?: () => void;
  onRetryFailed: () => void;
  onOpenSaveModal: () => void;
  onDismiss: () => void;
}

export const AsyncStudioDock: React.FC<AsyncStudioDockProps> = ({
  jobState,
  project,
  mediaMeta,
  previewUrls,
  getFallbackSlotUrl,
  onJumpToSlot,
  onRetryFailed,
  onOpenSaveModal,
  onDismiss,
}) => {
  const [expanded, setExpanded] = useState(false);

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
      } ${expanded ? "is-expanded" : ""}`}
      aria-label="Illustration status"
    >
      <div className="ks-async-dock-top">
        <div className="ks-async-dock-main">
          <span className="ks-async-dock-status-icon" aria-hidden="true">
            {isDone ? (
              <CheckCircle2 size={15} className="ks-text-sage" />
            ) : isRunning ? (
              <Loader2 size={15} className="ks-spin" />
            ) : (
              <Clock size={14} />
            )}
          </span>
          <strong className="ks-async-dock-heading">
            {jobState.stageMessage}
          </strong>
          <div className="ks-async-dock-inline-progress">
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
              {jobState.doneCount}/12
            </span>
          </div>
        </div>

        <div className="ks-async-dock-controls">
          {isRunning && !project.session?.email && (
            <button
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={onOpenSaveModal}
            >
              <Mail size={12} /> Save link
            </button>
          )}
          {hasFailures && (
            <button
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={onRetryFailed}
            >
              <RefreshCw size={12} /> Retry
            </button>
          )}
          <button
            type="button"
            className="ks-btn ks-btn-ghost ks-btn-xs"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <>
                Hide <ChevronUp size={13} />
              </>
            ) : (
              <>
                Pages <ChevronDown size={13} />
              </>
            )}
          </button>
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

      {/* Collapsible 12-tile jump strip */}
      {expanded && (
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
      )}

      {jobState.warningNote && (
        <p className="ks-async-dock-warn">{jobState.warningNote}</p>
      )}
    </section>
  );
};
