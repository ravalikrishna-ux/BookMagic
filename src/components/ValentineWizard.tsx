"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Camera,
  Check,
  Heart,
  KeyRound,
  Lock,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ART_STYLES, MAX_NAME_LENGTH } from "@/lib/constants";
import { compressImageFile } from "@/lib/imageUtils";
import { ValentineFormData } from "@/lib/types";
import {
  VALENTINE_ARRIVAL_OPTIONS,
  VALENTINE_HARD_CHAPTER_CHIPS,
  VALENTINE_INSPIRATION,
  VALENTINE_MEETING_CHIPS,
  buildVerbatimPage11Text,
} from "@/lib/valentineStory";

interface ValentineWizardProps {
  data: ValentineFormData;
  onChange: (patch: Partial<ValentineFormData>) => void;
  onResetDraft: () => void;
  onGenerate: (useLiveAi: boolean) => void;
  onReadSample?: () => void;
  aiConnected: boolean;
  onOpenSettings: () => void;
  error: string | null;
}

export const ValentineWizard: React.FC<ValentineWizardProps> = ({
  data,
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

  const completedCount = useMemo(() => {
    let count = 0;
    if (data.meetingPlace.trim() || data.meetingChip) count += 1;
    if (data.detailOnlyYouKnow.trim()) count += 1;
    if (data.privateLanguage.trim()) count += 1;
    if (data.hardChapterChip) count += 1;
    if (data.ordinaryMagic.trim()) count += 1;
    if (
      data.childName.trim() &&
      (data.childTraitGiver.trim() ||
        data.childTraitPartner.trim() ||
        data.couplePhoto ||
        data.childPhoto)
    ) {
      count += 1;
    }
    return count;
  }, [data]);

  const livePage11Preview = useMemo(() => buildVerbatimPage11Text(data), [data]);

  const handlePhotoUpload = async (
    target: "couplePhoto" | "childPhoto",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLocalError(null);
      const photo = await compressImageFile(file);
      onChange({ [target]: photo });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Could not process photo."
      );
    }
  };

  const validateAndGenerate = (useLiveAi: boolean) => {
    if (!data.giverName.trim() || !data.partnerName.trim()) {
      setLocalError(
        "Please enter both your name and your partner's name so we can personalize every spread."
      );
      return;
    }
    if (!data.childName.trim()) {
      setLocalError(
        "Please enter your child's name so we can weave them into the newest chapter."
      );
      return;
    }
    setLocalError(null);
    onGenerate(useLiveAi);
  };

  const privateLangSuggestions =
    data.privateLanguageKind === "nickname"
      ? VALENTINE_INSPIRATION.privateLanguageNickname
      : VALENTINE_INSPIRATION.privateLanguagePhrase;

  return (
    <div className="container wizard-shell valentine-wizard-shell">
      {/* Header Banner */}
      <div className="valentine-hero-card">
        <div className="valentine-hero-top">
          <span className="valentine-pill">
            <Heart size={13} fill="currentColor" />
            Valentine&apos;s Edition &bull; For New Parents (1 Child)
          </span>
          <div className="valentine-hero-meta">
            <span className="valentine-autosave-badge">
              <Check size={12} /> Auto-saved on device
            </span>
            {onReadSample && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onReadSample}
                style={{ padding: "5px 12px", fontSize: "0.8rem" }}
              >
                <BookOpen size={13} /> Read Sample
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onResetDraft}
              style={{ padding: "4px 10px", fontSize: "0.8rem" }}
            >
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        </div>

        <h1 className="valentine-title">Look What Love Made</h1>
        <p className="valentine-subtitle">
          Skip the generic cartoon form. Share <strong>six small, true things</strong>{" "}
          in under 4 minutes — each one has a job in your 12-spread hardcover (30
          print pages), closing with Page 11 printed verbatim in your own words.
        </p>

        <div className="valentine-deadline-strip">
          <Calendar size={15} />
          <span>
            <strong>Valentine&apos;s Print Cutoff:</strong> Order hardcover by{" "}
            <strong>Fri, Jan 29, 2027</strong> (Priority shipping for delivery
            by Fri, Feb 12). Instant digital edition stays open through Feb 14.
          </span>
        </div>

        <div className="valentine-progress-row" aria-label="Progress">
          <span>
            <strong>{completedCount} of 6</strong> true things filled
          </span>
          <div className="valentine-progress-track">
            <div
              className="valentine-progress-fill"
              style={{ width: `${Math.round((completedCount / 6) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {(localError || error) && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{localError || error}</span>
        </div>
      )}

      {/* Names Bar */}
      <section className="wizard-card valentine-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag">Who&apos;s in the Story</span>
          <span className="valentine-job-tag">Cover &amp; All 12 Spreads</span>
        </div>
        <div className="valentine-names-grid">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="val-giver">Your Name (Giver)</label>
            <input
              id="val-giver"
              type="text"
              className="text-input"
              placeholder="e.g., Jordan"
              maxLength={MAX_NAME_LENGTH}
              value={data.giverName}
              onChange={(e) => onChange({ giverName: e.target.value })}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="val-partner">Partner&apos;s Name (Recipient)</label>
            <input
              id="val-partner"
              type="text"
              className="text-input"
              placeholder="e.g., Maya"
              maxLength={MAX_NAME_LENGTH}
              value={data.partnerName}
              onChange={(e) => onChange({ partnerName: e.target.value })}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="val-child">Your Child&apos;s Name</label>
            <input
              id="val-child"
              type="text"
              className="text-input"
              placeholder="e.g., Leo"
              maxLength={MAX_NAME_LENGTH}
              value={data.childName}
              onChange={(e) => onChange({ childName: e.target.value })}
            />
          </div>
        </div>
      </section>

      {/* 1. The Meeting */}
      <section className="wizard-card valentine-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag">1. The Meeting</span>
          <span className="valentine-job-tag">Lands on Page 2</span>
        </div>
        <h2 className="valentine-card-title">Where did you two meet?</h2>
        <div className="chip-grid" style={{ marginBottom: 14 }}>
          {VALENTINE_MEETING_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`chip-btn ${data.meetingChip === chip.id ? "selected" : ""}`}
              onClick={() => onChange({ meetingChip: chip.id })}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <input
          id="val-meeting-place"
          type="text"
          className="text-input"
          placeholder="One specific line — e.g., Blue Bottle on 4th Street, or Sarah's rainy rooftop party"
          value={data.meetingPlace}
          onChange={(e) => onChange({ meetingPlace: e.target.value })}
        />
      </section>

      {/* 2. The Detail Only You Two Know */}
      <section className="wizard-card valentine-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag">
            2. The Detail Only You Two Know
          </span>
          <span className="valentine-job-tag">
            Recurring Motif &bull; Pages 1, 6, 12
          </span>
        </div>
        <h2 className="valentine-card-title">
          What&apos;s one tiny thing about that day only the two of you remember?
        </h2>
        <p className="valentine-card-hint">
          A concrete little detail works best — it opens Page 1, returns at the
          promise on Page 6, and closes the book like a signature on Page 12.
        </p>
        <input
          id="val-detail"
          type="text"
          className="text-input"
          placeholder="e.g., a spilled iced latte, the rainstorm outside, a borrowed green jacket"
          value={data.detailOnlyYouKnow}
          onChange={(e) => onChange({ detailOnlyYouKnow: e.target.value })}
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
      </section>

      {/* 3. Your Private Language */}
      <section className="wizard-card valentine-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag">3. Your Private Language</span>
          <span className="valentine-job-tag">Dialogue &bull; Pages 3 &amp; 10</span>
        </div>
        <h2 className="valentine-card-title">
          A nickname, inside joke, or phrase you always say to each other
        </h2>
        <div className="valentine-toggle-row">
          <button
            type="button"
            className={`chip-btn ${data.privateLanguageKind === "nickname" ? "selected" : ""}`}
            onClick={() => onChange({ privateLanguageKind: "nickname" })}
          >
            It&apos;s a nickname
          </button>
          <button
            type="button"
            className={`chip-btn ${data.privateLanguageKind === "phrase" ? "selected" : ""}`}
            onClick={() => onChange({ privateLanguageKind: "phrase" })}
          >
            It&apos;s a phrase / inside joke
          </button>
        </div>
        <input
          id="val-private-language"
          type="text"
          className="text-input"
          placeholder={
            data.privateLanguageKind === "nickname"
              ? "e.g., Honeybee, Bug, Captain"
              : "e.g., Same team, always — or Did you lock the door?"
          }
          value={data.privateLanguage}
          onChange={(e) => onChange({ privateLanguage: e.target.value })}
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
      </section>

      {/* 4. The Hard Chapter */}
      <section className="wizard-card valentine-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag">4. The Hard Chapter</span>
          <span className="valentine-job-tag">Honest Beat &bull; Page 5</span>
        </div>
        <h2 className="valentine-card-title">
          One honest season you weathered together
        </h2>
        <p className="valentine-card-hint">
          Told gently on one quiet page. Real love stories aren&apos;t greeting
          cards — the honesty on Page 5 earns the joy later.
        </p>
        <div className="chip-grid" style={{ marginBottom: 14 }}>
          {VALENTINE_HARD_CHAPTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`chip-btn ${data.hardChapterChip === chip.id ? "selected" : ""}`}
              onClick={() => onChange({ hardChapterChip: chip.id })}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <input
          id="val-hard-note"
          type="text"
          className="text-input"
          placeholder="Optional one line — e.g., two years of Sunday airport goodbyes"
          value={data.hardChapterNote}
          onChange={(e) => onChange({ hardChapterNote: e.target.value })}
        />
      </section>

      {/* 5. The Ordinary Magic */}
      <section className="wizard-card valentine-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag">5. The Ordinary Magic</span>
          <span className="valentine-job-tag">
            Before &amp; After Peak &bull; Pages 4 &amp; 10
          </span>
        </div>
        <h2 className="valentine-card-title">
          What&apos;s &ldquo;your thing&rdquo;?
        </h2>
        <p className="valentine-card-hint">
          A dish, a walk, a show, a Sunday habit. It appears once as just the
          two of you on Page 4, then redrawn on Page 10 with{" "}
          {data.childName.trim() || "your little one"} right in the middle of it.
        </p>
        <input
          id="val-ordinary-magic"
          type="text"
          className="text-input"
          placeholder="e.g., Sunday morning pancakes, or our 8 p.m. walk around the block"
          value={data.ordinaryMagic}
          onChange={(e) => onChange({ ordinaryMagic: e.target.value })}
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
      </section>

      {/* 6. The Child + Photos */}
      <section className="wizard-card valentine-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag">6. The Child &amp; Photos</span>
          <span className="valentine-job-tag">
            Newest Chapter &bull; Pages 8–10 + Framed Print
          </span>
        </div>
        <h2 className="valentine-card-title">
          What&apos;s one thing {data.childName.trim() || "your child"} does
          that&apos;s so <em>you two</em>?
        </h2>

        <div className="valentine-traits-grid">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="val-trait-giver">
              From {data.giverName.trim() || "you"}
            </label>
            <input
              id="val-trait-giver"
              type="text"
              className="text-input"
              placeholder="e.g., my eyebrows"
              value={data.childTraitGiver}
              onChange={(e) => onChange({ childTraitGiver: e.target.value })}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="val-trait-partner">
              From {data.partnerName.trim() || "your partner"}
            </label>
            <input
              id="val-trait-partner"
              type="text"
              className="text-input"
              placeholder="e.g., her stubbornness"
              value={data.childTraitPartner}
              onChange={(e) => onChange({ childTraitPartner: e.target.value })}
            />
          </div>
        </div>

        <div className="form-group" style={{ marginTop: 18 }}>
          <label>How should we illustrate Page 8 (&ldquo;Making Room&rdquo;)?</label>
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

        {/* Couple + Child Photo Uploaders */}
        <div className="valentine-photos-grid">
          <div className="valentine-photo-box">
            <label>Couple Photo</label>
            <p className="valentine-photo-hint">
              Guides illustrations across Pages 1–12 and prints framed opposite
              your letter on Page 11.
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
                style={{ marginTop: 8, fontSize: "0.85rem", padding: "8px 12px" }}
                placeholder={`Optional cue: e.g., ${data.giverName.trim() || "I'm"} on the left, ${data.partnerName.trim() || "partner"} on the right`}
                value={data.couplePhotoCue}
                onChange={(e) => onChange({ couplePhotoCue: e.target.value })}
              />
            )}
          </div>

          <div className="valentine-photo-box">
            <label>{data.childName.trim() || "Child"}&apos;s Photo</label>
            <p className="valentine-photo-hint">
              Used for the cover and Pages 9, 10 &amp; 12 (never added before
              their arrival on Page 9!).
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

        <p className="valentine-privacy-note">
          <Lock size={13} /> Photos stay private in your browser and are never
          sold or used to train AI models.
        </p>
      </section>

      {/* Page 11 — THE GIFT PAGE (Verbatim) */}
      <section className="wizard-card valentine-gift-card">
        <div className="valentine-card-head">
          <span className="valentine-step-tag valentine-step-tag-gold">
            The Gift Page &bull; Page 11
          </span>
          <span className="valentine-job-tag">
            Printed Verbatim &bull; Never AI-Paraphrased
          </span>
        </div>
        <h2 className="valentine-card-title">
          Finish this sentence: <em>&ldquo;I knew it was you when...&rdquo;</em>
        </h2>
        <p className="valentine-card-hint">
          This is the page that makes the book a forever keepsake. Your exact
          words are printed on stationery opposite your framed couple photo.
        </p>

        <textarea
          id="val-knew-it"
          className="text-input valentine-gift-textarea"
          rows={2}
          placeholder="e.g., you laughed until you cried over burnt toast and didn't care at all"
          value={data.knewItWasYouWhen}
          onChange={(e) => onChange({ knewItWasYouWhen: e.target.value })}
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

        {/* Live Verbatim Page 11 Preview */}
        <div className="valentine-letter-preview">
          <span className="valentine-letter-kicker">
            Live Page 11 Preview (Exact Words)
          </span>
          <p className="valentine-letter-handwriting">{livePage11Preview}</p>
        </div>
      </section>

      {/* Collapsible Art Style + Submit */}
      <section className="wizard-card valentine-card">
        <div className="valentine-art-toggle-bar">
          <div>
            <strong>Illustration Style: {data.artStyle}</strong>
            <span className="valentine-art-rec">
              Warm Watercolor &amp; Gouache give the most natural 3-person
              likeness across 12 spreads.
            </span>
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
          <div className="style-grid" style={{ marginTop: 14 }}>
            {ART_STYLES.map((style) => (
              <button
                key={style.id}
                type="button"
                className={`style-card ${data.artStyle === style.id ? "selected" : ""}`}
                onClick={() => onChange({ artStyle: style.id })}
              >
                <strong>{style.label}</strong>
                <span>{style.description}</span>
              </button>
            ))}
          </div>
        )}

        <div className="valentine-submit-bar">
          {aiConnected ? (
            <>
              <button
                id="val-generate-ai"
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => validateAndGenerate(true)}
              >
                <Sparkles size={18} />
                Create Illustrated Valentine&apos;s Book (12 Spreads)
              </button>
              <button
                id="val-generate-preview"
                type="button"
                className="btn btn-secondary"
                onClick={() => validateAndGenerate(false)}
              >
                Instant Template Preview
              </button>
            </>
          ) : (
            <>
              <button
                id="val-generate-preview"
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => validateAndGenerate(false)}
              >
                <Heart size={18} />
                Preview Your 12-Spread Keepsake Free
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onOpenSettings}
              >
                <KeyRound size={15} /> Connect Gemini AI for Custom Portraits
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
