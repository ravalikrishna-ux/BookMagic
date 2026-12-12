"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  BookmarkCheck,
  Mail,
  Palette,
  RotateCcw,
  Settings,
  X,
} from "lucide-react";
import { generateKeepsakeIllustration } from "@/lib/keepsakeIllustrator";
import {
  assemble28Pages,
  polishProjectLocally,
  reflowSingleActInPages,
} from "@/lib/keepsakePaginator";
import {
  deleteKeepsakeProject,
  deleteMediaAsset,
  getMediaBlobs,
  ingestLocalPhoto,
  loadAllKeepsakeProjects,
  loadAllMediaMeta,
  saveActiveSessionPointer,
  saveKeepsakeProject,
  saveMediaMeta,
  saveMediaMetaBatch,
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
  countGeneratedIllustrations,
  createDefaultKeepsakeProject,
  ensureProjectSession,
  isVacationOccasion,
} from "@/lib/keepsakeTypes";
import {
  clusterPhotoGps,
  deriveTripDestination,
  formatTripDateRange,
  partitionPhotosIntoFiveActs,
  sortMemoryPhotosChronologically,
} from "@/lib/photoMetadata";
import { useLocalWhisper } from "@/lib/useLocalWhisper";
import { CastSetupStep } from "./CastSetupStep";
import { ExportCheckoutStep } from "./ExportCheckoutStep";
import { KeepsakeErrorBoundary } from "./KeepsakeErrorBoundary";
import { MilestoneActStep, PhotoUploadProgress } from "./MilestoneActStep";
import { OccasionStep } from "./OccasionStep";
import { SessionSaveCard } from "./SessionSaveCard";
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
  const [uploadProgress, setUploadProgress] =
    useState<PhotoUploadProgress | null>(null);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const whisper = useLocalWhisper();
  const createdUrlsRef = useRef<string[]>([]);
  const previewUrlsRef = useRef<Record<string, string>>({});
  const mediaMetaRef = useRef<Record<string, LocalMediaAsset>>({});
  const cancelUploadRef = useRef(false);

  useEffect(() => {
    previewUrlsRef.current = previewUrls;
  }, [previewUrls]);

  useEffect(() => {
    mediaMetaRef.current = mediaMeta;
  }, [mediaMeta]);

  const handleRegisterAsset = useCallback(
    (asset: LocalMediaAsset, previewUrl: string) => {
      createdUrlsRef.current.push(previewUrl);
      setMediaMeta((prev) => ({ ...prev, [asset.id]: asset }));
      setPreviewUrls((prev) => ({ ...prev, [asset.id]: previewUrl }));
    },
    []
  );

  const normalizeResumedProject = useCallback(
    (draft: KeepsakeProject): KeepsakeProject => {
      const normalized = ensureProjectSession(draft);
      const genCount = countGeneratedIllustrations(normalized);

      if (normalized.currentStep === 4) {
        if (genCount >= 12 && normalized.pages.length === 28) {
          return { ...normalized, currentStep: 5 };
        }
        return { ...normalized, currentStep: 4 };
      }

      if (normalized.currentStep === 5 && normalized.pages.length !== 28) {
        const assembled = assemble28Pages(polishProjectLocally(normalized));
        return { ...assembled, currentStep: 5 };
      }

      return normalized;
    },
    []
  );

  // Hydrate saved projects & media metadata from IndexedDB on mount, restoring ?session= if present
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

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const requestedCode = params.get("session")?.trim().toUpperCase();
        if (requestedCode) {
          const match = projects.find(
            (p) =>
              p.session?.sessionCode?.trim().toUpperCase() === requestedCode
          );
          if (match) {
            setProject(normalizeResumedProject(match));
            setSessionNotice(null);
          } else {
            setSessionNotice(
              `Session ${requestedCode} wasn't found in this browser. Uploaded photos are stored locally on the device where you started — open the link on that browser, or start a new book below.`
            );
          }
        }
      }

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
  }, [normalizeResumedProject]);

  // Keep ?session= in URL and localStorage pointer in sync when actively building
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const code = project.session?.sessionCode;

    if (project.currentStep >= 2 && code) {
      if (url.searchParams.get("session") !== code) {
        url.searchParams.set("session", code);
        window.history.replaceState(null, "", url.toString());
      }
      saveActiveSessionPointer({
        projectId: project.id,
        sessionCode: code,
        email: project.session?.email,
        updatedAt: new Date().toISOString(),
      });
    } else if (project.currentStep === 1 && url.searchParams.has("session")) {
      url.searchParams.delete("session");
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }, [
    hydrated,
    project.currentStep,
    project.id,
    project.session?.email,
    project.session?.sessionCode,
  ]);

  // Hydrate preview object URLs for any referenced asset IDs not yet loaded
  const hydrateAssetUrls = useCallback(async (assetIds: string[]) => {
    const missing = assetIds.filter((id) => id && !previewUrlsRef.current[id]);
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
  }, []);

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

  // Preload local Whisper ONLY on non-memory-book flows when entering Step 3 (where Voice button exists).
  // Never preload Whisper for Memory Book — downloading the ONNX/WASM model during bulk photo upload causes RAM spikes & crashes.
  useEffect(() => {
    if (
      project.currentStep === 3 &&
      !isVacationOccasion(project.occasion) &&
      whisper.status === "idle"
    ) {
      whisper.preload();
    }
  }, [project.currentStep, project.occasion, whisper]);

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
    setSessionNotice(null);
    setProject(fresh);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const handleResumeProject = (draft: KeepsakeProject) => {
    setReturnToPreviewAfterAct(false);
    setSessionNotice(null);
    setProject(normalizeResumedProject(draft));
  };

  const handleDeleteDraft = async (projectId: string) => {
    await deleteKeepsakeProject(projectId);
    setSavedProjects((prev) => prev.filter((p) => p.id !== projectId));
  };

  const handleCheckpointProject = useCallback((partial: KeepsakeProject) => {
    setProject((prev) => {
      if (prev.id !== partial.id) return prev;
      return {
        ...partial,
        currentStep: prev.currentStep,
        session: {
          ...ensureProjectSession(partial).session!,
          email: prev.session?.email ?? partial.session?.email,
          emailSavedAt:
            prev.session?.emailSavedAt ?? partial.session?.emailSavedAt,
          emailPromptDismissed:
            prev.session?.emailPromptDismissed ??
            partial.session?.emailPromptDismissed,
        },
      };
    });
    saveKeepsakeProject(partial)
      .then(() => loadAllKeepsakeProjects())
      .then((list) => setSavedProjects(list))
      .catch(() => {});
  }, []);

  const handleSaveSessionEmail = useCallback(
    (email: string, _emailed: boolean, savedAt: string) => {
      setProject((prev) => {
        const normalized = ensureProjectSession(prev);
        const updated: KeepsakeProject = {
          ...normalized,
          session: {
            ...normalized.session!,
            email,
            emailSavedAt: savedAt,
            emailPromptDismissed: false,
            lastSavedAt: savedAt,
          },
        };
        saveKeepsakeProject(updated)
          .then(() => loadAllKeepsakeProjects())
          .then((list) => setSavedProjects(list))
          .catch(() => {});
        return updated;
      });
    },
    []
  );

  const handleDismissEmailPrompt = useCallback(() => {
    setProject((prev) => {
      const normalized = ensureProjectSession(prev);
      return {
        ...normalized,
        session: {
          ...normalized.session!,
          emailPromptDismissed: true,
        },
      };
    });
  }, []);

  const handlePauseAndExit = useCallback(() => {
    setReturnToPreviewAfterAct(false);
    setProject((prev) => ({
      ...prev,
      currentStep: 1,
    }));
  }, []);

  const handleResumeMissingIllustrations = useCallback(() => {
    setReturnToPreviewAfterAct(false);
    setProject((prev) => {
      const normalized = ensureProjectSession(prev);
      return {
        ...normalized,
        currentStep: 4,
        session: {
          ...normalized.session!,
          generationStatus: "illustrating",
        },
      };
    });
  }, []);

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
      try {
        const { asset, previewUrl } = await ingestLocalPhoto(file, actNum);
        createdUrlsRef.current.push(previewUrl);
        newIds.push(asset.id);
        newMeta[asset.id] = asset;
        newUrls[asset.id] = previewUrl;
      } catch (err) {
        console.warn("[BookMagic] Skipped photo:", file.name, err);
      }
      await new Promise((r) => window.setTimeout(r, 0));
    }

    if (newIds.length === 0) return;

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

  const MAX_MEMORY_PHOTOS = 24;

  const handleCancelUpload = useCallback(() => {
    cancelUploadRef.current = true;
  }, []);

  const handleDismissUploadSummary = useCallback(() => {
    setUploadProgress(null);
  }, []);

  const handleAddMemoryPhotos = async (files: FileList) => {
    const existing = project.memoryPhotos || [];
    const remaining = Math.max(0, MAX_MEMORY_PHOTOS - existing.length);
    const allIncoming = Array.from(files);
    const chosen = allIncoming.slice(0, remaining);
    if (chosen.length === 0) return;

    cancelUploadRef.current = false;
    const skipped: { fileName: string; reason: string }[] = [];
    if (allIncoming.length > remaining) {
      skipped.push({
        fileName: `${allIncoming.length - remaining} extra file(s)`,
        reason: `Maximum ${MAX_MEMORY_PHOTOS} photos per memory book`,
      });
    }

    setUploadProgress({
      active: true,
      phase: "reading",
      processed: 0,
      total: chosen.length,
      currentFileName: chosen[0]?.name || "",
      succeeded: 0,
      skipped: [...skipped],
    });

    const newlyIngestedAssets: LocalMediaAsset[] = [];
    const newlyCreatedItems: MemoryPhotoItem[] = [];

    for (let i = 0; i < chosen.length; i++) {
      if (cancelUploadRef.current) break;
      const file = chosen[i];

      setUploadProgress({
        active: true,
        phase: "reading",
        processed: i,
        total: chosen.length,
        currentFileName: file.name,
        succeeded: newlyCreatedItems.length,
        skipped: [...skipped],
      });

      // Yield to browser paint loop so progress bar & thumbnails update smoothly without lag
      await new Promise((r) => window.setTimeout(r, 0));

      try {
        const actSlot = Math.min(
          5,
          Math.floor((existing.length + newlyCreatedItems.length) / 5) + 1
        ) as 1 | 2 | 3 | 4 | 5;
        const { asset, previewUrl } = await ingestLocalPhoto(file, actSlot);
        createdUrlsRef.current.push(previewUrl);
        newlyIngestedAssets.push(asset);

        const newItem: MemoryPhotoItem = {
          id: `mem-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          assetId: asset.id,
          caption: "",
          generatedAssetId: null,
        };
        newlyCreatedItems.push(newItem);

        // Stream each photo into UI immediately so users see live cards appear
        mediaMetaRef.current = { ...mediaMetaRef.current, [asset.id]: asset };
        setMediaMeta((prev) => ({ ...prev, [asset.id]: asset }));
        setPreviewUrls((prev) => ({ ...prev, [asset.id]: previewUrl }));
        setProject((prev) => ({
          ...prev,
          coverAssetId: prev.coverAssetId || asset.id,
          memoryPhotos: [...(prev.memoryPhotos || []), newItem].slice(
            0,
            MAX_MEMORY_PHOTOS
          ),
        }));
      } catch (err) {
        skipped.push({
          fileName: file.name,
          reason:
            err instanceof Error ? err.message : "Could not decode image file",
        });
      }

      setUploadProgress({
        active: true,
        phase: "reading",
        processed: i + 1,
        total: chosen.length,
        currentFileName: file.name,
        succeeded: newlyCreatedItems.length,
        skipped: [...skipped],
      });
    }

    // Phase 2: Resolve GPS clusters to human-readable place names
    const assetsWithGps = newlyIngestedAssets.filter((a) => Boolean(a.gps));
    if (assetsWithGps.length > 0 && !cancelUploadRef.current) {
      setUploadProgress({
        active: true,
        phase: "geocoding",
        processed: chosen.length,
        total: chosen.length,
        currentFileName: `Identifying ${assetsWithGps.length} GPS-tagged photo locations...`,
        succeeded: newlyCreatedItems.length,
        skipped: [...skipped],
      });

      try {
        const clusters = clusterPhotoGps(assetsWithGps);
        const res = await fetch("/api/reverse-geocode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clusters: clusters.map((c) => ({
              clusterId: c.clusterId,
              lat: c.lat,
              lng: c.lng,
            })),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            locations?: Record<
              string,
              {
                placeName: string;
                city?: string;
                region?: string;
                country?: string;
              }
            >;
          };
          const locMap = data.locations || {};
          const updatedAssets: LocalMediaAsset[] = [];

          for (const cluster of clusters) {
            const loc = locMap[cluster.clusterId];
            if (!loc) continue;
            for (const assetId of cluster.assetIds) {
              const current = mediaMetaRef.current[assetId];
              if (!current) continue;
              const enriched: LocalMediaAsset = {
                ...current,
                locationName: loc.placeName,
                locationCity: loc.city || null,
                locationRegion: loc.region || null,
                locationCountry: loc.country || null,
              };
              mediaMetaRef.current[assetId] = enriched;
              updatedAssets.push(enriched);
            }
          }

          if (updatedAssets.length > 0) {
            setMediaMeta((prev) => {
              const next = { ...prev };
              for (const a of updatedAssets) next[a.id] = a;
              return next;
            });
            saveMediaMetaBatch(updatedAssets).catch(() => {});
          }
        }
      } catch {
        // Non-fatal: GPS coordinates remain stored even if reverse geocoding is offline
      }
    }

    // Phase 3: Auto-sort chronologically & enrich empty tripDestination / tripDates
    if (newlyCreatedItems.length > 0) {
      setProject((prev) => {
        const mergedPhotos = prev.memoryPhotos || [];
        const sorted = sortMemoryPhotosChronologically(
          mergedPhotos,
          mediaMetaRef.current
        );
        const detectedDest = deriveTripDestination(sorted, mediaMetaRef.current);
        const detectedDates = formatTripDateRange(
          sorted.map((p) => mediaMetaRef.current[p.assetId]?.capturedAt)
        );
        const nextCast = { ...prev.cast };
        if (!nextCast.tripDestination?.trim() && detectedDest) {
          nextCast.tripDestination = detectedDest;
          const child = nextCast.childName.trim();
          if (
            !nextCast.bookTitle.trim() ||
            nextCast.bookTitle === "The Trip You'll Always Remember"
          ) {
            nextCast.bookTitle = child
              ? `${child}'s Big Adventure in ${detectedDest}`
              : `Our Big Adventure in ${detectedDest}`;
          }
        }
        if (!nextCast.tripDates?.trim() && detectedDates) {
          nextCast.tripDates = detectedDates;
        }
        return {
          ...prev,
          cast: nextCast,
          memoryPhotos: sorted,
        };
      });
    }

    setUploadProgress({
      active: false,
      phase: "done",
      processed: chosen.length,
      total: chosen.length,
      currentFileName: "",
      succeeded: newlyCreatedItems.length,
      skipped,
    });
  };

  const handleSortMemoryPhotosByTimeline = () => {
    setProject((prev) => ({
      ...prev,
      memoryPhotos: sortMemoryPhotosChronologically(
        prev.memoryPhotos || [],
        mediaMetaRef.current
      ),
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
      const normalized = ensureProjectSession(prev);
      const resetSession = {
        ...normalized.session!,
        generationStatus: "idle" as const,
        generationProgress: {
          done: 0,
          total: 12,
          failed: 0,
          storyPolished: false,
        },
      };

      if (!isVacationOccasion(prev.occasion)) {
        return { ...normalized, session: resetSession, currentStep: 4 };
      }
      const photos = prev.memoryPhotos || [];
      if (photos.length === 0) {
        return { ...normalized, session: resetSession, currentStep: 4 };
      }

      const metaMap = mediaMetaRef.current;
      // Partition chronologically ordered photos across the 5 acts using timeline gaps & GPS location shifts
      const buckets = partitionPhotosIntoFiveActs(photos, metaMap);

      const nextActs = prev.acts.map((act, idx) => {
        const group = buckets[idx] || [];
        if (group.length === 0) return act;

        const captions = group
          .map((g) => g.caption.trim())
          .filter(Boolean);
        const locations = Array.from(
          new Set(
            group
              .map((g) => metaMap[g.assetId]?.locationName?.trim())
              .filter((v): v is string => Boolean(v))
          )
        );
        const dateRange = formatTripDateRange(
          group.map((g) => metaMap[g.assetId]?.capturedAt)
        );

        const locationNote =
          locations.length > 0 ? `Places visited: ${locations.join(" → ")}.` : "";
        const dateNote = dateRange ? `Date: ${dateRange}.` : "";
        const captionNote =
          captions.length > 0 ? captions.join(" ") : "";

        const rawTranscript = [locationNote, dateNote, captionNote]
          .filter(Boolean)
          .join(" ");

        return {
          ...act,
          status: "complete" as const,
          inputMode: "voice" as const,
          photoIds: group.map((g) => g.assetId),
          rawTranscript: rawTranscript || act.rawTranscript,
          // Leave polishedBeat1/2 empty so StoryAssemblyStep builds a real cohesive narrative from timeline + GPS + captions
          polishedBeat1: "",
          polishedBeat2: "",
          locationSummary: locations.join(" → "),
          dateSummary: dateRange,
          generatedHeroAssetId: null,
          generatedCompanionAssetId: null,
        };
      }) as KeepsakeProject["acts"];

      return {
        ...normalized,
        coverAssetId: null,
        closingAssetId: null,
        acts: nextActs,
        session: resetSession,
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
          {!isHome && (
            <button
              type="button"
              className={`ks-btn ks-btn-xs bm-header-save-btn ${
                project.session?.email ? "is-saved" : ""
              }`}
              title="Save work with email or copy session link"
              onClick={() => setSessionModalOpen(true)}
            >
              {project.session?.email ? (
                <>
                  <BookmarkCheck size={14} /> Saved ({project.session.sessionCode})
                </>
              ) : (
                <>
                  <Mail size={14} /> Save Work
                </>
              )}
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
        <KeepsakeErrorBoundary
          onReset={() => setProject((p) => ({ ...p, currentStep: 1 }))}
        >
        {project.currentStep === 1 && (
          <OccasionStep
            savedProjects={savedProjects}
            sessionNotice={sessionNotice}
            onDismissSessionNotice={() => setSessionNotice(null)}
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
            uploadProgress={uploadProgress}
            onCancelUpload={handleCancelUpload}
            onDismissUploadSummary={handleDismissUploadSummary}
            onSortMemoryPhotosByTimeline={handleSortMemoryPhotosByTimeline}
            onSaveSessionEmail={handleSaveSessionEmail}
            onDismissEmailPrompt={handleDismissEmailPrompt}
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
            mediaMeta={mediaMeta}
            previewUrls={previewUrls}
            aiConnected={aiConnected}
            customApiKey={customApiKey}
            onRegisterAsset={handleRegisterAsset}
            onCheckpoint={handleCheckpointProject}
            onSaveSessionEmail={handleSaveSessionEmail}
            onDismissEmailPrompt={handleDismissEmailPrompt}
            onPauseAndExit={handlePauseAndExit}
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
            onResumeMissingIllustrations={handleResumeMissingIllustrations}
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
        </KeepsakeErrorBoundary>
      </main>

      {sessionModalOpen && (
        <div
          className="ks-modal-backdrop"
          onClick={() => setSessionModalOpen(false)}
        >
          <div
            className="ks-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ks-card-head" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Save &amp; Track Your Session</h3>
              <button
                type="button"
                className="bm-icon-btn"
                aria-label="Close save dialog"
                onClick={() => setSessionModalOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
            <SessionSaveCard
              project={project}
              variant="modal"
              onEmailSaved={handleSaveSessionEmail}
            />
          </div>
        </div>
      )}
    </div>
  );
};
