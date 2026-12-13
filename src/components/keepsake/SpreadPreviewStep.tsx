"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Focus,
  ImagePlus,
  Loader2,
  MessageCircleHeart,
  Palette,
  Printer,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  AsyncSlotKey,
  getSpreadIndexForSlotKey,
  isValidAsyncSlotKey,
} from "@/lib/jobTypes";
import { runPreflightChecks } from "@/lib/keepsakePaginator";
import {
  ActInput,
  BookPageSpec,
  CastMetadata,
  ILLUSTRATION_THEMES,
  IllustrationThemeId,
  InterviewChatMessage,
  KeepsakeProject,
  LocalMediaAsset,
  PhotoSlotSpec,
  getIllustrationTheme,
  getKeepsakeTheme,
} from "@/lib/keepsakeTypes";
import { AsyncJobUiState } from "@/lib/useAsyncBookGenerator";
import { AsyncStudioDock } from "./AsyncStudioDock";
import { BookEditAssistant } from "./BookEditAssistant";

export interface SlotEditOptions {
  customScenePrompt?: string;
  editInstruction?: string;
  saveAsGlobalDirective?: boolean;
}

interface SpreadPreviewStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  aiConnected: boolean;
  customApiKey?: string;
  asyncJobState?: AsyncJobUiState;
  onUpdatePage: (pageNumber: number, patch: Partial<BookPageSpec>) => void;
  onUpdateCast?: (patch: Partial<CastMetadata>) => void;
  onApplyActEdit?: (
    actNumber: 1 | 2 | 3 | 4 | 5,
    patch: Partial<ActInput>
  ) => void;
  onApplyVisualDirectiveGlobally?: (
    directive: string,
    reillustrateNow: boolean
  ) => void;
  onUpdateInterviewEditChat?: (
    messages: InterviewChatMessage[],
    interactionId?: string | null
  ) => void;
  onQuickFillSlot: (
    pageNumber: number,
    slotId: string,
    actNumber: 1 | 2 | 3 | 4 | 5 | undefined,
    file: File
  ) => Promise<void>;
  onRegenerateSlot: (
    pageNumber: number,
    slotId: string,
    options?: SlotEditOptions
  ) => Promise<void>;
  onRegenerateCover: (options?: SlotEditOptions) => Promise<void>;
  onToggleSlotOriginal: (pageNumber: number, slotId: string) => void;
  onReillustrateWithTheme: (themeId: IllustrationThemeId) => void;
  onResumeMissingIllustrations?: () => void;
  onOpenIllustrationStudio?: () => void;
  onRetryFailedSlots?: () => void;
  getFallbackSlotUrl?: (
    assetId?: string | null,
    slotKey?: AsyncSlotKey
  ) => string | undefined;
  onImageLoadError?: (
    assetId?: string | null,
    slotKey?: AsyncSlotKey
  ) => void;
  onOpenSaveModal?: () => void;
  onDismissAsyncBanner?: () => void;
  onJumpToActForPhotos: (actNumber: 1 | 2 | 3 | 4 | 5) => void;
  onUpdateFocalPoint: (
    assetId: string,
    focalPoint: { x: number; y: number }
  ) => void;
  onOpenSettings: () => void;
  onBackToActs: () => void;
  onContinueToExport: () => void;
}

interface SpreadPair {
  label: string;
  shortLabel: string;
  isCoverSpread?: boolean;
  left: BookPageSpec | null;
  right: BookPageSpec | null;
}

const MAX_SAFE_CHARS = 460;
const VISUAL_EDIT_QUICK_CHIPS = [
  "Remove my glasses",
  "Warmer golden light",
  "Bigger smiles",
  "Simpler background",
];

export const SpreadPreviewStep: React.FC<SpreadPreviewStepProps> = ({
  project,
  mediaMeta,
  previewUrls,
  aiConnected,
  customApiKey,
  asyncJobState,
  onUpdatePage,
  onUpdateCast,
  onApplyActEdit,
  onApplyVisualDirectiveGlobally,
  onUpdateInterviewEditChat,
  onQuickFillSlot,
  onRegenerateSlot,
  onRegenerateCover,
  onToggleSlotOriginal,
  onReillustrateWithTheme,
  onResumeMissingIllustrations,
  onOpenIllustrationStudio,
  onRetryFailedSlots,
  getFallbackSlotUrl,
  onImageLoadError,
  onOpenSaveModal,
  onDismissAsyncBanner,
  onJumpToActForPhotos,
  onUpdateFocalPoint,
  onOpenSettings,
  onBackToActs,
  onContinueToExport,
}) => {
  const theme = getKeepsakeTheme(project.cast.themeId);
  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const preflight = useMemo(
    () => runPreflightChecks(project, mediaMeta),
    [project, mediaMeta]
  );

  // Build Cover Spread + 15 facing interior spread pairs covering Pages 1–28
  const spreads = useMemo<SpreadPair[]>(() => {
    const byNum = new Map<number, BookPageSpec>();
    for (const p of project.pages) byNum.set(p.pageNumber, p);

    const list: SpreadPair[] = [];
    // Spread 0: Hardcover Front & Back Cover Preview
    list.push({
      label: "Cover",
      shortLabel: "Cover",
      isCoverSpread: true,
      left: null,
      right: null,
    });
    // Spread 1: Front Endsheet + Page 1 (Title Page)
    list.push({
      label: "Title Page (p.1)",
      shortLabel: "Title",
      left: null,
      right: byNum.get(1) || null,
    });
    // Pages 2–27 paired (2-3, 4-5, ..., 26-27)
    for (let p = 2; p <= 26; p += 2) {
      const left = byNum.get(p) || null;
      const right = byNum.get(p + 1) || null;
      const actTag = left?.actNumber ? `Chapter ${left.actNumber} · ` : "";
      list.push({
        label: `${actTag}Pages ${p}–${p + 1}`,
        shortLabel: `p.${p}–${p + 1}`,
        left,
        right,
      });
    }
    // Final spread: Page 28 (Colophon) + Back Endsheet
    list.push({
      label: "Colophon (p.28)",
      shortLabel: "p.28",
      left: byNum.get(28) || null,
      right: null,
    });
    return list;
  }, [project.pages]);

  const [spreadIdx, setSpreadIdx] = useState(0); // Start on Front Cover
  const [editingPageNum, setEditingPageNum] = useState<number | null>(null);
  const [focalAssetId, setFocalAssetId] = useState<string | null>(null);
  const [busySlotKey, setBusySlotKey] = useState<string | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [editChatOpen, setEditChatOpen] = useState(false);
  const [promptTarget, setPromptTarget] = useState<{
    kind: "cover" | "slot";
    pageNumber?: number;
    slotId?: string;
    label: string;
    scenePrompt: string;
    hasExistingArt: boolean;
    activeTab: "edit" | "prompt";
    editInstruction: string;
    saveAsGlobalDirective: boolean;
  } | null>(null);

  const quickFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotRef = useRef<{
    pageNumber: number;
    slotId: string;
    actNumber?: 1 | 2 | 3 | 4 | 5;
  } | null>(null);

  const currentSpread = spreads[Math.min(spreadIdx, spreads.length - 1)];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        editingPageNum !== null ||
        showThemeModal ||
        editChatOpen ||
        promptTarget !== null ||
        focalAssetId !== null
      ) {
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const tag = active?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        active?.isContentEditable
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        setSpreadIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setSpreadIdx((i) => Math.min(spreads.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    editingPageNum,
    showThemeModal,
    editChatOpen,
    promptTarget,
    focalAssetId,
    spreads.length,
  ]);

  const triggerQuickUpload = (pageNumber: number, slot: PhotoSlotSpec) => {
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

  const runRegenerateSlot = async (
    pageNumber: number,
    slotId: string,
    options?: SlotEditOptions
  ) => {
    if (!aiConnected) {
      onOpenSettings();
      return;
    }
    const key = `${pageNumber}:${slotId}`;
    setBusySlotKey(key);
    setRegenError(null);
    try {
      await onRegenerateSlot(pageNumber, slotId, options);
    } catch (err) {
      setRegenError(
        err instanceof Error ? err.message : "Could not generate illustration."
      );
    } finally {
      setBusySlotKey(null);
    }
  };

  const runRegenerateCover = async (options?: SlotEditOptions) => {
    if (!aiConnected) {
      onOpenSettings();
      return;
    }
    setBusySlotKey("cover");
    setRegenError(null);
    try {
      await onRegenerateCover(options);
    } catch (err) {
      setRegenError(
        err instanceof Error ? err.message : "Could not generate cover art."
      );
    } finally {
      setBusySlotKey(null);
    }
  };

  const isAsyncRunning = Boolean(
    asyncJobState &&
      (asyncJobState.status === "queued" ||
        asyncJobState.status === "polishing" ||
        asyncJobState.status === "illustrating" ||
        asyncJobState.status === "recovering")
  );

  const resolveAsyncSlot = (slot: PhotoSlotSpec) => {
    if (!asyncJobState) return undefined;
    let key: AsyncSlotKey | null = null;
    if (isValidAsyncSlotKey(slot.slotId)) {
      key = slot.slotId;
    } else if (
      slot.actNumber &&
      (slot.slotId.includes("photo-") ||
        slot.slotId.includes("secondary-placeholder"))
    ) {
      key = `act-${slot.actNumber}-companion` as AsyncSlotKey;
    }
    return key ? asyncJobState.slots.find((s) => s.key === key) : undefined;
  };

  const renderPhotoSlot = (
    page: BookPageSpec,
    slot: PhotoSlotSpec,
    extraClass = ""
  ) => {
    const asyncSlot = resolveAsyncSlot(slot);
    const meta = slot.assetId ? mediaMeta[slot.assetId] : null;
    const isMarkedGenerated = Boolean(
      slot.isGenerated ||
        slot.assetId?.startsWith("gen-") ||
        meta?.kind === "generated"
    );
    const canUseCloudFallback = Boolean(
      isMarkedGenerated || asyncSlot?.status === "done"
    );
    const cloudFallbackUrl = canUseCloudFallback
      ? (asyncSlot?.status === "done" ? asyncSlot.previewUrl : undefined) ||
        getFallbackSlotUrl?.(slot.assetId, asyncSlot?.key)
      : undefined;
    const primaryUrl = slot.assetId
      ? previewUrls[slot.assetId] || meta?.remoteAssetUrl
      : null;
    const url = primaryUrl || cloudFallbackUrl || null;
    const slotKey = `${page.pageNumber}:${slot.slotId}`;
    const isBusy = busySlotKey === slotKey;
    const isGeneratedArt = Boolean(
      isMarkedGenerated || (!primaryUrl && asyncSlot?.status === "done" && url)
    );
    const canToggleOriginal = Boolean(
      slot.originalAssetId && slot.generatedAssetId
    );
    const slotTheme = meta?.illustrationThemeId
      ? getIllustrationTheme(meta.illustrationThemeId)
      : artTheme;

    const isAsyncPainting = Boolean(
      page.pageNumber !== 27 &&
        isAsyncRunning &&
        !isGeneratedArt &&
        asyncSlot &&
        (asyncSlot.status === "pending" ||
          asyncSlot.status === "generating" ||
          asyncSlot.status === "retrying")
    );
    const isAsyncFallback = Boolean(
      page.pageNumber !== 27 &&
        !isAsyncRunning &&
        !isGeneratedArt &&
        asyncSlot?.status === "failed"
    );

    if (url) {
      const fx = Math.round((meta?.focalPoint.x ?? 0.5) * 100);
      const fy = Math.round((meta?.focalPoint.y ?? 0.5) * 100);
      return (
        <div key={slot.slotId} className={`ks-slot-filled ${extraClass}`}>
          <img
            src={url}
            alt={slot.placeholderLabel}
            style={{ objectPosition: `${fx}% ${fy}%` }}
            onError={(e) => {
              const img = e.currentTarget;
              if (
                cloudFallbackUrl &&
                img.dataset.fallbackTried !== "1" &&
                img.src !== cloudFallbackUrl
              ) {
                img.dataset.fallbackTried = "1";
                img.src = cloudFallbackUrl;
                onImageLoadError?.(slot.assetId, asyncSlot?.key);
              }
            }}
          />
          <span className={`ks-slot-badge ${isGeneratedArt ? "is-art" : ""}`}>
            {isGeneratedArt ? (
              <>
                <Sparkles size={10} /> {slotTheme.name}
              </>
            ) : (
              "Original Photo"
            )}
          </span>

          {isAsyncFallback && !isBusy && (
            <button
              type="button"
              className="ks-slot-fallback-badge"
              onClick={() => runRegenerateSlot(page.pageNumber, slot.slotId)}
              title={
                asyncSlot?.error ||
                "Custom illustration failed — tap to retry painting this page"
              }
            >
              <Wand2 size={11} />{" "}
              {asyncSlot?.error
                ? `Fallback (${asyncSlot.error.slice(0, 48)}) · Retry`
                : "Photo fallback · Tap to Re-illustrate"}
            </button>
          )}

          {isBusy || isAsyncPainting ? (
            <div className="ks-slot-painting-overlay">
              <Loader2 size={22} className="ks-spin" />
              <span>
                {asyncSlot?.status === "retrying"
                  ? `Retrying ${artTheme.name}...`
                  : `Painting ${artTheme.name}...`}
              </span>
            </div>
          ) : (
            <div className="ks-slot-hover-tools">
              <button
                type="button"
                onClick={() =>
                  setPromptTarget({
                    kind: "slot",
                    pageNumber: page.pageNumber,
                    slotId: slot.slotId,
                    label: slot.placeholderLabel || `Page ${page.pageNumber}`,
                    scenePrompt: slot.scenePrompt || page.kicker || "",
                    hasExistingArt: true,
                    activeTab: "edit",
                    editInstruction: "",
                    saveAsGlobalDirective: true,
                  })
                }
                title={`Edit or re-illustrate in ${artTheme.name}`}
              >
                <Wand2 size={12} /> Edit Art
              </button>
              {canToggleOriginal && (
                <button
                  type="button"
                  onClick={() => onToggleSlotOriginal(page.pageNumber, slot.slotId)}
                  title={
                    isGeneratedArt
                      ? "Switch to original uploaded photo"
                      : "Switch back to themed illustration"
                  }
                >
                  <Eye size={12} /> {isGeneratedArt ? "Original" : "Art"}
                </button>
              )}
              <button
                type="button"
                onClick={() => triggerQuickUpload(page.pageNumber, slot)}
                title="Upload a different photo"
              >
                <RefreshCw size={12} /> Swap
              </button>
              <button
                type="button"
                onClick={() => setFocalAssetId(slot.assetId)}
                title="Adjust crop focus"
              >
                <Focus size={12} /> Crop
              </button>
            </div>
          )}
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
        {isBusy || isAsyncPainting ? (
          <div className="ks-slot-shimmer">
            <Loader2 size={22} className="ks-spin" style={{ color: theme.accentHex }} />
            <strong>
              {asyncSlot?.status === "retrying"
                ? `Retrying ${artTheme.name} art...`
                : `Painting ${artTheme.name} illustration...`}
            </strong>
            <span className="ks-muted" style={{ fontSize: "0.76rem" }}>
              Updates automatically as soon as finished
            </span>
          </div>
        ) : (
          <>
            <Camera size={22} style={{ color: theme.accentHex }} />
            <strong>{slot.placeholderLabel}</strong>
            {isAsyncFallback && asyncSlot?.error && (
              <span
                className="ks-muted"
                style={{ fontSize: "0.72rem", color: "#c8553d", maxWidth: "240px" }}
              >
                {asyncSlot.error.slice(0, 80)}
              </span>
            )}
            <div className="ks-slot-ph-actions">
              {page.pageNumber !== 27 && (
                <button
                  type="button"
                  className="ks-btn ks-btn-primary ks-btn-xs"
                  onClick={() => runRegenerateSlot(page.pageNumber, slot.slotId)}
                >
                  <Wand2 size={12} />{" "}
                  {isAsyncFallback
                    ? `Retry ${artTheme.name}`
                    : `Illustrate (${artTheme.name})`}
                </button>
              )}
              <button
                type="button"
                className="ks-btn ks-btn-ghost ks-btn-xs"
                onClick={() => triggerQuickUpload(page.pageNumber, slot)}
              >
                <ImagePlus size={12} /> Add Photo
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
          </>
        )}
      </div>
    );
  };

  const renderCoverSpread = () => {
    const coverAsyncSlot = asyncJobState?.slots.find((s) => s.key === "cover");
    const coverMeta = project.coverAssetId ? mediaMeta[project.coverAssetId] : null;
    const isCoverGenerated = Boolean(
      project.coverAssetId?.startsWith("gen-") ||
        coverMeta?.kind === "generated" ||
        (!project.coverAssetId && coverAsyncSlot?.status === "done")
    );
    const coverCloudFallback =
      project.coverAssetId?.startsWith("gen-") ||
      coverMeta?.kind === "generated" ||
      coverAsyncSlot?.status === "done"
        ? (coverAsyncSlot?.status === "done"
            ? coverAsyncSlot.previewUrl
            : undefined) ||
          getFallbackSlotUrl?.(project.coverAssetId, "cover")
        : undefined;
    const coverUrl =
      (project.coverAssetId
        ? previewUrls[project.coverAssetId] || coverMeta?.remoteAssetUrl
        : null) ||
      coverCloudFallback ||
      null;
    const isCoverBusy = busySlotKey === "cover";
    const isCoverPainting = Boolean(
      isAsyncRunning &&
        !isCoverGenerated &&
        coverAsyncSlot &&
        (coverAsyncSlot.status === "pending" ||
          coverAsyncSlot.status === "generating" ||
          coverAsyncSlot.status === "retrying")
    );
    const isCoverFallback = Boolean(
      !isAsyncRunning && !isCoverGenerated && coverAsyncSlot?.status === "failed"
    );

    return (
      <div className="ks-spread-book">
        {/* Back Cover (Left) */}
        <div
          className="ks-book-page side-left ks-cover-back"
          style={{ background: theme.paperHex, color: theme.inkHex }}
        >
          <div className="ks-page-editorial" style={{ textAlign: "center" }}>
            <span className="ks-page-kicker" style={{ color: theme.accentHex }}>
              Back Cover
            </span>
            <p
              className="ks-page-body"
              style={{ fontStyle: "italic", color: theme.mutedHex }}
            >
              {project.cast.dedicationNote ||
                `A custom ${artTheme.name} keepsake storybook crafted for ${
                  project.cast.recipientName || project.cast.recipientRole
                }.`}
            </p>
            <span
              className="ks-page-kicker"
              style={{ color: theme.secondaryHex, marginTop: "auto" }}
            >
              {project.cast.imprintName || "Our Family Press"}
            </span>
          </div>
        </div>

        <div className="ks-gutter-shadow" aria-hidden="true" />

        {/* Front Cover (Right) */}
        <div
          className="ks-book-page side-right ks-cover-front"
          style={{ background: theme.paperHex, color: theme.inkHex }}
        >
          <div className="ks-cover-front-inner">
            <div
              className="ks-cover-art-frame"
              style={{ borderColor: theme.secondaryHex }}
            >
              {coverUrl ? (
                <>
                  <img
                    src={coverUrl}
                    alt={project.cast.bookTitle}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (
                        coverCloudFallback &&
                        img.dataset.fallbackTried !== "1" &&
                        img.src !== coverCloudFallback
                      ) {
                        img.dataset.fallbackTried = "1";
                        img.src = coverCloudFallback;
                        onImageLoadError?.(project.coverAssetId, "cover");
                      }
                    }}
                  />
                  <span className={`ks-slot-badge ${isCoverGenerated ? "is-art" : ""}`}>
                    {isCoverGenerated ? (
                      <>
                        <Sparkles size={10} /> {artTheme.name} Cover
                      </>
                    ) : (
                      "Original Photo"
                    )}
                  </span>
                  {isCoverFallback && !isCoverBusy && (
                    <button
                      type="button"
                      className="ks-slot-fallback-badge"
                      title={
                        coverAsyncSlot?.error ||
                        "Custom cover art failed — tap to retry"
                      }
                      onClick={() => runRegenerateCover()}
                    >
                      <Wand2 size={11} />{" "}
                      {coverAsyncSlot?.error
                        ? `Fallback (${coverAsyncSlot.error.slice(0, 48)}) · Retry`
                        : "Photo fallback · Tap to Re-illustrate"}
                    </button>
                  )}
                </>
              ) : (
                <div
                  className="ks-cover-art-empty"
                  style={{ background: theme.surfaceHex, color: theme.mutedHex }}
                >
                  <Wand2 size={24} style={{ color: theme.accentHex }} />
                  <span>Front Cover Illustration</span>
                  {isCoverFallback && coverAsyncSlot?.error && (
                    <span style={{ fontSize: "0.72rem", color: "#c8553d" }}>
                      {coverAsyncSlot.error.slice(0, 80)}
                    </span>
                  )}
                </div>
              )}

              {isCoverBusy || isCoverPainting ? (
                <div className="ks-slot-painting-overlay">
                  <Loader2 size={22} className="ks-spin" />
                  <span>
                    {coverAsyncSlot?.status === "retrying"
                      ? `Retrying ${artTheme.name} Cover...`
                      : `Painting ${artTheme.name} Cover...`}
                  </span>
                </div>
              ) : (
                <div className="ks-slot-hover-tools">
                  <button
                    type="button"
                    onClick={() =>
                      setPromptTarget({
                        kind: "cover",
                        label: "Front Cover Illustration",
                        scenePrompt: project.coverScenePrompt || "",
                        hasExistingArt: Boolean(coverUrl),
                        activeTab: coverUrl ? "edit" : "prompt",
                        editInstruction: "",
                        saveAsGlobalDirective: true,
                      })
                    }
                  >
                    <Wand2 size={12} />{" "}
                    {isCoverGenerated ? "Edit Cover Art" : "Illustrate Cover"}
                  </button>
                </div>
              )}
            </div>

            <div className="ks-cover-title-block">
              <h3>{project.cast.bookTitle}</h3>
              {project.cast.subtitle && (
                <p style={{ color: theme.mutedHex }}>{project.cast.subtitle}</p>
              )}
            </div>
          </div>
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

      {asyncJobState && (
        <AsyncStudioDock
          jobState={asyncJobState}
          project={project}
          mediaMeta={mediaMeta}
          previewUrls={previewUrls}
          getFallbackSlotUrl={getFallbackSlotUrl}
          onJumpToSlot={(slotKey) => {
            setSpreadIdx(getSpreadIndexForSlotKey(slotKey));
          }}
          onOpenStudio={() => onOpenIllustrationStudio?.()}
          onRetryFailed={() => onRetryFailedSlots?.()}
          onOpenSaveModal={() => onOpenSaveModal?.()}
          onDismiss={() => onDismissAsyncBanner?.()}
        />
      )}

      {/* Book Toolbar */}
      <div className="ks-readiness-bar">
        <div className="ks-readiness-stats">
          <span className="ks-stat-pill">
            <Wand2 size={14} /> <strong>{artTheme.name}</strong>
          </span>
          <span className="ks-stat-pill">
            <CheckCircle2 size={14} /> {preflight.generatedIllustrationCount}/12
            {" "}illustrated
          </span>
          {preflight.placeholderCount > 0 && (
            <span className="ks-stat-pill tone-warn">
              <AlertTriangle size={14} /> {preflight.placeholderCount} unfilled slot
              {preflight.placeholderCount === 1 ? "" : "s"}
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
            id="open-book-edit-chat-btn"
            type="button"
            className="ks-btn ks-btn-secondary"
            onClick={() => setEditChatOpen(true)}
          >
            <MessageCircleHeart size={14} /> Chat to Edit
            {(project.cast.visualDirectives?.length || 0) > 0 && (
              <span className="bm-count-dot">
                {project.cast.visualDirectives!.length}
              </span>
            )}
          </button>
          {aiConnected &&
            !isAsyncRunning &&
            preflight.generatedIllustrationCount < 12 &&
            onResumeMissingIllustrations && (
              <button
                type="button"
                className="ks-btn ks-btn-secondary"
                onClick={onResumeMissingIllustrations}
              >
                <Wand2 size={14} /> Finish{" "}
                {12 - preflight.generatedIllustrationCount} Remaining Art
              </button>
            )}
          <button
            type="button"
            className="ks-btn ks-btn-secondary"
            onClick={() => setShowThemeModal(true)}
          >
            <Palette size={14} /> Art Style
          </button>
          <button
            type="button"
            className="ks-btn ks-btn-primary"
            onClick={onContinueToExport}
          >
            <Printer size={15} /> Download &amp; Print <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {regenError && (
        <div className="ks-inline-alert">
          <AlertTriangle size={14} /> <span>{regenError}</span>
        </div>
      )}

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
        {currentSpread.isCoverSpread ? (
          renderCoverSpread()
        ) : (
          <div className="ks-spread-book">
            {renderPageSurface(currentSpread.left, "left")}
            <div className="ks-gutter-shadow" aria-hidden="true" />
            {renderPageSurface(currentSpread.right, "right")}
          </div>
        )}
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
              title={sp.label}
              className={`ks-strip-pill ${idx === spreadIdx ? "is-active" : ""} ${
                hasUnfilled ? "has-ph" : ""
              }`}
              onClick={() => setSpreadIdx(idx)}
            >
              {sp.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Switch Illustration Theme Modal */}
      {showThemeModal && (
        <div
          className="ks-modal-backdrop"
          onClick={() => setShowThemeModal(false)}
        >
          <div
            className="ks-modal-card ks-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Switch Book Illustration Theme</h3>
            <p className="ks-muted">
              Pick a new style to re-illustrate your entire 28-page book using your
              uploaded photos as inspiration.
            </p>
            <div className="ks-art-theme-grid" style={{ marginTop: 14 }}>
              {ILLUSTRATION_THEMES.map((art) => {
                const isCurrent = art.id === artTheme.id;
                return (
                  <button
                    key={art.id}
                    type="button"
                    className={`ks-art-theme-card ${isCurrent ? "is-active" : ""}`}
                    onClick={() => {
                      setShowThemeModal(false);
                      onReillustrateWithTheme(art.id);
                    }}
                  >
                    <div
                      className="ks-art-theme-banner"
                      style={{
                        background: `linear-gradient(135deg, ${art.swatchColors[0]} 0%, ${art.swatchColors[1]} 55%, ${art.swatchColors[2]} 100%)`,
                      }}
                    >
                      <span className="ks-art-theme-badge">{art.badge}</span>
                      {isCurrent && (
                        <span className="ks-art-theme-check">
                          <Check size={12} />
                        </span>
                      )}
                    </div>
                    <div className="ks-art-theme-body">
                      <strong>{art.name}</strong>
                      <small>{art.tagline}</small>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="ks-modal-actions">
              <button
                type="button"
                className="ks-btn ks-btn-ghost"
                onClick={() => setShowThemeModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Re-illustrate / Suggest Visual Edit Modal */}
      {promptTarget && (
        <div
          className="ks-modal-backdrop"
          onClick={() => setPromptTarget(null)}
        >
          <div className="ks-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ks-card-head" style={{ marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>{promptTarget.label}</h3>
            </div>

            <div className="bm-modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={promptTarget.activeTab === "edit"}
                className={`bm-modal-tab ${
                  promptTarget.activeTab === "edit" ? "is-active" : ""
                }`}
                onClick={() =>
                  setPromptTarget({ ...promptTarget, activeTab: "edit" })
                }
              >
                <Sparkles size={13} /> Describe an Edit
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={promptTarget.activeTab === "prompt"}
                className={`bm-modal-tab ${
                  promptTarget.activeTab === "prompt" ? "is-active" : ""
                }`}
                onClick={() =>
                  setPromptTarget({ ...promptTarget, activeTab: "prompt" })
                }
              >
                <Wand2 size={13} /> Scene Direction
              </button>
            </div>

            {promptTarget.activeTab === "edit" ? (
              <>
                <p className="ks-muted" style={{ marginTop: 10 }}>
                  {promptTarget.hasExistingArt
                    ? `Tell us what to adjust in this ${artTheme.name} illustration while keeping the rest of the artwork:`
                    : `Describe any appearance or visual tweak to apply when painting this ${artTheme.name} illustration:`}
                </p>

                <label className="ks-field" style={{ marginTop: 10 }}>
                  <span>Visual Edit Request</span>
                  <textarea
                    id="slot-visual-edit-input"
                    rows={3}
                    value={promptTarget.editInstruction}
                    placeholder="e.g. Remove my glasses, make the sky sunset gold, change shirt to blue..."
                    onChange={(e) =>
                      setPromptTarget({
                        ...promptTarget,
                        editInstruction: e.target.value,
                      })
                    }
                  />
                </label>

                <div className="ks-chip-row" style={{ marginTop: 8 }}>
                  {VISUAL_EDIT_QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={`ks-chip ${
                        promptTarget.editInstruction === chip ? "is-active" : ""
                      }`}
                      onClick={() =>
                        setPromptTarget({
                          ...promptTarget,
                          editInstruction: chip,
                        })
                      }
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <label className="bm-checkbox-row" style={{ marginTop: 12 }}>
                  <input
                    type="checkbox"
                    checked={promptTarget.saveAsGlobalDirective}
                    onChange={(e) =>
                      setPromptTarget({
                        ...promptTarget,
                        saveAsGlobalDirective: e.target.checked,
                      })
                    }
                  />
                  <span>
                    Save as a visual rule for all future illustrations
                  </span>
                </label>

                <div className="ks-modal-actions">
                  <button
                    type="button"
                    className="ks-btn ks-btn-ghost"
                    onClick={() => setPromptTarget(null)}
                  >
                    Cancel
                  </button>
                  <button
                    id="apply-slot-visual-edit-btn"
                    type="button"
                    className="ks-btn ks-btn-primary"
                    disabled={!promptTarget.editInstruction.trim()}
                    onClick={() => {
                      const target = promptTarget;
                      setPromptTarget(null);
                      const opts: SlotEditOptions = {
                        editInstruction: target.editInstruction.trim(),
                        saveAsGlobalDirective: target.saveAsGlobalDirective,
                      };
                      if (target.kind === "cover") {
                        runRegenerateCover(opts);
                      } else if (target.pageNumber && target.slotId) {
                        runRegenerateSlot(target.pageNumber, target.slotId, opts);
                      }
                    }}
                  >
                    <Sparkles size={14} /> Apply Visual Edit
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="ks-muted" style={{ marginTop: 10 }}>
                  Generates a brand-new <strong>{artTheme.name}</strong>{" "}
                  illustration inspired by your uploaded photos. Tweak the scene
                  direction if you like:
                </p>
                <label className="ks-field" style={{ marginTop: 10 }}>
                  <span>Scene Direction</span>
                  <textarea
                    rows={4}
                    value={promptTarget.scenePrompt}
                    onChange={(e) =>
                      setPromptTarget({
                        ...promptTarget,
                        scenePrompt: e.target.value,
                      })
                    }
                  />
                </label>
                <div className="ks-modal-actions">
                  <button
                    type="button"
                    className="ks-btn ks-btn-ghost"
                    onClick={() => setPromptTarget(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="ks-btn ks-btn-primary"
                    onClick={() => {
                      const target = promptTarget;
                      setPromptTarget(null);
                      if (target.kind === "cover") {
                        runRegenerateCover({
                          customScenePrompt: target.scenePrompt,
                        });
                      } else if (target.pageNumber && target.slotId) {
                        runRegenerateSlot(target.pageNumber, target.slotId, {
                          customScenePrompt: target.scenePrompt,
                        });
                      }
                    }}
                  >
                    <Wand2 size={14} /> Paint New {artTheme.name} Art
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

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
          <ArrowLeft size={15} /> Back to Story
        </button>
        <button
          type="button"
          className="ks-btn ks-btn-primary ks-btn-lg"
          onClick={onContinueToExport}
        >
          Download &amp; Print Book <ArrowRight size={16} />
        </button>
      </div>

      <BookEditAssistant
        isOpen={editChatOpen}
        onClose={() => setEditChatOpen(false)}
        project={project}
        currentSpreadLabel={currentSpread.label}
        isCoverSpread={Boolean(currentSpread.isCoverSpread)}
        hasCoverImage={Boolean(project.coverAssetId)}
        visiblePages={[currentSpread.left, currentSpread.right].filter(
          (p): p is BookPageSpec => Boolean(p)
        )}
        mediaMeta={mediaMeta}
        previewUrls={previewUrls}
        aiConnected={aiConnected}
        customApiKey={customApiKey}
        onOpenSettings={onOpenSettings}
        onUpdateInterviewEditChat={
          onUpdateInterviewEditChat || (() => {})
        }
        onEditCover={runRegenerateCover}
        onEditSlot={runRegenerateSlot}
        onApplyVisualDirectiveGlobally={
          onApplyVisualDirectiveGlobally || (() => {})
        }
        onUpdatePage={onUpdatePage}
        onApplyActEdit={onApplyActEdit || (() => {})}
        onUpdateCast={onUpdateCast || (() => {})}
        onReillustrateWithTheme={onReillustrateWithTheme}
      />
    </div>
  );
};
