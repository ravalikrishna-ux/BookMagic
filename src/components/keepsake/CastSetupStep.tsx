"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  MessageCircleHeart,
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
  getKeepsakeTheme,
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
  onSwitchToChat?: () => void;
}

const MOM_OCCASION_CHIPS = [
  "Mother's Day",
  "Valentine's Day",
  "Her Birthday",
  "Anniversary",
  "Just Because",
];

const AGE_CHIPS = ["1 yr", "2 yrs", "3 yrs", "4 yrs", "5+ yrs"];

const DESTINATION_CHIPS = [
  "Disney",
  "Japan",
  "Hawaii",
  "Paris",
  "Grandma's",
  "The Beach",
];

function buildMomTitlePresets(cast: CastMetadata): {
  title: string;
  subtitle: string;
}[] {
  const mom = cast.recipientName.trim() || "Mom";
  const occ = cast.occasionLabel || "Mother's Day";
  return [
    {
      title: `All the Reasons We Love You, ${mom}`,
      subtitle: `A ${occ} Keepsake`,
    },
    {
      title: `Watching You Be Mom`,
      subtitle: `For ${mom}, With All Our Love`,
    },
    {
      title: `Our Story, Chapter by Chapter`,
      subtitle: `A Personalized ${occ} Book for ${mom}`,
    },
  ];
}

function buildMemoryTitlePresets(cast: CastMetadata): {
  title: string;
  subtitle: string;
}[] {
  const child = cast.childName.trim();
  const dest = cast.tripDestination?.trim();
  const age = cast.childAgeOnTrip?.trim();

  return [
    {
      title:
        child && dest
          ? `${child}'s Big Adventure in ${dest}`
          : dest
            ? `Our Big Adventure in ${dest}`
            : child
              ? `${child}'s Unforgettable Adventure`
              : "The Trip You'll Always Remember",
      subtitle: age
        ? `So you never forget where we went at ${age}`
        : "A bedtime storybook to lock in the memory",
    },
    {
      title: dest
        ? `The Day ${child || "You"} Met ${dest}`
        : "Little Feet, Big World",
      subtitle: dest
        ? `Memories from ${dest} to read again & again`
        : "Our special trip, saved forever",
    },
    {
      title: dest
        ? `For When You Go Back to ${dest}`
        : "For When You Go Back Someday",
      subtitle: child
        ? `Made with love for ${child}`
        : "Our family memory keepsake",
    },
  ];
}

export const CastSetupStep: React.FC<CastSetupStepProps> = ({
  project,
  onUpdateCast,
  onBack,
  onContinue,
  onSwitchToChat,
}) => {
  const isMemoryBook = isVacationOccasion(project.occasion);
  const { cast } = project;
  const activeArtTheme = getIllustrationTheme(cast.illustrationThemeId);
  const activePaper = getKeepsakeTheme(cast.themeId);
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  const titlePresets = isMemoryBook
    ? buildMemoryTitlePresets(cast)
    : buildMomTitlePresets(cast);

  const coverTitle =
    cast.bookTitle.trim() || titlePresets[0].title;
  const coverSubtitle =
    cast.subtitle.trim() || titlePresets[0].subtitle;
  const coverByline = isMemoryBook
    ? `Saved for ${cast.childName.trim() || "Our Little Explorer"} by ${
        cast.creatorName.trim() || "Mom & Dad"
      }`
    : `For ${cast.recipientName.trim() || "Mom"} · Love, ${
        cast.creatorName.trim() || "Dad"
      }`;

  const coverPreviewImg = isMemoryBook
    ? "/images/cover-adventure.jpg"
    : "/images/valentine/cover.jpg";

  const handleQuickDestination = (place: string) => {
    const child = cast.childName.trim();
    const nextTitle = child
      ? `${child}'s Big Adventure in ${place}`
      : `Our Big Adventure in ${place}`;
    onUpdateCast({
      tripDestination: place,
      bookTitle: nextTitle,
    });
  };

  return (
    <div className="bm-personalize">
      <div className="bm-step-back-row">
        <button type="button" className="ks-btn ks-btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} /> Back to Books
        </button>
        {onSwitchToChat && (
          <button
            type="button"
            className="ks-btn ks-btn-secondary ks-btn-xs"
            onClick={onSwitchToChat}
          >
            <MessageCircleHeart size={14} /> Brainstorm With Story Guide
          </button>
        )}
      </div>

      <div className="bm-personalize-grid">
        {/* Left: Clean, Focused Personalization Controls */}
        <div className="bm-personalize-form">
          <div className="bm-form-header">
            <span className="bm-step-eyebrow">
              Step 1 of 4 &middot;{" "}
              {isMemoryBook ? "Memory Imprint Book" : "Gift for Mom"}
            </span>
            <h1>
              {isMemoryBook
                ? "Tell us about the trip"
                : "Personalize Mom's book"}
            </h1>
            <p>
              {isMemoryBook
                ? "Just a few quick details — next, you'll drop in your favorite photos and add captions."
                : "Add your names and pick an illustration style. You'll add your photos and 5 moments next."}
            </p>
          </div>

          {onSwitchToChat && (
            <div className="bm-switch-chat-callout">
              <div>
                <strong>Want help shaping the story arc first?</strong>
                <span>
                  Chat with our friendly Story Guide (Gemini 4 Hydrogen) and
                  suggest visual rules like &ldquo;remove my glasses&rdquo;.
                </span>
              </div>
              <button
                type="button"
                className="ks-btn ks-btn-secondary ks-btn-xs"
                onClick={onSwitchToChat}
              >
                <MessageCircleHeart size={13} /> Open Story Chat
              </button>
            </div>
          )}

          {/* Card 1: Essential Details */}
          <div className="bm-panel">
            {isMemoryBook ? (
              <>
                <div className="bm-fields-row">
                  <label className="ks-field">
                    <span>Child&apos;s Name</span>
                    <input
                      id="memory-child-name"
                      type="text"
                      value={cast.childName}
                      placeholder="e.g. Leo"
                      onChange={(e) => {
                        const val = e.target.value;
                        const dest = cast.tripDestination?.trim();
                        onUpdateCast({
                          childName: val,
                          recipientName: val,
                          ...(dest && val.trim()
                            ? {
                                bookTitle: `${val.trim()}'s Big Adventure in ${dest}`,
                              }
                            : {}),
                        });
                      }}
                    />
                  </label>
                  <label className="ks-field">
                    <span>Where did you go?</span>
                    <input
                      id="memory-destination"
                      type="text"
                      value={cast.tripDestination || ""}
                      placeholder="e.g. Disney World, Japan, Hawaii"
                      onChange={(e) => {
                        const val = e.target.value;
                        const child = cast.childName.trim();
                        onUpdateCast({
                          tripDestination: val,
                          ...(val.trim()
                            ? {
                                bookTitle: child
                                  ? `${child}'s Big Adventure in ${val.trim()}`
                                  : `Our Big Adventure in ${val.trim()}`,
                              }
                            : {}),
                        });
                      }}
                    />
                  </label>
                </div>

                <div className="bm-quick-chips-block">
                  <span className="bm-mini-label">Popular places</span>
                  <div className="ks-chip-row">
                    {DESTINATION_CHIPS.map((place) => (
                      <button
                        key={place}
                        type="button"
                        className={`ks-chip ${
                          cast.tripDestination === place ? "is-active" : ""
                        }`}
                        onClick={() => handleQuickDestination(place)}
                      >
                        {place}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bm-quick-chips-block">
                  <span className="bm-mini-label">
                    Child&apos;s age on this trip
                  </span>
                  <div className="ks-chip-row">
                    {AGE_CHIPS.map((age) => (
                      <button
                        key={age}
                        type="button"
                        className={`ks-chip ${
                          cast.childAgeOnTrip === age ? "is-active" : ""
                        }`}
                        onClick={() =>
                          onUpdateCast({
                            childAgeOnTrip: age,
                            subtitle: `So you never forget where we went at ${age}`,
                          })
                        }
                      >
                        {age}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="bm-quick-chips-block" style={{ marginTop: 0 }}>
                  <span className="bm-mini-label">What&apos;s the occasion?</span>
                  <div className="ks-chip-row">
                    {MOM_OCCASION_CHIPS.map((occ) => (
                      <button
                        key={occ}
                        type="button"
                        className={`ks-chip ${
                          (cast.occasionLabel || "Mother's Day") === occ
                            ? "is-active"
                            : ""
                        }`}
                        onClick={() =>
                          onUpdateCast({
                            occasionLabel: occ,
                            subtitle: `A ${occ} Keepsake`,
                          })
                        }
                      >
                        {occ}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bm-fields-row">
                  <label className="ks-field">
                    <span>Mom&apos;s Name</span>
                    <input
                      id="mom-recipient-name"
                      type="text"
                      value={cast.recipientName}
                      placeholder="e.g. Maya"
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateCast({
                          recipientName: val,
                          ...(val.trim()
                            ? {
                                bookTitle: `All the Reasons We Love You, ${val.trim()}`,
                              }
                            : {}),
                        });
                      }}
                    />
                  </label>
                  <label className="ks-field">
                    <span>Your Name (Dad)</span>
                    <input
                      id="mom-creator-name"
                      type="text"
                      value={cast.creatorName}
                      placeholder="e.g. Sam"
                      onChange={(e) =>
                        onUpdateCast({ creatorName: e.target.value })
                      }
                    />
                  </label>
                </div>

                <div className="bm-fields-row" style={{ marginTop: 12 }}>
                  <label className="ks-field">
                    <span>Child&apos;s Name(s) (optional)</span>
                    <input
                      id="mom-child-name"
                      type="text"
                      value={cast.childName}
                      placeholder="e.g. Leo"
                      onChange={(e) =>
                        onUpdateCast({ childName: e.target.value })
                      }
                    />
                  </label>
                  <label className="ks-field">
                    <span>Book Title</span>
                    <input
                      id="mom-book-title"
                      type="text"
                      value={cast.bookTitle}
                      placeholder={titlePresets[0].title}
                      onChange={(e) =>
                        onUpdateCast({ bookTitle: e.target.value })
                      }
                    />
                  </label>
                </div>
              </>
            )}

            {/* Title presets */}
            <div className="bm-quick-chips-block">
              <span className="bm-mini-label">Book Title Ideas</span>
              <div className="ks-chip-row">
                {titlePresets.map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    className={`ks-chip ${
                      cast.bookTitle === preset.title ? "is-active" : ""
                    }`}
                    onClick={() =>
                      onUpdateCast({
                        bookTitle: preset.title,
                        subtitle: preset.subtitle,
                      })
                    }
                  >
                    {preset.title}
                  </button>
                ))}
              </div>
              {isMemoryBook && (
                <label className="ks-field" style={{ marginTop: 10 }}>
                  <span>Custom Book Title</span>
                  <input
                    id="memory-book-title"
                    type="text"
                    value={cast.bookTitle}
                    placeholder={titlePresets[0].title}
                    onChange={(e) =>
                      onUpdateCast({ bookTitle: e.target.value })
                    }
                  />
                </label>
              )}
            </div>
          </div>

          {/* Card 2: Illustration Style Picker */}
          <div className="bm-panel">
            <div className="bm-panel-head">
              <div>
                <h3>
                  <Wand2 size={16} /> Pick Your Illustration Style
                </h3>
                <p>
                  AI converts your uploaded photos into cohesive storybook
                  artwork in this style.
                </p>
              </div>
              <span className="ks-count-badge">{activeArtTheme.name}</span>
            </div>

            <div className="bm-style-grid">
              {ILLUSTRATION_THEMES.slice(0, 6).map((art) => {
                const active =
                  (cast.illustrationThemeId || "pixar_realistic") === art.id;
                return (
                  <button
                    key={art.id}
                    type="button"
                    className={`bm-style-card ${active ? "is-active" : ""}`}
                    onClick={() =>
                      onUpdateCast({
                        illustrationThemeId: art.id as IllustrationThemeId,
                      })
                    }
                  >
                    <div
                      className="bm-style-swatch"
                      style={{
                        background: `linear-gradient(135deg, ${art.swatchColors[0]} 0%, ${art.swatchColors[1]} 55%, ${art.swatchColors[2]} 100%)`,
                      }}
                    >
                      <span>{art.badge}</span>
                      {active && (
                        <span className="bm-style-check">
                          <Check size={12} />
                        </span>
                      )}
                    </div>
                    <div className="bm-style-info">
                      <strong>{art.name}</strong>
                      <small>{art.tagline}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Advanced Options (Collapsed by default to keep UX effortless) */}
          <div className="bm-optional-accordion">
            <button
              type="button"
              className="bm-accordion-trigger"
              onClick={() => setShowMoreOptions((s) => !s)}
            >
              <span>
                <Sparkles size={14} /> More options (paper color, story tone
                &amp; author line)
              </span>
              {showMoreOptions ? (
                <ChevronUp size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
            </button>

            {showMoreOptions && (
              <div className="bm-accordion-body">
                {isMemoryBook && (
                  <label className="ks-field" style={{ marginBottom: 14 }}>
                    <span>From (Author line on cover)</span>
                    <input
                      type="text"
                      value={cast.creatorName}
                      placeholder="e.g. Mom & Dad"
                      onChange={(e) =>
                        onUpdateCast({ creatorName: e.target.value })
                      }
                    />
                  </label>
                )}

                <span className="bm-mini-label">Paper &amp; Ink Palette</span>
                <div className="ks-chip-row" style={{ marginBottom: 14 }}>
                  {KEEPSAKE_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`ks-chip ${
                        cast.themeId === t.id ? "is-active" : ""
                      }`}
                      onClick={() =>
                        onUpdateCast({ themeId: t.id as KeepsakeThemeId })
                      }
                    >
                      <span
                        className="bm-inline-dot"
                        style={{ background: t.accentHex }}
                      />
                      {t.name}
                    </button>
                  ))}
                </div>

                <span className="bm-mini-label">Story Tone</span>
                <div className="ks-chip-row">
                  {(
                    [
                      { id: "gentle_rhyme", label: "Bedtime Rhyme" },
                      { id: "warm_literary", label: "Warm & Heartfelt" },
                      { id: "conversational", label: "Playful & Casual" },
                    ] as { id: VoiceStyle; label: string }[]
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`ks-chip ${
                        cast.voiceStyle === v.id ? "is-active" : ""
                      }`}
                      onClick={() => onUpdateCast({ voiceStyle: v.id })}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bm-step-cta-bar">
            <button
              id="personalize-continue-btn"
              type="button"
              className="ks-btn ks-btn-primary ks-btn-lg"
              onClick={onContinue}
            >
              {isMemoryBook
                ? "Next: Pick Your Photos & Captions"
                : "Next: Add Photos & 5 Moments"}{" "}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Right: Sticky Live Hardcover Cover Preview */}
        <aside className="bm-live-cover-col" aria-label="Live book cover preview">
          <div className="bm-live-cover-sticky">
            <span className="bm-live-label">Live Cover Preview</span>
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
                    ? cast.tripDestination?.trim() || "Memory Imprint"
                    : cast.occasionLabel || "For Mom"}
                </span>
                <div className="bm-live-book-text">
                  <h2>{coverTitle}</h2>
                  <p>{coverSubtitle}</p>
                  <span className="bm-live-book-byline">{coverByline}</span>
                </div>
              </div>
            </div>

            <div className="bm-live-meta">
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
        </aside>
      </div>
    </div>
  );
};
