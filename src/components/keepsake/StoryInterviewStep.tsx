"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  ImagePlus,
  Loader2,
  MessageCircleHeart,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { ARTIST_AVATAR_SRC, ARTIST_NAME } from "@/lib/artistPersona";
import {
  CastMetadata,
  GeneratedStoryArc,
  ILLUSTRATION_THEMES,
  IllustrationThemeId,
  KeepsakeProject,
  LocalMediaAsset,
  OccasionId,
  StoryArcActPlan,
  StoryInterviewState,
  VoiceStyle,
  createInitialInterviewState,
  getIllustrationTheme,
  getKeepsakeTheme,
  getOccasionSpec,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";
import type { PhotoUploadProgress } from "./MilestoneActStep";

interface StoryInterviewStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  artistChatOpen: boolean;
  isBuildingArc: boolean;
  arcError: string | null;
  uploadProgress?: PhotoUploadProgress | null;
  onUpdateInterview: (
    updater: (prev: StoryInterviewState) => StoryInterviewState,
    castAndOccasionSync?: {
      occasion?: OccasionId;
      castPatch?: Partial<CastMetadata>;
    }
  ) => void;
  onUpdateCast: (patch: Partial<CastMetadata>) => void;
  onAddMemoryPhotos: (files: FileList) => Promise<void>;
  onRemoveMemoryPhoto: (id: string) => void;
  onBuildStoryArc: (revisionInstruction?: string) => Promise<void> | void;
  onApproveStoryArcAndIllustrate: (arc: GeneratedStoryArc) => void;
  onOpenArtistChat: () => void;
  onSwitchToForm: () => void;
  onBackHome: () => void;
}

const ARC_EDIT_SUGGESTIONS = [
  "Remove my glasses",
  "Switch to rhyme",
  "Make it warmer",
];

function dedupeStrings(items: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = typeof item === "string" ? item.trim() : "";
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function formatVoiceLabel(voiceStyle: VoiceStyle): string {
  if (voiceStyle === "gentle_rhyme") return "Bedtime Rhyme";
  if (voiceStyle === "conversational") return "Playful";
  return "Warm & Heartfelt";
}

export const StoryInterviewStep: React.FC<StoryInterviewStepProps> = ({
  project,
  previewUrls,
  artistChatOpen,
  isBuildingArc,
  arcError,
  uploadProgress,
  onUpdateInterview,
  onUpdateCast,
  onAddMemoryPhotos,
  onRemoveMemoryPhoto,
  onBuildStoryArc,
  onApproveStoryArcAndIllustrate,
  onOpenArtistChat,
  onSwitchToForm,
  onBackHome,
}) => {
  const interview = useMemo(
    () =>
      project.interview ||
      createInitialInterviewState(project.occasion, project.cast),
    [project.interview, project.occasion, project.cast]
  );

  const [activeTab, setActiveTab] = useState<"blueprint" | "arc">(
    interview.storyArc ? "arc" : "blueprint"
  );
  const [newDirectiveText, setNewDirectiveText] = useState("");
  const [arcRevisionInput, setArcRevisionInput] = useState("");
  const [showBriefExtras, setShowBriefExtras] = useState(false);
  const [showArcExtras, setShowArcExtras] = useState(false);
  const [expandedEditActs, setExpandedEditActs] = useState<
    Record<number, boolean>
  >({});
  const [expandedSceneActs, setExpandedSceneActs] = useState<
    Record<number, boolean>
  >({});
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hadOutlineRef = useRef(Boolean(interview.storyArc));

  useEffect(() => {
    const hasNow = Boolean(interview.storyArc);
    if (hasNow && !hadOutlineRef.current) {
      setActiveTab("arc");
    } else if (!hasNow && hadOutlineRef.current) {
      setActiveTab("blueprint");
    }
    hadOutlineRef.current = hasNow;
  }, [interview.storyArc]);

  const memoryPhotos = useMemo(
    () => project.memoryPhotos || [],
    [project.memoryPhotos]
  );

  const activeOccasion = interview.extractedProfile.occasion || project.occasion;
  const isMemoryBook = isVacationOccasion(activeOccasion);
  const occasionSpec = getOccasionSpec(activeOccasion);
  const activePaper = getKeepsakeTheme(project.cast.themeId);
  const activeArtTheme = getIllustrationTheme(
    project.cast.illustrationThemeId ||
      interview.extractedProfile.illustrationThemeId
  );

  const combinedDirectives = useMemo(
    () =>
      dedupeStrings([
        ...(project.cast.visualDirectives || []),
        ...(interview.extractedProfile.visualDirectives || []),
      ]),
    [project.cast.visualDirectives, interview.extractedProfile.visualDirectives]
  );

  const userMessagesCount = interview.messages.filter(
    (m) => m.role === "user"
  ).length;
  const hasCastDetails = Boolean(
    project.cast.recipientName.trim() ||
      project.cast.childName.trim() ||
      project.cast.creatorName.trim() ||
      interview.extractedProfile.recipientName?.trim() ||
      interview.extractedProfile.childName?.trim() ||
      interview.extractedProfile.creatorName?.trim() ||
      interview.extractedProfile.travelBuddy?.trim()
  );
  const canBuildArc =
    Boolean(interview.readyToBuildArc) ||
    userMessagesCount >= 2 ||
    (interview.extractedProfile.keyMemories?.length || 0) > 0 ||
    hasCastDetails ||
    memoryPhotos.length > 0;

  const handleUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await onAddMemoryPhotos(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddVisualDirective = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    const next = dedupeStrings([...combinedDirectives, clean]);
    onUpdateInterview(
      (prev) => ({
        ...prev,
        extractedProfile: {
          ...prev.extractedProfile,
          visualDirectives: next,
        },
      }),
      { castPatch: { visualDirectives: next } }
    );
    setNewDirectiveText("");
  };

  const handleRemoveVisualDirective = (directive: string) => {
    const next = combinedDirectives.filter(
      (d) => d.toLowerCase() !== directive.toLowerCase()
    );
    onUpdateInterview(
      (prev) => ({
        ...prev,
        extractedProfile: {
          ...prev.extractedProfile,
          visualDirectives: next,
        },
      }),
      { castPatch: { visualDirectives: next } }
    );
  };

  const handlePatchStoryArc = (patch: Partial<GeneratedStoryArc>) => {
    onUpdateInterview((prev) => {
      if (!prev.storyArc) return prev;
      return {
        ...prev,
        storyArc: { ...prev.storyArc, ...patch },
      };
    });
  };

  const handlePatchArcAct = (
    actNumber: 1 | 2 | 3 | 4 | 5,
    patch: Partial<StoryArcActPlan>
  ) => {
    onUpdateInterview((prev) => {
      if (!prev.storyArc) return prev;
      const nextActs = prev.storyArc.acts.map((a) =>
        a.actNumber === actNumber ? { ...a, ...patch } : a
      ) as GeneratedStoryArc["acts"];
      return {
        ...prev,
        storyArc: { ...prev.storyArc, acts: nextActs },
      };
    });
  };

  const handleRunRevision = async (rev?: string) => {
    const clean = (rev ?? arcRevisionInput).trim();
    await onBuildStoryArc(clean || undefined);
    if (rev === undefined && clean) setArcRevisionInput("");
  };

  const cleanChild = (
    project.cast.childName || interview.extractedProfile.childName || ""
  ).trim();
  const cleanRecipient = (
    project.cast.recipientName || interview.extractedProfile.recipientName || ""
  ).trim();
  const cleanCreator = (
    project.cast.creatorName || interview.extractedProfile.creatorName || ""
  ).trim();
  const cleanBuddy = (
    project.cast.travelBuddy || interview.extractedProfile.travelBuddy || ""
  ).trim();

  const starringNames = Array.from(
    new Set([cleanRecipient, cleanChild, cleanCreator, cleanBuddy].filter(Boolean))
  ).join(" · ");

  const firstUploadedPhotoUrl =
    memoryPhotos.length > 0 ? previewUrls[memoryPhotos[0].assetId] : undefined;
  const coverPreviewImg =
    firstUploadedPhotoUrl ||
    (isMemoryBook ? "/images/cover-adventure.jpg" : "/images/valentine/cover.jpg");

  const coverByline = isMemoryBook
    ? cleanChild && cleanCreator
      ? `Saved for ${cleanChild} by ${cleanCreator}`
      : cleanChild
        ? `A Keepsake Story for ${cleanChild}`
        : cleanCreator
          ? `A Keepsake Adventure by ${cleanCreator}`
          : "Personalized with your names & story"
    : cleanRecipient && cleanCreator
      ? `For ${cleanRecipient} · Love, ${cleanCreator}`
      : cleanRecipient
        ? `Crafted for ${cleanRecipient}`
        : cleanCreator
          ? `By ${cleanCreator}`
          : "Personalized with your names & story";

  return (
    <div
      className={`bm-chat-shell bm-studio-canvas ${
        artistChatOpen ? "has-floating-chat" : ""
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => void handleUploadPhotos(e.target.files)}
      />

      {/* Top Navigation & Stage Switcher */}
      <div className="bm-chat-topbar">
        <button
          type="button"
          className="ks-btn ks-btn-ghost ks-btn-xs"
          onClick={onBackHome}
        >
          <ArrowLeft size={14} /> Back
        </button>

        {interview.storyArc && (
          <div
            className="bm-chat-tabs"
            role="tablist"
            aria-label="Story studio views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "blueprint"}
              className={`bm-chat-tab ${
                activeTab === "blueprint" ? "is-active" : ""
              }`}
              onClick={() => setActiveTab("blueprint")}
            >
              <BookOpen size={14} /> 1. Book Blueprint
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "arc"}
              className={`bm-chat-tab ${activeTab === "arc" ? "is-active" : ""}`}
              onClick={() => setActiveTab("arc")}
            >
              <Sparkles size={14} /> 2. Story Outline
            </button>
          </div>
        )}

        <div className="bm-studio-topbar-right">
          {!artistChatOpen && (
            <button
              id="canvas-ask-maren-btn"
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={onOpenArtistChat}
            >
              <img
                src={ARTIST_AVATAR_SRC}
                alt=""
                className="bm-btn-mini-avatar"
              />
              Ask {ARTIST_NAME}
            </button>
          )}
          <button
            type="button"
            className="ks-btn ks-btn-ghost ks-btn-xs"
            onClick={onSwitchToForm}
          >
            Use quick form
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* VIEW 1: CALM LIVE BOOK BLUEPRINT CANVAS (reacts live as Maren chats)*/}
      {/* =================================================================== */}
      {(!interview.storyArc || activeTab === "blueprint") && (
        <div className="bm-blueprint-grid">
          {/* Left: Live 3D Hardcover Canvas */}
          <section
            className="bm-blueprint-cover-card"
            aria-label="Live Hardcover Canvas"
          >
            <div className="bm-blueprint-cover-head">
              <div>
                <span className="bm-step-eyebrow" style={{ marginBottom: 4 }}>
                  Live Book Canvas &middot; {occasionSpec.badge}
                </span>
                <h2>{project.cast.bookTitle || occasionSpec.title}</h2>
              </div>
              {!artistChatOpen && (
                <button
                  type="button"
                  className="ks-btn ks-btn-ghost ks-btn-xs"
                  onClick={onOpenArtistChat}
                >
                  <MessageCircleHeart size={14} /> Chat with {ARTIST_NAME}
                </button>
              )}
            </div>

            <div className="bm-blueprint-cover-stage">
              <div
                className="bm-live-book"
                style={{ background: activePaper.paperHex }}
              >
                <div className="bm-book-spine" />
                <img
                  src={coverPreviewImg}
                  alt="Book cover preview"
                  className="bm-live-book-img"
                />
                <div className="bm-live-book-overlay">
                  <span
                    className="bm-live-book-kicker"
                    style={{ background: activePaper.accentHex }}
                  >
                    {isMemoryBook
                      ? project.cast.tripDestination?.trim() || "Memory Imprint"
                      : project.cast.occasionLabel || occasionSpec.badge}
                  </span>
                  <div className="bm-live-book-text">
                    <h2>{project.cast.bookTitle || occasionSpec.title}</h2>
                    <p>
                      {project.cast.subtitle ||
                        "Personal details unfold here as we shape the story."}
                    </p>
                    <span className="bm-live-book-byline">{coverByline}</span>
                  </div>
                </div>
              </div>

              <div className="bm-live-meta" style={{ maxWidth: 320 }}>
                <div>
                  <strong>{activeArtTheme.name}</strong>
                  <span>Art Style</span>
                </div>
                <div>
                  <strong>8.5&quot; &times; 8.5&quot;</strong>
                  <span>Hardcover</span>
                </div>
                <div>
                  <strong>28 Pages</strong>
                  <span>Full Color</span>
                </div>
              </div>
            </div>
          </section>

          {/* Right: Structured Book Blueprint & Controls */}
          <aside
            className={`bm-chat-brief ${dragOver ? "is-drag-over" : ""}`}
            aria-label="Your Book Blueprint"
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files?.length) {
                void handleUploadPhotos(e.dataTransfer.files);
              }
            }}
          >
            <div className="bm-brief-head">
              <div>
                <span className="bm-step-eyebrow">Your Blueprint</span>
                <h3>{project.cast.bookTitle || occasionSpec.title}</h3>
              </div>
              <span className="bm-chat-pct-pill">
                {interview.progressPercent}% ready
              </span>
            </div>

            <div className="bm-brief-facts">
              <div className="bm-brief-fact">
                <span>Starring</span>
                <strong>{starringNames || `Tell ${ARTIST_NAME} who's in your book`}</strong>
              </div>
              {(project.cast.tripDestination ||
                interview.extractedProfile.tripDestination) && (
                <div className="bm-brief-fact">
                  <span>Setting</span>
                  <strong>
                    {project.cast.tripDestination ||
                      interview.extractedProfile.tripDestination}
                  </strong>
                </div>
              )}
            </div>

            {/* Photos */}
            <div className="bm-brief-block">
              <div className="bm-brief-row-head">
                <span className="bm-mini-label" style={{ marginBottom: 0 }}>
                  Photos ({memoryPhotos.length})
                </span>
                <button
                  type="button"
                  className="ks-btn ks-btn-ghost ks-btn-xs"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus size={13} /> Add Photos
                </button>
              </div>
              {uploadProgress && uploadProgress.active && (
                <span className="bm-brief-empty">
                  Importing {uploadProgress.processed}/{uploadProgress.total}{" "}
                  photos…
                </span>
              )}
              {memoryPhotos.length > 0 ? (
                <div className="bm-brief-photo-grid">
                  {memoryPhotos.slice(0, 8).map((item) => (
                    <div key={item.id} className="bm-brief-photo-item">
                      {previewUrls[item.assetId] && (
                        <img
                          src={previewUrls[item.assetId]}
                          alt="Uploaded memory"
                        />
                      )}
                      <button
                        type="button"
                        aria-label="Remove uploaded photo"
                        onClick={() => onRemoveMemoryPhoto(item.id)}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="bm-brief-empty">
                  Drop family photos here or on {ARTIST_NAME}&apos;s card anytime.
                </p>
              )}
            </div>

            {/* Active Visual Representation Notes */}
            {combinedDirectives.length > 0 && (
              <div className="bm-brief-block">
                <span className="bm-mini-label" style={{ marginBottom: 0 }}>
                  Visual Notes ({combinedDirectives.length})
                </span>
                <div className="bm-directive-list">
                  {combinedDirectives.map((dir) => (
                    <span key={dir} className="bm-directive-chip">
                      <span>{dir}</span>
                      <button
                        type="button"
                        aria-label={`Remove visual note ${dir}`}
                        onClick={() => handleRemoveVisualDirective(dir)}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Style & Memories Accordion */}
            <div className="bm-brief-accordion">
              <button
                type="button"
                className="bm-brief-accordion-trigger"
                aria-expanded={showBriefExtras}
                onClick={() => setShowBriefExtras((s) => !s)}
              >
                <span>
                  <strong>Customize style &amp; details</strong>
                  <small>
                    {activeArtTheme.name} &middot;{" "}
                    {formatVoiceLabel(project.cast.voiceStyle)}
                  </small>
                </span>
                {showBriefExtras ? (
                  <ChevronUp size={16} />
                ) : (
                  <ChevronDown size={16} />
                )}
              </button>

              {showBriefExtras && (
                <div className="bm-brief-accordion-body">
                  {/* Art Style */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">Illustration Style</span>
                    <div className="bm-brief-style-row">
                      {ILLUSTRATION_THEMES.slice(0, 6).map((art) => {
                        const active = activeArtTheme.id === art.id;
                        return (
                          <button
                            key={art.id}
                            type="button"
                            className={`bm-brief-style-pill ${
                              active ? "is-active" : ""
                            }`}
                            onClick={() =>
                              onUpdateCast({
                                illustrationThemeId:
                                  art.id as IllustrationThemeId,
                              })
                            }
                          >
                            <span
                              className="bm-inline-dot"
                              style={{ background: art.swatchColors[0] }}
                            />
                            {art.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Story Tone */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">Story Tone</span>
                    <div className="ks-chip-row">
                      {(
                        [
                          { id: "gentle_rhyme", label: "Bedtime Rhyme" },
                          { id: "warm_literary", label: "Warm & Heartfelt" },
                          { id: "conversational", label: "Playful" },
                        ] as { id: VoiceStyle; label: string }[]
                      ).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          className={`ks-chip ${
                            project.cast.voiceStyle === v.id ? "is-active" : ""
                          }`}
                          onClick={() => onUpdateCast({ voiceStyle: v.id })}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Captured Memories */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">
                      Captured Memories (
                      {interview.extractedProfile.keyMemories?.length || 0})
                    </span>
                    {interview.extractedProfile.keyMemories &&
                    interview.extractedProfile.keyMemories.length > 0 ? (
                      <ul className="bm-brief-memories">
                        {interview.extractedProfile.keyMemories.map(
                          (mem, idx) => (
                            <li key={`${mem}-${idx}`}>{mem}</li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="bm-brief-empty">
                        Memories shared with {ARTIST_NAME} collect here automatically.
                      </p>
                    )}
                  </div>

                  {/* Add Visual Note */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">Add Visual Note</span>
                    <form
                      className="bm-directive-add-row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddVisualDirective(newDirectiveText);
                      }}
                    >
                      <input
                        id="add-visual-directive-input"
                        type="text"
                        value={newDirectiveText}
                        placeholder="e.g. Remove my glasses"
                        onChange={(e) => setNewDirectiveText(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="ks-btn ks-btn-ghost ks-btn-xs"
                        disabled={!newDirectiveText.trim()}
                      >
                        <Plus size={13} /> Add
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>

            {arcError && (
              <div className="ks-inline-alert" style={{ marginTop: 10 }}>
                <AlertTriangle size={14} /> <span>{arcError}</span>
              </div>
            )}

            {/* Primary CTA */}
            <div className="bm-brief-cta">
              <button
                id="build-story-arc-btn"
                type="button"
                className={`ks-btn ks-btn-primary ks-btn-lg ${
                  interview.readyToBuildArc ? "is-ready-pulse" : ""
                }`}
                disabled={!canBuildArc || isBuildingArc}
                onClick={() => void onBuildStoryArc()}
              >
                {isBuildingArc ? (
                  <>
                    <Loader2 size={16} className="ks-spin" /> Sketching your
                    story...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />{" "}
                    {interview.storyArc
                      ? "Update Story Outline"
                      : "Create My Story"}
                  </>
                )}
              </button>
              {!canBuildArc && (
                <span className="bm-brief-hint">
                  Tell {ARTIST_NAME} who&apos;s in your book first to create your story.
                </span>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 2: CLEAN EDITORIAL STORY OUTLINE & CLICK-TO-EDIT CHAPTERS      */}
      {/* =================================================================== */}
      {activeTab === "arc" && interview.storyArc && (
        <div className="bm-arc-shell">
          <div className="bm-arc-banner">
            <div className="bm-arc-banner-meta">
              <span className="bm-step-eyebrow" style={{ marginBottom: 0 }}>
                Your 5-Chapter Story
              </span>
              {interview.storyArc.emotionalTheme && (
                <span className="bm-arc-theme-pill">
                  {interview.storyArc.emotionalTheme}
                </span>
              )}
            </div>

            <div className="bm-arc-title-grid">
              <label className="ks-field">
                <span>Book Title</span>
                <input
                  id="arc-book-title-input"
                  type="text"
                  value={interview.storyArc.bookTitle}
                  onChange={(e) => {
                    handlePatchStoryArc({ bookTitle: e.target.value });
                    onUpdateCast({ bookTitle: e.target.value });
                  }}
                />
              </label>
              <label className="ks-field">
                <span>Subtitle</span>
                <input
                  id="arc-book-subtitle-input"
                  type="text"
                  value={interview.storyArc.subtitle}
                  onChange={(e) => {
                    handlePatchStoryArc({ subtitle: e.target.value });
                    onUpdateCast({ subtitle: e.target.value });
                  }}
                />
              </label>
            </div>

            {interview.storyArc.arcSummary && (
              <p className="bm-arc-summary">{interview.storyArc.arcSummary}</p>
            )}

            {combinedDirectives.length > 0 && (
              <div className="bm-arc-inline-directives">
                <span className="bm-mini-label" style={{ marginBottom: 0 }}>
                  Visual notes:
                </span>
                <div className="bm-directive-list">
                  {combinedDirectives.map((dir) => (
                    <span key={dir} className="bm-directive-chip is-compact">
                      <span>{dir}</span>
                      <button
                        type="button"
                        aria-label={`Remove visual note ${dir}`}
                        onClick={() => handleRemoveVisualDirective(dir)}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              className="bm-arc-extras-toggle"
              aria-expanded={showArcExtras}
              onClick={() => setShowArcExtras((s) => !s)}
            >
              <span>Dedication &amp; visual notes</span>
              {showArcExtras ? (
                <ChevronUp size={15} />
              ) : (
                <ChevronDown size={15} />
              )}
            </button>

            {showArcExtras && (
              <div className="bm-arc-directives-box">
                <label className="ks-field">
                  <span>Dedication Note (Page 3)</span>
                  <textarea
                    rows={2}
                    value={interview.storyArc.dedicationNote}
                    onChange={(e) => {
                      handlePatchStoryArc({ dedicationNote: e.target.value });
                      onUpdateCast({ dedicationNote: e.target.value });
                    }}
                  />
                </label>

                <div style={{ marginTop: 10 }}>
                  <span className="bm-mini-label">Add Visual Note</span>
                  <form
                    className="bm-directive-add-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddVisualDirective(newDirectiveText);
                    }}
                  >
                    <input
                      type="text"
                      value={newDirectiveText}
                      placeholder="e.g. Remove my glasses"
                      onChange={(e) => setNewDirectiveText(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="ks-btn ks-btn-ghost ks-btn-xs"
                      disabled={!newDirectiveText.trim()}
                    >
                      <Plus size={13} /> Add
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>

          {/* Quick Revision Bar */}
          <div className="bm-arc-edit-bar">
            <div className="bm-arc-edit-head">
              <strong>
                <Wand2 size={15} /> Want to adjust the tone or details?
              </strong>
            </div>

            <form
              className="bm-arc-edit-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (arcRevisionInput.trim()) {
                  void handleRunRevision();
                }
              }}
            >
              <input
                id="arc-suggest-edit-input"
                type="text"
                value={arcRevisionInput}
                placeholder="e.g. Remove my glasses, make Chapter 3 funnier, switch to rhyme..."
                onChange={(e) => setArcRevisionInput(e.target.value)}
              />
              <button
                id="arc-apply-edit-btn"
                type="submit"
                className="ks-btn ks-btn-secondary"
                disabled={isBuildingArc || !arcRevisionInput.trim()}
              >
                {isBuildingArc ? (
                  <>
                    <Loader2 size={14} className="ks-spin" /> Updating...
                  </>
                ) : (
                  <>
                    <Sparkles size={14} /> Apply
                  </>
                )}
              </button>
            </form>

            <div className="ks-chip-row" style={{ marginTop: 10 }}>
              {ARC_EDIT_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="ks-chip"
                  disabled={isBuildingArc}
                  onClick={() => void handleRunRevision(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>

            {arcError && (
              <div className="ks-inline-alert" style={{ marginTop: 10 }}>
                <AlertTriangle size={14} /> <span>{arcError}</span>
              </div>
            )}
          </div>

          {/* 5 Readable Chapter Cards with Click-to-Edit */}
          <div className="bm-arc-acts-grid">
            {interview.storyArc.acts.map((act) => {
              const isEditing = Boolean(expandedEditActs[act.actNumber]);
              const showScenes = Boolean(expandedSceneActs[act.actNumber]);
              return (
                <article
                  key={act.actNumber}
                  className={`bm-arc-card ${isEditing ? "is-editing" : ""}`}
                >
                  <div className="bm-arc-card-head">
                    <span className="bm-arc-act-badge">
                      Chapter {act.actNumber} &middot; {act.arcRole}
                    </span>
                    <button
                      type="button"
                      className="ks-btn ks-btn-ghost ks-btn-xs"
                      onClick={() =>
                        setExpandedEditActs((prev) => ({
                          ...prev,
                          [act.actNumber]: !prev[act.actNumber],
                        }))
                      }
                    >
                      {isEditing ? (
                        <>
                          <Check size={13} /> Done
                        </>
                      ) : (
                        <>
                          <Edit3 size={13} /> Edit
                        </>
                      )}
                    </button>
                  </div>

                  {!isEditing ? (
                    <div className="bm-arc-read-body">
                      <h4>{act.chapterTitle}</h4>
                      <p>{act.polishedBeat1}</p>
                      <p>{act.polishedBeat2}</p>
                      {act.pullQuote && (
                        <blockquote className="bm-arc-quote">
                          {act.pullQuote}
                        </blockquote>
                      )}
                    </div>
                  ) : (
                    <div className="bm-arc-edit-fields">
                      <label className="ks-field">
                        <span>Chapter Title</span>
                        <input
                          type="text"
                          value={act.chapterTitle}
                          onChange={(e) =>
                            handlePatchArcAct(act.actNumber, {
                              chapterTitle: e.target.value,
                            })
                          }
                        />
                      </label>

                      <div className="bm-arc-beats-row">
                        <label className="ks-field">
                          <span>Opening Page</span>
                          <textarea
                            rows={4}
                            value={act.polishedBeat1}
                            onChange={(e) =>
                              handlePatchArcAct(act.actNumber, {
                                polishedBeat1: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="ks-field">
                          <span>Closing Page</span>
                          <textarea
                            rows={4}
                            value={act.polishedBeat2}
                            onChange={(e) =>
                              handlePatchArcAct(act.actNumber, {
                                polishedBeat2: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>

                      <label className="ks-field">
                        <span>Pull Quote</span>
                        <input
                          type="text"
                          value={act.pullQuote}
                          onChange={(e) =>
                            handlePatchArcAct(act.actNumber, {
                              pullQuote: e.target.value,
                            })
                          }
                        />
                      </label>

                      <div>
                        <button
                          type="button"
                          className="ks-btn ks-btn-ghost ks-btn-xs"
                          onClick={() =>
                            setExpandedSceneActs((prev) => ({
                              ...prev,
                              [act.actNumber]: !prev[act.actNumber],
                            }))
                          }
                        >
                          {showScenes ? (
                            <>
                              Hide Artwork Direction <ChevronUp size={13} />
                            </>
                          ) : (
                            <>
                              Artwork Direction <ChevronDown size={13} />
                            </>
                          )}
                        </button>
                      </div>

                      {showScenes && (
                        <div className="bm-arc-scene-prompts">
                          <label className="ks-field">
                            <span>Main Scene Direction</span>
                            <textarea
                              rows={2}
                              value={act.heroScenePrompt}
                              onChange={(e) =>
                                handlePatchArcAct(act.actNumber, {
                                  heroScenePrompt: e.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="ks-field">
                            <span>Companion Scene Direction</span>
                            <textarea
                              rows={2}
                              value={act.companionScenePrompt}
                              onChange={(e) =>
                                handlePatchArcAct(act.actNumber, {
                                  companionScenePrompt: e.target.value,
                                })
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Photo Strip */}
          <div className="bm-arc-photo-strip">
            <div>
              <strong>Inspiration Photos ({memoryPhotos.length})</strong>
              <p>
                Used to inspire your {activeArtTheme.name} illustrations.
              </p>
            </div>
            <div className="bm-arc-photo-actions">
              {memoryPhotos.slice(0, 6).map((m) =>
                previewUrls[m.assetId] ? (
                  <img
                    key={m.id}
                    src={previewUrls[m.assetId]}
                    alt="Inspiration photo"
                    className="bm-arc-mini-thumb"
                  />
                ) : null
              )}
              <button
                type="button"
                className="ks-btn ks-btn-secondary ks-btn-xs"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={14} /> Add Photos
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="bm-arc-footer">
            <button
              type="button"
              className="ks-btn ks-btn-ghost"
              onClick={() => setActiveTab("blueprint")}
            >
              <ArrowLeft size={15} /> Back to Blueprint
            </button>

            <button
              id="approve-arc-illustrate-btn"
              type="button"
              className="ks-btn ks-btn-primary ks-btn-lg"
              disabled={isBuildingArc}
              onClick={() =>
                onApproveStoryArcAndIllustrate(interview.storyArc!)
              }
            >
              <BookOpen size={16} /> Illustrate My Book{" "}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
