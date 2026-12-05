"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Heart,
  KeyRound,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  ART_STYLES,
  HOBBY_OPTIONS,
  MAX_NAME_LENGTH,
  MILESTONE_OPTIONS,
  STORY_TONES,
} from "@/lib/constants";
import { compressImageFile } from "@/lib/imageUtils";
import { FamilyFormData } from "@/lib/types";

interface FamilyWizardProps {
  data: FamilyFormData;
  step: number;
  onStepChange: (step: number) => void;
  onChange: (patch: Partial<FamilyFormData>) => void;
  onResetDraft: () => void;
  onGenerate: (useLiveAi: boolean) => void;
  aiConnected: boolean;
  onOpenSettings: () => void;
  error: string | null;
}

const STEPS = [
  { id: 1, label: "Your Family" },
  { id: 2, label: "The Beginning" },
  { id: 3, label: "Memories" },
  { id: 4, label: "Tone & Binding" },
];

export const FamilyWizard: React.FC<FamilyWizardProps> = ({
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateParent = (index: number, name: string) => {
    const trimmed = name.slice(0, MAX_NAME_LENGTH);
    const next = data.parents.map((p, i) =>
      i === index ? { ...p, name: trimmed } : p
    );
    onChange({ parents: next });
  };

  const addChild = () => {
    onChange({
      children: [
        ...data.children,
        { id: `c-${Date.now()}`, name: "", role: "Child" },
      ],
    });
  };

  const updateChild = (index: number, name: string) => {
    const trimmed = name.slice(0, MAX_NAME_LENGTH);
    const next = data.children.map((c, i) =>
      i === index ? { ...c, name: trimmed } : c
    );
    onChange({ children: next });
  };

  const removeChild = (index: number) => {
    onChange({ children: data.children.filter((_, i) => i !== index) });
  };

  const toggleChip = (
    list: string[],
    item: string,
    key: "sharedHobbies" | "bigMilestones"
  ) => {
    const exists = list.includes(item);
    onChange({
      [key]: exists ? list.filter((i) => i !== item) : [...list, item],
    });
  };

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
    if (step === 1 && !data.parents.some((p) => p.name.trim())) {
      setLocalError("Please enter at least one parent's name.");
      return;
    }
    setLocalError(null);
    onStepChange(Math.min(step + 1, 4));
  };

  const hasDraftInput =
    data.parents.some((p) => p.name.trim()) ||
    data.children.some((c) => c.name.trim()) ||
    Boolean(data.meetingLocation.trim()) ||
    data.sharedHobbies.length > 0 ||
    data.bigMilestones.length > 0;

  return (
    <div className="container wizard-wrapper">
      <div className="wizard-header">
        <h1>The Story of Us</h1>
        <p>
          Create a heartwarming picture book that tells your children how your
          family was built with love.
        </p>
      </div>

      <div className="stepper" aria-label="Family story steps">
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
                <h2 className="wizard-step-title">Meet the family</h2>
                <p className="wizard-step-subtitle">
                  Add parents, children, any beloved pets, and an optional
                  family photo for cover inspiration.
                </p>
              </div>
              {hasDraftInput && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onResetDraft}
                >
                  <RotateCcw size={14} /> Reset
                </button>
              )}
            </div>

            <div className="form-grid" style={{ marginBottom: 22 }}>
              {data.parents.map((parent, idx) => (
                <div key={parent.id} className="form-field">
                  <div className="label-row">
                    <label
                      htmlFor={`fam-parent-${idx}`}
                      className="form-label"
                    >
                      {`Parent ${idx + 1} Name ${idx === 0 ? "*" : "(Optional)"}`}
                    </label>
                    <span className="char-counter">
                      {`${parent.name.length}/${MAX_NAME_LENGTH}`}
                    </span>
                  </div>
                  <input
                    id={`fam-parent-${idx}`}
                    type="text"
                    maxLength={MAX_NAME_LENGTH}
                    className="input"
                    value={parent.name}
                    onChange={(e) => updateParent(idx, e.target.value)}
                    placeholder={idx === 0 ? "e.g., Priya" : "e.g., Daniel"}
                  />
                </div>
              ))}
            </div>

            <div className="form-field" style={{ marginBottom: 22 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span className="form-label">Children</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={addChild}
                >
                  <Plus size={14} /> Add Child
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {data.children.map((child, idx) => (
                  <div
                    key={child.id}
                    style={{ display: "flex", gap: 10, alignItems: "center" }}
                  >
                    <input
                      type="text"
                      maxLength={MAX_NAME_LENGTH}
                      className="input"
                      value={child.name}
                      onChange={(e) => updateChild(idx, e.target.value)}
                      placeholder={`Child ${idx + 1} name (e.g., Maya)`}
                    />
                    {data.children.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removeChild(idx)}
                        aria-label="Remove child"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="form-field" style={{ marginBottom: 22 }}>
              <label htmlFor="fam-pets" className="form-label">
                Family Pets (Optional)
              </label>
              <input
                id="fam-pets"
                type="text"
                maxLength={60}
                className="input"
                value={data.pets}
                onChange={(e) => onChange({ pets: e.target.value })}
                placeholder="e.g., Biscuit the golden doodle"
              />
            </div>

            <div className="form-field">
              <span className="form-label">Family Photo (Optional)</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                style={{ display: "none" }}
              />
              <div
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
                    alt="Uploaded family preview"
                    className="upload-preview"
                  />
                ) : (
                  <div className="upload-icon-box">
                    <Camera size={26} />
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <strong style={{ display: "block", marginBottom: 4 }}>
                    {data.photo
                      ? "Family photo uploaded — click to change"
                      : "Add a favorite family photo"}
                  </strong>
                  <span
                    style={{ fontSize: "0.85rem", color: "var(--ink-muted)" }}
                  >
                    Used as illustration inspiration for your storybook cover.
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
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="wizard-step-title">How it all began</h2>
            <p className="wizard-step-subtitle">
              Share the little spark that started your story — kids love hearing
              how their parents met.
            </p>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="fam-location" className="form-label">
                  Where did you meet?
                </label>
                <input
                  id="fam-location"
                  type="text"
                  maxLength={80}
                  className="input"
                  value={data.meetingLocation}
                  onChange={(e) =>
                    onChange({ meetingLocation: e.target.value })
                  }
                  placeholder="e.g., A cozy coffee shop in Seattle"
                />
              </div>
              <div className="form-field">
                <label htmlFor="fam-date" className="form-label">
                  When was it?
                </label>
                <input
                  id="fam-date"
                  type="text"
                  maxLength={40}
                  className="input"
                  value={data.meetingDate}
                  onChange={(e) => onChange({ meetingDate: e.target.value })}
                  placeholder="e.g., Autumn 2018"
                />
              </div>
              <div className="form-field full">
                <label htmlFor="fam-impression" className="form-label">
                  First impression or favorite memory from the beginning
                </label>
                <textarea
                  id="fam-impression"
                  maxLength={240}
                  className="textarea"
                  value={data.firstImpression}
                  onChange={(e) =>
                    onChange({ firstImpression: e.target.value })
                  }
                  placeholder="e.g., We laughed so hard over spilled tea that we lost track of time until the shop closed."
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="wizard-step-title">
              Shared hobbies &amp; big milestones
            </h2>
            <p className="wizard-step-subtitle">
              Tap any moments and traditions that fit your family (leave
              unselected if you prefer).
            </p>

            <div className="form-field" style={{ marginBottom: 24 }}>
              <span className="form-label">Things We Love Doing Together</span>
              <div className="chip-group">
                {HOBBY_OPTIONS.map((hobby) => (
                  <button
                    key={hobby}
                    type="button"
                    className={`chip-btn ${
                      data.sharedHobbies.includes(hobby) ? "selected" : ""
                    }`}
                    onClick={() =>
                      toggleChip(data.sharedHobbies, hobby, "sharedHobbies")
                    }
                  >
                    {hobby}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field" style={{ marginBottom: 24 }}>
              <span className="form-label">Big Milestones Along the Way</span>
              <div className="chip-group">
                {MILESTONE_OPTIONS.map((milestone) => (
                  <button
                    key={milestone}
                    type="button"
                    className={`chip-btn ${
                      data.bigMilestones.includes(milestone) ? "selected" : ""
                    }`}
                    onClick={() =>
                      toggleChip(data.bigMilestones, milestone, "bigMilestones")
                    }
                  >
                    {milestone}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="fam-values" className="form-label">
                Our Family Values
              </label>
              <input
                id="fam-values"
                type="text"
                maxLength={140}
                className="input"
                value={data.familyValues}
                onChange={(e) => onChange({ familyValues: e.target.value })}
                placeholder="e.g., Kindness, curiosity, and always cheering each other on"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="wizard-step-title">
              Choose tone, art &amp; dedication
            </h2>
            <p className="wizard-step-subtitle">
              Decide how your story should sound when read aloud at bedtime.
            </p>

            <div className="form-field" style={{ marginBottom: 22 }}>
              <span className="form-label">Storytelling Tone</span>
              <div className="option-grid-2">
                {STORY_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    className={`choice-card ${
                      data.tone === tone.id ? "selected" : ""
                    }`}
                    onClick={() => onChange({ tone: tone.id })}
                  >
                    <strong>{tone.label}</strong>
                    <span>{tone.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field" style={{ marginBottom: 22 }}>
              <span className="form-label">Illustration Style</span>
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

            <div className="form-field">
              <label htmlFor="fam-dedication" className="form-label">
                Dedication Page Note
              </label>
              <textarea
                id="fam-dedication"
                maxLength={240}
                className="textarea"
                rows={3}
                value={data.dedication}
                onChange={(e) => onChange({ dedication: e.target.value })}
              />
            </div>

            {!aiConnected && (
              <div className="mode-callout">
                <div>
                  <strong>Connect Gemini AI for bespoke family art:</strong>{" "}
                  Without a Gemini API key, BookMagic creates a Template Preview
                  using sample placeholder illustrations.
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
            type="button"
            className="btn btn-ghost"
            onClick={() => onStepChange(Math.max(step - 1, 1))}
            disabled={step === 1}
          >
            <ArrowLeft size={16} /> Back
          </button>

          {step < 4 ? (
            <button
              id="fam-next-btn"
              type="button"
              className="btn btn-sage"
              onClick={handleNext}
            >
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {aiConnected && (
                <button
                  id="fam-template-preview-btn"
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onGenerate(false)}
                >
                  Template Preview
                </button>
              )}
              <button
                id="fam-generate-btn"
                type="button"
                className="btn btn-sage"
                onClick={() => onGenerate(aiConnected)}
              >
                <Heart size={16} />
                {aiConnected
                  ? "Write & Illustrate Our Story"
                  : "Create Template Preview"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
