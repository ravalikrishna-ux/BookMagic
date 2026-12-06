"use client";

import React, { useState } from "react";
import { AlertTriangle, BookOpen, Heart, Trash2 } from "lucide-react";
import { SavedPortrait, Storybook, StudioView } from "@/lib/types";
import { SAMPLE_VALENTINE_BOOK } from "@/lib/valentineStory";

interface BookshelfViewProps {
  books: Storybook[];
  portraits?: SavedPortrait[];
  onOpenBook: (book: Storybook) => void;
  onDeleteBook: (id: string) => void;
  onDeletePortrait?: (id: string) => void;
  onUsePortraitAsCover?: (dataUrl: string) => void;
  onNavigate: (view: StudioView) => void;
}

type PendingDelete = { type: "book"; id: string; title: string };

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  books,
  onOpenBook,
  onDeleteBook,
  onNavigate,
}) => {
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null
  );

  const valentineBooks = books.filter((b) => b.kind === "valentine");

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    onDeleteBook(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <div className="container section-block">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Saved Locally in Your Browser</p>
          <h1 className="section-title">My Keepsake Books</h1>
          <p className="section-desc">
            Every personalized keepsake edition you create is saved right here so
            you can re-read, customize cover &amp; imprint details, edit Page
            11, or export print-ready hardcover PDFs anytime.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate("valentine")}
          >
            <Heart size={15} /> Create a New Keepsake Book
          </button>
        </div>
      </div>

      {valentineBooks.length === 0 ? (
        <div className="empty-state" style={{ marginBottom: "40px" }}>
          <Heart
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
            Your keepsake hardcover starts with six true things
          </h2>
          <p
            style={{
              color: "var(--ink-muted)",
              maxWidth: "460px",
              margin: "0 auto 22px",
            }}
          >
            Answer six quick prompts in under 4 minutes, pick or write your own
            custom cover title, and save your 12-spread edition automatically
            right here.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("valentine")}
          >
            Start Your Six True Things
          </button>
        </div>
      ) : (
        <div className="sample-grid" style={{ marginBottom: "48px" }}>
          {valentineBooks.map((book) => (
            <div key={book.id} className="book-shelf-card">
              <div className="book-thumb">
                <img
                  src={book.coverImageUrl || "/images/scene-family.jpg"}
                  alt={`Cover of ${book.title}`}
                />
              </div>
              <div className="book-card-info">
                <h3>{book.title}</h3>
                <p>{book.subtitle}</p>
                <div className="book-card-meta">
                  <span className="meta-chip">
                    {book.publishSettings?.imprintPublisher ||
                      book.meta.themeLabel}
                  </span>
                  <span className="meta-chip">
                    {`${book.pages.length} Spreads`}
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
                    <BookOpen size={14} /> Open &amp; Customize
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

      <section>
        <div className="section-heading">
          <div>
            <p className="section-kicker">Sample Edition</p>
            <h2 className="section-title">
              Peek Inside &ldquo;{SAMPLE_VALENTINE_BOOK.title}&rdquo;
            </h2>
          </div>
        </div>
        <div className="sample-grid">
          <div className="book-shelf-card">
            <div className="book-thumb">
              <img
                src={SAMPLE_VALENTINE_BOOK.coverImageUrl}
                alt={`Cover of ${SAMPLE_VALENTINE_BOOK.title}`}
              />
            </div>
            <div className="book-card-info">
              <h3>{SAMPLE_VALENTINE_BOOK.title}</h3>
              <p>{SAMPLE_VALENTINE_BOOK.subtitle}</p>
              <div className="book-card-meta">
                <span className="meta-chip">12 Spreads • 30 Print Pages</span>
                <span className="meta-chip">Verbatim Page 11</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenBook(SAMPLE_VALENTINE_BOOK)}
              >
                <BookOpen size={14} /> Read Sample
              </button>
            </div>
          </div>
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
