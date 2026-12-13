"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  Compass,
  Heart,
  MessageCircleHeart,
  Trash2,
  X,
} from "lucide-react";
import {
  CastMetadata,
  KeepsakeProject,
  OccasionId,
  countGeneratedIllustrations,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";

interface OccasionStepProps {
  savedProjects: KeepsakeProject[];
  sessionNotice?: string | null;
  onDismissSessionNotice?: () => void;
  onStartStoryChat: (
    occasion?: OccasionId,
    initialCast?: Partial<CastMetadata>
  ) => void;
  onSelectOccasion: (
    occasion: OccasionId,
    initialCast?: Partial<CastMetadata>
  ) => void;
  onResumeProject: (project: KeepsakeProject) => void;
  onDeleteProject: (projectId: string) => void;
}

export const OccasionStep: React.FC<OccasionStepProps> = ({
  savedProjects,
  sessionNotice,
  onDismissSessionNotice,
  onStartStoryChat,
  onSelectOccasion,
  onResumeProject,
  onDeleteProject,
}) => {
  const recentDrafts = savedProjects.slice(0, 3);

  const scrollTo = (id: string) => {
    if (typeof document === "undefined") return;
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="bm-home">
      {sessionNotice && (
        <div
          className="ks-inline-alert"
          style={{
            marginBottom: 18,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={15} /> {sessionNotice}
          </span>
          {onDismissSessionNotice && (
            <button
              type="button"
              className="bm-icon-btn"
              aria-label="Dismiss session notice"
              onClick={onDismissSessionNotice}
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Editorial Split Hero */}
      <section className="bm-hero">
        <div className="bm-hero-copy">
          <p className="bm-eyebrow">Personalized Illustrated Hardcovers</p>
          <h1 className="bm-hero-title">
            Turn favorite family moments into a book they&apos;ll treasure
            forever.
          </h1>
          <p className="bm-hero-sub">
            Share a few memories and photos — we&apos;ll craft a 28-page
            illustrated hardcover you can personalize page by page.
          </p>

          <div className="bm-hero-actions">
            <button
              id="hero-story-chat-btn"
              type="button"
              className="ks-btn ks-btn-primary ks-btn-lg"
              onClick={() => onStartStoryChat()}
            >
              <MessageCircleHeart size={17} /> Start Your Book{" "}
              <ArrowRight size={16} />
            </button>
            <button
              id="hero-choose-book-btn"
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-lg"
              onClick={() => scrollTo("mvp-editions")}
            >
              Browse Editions
            </button>
          </div>

          <div className="bm-trust-strip">
            <span>
              <Check size={14} /> Guided 2-minute chat
            </span>
            <span>
              <Check size={14} /> Illustrated from your photos
            </span>
            <span>
              <Check size={14} /> Print-ready hardcover
            </span>
          </div>
        </div>

        {/* Layered Tactile Book Mockups */}
        <div className="bm-hero-visual" aria-hidden="true">
          <div className="bm-book-stage">
            <div className="bm-book-mockup bm-book-back">
              <div className="bm-book-spine" />
              <img
                src="/images/valentine/cover.jpg"
                alt=""
                className="bm-book-cover-img"
              />
              <div className="bm-book-cover-scrim">
                <span className="bm-book-mini-kicker">For Mom</span>
                <strong>All the Reasons We Love You</strong>
              </div>
            </div>

            <div className="bm-book-mockup bm-book-front">
              <div className="bm-book-spine" />
              <img
                src="/images/cover-adventure.jpg"
                alt=""
                className="bm-book-cover-img"
              />
              <div className="bm-book-cover-scrim">
                <span className="bm-book-mini-kicker">Memory Imprint</span>
                <strong>Leo&apos;s Big Adventure</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Saved Drafts — Clean & Calm */}
      {recentDrafts.length > 0 && (
        <section className="bm-resume-list" aria-label="Saved drafts">
          {recentDrafts.map((draft) => {
            const genCount =
              draft.session?.generationProgress?.done ??
              countGeneratedIllustrations(draft);
            const hasRemainingArt = draft.currentStep === 4 && genCount < 12;
            const isReady = draft.pages.length === 28 && genCount >= 12;
            const photoCount = draft.memoryPhotos?.length
              ? `${draft.memoryPhotos.length} photos added`
              : `${draft.acts.filter((a) => a.photoIds.length > 0).length} moments added`;
            const progressLabel =
              draft.currentStep >= 4 || genCount > 0
                ? `${genCount} of 12 illustrated`
                : photoCount;

            return (
              <div key={draft.id} className="bm-resume-strip">
                <div className="bm-resume-meta">
                  <span
                    className={`bm-resume-badge ${isReady ? "is-ready" : ""}`}
                  >
                    {isReady ? "Ready" : "Draft"}
                  </span>
                  <div>
                    <strong>
                      {draft.cast.bookTitle || "Untitled Keepsake Book"}
                    </strong>
                    <span className="bm-resume-sub">
                      {isVacationOccasion(draft.occasion)
                        ? "Memory Imprint"
                        : "Gift for Mom"}{" "}
                      &middot; {progressLabel}
                    </span>
                  </div>
                </div>
                <div className="bm-resume-actions">
                  <button
                    type="button"
                    className="ks-btn ks-btn-primary ks-btn-xs"
                    onClick={() => onResumeProject(draft)}
                  >
                    {hasRemainingArt ? "Resume" : "Continue"}{" "}
                    <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="ks-btn ks-btn-ghost ks-btn-icon"
                    title="Delete saved draft"
                    aria-label="Delete saved draft"
                    onClick={() => onDeleteProject(draft.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Two Signature Book Editions */}
      <section id="mvp-editions" className="bm-editions-section">
        <div className="bm-section-header">
          <p className="bm-eyebrow">Our Two Signature Books</p>
          <h2>Choose your story</h2>
          <p>
            Pick a guided keepsake and personalize every page in minutes.
          </p>
        </div>

        <div className="bm-editions-grid">
          {/* Path 1: Gift for Mom */}
          <article className="bm-edition-card bm-edition-mom">
            <div className="bm-edition-media">
              <div className="bm-edition-book">
                <div className="bm-book-spine" />
                <img
                  src="/images/valentine/cover.jpg"
                  alt="Illustrated keepsake book gift for Mom"
                />
              </div>
              <span className="bm-edition-tag">
                <Heart size={13} /> Gift for Mom
              </span>
            </div>

            <div className="bm-edition-body">
              <span className="bm-edition-kicker">
                Mother&apos;s Day &middot; Birthday &middot; Anniversary
              </span>
              <h3>A Keepsake Book for Mom</h3>
              <p className="bm-edition-desc">
                The heartfelt gift made from your favorite shared moments. Share
                a few memories and photos — we turn them into a warm,
                illustrated hardcover she&apos;ll treasure forever.
              </p>

              <button
                id="start-for-mom-btn"
                type="button"
                className="ks-btn ks-btn-primary ks-btn-lg bm-edition-cta"
                onClick={() =>
                  onStartStoryChat("mothers_day", {
                    occasionLabel: "Mother's Day",
                  })
                }
              >
                Create Mom&apos;s Book <ArrowRight size={16} />
              </button>
              <button
                id="start-for-mom-form-btn"
                type="button"
                className="bm-manual-link"
                onClick={() =>
                  onSelectOccasion("mothers_day", {
                    occasionLabel: "Mother's Day",
                  })
                }
              >
                Or fill out a quick form
              </button>
            </div>
          </article>

          {/* Path 2: Memory Imprint */}
          <article className="bm-edition-card bm-edition-memory">
            <div className="bm-edition-media">
              <div className="bm-edition-book">
                <div className="bm-book-spine" />
                <img
                  src="/images/cover-adventure.jpg"
                  alt="Illustrated memory imprint book for toddlers and kids"
                />
              </div>
              <span className="bm-edition-tag is-memory">
                <Compass size={13} /> Parent to Child
              </span>
            </div>

            <div className="bm-edition-body">
              <span className="bm-edition-kicker">
                Disney &middot; First Trip &middot; Family Adventure
              </span>
              <h3>Lock Down a Big Memory</h3>
              <p className="bm-edition-desc">
                Took your little one somewhere unforgettable they might outgrow?
                Drop in your favorite trip photos and captions — we weave them
                into a bedtime book that keeps the memory alive.
              </p>

              <button
                id="start-memory-book-btn"
                type="button"
                className="ks-btn ks-btn-primary ks-btn-lg bm-edition-cta"
                onClick={() =>
                  onStartStoryChat("family_vacation", {
                    occasionLabel: "Memory Imprint",
                  })
                }
              >
                Create Memory Book <ArrowRight size={16} />
              </button>
              <button
                id="start-memory-form-btn"
                type="button"
                className="bm-manual-link"
                onClick={() =>
                  onSelectOccasion("family_vacation", {
                    occasionLabel: "Memory Imprint",
                  })
                }
              >
                Or fill out a quick form
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Simple 3-Step How It Works */}
      <section id="how-it-works" className="bm-how-section">
        <div className="bm-section-header">
          <p className="bm-eyebrow">Simple 3-Step Studio</p>
          <h2>How it works</h2>
        </div>

        <div className="bm-how-grid">
          <div className="bm-how-card">
            <span className="bm-how-icon">
              <MessageCircleHeart size={20} />
            </span>
            <span className="bm-how-num">Step 1</span>
            <h3>Share your story</h3>
            <p>
              Chat with our Story Guide for a minute or drop in a few favorite
              photos.
            </p>
          </div>

          <div className="bm-how-card">
            <span className="bm-how-icon">
              <Camera size={20} />
            </span>
            <span className="bm-how-num">Step 2</span>
            <h3>Preview &amp; personalize</h3>
            <p>
              Edit any line, swap photos, or ask for artwork tweaks like
              &ldquo;remove my glasses&rdquo;.
            </p>
          </div>

          <div className="bm-how-card">
            <span className="bm-how-icon">
              <BookOpen size={20} />
            </span>
            <span className="bm-how-num">Step 3</span>
            <h3>Download &amp; print</h3>
            <p>
              Export print-ready hardcover PDFs in minutes.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
