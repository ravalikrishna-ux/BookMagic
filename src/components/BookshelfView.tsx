"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Download,
  Heart,
  Sparkles,
  Trash2,
} from "lucide-react";
import { SAMPLE_BOOKS } from "@/lib/constants";
import { SavedPortrait, Storybook, StudioView } from "@/lib/types";

interface BookshelfViewProps {
  books: Storybook[];
  portraits: SavedPortrait[];
  onOpenBook: (book: Storybook) => void;
  onDeleteBook: (id: string) => void;
  onDeletePortrait: (id: string) => void;
  onUsePortraitAsCover: (dataUrl: string) => void;
  onNavigate: (view: StudioView) => void;
}

type PendingDelete =
  | { type: "book"; id: string; title: string }
  | { type: "portrait"; id: string; title: string };

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  books,
  portraits,
  onOpenBook,
  onDeleteBook,
  onDeletePortrait,
  onUsePortraitAsCover,
  onNavigate,
}) => {
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null
  );

  const handleDownloadPortrait = (portrait: SavedPortrait) => {
    const a = document.createElement("a");
    a.href = portrait.generatedDataUrl;
    a.download = `bookmagic-${portrait.themeId}-portrait.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === "book") {
      onDeleteBook(pendingDelete.id);
    } else {
      onDeletePortrait(pendingDelete.id);
    }
    setPendingDelete(null);
  };

  return (
    <div className="container section-block">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Saved Locally in Your Browser</p>
          <h1 className="section-title">My Family Bookshelf</h1>
          <p className="section-desc">
            Every storybook and portrait you create is saved right here so you
            can re-read, edit, or print keepsake copies anytime.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate("adventure")}
          >
            <Sparkles size={15} /> New Adventure Book
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate("family")}
          >
            <Heart size={15} /> New Family Story
          </button>
        </div>
      </div>

      {books.length === 0 ? (
        <div className="empty-state" style={{ marginBottom: "40px" }}>
          <BookOpen
            size={40}
            style={{ color: "var(--accent)", margin: "0 auto 12px" }}
          />
          <h2
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "1.5rem",
              margin: "0 0 8px",
            }}
          >
            Your bookshelf is ready for its first story
          </h2>
          <p
            style={{
              color: "var(--ink-muted)",
              maxWidth: "440px",
              margin: "0 auto 22px",
            }}
          >
            Create a personalized Adventure Book or tell The Story of Us, and it
            will automatically be bound and stored right here.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("adventure")}
          >
            Create Your First Book
          </button>
        </div>
      ) : (
        <div className="sample-grid" style={{ marginBottom: "48px" }}>
          {books.map((book) => (
            <div key={book.id} className="book-shelf-card">
              <div className="book-thumb">
                <img
                  src={book.coverImageUrl || "/images/cover-adventure.jpg"}
                  alt={`Cover of ${book.title}`}
                />
              </div>
              <div className="book-card-info">
                <h3>{book.title}</h3>
                <p>{book.subtitle}</p>
                <div className="book-card-meta">
                  <span className="meta-chip">{book.meta.themeLabel}</span>
                  <span className="meta-chip">
                    {`${book.pages.length} Pages`}
                  </span>
                  <span className="meta-chip">
                    {book.mode === "gemini" ? "Gemini AI" : "Template Preview"}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenBook(book)}
                  >
                    <BookOpen size={14} /> Open Book
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setPendingDelete({
                        type: "book",
                        id: book.id,
                        title: book.title,
                      })
                    }
                    aria-label={`Delete ${book.title}`}
                  >
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {portraits.length > 0 && (
        <section style={{ marginBottom: "48px" }}>
          <div className="section-heading">
            <div>
              <p className="section-kicker">Little Dreamers Gallery</p>
              <h2 className="section-title">Saved Portraits</h2>
            </div>
          </div>
          <div className="studios-grid">
            {portraits.map((portrait) => (
              <div key={portrait.id} className="studio-card">
                <div className="studio-art" style={{ aspectRatio: "1 / 1" }}>
                  <img
                    src={portrait.generatedDataUrl}
                    alt={`${portrait.themeName} portrait`}
                  />
                </div>
                <div className="studio-body" style={{ padding: "16px 18px" }}>
                  <span className="studio-tag">{portrait.themeName}</span>
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      flexWrap: "wrap",
                      marginTop: "6px",
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDownloadPortrait(portrait)}
                    >
                      <Download size={14} /> Download
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        onUsePortraitAsCover(portrait.generatedDataUrl)
                      }
                    >
                      <Camera size={14} /> Use in Book
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setPendingDelete({
                          type: "portrait",
                          id: portrait.id,
                          title: `${portrait.themeName} portrait`,
                        })
                      }
                      aria-label={`Delete ${portrait.themeName} portrait`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-heading">
          <div>
            <p className="section-kicker">Inspiration Library</p>
            <h2 className="section-title">Sample Heirloom Editions</h2>
          </div>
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
                  <span className="meta-chip">
                    {`${book.pages.length} Pages`}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenBook(book)}
                >
                  <BookOpen size={14} /> Read Sample
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {pendingDelete && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2
                id="delete-confirm-title"
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                <AlertTriangle size={20} style={{ color: "var(--accent)" }} />
                {pendingDelete.type === "book"
                  ? "Delete this book?"
                  : "Delete this portrait?"}
              </h2>
            </div>
            <p
              style={{
                color: "var(--ink-muted)",
                fontSize: "0.94rem",
                margin: "0 0 22px",
              }}
            >
              Are you sure you want to remove{" "}
              <strong>&ldquo;{pendingDelete.title}&rdquo;</strong> from your
              Bookshelf? You can also undo right after deleting.
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              <button
                id="confirm-delete-cancel"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button
                id="confirm-delete-submit"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleConfirmDelete}
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
