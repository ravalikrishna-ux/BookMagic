"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Wand2,
} from "lucide-react";
import { getDpiBadge } from "@/lib/keepsakeStorage";
import {
  ActInput,
  KeepsakeProject,
  LocalMediaAsset,
  getIllustrationTheme,
  getKeepsakeTheme,
  getOccasionSpec,
} from "@/lib/keepsakeTypes";
import { UseLocalWhisperResult } from "@/lib/useLocalWhisper";

interface MilestoneActStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  whisper: UseLocalWhisperResult;
  returnToPreviewAfterAct?: boolean;
  onSelectAct: (actNum: 1 | 2 | 3 | 4 | 5) => void;
  onUpdateAct: (
    actNum: 1 | 2 | 3 | 4 | 5,
    patch: Partial<ActInput>
  ) => void;
  onAddPhotos: (actNum: 1 | 2 | 3 | 4 | 5, files: FileList) => Promise<void>;
  onRemovePhoto: (actNum: 1 | 2 | 3 | 4 | 5, assetId: string) => void;
  onMovePhoto: (
    actNum: 1 | 2 | 3 | 4 | 5,
    index: number,
    direction: -1 | 1
  ) => void;
  onBackToCast: () => void;
  onFinishActs: () => void;
  onReturnToPreview?: () => void;
}

export const MilestoneActStep: React.FC<MilestoneActStepProps> = ({
  project,
  mediaMeta,
  previewUrls,
  whisper,
  returnToPreviewAfterAct,
  onSelectAct,
  onUpdateAct,
  onAddPhotos,
  onRemovePhoto,
  onMovePhoto,
  onBackToCast,
  onFinishActs,
  onReturnToPreview,
}) => {
  const spec = getOccasionSpec(project.occasion);
  const theme = getKeepsakeTheme(project.cast.themeId);
  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const activeActNum = project.activeAct;
  const actSpec = spec.acts[activeActNum - 1];
  const act = project.acts[activeActNum - 1];

  const [pathTab, setPathTab] = useState<"primary" | "skip">(
    act.status === "skipped_placeholder" ? "skip" : "primary"
  );
  const [tapMode, setTapMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      await onAddPhotos(activeActNum, files);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleVoiceResult = (text: string) => {
    if (!text.trim()) return;
    const combined = act.rawTranscript.trim()
      ? `${act.rawTranscript.trim()} ${text.trim()}`
      : text.trim();
    onUpdateAct(activeActNum, {
      rawTranscript: combined,
      inputMode: "voice",
      status: "complete",
    });
  };

  const handleHoldStart = async () => {
    if (tapMode) return;
    await whisper.startRecording(handleVoiceResult);
  };

  const handleHoldEnd = () => {
    if (tapMode) return;
    whisper.stopRecording();
  };

  const handleTapToggle = async () => {
    if (!tapMode) return;
    if (whisper.isRecording) {
      whisper.stopRecording();
    } else {
      await whisper.startRecording(handleVoiceResult);
    }
  };

  const toggleChip = (chip: string) => {
    const exists = act.selectedChips.includes(chip);
    const next = exists
      ? act.selectedChips.filter((c) => c !== chip)
      : [...act.selectedChips, chip];
    onUpdateAct(activeActNum, {
      selectedChips: next,
      inputMode: act.rawTranscript.trim() ? "mixed" : "madlibs",
      status: act.photoIds.length > 0 ? "complete" : "skipped_placeholder",
    });
  };

  const updateMadLib = (key: string, value: string) => {
    onUpdateAct(activeActNum, {
      madLibsValues: { ...act.madLibsValues, [key]: value },
      inputMode: act.rawTranscript.trim() ? "mixed" : "madlibs",
      status: act.photoIds.length > 0 ? "complete" : "skipped_placeholder",
    });
  };

  const handleSkipAct = () => {
    setPathTab("skip");
    onUpdateAct(activeActNum, {
      status: "skipped_placeholder",
      inputMode: "madlibs",
    });
  };

  const goNext = () => {
    if (returnToPreviewAfterAct && onReturnToPreview) {
      onReturnToPreview();
      return;
    }
    if (activeActNum < 5) {
      const nextNum = (activeActNum + 1) as 1 | 2 | 3 | 4 | 5;
      onSelectAct(nextNum);
      setPathTab(
        project.acts[nextNum - 1].status === "skipped_placeholder"
          ? "skip"
          : "primary"
      );
    } else {
      onFinishActs();
    }
  };

  const goPrev = () => {
    if (activeActNum > 1) {
      const prevNum = (activeActNum - 1) as 1 | 2 | 3 | 4 | 5;
      onSelectAct(prevNum);
    } else {
      onBackToCast();
    }
  };

  return (
    <div className="ks-step ks-act-step">
      {/* 5-Act Milestone Progress Bar */}
      <div className="ks-act-stepper">
        {spec.acts.map((a) => {
          const item = project.acts[a.actNumber - 1];
          const isCurrent = a.actNumber === activeActNum;
          const hasPhotos = item.photoIds.length > 0;
          const hasMemory =
            item.rawTranscript.trim().length > 0 ||
            item.selectedChips.length > 0 ||
            Object.values(item.madLibsValues).some((v) => v.trim().length > 0);
          return (
            <button
              key={a.actNumber}
              type="button"
              className={`ks-act-pill ${isCurrent ? "is-current" : ""} ${
                hasPhotos && hasMemory
                  ? "is-done"
                  : item.status === "skipped_placeholder"
                    ? "is-skipped"
                    : ""
              }`}
              onClick={() => onSelectAct(a.actNumber)}
            >
              <span className="ks-act-num">
                {hasPhotos && hasMemory ? <Check size={12} /> : a.actNumber}
              </span>
              <span className="ks-act-pill-label">{a.title}</span>
            </button>
          );
        })}
      </div>

      {returnToPreviewAfterAct && onReturnToPreview && (
        <div className="ks-return-bar">
          <span>
            Adding photos to <strong>Act {activeActNum}: {actSpec.title}</strong>
          </span>
          <button
            type="button"
            className="ks-btn ks-btn-primary"
            onClick={onReturnToPreview}
          >
            Save &amp; Return to Spread Preview <ArrowRight size={14} />
          </button>
        </div>
      )}

      <div className="ks-act-header">
        <div>
          <span className="ks-kicker">
            Act {activeActNum} of 5 &middot; {actSpec.subtitle}
          </span>
          <h2>{actSpec.title}</h2>
        </div>

        <div className="ks-path-toggle" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={pathTab === "primary"}
            className={pathTab === "primary" ? "is-active" : ""}
            onClick={() => setPathTab("primary")}
          >
            <Camera size={14} /> Photos + Voice
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pathTab === "skip"}
            className={pathTab === "skip" ? "is-active" : ""}
            onClick={handleSkipAct}
          >
            <Wand2 size={14} /> Skip / Mad-Libs
          </button>
        </div>
      </div>

      {pathTab === "primary" ? (
        <div className="ks-act-columns">
          {/* Primary Left: 1-4 Inspiration Photos Picker */}
          <div className="ks-card">
            <div className="ks-card-head">
              <div>
                <h3>1. Add 1&ndash;4 Inspiration Photos</h3>
                <p className="ks-muted">
                  {actSpec.photoHint} &mdash; used to inspire brand-new{" "}
                  <strong>{artTheme.name}</strong> illustrations.
                </p>
              </div>
              <span className="ks-count-badge">
                {act.photoIds.length} / 4 photos
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => handleFiles(e.target.files)}
            />

            <div className="ks-photo-grid">
              {act.photoIds.map((id, idx) => {
                const meta = mediaMeta[id];
                const url = previewUrls[id];
                const dpiBadge = meta ? getDpiBadge(meta.dpiAtFullBleed) : null;
                return (
                  <div key={id} className="ks-photo-tile">
                    <div className="ks-photo-thumb">
                      {url ? (
                        <img src={url} alt={meta?.fileName || "Uploaded inspiration"} />
                      ) : (
                        <div className="ks-photo-loading">Loading...</div>
                      )}
                      {idx === 0 && (
                        <span className="ks-hero-tag">Main Inspiration</span>
                      )}
                      <button
                        type="button"
                        className="ks-photo-remove"
                        title="Remove photo"
                        onClick={() => onRemovePhoto(activeActNum, id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="ks-photo-meta">
                      {dpiBadge && (
                        <span className={`ks-dpi-badge tone-${dpiBadge.tone}`}>
                          {dpiBadge.tone === "warn" && <AlertTriangle size={11} />}
                          {dpiBadge.label}
                        </span>
                      )}
                      <div className="ks-photo-reorder">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMovePhoto(activeActNum, idx, -1)}
                          title="Move earlier"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === act.photoIds.length - 1}
                          onClick={() => onMovePhoto(activeActNum, idx, 1)}
                          title="Move later"
                        >
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {act.photoIds.length < 4 && (
                <button
                  type="button"
                  className="ks-photo-dropzone"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? (
                    <Loader2 size={22} className="ks-spin" />
                  ) : (
                    <ImagePlus size={22} />
                  )}
                  <strong>
                    {act.photoIds.length === 0
                      ? "Add Inspiration Photos"
                      : "Add Another Reference"}
                  </strong>
                  <span>Reimagined in {artTheme.name} style</span>
                </button>
              )}
            </div>

            {act.photoIds.length === 0 && (
              <button
                type="button"
                className="ks-text-link"
                onClick={handleSkipAct}
              >
                Don&apos;t have photos handy? Use a styled placeholder for now &rarr;
              </button>
            )}
          </div>

          {/* Primary Right: Hold-to-Record Local Whisper */}
          <div className="ks-card ks-voice-panel">
            <div className="ks-card-head">
              <div>
                <h3>2. Record Your Memory (Local Whisper)</h3>
                <p className="ks-prompt-quote">&ldquo;{actSpec.voicePrompt}&rdquo;</p>
              </div>
            </div>

            <div className="ks-recorder-box">
              <div className="ks-waveform" aria-hidden="true">
                {whisper.waveform.map((amp, i) => (
                  <span
                    key={i}
                    className={`ks-wave-bar ${whisper.isRecording ? "is-live" : ""}`}
                    style={{ height: `${Math.round(amp * 44)}px` }}
                  />
                ))}
              </div>

              <button
                type="button"
                className={`ks-record-btn ${whisper.isRecording ? "is-recording" : ""}`}
                onMouseDown={handleHoldStart}
                onMouseUp={handleHoldEnd}
                onMouseLeave={() => {
                  if (!tapMode && whisper.isRecording) handleHoldEnd();
                }}
                onTouchStart={(e) => {
                  if (!tapMode) {
                    e.preventDefault();
                    handleHoldStart();
                  }
                }}
                onTouchEnd={(e) => {
                  if (!tapMode) {
                    e.preventDefault();
                    handleHoldEnd();
                  }
                }}
                onClick={handleTapToggle}
                disabled={whisper.status === "transcribing"}
              >
                {whisper.status === "transcribing" ? (
                  <>
                    <Loader2 size={20} className="ks-spin" />
                    <span>Transcribing locally...</span>
                  </>
                ) : whisper.isRecording ? (
                  <>
                    <Square size={18} />
                    <span>
                      {tapMode ? "Tap to Stop" : "Release to Transcribe"} (
                      {whisper.elapsedSec}s / 90s)
                    </span>
                  </>
                ) : (
                  <>
                    <Mic size={20} />
                    <span>
                      {tapMode ? "Tap to Start Recording" : "Hold to Record Voice"}
                    </span>
                  </>
                )}
              </button>

              <div className="ks-recorder-meta">
                <label className="ks-toggle-inline">
                  <input
                    type="checkbox"
                    checked={tapMode}
                    onChange={(e) => setTapMode(e.target.checked)}
                  />
                  <span>One-handed tap-to-toggle mode</span>
                </label>
                <span className="ks-muted">
                  {whisper.device === "webgpu"
                    ? "Local Whisper (WebGPU)"
                    : whisper.device === "wasm"
                      ? "Local Whisper (WASM)"
                      : "Runs 100% in browser"}
                </span>
              </div>

              {whisper.error && (
                <div className="ks-inline-alert">
                  <AlertTriangle size={14} /> {whisper.error}
                </div>
              )}
            </div>

            <label className="ks-field" style={{ marginTop: 14 }}>
              <span>Transcript (editable — fix names or add a detail)</span>
              <textarea
                rows={4}
                value={act.rawTranscript}
                placeholder="Your local Whisper transcript will appear here — or type directly..."
                onChange={(e) =>
                  onUpdateAct(activeActNum, {
                    rawTranscript: e.target.value,
                    inputMode: "voice",
                    status:
                      act.photoIds.length > 0 ? "complete" : "skipped_placeholder",
                  })
                }
              />
            </label>

            <div className="ks-quick-chips-mini">
              <span className="ks-muted">Optional quick chips:</span>
              <div className="ks-chip-row">
                {actSpec.quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className={`ks-chip ${act.selectedChips.includes(chip) ? "is-active" : ""}`}
                    onClick={() => toggleChip(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Skip Path: Styled Placeholder + Mad-Libs Fill-in-the-Blank + Quick Chips */
        <div className="ks-act-columns">
          <div className="ks-card">
            <h3>Styled Keepsake Placeholder</h3>
            <p className="ks-muted">
              We&apos;ll insert an editorial photo frame for now. You can tap it in Step 5
              anytime to drop in photos — or print it as a physical Polaroid tip-in page.
            </p>
            <div
              className="ks-placeholder-preview"
              style={{
                background: theme.surfaceHex,
                borderColor: theme.accentHex,
                color: theme.inkHex,
              }}
            >
              <div className="ks-placeholder-inner">
                <Camera size={24} style={{ color: theme.accentHex }} />
                <strong>{actSpec.placeholderLabel}</strong>
                <span>Tap in Spread Preview to add 2&ndash;4 photos later</span>
              </div>
            </div>
            <button
              type="button"
              className="ks-btn ks-btn-ghost"
              style={{ marginTop: 12 }}
              onClick={() => setPathTab("primary")}
            >
              <ImagePlus size={14} /> Actually, add photos now
            </button>
          </div>

          <div className="ks-card">
            <h3>Quick Fill-in-the-Blank (15 Seconds)</h3>
            <p className="ks-muted">
              Perfect for a quiet room next to a sleeping baby. Fill any blanks and tap chips below.
            </p>

            <div className="ks-madlibs-box">
              {actSpec.madLibParts.map((part, idx) => {
                if (typeof part === "string") {
                  return <span key={idx}>{part}</span>;
                }
                return (
                  <input
                    key={part.key}
                    type="text"
                    className="ks-madlib-input"
                    value={act.madLibsValues[part.key] || ""}
                    placeholder={part.placeholder}
                    onChange={(e) => updateMadLib(part.key, e.target.value)}
                  />
                );
              })}
            </div>

            <div style={{ marginTop: 16 }}>
              <span className="ks-kicker">Tap Quick Chips to Personalize</span>
              <div className="ks-chip-row" style={{ marginTop: 8 }}>
                {actSpec.quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className={`ks-chip ${act.selectedChips.includes(chip) ? "is-active" : ""}`}
                    onClick={() => toggleChip(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="ks-step-footer">
        <button type="button" className="ks-btn ks-btn-ghost" onClick={goPrev}>
          <ArrowLeft size={15} />{" "}
          {activeActNum === 1 ? "Back to Cast" : `Act ${activeActNum - 1}`}
        </button>

        <div className="ks-footer-right">
          {pathTab === "primary" && act.photoIds.length === 0 && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost"
              onClick={handleSkipAct}
            >
              Skip Photos for Now
            </button>
          )}
          <button
            type="button"
            className="ks-btn ks-btn-primary ks-btn-lg"
            onClick={goNext}
          >
            {returnToPreviewAfterAct ? (
              <>
                Update Spread &amp; Return <ArrowRight size={16} />
              </>
            ) : activeActNum < 5 ? (
              <>
                Next: Act {activeActNum + 1} <ArrowRight size={16} />
              </>
            ) : (
              <>
                <Sparkles size={16} /> Assemble 28-Page Book
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
