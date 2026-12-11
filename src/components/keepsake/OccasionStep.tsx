"use client";

import React from "react";
import {
  ArrowRight,
  Baby,
  BookHeart,
  Flower2,
  Heart,
  Mic,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  KeepsakeProject,
  OCCASION_SPECS,
  OccasionId,
  getOccasionSpec,
} from "@/lib/keepsakeTypes";

interface OccasionStepProps {
  savedProjects: KeepsakeProject[];
  onSelectOccasion: (occasion: OccasionId) => void;
  onResumeProject: (project: KeepsakeProject) => void;
  onDeleteProject: (projectId: string) => void;
}

function getOccasionIcon(id: OccasionId) {
  switch (id) {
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

export const OccasionStep: React.FC<OccasionStepProps> = ({
  savedProjects,
  onSelectOccasion,
  onResumeProject,
  onDeleteProject,
}) => {
  const latestDraft = savedProjects[0] || null;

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

      <div className="ks-occasion-grid">
        {OCCASION_SPECS.map((occ) => (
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
