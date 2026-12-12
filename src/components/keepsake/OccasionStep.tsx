"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Baby,
  BookHeart,
  Compass,
  Flower2,
  Heart,
  Mic,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CastMetadata,
  KeepsakeProject,
  OCCASION_SPECS,
  OccasionId,
  getOccasionSpec,
} from "@/lib/keepsakeTypes";

interface OccasionStepProps {
  savedProjects: KeepsakeProject[];
  onSelectOccasion: (
    occasion: OccasionId,
    initialCast?: Partial<CastMetadata>
  ) => void;
  onResumeProject: (project: KeepsakeProject) => void;
  onDeleteProject: (projectId: string) => void;
}

function getOccasionIcon(id: OccasionId) {
  switch (id) {
    case "family_vacation":
      return <Compass size={20} />;
    case "valentines":
      return <Heart size={20} />;
    case "mothers_day":
      return <Flower2 size={20} />;
    case "first_birthday":
      return <Baby size={20} />;
    default:
      return <BookHeart size={20} />;
  }
}

interface MemoryFadeInfo {
  ageLabel: string;
  retentionPct: number;
  retentionLabel: string;
  insight: string;
}

function getMemoryFadeInfo(age: number): MemoryFadeInfo {
  if (age <= 2) {
    return {
      ageLabel: age === 1 ? "1 year old" : "2 years old",
      retentionPct: age === 1 ? 2 : 5,
      retentionLabel: age === 1 ? "~0–2%" : "~5%",
      insight:
        "Almost none of this trip survives childhood amnesia—unless bedtime re-reads turn it into a story they carry until they go back themselves.",
    };
  }
  if (age === 3) {
    return {
      ageLabel: "3 years old",
      retentionPct: 14,
      retentionLabel: "~10–15%",
      insight:
        "Only hazy flashes survive past age 7. Without a book, they won't truly know this place until they visit again on their own someday.",
    };
  }
  if (age === 4) {
    return {
      ageLabel: "4 years old",
      retentionPct: 28,
      retentionLabel: "~25–30%",
      insight:
        "Big moments fade fast unless you anchor the tiny obsessions, funny quotes, and who held their hand while it's still fresh.",
    };
  }
  if (age === 5) {
    return {
      ageLabel: "5 years old",
      retentionPct: 45,
      retentionLabel: "~45%",
      insight:
        "Half the magic slips away by middle school—a bedtime storybook keeps the sensory details and little-kid wonder alive.",
    };
  }
  if (age === 6) {
    return {
      ageLabel: "6 years old",
      retentionPct: 60,
      retentionLabel: "~60%",
      insight:
        "They'll remember the highlights, but the hilarious detours and quiet bedtime moments disappear unless you bind them.",
    };
  }
  return {
    ageLabel: "7+ years old",
    retentionPct: 75,
    retentionLabel: "~75%",
    insight:
      "They'll remember going, and a printed keepsake preserves how magical it felt through both your eyes and theirs.",
  };
}

export const OccasionStep: React.FC<OccasionStepProps> = ({
  savedProjects,
  onSelectOccasion,
  onResumeProject,
  onDeleteProject,
}) => {
  const latestDraft = savedProjects[0] || null;
  const [tripChildAge, setTripChildAge] = useState<number>(2);
  const fadeInfo = getMemoryFadeInfo(tripChildAge);

  const vacationSpec = getOccasionSpec("family_vacation");
  const otherOccasions = OCCASION_SPECS.filter(
    (occ) => occ.id !== "family_vacation"
  );

  return (
    <div className="ks-step ks-occasion-step">
      <div className="ks-hero">
        <div className="ks-privacy-pill">
          <ShieldCheck size={15} />
          <span>
            100% On-Device Privacy — Photos &amp; Local Whisper voice stay in your browser
          </span>
        </div>

        <h1 className="ks-display-title">
          Turn 5 voice memories into an heirloom hardcover book.
        </h1>
        <p className="ks-hero-sub">
          No blank pages. No cloud photo uploads. Pick an occasion, talk through 5 guided
          milestones (or use 15-second Mad-Libs), and export a print-ready{" "}
          <strong>28-page, 8.5&quot; &times; 8.5&quot; square hardcover</strong>.
        </p>

        <div className="ks-trust-row">
          <span>
            <Mic size={14} /> Local Whisper STT
          </span>
          <span>
            <Sparkles size={14} /> 5-Act Guided Prompts
          </span>
          <span>
            <BookHeart size={14} /> 28-Page Lulu Hardcover PDF
          </span>
        </div>
      </div>

      {latestDraft && (
        <div className="ks-resume-banner">
          <div className="ks-resume-copy">
            <span className="ks-kicker">Resume Local Draft</span>
            <strong>{latestDraft.cast.bookTitle || "Untitled Keepsake"}</strong>
            <span className="ks-muted">
              {getOccasionSpec(latestDraft.occasion).badge} &middot; Step{" "}
              {latestDraft.currentStep} of 6 &middot;{" "}
              {latestDraft.acts.filter((a) => a.photoIds.length > 0).length}/5 acts
              with photos
            </span>
          </div>
          <div className="ks-resume-actions">
            <button
              type="button"
              className="ks-btn ks-btn-primary"
              onClick={() => onResumeProject(latestDraft)}
            >
              Resume Book <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-icon"
              title="Delete draft"
              onClick={() => onDeleteProject(latestDraft.id)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}

      <div className="ks-section-head">
        <h2>Step 1 &mdash; Choose the occasion</h2>
        <p>Each edition comes with 5 tailored milestone prompts, Mad-Libs, and cover presets.</p>
      </div>

      {/* Featured Vacation Time Capsule Spotlight */}
      <div className="ks-vacation-spotlight">
        <div className="ks-vacation-spotlight-main">
          <div className="ks-occasion-card-top">
            <span className="ks-occasion-icon">
              <Compass size={20} />
            </span>
            <span className="ks-vacation-pill">
              New &middot; {vacationSpec.badge}
            </span>
          </div>

          <h3 className="ks-vacation-headline">
            They&apos;re going to forget this trip. Unless you give them the story.
          </h3>
          <p className="ks-vacation-copy">
            Because of childhood amnesia, toddlers and young kids lose almost every early
            vacation memory&mdash;until they go back on their own someday. Turn your trip
            photos into the bedtime storybook they&apos;ll ask for 100 times, plus a
            &ldquo;for when you return&rdquo; time capsule.
          </p>

          <div className="ks-occasion-acts-preview">
            {vacationSpec.acts.map((a) => (
              <span key={a.actNumber} className="ks-mini-chip">
                {a.actNumber}. {a.title}
              </span>
            ))}
          </div>

          <div className="ks-vacation-cta-row">
            <button
              type="button"
              className="ks-btn ks-btn-primary"
              onClick={() =>
                onSelectOccasion("family_vacation", {
                  childAgeOnTrip: fadeInfo.ageLabel,
                })
              }
            >
              Preserve Our Vacation Before It Fades <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div className="ks-memory-fade-box">
          <div className="ks-memory-fade-header">
            <span className="ks-kicker">Childhood Amnesia Check</span>
            <label htmlFor="ks-age-slider" className="ks-memory-age-label">
              Child&apos;s age on trip: <strong>{fadeInfo.ageLabel}</strong>
            </label>
          </div>

          <input
            id="ks-age-slider"
            type="range"
            min={1}
            max={7}
            step={1}
            value={tripChildAge}
            onChange={(e) => setTripChildAge(Number(e.target.value))}
            className="ks-memory-slider"
          />
          <div className="ks-memory-slider-ticks" aria-hidden="true">
            <span>1 yr</span>
            <span>2</span>
            <span>3</span>
            <span>4</span>
            <span>5</span>
            <span>6</span>
            <span>7+</span>
          </div>

          <div className="ks-memory-bars">
            <div className="ks-memory-bar-row">
              <div className="ks-memory-bar-labels">
                <span>Remembered at age 12 (camera roll only)</span>
                <strong>{fadeInfo.retentionLabel}</strong>
              </div>
              <div className="ks-memory-track">
                <div
                  className="ks-memory-fill is-fading"
                  style={{ width: `${fadeInfo.retentionPct}%` }}
                />
              </div>
            </div>

            <div className="ks-memory-bar-row">
              <div className="ks-memory-bar-labels">
                <span>With a bedtime storybook they re-read</span>
                <strong>Woven into family lore</strong>
              </div>
              <div className="ks-memory-track">
                <div className="ks-memory-fill is-kept" style={{ width: "96%" }} />
              </div>
            </div>
          </div>

          <p className="ks-memory-insight">{fadeInfo.insight}</p>
        </div>
      </div>

      <div className="ks-occasion-grid">
        {otherOccasions.map((occ) => (
          <button
            key={occ.id}
            type="button"
            className="ks-occasion-card"
            onClick={() => onSelectOccasion(occ.id)}
          >
            <div className="ks-occasion-card-top">
              <span className="ks-occasion-icon">{getOccasionIcon(occ.id)}</span>
              <span className="ks-occasion-badge">{occ.badge}</span>
            </div>
            <h3>{occ.title}</h3>
            <p>{occ.subtitle}</p>
            <div className="ks-occasion-acts-preview">
              {occ.acts.map((a) => (
                <span key={a.actNumber} className="ks-mini-chip">
                  {a.actNumber}. {a.title}
                </span>
              ))}
            </div>
            <span className="ks-card-cta">
              Start this keepsake <ArrowRight size={15} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

