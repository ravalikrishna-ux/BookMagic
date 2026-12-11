"use client";

import React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Mic,
  Palette,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  CastMetadata,
  ILLUSTRATION_THEMES,
  IllustrationThemeId,
  KEEPSAKE_THEMES,
  KeepsakeProject,
  KeepsakeThemeId,
  VoiceStyle,
  getIllustrationTheme,
  getOccasionSpec,
} from "@/lib/keepsakeTypes";
import { WhisperEngineStatus } from "@/lib/useLocalWhisper";

interface CastSetupStepProps {
  project: KeepsakeProject;
  whisperStatus: WhisperEngineStatus;
  whisperProgress: number;
  onUpdateCast: (patch: Partial<CastMetadata>) => void;
  onBack: () => void;
  onContinue: () => void;
}

const VOICE_OPTIONS: { id: VoiceStyle; label: string; desc: string }[] = [
  {
    id: "warm_literary",
    label: "Warm & Literary",
    desc: "Understated, timeless heirloom prose",
  },
  {
    id: "conversational",
    label: "Honest & Conversational",
    desc: "Natural, down-to-earth father's voice",
  },
  {
    id: "gentle_rhyme",
    label: "Gentle Rhyme",
    desc: "Soft read-aloud rhythm for bedtime",
  },
];

export const CastSetupStep: React.FC<CastSetupStepProps> = ({
  project,
  whisperStatus,
  whisperProgress,
  onUpdateCast,
  onBack,
  onContinue,
}) => {
  const spec = getOccasionSpec(project.occasion);
  const { cast } = project;
  const activeArtTheme = getIllustrationTheme(cast.illustrationThemeId);

  return (
    <div className="ks-step ks-cast-step">
      <div className="ks-step-topbar">
        <button type="button" className="ks-btn ks-btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} /> Change Occasion
        </button>

        <div className="ks-whisper-pill">
          {whisperStatus === "ready" ? (
            <>
              <Check size={14} /> Private voice ready (on-device)
            </>
          ) : whisperStatus === "loading" ? (
            <>
              <Loader2 size={14} className="ks-spin" /> Warming local Whisper{" "}
              {whisperProgress > 0 ? `${whisperProgress}%` : "..."}
            </>
          ) : (
            <>
              <Mic size={14} /> On-device voice ready when you are
            </>
          )}
        </div>
      </div>

      <div className="ks-section-head">
        <span className="ks-kicker">{spec.badge} Edition</span>
        <h2>Step 2 &mdash; Cast, Theme &amp; Illustration Style</h2>
        <p>
          Pick your book&apos;s art world — your uploaded photos will inspire brand-new{" "}
          <strong>{activeArtTheme.name}</strong> illustrations across all 28 pages.
        </p>
      </div>

      <div className="ks-form-grid">
        <div className="ks-card">
          <h3>Who is this book for?</h3>
          <div className="ks-fields-2col">
            <label className="ks-field">
              <span>Recipient&apos;s Name</span>
              <input
                type="text"
                value={cast.recipientName}
                placeholder="e.g. Maya"
                onChange={(e) => onUpdateCast({ recipientName: e.target.value })}
              />
            </label>
            <label className="ks-field">
              <span>How you call her</span>
              <input
                type="text"
                value={cast.recipientRole}
                placeholder={spec.defaultRecipientRole}
                onChange={(e) => onUpdateCast({ recipientRole: e.target.value })}
              />
            </label>
            <label className="ks-field">
              <span>Your Name (Author)</span>
              <input
                type="text"
                value={cast.creatorName}
                placeholder="e.g. Sam"
                onChange={(e) => onUpdateCast({ creatorName: e.target.value })}
              />
            </label>
            <label className="ks-field">
              <span>Baby / Child&apos;s Name</span>
              <input
                type="text"
                value={cast.childName}
                placeholder="e.g. Leo"
                onChange={(e) => onUpdateCast({ childName: e.target.value })}
              />
            </label>
            <label className="ks-field">
              <span>Baby&apos;s Birthdate (optional)</span>
              <input
                type="text"
                value={cast.childBirthdate}
                placeholder="e.g. Oct 14, 2025"
                onChange={(e) => onUpdateCast({ childBirthdate: e.target.value })}
              />
            </label>
            <label className="ks-field">
              <span>Family Press Imprint</span>
              <input
                type="text"
                value={cast.imprintName}
                placeholder="e.g. The Patel Family Press"
                onChange={(e) => onUpdateCast({ imprintName: e.target.value })}
              />
            </label>
          </div>
        </div>

        <div className="ks-card">
          <h3>Book Title &amp; Subtitle</h3>
          <div className="ks-chip-row">
            {spec.titlePresets.map((preset) => {
              const active = cast.bookTitle === preset.title;
              return (
                <button
                  key={preset.title}
                  type="button"
                  className={`ks-chip ${active ? "is-active" : ""}`}
                  onClick={() =>
                    onUpdateCast({
                      bookTitle: preset.title,
                      subtitle: preset.subtitle,
                    })
                  }
                >
                  {preset.title}
                </button>
              );
            })}
          </div>
          <div className="ks-fields-2col" style={{ marginTop: 12 }}>
            <label className="ks-field">
              <span>Custom Title</span>
              <input
                type="text"
                value={cast.bookTitle}
                onChange={(e) => onUpdateCast({ bookTitle: e.target.value })}
              />
            </label>
            <label className="ks-field">
              <span>Cover Subtitle</span>
              <input
                type="text"
                value={cast.subtitle}
                onChange={(e) => onUpdateCast({ subtitle: e.target.value })}
              />
            </label>
          </div>
        </div>

        {/* Full-width Book Illustration Theme Picker */}
        <div className="ks-card ks-card-full">
          <div className="ks-card-head">
            <div>
              <h3>
                <Wand2 size={16} /> Book Illustration Theme
              </h3>
              <p className="ks-muted">
                Instead of pasting raw photos, we use your photos as creative inspiration to
                illustrate a cohesive storybook in this style.
              </p>
            </div>
            <span className="ks-count-badge">{activeArtTheme.name}</span>
          </div>
          <div className="ks-art-theme-grid">
            {ILLUSTRATION_THEMES.map((art) => {
              const active = (cast.illustrationThemeId || "pixar_realistic") === art.id;
              return (
                <button
                  key={art.id}
                  type="button"
                  className={`ks-art-theme-card ${active ? "is-active" : ""}`}
                  onClick={() =>
                    onUpdateCast({
                      illustrationThemeId: art.id as IllustrationThemeId,
                    })
                  }
                >
                  <div
                    className="ks-art-theme-banner"
                    style={{
                      background: `linear-gradient(135deg, ${art.swatchColors[0]} 0%, ${art.swatchColors[1]} 55%, ${art.swatchColors[2]} 100%)`,
                    }}
                  >
                    <span className="ks-art-theme-badge">{art.badge}</span>
                    {active && (
                      <span className="ks-art-theme-check">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <div className="ks-art-theme-body">
                    <strong>{art.name}</strong>
                    <small>{art.tagline}</small>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ks-card">
          <h3>
            <Palette size={16} /> Heirloom Paper &amp; Ink Palette
          </h3>
          <div className="ks-theme-grid">
            {KEEPSAKE_THEMES.map((theme) => {
              const active = cast.themeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  className={`ks-theme-swatch ${active ? "is-active" : ""}`}
                  onClick={() =>
                    onUpdateCast({ themeId: theme.id as KeepsakeThemeId })
                  }
                >
                  <span
                    className="ks-swatch-preview"
                    style={{
                      background: theme.paperHex,
                      borderColor: theme.accentHex,
                    }}
                  >
                    <span
                      className="ks-swatch-dot"
                      style={{ background: theme.accentHex }}
                    />
                    <span
                      className="ks-swatch-dot"
                      style={{ background: theme.secondaryHex }}
                    />
                  </span>
                  <span className="ks-swatch-info">
                    <strong>{theme.name}</strong>
                    <small>{theme.tagline}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ks-card">
          <h3>
            <Sparkles size={16} /> Narrative Polish Voice
          </h3>
          <div className="ks-voice-grid">
            {VOICE_OPTIONS.map((v) => {
              const active = cast.voiceStyle === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`ks-voice-card ${active ? "is-active" : ""}`}
                  onClick={() => onUpdateCast({ voiceStyle: v.id })}
                >
                  <strong>{v.label}</strong>
                  <span>{v.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="ks-step-footer">
        <button type="button" className="ks-btn ks-btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} /> Back
        </button>
        <button
          type="button"
          className="ks-btn ks-btn-primary ks-btn-lg"
          onClick={onContinue}
        >
          Begin 5-Act Milestone Loop <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
