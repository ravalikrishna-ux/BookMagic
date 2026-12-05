"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { CATALOG_BOOKS } from "@/lib/catalog";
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
import {
  AdventureFormData,
  CharacterFace,
  ChildQuality,
  SavedHeroProfile,
} from "@/lib/types";

interface AdventureWizardProps {
  data: AdventureFormData;
  savedHeroes: SavedHeroProfile[];
  onChange: (patch: Partial<AdventureFormData>) => void;
  onResetDraft: () => void;
  onBrowseCatalog: () => void;
  onGenerate: (useLiveAi: boolean) => void;
  aiConnected: boolean;
  onOpenSettings: () => void;
  error: string | null;
}

export const AdventureWizard: React.FC<AdventureWizardProps> = ({
  data,
  savedHeroes,
  onChange,
  onResetDraft,
  onBrowseCatalog,
  onGenerate,
  aiConnected,
  onOpenSettings,
  error,
}) => {
  const [localError, setLocalError] = useState<string | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(
    () => !data.catalogBookId
  );
  const mainFileInputRef = useRef<HTMLInputElement>(null);

  const selectedCatalogBook = useMemo(
    () => CATALOG_BOOKS.find((b) => b.id === data.catalogBookId) || null,
    [data.catalogBookId]
  );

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

  const handleApplySavedHero = (hero: SavedHeroProfile) => {
    setLocalError(null);
    onChange({
      childName: hero.name,
      childAge: hero.age,
      photo: hero.photo,
    });
  };

  const handleAddExtraCharacter = (defaultRole = "Sibling") => {
    if (data.extraCharacters.length >= 3) return;
    const newChar: CharacterFace = {
      id: `face-${Date.now()}`,
      name: "",
      role: defaultRole,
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

  const handleSubmit = (useLiveAi: boolean) => {
    if (!data.childName.trim()) {
      setLocalError("Please enter your child's first name.");
      return;
    }
    if (useLiveAi && !data.photo) {
      setLocalError(
        "Upload one clear face photo of your child so BookMagic can illustrate their face on every page!"
      );
      return;
    }
    setLocalError(null);
    onGenerate(useLiveAi);
  };

  const uploadedFaceCount =
    (data.photo ? 1 : 0) +
    data.extraCharacters.filter((c) => c.photo).length;

  const hasDraftInput =
    Boolean(data.childName.trim()) ||
    Boolean(data.photo) ||
    Boolean(data.favoriteDetail.trim()) ||
    data.extraCharacters.length > 0;

  const currentArtLabel =
    ART_STYLES.find((s) => s.id === data.artStyle)?.label || data.artStyle;
  const currentNarrativeLabel =
    NARRATIVE_STYLES.find((n) => n.id === (data.narrativeStyle || "rhyme"))
      ?.label || "Bouncy Rhyme";
  const currentLengthLabel =
    data.pageCount === 4
      ? "12p Booklet"
      : data.pageCount === 6
        ? "16p Booklet"
        : "24p Hardcover";

  return (
    <div className="container wizard-wrapper">
      <div className="wizard-header">
        <h1>
          {selectedCatalogBook
            ? `Personalize "${selectedCatalogBook.title}"`
            : "Personalize Your Storybook"}
        </h1>
        <p>
          Upload one clear photo and enter your child&apos;s name to see a free
          personalized preview in minutes — no account needed.
        </p>
      </div>

      {/* Selected Story Blueprint Banner */}
      {selectedCatalogBook && (
        <div className="selected-book-banner">
          <img
            src={selectedCatalogBook.coverImage}
            alt={selectedCatalogBook.title}
            className="selected-book-thumb"
          />
          <div style={{ flex: 1 }}>
            <span className="outcome-badge">
              {selectedCatalogBook.outcomeBadge}
            </span>
            <h3>{selectedCatalogBook.title}</h3>
            <p>{selectedCatalogBook.description}</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onBrowseCatalog}
          >
            <ArrowLeft size={14} /> Change Book
          </button>
        </div>
      )}

      {/* 1-Tap Saved Child Hero Profiles */}
      {savedHeroes.length > 0 && (
        <div className="saved-heroes-bar">
          <span className="saved-heroes-label">
            <UserCheck size={14} /> Reuse saved character:
          </span>
          <div className="chip-group">
            {savedHeroes.map((hero) => (
              <button
                key={hero.id}
                type="button"
                className="saved-hero-chip"
                onClick={() => handleApplySavedHero(hero)}
              >
                {hero.photo && (
                  <img src={hero.photo.dataUrl} alt={hero.name} />
                )}
                <span>{`${hero.name} (Age ${hero.age})`}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="wizard-card">
        {(error || localError) && (
          <div className="alert-error" role="alert">
            <AlertCircle size={18} />
            <span>{localError || error}</span>
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 18,
          }}
        >
          <div>
            <h2 className="wizard-step-title">
              1. Upload your child&apos;s photo &amp; name
            </h2>
            <p className="wizard-step-subtitle" style={{ marginBottom: 0 }}>
              One clear, front-facing photo gives the closest likeness on the
              cover and every illustrated page.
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

        {/* Field 1: Prominent Photo Dropzone */}
        <div className="form-field" style={{ marginBottom: 20 }}>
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
                  : "Upload a clear photo of your child"}
              </strong>
              <span
                style={{
                  display: "block",
                  fontSize: "0.86rem",
                  color: "var(--ink-muted)",
                  marginBottom: 8,
                }}
              >
                Well-lit, front-facing photo where your child&apos;s face is
                prominent and smiling.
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
          <span className="photo-privacy-note">
            <Lock size={12} /> Photo Privacy Promise: Used strictly to
            illustrate your book. Never sold or used to train AI models.
          </span>
        </div>

        {/* Field 2: Name + Age */}
        <div className="form-grid" style={{ marginBottom: 20 }}>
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
              onChange={(e) => onChange({ childAge: Number(e.target.value) })}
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

        {/* Field 3: Contextual Co-Stars (Auto-open for Better Together books) */}
        <div className="extra-faces-section" style={{ marginBottom: 20 }}>
          <div className="extra-faces-header">
            <div>
              <span className="form-label">
                {selectedCatalogBook?.defaultCoStarRole
                  ? `Include ${selectedCatalogBook.coStarLabel.replace("Starring ", "")}`
                  : "Add a Sibling, Parent, Grandparent, or Pet (Optional)"}
              </span>
              <p
                style={{
                  margin: "2px 0 0",
                  fontSize: "0.82rem",
                  color: "var(--ink-subtle)",
                }}
              >
                {`Upload their photo so they appear right alongside ${data.childName.trim() || "your child"} in the illustrations.`}
              </p>
            </div>
            {data.extraCharacters.length < 3 && (
              <button
                id="adv-add-face-btn"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  handleAddExtraCharacter(
                    selectedCatalogBook?.defaultCoStarRole || "Sibling"
                  )
                }
              >
                <UserPlus size={14} /> Add Co-Star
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
                    placeholder={
                      char.role === "Pet"
                        ? "Pet's name (e.g., Biscuit)"
                        : char.role === "Grandparent"
                          ? "Name (e.g., Grandma Rose)"
                          : "Name (e.g., Sam)"
                    }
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

        {/* Collapsible Optional Customization Drawer */}
        <div className="customize-drawer">
          <button
            id="adv-toggle-customize"
            type="button"
            className="customize-drawer-trigger"
            aria-expanded={customizeOpen}
            onClick={() => setCustomizeOpen((prev) => !prev)}
          >
            <div className="customize-trigger-left">
              <SlidersHorizontal size={16} />
              <div>
                <strong>
                  Customize Art Style, Verse &amp; Dedication (Optional)
                </strong>
                <span>
                  {`${currentArtLabel} • ${currentNarrativeLabel} • ${currentLengthLabel}`}
                </span>
              </div>
            </div>
            <span className="customize-toggle-label">
              {customizeOpen ? (
                <>
                  Hide <ChevronUp size={15} />
                </>
              ) : (
                <>
                  Edit <ChevronDown size={15} />
                </>
              )}
            </span>
          </button>

          {customizeOpen && (
            <div className="customize-drawer-body">
              <div className="form-field" style={{ marginBottom: 22 }}>
                <span className="form-label">Illustration Art Style</span>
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

              <div className="form-field" style={{ marginBottom: 22 }}>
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

              {!selectedCatalogBook && (
                <div className="form-field" style={{ marginBottom: 22 }}>
                  <span className="form-label">Story World</span>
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
              )}

              <div className="form-field" style={{ marginBottom: 22 }}>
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

              <div className="form-grid" style={{ marginBottom: 18 }}>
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
                  <span className="form-label">Story Focus &amp; Print Length</span>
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
                    placeholder="e.g., Seattle, our yellow kitchen"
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
                    onChange={(e) =>
                      onChange({ favoriteDetail: e.target.value })
                    }
                    placeholder="e.g., blue dinosaur, yellow boots, teddy"
                  />
                </div>

                <div className="form-field full">
                  <label htmlFor="adv-dedication" className="form-label">
                    Personal Dedication Note (Optional)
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
            </div>
          )}
        </div>

        {!aiConnected && (
          <div className="mode-callout">
            <div>
              <strong>Connect Gemini AI for face-personalized art:</strong>{" "}
              Without a Gemini API key, BookMagic creates a free Template
              Preview with sample placeholder art.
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

        <div className="wizard-footer">
          <button
            id="adv-back-catalog"
            type="button"
            className="btn btn-ghost"
            onClick={onBrowseCatalog}
          >
            <ArrowLeft size={16} /> All Books
          </button>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {aiConnected && (
              <button
                id="adv-template-preview-btn"
                type="button"
                className="btn btn-secondary"
                onClick={() => handleSubmit(false)}
              >
                Quick Template Preview
              </button>
            )}
            <button
              id="adv-generate-btn"
              type="button"
              className="btn btn-primary"
              onClick={() => handleSubmit(aiConnected)}
            >
              <Sparkles size={16} />
              {aiConnected
                ? uploadedFaceCount > 1
                  ? `Preview Your Book (${uploadedFaceCount} Faces) — Free`
                  : `Preview ${data.childName.trim() || "Your Child"}'s Book — Free`
                : "Create Free Template Preview"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
