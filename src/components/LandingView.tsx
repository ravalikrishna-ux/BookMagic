"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Eye,
  Heart,
  Lock,
  Package,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  X,
} from "lucide-react";
import {
  CATALOG_BOOKS,
  CATALOG_CATEGORIES,
  ONE_TIME_PRICE,
  PARENT_FAQS,
  PARENT_REVIEWS,
} from "@/lib/catalog";
import { SAMPLE_BOOKS } from "@/lib/constants";
import { CatalogBook, CatalogCategory, Storybook, StudioView } from "@/lib/types";

interface LandingViewProps {
  onNavigate: (view: StudioView) => void;
  onOpenBook: (book: Storybook) => void;
  onSelectCatalogBook: (book: CatalogBook) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onNavigate,
  onOpenBook,
  onSelectCatalogBook,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<CatalogCategory>("Best Sellers");
  const [sneakPeekBook, setSneakPeekBook] = useState<CatalogBook | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const visibleBooks = useMemo(() => {
    if (selectedCategory === "All") return CATALOG_BOOKS;
    if (selectedCategory === "Best Sellers") {
      return CATALOG_BOOKS.filter((b) => b.isBestSeller);
    }
    return CATALOG_BOOKS.filter((b) => b.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="container">
      {/* 1. Above-the-Fold Hero */}
      <section className="hero-section">
        <div>
          <div className="hero-rating-row">
            <span className="hero-stars" aria-label="4.9 out of 5 stars">
              <Star size={14} fill="currentColor" />
              <Star size={14} fill="currentColor" />
              <Star size={14} fill="currentColor" />
              <Star size={14} fill="currentColor" />
              <Star size={14} fill="currentColor" />
            </span>
            <span>4.9/5 &bull; Loved by families for bedtime &amp; keepsake gifts</span>
          </div>

          <h1 className="hero-title">
            See Your Child&apos;s <em>Face Light Up</em> on Every Page.
          </h1>
          <p className="hero-subtitle">
            Upload one clear photo and watch your child become the unmistakable
            hero of a cinema-quality personalized hardcover book in minutes.
          </p>

          <div className="hero-price-anchor">
            <strong>{`$${ONE_TIME_PRICE.toFixed(2)}`}</strong>
            <span>Keepsake Hardcover</span>
            <span className="price-sep">&bull;</span>
            <span>Free Digital Preview</span>
            <span className="price-sep">&bull;</span>
            <span>One-Time Purchase</span>
          </div>

          <div className="hero-cta-row">
            <button
              id="hero-create-adventure"
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => onSelectCatalogBook(CATALOG_BOOKS[0])}
            >
              Preview Your Book
              <ArrowRight size={18} />
            </button>
            <button
              id="hero-try-sample"
              type="button"
              className="btn btn-secondary"
              onClick={() => onOpenBook(SAMPLE_BOOKS[0])}
            >
              <BookOpen size={16} /> Read a Sample Story
            </button>
          </div>

          <p className="hero-cta-note">
            Free personalized preview in ~2 minutes &bull; No account or credit
            card required
          </p>
        </div>

        <div className="hero-frame">
          <img
            src="/images/catalog-pet-friends.jpg"
            alt="Personalized 3D animated storybook illustration starring a smiling child and their puppy"
          />
          <div className="hero-transform-chip">
            <Sparkles size={14} />
            <span>1 Photo &rarr; Illustrated Hero on Every Page</span>
          </div>
          <div className="hero-caption">
            <div>
              <strong>Thick 80# Heirloom Hardcovers</strong>
              <div>Printed to order via Lulu Direct &bull; Ships in 3–5 days</div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onOpenBook(SAMPLE_BOOKS[0])}
            >
              Peek Inside <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* 2. 4-Pillar Trust Strip */}
      <section className="trust-strip" aria-label="BookMagic promises">
        <div className="trust-item">
          <Star size={18} />
          <div>
            <strong>4.9/5 Family Rating</strong>
            <span>Stories kids ask to read again</span>
          </div>
        </div>
        <div className="trust-item">
          <Truck size={18} />
          <div>
            <strong>Ships in 3–5 Business Days</strong>
            <span>Printed to order via Lulu Direct</span>
          </div>
        </div>
        <div className="trust-item">
          <Package size={18} />
          <div>
            <strong>Heirloom Hardcover Quality</strong>
            <span>Thick 80# full-color coated pages</span>
          </div>
        </div>
        <div className="trust-item">
          <Lock size={18} />
          <div>
            <strong>100% Photo Privacy</strong>
            <span>Never sold or used to train AI</span>
          </div>
        </div>
      </section>

      {/* 2b. Valentine's Edition Spotlight */}
      <section
        id="valentines-spotlight"
        className="valentine-spotlight"
        aria-labelledby="valentine-spotlight-heading"
      >
        <div className="valentine-spotlight-copy">
          <span className="valentine-pill">
            <Heart size={13} fill="currentColor" />
            Couples Keepsake Edition &bull; For New Parents
          </span>
          <h2 id="valentine-spotlight-heading">
            Six True Things: <em>Your</em> love story, bound for keeps.
          </h2>
          <p>
            No generic cartoon forms. Share where you met, one detail only you
            two know, your private language, one honest hard chapter, your
            everyday ritual, and your child&apos;s newest chapter.{" "}
            <strong>Page 11 prints verbatim in your own words</strong>, opposite
            your real couple photo — with every title and imprint customizable.
          </p>
          <div className="valentine-spotlight-pills">
            <span>Under 4 minutes on mobile</span>
            <span>30-page Lulu Hardcover</span>
            <span>8 curated title options + custom title</span>
          </div>
          <div className="valentine-spotlight-actions">
            <button
              id="spotlight-start-valentine"
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate("valentine")}
            >
              <Heart size={16} /> Start Your Six True Things
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <div className="valentine-spotlight-card" aria-hidden="true">
          <span className="valentine-letter-kicker">Page 11 • In Your Words</span>
          <p className="valentine-spotlight-handwriting">
            &ldquo;A note, from Jordan to Maya:
            <br />
            I knew it was you when you laughed until you cried over burnt toast
            and didn&apos;t care at all.
            <br />
            I was right. Every word of it is ours.
            <br />
            Happy Valentine&apos;s Day.&rdquo;
          </p>
        </div>
      </section>

      {/* 3. Categorized Story Catalog */}
      <section
        id="story-catalog"
        className="section-block"
        aria-labelledby="catalog-heading"
      >
        <div className="section-heading">
          <div>
            <p className="section-kicker">Browse Personalized Books</p>
            <h2 id="catalog-heading" className="section-title">
              Pick a story for the moment they&apos;re growing through
            </h2>
            <p className="section-desc">
              Every book stars your child&apos;s real likeness from one photo.
              Choose a title below — or create a custom story from scratch.
            </p>
          </div>
          <button
            id="catalog-custom-story-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate("adventure")}
          >
            <Sparkles size={15} /> Custom Story from Scratch
          </button>
        </div>

        <div
          className="catalog-filter-bar"
          role="tablist"
          aria-label="Filter books by parenting moment"
        >
          {CATALOG_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category}
              className={`chip-btn ${
                selectedCategory === category ? "selected" : ""
              }`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="catalog-grid">
          {visibleBooks.map((book) => (
            <article key={book.id} className="catalog-card">
              <div className="catalog-cover-wrap">
                <img
                  src={book.coverImage}
                  alt={`${book.title} personalized children's book cover`}
                />
                <span className="catalog-costar-pill">{book.coStarLabel}</span>
                <button
                  type="button"
                  className="catalog-peek-btn"
                  onClick={() => setSneakPeekBook(book)}
                  aria-label={`Sneak peek inside ${book.title}`}
                >
                  <Eye size={13} /> Sneak Peek
                </button>
              </div>
              <div className="catalog-card-body">
                <span className="outcome-badge">{book.outcomeBadge}</span>
                <h3>{book.title}</h3>
                <p>{book.description}</p>
                <div className="catalog-price-row">
                  <div>
                    <strong className="catalog-price">
                      {`$${book.oneTimePrice.toFixed(2)}`}
                    </strong>
                    <span className="catalog-price-meta"> Hardcover</span>
                  </div>
                  <span className="catalog-age-tag">{book.ageRange}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm catalog-personalize-btn"
                  onClick={() => onSelectCatalogBook(book)}
                >
                  Personalize <ArrowRight size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 4. 3-Step How It Works */}
      <section className="section-block" aria-labelledby="how-it-works-heading">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Simple 2-Minute Flow</p>
            <h2 id="how-it-works-heading" className="section-title">
              From one phone photo to their favorite hardcover
            </h2>
          </div>
        </div>

        <div className="how-steps-grid">
          <div className="how-step-card">
            <span className="how-step-num">1</span>
            <h3>Upload 1 Photo &amp; Name</h3>
            <p>
              Pick any book, drop one clear photo of your child (plus Grandma,
              Mom, Dad, or a pet if you like), and type their name.
            </p>
          </div>
          <div className="how-step-card">
            <span className="how-step-num">2</span>
            <h3>Preview Every Page Free</h3>
            <p>
              Gemini 4 Neon writes your personalized story and illustrates your
              child&apos;s face across every spread — edit any line before
              printing.
            </p>
          </div>
          <div className="how-step-card">
            <span className="how-step-num">3</span>
            <h3>Hardcover Printed &amp; Shipped</h3>
            <p>
              Order a thick 80# coated hardcover printed to order via Lulu
              Direct in 3–5 business days, or download your free home copy.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Heirloom Hardcover Quality Banner */}
      <section
        id="heirloom-quality"
        className="heirloom-banner-section"
        aria-labelledby="heirloom-heading"
      >
        <div className="heirloom-banner-copy">
          <p className="section-kicker" style={{ color: "#f6d79c" }}>
            Designed to Wow Parents, Built to Survive Kids
          </p>
          <h2 id="heirloom-heading">
            Heirloom Hardcovers Made to Be Read Again &amp; Again.
          </h2>
          <p>
            Every BookMagic edition is a simple one-time purchase —{" "}
            <strong>{`$${ONE_TIME_PRICE.toFixed(2)}`}</strong> with zero
            recurring commitments. Printed on thick 80# coated full-color pages
            with sturdy casewrap binding, plus instant digital access in your
            family bookshelf.
          </p>
          <ul className="heirloom-perks">
            <li>
              <Check size={15} /> Thick 80# full-color coated pages
            </li>
            <li>
              <Check size={15} /> 1-tap character reuse across books
            </li>
            <li>
              <Check size={15} /> Free interactive digital storybook copy
            </li>
            <li>
              <Check size={15} /> Printed to order in 3–5 business days
            </li>
          </ul>
          <div className="hero-cta-row">
            <button
              id="heirloom-start-story-btn"
              type="button"
              className="btn btn-primary"
              onClick={() => onSelectCatalogBook(CATALOG_BOOKS[0])}
            >
              Start Your Child&apos;s Book Free <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div className="heirloom-banner-visual">
          <img
            src="/images/catalog-night-brave.jpg"
            alt="Child starring in No Such Thing as Night Shadows"
          />
          <img
            src="/images/catalog-dino-birthday.jpg"
            alt="Child starring in The Dino-Mite Birthday Quest"
          />
        </div>
      </section>

      {/* 6. Verified Parent Reviews */}
      <section className="section-block" aria-labelledby="reviews-heading">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Verified Family Stories</p>
            <h2 id="reviews-heading" className="section-title">
              The reviews are in — and bedtime just got easier
            </h2>
          </div>
        </div>

        <div className="reviews-grid">
          {PARENT_REVIEWS.map((review) => (
            <article key={review.id} className="review-card">
              <div className="hero-stars" aria-label="5 out of 5 stars">
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
              </div>
              <p className="review-quote">&ldquo;{review.quote}&rdquo;</p>
              <div className="review-footer">
                <strong>{review.author}</strong>
                <span>
                  {review.location} &bull; {review.bookTitle}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 7. Special Keepsake Studios (Story of Us + Little Dreamers) */}
      <section className="section-block" aria-labelledby="extras-heading">
        <div className="section-heading">
          <div>
            <p className="section-kicker">More Family Keepsakes</p>
            <h2 id="extras-heading" className="section-title">
              Origin stories &amp; studio portraits
            </h2>
          </div>
        </div>

        <div className="sample-grid">
          <article className="book-shelf-card">
            <div className="book-thumb">
              <img
                src="/images/scene-family.jpg"
                alt="The Story of Us family origin keepsake book"
              />
            </div>
            <div className="book-card-info">
              <span className="outcome-badge">Family Origin Book</span>
              <h3>The Story of Us</h3>
              <p>
                Tell your kids how parents met, your favorite traditions,
                milestones, pets, and the day they arrived.
              </p>
              <button
                id="card-open-family"
                type="button"
                className="btn btn-sage btn-sm"
                onClick={() => onNavigate("family")}
              >
                <Heart size={15} /> Create Family Story
              </button>
            </div>
          </article>

          <article className="book-shelf-card">
            <div className="book-thumb">
              <img
                src="/images/scene-dreamer.jpg"
                alt="Little Dreamers Studio newborn and child portrait"
              />
            </div>
            <div className="book-card-info">
              <span className="outcome-badge">Newborn &amp; Child Portraits</span>
              <h3>Little Dreamers Studio</h3>
              <p>
                Transform any baby or child photo into a magical fine-art
                portrait — or send it straight onto a book cover.
              </p>
              <button
                id="card-open-dreamers"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate("dreamers")}
              >
                <Camera size={15} /> Open Portrait Studio
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* 8. Parent FAQ & Photo Safety Promise */}
      <section className="section-block" aria-labelledby="faq-heading">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Questions Parents Ask</p>
            <h2 id="faq-heading" className="section-title">
              Quick answers before you preview
            </h2>
          </div>
          <div className="privacy-pill">
            <ShieldCheck size={16} />
            <span>Photos never train AI models</span>
          </div>
        </div>

        <div className="faq-list">
          {PARENT_FAQS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={item.q} className={`faq-item ${isOpen ? "open" : ""}`}>
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={17} className="faq-chevron" />
                </button>
                {isOpen && <p className="faq-answer">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* Sneak Peek Modal */}
      {sneakPeekBook && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sneak-peek-title"
          onClick={() => setSneakPeekBook(null)}
        >
          <div
            className="modal-card sneak-peek-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="outcome-badge">{sneakPeekBook.outcomeBadge}</span>
                <h2 id="sneak-peek-title" style={{ marginTop: 4 }}>
                  {sneakPeekBook.title}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSneakPeekBook(null)}
                aria-label="Close sneak peek"
              >
                <X size={18} />
              </button>
            </div>

            <div className="sneak-peek-grid">
              <img
                src={sneakPeekBook.coverImage}
                alt={`Sample artwork for ${sneakPeekBook.title}`}
                className="sneak-peek-art"
              />
              <div className="sneak-peek-copy">
                <span className="studio-tag">
                  Sample Spread &bull; {sneakPeekBook.ageRange} &bull;{" "}
                  {sneakPeekBook.coStarLabel}
                </span>
                <p className="sneak-peek-excerpt">
                  &ldquo;{sneakPeekBook.sampleSpreadText}&rdquo;
                </p>
                <div className="interactive-cue-box">
                  <span>{sneakPeekBook.sampleSpreadCue}</span>
                </div>
                <p
                  style={{
                    fontSize: "0.82rem",
                    color: "var(--ink-subtle)",
                    margin: "12px 0 16px",
                  }}
                >
                  Shown with a sample character. In your edition, your
                  child&apos;s real photo and name star on every page.
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      const chosen = sneakPeekBook;
                      setSneakPeekBook(null);
                      onSelectCatalogBook(chosen);
                    }}
                  >
                    Personalize This Book <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setSneakPeekBook(null);
                      onOpenBook(
                        sneakPeekBook.kind === "family"
                          ? SAMPLE_BOOKS[1]
                          : SAMPLE_BOOKS[0]
                      );
                    }}
                  >
                    <BookOpen size={14} /> Full Sample Reader
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
