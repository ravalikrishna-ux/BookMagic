"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Camera,
  Check,
  Edit3,
  Heart,
  KeyRound,
  Lock,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { ART_STYLES, MAX_NAME_LENGTH } from "@/lib/constants";
import { compressImageFile } from "@/lib/imageUtils";
import { ValentineFormData } from "@/lib/types";
import {
  VALENTINE_ARRIVAL_OPTIONS,
  VALENTINE_CHARACTER_LOOKS,
  VALENTINE_HARD_CHAPTER_CHIPS,
  VALENTINE_INSPIRATION,
  VALENTINE_MEETING_CHIPS,
  buildVerbatimPage11Text,
} from "@/lib/valentineStory";

interface ValentineWizardProps {
  data: ValentineFormData;
  step: number;
  onStepChange: (step: number) => void;
  onChange: (patch: Partial<ValentineFormData>) => void;
  onResetDraft: () => void;
  onGenerate: (useLiveAi: boolean) => void;
  onReadSample?: () => void;
  aiConnected: boolean;
  onOpenSettings: () => void;
  error: string | null;
}

const TOTAL_GUIDED_STEPS = 9;

const STEP_META: { step: number; shortLabel: string; pageJob: string }[] = [
  { step: 1, shortLabel: "Names", pageJob: "Cover & All 12 Spreads" },
  { step: 2, shortLabel: "The Meeting", pageJob: "True Thing 1 • Page 2" },
  { step: 3, shortLabel: "Tiny Detail", pageJob: "True Thing 2 • Pages 1, 6, 12" },
  { step: 4, shortLabel: "Private Language", pageJob: "True Thing 3 • Pages 3 & 10" },
  { step: 5, shortLabel: "Hard Chapter", pageJob: "True Thing 4 • Page 5" },
  { step: 6, shortLabel: "Your Ritual", pageJob: "True Thing 5 • Pages 4 & 10" },
  { step: 7, shortLabel: "Your Child", pageJob: "True Thing 6 • Pages 8–10" },
  { step: 8, shortLabel: "Characters", pageJob: "Photos or Illustrated" },
  { step: 9, shortLabel: "Page 11 Note", pageJob: "Verbatim Gift Page" },
];

export const ValentineWizard: React.FC<ValentineWizardProps> = ({
  data,
  step,
  onStepChange,
  onChange,
  onResetDraft,
  onGenerate,
  onReadSample,
  aiConnected,
  onOpenSettings,
  error,
}) => {
  const [localError, setLocalError] = useState<string | null>(null);
  const [showArtStyles, setShowArtStyles] = useState(false);
  const coupleInputRef = useRef<HTMLInputElement>(null);
  const childInputRef = useRef<HTMLInputElement>(null);

  const safeStep = Math.max(0, Math.min(TOTAL_GUIDED_STEPS, step));
  const livePage11Preview = useMemo(() => buildVerbatimPage11Text(data), [data]);

  const hasStartedDraft = Boolean(
    data.giverName.trim() ||
      data.partnerName.trim() ||
      data.childName.trim() ||
      data.detailOnlyYouKnow.trim() ||
      data.ordinaryMagic.trim()
  );

  const giverDisplay = data.giverName.trim() || "You";
  const partnerDisplay = data.partnerName.trim() || "your partner";
  const childDisplay = data.childName.trim() || "your child";

  const goToStep = (next: number) => {
    setLocalError(null);
    onStepChange(Math.max(0, Math.min(TOTAL_GUIDED_STEPS, next)));
  };

  const handleNext = () => {
    if (safeStep === 1) {
      if (!data.giverName.trim() || !data.partnerName.trim()) {
        setLocalError(
          "Please enter both your name and your partner's name to continue."
        );
        return;
      }
      if (!data.childName.trim()) {
        setLocalError(
          "Please enter your child's name so we can weave them into the story."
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
    if (
      !data.giverName.trim() ||
      !data.partnerName.trim() ||
      !data.childName.trim()
    ) {
      setLocalError(
        "Please add your name, your partner's name, and your child's name first."
      );
      onStepChange(1);
      return;
    }
    setLocalError(null);
    onGenerate(useLiveAi);
  };

  const privateLangSuggestions =
    data.privateLanguageKind === "nickname"
      ? VALENTINE_INSPIRATION.privateLanguageNickname
      : VALENTINE_INSPIRATION.privateLanguagePhrase;

  const currentMeta = STEP_META.find((m) => m.step === safeStep);

  // =========================================================================
  // STEP 0 — WARM GUIDED WELCOME
  // =========================================================================
  if (safeStep === 0) {
    return (
      <div className="container wizard-shell valentine-guided-shell">
        <div className="valentine-welcome-grid">
          <div className="valentine-welcome-copy">
            <span className="valentine-pill">
              <Heart size={13} fill="currentColor" />
              Valentine&apos;s Edition &bull; For New Parents (1 Child)
            </span>

            <h1 className="valentine-welcome-title">
              Look What Love Made.
            </h1>

            <p className="valentine-welcome-lead">
              A 12-spread personalized hardcover about how you two met, what you
              weathered, and the little person who just joined your favorite
              ritual — ending with{" "}
              <strong>Page 11 printed verbatim in your own words.</strong>
            </p>

            <div className="valentine-welcome-steps">
              <div className="valentine-welcome-step">
                <span className="welcome-step-num">1</span>
                <div>
                  <strong>Guided 3-minute story</strong>
                  <span>
                    One calm question at a time, auto-saved on your phone.
                  </span>
                </div>
              </div>
              <div className="valentine-welcome-step">
                <span className="welcome-step-num">2</span>
                <div>
                  <strong>Photos completely optional</strong>
                  <span>
                    Upload your photos — or skip them and use charming
                    illustrated characters.
                  </span>
                </div>
              </div>
              <div className="valentine-welcome-step">
                <span className="welcome-step-num">3</span>
                <div>
                  <strong>Heirloom 30-page hardcover</strong>
                  <span>
                    Order by <strong>Fri, Jan 29, 2027</strong> for Feb 12
                    delivery. Instant digital copy ready tonight.
                  </span>
                </div>
              </div>
            </div>

            <div className="valentine-welcome-ctas">
              <button
                id="val-welcome-start"
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => goToStep(1)}
              >
                <Heart size={17} />
                {hasStartedDraft
                  ? "Continue Your Story"
                  : "Begin Your Story (3 min)"}
                <ArrowRight size={17} />
              </button>
              {onReadSample && (
                <button
                  id="val-welcome-sample"
                  type="button"
                  className="btn btn-secondary"
                  onClick={onReadSample}
                >
                  <BookOpen size={16} /> Peek Inside Sample Book
                </button>
              )}
            </div>

            {hasStartedDraft && (
              <p className="valentine-resume-note">
                <Check size={13} /> We saved your draft for{" "}
                <strong>
                  {data.giverName || "you"} &amp; {data.partnerName || "your partner"}
                </strong>
                .{" "}
                <button
                  type="button"
                  className="inline-link-btn"
                  onClick={onResetDraft}
                >
                  Start fresh
                </button>
              </p>
            )}
          </div>

          <div className="valentine-welcome-preview" aria-hidden="true">
            <div className="valentine-welcome-photo-card">
              <img
                src="/images/scene-family.jpg"
                alt="Warm watercolor couple and baby keepsake book preview"
              />
              <span className="welcome-cover-badge">
                12 Spreads &bull; 30 Print Pages
              </span>
            </div>
            <div className="valentine-welcome-letter-card">
              <span className="valentine-letter-kicker">
                Page 11 &bull; Printed Verbatim
              </span>
              <p className="valentine-letter-handwriting">
                &ldquo;A note, from Jordan to Maya:
                <br />
                I knew it was you when you laughed until you cried over burnt
                toast and didn&apos;t care at all.
                <br />
                I was right. Look what love made.
                <br />
                Happy Valentine&apos;s Day.&rdquo;
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEPS 1–9 — GUIDED ONE-MOMENT-AT-A-TIME EXPERIENCE
  // =========================================================================
  return (
    <div className="container wizard-shell valentine-guided-shell">
      {/* Compact Guided Progress Top Bar */}
      <div className="guided-topbar">
        <div className="guided-topbar-row">
          <div className="guided-step-counter">
            <span className="valentine-pill">
              <Heart size={12} fill="currentColor" />
              Step {safeStep} of {TOTAL_GUIDED_STEPS}
            </span>
            {currentMeta && (
              <span className="guided-step-job">{currentMeta.pageJob}</span>
            )}
          </div>
          <div className="valentine-hero-meta">
            <span className="valentine-autosave-badge">
              <Check size={12} /> Auto-saved
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onResetDraft}
              style={{ padding: "4px 10px", fontSize: "0.78rem" }}
            >
              <RotateCcw size={12} /> Reset
            </button>
          </div>
        </div>

        <div className="guided-progress-track" aria-hidden="true">
          <div
            className="guided-progress-fill"
            style={{
              width: `${Math.round((safeStep / TOTAL_GUIDED_STEPS) * 100)}%`,
            }}
          />
        </div>

        <div className="guided-step-pills" role="tablist" aria-label="Story steps">
          {STEP_META.map((m) => {
            const isActive = m.step === safeStep;
            const isPast = m.step < safeStep;
            return (
              <button
                key={m.step}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`guided-pill-dot ${
                  isActive ? "active" : isPast ? "done" : ""
                }`}
                onClick={() => {
                  // Only allow jumping forward past Step 1 if names are entered
                  if (
                    m.step > 1 &&
                    (!data.giverName.trim() ||
                      !data.partnerName.trim() ||
                      !data.childName.trim())
                  ) {
                    setLocalError(
                      "Add your three names first so every step personalizes to your family."
                    );
                    goToStep(1);
                    return;
                  }
                  goToStep(m.step);
                }}
              >
                <span>{m.step}</span>
                <span className="guided-pill-text">{m.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {(localError || error) && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{localError || error}</span>
        </div>
      )}

      {/* Focused Guided Card */}
      <div className="wizard-card guided-stage-card" key={safeStep}>
        {/* STEP 1: NAMES */}
        {safeStep === 1 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">Let&apos;s begin</span>
            <h1 className="guided-question">
              First, who is inside this love story?
            </h1>
            <p className="guided-helper">
              We&apos;ll weave your three names naturally across the cover and
              all 12 heirloom spreads.
            </p>

            <div className="guided-names-stack">
              <div className="form-group">
                <label htmlFor="val-giver">Your Name (the giver)</label>
                <input
                  id="val-giver"
                  type="text"
                  className="text-input guided-input-lg"
                  placeholder="e.g., Jordan"
                  maxLength={MAX_NAME_LENGTH}
                  value={data.giverName}
                  onChange={(e) => onChange({ giverName: e.target.value })}
                  onKeyDown={handleKeyAdvance}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="val-partner">
                  Your Partner&apos;s Name (the recipient)
                </label>
                <input
                  id="val-partner"
                  type="text"
                  className="text-input guided-input-lg"
                  placeholder="e.g., Maya"
                  maxLength={MAX_NAME_LENGTH}
                  value={data.partnerName}
                  onChange={(e) => onChange({ partnerName: e.target.value })}
                  onKeyDown={handleKeyAdvance}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="val-child">
                  Your Child&apos;s Name (the newest chapter)
                </label>
                <input
                  id="val-child"
                  type="text"
                  className="text-input guided-input-lg"
                  placeholder="e.g., Leo"
                  maxLength={MAX_NAME_LENGTH}
                  value={data.childName}
                  onChange={(e) => onChange({ childName: e.target.value })}
                  onKeyDown={handleKeyAdvance}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: TRUE THING 1 — THE MEETING */}
        {safeStep === 2 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">True Thing 1 of 6</span>
            <h1 className="guided-question">
              Where did you and {partnerDisplay} first meet?
            </h1>
            <p className="guided-helper">
              Tap one below, then add one specific line if you&apos;d like. This
              becomes the Page 2 scene everyone still retells.
            </p>

            <div className="chip-grid" style={{ marginBottom: 18 }}>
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

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="val-meeting-place">
                Optional specific place (one line)
              </label>
              <input
                id="val-meeting-place"
                type="text"
                className="text-input guided-input-lg"
                placeholder="e.g., Blue Bottle on 4th Street, or Sarah's rainy rooftop party"
                value={data.meetingPlace}
                onChange={(e) => onChange({ meetingPlace: e.target.value })}
                onKeyDown={handleKeyAdvance}
                autoFocus
              />
            </div>
          </div>
        )}

        {/* STEP 3: TRUE THING 2 — THE DETAIL ONLY YOU TWO KNOW */}
        {safeStep === 3 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">True Thing 2 of 6</span>
            <h1 className="guided-question">
              What&apos;s one tiny thing about that day only you two remember?
            </h1>
            <p className="guided-helper">
              This becomes your book&apos;s recurring thread — it opens Page 1,
              returns at the quiet promise on Page 6, and signs off Page 12.
            </p>

            <input
              id="val-detail"
              type="text"
              className="text-input guided-input-lg"
              placeholder="e.g., a spilled iced latte, the rainstorm outside, a borrowed green jacket"
              value={data.detailOnlyYouKnow}
              onChange={(e) => onChange({ detailOnlyYouKnow: e.target.value })}
              onKeyDown={handleKeyAdvance}
              autoFocus
            />

            <div className="valentine-inspo-row">
              <span className="valentine-inspo-label">Quick ideas:</span>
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

        {/* STEP 4: TRUE THING 3 — PRIVATE LANGUAGE */}
        {safeStep === 4 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">True Thing 3 of 6</span>
            <h1 className="guided-question">
              What&apos;s a nickname or phrase you always say to each other?
            </h1>
            <p className="guided-helper">
              This appears verbatim in dialogue on Page 3 — and again in a
              sleepier 3 a.m. voice on Page 10.
            </p>

            <div className="valentine-toggle-row">
              <button
                type="button"
                className={`chip-btn ${
                  data.privateLanguageKind === "nickname" ? "selected" : ""
                }`}
                onClick={() => onChange({ privateLanguageKind: "nickname" })}
              >
                It&apos;s a nickname
              </button>
              <button
                type="button"
                className={`chip-btn ${
                  data.privateLanguageKind === "phrase" ? "selected" : ""
                }`}
                onClick={() => onChange({ privateLanguageKind: "phrase" })}
              >
                It&apos;s an inside joke / phrase
              </button>
            </div>

            <input
              id="val-private-language"
              type="text"
              className="text-input guided-input-lg"
              placeholder={
                data.privateLanguageKind === "nickname"
                  ? "e.g., Honeybee, Bug, Captain"
                  : "e.g., Same team, always — or Did you lock the door?"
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

        {/* STEP 5: TRUE THING 4 — THE HARD CHAPTER */}
        {safeStep === 5 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">True Thing 4 of 6</span>
            <h1 className="guided-question">
              Pick one honest season you weathered together.
            </h1>
            <p className="guided-helper">
              Told gently on one quiet page (Page 5). Real love stories
              aren&apos;t greeting cards — honoring what was hard earns the joy
              later.
            </p>

            <div className="chip-grid" style={{ marginBottom: 18 }}>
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

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="val-hard-note">
                Optional one-line memory (or leave blank — we&apos;ll write it
                gently)
              </label>
              <input
                id="val-hard-note"
                type="text"
                className="text-input guided-input-lg"
                placeholder="e.g., two years of Sunday airport goodbyes"
                value={data.hardChapterNote}
                onChange={(e) => onChange({ hardChapterNote: e.target.value })}
                onKeyDown={handleKeyAdvance}
              />
            </div>
          </div>
        )}

        {/* STEP 6: TRUE THING 5 — ORDINARY MAGIC */}
        {safeStep === 6 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">True Thing 5 of 6</span>
            <h1 className="guided-question">
              What&apos;s &ldquo;your thing&rdquo; — your everyday ritual?
            </h1>
            <p className="guided-helper">
              The emotional peak of the book: illustrated first as just you and{" "}
              {partnerDisplay} on Page 4, then redrawn on Page 10 with{" "}
              {childDisplay} right in the middle of it.
            </p>

            <input
              id="val-ordinary-magic"
              type="text"
              className="text-input guided-input-lg"
              placeholder="e.g., Sunday morning pancakes, or our 8 p.m. walk around the block"
              value={data.ordinaryMagic}
              onChange={(e) => onChange({ ordinaryMagic: e.target.value })}
              onKeyDown={handleKeyAdvance}
              autoFocus
            />

            <div className="valentine-inspo-row">
              <span className="valentine-inspo-label">Quick ideas:</span>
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

        {/* STEP 7: TRUE THING 6 — THE CHILD & MAKING ROOM */}
        {safeStep === 7 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">True Thing 6 of 6</span>
            <h1 className="guided-question">
              What&apos;s something {childDisplay} does that&apos;s so{" "}
              <em>you two</em>?
            </h1>
            <p className="guided-helper">
              Lands on Page 9 when {childDisplay} arrives — the newest chapter,
              not an epilogue.
            </p>

            <div className="valentine-traits-grid">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="val-trait-giver">From {giverDisplay}</label>
                <input
                  id="val-trait-giver"
                  type="text"
                  className="text-input guided-input-lg"
                  placeholder="e.g., his eyebrows"
                  value={data.childTraitGiver}
                  onChange={(e) =>
                    onChange({ childTraitGiver: e.target.value })
                  }
                  onKeyDown={handleKeyAdvance}
                  autoFocus
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="val-trait-partner">From {partnerDisplay}</label>
                <input
                  id="val-trait-partner"
                  type="text"
                  className="text-input guided-input-lg"
                  placeholder="e.g., her stubbornness"
                  value={data.childTraitPartner}
                  onChange={(e) =>
                    onChange({ childTraitPartner: e.target.value })
                  }
                  onKeyDown={handleKeyAdvance}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginTop: 22, marginBottom: 0 }}>
              <label>
                How should Page 8 (&ldquo;Making Room&rdquo;) be illustrated?
              </label>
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

        {/* STEP 8: PHOTOS OR GENERIC ILLUSTRATED CHARACTERS */}
        {safeStep === 8 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag">Illustrations</span>
            <h1 className="guided-question">
              How should we draw your family?
            </h1>
            <p className="guided-helper">
              Upload real photos for custom portrait likeness — or skip photos
              entirely and use charming storybook characters.
            </p>

            {/* Primary 2-Way Character Mode Chooser */}
            <div className="character-mode-grid">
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
                    Illustrates your real likeness &amp; prints your couple
                    photo framed opposite Page 11.
                  </span>
                </div>
              </button>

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
                    No photo needed. Pick a quick storybook look (or use our
                    timeless classic default).
                  </span>
                </div>
              </button>
            </div>

            {data.characterMode === "photos" ? (
              <>
                <div className="valentine-photos-grid">
                  <div className="valentine-photo-box">
                    <label>Couple Photo</label>
                    <p className="valentine-photo-hint">
                      Used across Pages 1–12 and framed opposite your Page 11
                      letter.
                    </p>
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
                        <Camera size={22} />
                        <strong>Upload Couple Photo</strong>
                        <span>Clear, sunlit faces work best</span>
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
                        placeholder={`Optional cue: e.g., ${giverDisplay} on left, ${partnerDisplay} on right`}
                        value={data.couplePhotoCue}
                        onChange={(e) =>
                          onChange({ couplePhotoCue: e.target.value })
                        }
                      />
                    )}
                  </div>

                  <div className="valentine-photo-box">
                    <label>{childDisplay}&apos;s Photo</label>
                    <p className="valentine-photo-hint">
                      Appears on the cover and Pages 9, 10 &amp; 12 (never before
                      arrival!).
                    </p>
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
                        <Camera size={22} />
                        <strong>Upload Child Photo</strong>
                        <span>Smiling front-facing portrait</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="skip-photo-nudge">
                  <p className="valentine-privacy-note" style={{ margin: 0 }}>
                    <Lock size={13} /> Photos stay private in your browser and
                    are never used to train AI.
                  </p>
                  <button
                    type="button"
                    className="inline-link-btn"
                    onClick={() => {
                      onChange({ characterMode: "illustrated" });
                      goToStep(9);
                    }}
                  >
                    Skip photos &amp; use generic characters instead &rarr;
                  </button>
                </div>
              </>
            ) : (
              <div className="generic-character-panel">
                <p className="generic-panel-intro">
                  <strong>No photo required!</strong> Leave these on{" "}
                  <em>Classic Storybook</em> for instant charm, or tap a look
                  for each character:
                </p>

                {(
                  [
                    { key: "giverLook", label: `${giverDisplay} (You)` },
                    { key: "partnerLook", label: `${partnerDisplay}` },
                    { key: "childLook", label: `${childDisplay}` },
                  ] as const
                ).map((person) => (
                  <div key={person.key} className="generic-person-row">
                    <span className="generic-person-label">{person.label}</span>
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

                <div className="form-group" style={{ marginTop: 14, marginBottom: 0 }}>
                  <label htmlFor="val-generic-extra">
                    Optional character details (one line)
                  </label>
                  <input
                    id="val-generic-extra"
                    type="text"
                    className="text-input"
                    placeholder="e.g., Jordan wears round glasses and a short beard; Maya has a messy bun"
                    value={data.genericAppearance.extraNote}
                    onChange={(e) =>
                      updateGenericLook("extraNote", e.target.value)
                    }
                  />
                </div>
              </div>
            )}

            {/* Compact Illustration Style Selector */}
            <div className="guided-art-style-box">
              <div className="valentine-art-toggle-bar">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Palette size={15} style={{ color: "var(--accent)" }} />
                  <div>
                    <strong style={{ fontSize: "0.9rem" }}>
                      Art Style: {data.artStyle}
                    </strong>
                    <span className="valentine-art-rec">
                      Warm Watercolor is recommended for heirloom couples books.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowArtStyles((v) => !v)}
                >
                  {showArtStyles ? "Hide Styles" : "Change Style"}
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

        {/* STEP 9: THE FINALE — PAGE 11 VERBATIM GIFT LETTER & CREATE */}
        {safeStep === 9 && (
          <div className="guided-stage-body">
            <span className="valentine-step-tag valentine-step-tag-gold">
              The Finale &bull; Page 11 (Printed Verbatim)
            </span>
            <h1 className="guided-question">
              Finish this sentence:{" "}
              <em>&ldquo;I knew it was you when...&rdquo;</em>
            </h1>
            <p className="guided-helper">
              This is the page {partnerDisplay} will keep forever. Your exact
              words are printed verbatim — never AI-paraphrased — opposite{" "}
              {data.characterMode === "photos" && data.couplePhoto
                ? "your framed real couple photo."
                : "an illustrated keepsake portrait of you two."}
            </p>

            <textarea
              id="val-knew-it"
              className="text-input valentine-gift-textarea"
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

            {/* Live Handwritten Page 11 Stationery Preview */}
            <div className="valentine-letter-preview">
              <span className="valentine-letter-kicker">
                Live Page 11 Preview (Exact Words)
              </span>
              <p className="valentine-letter-handwriting">
                {livePage11Preview}
              </p>
            </div>

            {/* Quick Story Review Strip */}
            <div className="guided-summary-box">
              <div className="guided-summary-head">
                <strong>Your Story at a Glance</strong>
                <span>Tap any item to tweak</span>
              </div>
              <div className="guided-summary-grid">
                <button
                  type="button"
                  className="summary-chip-btn"
                  onClick={() => goToStep(1)}
                >
                  <span>Names</span>
                  <strong>
                    {giverDisplay}, {partnerDisplay} &amp; {childDisplay}
                  </strong>
                  <Edit3 size={12} />
                </button>
                <button
                  type="button"
                  className="summary-chip-btn"
                  onClick={() => goToStep(2)}
                >
                  <span>Met</span>
                  <strong>{data.meetingPlace.trim() || data.meetingChip}</strong>
                  <Edit3 size={12} />
                </button>
                <button
                  type="button"
                  className="summary-chip-btn"
                  onClick={() => goToStep(3)}
                >
                  <span>Motif</span>
                  <strong>
                    {data.detailOnlyYouKnow.trim() || "Spilled iced coffee"}
                  </strong>
                  <Edit3 size={12} />
                </button>
                <button
                  type="button"
                  className="summary-chip-btn"
                  onClick={() => goToStep(5)}
                >
                  <span>Hard Chapter</span>
                  <strong>{data.hardChapterChip}</strong>
                  <Edit3 size={12} />
                </button>
                <button
                  type="button"
                  className="summary-chip-btn"
                  onClick={() => goToStep(6)}
                >
                  <span>Your Thing</span>
                  <strong>
                    {data.ordinaryMagic.trim() || "Sunday morning pancakes"}
                  </strong>
                  <Edit3 size={12} />
                </button>
                <button
                  type="button"
                  className="summary-chip-btn"
                  onClick={() => goToStep(8)}
                >
                  <span>Characters</span>
                  <strong>
                    {data.characterMode === "illustrated"
                      ? "Illustrated Characters (No Photo)"
                      : data.couplePhoto || data.childPhoto
                        ? "Real Photos Uploaded"
                        : "Illustrated Characters"}
                  </strong>
                  <Edit3 size={12} />
                </button>
              </div>
            </div>

            <div className="valentine-deadline-strip" style={{ marginTop: 16, marginBottom: 0 }}>
              <Calendar size={15} />
              <span>
                <strong>Print Cutoff:</strong> Order hardcover by{" "}
                <strong>Fri, Jan 29, 2027</strong> for Feb 12 delivery. Instant
                digital edition ready tonight.
              </span>
            </div>
          </div>
        )}

        {/* Guided Footer Navigation */}
        <div className="guided-footer-nav">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => goToStep(safeStep - 1)}
          >
            <ArrowLeft size={16} /> Back
          </button>

          {safeStep < TOTAL_GUIDED_STEPS ? (
            <div className="guided-footer-right">
              {safeStep >= 2 && safeStep <= 7 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => goToStep(safeStep + 1)}
                >
                  Skip for now
                </button>
              )}
              {safeStep === 8 &&
                data.characterMode === "photos" &&
                !data.couplePhoto &&
                !data.childPhoto && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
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
                className="btn btn-primary"
                onClick={handleNext}
              >
                {safeStep === 8 ? "Continue to Page 11" : "Continue"}
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="guided-footer-right">
              {aiConnected ? (
                <>
                  <button
                    id="val-generate-preview"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => validateAndGenerate(false)}
                  >
                    Quick Preview
                  </button>
                  <button
                    id="val-generate-ai"
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => validateAndGenerate(true)}
                  >
                    <Sparkles size={17} />
                    Create Illustrated Book
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={onOpenSettings}
                  >
                    <KeyRound size={14} /> Connect Gemini AI
                  </button>
                  <button
                    id="val-generate-preview"
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => validateAndGenerate(false)}
                  >
                    <Heart size={17} />
                    Preview Your 12-Spread Keepsake
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
