"use client";

import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import {
  ActInput,
  KeepsakeProject,
  LocalMediaAsset,
  getIllustrationTheme,
  getOccasionSpec,
  isVacationOccasion,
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
  previewUrls,
  whisper,
  returnToPreviewAfterAct,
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

  const memoryPhotos = project.memoryPhotos || [];
  const childName = project.cast.childName.trim() || "your child";
  const destination = project.cast.tripDestination?.trim() || "your trip";
  const momName = project.cast.recipientName.trim() || "Mom";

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
  // PATH 2: MEMORY IMPRINT BOOK (Photo-First: Pick Photos -> Add Captions)
  // =========================================================================
  if (isMemoryBook) {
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
            {memoryPhotos.length} / 10 photos selected
          </span>
        </div>

        <div className="bm-form-header">
          <span className="bm-step-eyebrow">
            Step 2 of 4 &middot; Photos &amp; Captions
          </span>
          <h1>Pick your photos from {destination}</h1>
          <p>
            Select 4–10 favorite photos at once. Next, AI will transform each
            photo into a <strong>{artTheme.name}</strong> storybook illustration
            paired with your caption so {childName} never forgets it.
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

        {memoryPhotos.length < 10 && (
          <div
            className={`bm-dropzone ${dragOver ? "is-dragover" : ""} ${
              memoryPhotos.length > 0 ? "is-compact" : ""
            }`}
            role="button"
            tabIndex={0}
            onClick={() => memoryInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                memoryInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleMemoryFiles(e.dataTransfer.files);
            }}
          >
            <div className="bm-dropzone-icon">
              {uploading ? (
                <Loader2 size={24} className="ks-spin" />
              ) : (
                <Upload size={24} />
              )}
            </div>
            <div className="bm-dropzone-copy">
              <strong>
                {uploading
                  ? "Preparing your photos..."
                  : memoryPhotos.length === 0
                    ? "Select or drop photos from your trip"
                    : "Add more photos to your book"}
              </strong>
              <span>
                Pick up to {10 - memoryPhotos.length} more &middot; JPG, PNG, or
                HEIC &middot; Select multiple at once
              </span>
            </div>
            <span className="ks-btn ks-btn-secondary">
              <ImagePlus size={15} /> Choose Photos
            </span>
          </div>
        )}

        {/* Photo + Caption Cards */}
        {memoryPhotos.length > 0 && (
          <div className="bm-photo-cards-grid">
            {memoryPhotos.map((item, idx) => {
              const url = previewUrls[item.assetId];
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
                      <Wand2 size={11} /> AI &rarr; {artTheme.name}
                    </span>
                  </div>

                  <div className="bm-photo-card-caption">
                    <label htmlFor={`caption-${item.id}`} className="sr-only">
                      Caption for Memory {idx + 1}
                    </label>
                    <textarea
                      id={`caption-${item.id}`}
                      rows={2}
                      value={item.caption}
                      placeholder={`Add a caption… e.g. "${idea}"`}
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
            className="ks-btn ks-btn-primary ks-btn-lg"
            onClick={
              returnToPreviewAfterAct && onReturnToPreview
                ? onReturnToPreview
                : onFinishActs
            }
          >
            <Wand2 size={16} />
            {memoryPhotos.length > 0
              ? `Illustrate ${memoryPhotos.length} ${
                  memoryPhotos.length === 1 ? "Photo" : "Photos"
                } & Build Book`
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
