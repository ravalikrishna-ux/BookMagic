"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  KeyRound,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  ADVENTURE_THEMES,
  ART_STYLES,
  CHILD_QUALITIES,
  LEARNING_GOALS,
  MAX_NAME_LENGTH,
  NARRATIVE_STYLES,
  OCCASIONS,
} from "@/lib/constants";
import { compressImageFile } from "@/lib/imageUtils";
import { AdventureFormData, CharacterFace, ChildQuality } from "@/lib/types";

interface AdventureWizardProps {
  data: AdventureFormData;
  step: number;
  onStepChange: (step: number) => void;
  onChange: (patch: Partial<AdventureFormData>) => void;
  onResetDraft: () => void;
  onGenerate: (useLiveAi: boolean) => void;
  aiConnected: boolean;
  onOpenSettings: () => void;
  error: string | null;
}

const STEPS = [
  { id: 1, label: "1. Upload Face & Star" },
  { id: 2, label: "2. Book Type & Art Style" },
];

export const AdventureWizard: React.FC<AdventureWizardProps> = ({
  data,
  step,
  onStepChange,
  onChange,
  onResetDraft,
  onGenerate,
  aiConnected,
  onOpenSettings,
  error,
}) => {
  const [localError, setLocalError] = useState<string | null>(null);
  const mainFileInputRef = useRef<HTMLInputElement>(null);

  const handleMainPhotoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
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

  const handleAddExtraCharacter = () => {
    if (data.extraCharacters.length >= 3) return;
    const newChar: CharacterFace = {
      id: `face-${Date.now()}`,
      name: "",
      role: "Sibling",
      photo: null,
    };
    onChange({ extraCharacters: [...data.extraCharacters, newChar] });
  };

  const handleUpdateExtraCharacter = (
    id: string,
    patch: Partial<CharacterFace>
  ) => {
    onChange({
      extraCharacters: data.extraCharacters.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    });
  };

  const handleExtraPhotoSelect = async (
    id: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLocalError(null);
      const photo = await compressImageFile(file);
      handleUpdateExtraCharacter(id, { photo });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Could not process photo."
      );
    }
  };

  const handleRemoveExtraCharacter = (id: string) => {
    onChange({
      extraCharacters: data.extraCharacters.filter((c) => c.id !== id),
    });
  };

  const handleNext = () => {
    if (!data.childName.trim()) {
      setLocalError("Please enter your child's first name.");
      return;
    }
    if (aiConnected && !data.photo) {
      setLocalError(
        "Please upload a clear face photo of your child so Gemini can put their face into the book!"
      );
      return;
    }
    setLocalError(null);
    onStepChange(2);
  };

  const uploadedFaceCount =
    (data.photo ? 1 : 0) +
    data.extraCharacters.filter((c) => c.photo).length;

  const hasDraftInput =
    Boolean(data.childName.trim()) ||
    Boolean(data.photo) ||
    Boolean(data.favoriteDetail.trim()) ||
    data.extraCharacters.length > 0;

  return (
    <div className="container wizard-wrapper">
      <div className="wizard-header">
        <h1>Create Your BookMagic Storybook</h1>
        <p>
          Upload a clear photo of your child&apos;s face, pick the book type and
          art style, and watch them step right into every illustrated page.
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
              if (s.id < step) {
                setLocalError(null);
                onStepChange(s.id);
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
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <h2 className="wizard-step-title">
                  Upload a prominent face photo of your child
                </h2>
                <p className="wizard-step-subtitle">
                  Gemini AI preserves your child&apos;s exact face in the art
                  style you choose so they star on the cover and every page of
                  the book.
                </p>
              </div>
              {hasDraftInput && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onResetDraft}
                  title="Clear draft and start over"
                >
                  <RotateCcw size={14} /> Reset
                </button>
              )}
            </div>

            {/* Primary Face Upload Hero */}
            <div className="form-field" style={{ marginBottom: 24 }}>
              <input
                ref={mainFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleMainPhotoSelect}
                style={{ display: "none" }}
              />
              <div
                id="adv-photo-dropzone"
                className={`upload-zone face-upload-hero ${
                  data.photo ? "has-photo" : ""
                }`}
                role="button"
                tabIndex={0}
                onClick={() => mainFileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    mainFileInputRef.current?.click();
                  }
                }}
              >
                {data.photo ? (
                  <img
                    src={data.photo.dataUrl}
                    alt="Uploaded child face preview"
                    className="upload-preview face-preview-lg"
                  />
                ) : (
                  <div className="upload-icon-box">
                    <Camera size={30} />
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <strong
                    style={{
                      display: "block",
                      fontSize: "1.05rem",
                      marginBottom: 4,
                    }}
                  >
                    {data.photo
                      ? "Face photo ready! Tap to swap photo"
                      : "Tap to upload your child's photo"}
                  </strong>
                  <span
                    style={{
                      display: "block",
                      fontSize: "0.86rem",
                      color: "var(--ink-muted)",
                      marginBottom: 8,
                    }}
                  >
                    Best results: clear, well-lit, front-facing photo where your
                    child&apos;s face is prominent and smiling.
                  </span>
                  <div className="face-tips-row">
                    <span>Clear face</span>
                    <span>Good lighting</span>
                    <span>No sunglasses</span>
                  </div>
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

            <div className="form-grid" style={{ marginBottom: 24 }}>
              <div className="form-field">
                <div className="label-row">
                  <label htmlFor="adv-child-name" className="form-label">
                    Child&apos;s First Name *
                  </label>
                  <span
                    className={`char-counter ${
                      data.childName.length >= MAX_NAME_LENGTH ? "at-limit" : ""
                    }`}
                  >
                    {`${data.childName.length}/${MAX_NAME_LENGTH}`}
                  </span>
                </div>
                <input
                  id="adv-child-name"
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  className="input"
                  value={data.childName}
                  onChange={(e) =>
                    onChange({
                      childName: e.target.value.slice(0, MAX_NAME_LENGTH),
                    })
                  }
                  placeholder="e.g., Maya, Leo, Aarav"
                />
              </div>

              <div className="form-field">
                <label htmlFor="adv-child-age" className="form-label">
                  Child&apos;s Age
                </label>
                <select
                  id="adv-child-age"
                  className="select"
                  value={data.childAge}
                  onChange={(e) =>
                    onChange({ childAge: Number(e.target.value) })
                  }
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((age) => {
                    const level =
                      age <= 2
                        ? "Board book"
                        : age <= 4
                          ? "Toddler read-aloud"
                          : "Early reader";
                    return (
                      <option key={age} value={age}>
                        {`${age} ${age === 1 ? "year old" : "years old"} (${level})`}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Optional Additional Faces (Sibling, Parent, Pet) */}
            <div className="extra-faces-section">
              <div className="extra-faces-header">
                <div>
                  <span className="form-label">
                    Want more faces in the book? (Optional)
                  </span>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: "0.82rem",
                      color: "var(--ink-subtle)",
                    }}
                  >
                    {`Add a sibling, parent, grandparent, or pet so they appear right alongside ${data.childName.trim() || "your child"}.`}
                  </p>
                </div>
                {data.extraCharacters.length < 3 && (
                  <button
                    id="adv-add-face-btn"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleAddExtraCharacter}
                  >
                    <UserPlus size={14} /> Add Face
                  </button>
                )}
              </div>

              {data.extraCharacters.length > 0 && (
                <div className="extra-faces-list">
                  {data.extraCharacters.map((char) => (
                    <div key={char.id} className="extra-face-row">
                      <label className="extra-face-upload">
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={(e) => handleExtraPhotoSelect(char.id, e)}
                        />
                        {char.photo ? (
                          <img
                            src={char.photo.dataUrl}
                            alt={char.name || "Co-star face"}
                          />
                        ) : (
                          <span>
                            <Plus size={18} />
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        maxLength={MAX_NAME_LENGTH}
                        className="input"
                        value={char.name}
                        onChange={(e) =>
                          handleUpdateExtraCharacter(char.id, {
                            name: e.target.value.slice(0, MAX_NAME_LENGTH),
                          })
                        }
                        placeholder="Name (e.g., Sam)"
                      />
                      <select
                        className="select"
                        value={char.role}
                        onChange={(e) =>
                          handleUpdateExtraCharacter(char.id, {
                            role: e.target.value,
                          })
                        }
                      >
                        <option value="Sibling">Sibling</option>
                        <option value="Mom">Mom</option>
                        <option value="Dad">Dad</option>
                        <option value="Grandparent">Grandparent</option>
                        <option value="Best Friend">Best Friend</option>
                        <option value="Pet">Pet</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleRemoveExtraCharacter(char.id)}
                        aria-label="Remove character"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="wizard-step-title">
              Pick the book type &amp; illustration art style
            </h2>
            <p className="wizard-step-subtitle">
              {`Gemini will illustrate ${data.childName.trim() || "your child"}'s uploaded face into this exact world and art style.`}
            </p>

            <div className="form-field" style={{ marginBottom: 24 }}>
              <span className="form-label">Type of Book</span>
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
              <span className="form-label">Art Style</span>
              <div className="option-grid-3">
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

            <div className="form-field" style={{ marginBottom: 24 }}>
              <span className="form-label">Storytelling Style</span>
              <div className="option-grid-3">
                {NARRATIVE_STYLES.map((ns) => (
                  <button
                    key={ns.id}
                    type="button"
                    className={`choice-card ${
                      (data.narrativeStyle || "rhyme") === ns.id
                        ? "selected"
                        : ""
                    }`}
                    onClick={() => onChange({ narrativeStyle: ns.id })}
                  >
                    <strong>{ns.label}</strong>
                    <span>{ns.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field" style={{ marginBottom: 24 }}>
              <span className="form-label">
                Child&apos;s Superpowers to Celebrate (Pick up to 2)
              </span>
              <div className="chip-group">
                {CHILD_QUALITIES.map((q: ChildQuality) => {
                  const selected = (data.qualities || []).includes(q);
                  return (
                    <button
                      key={q}
                      type="button"
                      className={`chip-btn ${selected ? "selected" : ""}`}
                      onClick={() => {
                        const current = data.qualities || [];
                        if (selected) {
                          onChange({
                            qualities: current.filter((item) => item !== q),
                          });
                        } else {
                          const next =
                            current.length >= 2
                              ? [...current.slice(1), q]
                              : [...current, q];
                          onChange({ qualities: next });
                        }
                      }}
                    >
                      {q}
                    </button>
                  );
                })}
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
                <span className="form-label">Story Focus &amp; Pages</span>
                <div className="chip-group" style={{ marginBottom: 8 }}>
                  {LEARNING_GOALS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      className={`chip-btn ${
                        data.goal === g.id ? "selected" : ""
                      }`}
                      onClick={() => onChange({ goal: g.id })}
                    >
                      {g.id}
                    </button>
                  ))}
                </div>
                <div className="chip-group">
                  {([4, 6, 8] as const).map((count) => {
                    const label =
                      count === 4
                        ? "4 Scenes (12p Booklet)"
                        : count === 6
                          ? "6 Scenes (16p Booklet)"
                          : "8 Scenes (24p Hardcover)";
                    return (
                      <button
                        key={count}
                        type="button"
                        className={`chip-btn ${
                          data.pageCount === count ? "selected" : ""
                        }`}
                        onClick={() => onChange({ pageCount: count })}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <span
                  style={{
                    fontSize: "0.76rem",
                    color: "var(--ink-subtle)",
                    marginTop: 4,
                  }}
                >
                  All lengths export to Lulu Direct PDFs — bonus keepsake pages
                  are added automatically if needed to meet Lulu&apos;s 24p
                  Hardcover or 32p Paperback minimums.
                </span>
              </div>

              <div className="form-field">
                <label htmlFor="adv-hometown" className="form-label">
                  Hometown or Cozy Place (Optional)
                </label>
                <input
                  id="adv-hometown"
                  type="text"
                  maxLength={60}
                  className="input"
                  value={data.hometown || ""}
                  onChange={(e) => onChange({ hometown: e.target.value })}
                  placeholder="e.g., Seattle, our yellow kitchen, Grandma's porch"
                />
              </div>

              <div className="form-field">
                <label htmlFor="adv-favorite-detail" className="form-label">
                  Favorite Toy or Detail (Optional)
                </label>
                <input
                  id="adv-favorite-detail"
                  type="text"
                  maxLength={80}
                  className="input"
                  value={data.favoriteDetail}
                  onChange={(e) => onChange({ favoriteDetail: e.target.value })}
                  placeholder="e.g., blue dinosaur, yellow boots, teddy"
                />
              </div>

              <div className="form-field full">
                <label htmlFor="adv-dedication" className="form-label">
                  Dedication Note (Optional)
                </label>
                <input
                  id="adv-dedication"
                  type="text"
                  maxLength={240}
                  className="input"
                  value={data.dedication}
                  onChange={(e) => onChange({ dedication: e.target.value })}
                  placeholder={`For ${data.childName.trim() || "our star"}, with all our love!`}
                />
              </div>
            </div>

            {!aiConnected && (
              <div className="mode-callout">
                <div>
                  <strong>Connect Gemini AI for face-personalized art:</strong>{" "}
                  Without a Gemini API key, BookMagic creates a Template Preview
                  with sample placeholder art.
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
            onClick={() => {
              setLocalError(null);
              onStepChange(1);
            }}
            disabled={step === 1}
          >
            <ArrowLeft size={16} /> Back
          </button>

          {step === 1 ? (
            <button
              id="adv-next-btn"
              type="button"
              className="btn btn-primary"
              onClick={handleNext}
            >
              Choose Book &amp; Art Style <ArrowRight size={16} />
            </button>
          ) : (
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {aiConnected && (
                <button
                  id="adv-template-preview-btn"
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onGenerate(false)}
                >
                  Template Preview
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
                  ? uploadedFaceCount > 1
                    ? `Generate Book (${uploadedFaceCount} Faces)`
                    : `Generate Book with ${data.childName.trim() || "Child"}'s Face`
                  : "Create Template Preview"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
