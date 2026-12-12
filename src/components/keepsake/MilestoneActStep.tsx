"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  ActInput,
  KeepsakeProject,
  LocalMediaAsset,
  getIllustrationTheme,
  getOccasionSpec,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";
import {
  formatPhotoDateBadge,
  formatTripDateRange,
  summarizeTripStops,
} from "@/lib/photoMetadata";
import { UseLocalWhisperResult } from "@/lib/useLocalWhisper";
import { SessionSaveCard } from "./SessionSaveCard";

export interface PhotoUploadProgress {
  active: boolean;
  phase: "reading" | "geocoding" | "done";
  processed: number;
  total: number;
  currentFileName: string;
  succeeded: number;
  skipped: { fileName: string; reason: string }[];
}

const MAX_MEMORY_PHOTOS = 24;

interface MilestoneActStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  whisper: UseLocalWhisperResult;
  returnToPreviewAfterAct?: boolean;
  uploadProgress?: PhotoUploadProgress | null;
  onCancelUpload?: () => void;
  onDismissUploadSummary?: () => void;
  onSortMemoryPhotosByTimeline?: () => void;
  onSaveSessionEmail?: (
    email: string,
    emailed: boolean,
    savedAt: string
  ) => void;
  onDismissEmailPrompt?: () => void;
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
  onAddMemoryPhotos?: (files: FileList) => Promise<void>;
  onUpdateMemoryCaption?: (id: string, caption: string) => void;
  onRemoveMemoryPhoto?: (id: string) => void;
  onMoveMemoryPhoto?: (index: number, direction: -1 | 1) => void;
  onBackToCast: () => void;
  onFinishActs: () => void;
  onReturnToPreview?: () => void;
}

const MEMORY_CAPTION_IDEAS = [
  "The moment we arrived and your eyes lit up!",
  "Your favorite snack of the entire trip.",
  "You couldn't stop giggling here.",
  "Holding hands while we explored together.",
  "Our favorite view — seeing it through your eyes.",
  "So tired from a big day of adventures!",
  "A funny little detail you noticed right away.",
  "Right before bedtime, still talking about the day.",
  "The magic moment we never want you to forget.",
  "Until we go back together someday.",
];

const MOM_MOMENTS: {
  actNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  prompt: string;
  placeholder: string;
  starters: string[];
}[] = [
  {
    actNumber: 1,
    title: "Where Our Story Began",
    prompt: "How we met, or a favorite memory from our early days together.",
    placeholder:
      "e.g. From our very first coffee date, I knew you were the one I wanted to do life with.",
    starters: [
      "From our very first laugh together, everything felt different.",
      "I still remember the exact moment I knew I was falling for you.",
    ],
  },
  {
    actNumber: 2,
    title: "What I Adore About You",
    prompt: "The little things about Mom that make your whole family smile.",
    placeholder:
      "e.g. You somehow make every ordinary morning feel warm, calm, and full of love.",
    starters: [
      "Your laugh can turn any hard day around in two seconds.",
      "You notice all the tiny details nobody else sees.",
    ],
  },
  {
    actNumber: 3,
    title: "Watching You Be Mom",
    prompt: "A moment watching her with your child that melted your heart.",
    placeholder:
      "e.g. Watching you read bedtime stories and kiss away every worry is my favorite sight in the world.",
    starters: [
      "Watching you hold our little one made me fall in love with you all over again.",
      "You are the safest, warmest place in the world for our family.",
    ],
  },
  {
    actNumber: 4,
    title: "Our Everyday Magic",
    prompt: "A favorite family ritual, weekend habit, or inside joke.",
    placeholder:
      "e.g. Sunday morning pancakes in pajamas, kitchen dancing, and our bedtime giggles.",
    starters: [
      "Sunday mornings in pajamas with music playing in the kitchen.",
      "The quiet moments after bedtime when we finally catch our breath together.",
    ],
  },
  {
    actNumber: 5,
    title: "My Promise to You",
    prompt: "A closing note to thank her and look ahead to your next chapters.",
    placeholder:
      "e.g. Thank you for being the heart of our home. Here's to a lifetime more adventures together.",
    starters: [
      "Thank you for everything you pour into us every single day. We love you endlessly.",
      "No matter how many years pass, I'd choose you all over again.",
    ],
  },
];

export const MilestoneActStep: React.FC<MilestoneActStepProps> = ({
  project,
  mediaMeta,
  previewUrls,
  whisper,
  returnToPreviewAfterAct,
  uploadProgress,
  onCancelUpload,
  onDismissUploadSummary,
  onSortMemoryPhotosByTimeline,
  onSaveSessionEmail,
  onDismissEmailPrompt,
  onUpdateAct,
  onAddPhotos,
  onRemovePhoto,
  onAddMemoryPhotos,
  onUpdateMemoryCaption,
  onRemoveMemoryPhoto,
  onMoveMemoryPhoto,
  onBackToCast,
  onFinishActs,
  onReturnToPreview,
}) => {
  const isMemoryBook = isVacationOccasion(project.occasion);
  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const spec = getOccasionSpec(project.occasion);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [recordingAct, setRecordingAct] = useState<number | null>(null);

  const memoryInputRef = useRef<HTMLInputElement | null>(null);
  const momInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const memoryPhotos = useMemo(
    () => project.memoryPhotos || [],
    [project.memoryPhotos]
  );
  const destination = project.cast.tripDestination?.trim() || "your trip";
  const momName = project.cast.recipientName.trim() || "Mom";

  const isBusyUploading = uploading || Boolean(uploadProgress?.active);

  const tripTimelineInfo = useMemo(() => {
    const timestamps = memoryPhotos
      .map((p) => mediaMeta[p.assetId]?.capturedAt)
      .filter((t): t is string => Boolean(t))
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

    const earliestIso = timestamps[0] || null;
    const dateRange = formatTripDateRange(timestamps);
    const stops = summarizeTripStops(memoryPhotos, mediaMeta);
    const gpsCount = memoryPhotos.filter((p) =>
      Boolean(mediaMeta[p.assetId]?.gps)
    ).length;

    return { earliestIso, dateRange, stops, gpsCount, hasTimestamps: timestamps.length > 0 };
  }, [memoryPhotos, mediaMeta]);

  const handleMemoryFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !onAddMemoryPhotos) return;
    setUploading(true);
    try {
      await onAddMemoryPhotos(files);
    } finally {
      setUploading(false);
      if (memoryInputRef.current) memoryInputRef.current.value = "";
    }
  };

  const handleMomActFile = async (
    actNum: 1 | 2 | 3 | 4 | 5,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      await onAddPhotos(actNum, files);
    } finally {
      setUploading(false);
      const ref = momInputRefs.current[actNum];
      if (ref) ref.value = "";
    }
  };

  const toggleDictation = async (actNum: 1 | 2 | 3 | 4 | 5) => {
    if (whisper.isRecording && recordingAct === actNum) {
      whisper.stopRecording();
      setRecordingAct(null);
      return;
    }
    setRecordingAct(actNum);
    await whisper.startRecording((text) => {
      if (!text.trim()) return;
      const current = project.acts[actNum - 1].rawTranscript.trim();
      onUpdateAct(actNum, {
        rawTranscript: current ? `${current} ${text.trim()}` : text.trim(),
        inputMode: "voice",
        status: "complete",
      });
      setRecordingAct(null);
    });
  };

  // =========================================================================
  // PATH 2: MEMORY IMPRINT BOOK (Photo-First: Timeline + GPS -> Custom Art)
  // =========================================================================
  if (isMemoryBook) {
    const uploadPct =
      uploadProgress && uploadProgress.total > 0
        ? Math.round((uploadProgress.processed / uploadProgress.total) * 100)
        : 0;

    return (
      <div className="bm-photos-step">
        <div className="bm-step-back-row">
          <button
            type="button"
            className="ks-btn ks-btn-ghost"
            onClick={
              returnToPreviewAfterAct && onReturnToPreview
                ? onReturnToPreview
                : onBackToCast
            }
          >
            <ArrowLeft size={15} />{" "}
            {returnToPreviewAfterAct ? "Back to Preview" : "Back to Details"}
          </button>
          <span className="bm-pill-count">
            {memoryPhotos.length} / {MAX_MEMORY_PHOTOS} photos selected
          </span>
        </div>

        <div className="bm-form-header">
          <span className="bm-step-eyebrow">
            Step 2 of 4 &middot; Photos, Timeline &amp; Places
          </span>
          <h1>Drop your photos from {destination}</h1>
          <p>
            Select up to {MAX_MEMORY_PHOTOS} photos at once. We automatically
            read each photo&apos;s <strong>timeline &amp; GPS location</strong>{" "}
            to map your trip, weave a cohesive story, and paint custom{" "}
            <strong>{artTheme.name}</strong> illustrations inspired by your
            photos.
          </p>
        </div>

        {/* Multi-photo Drag & Drop Upload Zone */}
        <input
          ref={memoryInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => handleMemoryFiles(e.target.files)}
        />

        {memoryPhotos.length < MAX_MEMORY_PHOTOS && (
          <div
            className={`bm-dropzone ${dragOver ? "is-dragover" : ""} ${
              memoryPhotos.length > 0 ? "is-compact" : ""
            } ${isBusyUploading ? "is-busy" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isBusyUploading) memoryInputRef.current?.click();
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !isBusyUploading) {
                e.preventDefault();
                memoryInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isBusyUploading) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (!isBusyUploading) handleMemoryFiles(e.dataTransfer.files);
            }}
          >
            <div className="bm-dropzone-icon">
              {isBusyUploading ? (
                <Loader2 size={24} className="ks-spin" />
              ) : (
                <Upload size={24} />
              )}
            </div>
            <div className="bm-dropzone-copy">
              <strong>
                {isBusyUploading
                  ? uploadProgress?.phase === "geocoding"
                    ? "Pinpointing GPS locations from your photos..."
                    : `Processing photo ${Math.min(
                        (uploadProgress?.processed ?? 0) + 1,
                        uploadProgress?.total ?? 1
                      )} of ${uploadProgress?.total ?? 1}...`
                  : memoryPhotos.length === 0
                    ? "Select or drop photos from your trip"
                    : "Add more photos to your book"}
              </strong>
              <span>
                {isBusyUploading
                  ? uploadProgress?.currentFileName || "Reading timeline & GPS signals..."
                  : `Pick up to ${
                      MAX_MEMORY_PHOTOS - memoryPhotos.length
                    } more · JPG, PNG, WEBP · Auto-reads timeline & GPS`}
              </span>
            </div>
            {!isBusyUploading && (
              <span className="ks-btn ks-btn-secondary">
                <ImagePlus size={15} /> Choose Photos
              </span>
            )}
          </div>
        )}

        {/* Live Upload Progress Bar & Skipped-File Notice */}
        {uploadProgress && (uploadProgress.active || uploadProgress.skipped.length > 0) && (
          <div
            className={`bm-upload-progress-card ${
              uploadProgress.active ? "is-active" : "is-complete"
            }`}
            role="status"
            aria-live="polite"
          >
            <div className="bm-upload-progress-head">
              <div className="bm-upload-progress-title">
                {uploadProgress.active ? (
                  <Loader2 size={16} className="ks-spin" />
                ) : uploadProgress.skipped.length > 0 ? (
                  <AlertTriangle size={16} />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                <strong>
                  {uploadProgress.active
                    ? uploadProgress.phase === "geocoding"
                      ? "Mapping your trip locations from GPS signals..."
                      : `Uploading & reading EXIF metadata (${uploadProgress.processed} / ${uploadProgress.total} · ${uploadPct}%)`
                    : `Added ${uploadProgress.succeeded} ${
                        uploadProgress.succeeded === 1 ? "photo" : "photos"
                      }${
                        uploadProgress.skipped.length > 0
                          ? ` · ${uploadProgress.skipped.length} skipped`
                          : ""
                      }`}
                </strong>
              </div>
              {uploadProgress.active ? (
                <button
                  type="button"
                  className="ks-btn ks-btn-ghost ks-btn-xs"
                  onClick={onCancelUpload}
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  className="bm-icon-btn"
                  aria-label="Dismiss notice"
                  onClick={onDismissUploadSummary}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {uploadProgress.active && (
              <>
                <div className="ks-progress-track">
                  <div
                    className="ks-progress-fill"
                    style={{
                      width: `${
                        uploadProgress.phase === "geocoding"
                          ? 95
                          : Math.max(6, uploadPct)
                      }%`,
                    }}
                  />
                </div>
                <div className="bm-upload-progress-sub">
                  <span>{uploadProgress.currentFileName}</span>
                  <span>
                    {uploadProgress.succeeded} ready
                    {uploadProgress.skipped.length > 0
                      ? ` · ${uploadProgress.skipped.length} skipped`
                      : ""}
                  </span>
                </div>
              </>
            )}

            {uploadProgress.skipped.length > 0 && (
              <div className="bm-upload-skipped-list">
                {uploadProgress.skipped.slice(0, 4).map((s, idx) => (
                  <div key={`${s.fileName}-${idx}`} className="bm-upload-skipped-item">
                    <strong>{s.fileName}</strong>: {s.reason}
                  </div>
                ))}
                {uploadProgress.skipped.length > 4 && (
                  <div className="bm-upload-skipped-item">
                    + {uploadProgress.skipped.length - 4} more skipped
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Detected Trip Timeline & GPS Locations Summary Bar */}
        {memoryPhotos.length > 0 &&
          (tripTimelineInfo.dateRange || tripTimelineInfo.stops.length > 0) && (
            <div className="bm-timeline-summary">
              <div className="bm-timeline-summary-head">
                <div className="bm-timeline-meta-chips">
                  {tripTimelineInfo.dateRange && (
                    <span className="bm-signal-pill">
                      <Calendar size={13} /> {tripTimelineInfo.dateRange}
                    </span>
                  )}
                  {tripTimelineInfo.stops.length > 0 ? (
                    <span className="bm-signal-pill is-location">
                      <MapPin size={13} /> {tripTimelineInfo.stops.length}{" "}
                      {tripTimelineInfo.stops.length === 1
                        ? "location detected"
                        : "locations detected"}
                    </span>
                  ) : tripTimelineInfo.gpsCount > 0 ? (
                    <span className="bm-signal-pill is-location">
                      <MapPin size={13} /> {tripTimelineInfo.gpsCount} GPS-tagged{" "}
                      {tripTimelineInfo.gpsCount === 1 ? "photo" : "photos"}
                    </span>
                  ) : null}
                </div>
                {tripTimelineInfo.hasTimestamps && onSortMemoryPhotosByTimeline && (
                  <button
                    type="button"
                    className="ks-btn ks-btn-ghost ks-btn-xs"
                    onClick={onSortMemoryPhotosByTimeline}
                  >
                    <Clock size={13} /> Sort by Timeline
                  </button>
                )}
              </div>

              {tripTimelineInfo.stops.length > 0 && (
                <div className="bm-stops-trail" aria-label="Detected trip route">
                  {tripTimelineInfo.stops.map((stop, sIdx) => (
                    <React.Fragment key={`${stop}-${sIdx}`}>
                      <span className="bm-stop-chip">
                        <MapPin size={11} /> {stop}
                      </span>
                      {sIdx < tripTimelineInfo.stops.length - 1 && (
                        <span className="bm-stop-arrow" aria-hidden="true">
                          &rarr;
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          )}

        {/* Photo + Caption Cards */}
        {memoryPhotos.length > 0 && (
          <div className="bm-photo-cards-grid">
            {memoryPhotos.map((item, idx) => {
              const url = previewUrls[item.assetId];
              const meta = mediaMeta[item.assetId];
              const dateBadge = formatPhotoDateBadge(
                meta?.capturedAt,
                tripTimelineInfo.earliestIso
              );
              const locationBadge =
                meta?.locationName ||
                (meta?.gps
                  ? `${meta.gps.lat.toFixed(2)}, ${meta.gps.lng.toFixed(2)}`
                  : "");
              const idea =
                MEMORY_CAPTION_IDEAS[idx % MEMORY_CAPTION_IDEAS.length];

              return (
                <div key={item.id} className="bm-photo-card">
                  <div className="bm-photo-card-top">
                    <span className="bm-photo-page-badge">
                      Memory {idx + 1}
                    </span>
                    <div className="bm-photo-card-actions">
                      <button
                        type="button"
                        className="bm-icon-btn"
                        disabled={idx === 0}
                        title="Move earlier"
                        aria-label="Move photo earlier"
                        onClick={() => onMoveMemoryPhoto?.(idx, -1)}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        className="bm-icon-btn"
                        disabled={idx === memoryPhotos.length - 1}
                        title="Move later"
                        aria-label="Move photo later"
                        onClick={() => onMoveMemoryPhoto?.(idx, 1)}
                      >
                        <ChevronRight size={14} />
                      </button>
                      <button
                        type="button"
                        className="bm-icon-btn is-danger"
                        title="Remove photo"
                        aria-label="Remove photo"
                        onClick={() => onRemoveMemoryPhoto?.(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="bm-photo-card-thumb">
                    {url ? (
                      <img src={url} alt={`Trip memory ${idx + 1}`} />
                    ) : (
                      <div className="bm-photo-placeholder">Loading…</div>
                    )}
                    <span className="bm-ai-transform-tag">
                      <Wand2 size={11} /> Custom {artTheme.name} Art
                    </span>
                  </div>

                  {(dateBadge || locationBadge) && (
                    <div className="bm-photo-signals-row">
                      {dateBadge && (
                        <span className="bm-photo-signal" title="Captured time">
                          <Clock size={11} /> {dateBadge}
                        </span>
                      )}
                      {locationBadge && (
                        <span
                          className="bm-photo-signal is-loc"
                          title={locationBadge}
                        >
                          <MapPin size={11} /> {locationBadge}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="bm-photo-card-caption">
                    <label htmlFor={`caption-${item.id}`} className="sr-only">
                      Caption for Memory {idx + 1}
                    </label>
                    <textarea
                      id={`caption-${item.id}`}
                      rows={2}
                      value={item.caption}
                      placeholder={`Optional note… e.g. "${idea}"`}
                      onChange={(e) =>
                        onUpdateMemoryCaption?.(item.id, e.target.value)
                      }
                    />
                    {!item.caption.trim() && (
                      <button
                        type="button"
                        className="bm-idea-btn"
                        onClick={() => onUpdateMemoryCaption?.(item.id, idea)}
                      >
                        <Sparkles size={12} /> Use idea: &ldquo;{idea}&rdquo;
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {memoryPhotos.length >= 3 &&
          onSaveSessionEmail &&
          !project.session?.email &&
          !project.session?.emailPromptDismissed && (
            <div style={{ marginBottom: 20 }}>
              <SessionSaveCard
                project={project}
                variant="compact"
                headline="Save your photos & captions to your session"
                description="Want to enter an email to save your progress? You can return to this exact draft anytime."
                onEmailSaved={onSaveSessionEmail}
                onDismiss={onDismissEmailPrompt}
              />
            </div>
          )}

        <div className="bm-step-cta-bar is-split">
          <button
            type="button"
            className="ks-btn ks-btn-ghost"
            onClick={onBackToCast}
          >
            <ArrowLeft size={15} /> Back
          </button>

          <button
            id="generate-memory-book-btn"
            type="button"
            disabled={isBusyUploading}
            className="ks-btn ks-btn-primary ks-btn-lg"
            onClick={
              returnToPreviewAfterAct && onReturnToPreview
                ? onReturnToPreview
                : onFinishActs
            }
          >
            <Wand2 size={16} />
            {isBusyUploading
              ? "Finishing Photo Upload..."
              : memoryPhotos.length > 0
                ? `Weave Story & Paint Custom ${artTheme.name} Book`
                : "Build Preview Book"}{" "}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PATH 1: GIFT FOR MOM (Simplified 5 Moments List — Photo + Short Caption)
  // =========================================================================
  const filledMoments = project.acts.filter(
    (a) => a.photoIds.length > 0 || a.rawTranscript.trim().length > 0
  ).length;

  return (
    <div className="bm-photos-step">
      <div className="bm-step-back-row">
        <button
          type="button"
          className="ks-btn ks-btn-ghost"
          onClick={
            returnToPreviewAfterAct && onReturnToPreview
              ? onReturnToPreview
              : onBackToCast
          }
        >
          <ArrowLeft size={15} />{" "}
          {returnToPreviewAfterAct ? "Back to Preview" : "Back to Details"}
        </button>
        <span className="bm-pill-count">{filledMoments} / 5 moments filled</span>
      </div>

      <div className="bm-form-header">
        <span className="bm-step-eyebrow">
          Step 2 of 4 &middot; 5 Moments for {momName}
        </span>
        <h1>Add photos &amp; short notes for {momName}</h1>
        <p>
          For each chapter, drop a favorite photo and write 1–2 sentences (or
          tap a starter line). AI will illustrate each chapter in{" "}
          <strong>{artTheme.name}</strong> style.
        </p>
      </div>

      <div className="bm-moments-list">
        {MOM_MOMENTS.map((moment, idx) => {
          const act = project.acts[idx];
          const primaryPhotoId = act.photoIds[0] || null;
          const photoUrl = primaryPhotoId ? previewUrls[primaryPhotoId] : null;
          const isRec = whisper.isRecording && recordingAct === moment.actNumber;

          return (
            <div key={moment.actNumber} className="bm-moment-card">
              {/* Left: Simple Square Photo Slot */}
              <div className="bm-moment-photo-col">
                <input
                  ref={(el) => {
                    momInputRefs.current[moment.actNumber] = el;
                  }}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) =>
                    handleMomActFile(moment.actNumber, e.target.files)
                  }
                />

                {photoUrl && primaryPhotoId ? (
                  <div className="bm-moment-photo-preview">
                    <img src={photoUrl} alt={moment.title} />
                    <div className="bm-moment-photo-overlay">
                      <button
                        type="button"
                        className="bm-chip-overlay-btn"
                        onClick={() =>
                          momInputRefs.current[moment.actNumber]?.click()
                        }
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        className="bm-chip-overlay-btn is-danger"
                        aria-label="Remove photo"
                        onClick={() =>
                          onRemovePhoto(moment.actNumber, primaryPhotoId)
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="bm-moment-photo-empty"
                    onClick={() =>
                      momInputRefs.current[moment.actNumber]?.click()
                    }
                  >
                    <ImagePlus size={20} />
                    <strong>Add Photo</strong>
                    <span>Optional</span>
                  </button>
                )}
              </div>

              {/* Right: Prompt + Caption + Quick Starters */}
              <div className="bm-moment-body">
                <div className="bm-moment-head">
                  <div>
                    <span className="bm-moment-num">
                      Chapter {moment.actNumber}
                    </span>
                    <h3>{moment.title}</h3>
                    <p>{moment.prompt}</p>
                  </div>
                  <button
                    type="button"
                    className={`bm-mic-btn ${isRec ? "is-recording" : ""}`}
                    title={isRec ? "Stop dictation" : "Dictate with voice"}
                    aria-label={isRec ? "Stop dictation" : "Dictate with voice"}
                    onClick={() => toggleDictation(moment.actNumber)}
                  >
                    {isRec ? <Square size={14} /> : <Mic size={14} />}
                    <span>{isRec ? "Stop" : "Voice"}</span>
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={act.rawTranscript}
                  placeholder={moment.placeholder}
                  onChange={(e) =>
                    onUpdateAct(moment.actNumber, {
                      chapterTitle: moment.title,
                      rawTranscript: e.target.value,
                      inputMode: "voice",
                      status: e.target.value.trim() ? "complete" : "empty",
                    })
                  }
                />

                <div className="bm-starter-row">
                  {moment.starters.map((line) => (
                    <button
                      key={line}
                      type="button"
                      className="bm-idea-btn"
                      onClick={() =>
                        onUpdateAct(moment.actNumber, {
                          chapterTitle: moment.title,
                          rawTranscript: act.rawTranscript.trim()
                            ? `${act.rawTranscript.trim()} ${line}`
                            : line,
                          inputMode: "madlibs",
                          status: "complete",
                        })
                      }
                    >
                      <Sparkles size={11} /> {line}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filledMoments >= 2 &&
        onSaveSessionEmail &&
        !project.session?.email &&
        !project.session?.emailPromptDismissed && (
          <div style={{ marginBottom: 20 }}>
            <SessionSaveCard
              project={project}
              variant="compact"
              headline="Save Mom's book progress to your session"
              description="Want to enter an email to save your progress? You can pick up right where you left off anytime."
              onEmailSaved={onSaveSessionEmail}
              onDismiss={onDismissEmailPrompt}
            />
          </div>
        )}

      <div className="bm-step-cta-bar is-split">
        <button
          type="button"
          className="ks-btn ks-btn-ghost"
          onClick={onBackToCast}
        >
          <ArrowLeft size={15} /> Back
        </button>

        <button
          id="generate-mom-book-btn"
          type="button"
          className="ks-btn ks-btn-primary ks-btn-lg"
          onClick={
            returnToPreviewAfterAct && onReturnToPreview
              ? onReturnToPreview
              : onFinishActs
          }
        >
          <Wand2 size={16} /> Illustrate &amp; Build {momName}&apos;s Book{" "}
          <ArrowRight size={16} />
        </button>
      </div>
      {/* Keep spec reference clean */}
      <span hidden>{spec.badge}</span>
    </div>
  );
};
