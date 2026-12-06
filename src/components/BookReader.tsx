"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Edit3,
  Feather,
  Heart,
  Package,
  Printer,
  RefreshCw,
} from "lucide-react";
import { BookPage, Storybook } from "@/lib/types";
import { VALENTINE_TITLE_OPTIONS } from "@/lib/valentineStory";
import { LuluModalTab, LuluPrintModal } from "./LuluPrintModal";

interface BookReaderProps {
  book: Storybook;
  onUpdateBook: (updated: Storybook) => void;
  onRegenerateCoverArt: () => Promise<string | null>;
  onRegeneratePageArt: (pageNumber: number) => Promise<string | null>;
  onBackToShelf: () => void;
  aiConnected: boolean;
}

type SpreadSlot =
  | { type: "cover" }
  | { type: "dedication" }
  | { type: "page"; page: BookPage }
  | { type: "end" }
  | null;

function renderFormattedStoryText(text: string) {
  const parts = text.split(/(\[Photo of [^\]]+\])/g);
  return parts.map((segment, index) => {
    if (segment.startsWith("[Photo of ") && segment.endsWith("]")) {
      return (
        <span key={index} className="photo-spot-tag">
          {segment}
        </span>
      );
    }
    return <React.Fragment key={index}>{segment}</React.Fragment>;
  });
}

export const BookReader: React.FC<BookReaderProps> = ({
  book,
  onUpdateBook,
  onRegenerateCoverArt,
  onRegeneratePageArt,
  onBackToShelf,
  aiConnected,
}) => {
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [editingCover, setEditingCover] = useState(false);
  const [editingPageNum, setEditingPageNum] = useState<number | null>(null);
  const [editingDedication, setEditingDedication] = useState(false);
  const [luluOpen, setLuluOpen] = useState(false);
  const [luluInitialTab, setLuluInitialTab] = useState<LuluModalTab>("imprint");
  const [toast, setToast] = useState<{
    message: string;
    tone: "success" | "info" | "error";
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const openPublishModal = (tab: LuluModalTab) => {
    setLuluInitialTab(tab);
    setLuluOpen(true);
  };

  const showToast = (
    message: string,
    tone: "success" | "info" | "error" = "success"
  ) => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const spreads = useMemo<[SpreadSlot, SpreadSlot][]>(() => {
    const list: [SpreadSlot, SpreadSlot][] = [];
    list.push([{ type: "cover" }, null]);
    if (book.pages.length > 0) {
      list.push([
        { type: "dedication" },
        { type: "page", page: book.pages[0] },
      ]);
      for (let i = 1; i < book.pages.length; i += 2) {
        const left: SpreadSlot = { type: "page", page: book.pages[i] };
        const right: SpreadSlot =
          i + 1 < book.pages.length
            ? { type: "page", page: book.pages[i + 1] }
            : { type: "end" };
        list.push([left, right]);
      }
      if (book.pages.length % 2 === 1) {
        list.push([{ type: "end" }, null]);
      }
    }
    return list;
  }, [book.pages]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (luluOpen) {
        if (e.key === "Escape") {
          setLuluOpen(false);
        }
        return;
      }
      if (
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.tagName === "INPUT"
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        setSpreadIndex((prev) => Math.min(prev + 1, spreads.length - 1));
      } else if (e.key === "ArrowLeft") {
        setSpreadIndex((prev) => Math.max(prev - 1, 0));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [spreads.length, luluOpen]);

  const currentSpread = spreads[spreadIndex] || [null, null];

  const handlePagePatch = (pageNumber: number, patch: Partial<BookPage>) => {
    const nextBook: Storybook = {
      ...book,
      pages: book.pages.map((p) =>
        p.pageNumber === pageNumber ? { ...p, ...patch } : p
      ),
    };
    onUpdateBook(nextBook);
  };

  const handleDedicationChange = (newDedication: string) => {
    onUpdateBook({ ...book, dedication: newDedication });
  };

  const getSpreadLabel = () => {
    if (spreadIndex === 0) return "Front Cover";
    if (spreadIndex === 1) return "Dedication & Page 1";
    const [left, right] = currentSpread;
    if (left?.type === "page" && right?.type === "page") {
      return `Pages ${left.page.pageNumber}–${right.page.pageNumber} of ${book.pages.length}`;
    }
    if (left?.type === "page") {
      return `Page ${left.page.pageNumber} & Back Cover`;
    }
    return book.publishSettings?.closingHeading || "The End";
  };

  const starringFaces = (book.referenceFaces || []).filter(
    (f) => f.photo?.dataUrl
  );
  const hasReferenceFace =
    starringFaces.length > 0 || Boolean(book.referencePhoto?.base64);
  const canRedrawArt = hasReferenceFace || book.kind === "valentine";
  const isTemplatePreview = book.mode === "preview";

  const handleTriggerRedrawCover = async () => {
    if (!canRedrawArt) {
      showToast("Upload a face photo first to redraw art with Gemini.", "info");
      return;
    }
    const err = await onRegenerateCoverArt();
    if (err) {
      showToast(err, "error");
    } else {
      showToast("Cover illustration updated!", "success");
    }
  };

  const handleTriggerRedrawPage = async (pageNumber: number) => {
    if (!canRedrawArt) {
      showToast("Upload a face photo first to redraw art with Gemini.", "info");
      return;
    }
    const err = await onRegeneratePageArt(pageNumber);
    if (err) {
      showToast(err, "error");
    } else {
      showToast(`Page ${pageNumber} illustration updated!`, "success");
    }
  };

  const pub = book.publishSettings || {};

  const metaSubtitleParts = [
    book.subtitle,
    pub.imprintPublisher ? pub.imprintPublisher : null,
    book.artStyle,
    book.imageModel
      ? book.imageModel
      : isTemplatePreview
        ? "Template Preview"
        : null,
  ].filter(Boolean);

  const renderSlot = (slot: SpreadSlot) => {
    if (!slot) return <div className="spread-half" />;

    if (slot.type === "dedication") {
      return (
        <div className="spread-half dedication-page">
          <div className="dedication-ornament" aria-hidden="true">
            <Heart size={26} />
          </div>
          <p
            style={{
              fontSize: "0.76rem",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "var(--ink-subtle)",
              margin: "0 0 12px",
            }}
          >
            With Love
          </p>

          {editingDedication ? (
            <div style={{ width: "100%", maxWidth: 360 }}>
              <textarea
                className="page-story-textarea"
                value={book.dedication}
                onChange={(e) => handleDedicationChange(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ marginTop: 10 }}
                onClick={() => {
                  setEditingDedication(false);
                  showToast("Dedication saved to your book.", "success");
                }}
              >
                Done Editing
              </button>
            </div>
          ) : (
            <>
              <p className="dedication-handwriting">
                &ldquo;{book.dedication}&rdquo;
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-sm no-print"
                onClick={() => setEditingDedication(true)}
              >
                <Edit3 size={14} /> Edit Dedication
              </button>
            </>
          )}
        </div>
      );
    }

    if (slot.type === "end") {
      return (
        <div className="spread-half dedication-page">
          <p
            style={{
              fontSize: "0.78rem",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "var(--gold)",
              margin: "0 0 10px",
              fontWeight: 700,
            }}
          >
            {pub.imprintPublisher || "Heirloom Keepsake Edition"}
          </p>
          <h2
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "2.1rem",
              margin: "0 0 12px",
            }}
          >
            {pub.closingHeading || "The End"}
          </h2>
          <p
            style={{
              color: "var(--ink-muted)",
              maxWidth: 320,
              margin: "0 0 18px",
            }}
          >
            {pub.closingSubline ||
              `Bound with love for ${book.meta.heroName.trim() || "your family"}. Ready to read again tonight or publish as a keepsake hardcover.`}
          </p>

          {book.wonderWord && (
            <div className="wonder-word-card">
              <span className="wonder-word-label">
                Tonight&apos;s Extraordinary Word
              </span>
              <strong>{book.wonderWord.word}</strong>
              <p>{book.wonderWord.meaning}</p>
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              justifyContent: "center",
              marginTop: 18,
            }}
          >
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openPublishModal("imprint")}
            >
              <Feather size={15} /> Customize &amp; Publish Hardcover
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} /> Home Print / PDF
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSpreadIndex(0)}
            >
              Read Again
            </button>
          </div>
        </div>
      );
    }

    if (slot.type === "page") {
      const page = slot.page;
      const isEditing = editingPageNum === page.pageNumber;
      const isGiftLetter = page.layout === "gift-letter";
      const displayPhoto =
        page.framedPhotoUrl ||
        (isGiftLetter ? book.valentineMeta?.couplePhotoDataUrl : undefined);

      if (isGiftLetter) {
        return (
          <div className="spread-half gift-letter-page">
            <div className="gift-letter-frame">
              <div className="gift-letter-kicker">
                <Heart size={13} fill="currentColor" />
                <span>{page.chapterBadge || "In My Own Words"}</span>
              </div>

              {displayPhoto ? (
                <div className="gift-photo-mat">
                  <img
                    src={displayPhoto}
                    alt={
                      page.framedPhotoCaption || "Framed couple keepsake photo"
                    }
                  />
                  {page.framedPhotoCaption && (
                    <span className="gift-photo-caption">
                      {page.framedPhotoCaption}
                    </span>
                  )}
                </div>
              ) : page.imageUrl ? (
                <div className="gift-photo-mat">
                  <img
                    src={page.imageUrl}
                    alt="Keepsake portrait illustration"
                  />
                  {page.framedPhotoCaption && (
                    <span className="gift-photo-caption">
                      {page.framedPhotoCaption}
                    </span>
                  )}
                </div>
              ) : null}

              {isEditing ? (
                <div
                  style={{
                    width: "100%",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    textAlign: "left",
                  }}
                >
                  <input
                    className="input"
                    style={{ fontSize: "0.84rem", padding: "7px 10px" }}
                    value={page.chapterBadge || ""}
                    onChange={(e) =>
                      handlePagePatch(page.pageNumber, {
                        chapterBadge: e.target.value,
                      })
                    }
                    placeholder="Page Kicker (e.g., In My Own Words)"
                  />
                  <input
                    className="input"
                    style={{ fontSize: "0.84rem", padding: "7px 10px" }}
                    value={page.framedPhotoCaption || ""}
                    onChange={(e) =>
                      handlePagePatch(page.pageNumber, {
                        framedPhotoCaption: e.target.value,
                      })
                    }
                    placeholder="Framed Photo Caption"
                  />
                  <textarea
                    className="page-story-textarea"
                    rows={6}
                    value={page.text}
                    onChange={(e) =>
                      handlePagePatch(page.pageNumber, { text: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ alignSelf: "center" }}
                    onClick={() => {
                      setEditingPageNum(null);
                      showToast("Your gift note has been saved.", "success");
                    }}
                  >
                    Save Gift Note
                  </button>
                </div>
              ) : (
                <p className="gift-letter-handwriting">{page.text}</p>
              )}

              <p className="gift-letter-print-note no-print">
                In your Lulu hardcover PDF, this letter prints on the left
                stationery page opposite your framed photo on the right.
              </p>
            </div>

            <div className="page-footer-bar">
              <span>{`Page ${page.pageNumber} • Verbatim Gift Page`}</span>
              {!isEditing && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm no-print"
                  style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                  onClick={() => setEditingPageNum(page.pageNumber)}
                >
                  <Edit3 size={12} /> Edit Note
                </button>
              )}
            </div>
          </div>
        );
      }

      return (
        <div className="spread-half art-page">
          <div>
            {page.chapterBadge && !isEditing && (
              <div className="chapter-badge">{page.chapterBadge}</div>
            )}

            <div className="page-illustration-wrap">
              {page.imageUrl ? (
                <>
                  <img
                    src={page.imageUrl}
                    alt={`Illustration for page ${page.pageNumber}`}
                  />
                  {isTemplatePreview && (
                    <span className="placeholder-art-badge no-print">
                      Sample placeholder art
                    </span>
                  )}
                </>
              ) : (
                <div className="art-error-box">
                  <AlertCircle size={28} />
                  <strong>Illustration couldn&apos;t load</strong>
                  <span>
                    {page.imageError ||
                      "Tap Retry below to generate this page with Gemini."}
                  </span>
                  {aiConnected && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={page.isGeneratingImage || !canRedrawArt}
                      onClick={() => handleTriggerRedrawPage(page.pageNumber)}
                      title={
                        !canRedrawArt
                          ? "Upload a face photo first"
                          : "Retry generating this illustration"
                      }
                    >
                      <RefreshCw size={14} />
                      {page.isGeneratingImage
                        ? "Painting..."
                        : !canRedrawArt
                          ? "Upload Photo First"
                          : "Retry Illustration"}
                    </button>
                  )}
                </div>
              )}

              {aiConnected && page.imageUrl && (
                <button
                  type="button"
                  className="regen-art-btn no-print"
                  disabled={page.isGeneratingImage || !canRedrawArt}
                  onClick={() => handleTriggerRedrawPage(page.pageNumber)}
                  title={
                    !canRedrawArt
                      ? "Upload a face photo first to redraw art with Gemini"
                      : "Redraw this page illustration with your uploaded face"
                  }
                >
                  <RefreshCw size={12} />
                  {page.isGeneratingImage
                    ? "Painting..."
                    : !canRedrawArt
                      ? "Needs Face Photo"
                      : "Redraw Art"}
                </button>
              )}
            </div>

            {page.soundEffect && !isEditing && (
              <div className="sound-effect-callout" aria-hidden="true">
                {page.soundEffect}
              </div>
            )}

            {isEditing ? (
              <div className="art-edit-panel" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <input
                  className="input"
                  style={{ fontSize: "0.84rem", padding: "7px 10px" }}
                  value={page.chapterBadge || ""}
                  onChange={(e) =>
                    handlePagePatch(page.pageNumber, {
                      chapterBadge: e.target.value,
                    })
                  }
                  placeholder="Spread Header (optional)"
                />
                <textarea
                  className="page-story-textarea"
                  value={page.text}
                  onChange={(e) =>
                    handlePagePatch(page.pageNumber, { text: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ alignSelf: "flex-start" }}
                  onClick={() => {
                    setEditingPageNum(null);
                    showToast(
                      `Page ${page.pageNumber} saved to your book.`,
                      "success"
                    );
                  }}
                >
                  Save Page Text
                </button>
              </div>
            ) : (
              <p className="page-story-text">
                {renderFormattedStoryText(page.text)}
              </p>
            )}

            {page.interactiveCue && !isEditing && (
              <div className="interactive-cue-box">
                <span>{page.interactiveCue}</span>
              </div>
            )}
          </div>

          <div className="page-footer-bar">
            <span>{`Page ${page.pageNumber}`}</span>
            {!isEditing && (
              <button
                type="button"
                className="btn btn-ghost btn-sm no-print"
                style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                onClick={() => setEditingPageNum(page.pageNumber)}
              >
                <Edit3 size={12} /> Edit Text
              </button>
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <>
      <div id="book-reader-top" className="container reader-shell no-print">
        <div className="reader-toolbar">
          <div className="reader-title-block">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ paddingLeft: 0, marginBottom: 4 }}
              onClick={onBackToShelf}
            >
              <ArrowLeft size={14} /> Back to Bookshelf
            </button>
            <h1>{book.title}</h1>
            <p>{metaSubtitleParts.join(" • ")}</p>
          </div>

          <div className="reader-actions">
            {starringFaces.length > 0 && (
              <div className="starring-strip" title="Uploaded face references">
                {starringFaces.map((f) => (
                  <img
                    key={f.id}
                    src={f.photo!.dataUrl}
                    alt={f.name}
                    className="starring-avatar"
                  />
                ))}
                <span>
                  {`Starring ${starringFaces.map((f) => f.name).join(" & ")}`}
                </span>
              </div>
            )}
            <button
              id="reader-customize-publish"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => openPublishModal("imprint")}
            >
              <Feather size={15} /> Customize for Publishing
            </button>
            <button
              id="reader-lulu-print"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openPublishModal("export")}
            >
              <Package size={15} /> Export &amp; Order Hardcover
            </button>
            <button
              id="reader-print-pdf"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} /> Home Print
            </button>
          </div>
        </div>

        <div className="book-stage">
          {spreadIndex === 0 ? (
            <div className="book-cover-stage-wrap">
              <div className="book-cover-stage">
                {book.coverImageUrl ? (
                  <>
                    <img
                      src={book.coverImageUrl}
                      alt={`Cover illustration for ${book.title}`}
                      className="book-cover-art"
                    />
                    <div className="book-cover-overlay">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <span className="cover-kicker">
                          {pub.coverKicker ||
                            pub.imprintPublisher ||
                            (isTemplatePreview
                              ? "Template Preview"
                              : "Heirloom Keepsake")}
                        </span>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            id="cover-edit-title-btn"
                            type="button"
                            className="regen-art-btn"
                            style={{ position: "static" }}
                            onClick={() => setEditingCover((v) => !v)}
                          >
                            <Edit3 size={12} />
                            {editingCover ? "Done" : "Edit Cover Title"}
                          </button>
                          {aiConnected && (
                            <button
                              type="button"
                              className="regen-art-btn"
                              style={{ position: "static" }}
                              disabled={
                                book.isRegeneratingCover || !canRedrawArt
                              }
                              onClick={handleTriggerRedrawCover}
                              title={
                                !canRedrawArt
                                  ? "Upload a face photo first to redraw cover art"
                                  : "Redraw cover with Gemini"
                              }
                            >
                              <RefreshCw size={12} />
                              {book.isRegeneratingCover
                                ? "Painting..."
                                : !canRedrawArt
                                  ? "Needs Face Photo"
                                  : "Redraw Cover"}
                            </button>
                          )}
                        </div>
                      </div>
                      <div>
                        <h2 className="cover-title">{book.title}</h2>
                        <p className="cover-subtitle">{book.subtitle}</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div
                    className="art-error-box"
                    style={{ aspectRatio: "3 / 4", padding: 36 }}
                  >
                    <AlertCircle size={32} />
                    <strong>Cover illustration didn&apos;t complete</strong>
                    <span>
                      {book.coverImageError ||
                        "Tap below to generate the cover with Gemini."}
                    </span>
                    {aiConnected && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={book.isRegeneratingCover || !canRedrawArt}
                        onClick={handleTriggerRedrawCover}
                      >
                        <RefreshCw size={14} />
                        {book.isRegeneratingCover
                          ? "Painting Cover..."
                          : !canRedrawArt
                            ? "Upload Photo First"
                            : "Retry Cover Illustration"}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {editingCover && (
                <div className="cover-inline-editor">
                  <div className="cover-inline-head">
                    <strong>Customize Front Cover Text</strong>
                    <button
                      type="button"
                      className="inline-link-btn"
                      style={{ fontSize: "0.8rem" }}
                      onClick={() => {
                        setEditingCover(false);
                        openPublishModal("imprint");
                      }}
                    >
                      Spine &amp; Imprint Settings &rarr;
                    </button>
                  </div>

                  {book.kind === "valentine" && (
                    <div className="valentine-inspo-row" style={{ marginTop: 0 }}>
                      <span className="valentine-inspo-label">Ideas:</span>
                      {VALENTINE_TITLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`valentine-inspo-pill ${
                            book.title === opt.title ? "active-solid" : ""
                          }`}
                          onClick={() => onUpdateBook({ ...book, title: opt.title })}
                        >
                          {opt.title}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="form-field">
                    <label className="form-label" htmlFor="inline-cover-title">
                      Title
                    </label>
                    <input
                      id="inline-cover-title"
                      className="input"
                      value={book.title}
                      onChange={(e) =>
                        onUpdateBook({ ...book, title: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label
                      className="form-label"
                      htmlFor="inline-cover-subtitle"
                    >
                      Subtitle
                    </label>
                    <input
                      id="inline-cover-subtitle"
                      className="input"
                      value={book.subtitle}
                      onChange={(e) =>
                        onUpdateBook({ ...book, subtitle: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="inline-cover-kicker">
                      Top Edition Kicker
                    </label>
                    <input
                      id="inline-cover-kicker"
                      className="input"
                      value={pub.coverKicker ?? ""}
                      placeholder="e.g., First Edition • Private Family Press"
                      onChange={(e) =>
                        onUpdateBook({
                          ...book,
                          publishSettings: {
                            ...pub,
                            coverKicker: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingCover(false);
                      showToast("Cover details saved!", "success");
                    }}
                  >
                    Save Cover
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="book-spread">
              {renderSlot(currentSpread[0])}
              {renderSlot(currentSpread[1])}
            </div>
          )}
        </div>

        <div className="reader-nav">
          <button
            id="reader-prev-spread"
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={spreadIndex === 0}
            onClick={() => {
              setSpreadIndex((prev) => Math.max(prev - 1, 0));
            }}
          >
            <ArrowLeft size={15} /> Previous
          </button>
          <span className="spread-indicator">{getSpreadLabel()}</span>
          <button
            id="reader-next-spread"
            type="button"
            className="btn btn-primary btn-sm"
            disabled={spreadIndex === spreads.length - 1}
            onClick={() => {
              setSpreadIndex((prev) =>
                Math.min(prev + 1, spreads.length - 1)
              );
            }}
          >
            {spreadIndex === 0 ? "Open Book" : "Next Spread"}{" "}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`floating-toast no-print ${toast.tone}`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === "success" ? (
            <BookmarkCheck size={16} />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <LuluPrintModal
        key={luluOpen ? `open-${luluInitialTab}` : "closed"}
        isOpen={luluOpen}
        onClose={() => setLuluOpen(false)}
        book={book}
        onUpdateBook={onUpdateBook}
        initialTab={luluInitialTab}
      />

      {/* Dedicated clean print/PDF booklet layout */}
      <div className="print-book-container" aria-hidden="true">
        <section className="print-sheet">
          {book.coverImageUrl && (
            <img src={book.coverImageUrl} alt={book.title} />
          )}
          <h1>{book.title}</h1>
          <p>{book.subtitle}</p>
          {pub.imprintPublisher && (
            <span style={{ fontSize: "0.95rem", color: "#555", marginTop: 10 }}>
              {pub.imprintPublisher}
            </span>
          )}
        </section>
        <section className="print-sheet">
          <p
            style={{
              fontFamily: "var(--font-hand)",
              fontSize: "2.2rem",
              maxWidth: 540,
            }}
          >
            &ldquo;{book.dedication}&rdquo;
          </p>
        </section>
        {book.pages.map((page) => (
          <section key={page.pageNumber} className="print-sheet">
            {page.imageUrl && (
              <img src={page.imageUrl} alt={`Page ${page.pageNumber}`} />
            )}
            <p>{page.text}</p>
            <span style={{ fontSize: "0.9rem", color: "#666", marginTop: 12 }}>
              {`Page ${page.pageNumber}`}
            </span>
          </section>
        ))}
      </div>
    </>
  );
};
