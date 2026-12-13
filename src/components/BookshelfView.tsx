"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, BookOpen, Heart, Sparkles, Trash2 } from "lucide-react";
import {
  deleteKeepsakeProject,
  getMediaBlobs,
  loadAllKeepsakeProjects,
  loadAllMediaMeta,
} from "@/lib/keepsakeStorage";
import {
  KeepsakeProject,
  countGeneratedIllustrations,
  getIllustrationTheme,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";
import { SavedPortrait, Storybook, StudioView } from "@/lib/types";
import { SAMPLE_VALENTINE_BOOK } from "@/lib/valentineStory";

interface BookshelfViewProps {
  books: Storybook[];
  portraits?: SavedPortrait[];
  onOpenBook: (book: Storybook) => void;
  onOpenKeepsakeBook?: (projectId: string) => void;
  onDeleteBook: (id: string) => void;
  onDeletePortrait?: (id: string) => void;
  onUsePortraitAsCover?: (dataUrl: string) => void;
  onNavigate: (view: StudioView) => void;
}

type PendingDelete = {
  type: "book" | "keepsake";
  id: string;
  title: string;
};

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  books,
  onOpenBook,
  onOpenKeepsakeBook,
  onDeleteBook,
  onNavigate,
}) => {
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null
  );
  const [keepsakeBooks, setKeepsakeBooks] = useState<KeepsakeProject[]>([]);
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let active = true;
    const loadLibrary = async () => {
      try {
        const [projects, meta] = await Promise.all([
          loadAllKeepsakeProjects(),
          loadAllMediaMeta(),
        ]);
        if (!active) return;

        const savedKeepsakes = projects.filter(
          (kp) =>
            kp.currentStep >= 2 ||
            kp.pages.length > 0 ||
            kp.acts.some((a) => a.photoIds.length > 0) ||
            (kp.memoryPhotos?.length || 0) > 0 ||
            countGeneratedIllustrations(kp) > 0
        );
        setKeepsakeBooks(savedKeepsakes);

        const nextCovers: Record<string, string> = {};
        await Promise.all(
          savedKeepsakes.map(async (kp) => {
            const coverId =
              kp.coverAssetId ||
              kp.memoryPhotos?.[0]?.assetId ||
              kp.acts.flatMap((a) => a.photoIds)[0] ||
              null;
            if (coverId) {
              const blobs = await getMediaBlobs(coverId).catch(() => null);
              if (!active) return;
              if (blobs?.previewBlob) {
                const url = URL.createObjectURL(blobs.previewBlob);
                createdUrlsRef.current.push(url);
                nextCovers[kp.id] = url;
                return;
              }
              if (meta[coverId]?.remoteAssetUrl) {
                nextCovers[kp.id] = meta[coverId].remoteAssetUrl!;
                return;
              }
            }
            const aj = kp.session?.asyncJob;
            if (
              aj?.jobId &&
              aj?.accessToken &&
              (kp.coverAssetId?.startsWith("gen-") ||
                countGeneratedIllustrations(kp) > 0)
            ) {
              nextCovers[kp.id] = `/api/jobs/${encodeURIComponent(
                aj.jobId
              )}/asset/cover?token=${encodeURIComponent(aj.accessToken)}`;
            }
          })
        );
        if (active && Object.keys(nextCovers).length > 0) {
          setCoverUrls(nextCovers);
        }
      } catch {
        // Keep shelf resilient if IndexedDB is unavailable
      }
    };
    void loadLibrary();

    const urlsAtMount = createdUrlsRef.current;
    return () => {
      active = false;
      for (const u of urlsAtMount) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  const valentineBooks = books.filter((b) => b.kind === "valentine");
  const totalSavedCount = keepsakeBooks.length + valentineBooks.length;

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === "keepsake") {
      await deleteKeepsakeProject(pendingDelete.id).catch(() => {});
      setKeepsakeBooks((prev) => prev.filter((k) => k.id !== pendingDelete.id));
    } else {
      onDeleteBook(pendingDelete.id);
    }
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
            you can re-read, customize spreads, or export print-ready hardcover
            PDFs anytime.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate("keepsake")}
          >
            <Heart size={15} /> Create a New Book
          </button>
        </div>
      </div>

      {totalSavedCount === 0 ? (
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
            Your personalized hardcover storybook awaits
          </h2>
          <p
            style={{
              color: "var(--ink-muted)",
              maxWidth: "460px",
              margin: "0 auto 22px",
            }}
          >
            Upload photos or write chapter memories in minutes, paint 12 custom
            illustrations in your favorite style, and save every edition right
            here.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("keepsake")}
          >
            Create Your Keepsake Book
          </button>
        </div>
      ) : (
        <div className="sample-grid" style={{ marginBottom: "48px" }}>
          {keepsakeBooks.map((kp) => {
            const artTheme = getIllustrationTheme(kp.cast.illustrationThemeId);
            const aiCount = countGeneratedIllustrations(kp);
            const fallbackCover = isVacationOccasion(kp.occasion)
              ? "/images/cover-adventure.jpg"
              : "/images/valentine/cover.jpg";
            const thumbSrc = coverUrls[kp.id] || fallbackCover;
            const title = kp.cast.bookTitle?.trim() || "Untitled Keepsake Book";
            const subtitle =
              kp.cast.subtitle?.trim() ||
              (kp.cast.recipientName
                ? `Dedicated to ${kp.cast.recipientName}`
                : kp.cast.imprintName || "Custom Keepsake Edition");

            return (
              <div key={kp.id} className="book-shelf-card">
                <div className="book-thumb">
                  <img
                    src={thumbSrc}
                    alt={`Cover of ${title}`}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.src !== fallbackCover) {
                        img.src = fallbackCover;
                      }
                    }}
                  />
                </div>
                <div className="book-card-info">
                  <h3>{title}</h3>
                  <p>{subtitle}</p>
                  <div className="book-card-meta">
                    <span className="meta-chip">{artTheme.name}</span>
                    <span className="meta-chip">
                      {kp.pages.length > 0 ? `${kp.pages.length} Pages` : "28 Pages"}
                    </span>
                    <span className="meta-chip">
                      <Sparkles size={11} /> {aiCount}/12 Illustrated
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        onOpenKeepsakeBook
                          ? onOpenKeepsakeBook(kp.id)
                          : onNavigate("keepsake")
                      }
                    >
                      <BookOpen size={14} /> Open &amp; Preview
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setPendingDelete({
                          type: "keepsake",
                          id: kp.id,
                          title,
                        })
                      }
                      aria-label={`Delete ${title}`}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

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
                    {book.mode === "gemini" ? "Illustrated" : "Preview"}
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
                {pendingDelete.type === "book" || pendingDelete.type === "keepsake"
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
