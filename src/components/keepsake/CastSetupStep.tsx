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
  isVacationOccasion,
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

function getVoiceOptions(isVacation: boolean): {
  id: VoiceStyle;
  label: string;
  desc: string;
}[] {
  if (isVacation) {
    return [
      {
        id: "gentle_rhyme",
        label: "Bedtime Read-Aloud Rhyme",
        desc: "Soft rhyming rhythm that locks memories in over 100 bedtime reads",
      },
      {
        id: "warm_literary",
        label: "Warm & Literary",
        desc: "Timeless heirloom prose written directly to your child",
      },
      {
        id: "conversational",
        label: "Playful & Conversational",
        desc: "Natural parent storytelling voice full of funny trip details",
      },
    ];
  }
  return [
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
}

function buildVacationPresets(cast: CastMetadata): {
  title: string;
  subtitle: string;
}[] {
  const child = cast.childName.trim();
  const dest = cast.tripDestination?.trim();
  const age = cast.childAgeOnTrip?.trim();
  const dates = cast.tripDates?.trim();

  return [
    {
      title:
        child && dest
          ? `The Trip ${child} Met ${dest}`
          : dest
            ? `The Trip You Met ${dest}`
            : "The Trip You'll Always Remember",
      subtitle: age
        ? `So You Never Forget Where We Went When You Were ${age}`
        : "So You Never Forget Where We Went Together",
    },
    {
      title: dest
        ? `For When You Go Back to ${dest}`
        : "For When You Go Back Someday",
      subtitle: dest
        ? `Our First Big Adventure in ${dest}`
        : "Our First Big Adventure Together",
    },
    {
      title: "Little Feet, Big World",
      subtitle:
        child && dates
          ? `${child}'s ${dates} Travel Keepsake`
          : dates
            ? `Our ${dates} Family Travel Keepsake`
            : "A Bedtime Travel Keepsake",
    },
  ];
}

export const CastSetupStep: React.FC<CastSetupStepProps> = ({
  project,
  whisperStatus,
  whisperProgress,
  onUpdateCast,
  onBack,
  onContinue,
}) => {
  const spec = getOccasionSpec(project.occasion);
  const isVacation = isVacationOccasion(project.occasion);
  const { cast } = project;
  const activeArtTheme = getIllustrationTheme(cast.illustrationThemeId);
  const voiceOptions = getVoiceOptions(isVacation);
  const titlePresets = isVacation
    ? buildVacationPresets(cast)
    : spec.titlePresets;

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
        <h2>
          {isVacation
            ? "Step 2 — Trip Details, Cast & Illustration Style"
            : "Step 2 — Cast, Theme & Illustration Style"}
        </h2>
        <p>
          {isVacation ? (
            <>
              Capture who went and where—your vacation photos will inspire brand-new{" "}
              <strong>{activeArtTheme.name}</strong> illustrations for a bedtime book
              they&apos;ll never outgrow.
            </>
          ) : (
            <>
              Pick your book&apos;s art world — your uploaded photos will inspire
              brand-new <strong>{activeArtTheme.name}</strong> illustrations across all
              28 pages.
            </>
          )}
        </p>
      </div>

      <div className="ks-form-grid">
        <div className="ks-card">
          <h3>
            {isVacation
              ? "Where did you go — and who was there?"
              : "Who is this book for?"}
          </h3>
          {isVacation ? (
            <div className="ks-fields-2col">
              <label className="ks-field">
                <span>Child&apos;s Name (Hero)</span>
                <input
                  type="text"
                  value={cast.childName}
                  placeholder="e.g. Leo"
                  onChange={(e) =>
                    onUpdateCast({
                      childName: e.target.value,
                      recipientName: e.target.value,
                    })
                  }
                />
              </label>
              <label className="ks-field">
                <span>Age on This Trip</span>
                <input
                  type="text"
                  value={cast.childAgeOnTrip || ""}
                  placeholder="e.g. 2½ years old"
                  onChange={(e) =>
                    onUpdateCast({ childAgeOnTrip: e.target.value })
                  }
                />
              </label>
              <label className="ks-field">
                <span>Destination</span>
                <input
                  type="text"
                  value={cast.tripDestination || ""}
                  placeholder="e.g. Maui, Hawaii"
                  onChange={(e) =>
                    onUpdateCast({ tripDestination: e.target.value })
                  }
                />
              </label>
              <label className="ks-field">
                <span>When You Went</span>
                <input
                  type="text"
                  value={cast.tripDates || ""}
                  placeholder="e.g. Summer 2026"
                  onChange={(e) => onUpdateCast({ tripDates: e.target.value })}
                />
              </label>
              <label className="ks-field">
                <span>Who Traveled (Authors)</span>
                <input
                  type="text"
                  value={cast.creatorName}
                  placeholder="e.g. Mom & Dad"
                  onChange={(e) =>
                    onUpdateCast({ creatorName: e.target.value })
                  }
                />
              </label>
              <label className="ks-field">
                <span>Travel Buddy / Lovey (optional)</span>
                <input
                  type="text"
                  value={cast.travelBuddy || ""}
                  placeholder="e.g. Mr. Bunny or Nana & Pop-Pop"
                  onChange={(e) =>
                    onUpdateCast({ travelBuddy: e.target.value })
                  }
                />
              </label>
            </div>
          ) : (
            <div className="ks-fields-2col">
              <label className="ks-field">
                <span>Recipient&apos;s Name</span>
                <input
                  type="text"
                  value={cast.recipientName}
                  placeholder="e.g. Maya"
                  onChange={(e) =>
                    onUpdateCast({ recipientName: e.target.value })
                  }
                />
              </label>
              <label className="ks-field">
                <span>How you call her</span>
                <input
                  type="text"
                  value={cast.recipientRole}
                  placeholder={spec.defaultRecipientRole}
                  onChange={(e) =>
                    onUpdateCast({ recipientRole: e.target.value })
                  }
                />
              </label>
              <label className="ks-field">
                <span>Your Name (Author)</span>
                <input
                  type="text"
                  value={cast.creatorName}
                  placeholder="e.g. Sam"
                  onChange={(e) =>
                    onUpdateCast({ creatorName: e.target.value })
                  }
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
                  onChange={(e) =>
                    onUpdateCast({ childBirthdate: e.target.value })
                  }
                />
              </label>
              <label className="ks-field">
                <span>Family Press Imprint</span>
                <input
                  type="text"
                  value={cast.imprintName}
                  placeholder="e.g. The Patel Family Press"
                  onChange={(e) =>
                    onUpdateCast({ imprintName: e.target.value })
                  }
                />
              </label>
            </div>
          )}
        </div>

        <div className="ks-card">
          <h3>Book Title &amp; Subtitle</h3>
          <div className="ks-chip-row">
            {titlePresets.map((preset) => {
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
            {voiceOptions.map((v) => {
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
          {isVacation
            ? "Capture 5 Vacation Memories"
            : "Begin 5-Act Milestone Loop"}{" "}
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
