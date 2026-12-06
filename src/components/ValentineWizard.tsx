"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Edit3,
  Feather,
  Heart,
  KeyRound,
  Library,
  Lock,
  Palette,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { ART_STYLES, MAX_NAME_LENGTH } from "@/lib/constants";
import { compressImageFile } from "@/lib/imageUtils";
import { PRIMARY_STORY_MODEL_LABEL } from "@/lib/models";
import { ValentineFormData } from "@/lib/types";
import {
  DEFAULT_VALENTINE_TITLE_ID,
  KeepsakeTitleOption,
  VALENTINE_ARRIVAL_OPTIONS,
  VALENTINE_CHARACTER_LOOKS,
  VALENTINE_HARD_CHAPTER_CHIPS,
  VALENTINE_INSPIRATION,
  VALENTINE_MEETING_CHIPS,
  VALENTINE_SIGNOFF_OPTIONS,
  VALENTINE_TITLE_OPTIONS,
  buildVerbatimPage11Text,
  resolveValentinePublishingMeta,
} from "@/lib/valentineStory";

interface ValentineWizardProps {
  data: ValentineFormData;
  step: number;
  onStepChange: (step: number) => void;
  onChange: (patch: Partial<ValentineFormData>) => void;
  onResetDraft: () => void;
  onGenerate: (useLiveAi: boolean) => void;
  onReadSample: () => void;
  onOpenBookshelf: () => void;
  savedCount: number;
  aiConnected: boolean;
  onOpenSettings: () => void;
  onOpenThemes?: () => void;
  error: string | null;
}

const TOTAL_STEPS = 9;

export const ValentineWizard: React.FC<ValentineWizardProps> = ({
  data,
  step,
  onStepChange,
  onChange,
  onResetDraft,
  onGenerate,
  onReadSample,
  onOpenBookshelf,
  savedCount,
  aiConnected,
  onOpenSettings,
  onOpenThemes,
  error,
}) => {
  const [localError, setLocalError] = useState<string | null>(null);
  const [showArtStyles, setShowArtStyles] = useState(false);
  const [showCustomTitleInput, setShowCustomTitleInput] = useState(
    data.bookTitlePresetId === "custom"
  );
  const [showPublishCustomizer, setShowPublishCustomizer] = useState(true);
  const coupleInputRef = useRef<HTMLInputElement>(null);
  const childInputRef = useRef<HTMLInputElement>(null);

  const safeStep = Math.max(1, Math.min(TOTAL_STEPS, step || 1));
  const pubMeta = useMemo(() => resolveValentinePublishingMeta(data), [data]);
  const livePage11Preview = useMemo(
    () => buildVerbatimPage11Text(data),
    [data]
  );

  const selectedPreset: KeepsakeTitleOption | null = useMemo(() => {
    if (data.bookTitlePresetId === "custom") return null;
    return (
      VALENTINE_TITLE_OPTIONS.find(
        (opt) => opt.id === (data.bookTitlePresetId || DEFAULT_VALENTINE_TITLE_ID)
      ) || VALENTINE_TITLE_OPTIONS[0]
    );
  }, [data.bookTitlePresetId]);

  const giver = data.giverName.trim();
  const partner = data.partnerName.trim();
  const child = data.childName.trim();

  const giverDisplay = giver || "You";
  const partnerDisplay = partner || "your partner";
  const childDisplay = child || "your little one";

  const hasAnyDraft = Boolean(
    giver ||
      partner ||
      child ||
      data.meetingPlace.trim() ||
      data.detailOnlyYouKnow.trim() ||
      data.ordinaryMagic.trim()
  );

  const handleSelectTitlePreset = (preset: KeepsakeTitleOption) => {
    const prevPreset = VALENTINE_TITLE_OPTIONS.find(
      (opt) => opt.id === data.bookTitlePresetId
    );
    const shouldSyncClosing =
      !data.closingLine ||
      !data.closingLine.trim() ||
      data.closingLine === prevPreset?.closingLine;

    onChange({
      bookTitlePresetId: preset.id,
      customTitle: preset.title,
      ...(shouldSyncClosing ? { closingLine: preset.closingLine } : {}),
    });
    setShowCustomTitleInput(false);
  };

  const handleEnableCustomTitle = () => {
    onChange({
      bookTitlePresetId: "custom",
    });
    setShowCustomTitleInput(true);
  };

  const goToStep = (next: number) => {
    setLocalError(null);
    onStepChange(Math.max(1, Math.min(TOTAL_STEPS, next)));
  };

  const handleNext = () => {
    if (safeStep === 1) {
      if (!partner || !giver) {
        setLocalError(
          "Enter your partner's name and your name to personalize the cover."
        );
        return;
      }
      if (!child) {
        setLocalError(
          "Add your child's name so we can weave them into the newest chapter."
        );
        return;
      }
    }
    goToStep(safeStep + 1);
  };

  const handleKeyAdvance = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleNext();
    }
  };

  const handlePhotoUpload = async (
    target: "couplePhoto" | "childPhoto",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLocalError(null);
      const photo = await compressImageFile(file);
      onChange({ characterMode: "photos", [target]: photo });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Could not process photo."
      );
    }
  };

  const updateGenericLook = (
    key: "giverLook" | "partnerLook" | "childLook" | "extraNote",
    value: string
  ) => {
    onChange({
      characterMode: "illustrated",
      genericAppearance: {
        ...data.genericAppearance,
        [key]: value,
      },
    });
  };

  const validateAndGenerate = (useLiveAi: boolean) => {
    if (!giver || !partner || !child) {
      setLocalError(
        "Add your three names first so every page is personalized."
      );
      goToStep(1);
      return;
    }
    setLocalError(null);
    onGenerate(useLiveAi);
  };

  const privateLangSuggestions =
    data.privateLanguageKind === "nickname"
      ? VALENTINE_INSPIRATION.privateLanguageNickname
      : VALENTINE_INSPIRATION.privateLanguagePhrase;

  const progressPct = Math.round((safeStep / TOTAL_STEPS) * 100);

  // Live "carrot" quote preview that updates as they type on Steps 2–6
  const liveBookWhisper = useMemo(() => {
    if (safeStep === 2) {
      const place =
        data.meetingPlace.trim() ||
        VALENTINE_MEETING_CHIPS.find((c) => c.id === data.meetingChip)
          ?.defaultPlace ||
        "that afternoon";
      return {
        page: "Page 2 Preview",
        line: `“Then came ${place}. ${partnerDisplay} was there. ${giverDisplay} was there.”`,
      };
    }
    if (safeStep === 3) {
      const detail = data.detailOnlyYouKnow.trim() || "a spilled iced latte";
      return {
        page: "Page 1 Motif Preview",
        line: `“Neither of them knew that ${detail} was about to change everything.”`,
      };
    }
    if (safeStep === 4) {
      const phrase =
        data.privateLanguage.trim() ||
        (data.privateLanguageKind === "nickname"
          ? "Honeybee"
          : "Same team, always");
      return {
        page: "Page 3 Dialogue Preview",
        line:
          data.privateLanguageKind === "nickname"
            ? `“By the end of it, ${giverDisplay} had a new name for ${partnerDisplay}: ‘${phrase}.’ It stuck.”`
            : `“Soon they had a language all their own: ‘${phrase}.’ It stuck.”`,
      };
    }
    if (safeStep === 5) {
      const chip =
        VALENTINE_HARD_CHAPTER_CHIPS.find((c) => c.id === data.hardChapterChip)
          ?.proseClause || "a hard chapter";
      const custom = data.hardChapterNote.trim();
      return {
        page: "Page 5 Honest Beat",
        line: `“It wasn't all easy. There was ${custom || chip}. They didn't stop. That's the whole thing.”`,
      };
    }
    if (safeStep === 6) {
      const ritual = data.ordinaryMagic.trim() || "Sunday morning pancakes";
      return {
        page: "Page 10 Peak Preview",
        line: `“Now ${ritual} has a third person in it. The house is messier. The hearts are exactly full.”`,
      };
    }
    return null;
  }, [
    safeStep,
    data.meetingPlace,
    data.meetingChip,
    data.detailOnlyYouKnow,
    data.privateLanguage,
    data.privateLanguageKind,
    data.hardChapterChip,
    data.hardChapterNote,
    data.ordinaryMagic,
    giverDisplay,
    partnerDisplay,
  ]);

  return (
    <div className="fs-guided-shell">
      {/* Ultra-Minimal Full-Screen Top Bar */}
      <header className="fs-topbar">
        <div className="fs-topbar-left">
          {safeStep > 1 ? (
            <button
              type="button"
              className="fs-icon-link"
              onClick={() => goToStep(safeStep - 1)}
              aria-label="Go to previous step"
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>
          ) : (
            <span className="fs-brand-mini">
              <Heart size={15} fill="currentColor" />
              <strong>BookMagic</strong>
            </span>
          )}
        </div>

        <div className="fs-topbar-center">
          <div className="fs-progress-meta">
            <span>
              Step <strong>{safeStep}</strong> of {TOTAL_STEPS}
            </span>
            <span
              className="fs-autosave-dot"
              title="Progress saved automatically"
            >
              <Check size={11} /> Saved
            </span>
          </div>
          <div className="fs-progress-bar" aria-hidden="true">
            <div
              className="fs-progress-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="fs-topbar-right">
          {onOpenThemes && (
            <button
              id="topbar-open-themes"
              type="button"
              className="fs-icon-link"
              onClick={onOpenThemes}
              title="Play with website color themes"
            >
              <Palette size={15} />
              <span className="fs-hide-mobile">Themes</span>
            </button>
          )}
          <button
            type="button"
            className="fs-icon-link"
            onClick={onReadSample}
            title="Peek inside a sample finished book"
          >
            <BookOpen size={15} />
            <span className="fs-hide-mobile">Sample</span>
          </button>
          {savedCount > 0 && (
            <button
              type="button"
              className="fs-icon-link"
              onClick={onOpenBookshelf}
              title="Open your saved books"
            >
              <Library size={15} />
              <span className="fs-hide-mobile">Saved ({savedCount})</span>
            </button>
          )}
          {hasAnyDraft && (
            <button
              type="button"
              className="fs-icon-link"
              onClick={onResetDraft}
              title="Start over"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <button
            type="button"
            className="fs-icon-link"
            onClick={onOpenSettings}
            aria-label="AI Settings"
            title={
              aiConnected
                ? `${PRIMARY_STORY_MODEL_LABEL} Connected`
                : "Preview Mode — click to connect Gemini API key"
            }
          >
            <span
              className={`status-dot ${aiConnected ? "connected" : ""}`}
              style={{ width: 7, height: 7 }}
            />
            <Settings size={14} />
          </button>
        </div>
      </header>

      {/* Centered Single-Viewport Guided Stage */}
      <div className="fs-stage-wrap">
        <div className="fs-stage-inner" key={safeStep}>
          {(localError || error) && (
            <div
              className="error-banner"
              role="alert"
              style={{ marginBottom: 18 }}
            >
              <AlertCircle size={17} />
              <span>{localError || error}</span>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 1 — IMMEDIATE CARROT + TITLE PICKER + THREE NAMES          */}
          {/* =============================================================== */}
          {safeStep === 1 && (
            <div className="fs-step-block">
              {/* Live Dangling-Carrot Keepsake Book Preview */}
              <div className="carrot-book-teaser">
                <div className="carrot-book-cover">
                  <img
                    src="/images/valentine/cover.jpg"
                    alt={`${pubMeta.title} keepsake hardcover preview`}
                  />
                  <div className="carrot-book-overlay">
                    <span className="carrot-book-kicker">
                      Heirloom Edition &bull; 12 Spreads
                    </span>
                    <strong className="carrot-book-title">
                      {pubMeta.title}
                    </strong>
                    <span className="carrot-book-sub">
                      {(data.customSubtitle || "").trim()
                        ? data.customSubtitle
                        : partner || giver || child
                          ? `For ${partner || "___"}, from ${giver || "___"} — with ${child || "___"}`
                          : "Your love story + Page 11 in your own words"}
                    </span>
                  </div>
                </div>
                <div className="carrot-book-pitch">
                  <span className="valentine-pill">
                    <Heart size={12} fill="currentColor" />
                    Takes 3 minutes &bull; Fully customizable for print
                  </span>
                  <h1 className="fs-question">
                    Let&apos;s build <em>your</em> love story. Who&apos;s in it?
                  </h1>
                  <p className="fs-sub">
                    Key in six small, true things — we&apos;ll bind them into a
                    30-page hardcover you can customize word-for-word before
                    publishing.
                  </p>
                </div>
              </div>

              <div className="fs-names-row">
                <div className="fs-field">
                  <label htmlFor="val-partner">
                    Partner&apos;s name (the gift is for)
                  </label>
                  <input
                    id="val-partner"
                    type="text"
                    className="fs-input"
                    placeholder="e.g., Maya"
                    maxLength={MAX_NAME_LENGTH}
                    value={data.partnerName}
                    onChange={(e) => onChange({ partnerName: e.target.value })}
                    onKeyDown={handleKeyAdvance}
                    autoFocus
                  />
                </div>
                <div className="fs-field">
                  <label htmlFor="val-giver">Your name (from)</label>
                  <input
                    id="val-giver"
                    type="text"
                    className="fs-input"
                    placeholder="e.g., Jordan"
                    maxLength={MAX_NAME_LENGTH}
                    value={data.giverName}
                    onChange={(e) => onChange({ giverName: e.target.value })}
                    onKeyDown={handleKeyAdvance}
                  />
                </div>
                <div className="fs-field">
                  <label htmlFor="val-child">Your child&apos;s name</label>
                  <input
                    id="val-child"
                    type="text"
                    className="fs-input"
                    placeholder="e.g., Leo"
                    maxLength={MAX_NAME_LENGTH}
                    value={data.childName}
                    onChange={(e) => onChange({ childName: e.target.value })}
                    onKeyDown={handleKeyAdvance}
                  />
                </div>
              </div>

              {/* Brainstormed Title Selector + Custom Title */}
              <div className="title-brainstorm-box">
                <div className="title-brainstorm-head">
                  <span className="title-brainstorm-label">
                    <Feather size={13} /> Choose a Cover Title (or write your
                    own)
                  </span>
                  <button
                    type="button"
                    className="inline-link-btn"
                    style={{ fontSize: "0.78rem" }}
                    onClick={() => setShowCustomTitleInput((v) => !v)}
                  >
                    {showCustomTitleInput
                      ? "Hide custom input"
                      : "Write custom title"}
                  </button>
                </div>

                <div className="title-preset-pills">
                  {VALENTINE_TITLE_OPTIONS.map((preset) => {
                    const isSelected =
                      data.bookTitlePresetId !== "custom" &&
                      (data.bookTitlePresetId || DEFAULT_VALENTINE_TITLE_ID) ===
                        preset.id &&
                      (data.customTitle || preset.title) === preset.title;
                    return (
                      <button
                        key={preset.id}
                        id={`title-option-${preset.id}`}
                        type="button"
                        className={`title-preset-pill ${isSelected ? "selected" : ""}`}
                        onClick={() => handleSelectTitlePreset(preset)}
                      >
                        <strong>{preset.title}</strong>
                        <span>{preset.vibe}</span>
                      </button>
                    );
                  })}
                  <button
                    id="title-option-custom"
                    type="button"
                    className={`title-preset-pill ${
                      data.bookTitlePresetId === "custom" ? "selected" : ""
                    }`}
                    onClick={handleEnableCustomTitle}
                  >
                    <strong>+ Custom Title</strong>
                    <span>Your exact words</span>
                  </button>
                </div>

                {selectedPreset && !showCustomTitleInput && (
                  <p className="title-rationale-note">
                    {selectedPreset.rationale}
                  </p>
                )}

                {(showCustomTitleInput ||
                  data.bookTitlePresetId === "custom") && (
                  <div className="custom-title-inline-row">
                    <input
                      id="val-custom-title-step1"
                      type="text"
                      className="fs-input"
                      style={{ padding: "11px 14px", fontSize: "0.96rem" }}
                      placeholder="Type any custom hardcover title..."
                      maxLength={72}
                      value={data.customTitle ?? ""}
                      onChange={(e) =>
                        onChange({
                          bookTitlePresetId: "custom",
                          customTitle: e.target.value,
                        })
                      }
                    />
                  </div>
                )}
              </div>

              <div className="fs-cta-row">
                <button
                  id="val-guided-next"
                  type="button"
                  className="btn btn-primary btn-lg fs-primary-btn"
                  onClick={handleNext}
                >
                  Start Building {partner ? `${partner}'s` : "Their"} Book
                  <ArrowRight size={18} />
                </button>
              </div>
              <p className="fs-micro-trust">
                Photos are optional &bull; Every title, subtitle, spine, and
                imprint line stays editable right up to final PDF export
              </p>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 2 — TRUE THING 1: THE MEETING                              */}
          {/* =============================================================== */}
          {safeStep === 2 && (
            <div className="fs-step-block">
              <span className="fs-kicker">True Thing 1 of 6 &bull; Page 2</span>
              <h1 className="fs-question">
                Where did you and {partnerDisplay} first meet?
              </h1>
              <p className="fs-sub">
                Tap one, then add the specific spot if you like.
              </p>

              <div className="chip-grid fs-chips">
                {VALENTINE_MEETING_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className={`chip-btn ${
                      data.meetingChip === chip.id ? "selected" : ""
                    }`}
                    onClick={() => onChange({ meetingChip: chip.id })}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <input
                id="val-meeting-place"
                type="text"
                className="fs-input"
                placeholder="Optional: e.g., Blue Bottle on 4th Street, or Sarah's rainy rooftop"
                value={data.meetingPlace}
                onChange={(e) => onChange({ meetingPlace: e.target.value })}
                onKeyDown={handleKeyAdvance}
                autoFocus
              />
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 3 — TRUE THING 2: THE TINY DETAIL (RECURRING MOTIF)        */}
          {/* =============================================================== */}
          {safeStep === 3 && (
            <div className="fs-step-block">
              <span className="fs-kicker">
                True Thing 2 of 6 &bull; Recurring Motif (Pages 1, 6 &amp; 12)
              </span>
              <h1 className="fs-question">
                What&apos;s one tiny detail from that day only you two remember?
              </h1>
              <p className="fs-sub">
                This becomes the secret thread woven through the opening, the
                promise, and the final page.
              </p>

              <input
                id="val-detail"
                type="text"
                className="fs-input"
                placeholder="e.g., a spilled iced latte, the rainstorm outside, a borrowed green jacket"
                value={data.detailOnlyYouKnow}
                onChange={(e) =>
                  onChange({ detailOnlyYouKnow: e.target.value })
                }
                onKeyDown={handleKeyAdvance}
                autoFocus
              />

              <div className="valentine-inspo-row">
                <span className="valentine-inspo-label">Tap an idea:</span>
                {VALENTINE_INSPIRATION.detail.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="valentine-inspo-pill"
                    onClick={() => onChange({ detailOnlyYouKnow: idea })}
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 4 — TRUE THING 3: PRIVATE LANGUAGE                         */}
          {/* =============================================================== */}
          {safeStep === 4 && (
            <div className="fs-step-block">
              <span className="fs-kicker">
                True Thing 3 of 6 &bull; Dialogue (Pages 3 &amp; 10)
              </span>
              <h1 className="fs-question">
                A nickname or phrase you always say to each other?
              </h1>
              <p className="fs-sub">
                The moment {partnerDisplay} reads the book and thinks,{" "}
                <em>&ldquo;how did it know?&rdquo;</em>
              </p>

              <div className="valentine-toggle-row">
                <button
                  type="button"
                  className={`chip-btn ${
                    data.privateLanguageKind === "nickname" ? "selected" : ""
                  }`}
                  onClick={() => onChange({ privateLanguageKind: "nickname" })}
                >
                  Nickname
                </button>
                <button
                  type="button"
                  className={`chip-btn ${
                    data.privateLanguageKind === "phrase" ? "selected" : ""
                  }`}
                  onClick={() => onChange({ privateLanguageKind: "phrase" })}
                >
                  Inside joke / phrase
                </button>
              </div>

              <input
                id="val-private-language"
                type="text"
                className="fs-input"
                placeholder={
                  data.privateLanguageKind === "nickname"
                    ? "e.g., Honeybee, Bug, Captain"
                    : "e.g., Same team, always"
                }
                value={data.privateLanguage}
                onChange={(e) => onChange({ privateLanguage: e.target.value })}
                onKeyDown={handleKeyAdvance}
                autoFocus
              />

              <div className="valentine-inspo-row">
                <span className="valentine-inspo-label">Examples:</span>
                {privateLangSuggestions.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="valentine-inspo-pill"
                    onClick={() => onChange({ privateLanguage: idea })}
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 5 — TRUE THING 4: THE HARD CHAPTER                         */}
          {/* =============================================================== */}
          {safeStep === 5 && (
            <div className="fs-step-block">
              <span className="fs-kicker">
                True Thing 4 of 6 &bull; One Honest Page (Page 5)
              </span>
              <h1 className="fs-question">
                One real season you weathered together?
              </h1>
              <p className="fs-sub">
                Told gently in one quiet spread — because real love stories
                aren&apos;t greeting cards.
              </p>

              <div className="chip-grid fs-chips">
                {VALENTINE_HARD_CHAPTER_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className={`chip-btn ${
                      data.hardChapterChip === chip.id ? "selected" : ""
                    }`}
                    onClick={() => onChange({ hardChapterChip: chip.id })}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <input
                id="val-hard-note"
                type="text"
                className="fs-input"
                placeholder="Optional one line — e.g., two years of Sunday airport goodbyes"
                value={data.hardChapterNote}
                onChange={(e) => onChange({ hardChapterNote: e.target.value })}
                onKeyDown={handleKeyAdvance}
              />
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 6 — TRUE THING 5: THE ORDINARY MAGIC (RITUAL)              */}
          {/* =============================================================== */}
          {safeStep === 6 && (
            <div className="fs-step-block">
              <span className="fs-kicker">
                True Thing 5 of 6 &bull; Before &amp; After Peak (Pages 4 &amp;
                10)
              </span>
              <h1 className="fs-question">
                What&apos;s &ldquo;your thing&rdquo; — your everyday ritual?
              </h1>
              <p className="fs-sub">
                Illustrated first as just you two, then redrawn with{" "}
                {childDisplay} right in the middle of the chaos.
              </p>

              <input
                id="val-ordinary-magic"
                type="text"
                className="fs-input"
                placeholder="e.g., Sunday morning pancakes, or our evening walk around the block"
                value={data.ordinaryMagic}
                onChange={(e) => onChange({ ordinaryMagic: e.target.value })}
                onKeyDown={handleKeyAdvance}
                autoFocus
              />

              <div className="valentine-inspo-row">
                <span className="valentine-inspo-label">Tap an idea:</span>
                {VALENTINE_INSPIRATION.ordinaryMagic.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="valentine-inspo-pill"
                    onClick={() => onChange({ ordinaryMagic: idea })}
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 7 — TRUE THING 6: THE CHILD                                */}
          {/* =============================================================== */}
          {safeStep === 7 && (
            <div className="fs-step-block">
              <span className="fs-kicker">
                True Thing 6 of 6 &bull; Newest Chapter (Pages 8–10)
              </span>
              <h1 className="fs-question">
                What makes {childDisplay} so unmistakably <em>you two</em>?
              </h1>
              <p className="fs-sub">
                Two tiny details — like &ldquo;his eyebrows&rdquo; and
                &ldquo;her stubbornness.&rdquo;
              </p>

              <div className="valentine-traits-grid">
                <div className="fs-field">
                  <label htmlFor="val-trait-giver">From {giverDisplay}</label>
                  <input
                    id="val-trait-giver"
                    type="text"
                    className="fs-input"
                    placeholder="e.g., his eyebrows"
                    value={data.childTraitGiver}
                    onChange={(e) =>
                      onChange({ childTraitGiver: e.target.value })
                    }
                    onKeyDown={handleKeyAdvance}
                    autoFocus
                  />
                </div>
                <div className="fs-field">
                  <label htmlFor="val-trait-partner">
                    From {partnerDisplay}
                  </label>
                  <input
                    id="val-trait-partner"
                    type="text"
                    className="fs-input"
                    placeholder="e.g., her stubbornness"
                    value={data.childTraitPartner}
                    onChange={(e) =>
                      onChange({ childTraitPartner: e.target.value })
                    }
                    onKeyDown={handleKeyAdvance}
                  />
                </div>
              </div>

              <div className="fs-sub-choice">
                <span className="fs-sub-label">
                  Page 8 (&ldquo;Making Room&rdquo;) scene:
                </span>
                <div className="valentine-arrival-grid">
                  {VALENTINE_ARRIVAL_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`valentine-arrival-card ${
                        data.arrivalStyle === opt.id ? "selected" : ""
                      }`}
                      onClick={() => onChange({ arrivalStyle: opt.id })}
                    >
                      <strong>{opt.label}</strong>
                      <span>{opt.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 8 — PHOTOS OR SKIP & USE GENERIC CHARACTERS                */}
          {/* =============================================================== */}
          {safeStep === 8 && (
            <div className="fs-step-block">
              <span className="fs-kicker">Almost there &bull; Characters</span>
              <h1 className="fs-question">
                Add photos, or use illustrated characters?
              </h1>
              <p className="fs-sub">
                No photos on hand? Skip them in one tap — our classic
                illustrated characters look heirloom-ready without a single
                upload.
              </p>

              <div className="character-mode-grid">
                <button
                  id="mode-skip-photos"
                  type="button"
                  className={`character-mode-card ${
                    data.characterMode === "illustrated" ? "selected" : ""
                  }`}
                  onClick={() => onChange({ characterMode: "illustrated" })}
                >
                  <span className="character-mode-icon">
                    <UserRound size={20} />
                  </span>
                  <div>
                    <strong>Skip Photos — Generic Characters</strong>
                    <span>
                      Fastest option (~80% faster). Uses 9 prebuilt heirloom
                      spreads + custom-paints your Meeting &amp; Ritual pages.
                    </span>
                  </div>
                </button>

                <button
                  id="mode-use-photos"
                  type="button"
                  className={`character-mode-card ${
                    data.characterMode === "photos" ? "selected" : ""
                  }`}
                  onClick={() => onChange({ characterMode: "photos" })}
                >
                  <span className="character-mode-icon">
                    <Camera size={20} />
                  </span>
                  <div>
                    <strong>Use Our Real Photos</strong>
                    <span>
                      Draws your real likeness &amp; frames your couple photo
                      opposite Page 11.
                    </span>
                  </div>
                </button>
              </div>

              {data.characterMode === "photos" ? (
                <>
                  <div className="valentine-photos-grid">
                    <div className="valentine-photo-box">
                      <label>Couple Photo</label>
                      <input
                        ref={coupleInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => handlePhotoUpload("couplePhoto", e)}
                      />
                      {data.couplePhoto ? (
                        <div className="valentine-photo-preview">
                          <img
                            src={data.couplePhoto.dataUrl}
                            alt="Uploaded couple photo"
                          />
                          <div className="valentine-photo-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => coupleInputRef.current?.click()}
                            >
                              Replace
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onChange({ couplePhoto: null })}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="valentine-upload-drop"
                          onClick={() => coupleInputRef.current?.click()}
                        >
                          <Camera size={20} />
                          <strong>Upload Couple Photo</strong>
                          <span>Also frames opposite Page 11</span>
                        </button>
                      )}
                      {data.couplePhoto && (
                        <input
                          type="text"
                          className="text-input"
                          style={{
                            marginTop: 8,
                            fontSize: "0.84rem",
                            padding: "8px 12px",
                          }}
                          placeholder={`Optional: e.g., ${giverDisplay} on left, ${partnerDisplay} on right`}
                          value={data.couplePhotoCue}
                          onChange={(e) =>
                            onChange({ couplePhotoCue: e.target.value })
                          }
                        />
                      )}
                    </div>

                    <div className="valentine-photo-box">
                      <label>{childDisplay}&apos;s Photo</label>
                      <input
                        ref={childInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => handlePhotoUpload("childPhoto", e)}
                      />
                      {data.childPhoto ? (
                        <div className="valentine-photo-preview">
                          <img
                            src={data.childPhoto.dataUrl}
                            alt="Uploaded child photo"
                          />
                          <div className="valentine-photo-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => childInputRef.current?.click()}
                            >
                              Replace
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onChange({ childPhoto: null })}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="valentine-upload-drop"
                          onClick={() => childInputRef.current?.click()}
                        >
                          <Camera size={20} />
                          <strong>Upload Child Photo</strong>
                          <span>Used from Page 9 onward</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="skip-photo-nudge">
                    <span
                      className="valentine-privacy-note"
                      style={{ margin: 0 }}
                    >
                      <Lock size={12} /> Private in your browser
                    </span>
                    <button
                      type="button"
                      className="inline-link-btn"
                      onClick={() => {
                        onChange({ characterMode: "illustrated" });
                        goToStep(9);
                      }}
                    >
                      Skip photos &amp; use generic characters &rarr;
                    </button>
                  </div>
                </>
              ) : (
                <div className="generic-character-panel">
                  <p className="generic-panel-intro">
                    Keep <strong>Classic Storybook</strong> for instant charm,
                    or tap a quick look for each person:
                  </p>
                  {(
                    [
                      { key: "giverLook", label: `${giverDisplay} (You)` },
                      { key: "partnerLook", label: `${partnerDisplay}` },
                      { key: "childLook", label: `${childDisplay}` },
                    ] as const
                  ).map((person) => (
                    <div key={person.key} className="generic-person-row">
                      <span className="generic-person-label">
                        {person.label}
                      </span>
                      <div className="look-swatch-grid">
                        {VALENTINE_CHARACTER_LOOKS.map((preset) => {
                          const selected =
                            data.genericAppearance[person.key] === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              className={`look-swatch-pill ${
                                selected ? "selected" : ""
                              }`}
                              onClick={() =>
                                updateGenericLook(person.key, preset.id)
                              }
                            >
                              <span className="swatch-pair" aria-hidden="true">
                                <span
                                  className="swatch-dot"
                                  style={{ background: preset.skinSwatch }}
                                />
                                <span
                                  className="swatch-dot"
                                  style={{ background: preset.hairSwatch }}
                                />
                              </span>
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <input
                    id="val-generic-extra"
                    type="text"
                    className="text-input"
                    style={{
                      marginTop: 6,
                      fontSize: "0.86rem",
                      padding: "9px 12px",
                    }}
                    placeholder="Optional detail — e.g., round glasses, curly bun, short beard"
                    value={data.genericAppearance.extraNote}
                    onChange={(e) =>
                      updateGenericLook("extraNote", e.target.value)
                    }
                  />
                </div>
              )}

              <div className="guided-art-style-box">
                <div className="valentine-art-toggle-bar">
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <Palette size={15} style={{ color: "var(--accent)" }} />
                    <strong style={{ fontSize: "0.86rem" }}>
                      Art Style: {data.artStyle}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                    onClick={() => setShowArtStyles((v) => !v)}
                  >
                    {showArtStyles ? "Hide" : "Change"}
                  </button>
                </div>
                {showArtStyles && (
                  <div className="style-grid" style={{ marginTop: 12 }}>
                    {ART_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        className={`style-card ${
                          data.artStyle === style.id ? "selected" : ""
                        }`}
                        onClick={() => onChange({ artStyle: style.id })}
                      >
                        <strong>{style.label}</strong>
                        <span>{style.description}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 9 — THE PAYOUT FINALE: PAGE 11 + PUBLISHING CUSTOMIZER     */}
          {/* =============================================================== */}
          {safeStep === 9 && (
            <div className="fs-step-block">
              <span className="fs-kicker fs-kicker-gold">
                Final Step &bull; Page 11 &amp; Publishing Polish
              </span>
              <h1 className="fs-question">
                One last line: <em>&ldquo;I knew it was you when...&rdquo;</em>
              </h1>
              <p className="fs-sub">
                Printed word-for-word on heirloom stationery — the page{" "}
                {partnerDisplay} will keep forever.
              </p>

              <textarea
                id="val-knew-it"
                className="fs-input valentine-gift-textarea"
                rows={2}
                placeholder="e.g., you laughed until you cried over burnt toast and didn't care at all"
                value={data.knewItWasYouWhen}
                onChange={(e) => onChange({ knewItWasYouWhen: e.target.value })}
                autoFocus
              />

              <div className="valentine-inspo-row">
                <span className="valentine-inspo-label">Starters:</span>
                {VALENTINE_INSPIRATION.knewItWasYou.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="valentine-inspo-pill"
                    onClick={() => onChange({ knewItWasYouWhen: idea })}
                  >
                    {idea}
                  </button>
                ))}
              </div>

              {/* Final Publishing Customizer Accordion */}
              <div className="publish-customizer-card">
                <button
                  type="button"
                  className="publish-customizer-trigger"
                  aria-expanded={showPublishCustomizer}
                  onClick={() => setShowPublishCustomizer((v) => !v)}
                >
                  <div>
                    <strong>
                      <Feather size={14} /> Customize Title, Sign-Off &amp;
                      Imprint for Publishing
                    </strong>
                    <span>
                      {`Cover: "${pubMeta.title}" • Sign-off: "${pubMeta.signOff}"`}
                    </span>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`faq-chevron ${showPublishCustomizer ? "open" : ""}`}
                  />
                </button>

                {showPublishCustomizer && (
                  <div className="publish-customizer-body">
                    <div className="fs-field">
                      <label htmlFor="val-final-title">
                        Hardcover Book Title (tap a preset or type your own)
                      </label>
                      <div
                        className="title-preset-pills"
                        style={{ marginBottom: 8 }}
                      >
                        {VALENTINE_TITLE_OPTIONS.map((preset) => {
                          const active = pubMeta.title === preset.title;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              className={`valentine-inspo-pill ${
                                active ? "active-solid" : ""
                              }`}
                              onClick={() => handleSelectTitlePreset(preset)}
                            >
                              {preset.title}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        id="val-final-title"
                        type="text"
                        className="input"
                        maxLength={72}
                        value={data.customTitle ?? pubMeta.title}
                        onChange={(e) =>
                          onChange({
                            bookTitlePresetId: "custom",
                            customTitle: e.target.value,
                          })
                        }
                        placeholder="e.g., Six True Things"
                      />
                    </div>

                    <div className="form-grid" style={{ gap: 12 }}>
                      <div className="fs-field">
                        <label htmlFor="val-final-subtitle">
                          Cover Subtitle (Optional override)
                        </label>
                        <input
                          id="val-final-subtitle"
                          type="text"
                          className="input"
                          maxLength={90}
                          value={data.customSubtitle ?? ""}
                          onChange={(e) =>
                            onChange({ customSubtitle: e.target.value })
                          }
                          placeholder={`For ${partnerDisplay}, from ${giverDisplay} — with ${childDisplay}`}
                        />
                      </div>

                      <div className="fs-field">
                        <label htmlFor="val-final-imprint">
                          Publisher / Private Family Imprint (Optional)
                        </label>
                        <input
                          id="val-final-imprint"
                          type="text"
                          className="input"
                          maxLength={60}
                          value={data.imprintPublisher ?? ""}
                          onChange={(e) =>
                            onChange({ imprintPublisher: e.target.value })
                          }
                          placeholder="e.g., Privately Printed • First Edition"
                        />
                      </div>
                    </div>

                    <div className="form-grid" style={{ gap: 12 }}>
                      <div className="fs-field">
                        <label htmlFor="val-final-closing">
                          Page 11 Closing Line &amp; Refrain
                        </label>
                        <input
                          id="val-final-closing"
                          type="text"
                          className="input"
                          maxLength={80}
                          value={data.closingLine ?? ""}
                          onChange={(e) =>
                            onChange({ closingLine: e.target.value })
                          }
                          placeholder={
                            selectedPreset?.closingLine ||
                            "Every word of it is ours."
                          }
                        />
                      </div>

                      <div className="fs-field">
                        <label htmlFor="val-final-signoff">
                          Occasion Sign-Off
                        </label>
                        <input
                          id="val-final-signoff"
                          type="text"
                          className="input"
                          maxLength={60}
                          value={data.occasionSignOff ?? ""}
                          onChange={(e) =>
                            onChange({ occasionSignOff: e.target.value })
                          }
                          placeholder="Happy Valentine's Day."
                        />
                      </div>
                    </div>

                    <div className="valentine-inspo-row" style={{ marginTop: 2 }}>
                      <span className="valentine-inspo-label">Sign-offs:</span>
                      {VALENTINE_SIGNOFF_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          className={`valentine-inspo-pill ${
                            pubMeta.signOff === opt ? "active-solid" : ""
                          }`}
                          onClick={() => onChange({ occasionSignOff: opt })}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Live Handwritten Stationery Preview */}
              <div className="valentine-letter-preview">
                <span className="valentine-letter-kicker">
                  Page 11 &bull; Exact Verbatim Preview
                </span>
                <p className="valentine-letter-handwriting">
                  {livePage11Preview}
                </p>
              </div>

              {/* Celebratory Payout Reveal Box */}
              <div className="payout-reveal-box">
                <div className="payout-reveal-copy">
                  <span className="payout-ready-badge">
                    <Sparkles size={13} /> All 12 spreads ready to unwrap
                  </span>
                  <strong>
                    {pubMeta.title} — For {partnerDisplay}, from {giverDisplay}
                  </strong>
                  <span>
                    30-page hardcover PDF ready to inspect, customize &amp;
                    export free.
                    {data.characterMode === "illustrated"
                      ? " Using illustrated characters."
                      : data.couplePhoto || data.childPhoto
                        ? " Using your uploaded photos."
                        : " Using illustrated characters."}
                  </span>
                </div>

                <div className="payout-reveal-actions">
                  {aiConnected ? (
                    <>
                      <button
                        id="val-generate-ai"
                        type="button"
                        className="btn btn-primary btn-lg fs-primary-btn"
                        onClick={() => validateAndGenerate(true)}
                      >
                        <Sparkles size={18} />
                        Reveal Your Illustrated Book
                      </button>
                      <button
                        id="val-generate-preview"
                        type="button"
                        className="inline-link-btn"
                        onClick={() => validateAndGenerate(false)}
                      >
                        Or open instant template preview
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        id="val-generate-preview"
                        type="button"
                        className="btn btn-primary btn-lg fs-primary-btn"
                        onClick={() => validateAndGenerate(false)}
                      >
                        <Heart size={18} />
                        Reveal Your 12-Spread Book Free
                      </button>
                      <button
                        type="button"
                        className="inline-link-btn"
                        onClick={onOpenSettings}
                      >
                        <KeyRound
                          size={12}
                          style={{ display: "inline", marginRight: 4 }}
                        />
                        {`Connect ${PRIMARY_STORY_MODEL_LABEL} for custom illustrations`}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Compact 1-tap edit chips */}
              <div className="payout-tweak-row">
                <span>Need to tweak?</span>
                <button type="button" onClick={() => goToStep(1)}>
                  <Edit3 size={11} /> Names &amp; Title
                </button>
                <button type="button" onClick={() => goToStep(2)}>
                  <Edit3 size={11} /> Meeting
                </button>
                <button type="button" onClick={() => goToStep(3)}>
                  <Edit3 size={11} /> Detail
                </button>
                <button type="button" onClick={() => goToStep(5)}>
                  <Edit3 size={11} /> Hard Chapter
                </button>
                <button type="button" onClick={() => goToStep(6)}>
                  <Edit3 size={11} /> Ritual
                </button>
                <button type="button" onClick={() => goToStep(8)}>
                  <Edit3 size={11} /> Characters
                </button>
              </div>
            </div>
          )}

          {/* Live Carrot Whisper Strip on Steps 2–6 */}
          {liveBookWhisper && (
            <div className="live-whisper-card" aria-live="polite">
              <span className="live-whisper-badge">{liveBookWhisper.page}</span>
              <p>{liveBookWhisper.line}</p>
            </div>
          )}

          {/* Clean Bottom Navigation (Steps 2–8) */}
          {safeStep >= 2 && safeStep <= 8 && (
            <div className="fs-nav-row">
              {safeStep <= 7 ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => goToStep(safeStep + 1)}
                >
                  Skip for now
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onChange({ characterMode: "illustrated" });
                    goToStep(9);
                  }}
                >
                  Skip Photos (Use Generic)
                </button>
              )}

              <button
                id="val-guided-next"
                type="button"
                className="btn btn-primary btn-lg"
                onClick={handleNext}
              >
                {safeStep === 8 ? "Continue to Page 11" : "Continue"}
                <ArrowRight size={17} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
