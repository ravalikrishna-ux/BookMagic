"use client";

import React from "react";
import {
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  Heart,
  Printer,
  Sparkles,
  Volume2,
} from "lucide-react";
import { SAMPLE_BOOKS } from "@/lib/constants";
import { Storybook, StudioView } from "@/lib/types";

interface LandingViewProps {
  onNavigate: (view: StudioView) => void;
  onOpenBook: (book: Storybook) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onNavigate,
  onOpenBook,
}) => {
  return (
    <div className="container">
      <section className="hero-section">
        <div>
          <p className="hero-eyebrow">Personalized Face-Starring Storybooks</p>
          <h1 className="hero-title">
            Put your child&apos;s <em>real face</em> inside tonight&apos;s
            storybook.
          </h1>
          <p className="hero-subtitle">
            Upload a clear photo of your child (or add siblings, parents, and
            pets), choose the book type and art style, and Gemini AI illustrates
            a custom picture book where the faces you love star on every page.
          </p>

          <div className="hero-cta-row">
            <button
              id="hero-create-adventure"
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate("adventure")}
            >
              Upload Photo &amp; Create Book
              <ArrowRight size={17} />
            </button>
            <button
              id="hero-create-family"
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate("family")}
            >
              Tell Our Family Story
            </button>
          </div>

          <div className="hero-meta-notes">
            <span>
              <Sparkles size={15} /> Photo-to-illustration character art
            </span>
            <span>
              <Volume2 size={15} /> Gentle read-aloud mode
            </span>
            <span>
              <Printer size={15} /> Print-ready PDF booklet
            </span>
          </div>
        </div>

        <div className="hero-frame">
          <img
            src="/images/hero-storybook.jpg"
            alt="An open illustrated BookMagic heirloom storybook on a sunlit wooden table"
          />
          <div className="hero-caption">
            <div>
              <strong>Crafted in minutes, kept for years</strong>
              <div>Watercolor, gouache &amp; classic picture book editions</div>
            </div>
            <button
              id="hero-try-sample"
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onOpenBook(SAMPLE_BOOKS[0])}
            >
              Peek Inside <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <section className="section-block" aria-labelledby="studios-heading">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Three Creative Studios</p>
            <h2 id="studios-heading" className="section-title">
              Every chapter of childhood, beautifully bound
            </h2>
            <p className="section-desc">
              Choose a studio to begin — from personalized toddler adventures to
              your family&apos;s origin story and dreamy newborn portraits.
            </p>
          </div>
        </div>

        <div className="studios-grid">
          <article className="studio-card">
            <div className="studio-art">
              <img
                src="/images/cover-adventure.jpg"
                alt="Personalized toddler adventure storybook illustration"
              />
            </div>
            <div className="studio-body">
              <span className="studio-tag">Ages 1–8 • Photo Personalized</span>
              <h3>Adventure Storybook</h3>
              <p>
                Turn a favorite photo, age, learning goal, and special occasion
                into a custom illustrated book with a handwritten dedication.
              </p>
              <ul className="studio-bullets">
                <li>
                  <Check size={14} /> Travel, Cooking, Bedtime, Kind Hearts &amp; Space
                </li>
                <li>
                  <Check size={14} /> Tailored for Skill, Knowledge, or Pure Fun
                </li>
                <li>
                  <Check size={14} /> Child photo transformed into storybook art
                </li>
              </ul>
              <button
                id="card-open-adventure"
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate("adventure")}
              >
                <Sparkles size={16} /> Start Adventure Book
              </button>
            </div>
          </article>

          <article className="studio-card">
            <div className="studio-art">
              <img
                src="/images/scene-family.jpg"
                alt="Family picnic watercolor illustration"
              />
            </div>
            <div className="studio-body">
              <span className="studio-tag">Family Keepsake • Origin Tale</span>
              <h3>The Story of Us</h3>
              <p>
                Explain to your children how your family came to be — from how
                parents met to shared hobbies, milestones, pets, and values.
              </p>
              <ul className="studio-bullets">
                <li>
                  <Check size={14} /> Guided 4-step family memory builder
                </li>
                <li>
                  <Check size={14} /> Sentimental, Funny, Adventurous, or Rhyming
                </li>
                <li>
                  <Check size={14} /> Editable pages &amp; printable gift edition
                </li>
              </ul>
              <button
                id="card-open-family"
                type="button"
                className="btn btn-sage"
                onClick={() => onNavigate("family")}
              >
                <Heart size={16} /> Write Our Family Story
              </button>
            </div>
          </article>

          <article className="studio-card">
            <div className="studio-art">
              <img
                src="/images/scene-dreamer.jpg"
                alt="Sleeping baby nestled in a golden crescent moon"
              />
            </div>
            <div className="studio-body">
              <span className="studio-tag">Newborn &amp; Child Portraits</span>
              <h3>Little Dreamers Studio</h3>
              <p>
                Upload a baby or child photo and transform it into a fine-art
                themed portrait — or use it straight on your next book cover.
              </p>
              <ul className="studio-bullets">
                <li>
                  <Check size={14} /> 6 curated themes: Fairy, Moonbeam, Woodland &amp; more
                </li>
                <li>
                  <Check size={14} /> Instant side-by-side before &amp; after gallery
                </li>
                <li>
                  <Check size={14} /> One-click download or send to Book Cover
                </li>
              </ul>
              <button
                id="card-open-dreamers"
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate("dreamers")}
              >
                <Camera size={16} /> Open Portrait Studio
              </button>
            </div>
          </article>
        </div>
      </section>

      <section className="section-block" aria-labelledby="samples-heading">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Interactive Sample Shelf</p>
            <h2 id="samples-heading" className="section-title">
              Flip through a finished BookMagic edition
            </h2>
          </div>
          <button
            id="landing-view-bookshelf"
            type="button"
            className="btn btn-ghost"
            onClick={() => onNavigate("bookshelf")}
          >
            Open My Bookshelf <ArrowRight size={15} />
          </button>
        </div>

        <div className="sample-grid">
          {SAMPLE_BOOKS.map((book) => (
            <div key={book.id} className="book-shelf-card">
              <div className="book-thumb">
                <img src={book.coverImageUrl} alt={`Cover of ${book.title}`} />
              </div>
              <div className="book-card-info">
                <h3>{book.title}</h3>
                <p>{book.subtitle}</p>
                <div className="book-card-meta">
                  <span className="meta-chip">{book.meta.themeLabel}</span>
                  <span className="meta-chip">{`${book.pages.length} Pages`}</span>
                  <span className="meta-chip">{book.artStyle}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenBook(book)}
                >
                  <BookOpen size={15} /> Read Interactive Spread
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
