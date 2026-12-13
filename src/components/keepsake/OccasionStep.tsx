"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookHeart,
  BookOpen,
  Camera,
  Check,
  Compass,
  Heart,
  Mail,
  MessageCircleHeart,
  Sparkles,
  Trash2,
  Wand2,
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

      {/* Editorial Split Hero — Wonderbly / Hooray Heroes inspired */}
      <section className="bm-hero">
        <div className="bm-hero-copy">
          <p className="bm-eyebrow">Personalized Illustrated Hardcovers</p>
          <h1 className="bm-hero-title">
            Turn your favorite family moments into a book they&apos;ll treasure
            forever.
          </h1>
          <p className="bm-hero-sub">
            Chat with our friendly Story Guide for a minute, drop in your real
            photos, and watch AI craft your story arc and paint a 28-page
            illustrated hardcover — plus tweak any detail like &ldquo;remove my
            glasses&rdquo; anytime.
          </p>

          <div className="bm-hero-actions">
            <button
              id="hero-story-chat-btn"
              type="button"
              className="ks-btn ks-btn-primary ks-btn-lg"
              onClick={() => onStartStoryChat()}
            >
              <MessageCircleHeart size={17} /> Chat With Story Guide{" "}
              <ArrowRight size={16} />
            </button>
            <button
              id="hero-choose-book-btn"
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-lg"
              onClick={() => scrollTo("mvp-editions")}
            >
              Explore Book Editions
            </button>
          </div>

          <div className="bm-trust-strip">
            <span>
              <Check size={14} /> Friendly Story Interview
            </span>
            <span>
              <Check size={14} /> AI-Illustrated from Your Photos
            </span>
            <span>
              <Check size={14} /> Conversational Visual &amp; Story Edits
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

      {/* Optional Resume Saved Sessions Strip — never forced on load */}
      {recentDrafts.length > 0 && (
        <section className="bm-resume-list" aria-label="Saved sessions">
          {recentDrafts.map((draft) => {
            const genCount =
              draft.session?.generationProgress?.done ??
              countGeneratedIllustrations(draft);
            const hasRemainingArt = draft.currentStep === 4 && genCount < 12;
            const photoCount = draft.memoryPhotos?.length
              ? `${draft.memoryPhotos.length} photos added`
              : `${draft.acts.filter((a) => a.photoIds.length > 0).length} moments with photos`;
            const progressLabel =
              draft.currentStep >= 4 || genCount > 0
                ? `${genCount}/12 illustrations painted`
                : photoCount;

            return (
              <div key={draft.id} className="bm-resume-strip">
                <div className="bm-resume-meta">
                  <span className="bm-resume-badge">
                    {draft.session?.sessionCode || "Saved Draft"}
                  </span>
                  <div>
                    <strong>
                      {draft.cast.bookTitle || "Untitled Keepsake Book"}
                    </strong>
                    <span className="bm-resume-sub">
                      {isVacationOccasion(draft.occasion)
                        ? "Memory Imprint Book"
                        : "Gift for Mom"}{" "}
                      &middot; {progressLabel}
                      {draft.session?.email && (
                        <span className="bm-resume-email-tag">
                          {" "}
                          &middot; <Mail size={11} /> {draft.session.email}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="bm-resume-actions">
                  <button
                    type="button"
                    className="ks-btn ks-btn-primary"
                    onClick={() => onResumeProject(draft)}
                  >
                    {hasRemainingArt ? "Resume Illustrations" : "Continue Editing"}{" "}
                    <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    className="ks-btn ks-btn-ghost ks-btn-icon"
                    title="Delete saved session"
                    aria-label="Delete saved session"
                    onClick={() => onDeleteProject(draft.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Two MVP Signature Book Editions */}
      <section id="mvp-editions" className="bm-editions-section">
        <div className="bm-section-header">
          <p className="bm-eyebrow">Our Two Signature Books</p>
          <h2>Pick the story you want to make</h2>
          <p>
            Two thoughtfully crafted keepsakes — simple, guided steps from
            photos to finished hardcover.
          </p>
        </div>

        <div className="bm-editions-grid">
          {/* Path 1: Father buys for Mom for a special occasion */}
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
                <Heart size={13} /> From Dad to Mom
              </span>
            </div>

            <div className="bm-edition-body">
              <span className="bm-edition-kicker">
                Mother&apos;s Day &middot; Birthday &middot; Anniversary &middot;
                Valentine&apos;s
              </span>
              <h3>A Keepsake Book for Mom</h3>
              <p className="bm-edition-desc">
                The unforgettable gift a dad makes for Mom on a special
                occasion. Share 5 favorite moments and photos together — we turn
                them into a warm, illustrated hardcover she&apos;ll cry happy
                tears over.
              </p>

              <ul className="bm-edition-list">
                <li>
                  <Check size={15} /> Pick the occasion &amp; illustration style
                </li>
                <li>
                  <Check size={15} /> Add 5 quick moments &amp; favorite photos
                </li>
                <li>
                  <Check size={15} /> Preview every spread &amp; download
                  print-ready PDF
                </li>
              </ul>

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
                <MessageCircleHeart size={16} /> Start With Story Chat{" "}
                <ArrowRight size={16} />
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
                Or fill out the quick form manually
              </button>
            </div>
          </article>

          {/* Path 2: Parent buys for Kid to lock down a memory */}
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
                Disney &middot; First Trip Abroad &middot; Special Place
              </span>
              <h3>Lock Down a Big Memory</h3>
              <p className="bm-edition-desc">
                Took your toddler somewhere amazing they won&apos;t remember?
                Pick a bunch of trip photos, let AI convert them into storybook
                illustrations, add short captions — and voil&agrave;, a bedtime
                book that imprints the memory forever.
              </p>

              <ul className="bm-edition-list">
                <li>
                  <Check size={15} /> Upload up to 24 trip photos with live progress
                </li>
                <li>
                  <Check size={15} /> Auto-reads timeline &amp; GPS to map your story
                </li>
                <li>
                  <Check size={15} /> Paints custom storybook art inspired by your photos
                </li>
              </ul>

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
                <MessageCircleHeart size={16} /> Start With Story Chat{" "}
                <ArrowRight size={16} />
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
                Or fill out the quick form manually
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* How It Works — Clean 3-Step Strip */}
      <section id="how-it-works" className="bm-how-section">
        <div className="bm-section-header">
          <p className="bm-eyebrow">Simple 3-Step Studio</p>
          <h2>From friendly chat &amp; camera roll to hardcover</h2>
        </div>

        <div className="bm-how-grid">
          <div className="bm-how-card">
            <span className="bm-how-icon">
              <MessageCircleHeart size={20} />
            </span>
            <span className="bm-how-num">Step 1</span>
            <h3>Chat With Our Story Guide</h3>
            <p>
              Answer a few warm questions with Gemini 4 Hydrogen so Gemini 4
              Neon can shape your 5-act story arc — or drop your photos right
              into the chat.
            </p>
          </div>

          <div className="bm-how-card">
            <span className="bm-how-icon">
              <Camera size={20} />
            </span>
            <span className="bm-how-num">Step 2</span>
            <h3>Review Arc &amp; Add Photos</h3>
            <p>
              Tweak any chapter or line in your Story Arc blueprint, pick your
              favorite family photos, and set visual rules before painting.
            </p>
          </div>

          <div className="bm-how-card">
            <span className="bm-how-icon">
              <Wand2 size={20} />
            </span>
            <span className="bm-how-num">Step 3</span>
            <h3>Suggest Any Edit &amp; Print</h3>
            <p>
              Flip through every illustrated spread and chat naturally to adjust
              artwork or prose — like &ldquo;remove my glasses&rdquo; — before
              exporting your hardcover PDF.
            </p>
          </div>
        </div>
      </section>

      {/* Subtle Bottom Reassurance */}
      <section className="bm-promise-bar">
        <div className="bm-promise-item">
          <Sparkles size={16} />
          <span>Cohesive character likeness across every page</span>
        </div>
        <div className="bm-promise-item">
          <BookHeart size={16} />
          <span>28-page 8.5&quot; &times; 8.5&quot; hardcover print specs</span>
        </div>
      </section>
    </div>
  );
};
