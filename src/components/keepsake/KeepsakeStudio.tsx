"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Palette, RotateCcw, Settings } from "lucide-react";
import { generateKeepsakeIllustration } from "@/lib/keepsakeIllustrator";
import { reflowSingleActInPages } from "@/lib/keepsakePaginator";
import {
  deleteKeepsakeProject,
  deleteMediaAsset,
  getMediaBlobs,
  ingestLocalPhoto,
  loadAllKeepsakeProjects,
  loadAllMediaMeta,
  saveKeepsakeProject,
  saveMediaMeta,
} from "@/lib/keepsakeStorage";
import {
  ActInput,
  BookPageSpec,
  CastMetadata,
  IllustrationThemeId,
  KeepsakeProject,
  LocalMediaAsset,
  MemoryPhotoItem,
  OccasionId,
  createDefaultKeepsakeProject,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";
import { useLocalWhisper } from "@/lib/useLocalWhisper";
import { CastSetupStep } from "./CastSetupStep";
import { ExportCheckoutStep } from "./ExportCheckoutStep";
import { MilestoneActStep } from "./MilestoneActStep";
import { OccasionStep } from "./OccasionStep";
import { SpreadPreviewStep } from "./SpreadPreviewStep";
import { StoryAssemblyStep } from "./StoryAssemblyStep";

interface KeepsakeStudioProps {
  aiConnected: boolean;
  customApiKey?: string;
  onOpenSettings: () => void;
  onOpenThemes?: () => void;
  onOpenLegacyBookshelf?: () => void;
}

const BUILDER_STEPS: {
  id: number;
  label: string;
  targetStep: 2 | 3 | 4 | 5;
}[] = [
  { id: 1, label: "Personalize", targetStep: 2 },
  { id: 2, label: "Photos & Captions", targetStep: 3 },
  { id: 3, label: "Illustrate", targetStep: 4 },
  { id: 4, label: "Preview & Print", targetStep: 5 },
];

export const KeepsakeStudio: React.FC<KeepsakeStudioProps> = ({
  aiConnected,
  customApiKey,
  onOpenSettings,
  onOpenThemes,
  onOpenLegacyBookshelf,
}) => {
  const [project, setProject] = useState<KeepsakeProject>(() =>
    createDefaultKeepsakeProject("valentines")
  );
  const [savedProjects, setSavedProjects] = useState<KeepsakeProject[]>([]);
  const [mediaMeta, setMediaMeta] = useState<Record<string, LocalMediaAsset>>(
    {}
  );
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [returnToPreviewAfterAct, setReturnToPreviewAfterAct] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const whisper = useLocalWhisper();
  const createdUrlsRef = useRef<string[]>([]);

  const handleRegisterAsset = useCallback(
    (asset: LocalMediaAsset, previewUrl: string) => {
      createdUrlsRef.current.push(previewUrl);
      setMediaMeta((prev) => ({ ...prev, [asset.id]: asset }));
      setPreviewUrls((prev) => ({ ...prev, [asset.id]: previewUrl }));
    },
    []
  );

  // Hydrate saved projects & media metadata from IndexedDB on mount
  useEffect(() => {
    let active = true;
    const init = async () => {
      const [projects, meta] = await Promise.all([
        loadAllKeepsakeProjects(),
        loadAllMediaMeta(),
      ]);
      if (!active) return;
      setSavedProjects(projects);
      setMediaMeta(meta);
      setHydrated(true);
    };
    init();

    const urlsAtMount = createdUrlsRef.current;
    return () => {
      active = false;
      for (const u of urlsAtMount) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  // Hydrate preview object URLs for any referenced asset IDs not yet loaded
  const hydrateAssetUrls = useCallback(
    async (assetIds: string[]) => {
      const missing = assetIds.filter((id) => id && !previewUrls[id]);
      if (missing.length === 0) return;

      const nextEntries: Record<string, string> = {};
      await Promise.all(
        missing.map(async (id) => {
          const blobs = await getMediaBlobs(id);
          if (blobs?.previewBlob) {
            const url = URL.createObjectURL(blobs.previewBlob);
            createdUrlsRef.current.push(url);
            nextEntries[id] = url;
          }
        })
      );

      if (Object.keys(nextEntries).length > 0) {
        setPreviewUrls((prev) => ({ ...prev, ...nextEntries }));
      }
    },
    [previewUrls]
  );

  useEffect(() => {
    const referenced = new Set<string>();
    for (const act of project.acts) {
      for (const id of act.photoIds) referenced.add(id);
      if (act.generatedHeroAssetId) referenced.add(act.generatedHeroAssetId);
      if (act.generatedCompanionAssetId)
        referenced.add(act.generatedCompanionAssetId);
    }
    for (const page of project.pages) {
      for (const slot of page.photoSlots) {
        if (slot.assetId) referenced.add(slot.assetId);
        if (slot.originalAssetId) referenced.add(slot.originalAssetId);
        if (slot.generatedAssetId) referenced.add(slot.generatedAssetId);
      }
    }
    for (const mem of project.memoryPhotos || []) {
      if (mem.assetId) referenced.add(mem.assetId);
      if (mem.generatedAssetId) referenced.add(mem.generatedAssetId);
    }
    if (project.coverAssetId) referenced.add(project.coverAssetId);
    if (project.closingAssetId) referenced.add(project.closingAssetId);
    if (referenced.size > 0) {
      hydrateAssetUrls(Array.from(referenced));
    }
  }, [
    hydrateAssetUrls,
    project.acts,
    project.memoryPhotos,
    project.closingAssetId,
    project.coverAssetId,
    project.pages,
  ]);

  // Auto-save active project (Steps 2–6) with 400ms debounce
  useEffect(() => {
    if (!hydrated || project.currentStep === 1) return;
    const handle = window.setTimeout(() => {
      saveKeepsakeProject(project)
        .then(() => loadAllKeepsakeProjects())
        .then((list) => setSavedProjects(list))
        .catch(() => {});
    }, 400);
    return () => window.clearTimeout(handle);
  }, [hydrated, project]);

  // Preload local Whisper silently when user reaches Step 2
  useEffect(() => {
    if (project.currentStep === 2 && whisper.status === "idle") {
      whisper.preload();
    }
  }, [project.currentStep, whisper]);

  // Keep viewport cleanly positioned at top when switching steps or acts
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [project.currentStep, project.activeAct]);

  const handleSelectOccasion = (
    occasion: OccasionId,
    initialCast?: Partial<CastMetadata>
  ) => {
    const fresh = createDefaultKeepsakeProject(occasion);
    if (initialCast) {
      fresh.cast = { ...fresh.cast, ...initialCast };
    }
    fresh.currentStep = 2;
    setReturnToPreviewAfterAct(false);
    setProject(fresh);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const handleResumeProject = (draft: KeepsakeProject) => {
    setReturnToPreviewAfterAct(false);
    setProject({
      ...draft,
      currentStep: draft.currentStep === 4 ? 5 : draft.currentStep,
    });
  };

  const handleDeleteDraft = async (projectId: string) => {
    await deleteKeepsakeProject(projectId);
    setSavedProjects((prev) => prev.filter((p) => p.id !== projectId));
  };

  const handleUpdateCast = (patch: Partial<CastMetadata>) => {
    setProject((prev) => ({
      ...prev,
      cast: { ...prev.cast, ...patch },
    }));
  };

  const handleUpdateAct = (
    actNum: 1 | 2 | 3 | 4 | 5,
    patch: Partial<ActInput>
  ) => {
    setProject((prev) => {
      const nextActs = prev.acts.map((a) =>
        a.actNumber === actNum ? { ...a, ...patch } : a
      ) as KeepsakeProject["acts"];
      return { ...prev, acts: nextActs };
    });
  };

  const handleAddPhotos = async (
    actNum: 1 | 2 | 3 | 4 | 5,
    files: FileList
  ) => {
    const act = project.acts[actNum - 1];
    const remaining = Math.max(0, 4 - act.photoIds.length);
    const chosen = Array.from(files).slice(0, remaining);
    if (chosen.length === 0) return;

    const newIds: string[] = [];
    const newMeta: Record<string, LocalMediaAsset> = {};
    const newUrls: Record<string, string> = {};

    for (const file of chosen) {
      const { asset, previewUrl } = await ingestLocalPhoto(file, actNum);
      createdUrlsRef.current.push(previewUrl);
      newIds.push(asset.id);
      newMeta[asset.id] = asset;
      newUrls[asset.id] = previewUrl;
    }

    setMediaMeta((prev) => ({ ...prev, ...newMeta }));
    setPreviewUrls((prev) => ({ ...prev, ...newUrls }));

    setProject((prev) => {
      const nextActs = prev.acts.map((a) =>
        a.actNumber === actNum
          ? {
              ...a,
              photoIds: [...a.photoIds, ...newIds].slice(0, 4),
              status: "complete" as const,
            }
          : a
      ) as KeepsakeProject["acts"];
      return {
        ...prev,
        coverAssetId: prev.coverAssetId || newIds[0] || null,
        acts: nextActs,
      };
    });
  };

  const handleRemovePhoto = (actNum: 1 | 2 | 3 | 4 | 5, assetId: string) => {
    setProject((prev) => {
      const nextActs = prev.acts.map((a) =>
        a.actNumber === actNum
          ? { ...a, photoIds: a.photoIds.filter((id) => id !== assetId) }
          : a
      ) as KeepsakeProject["acts"];
      return {
        ...prev,
        coverAssetId: prev.coverAssetId === assetId ? null : prev.coverAssetId,
        closingAssetId:
          prev.closingAssetId === assetId ? null : prev.closingAssetId,
        acts: nextActs,
      };
    });
    deleteMediaAsset(assetId).catch(() => {});
  };

  const handleMovePhoto = (
    actNum: 1 | 2 | 3 | 4 | 5,
    index: number,
    direction: -1 | 1
  ) => {
    setProject((prev) => {
      const nextActs = prev.acts.map((a) => {
        if (a.actNumber !== actNum) return a;
        const arr = [...a.photoIds];
        const target = index + direction;
        if (target < 0 || target >= arr.length) return a;
        [arr[index], arr[target]] = [arr[target], arr[index]];
        return { ...a, photoIds: arr };
      }) as KeepsakeProject["acts"];
      return { ...prev, acts: nextActs };
    });
  };

  const handleAddMemoryPhotos = async (files: FileList) => {
    const existing = project.memoryPhotos || [];
    const remaining = Math.max(0, 10 - existing.length);
    const chosen = Array.from(files).slice(0, remaining);
    if (chosen.length === 0) return;

    const newItems: MemoryPhotoItem[] = [];
    const newMeta: Record<string, LocalMediaAsset> = {};
    const newUrls: Record<string, string> = {};

    for (let i = 0; i < chosen.length; i++) {
      const actSlot = (Math.min(5, Math.floor((existing.length + i) / 2) + 1)) as
        | 1
        | 2
        | 3
        | 4
        | 5;
      const { asset, previewUrl } = await ingestLocalPhoto(chosen[i], actSlot);
      createdUrlsRef.current.push(previewUrl);
      newMeta[asset.id] = asset;
      newUrls[asset.id] = previewUrl;
      newItems.push({
        id: `mem-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        assetId: asset.id,
        caption: "",
        generatedAssetId: null,
      });
    }

    setMediaMeta((prev) => ({ ...prev, ...newMeta }));
    setPreviewUrls((prev) => ({ ...prev, ...newUrls }));

    setProject((prev) => ({
      ...prev,
      coverAssetId: prev.coverAssetId || newItems[0]?.assetId || null,
      memoryPhotos: [...(prev.memoryPhotos || []), ...newItems].slice(0, 10),
    }));
  };

  const handleUpdateMemoryCaption = (id: string, caption: string) => {
    setProject((prev) => ({
      ...prev,
      memoryPhotos: (prev.memoryPhotos || []).map((item) =>
        item.id === id ? { ...item, caption } : item
      ),
    }));
  };

  const handleRemoveMemoryPhoto = (id: string) => {
    const target = (project.memoryPhotos || []).find((m) => m.id === id);
    setProject((prev) => ({
      ...prev,
      coverAssetId:
        target && prev.coverAssetId === target.assetId ? null : prev.coverAssetId,
      memoryPhotos: (prev.memoryPhotos || []).filter((item) => item.id !== id),
    }));
    if (target?.assetId) {
      deleteMediaAsset(target.assetId).catch(() => {});
    }
  };

  const handleMoveMemoryPhoto = (index: number, direction: -1 | 1) => {
    setProject((prev) => {
      const arr = [...(prev.memoryPhotos || [])];
      const target = index + direction;
      if (target < 0 || target >= arr.length) return prev;
      [arr[index], arr[target]] = [arr[target], arr[index]];
      return { ...prev, memoryPhotos: arr };
    });
  };

  const syncMemoryPhotosAndContinue = () => {
    setProject((prev) => {
      if (!isVacationOccasion(prev.occasion)) {
        return { ...prev, currentStep: 4 };
      }
      const photos = prev.memoryPhotos || [];
      if (photos.length === 0) {
        return { ...prev, currentStep: 4 };
      }

      // Distribute uploaded photos in exact user order across the 5 acts (up to 2 per act)
      const buckets: MemoryPhotoItem[][] = [[], [], [], [], []];
      if (photos.length <= 5) {
        photos.forEach((p, idx) => {
          buckets[idx].push(p);
        });
      } else {
        // Sequential balanced split across 5 acts preserving chronological order
        let cursor = 0;
        for (let a = 0; a < 5; a++) {
          const remainingPhotos = photos.length - cursor;
          const remainingActs = 5 - a;
          const take = Math.ceil(remainingPhotos / remainingActs);
          buckets[a] = photos.slice(cursor, cursor + take);
          cursor += take;
        }
      }

      const nextActs = prev.acts.map((act, idx) => {
        const group = buckets[idx] || [];
        if (group.length === 0) return act;
        const first = group[0];
        const second = group[1];
        const combinedCaption = group
          .map((g) => g.caption.trim())
          .filter(Boolean)
          .join(" ");
        return {
          ...act,
          status: "complete" as const,
          inputMode: "voice" as const,
          photoIds: group.map((g) => g.assetId),
          rawTranscript: combinedCaption || act.rawTranscript,
          polishedBeat1: first?.caption.trim() || "",
          polishedBeat2: second?.caption.trim() || "",
          generatedHeroAssetId: null,
          generatedCompanionAssetId: null,
        };
      }) as KeepsakeProject["acts"];

      return {
        ...prev,
        coverAssetId: prev.coverAssetId || photos[0]?.assetId || null,
        acts: nextActs,
        currentStep: 4,
      };
    });
  };

  const handleAssemblyComplete = useCallback(
    (assembled: KeepsakeProject) => {
      setProject({ ...assembled, currentStep: 5 });
    },
    []
  );

  const handleUpdatePage = (
    pageNumber: number,
    patch: Partial<BookPageSpec>
  ) => {
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.pageNumber === pageNumber ? { ...p, ...patch } : p
      ),
    }));
  };

  const handleQuickFillSlot = async (
    pageNumber: number,
    slotId: string,
    actNumber: 1 | 2 | 3 | 4 | 5 | undefined,
    file: File
  ) => {
    const { asset, previewUrl } = await ingestLocalPhoto(file, actNumber || 0);
    createdUrlsRef.current.push(previewUrl);
    setMediaMeta((prev) => ({ ...prev, [asset.id]: asset }));
    setPreviewUrls((prev) => ({ ...prev, [asset.id]: previewUrl }));

    setProject((prev) => {
      const nextPages = prev.pages.map((p) => {
        if (p.pageNumber !== pageNumber) return p;
        const nextSlots = p.photoSlots.map((s) =>
          s.slotId === slotId ? { ...s, assetId: asset.id } : s
        );
        const nextTemplate =
          p.template === "styled_placeholder" ? "full_bleed_photo" : p.template;
        return { ...p, template: nextTemplate, photoSlots: nextSlots };
      });

      const nextActs = actNumber
        ? (prev.acts.map((a) =>
            a.actNumber === actNumber && a.photoIds.length < 4
              ? {
                  ...a,
                  photoIds: [...a.photoIds, asset.id],
                  status: "complete" as const,
                }
              : a
          ) as KeepsakeProject["acts"])
        : prev.acts;

      return {
        ...prev,
        coverAssetId: prev.coverAssetId || asset.id,
        closingAssetId:
          pageNumber === 24 ? asset.id : prev.closingAssetId,
        acts: nextActs,
        pages: nextPages,
      };
    });
  };

  const handleJumpToActForPhotos = (actNumber: 1 | 2 | 3 | 4 | 5) => {
    setReturnToPreviewAfterAct(true);
    setProject((prev) => ({
      ...prev,
      activeAct: actNumber,
      currentStep: 3,
    }));
  };

  const handleReturnToPreviewFromAct = () => {
    setReturnToPreviewAfterAct(false);
    setProject((prev) => {
      const reflowed = reflowSingleActInPages(prev, prev.activeAct);
      return { ...reflowed, currentStep: 5 };
    });
  };

  const handleUpdateFocalPoint = (
    assetId: string,
    focalPoint: { x: number; y: number }
  ) => {
    const current = mediaMeta[assetId];
    if (!current) return;
    const updated: LocalMediaAsset = { ...current, focalPoint };
    setMediaMeta((prev) => ({ ...prev, [assetId]: updated }));
    saveMediaMeta(updated).catch(() => {});
  };

  const handleRegenerateSlotIllustration = async (
    pageNumber: number,
    slotId: string,
    customScenePrompt?: string
  ) => {
    const page = project.pages.find((p) => p.pageNumber === pageNumber);
    const slot = page?.photoSlots.find((s) => s.slotId === slotId);
    if (!page || !slot) return;

    const allUploadedIds = project.acts.flatMap((a) => a.photoIds);
    const act = slot.actNumber ? project.acts[slot.actNumber - 1] : null;
    const sourceIds =
      slot.sourceAssetIds && slot.sourceAssetIds.length > 0
        ? slot.sourceAssetIds
        : act && act.photoIds.length > 0
          ? act.photoIds.slice(0, 2)
          : allUploadedIds.slice(0, 2);

    const promptToUse =
      customScenePrompt?.trim() ||
      slot.scenePrompt?.trim() ||
      page.kicker ||
      `Heartwarming family storybook illustration for "${project.cast.bookTitle}"`;

    const res = await generateKeepsakeIllustration({
      scenePrompt: promptToUse,
      illustrationThemeId: project.cast.illustrationThemeId || "pixar_realistic",
      paletteThemeId: project.cast.themeId,
      mode: "page",
      actNumber: slot.actNumber || 0,
      label: slot.placeholderLabel || `Page ${pageNumber}`,
      chapterTitle: page.kicker || act?.chapterTitle,
      cast: project.cast,
      sourceAssetIds: sourceIds,
      styleAnchorAssetId:
        project.coverAssetId && project.coverAssetId.startsWith("gen-")
          ? project.coverAssetId
          : null,
      customApiKey,
    });

    handleRegisterAsset(res.asset, res.previewUrl);

    setProject((prev) => {
      const nextPages = prev.pages.map((p) => {
        if (p.pageNumber !== pageNumber) return p;
        const nextSlots = p.photoSlots.map((s) =>
          s.slotId === slotId
            ? {
                ...s,
                assetId: res.asset.id,
                generatedAssetId: res.asset.id,
                scenePrompt: promptToUse,
                isGenerated: true,
              }
            : s
        );
        const nextTemplate =
          p.template === "styled_placeholder" ? "full_bleed_photo" : p.template;
        return { ...p, template: nextTemplate, photoSlots: nextSlots };
      });

      const nextActs = prev.acts.map((a) => {
        if (slot.actNumber !== a.actNumber) return a;
        if (slotId.endsWith("-hero")) {
          return {
            ...a,
            generatedHeroAssetId: res.asset.id,
            heroScenePrompt: promptToUse,
          };
        }
        if (slotId.includes("companion") || slotId.includes("secondary") || slotId.includes("photo-")) {
          return {
            ...a,
            generatedCompanionAssetId: res.asset.id,
            companionScenePrompt: promptToUse,
          };
        }
        return a;
      }) as KeepsakeProject["acts"];

      return {
        ...prev,
        closingAssetId:
          pageNumber === 24 ? res.asset.id : prev.closingAssetId,
        closingScenePrompt:
          pageNumber === 24 ? promptToUse : prev.closingScenePrompt,
        acts: nextActs,
        pages: nextPages,
      };
    });
  };

  const handleRegenerateCoverIllustration = async (customScenePrompt?: string) => {
    const allUploadedIds = project.acts.flatMap((a) => a.photoIds);
    const coverSources =
      allUploadedIds.length >= 2
        ? [allUploadedIds[0], allUploadedIds[allUploadedIds.length - 1]]
        : allUploadedIds.slice(0, 2);

    const promptToUse =
      customScenePrompt?.trim() ||
      project.coverScenePrompt?.trim() ||
      `Joyful keepsake cover for "${project.cast.bookTitle}"`;

    const res = await generateKeepsakeIllustration({
      scenePrompt: promptToUse,
      illustrationThemeId: project.cast.illustrationThemeId || "pixar_realistic",
      paletteThemeId: project.cast.themeId,
      mode: "cover",
      actNumber: 0,
      label: `${project.cast.bookTitle} Cover`,
      cast: project.cast,
      sourceAssetIds: coverSources,
      customApiKey,
    });

    handleRegisterAsset(res.asset, res.previewUrl);
    setProject((prev) => ({
      ...prev,
      coverAssetId: res.asset.id,
      coverScenePrompt: promptToUse,
    }));
  };

  const handleToggleSlotOriginal = (pageNumber: number, slotId: string) => {
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.pageNumber !== pageNumber) return p;
        return {
          ...p,
          photoSlots: p.photoSlots.map((s) => {
            if (s.slotId !== slotId) return s;
            if (!s.originalAssetId || !s.generatedAssetId) return s;
            const showOriginal = s.assetId === s.generatedAssetId;
            return {
              ...s,
              assetId: showOriginal ? s.originalAssetId : s.generatedAssetId,
              isGenerated: !showOriginal,
            };
          }),
        };
      }),
    }));
  };

  const handleReillustrateWithTheme = (newThemeId: IllustrationThemeId) => {
    setProject((prev) => ({
      ...prev,
      cast: {
        ...prev.cast,
        illustrationThemeId: newThemeId,
      },
      coverAssetId: null,
      closingAssetId: null,
      acts: prev.acts.map((a) => ({
        ...a,
        generatedHeroAssetId: null,
        generatedCompanionAssetId: null,
      })) as KeepsakeProject["acts"],
      currentStep: 4,
    }));
  };

  const isHome = project.currentStep === 1;
  const activeBuilderIndex =
    project.currentStep === 2
      ? 1
      : project.currentStep === 3
        ? 2
        : project.currentStep === 4
          ? 3
          : 4;

  const scrollToHomeSection = (id: string) => {
    if (typeof document === "undefined") return;
    if (project.currentStep !== 1) {
      setProject((p) => ({ ...p, currentStep: 1 }));
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="ks-shell">
      <header className={`ks-header ${isHome ? "is-storefront" : ""}`}>
        <button
          id="brand-home-btn"
          type="button"
          className="ks-brand"
          onClick={() => {
            setReturnToPreviewAfterAct(false);
            setProject((p) => ({ ...p, currentStep: 1 }));
          }}
        >
          <span className="ks-brand-mark">
            <BookOpen size={18} />
          </span>
          <div>
            <strong>BookMagic</strong>
            <small>Personalized Illustrated Hardcovers</small>
          </div>
        </button>

        {isHome ? (
          <nav className="bm-home-nav" aria-label="Main navigation">
            <button
              type="button"
              className="bm-nav-link"
              onClick={() => scrollToHomeSection("mvp-editions")}
            >
              Our Books
            </button>
            <button
              type="button"
              className="bm-nav-link"
              onClick={() => scrollToHomeSection("how-it-works")}
            >
              How It Works
            </button>
            {onOpenLegacyBookshelf && (
              <button
                type="button"
                className="bm-nav-link"
                onClick={onOpenLegacyBookshelf}
              >
                My Books
              </button>
            )}
          </nav>
        ) : (
          <nav className="ks-step-nav" aria-label="Book creation steps">
            {BUILDER_STEPS.map(({ id, label, targetStep }) => {
              const isCurrent = activeBuilderIndex === id;
              const isDone = activeBuilderIndex > id;
              const canJump =
                targetStep !== 4 &&
                (targetStep <= project.currentStep ||
                  (targetStep === 5 && project.pages.length === 28));
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!canJump}
                  className={`ks-nav-pill ${isCurrent ? "is-current" : ""} ${
                    isDone ? "is-visited" : ""
                  }`}
                  onClick={() => {
                    if (canJump) {
                      setReturnToPreviewAfterAct(false);
                      setProject((p) => ({ ...p, currentStep: targetStep }));
                    }
                  }}
                >
                  <span className="ks-nav-num">{id}</span>
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="ks-header-tools">
          {isHome && (
            <button
              type="button"
              className="ks-btn ks-btn-primary ks-btn-xs"
              onClick={() => scrollToHomeSection("mvp-editions")}
            >
              Create a Book
            </button>
          )}
          {onOpenThemes && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-icon"
              title="Color Theme Studio"
              aria-label="Color Theme Studio"
              onClick={onOpenThemes}
            >
              <Palette size={15} />
            </button>
          )}
          <button
            type="button"
            className="ks-btn ks-btn-ghost ks-btn-icon"
            title="AI & API Settings"
            aria-label="AI & API Settings"
            onClick={onOpenSettings}
          >
            <Settings size={15} />
          </button>
          {!isHome && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-icon"
              title="Start over"
              aria-label="Start over"
              onClick={() => {
                setReturnToPreviewAfterAct(false);
                setProject(createDefaultKeepsakeProject(project.occasion));
              }}
            >
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      </header>

      <main className="ks-main">
        {project.currentStep === 1 && (
          <OccasionStep
            savedProjects={savedProjects}
            onSelectOccasion={handleSelectOccasion}
            onResumeProject={handleResumeProject}
            onDeleteProject={handleDeleteDraft}
          />
        )}

        {project.currentStep === 2 && (
          <CastSetupStep
            project={project}
            whisperStatus={whisper.status}
            whisperProgress={whisper.downloadProgress}
            onUpdateCast={handleUpdateCast}
            onBack={() => setProject((p) => ({ ...p, currentStep: 1 }))}
            onContinue={() =>
              setProject((p) => ({ ...p, currentStep: 3, activeAct: 1 }))
            }
          />
        )}

        {project.currentStep === 3 && (
          <MilestoneActStep
            project={project}
            mediaMeta={mediaMeta}
            previewUrls={previewUrls}
            whisper={whisper}
            returnToPreviewAfterAct={returnToPreviewAfterAct}
            onSelectAct={(actNum) =>
              setProject((p) => ({ ...p, activeAct: actNum }))
            }
            onUpdateAct={handleUpdateAct}
            onAddPhotos={handleAddPhotos}
            onRemovePhoto={handleRemovePhoto}
            onMovePhoto={handleMovePhoto}
            onAddMemoryPhotos={handleAddMemoryPhotos}
            onUpdateMemoryCaption={handleUpdateMemoryCaption}
            onRemoveMemoryPhoto={handleRemoveMemoryPhoto}
            onMoveMemoryPhoto={handleMoveMemoryPhoto}
            onBackToCast={() => setProject((p) => ({ ...p, currentStep: 2 }))}
            onFinishActs={syncMemoryPhotosAndContinue}
            onReturnToPreview={handleReturnToPreviewFromAct}
          />
        )}

        {project.currentStep === 4 && (
          <StoryAssemblyStep
            project={project}
            aiConnected={aiConnected}
            customApiKey={customApiKey}
            onRegisterAsset={handleRegisterAsset}
            onComplete={handleAssemblyComplete}
          />
        )}

        {project.currentStep === 5 && (
          <SpreadPreviewStep
            project={project}
            mediaMeta={mediaMeta}
            previewUrls={previewUrls}
            aiConnected={aiConnected || Boolean(customApiKey?.trim())}
            onUpdatePage={handleUpdatePage}
            onQuickFillSlot={handleQuickFillSlot}
            onRegenerateSlot={handleRegenerateSlotIllustration}
            onRegenerateCover={handleRegenerateCoverIllustration}
            onToggleSlotOriginal={handleToggleSlotOriginal}
            onReillustrateWithTheme={handleReillustrateWithTheme}
            onJumpToActForPhotos={handleJumpToActForPhotos}
            onUpdateFocalPoint={handleUpdateFocalPoint}
            onOpenSettings={onOpenSettings}
            onBackToActs={() => {
              setReturnToPreviewAfterAct(false);
              setProject((p) => ({ ...p, currentStep: 3 }));
            }}
            onContinueToExport={() =>
              setProject((p) => ({ ...p, currentStep: 6 }))
            }
          />
        )}

        {project.currentStep === 6 && (
          <ExportCheckoutStep
            project={project}
            mediaMeta={mediaMeta}
            onBackToPreview={() => setProject((p) => ({ ...p, currentStep: 5 }))}
            onJumpToAct={handleJumpToActForPhotos}
          />
        )}
      </main>
    </div>
  );
};
