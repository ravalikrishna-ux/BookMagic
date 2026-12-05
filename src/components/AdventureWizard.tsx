"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  KeyRound,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  ADVENTURE_THEMES,
  ART_STYLES,
  LEARNING_GOALS,
  OCCASIONS,
} from "@/lib/constants";
import { compressImageFile } from "@/lib/imageUtils";
import { AdventureFormData } from "@/lib/types";

interface AdventureWizardProps {
  data: AdventureFormData;
  onChange: (patch: Partial<AdventureFormData>) => void;
  onGenerate: (useLiveAi: boolean) => void;
  aiConnected: boolean;
  onOpenSettings: () => void;
  error: string | null;
}

const STEPS = [
  { id: 1, label: "The Star" },
  { id: 2, label: "Adventure & Style" },
  { id: 3, label: "Dedication & Bind" },
];

export const AdventureWizard: React.FC<AdventureWizardProps> = ({
  data,
  onChange,
  onGenerate,
  aiConnected,
  onOpenSettings,
  error,
}) => {
  const [step, setStep] = useState(1);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLocalError(null);
      const photo = await compressImageFile(file);
      onChange({ photo });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Could not process photo."
      );
    }
  };

  const handleNext = () => {
    if (step === 1 && !data.childName.trim()) {
      setLocalError("Please enter your child's first name to star in the book.");
      return;
    }
    setLocalError(null);
    setStep((prev) => Math.min(prev + 1, 3));
  };

  const handleBack = () => {
    setLocalError(null);
    setStep((prev) => Math.max(prev - 1, 1));
  };

  return (
    <div className="container wizard-wrapper">
      <div className="wizard-header">
        <h1>Adventure Storybook Studio</h1>
        <p>
          Craft a personalized picture book starring your child, complete with
          custom art and a keepsake dedication.
        </p>
      </div>

      <div className="stepper" aria-label="Storybook wizard steps">
        {STEPS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`step-node ${step === s.id ? "active" : ""} ${
              step > s.id ? "done" : ""
            }`}
            onClick={() => {
              if (s.id < step || (s.id > step && data.childName.trim())) {
                setLocalError(null);
                setStep(s.id);
              }
            }}
          >
            <span className="step-num">
              {step > s.id ? <Check size={13} /> : s.id}
            </span>
            {s.label}
          </button>
        ))}
      </div>

      <div className="wizard-card">
        {(error || localError) && (
          <div className="alert-error" role="alert">
            <AlertCircle size={18} />
            <span>{localError || error}</span>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 className="wizard-step-title">Who is the star of this story?</h2>
            <p className="wizard-step-subtitle">
              Tell us a little about your child. Uploading a photo lets Gemini
              illustrate them right onto the cover and every page.
            </p>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="adv-child-name" className="form-label">
                  Child&apos;s First Name *
                </label>
                <input
                  id="adv-child-name"
                  type="text"
                  className="input"
                  value={data.childName}
                  onChange={(e) => onChange({ childName: e.target.value })}
                  placeholder="e.g., Maya, Leo, Aarav"
                />
              </div>

              <div className="form-field">
                <label htmlFor="adv-child-age" className="form-label">
                  Child&apos;s Age (adjusts reading level)
                </label>
                <select
                  id="adv-child-age"
                  className="select"
                  value={data.childAge}
                  onChange={(e) =>
                    onChange({ childAge: Number(e.target.value) })
                  }
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((age) => (
                    <option key={age} value={age}>
                      {age} {age === 1 ? "year old" : "years old"}
                      {age <= 2
                        ? " (Board book rhythm)"
                        : age <= 4
                          ? " (Toddler read-aloud)"
                          : " (Early reader)"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field full">
                <label className="form-label">
                  Child&apos;s Photo (Optional — turns into illustrated character art)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  style={{ display: "none" }}
                />
                <div
                  id="adv-photo-dropzone"
                  className="upload-zone"
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  {data.photo ? (
                    <img
                      src={data.photo.dataUrl}
                      alt="Uploaded child preview"
                      className="upload-preview"
                    />
                  ) : (
                    <div className="upload-icon-box">
                      <Camera size={28} />
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <strong style={{ display: "block", marginBottom: 4 }}>
                      {data.photo
                        ? "Photo ready! Click to swap photo"
                        : "Upload a clear front-facing photo"}
                    </strong>
                    <span
                      style={{ fontSize: "0.85rem", color: "var(--ink-muted)" }}
                    >
                      PNG, JPG, or WEBP — resized automatically in your browser
                      for fast, private illustration.
                    </span>
                  </div>
                  {data.photo && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChange({ photo: null });
                      }}
                    >
                      <Trash2 size={15} /> Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="form-field full">
                <label htmlFor="adv-favorite-detail" className="form-label">
                  Favorite Toy, Pet, or Special Detail (Optional)
                </label>
                <input
                  id="adv-favorite-detail"
                  type="text"
                  className="input"
                  value={data.favoriteDetail}
                  onChange={(e) => onChange({ favoriteDetail: e.target.value })}
                  placeholder="e.g., their blue dinosaur Barnaby, red rain boots, or puppy Biscuit"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="wizard-step-title">
              Choose the adventure, goal &amp; illustration style
            </h2>
            <p className="wizard-step-subtitle">
              Shape the world {data.childName || "your child"} will explore and
              what you&apos;d like the story to celebrate.
            </p>

            <div className="form-field" style={{ marginBottom: 24 }}>
              <span className="form-label">Adventure Theme</span>
              <div className="option-grid-3">
                {ADVENTURE_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-choice-card ${
                      data.theme === theme.id ? "selected" : ""
                    }`}
                    onClick={() => onChange({ theme: theme.id })}
                  >
                    <img
                      src={theme.artwork}
                      alt={theme.label}
                      className="theme-choice-thumb"
                    />
                    <div className="theme-choice-body">
                      <strong>{theme.label}</strong>
                      <span>{theme.description}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field" style={{ marginBottom: 24 }}>
              <span className="form-label">Story Purpose</span>
              <div className="option-grid-3">
                {LEARNING_GOALS.map((goal) => (
                  <button
                    key={goal.id}
                    type="button"
                    className={`choice-card ${
                      data.goal === goal.id ? "selected" : ""
                    }`}
                    onClick={() => onChange({ goal: goal.id })}
                  >
                    <strong>{goal.title}</strong>
                    <span>{goal.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 22 }}>
              <div className="form-field">
                <span className="form-label">Occasion</span>
                <div className="chip-group">
                  {OCCASIONS.map((occ) => (
                    <button
                      key={occ}
                      type="button"
                      className={`chip-btn ${
                        data.occasion === occ ? "selected" : ""
                      }`}
                      onClick={() => onChange({ occasion: occ })}
                    >
                      {occ}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <span className="form-label">Book Length</span>
                <div className="chip-group">
                  {([4, 6, 8] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={`chip-btn ${
                        data.pageCount === count ? "selected" : ""
                      }`}
                      onClick={() => onChange({ pageCount: count })}
                    >
                      {count} Pages
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="form-field">
              <span className="form-label">Illustration Style</span>
              <div className="option-grid-2">
                {ART_STYLES.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    className={`choice-card ${
                      data.artStyle === style.id ? "selected" : ""
                    }`}
                    onClick={() => onChange({ artStyle: style.id })}
                  >
                    <strong>{style.label}</strong>
                    <span>{style.description}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="wizard-step-title">Add a personal dedication</h2>
            <p className="wizard-step-subtitle">
              Printed in warm handwritten script on the opening page of{" "}
              {data.childName || "your child"}&apos;s book.
            </p>

            <div className="form-field" style={{ marginBottom: 20 }}>
              <label htmlFor="adv-dedication" className="form-label">
                Dedication Message
              </label>
              <textarea
                id="adv-dedication"
                className="textarea"
                rows={4}
                value={data.dedication}
                onChange={(e) => onChange({ dedication: e.target.value })}
                placeholder={`To our dearest ${data.childName || "little one"}, may you always find magic in every day. Love, Mom & Dad`}
              />
            </div>

            <div className="form-field" style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  cursor: "pointer",
                  fontSize: "0.92rem",
                }}
              >
                <input
                  type="checkbox"
                  checked={data.includePhotoSpots}
                  onChange={(e) =>
                    onChange({ includePhotoSpots: e.target.checked })
                  }
                />
                <span>
                  Include scrapbook photo callouts like{" "}
                  <strong>[Photo of {data.childName || "Child"}]</strong> inside
                  the story for physical printing
                </span>
              </label>
            </div>

            {!aiConnected && (
              <div className="mode-callout">
                <div>
                  <strong>Instant Magic Preview Ready:</strong> No Gemini API
                  key is connected yet. You can generate a personalized Magic
                  Preview right now, or connect a Gemini key for bespoke AI text
                  &amp; custom illustrations.
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onOpenSettings}
                >
                  <KeyRound size={14} /> Add Gemini Key
                </button>
              </div>
            )}
          </div>
        )}

        <div className="wizard-footer">
          <button
            id="adv-back-btn"
            type="button"
            className="btn btn-ghost"
            onClick={handleBack}
            disabled={step === 1}
          >
            <ArrowLeft size={16} /> Back
          </button>

          {step < 3 ? (
            <button
              id="adv-next-btn"
              type="button"
              className="btn btn-primary"
              onClick={handleNext}
            >
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {aiConnected && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onGenerate(false)}
                >
                  Quick Preview
                </button>
              )}
              <button
                id="adv-generate-btn"
                type="button"
                className="btn btn-primary"
                onClick={() => onGenerate(aiConnected)}
              >
                <Sparkles size={16} />
                {aiConnected
                  ? "Illustrate My Book with Gemini"
                  : "Create Magic Preview Book"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
