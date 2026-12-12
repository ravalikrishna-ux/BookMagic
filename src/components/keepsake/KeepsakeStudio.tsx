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
  OccasionId,
  createDefaultKeepsakeProject,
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

const STEP_LABELS: { step: 1 | 2 | 3 | 4 | 5 | 6; label: string }[] = [
  { step: 1, label: "Occasion" },
  { step: 2, label: "Cast & Theme" },
  { step: 3, label: "5 Acts" },
  { step: 4, label: "Illustrate" },
  { step: 5, label: "Preview" },
  { step: 6, label: "Print PDF" },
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
    if (project.coverAssetId) referenced.add(project.coverAssetId);
    if (project.closingAssetId) referenced.add(project.closingAssetId);
    if (referenced.size > 0) {
      hydrateAssetUrls(Array.from(referenced));
    }
  }, [
    hydrateAssetUrls,
    project.acts,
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
      window.scrollTo({ top: 0, behavior: "smooth" });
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

  return (
    <div className="ks-shell">
      <header className="ks-header">
        <div className="ks-brand" onClick={() => setProject((p) => ({ ...p, currentStep: 1 }))}>
          <span className="ks-brand-mark">
            <BookOpen size={18} />
          </span>
          <div>
            <strong>BookMagic Keepsake</strong>
            <small>28-Page Illustrated Storybook Studio</small>
          </div>
        </div>

        <nav className="ks-step-nav" aria-label="Storybook workflow">
          {STEP_LABELS.map(({ step, label }) => {
            const isCurrent = project.currentStep === step;
            const canJump =
              step <= project.currentStep ||
              (step >= 5 && project.pages.length === 28);
            return (
              <button
                key={step}
                type="button"
                disabled={!canJump || step === 4}
                className={`ks-nav-pill ${isCurrent ? "is-current" : ""} ${
                  step < project.currentStep ? "is-visited" : ""
                }`}
                onClick={() => {
                  if (canJump && step !== 4) {
                    setReturnToPreviewAfterAct(false);
                    setProject((p) => ({ ...p, currentStep: step }));
                  }
                }}
              >
                <span className="ks-nav-num">{step}</span>
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="ks-header-tools">
          {onOpenLegacyBookshelf && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-xs"
              onClick={onOpenLegacyBookshelf}
            >
              Library
            </button>
          )}
          {onOpenThemes && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-icon"
              title="Website Theme Studio"
              onClick={onOpenThemes}
            >
              <Palette size={15} />
            </button>
          )}
          <button
            type="button"
            className="ks-btn ks-btn-ghost ks-btn-icon"
            title="AI & API Settings"
            onClick={onOpenSettings}
          >
            <Settings size={15} />
          </button>
          {project.currentStep > 1 && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-icon"
              title="Start a new book"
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
            onBackToCast={() => setProject((p) => ({ ...p, currentStep: 2 }))}
            onFinishActs={() => setProject((p) => ({ ...p, currentStep: 4 }))}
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
