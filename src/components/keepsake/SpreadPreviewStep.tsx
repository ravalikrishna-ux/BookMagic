"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Focus,
  ImagePlus,
  Printer,
  RefreshCw,
} from "lucide-react";
import { runPreflightChecks } from "@/lib/keepsakePaginator";
import {
  BookPageSpec,
  KeepsakeProject,
  LocalMediaAsset,
  PhotoSlotSpec,
  getKeepsakeTheme,
} from "@/lib/keepsakeTypes";

interface SpreadPreviewStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  onUpdatePage: (pageNumber: number, patch: Partial<BookPageSpec>) => void;
  onQuickFillSlot: (
    pageNumber: number,
    slotId: string,
    actNumber: 1 | 2 | 3 | 4 | 5 | undefined,
    file: File
  ) => Promise<void>;
  onJumpToActForPhotos: (actNumber: 1 | 2 | 3 | 4 | 5) => void;
  onUpdateFocalPoint: (
    assetId: string,
    focalPoint: { x: number; y: number }
  ) => void;
  onBackToActs: () => void;
  onContinueToExport: () => void;
}

interface SpreadPair {
  label: string;
  left: BookPageSpec | null;
  right: BookPageSpec | null;
}

const MAX_SAFE_CHARS = 460;

export const SpreadPreviewStep: React.FC<SpreadPreviewStepProps> = ({
  project,
  mediaMeta,
  previewUrls,
  onUpdatePage,
  onQuickFillSlot,
  onJumpToActForPhotos,
  onUpdateFocalPoint,
  onBackToActs,
  onContinueToExport,
}) => {
  const theme = getKeepsakeTheme(project.cast.themeId);
  const preflight = useMemo(
    () => runPreflightChecks(project, mediaMeta),
    [project, mediaMeta]
  );

  // Build 15 facing spread pairs covering Cover + Pages 1–28
  const spreads = useMemo<SpreadPair[]>(() => {
    const byNum = new Map<number, BookPageSpec>();
    for (const p of project.pages) byNum.set(p.pageNumber, p);

    const list: SpreadPair[] = [];
    // Spread 0: Front Endsheet + Page 1 (Title Page)
    list.push({
      label: "Title Page (p.1)",
      left: null,
      right: byNum.get(1) || null,
    });
    // Pages 2–27 paired (2-3, 4-5, ..., 26-27)
    for (let p = 2; p <= 26; p += 2) {
      const left = byNum.get(p) || null;
      const right = byNum.get(p + 1) || null;
      const actTag = left?.actNumber ? `Act ${left.actNumber} · ` : "";
      list.push({
        label: `${actTag}Pages ${p}–${p + 1}`,
        left,
        right,
      });
    }
    // Final spread: Page 28 (Colophon) + Back Endsheet
    list.push({
      label: "Colophon (p.28)",
      left: byNum.get(28) || null,
      right: null,
    });
    return list;
  }, [project.pages]);

  const [spreadIdx, setSpreadIdx] = useState(2); // Start on Act 1 (Pages 4-5)
  const [editingPageNum, setEditingPageNum] = useState<number | null>(null);
  const [focalAssetId, setFocalAssetId] = useState<string | null>(null);

  const quickFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotRef = useRef<{
    pageNumber: number;
    slotId: string;
    actNumber?: 1 | 2 | 3 | 4 | 5;
  } | null>(null);

  const currentSpread = spreads[Math.min(spreadIdx, spreads.length - 1)];

  const triggerQuickUpload = (
    pageNumber: number,
    slot: PhotoSlotSpec
  ) => {
    pendingSlotRef.current = {
      pageNumber,
      slotId: slot.slotId,
      actNumber: slot.actNumber,
    };
    quickFileInputRef.current?.click();
  };

  const handleQuickFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const target = pendingSlotRef.current;
    e.target.value = "";
    if (!file || !target) return;
    await onQuickFillSlot(
      target.pageNumber,
      target.slotId,
      target.actNumber,
      file
    );
    pendingSlotRef.current = null;
  };

  const renderPhotoSlot = (
    page: BookPageSpec,
    slot: PhotoSlotSpec,
    extraClass = ""
  ) => {
    const url = slot.assetId ? previewUrls[slot.assetId] : null;
    const meta = slot.assetId ? mediaMeta[slot.assetId] : null;

    if (url && slot.assetId) {
      const fx = Math.round((meta?.focalPoint.x ?? 0.5) * 100);
      const fy = Math.round((meta?.focalPoint.y ?? 0.5) * 100);
      return (
        <div key={slot.slotId} className={`ks-slot-filled ${extraClass}`}>
          <img
            src={url}
            alt={slot.placeholderLabel}
            style={{ objectPosition: `${fx}% ${fy}%` }}
          />
          <div className="ks-slot-hover-tools">
            <button
              type="button"
              onClick={() => triggerQuickUpload(page.pageNumber, slot)}
              title="Swap photo"
            >
              <RefreshCw size={12} /> Swap
            </button>
            <button
              type="button"
              onClick={() => setFocalAssetId(slot.assetId)}
              title="Adjust crop focus"
            >
              <Focus size={12} /> Focus
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        key={slot.slotId}
        className={`ks-slot-placeholder ${extraClass}`}
        style={{
          background: theme.surfaceHex,
          borderColor: theme.accentHex,
        }}
      >
        <Camera size={22} style={{ color: theme.accentHex }} />
        <strong>{slot.placeholderLabel}</strong>
        <div className="ks-slot-ph-actions">
          <button
            type="button"
            className="ks-btn ks-btn-primary ks-btn-xs"
            onClick={() => triggerQuickUpload(page.pageNumber, slot)}
          >
            <ImagePlus size={12} /> Tap to Add Photo
          </button>
          {slot.actNumber && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-xs"
              onClick={() => onJumpToActForPhotos(slot.actNumber!)}
            >
              Open Act {slot.actNumber}
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderPageSurface = (page: BookPageSpec | null, side: "left" | "right") => {
    if (!page) {
      return (
        <div
          className={`ks-book-page ks-endsheet side-${side}`}
          style={{ background: theme.surfaceHex }}
        >
          <span>Inside {side === "left" ? "Front" : "Back"} Endsheet</span>
        </div>
      );
    }

    const isPhotoOnly =
      page.template === "full_bleed_photo" ||
      page.template === "photo_duo_split" ||
      page.template === "photo_trio_editorial" ||
      page.template === "photo_quad_grid";

    const isOverflow = (page.bodyText?.length || 0) > MAX_SAFE_CHARS;

    return (
      <div
        className={`ks-book-page side-${side} tpl-${page.template}`}
        style={{
          background: theme.paperHex,
          color: theme.inkHex,
        }}
      >
        {page.template === "full_bleed_photo" && page.photoSlots[0] ? (
          renderPhotoSlot(page, page.photoSlots[0], "is-fullbleed")
        ) : page.template === "photo_duo_split" ? (
          <div className="ks-grid-duo">
            {page.photoSlots.slice(0, 2).map((s) => renderPhotoSlot(page, s))}
          </div>
        ) : page.template === "photo_trio_editorial" ? (
          <div className="ks-grid-trio">
            {page.photoSlots[0] &&
              renderPhotoSlot(page, page.photoSlots[0], "is-trio-top")}
            <div className="ks-trio-bottom">
              {page.photoSlots.slice(1, 3).map((s) => renderPhotoSlot(page, s))}
            </div>
          </div>
        ) : page.template === "photo_quad_grid" ? (
          <div className="ks-grid-quad">
            {page.photoSlots.slice(0, 4).map((s) => renderPhotoSlot(page, s))}
          </div>
        ) : page.template === "styled_placeholder" && page.photoSlots[0] ? (
          <div className="ks-page-placeholder-wrap">
            {renderPhotoSlot(page, page.photoSlots[0], "is-framed")}
            {page.bodyText && (
              <p className="ks-page-tipin-note" style={{ color: theme.mutedHex }}>
                {page.bodyText}
              </p>
            )}
          </div>
        ) : (
          <div className="ks-page-editorial">
            {page.kicker && (
              <span className="ks-page-kicker" style={{ color: theme.accentHex }}>
                {page.kicker}
              </span>
            )}
            {page.headline && (
              <h3 className="ks-page-headline">{page.headline}</h3>
            )}
            {page.bodyText && (
              <p className="ks-page-body">{page.bodyText}</p>
            )}
            {page.pullQuote && (
              <blockquote
                className="ks-page-quote"
                style={{
                  color: theme.accentHex,
                  borderLeftColor: theme.secondaryHex,
                }}
              >
                {page.pullQuote}
              </blockquote>
            )}
            <button
              type="button"
              className="ks-edit-page-btn"
              onClick={() => setEditingPageNum(page.pageNumber)}
            >
              <Edit3 size={12} /> Edit Text
            </button>
            {isOverflow && (
              <span className="ks-overflow-tag">
                <AlertTriangle size={11} /> Trim text for print safe zone
              </span>
            )}
          </div>
        )}

        {!isPhotoOnly && (
          <span
            className={`ks-page-folio side-${side}`}
            style={{ color: theme.mutedHex }}
          >
            {page.pageNumber}
          </span>
        )}
      </div>
    );
  };

  const editingPage =
    editingPageNum !== null
      ? project.pages.find((p) => p.pageNumber === editingPageNum) || null
      : null;

  const focalAsset = focalAssetId ? mediaMeta[focalAssetId] || null : null;

  return (
    <div className="ks-step ks-preview-step">
      <input
        ref={quickFileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleQuickFileChange}
      />

      {/* Readiness Bar */}
      <div className="ks-readiness-bar">
        <div className="ks-readiness-stats">
          <span className="ks-stat-pill">
            <CheckCircle2 size={14} /> {preflight.actsWithPhotos} / 5 Acts have photos
          </span>
          <span className="ks-stat-pill">28 Pages &middot; 8.5&quot; &times; 8.5&quot;</span>
          {preflight.placeholderCount > 0 && (
            <span className="ks-stat-pill tone-warn">
              <AlertTriangle size={14} /> {preflight.placeholderCount} placeholder
              {preflight.placeholderCount === 1 ? "" : "s"} — tap to add photo
            </span>
          )}
          {preflight.overflowCount > 0 && (
            <span className="ks-stat-pill tone-error">
              <AlertTriangle size={14} /> {preflight.overflowCount} text overflow
            </span>
          )}
        </div>

        <div className="ks-readiness-actions">
          <button
            type="button"
            className="ks-btn ks-btn-ghost"
            onClick={onBackToActs}
          >
            <ArrowLeft size={14} /> Edit Acts
          </button>
          <button
            type="button"
            className="ks-btn ks-btn-primary"
            onClick={onContinueToExport}
          >
            <Printer size={15} /> Print-Ready PDF &amp; Checkout
          </button>
        </div>
      </div>

      {/* Spread Navigation */}
      <div className="ks-spread-nav">
        <button
          type="button"
          className="ks-btn ks-btn-ghost"
          disabled={spreadIdx === 0}
          onClick={() => setSpreadIdx((i) => Math.max(0, i - 1))}
        >
          <ChevronLeft size={16} /> Prev Spread
        </button>

        <div className="ks-spread-title">
          <strong>{currentSpread.label}</strong>
          <span className="ks-muted">
            Spread {spreadIdx + 1} of {spreads.length}
          </span>
        </div>

        <button
          type="button"
          className="ks-btn ks-btn-ghost"
          disabled={spreadIdx === spreads.length - 1}
          onClick={() => setSpreadIdx((i) => Math.min(spreads.length - 1, i + 1))}
        >
          Next Spread <ChevronRight size={16} />
        </button>
      </div>

      {/* Two-Page Square Spread Stage */}
      <div className="ks-spread-stage">
        <div className="ks-spread-book">
          {renderPageSurface(currentSpread.left, "left")}
          <div className="ks-gutter-shadow" aria-hidden="true" />
          {renderPageSurface(currentSpread.right, "right")}
        </div>
      </div>

      {/* Spread Thumbnail Strip */}
      <div className="ks-spread-strip">
        {spreads.map((sp, idx) => {
          const hasUnfilled = [sp.left, sp.right].some(
            (p) =>
              p &&
              p.pageNumber !== 27 &&
              p.photoSlots.some((s) => !s.assetId)
          );
          return (
            <button
              key={sp.label}
              type="button"
              className={`ks-strip-pill ${idx === spreadIdx ? "is-active" : ""} ${
                hasUnfilled ? "has-ph" : ""
              }`}
              onClick={() => setSpreadIdx(idx)}
            >
              {sp.label}
            </button>
          );
        })}
      </div>

      {/* Inline Text Editor Drawer */}
      {editingPage && (
        <div className="ks-modal-backdrop" onClick={() => setEditingPageNum(null)}>
          <div className="ks-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ks-card-head">
              <h3>Edit Page {editingPage.pageNumber} Text</h3>
              <span
                className={`ks-muted ${
                  (editingPage.bodyText?.length || 0) > MAX_SAFE_CHARS
                    ? "ks-text-danger"
                    : ""
                }`}
              >
                {editingPage.bodyText?.length || 0} / {MAX_SAFE_CHARS} chars
              </span>
            </div>

            {editingPage.headline !== undefined && (
              <label className="ks-field">
                <span>Headline</span>
                <input
                  type="text"
                  value={editingPage.headline}
                  onChange={(e) =>
                    onUpdatePage(editingPage.pageNumber, {
                      headline: e.target.value,
                    })
                  }
                />
              </label>
            )}

            <label className="ks-field" style={{ marginTop: 10 }}>
              <span>Story Copy</span>
              <textarea
                rows={6}
                value={editingPage.bodyText || ""}
                onChange={(e) =>
                  onUpdatePage(editingPage.pageNumber, {
                    bodyText: e.target.value,
                  })
                }
              />
            </label>

            {editingPage.pullQuote !== undefined && (
              <label className="ks-field" style={{ marginTop: 10 }}>
                <span>Pull Quote</span>
                <input
                  type="text"
                  value={editingPage.pullQuote}
                  onChange={(e) =>
                    onUpdatePage(editingPage.pageNumber, {
                      pullQuote: e.target.value,
                    })
                  }
                />
              </label>
            )}

            <div className="ks-modal-actions">
              <button
                type="button"
                className="ks-btn ks-btn-primary"
                onClick={() => setEditingPageNum(null)}
              >
                Done Editing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Focal-Point Adjuster Modal */}
      {focalAsset && (
        <div className="ks-modal-backdrop" onClick={() => setFocalAssetId(null)}>
          <div className="ks-modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Adjust Print Crop Focus</h3>
            <p className="ks-muted">
              Center faces cleanly inside the 8.5&quot; &times; 8.5&quot; square bleed.
            </p>
            {previewUrls[focalAsset.id] && (
              <div className="ks-focal-preview">
                <img
                  src={previewUrls[focalAsset.id]}
                  alt={focalAsset.fileName}
                  style={{
                    objectPosition: `${Math.round(focalAsset.focalPoint.x * 100)}% ${Math.round(
                      focalAsset.focalPoint.y * 100
                    )}%`,
                  }}
                />
              </div>
            )}
            <div className="ks-focal-controls">
              <label className="ks-field">
                <span>Horizontal ({Math.round(focalAsset.focalPoint.x * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(focalAsset.focalPoint.x * 100)}
                  onChange={(e) =>
                    onUpdateFocalPoint(focalAsset.id, {
                      x: Number(e.target.value) / 100,
                      y: focalAsset.focalPoint.y,
                    })
                  }
                />
              </label>
              <label className="ks-field">
                <span>Vertical ({Math.round(focalAsset.focalPoint.y * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(focalAsset.focalPoint.y * 100)}
                  onChange={(e) =>
                    onUpdateFocalPoint(focalAsset.id, {
                      x: focalAsset.focalPoint.x,
                      y: Number(e.target.value) / 100,
                    })
                  }
                />
              </label>
            </div>
            <div className="ks-modal-actions">
              <button
                type="button"
                className="ks-btn ks-btn-primary"
                onClick={() => setFocalAssetId(null)}
              >
                Save Crop Focus
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="ks-step-footer">
        <button type="button" className="ks-btn ks-btn-ghost" onClick={onBackToActs}>
          <ArrowLeft size={15} /> Back to 5 Acts
        </button>
        <button
          type="button"
          className="ks-btn ks-btn-primary ks-btn-lg"
          onClick={onContinueToExport}
        >
          Proceed to Print-Ready PDF &amp; Checkout <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
