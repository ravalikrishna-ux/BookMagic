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
  AsyncBookJobPublicSnapshot,
  AsyncBookJobStatus,
  AsyncSlotKey,
  PolishedStoryResult,
  buildAvoidRepeatingScenesForSlot,
  buildSlotPlanForProject,
} from "@/lib/jobTypes";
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
  saveRememberedEmail,
} from "@/lib/keepsakeStorage";
import {
  ActInput,
  AsyncJobReference,
  BookPageSpec,
  CastMetadata,
  GeneratedStoryArc,
  IllustrationThemeId,
  KeepsakeProject,
  KeepsakeSessionInfo,
  LocalMediaAsset,
  MemoryPhotoItem,
  OCCASION_SPECS,
  OccasionId,
  StoryInterviewState,
  countGeneratedIllustrations,
  createDefaultKeepsakeProject,
  createInitialInterviewState,
  ensureProjectSession,
  getOccasionSpec,
  isVacationOccasion,
  isValidEmail,
} from "@/lib/keepsakeTypes";
import {
  clusterPhotoGps,
  deriveTripDestination,
  formatTripDateRange,
  partitionPhotosIntoFiveActs,
  sortMemoryPhotosChronologically,
} from "@/lib/photoMetadata";
import { buildStoryArcForProject } from "@/lib/storyArcClient";
import { useAsyncBookGenerator } from "@/lib/useAsyncBookGenerator";
import { useLocalWhisper } from "@/lib/useLocalWhisper";
import { CastSetupStep } from "./CastSetupStep";
import { EmailStartStep } from "./EmailStartStep";
import { ExportCheckoutStep } from "./ExportCheckoutStep";
import {
  FloatingArtistChat,
  FloatingArtistSpreadContext,
} from "./FloatingArtistChat";
import { KeepsakeErrorBoundary } from "./KeepsakeErrorBoundary";
import { MilestoneActStep, PhotoUploadProgress } from "./MilestoneActStep";
import { OccasionStep } from "./OccasionStep";
import { SessionSaveCard } from "./SessionSaveCard";
import { SlotEditOptions, SpreadPreviewStep } from "./SpreadPreviewStep";
import { StoryAssemblyStep } from "./StoryAssemblyStep";
import { StoryInterviewStep } from "./StoryInterviewStep";

interface KeepsakeStudioProps {
  aiConnected: boolean;
  customApiKey?: string;
  initialProjectId?: string | null;
  onConsumeInitialProjectId?: () => void;
  onOpenSettings: () => void;
  onOpenThemes?: () => void;
  onOpenLegacyBookshelf?: () => void;
}

const BUILDER_STEPS: {
  id: number;
  label: string;
  targetStep: 0 | 2 | 3 | 5 | 6;
}[] = [
  { id: 1, label: "Email", targetStep: 0 },
  { id: 2, label: "Details", targetStep: 2 },
  { id: 3, label: "Photos", targetStep: 3 },
  { id: 4, label: "Preview", targetStep: 5 },
  { id: 5, label: "Print", targetStep: 6 },
];

const CHAT_BUILDER_STEPS: {
  id: number;
  label: string;
  targetStep: 0 | 2 | 5 | 6;
}[] = [
  { id: 1, label: "Email", targetStep: 0 },
  { id: 2, label: "Story", targetStep: 2 },
  { id: 3, label: "Preview", targetStep: 5 },
  { id: 4, label: "Print", targetStep: 6 },
];

function reconstructProjectFromServerSnapshot(
  snapshot: AsyncBookJobPublicSnapshot,
  accessToken: string
): KeepsakeProject {
  const base = createDefaultKeepsakeProject(snapshot.occasion);
  const rebuiltActs = base.acts.map((baseAct, idx) => {
    const snapAct = snapshot.actsSnapshot?.[idx];
    const pAct = snapshot.polishedStory?.acts?.find(
      (x) => x.actNumber === baseAct.actNumber
    );
    return {
      ...baseAct,
      status: "complete" as const,
      photoIds: [],
      rawTranscript: snapAct?.rawTranscript || "",
      selectedChips: snapAct?.selectedChips || [],
      locationSummary: snapAct?.locationSummary || "",
      dateSummary: snapAct?.dateSummary || "",
      chapterTitle:
        pAct?.chapterTitle || snapAct?.chapterTitle || baseAct.chapterTitle,
      polishedBeat1: pAct?.polishedBeat1 || snapAct?.polishedBeat1 || "",
      polishedBeat2: pAct?.polishedBeat2 || snapAct?.polishedBeat2 || "",
      pullQuote: pAct?.pullQuote || snapAct?.pullQuote || "",
      heroScenePrompt:
        pAct?.heroScenePrompt || snapAct?.heroScenePrompt || "",
      companionScenePrompt:
        pAct?.companionScenePrompt || snapAct?.companionScenePrompt || "",
    };
  }) as unknown as KeepsakeProject["acts"];

  const drafted: KeepsakeProject = {
    ...base,
    id: snapshot.projectId || base.id,
    occasion: snapshot.occasion,
    cast: {
      ...base.cast,
      ...snapshot.cast,
      dedicationNote:
        snapshot.cast?.dedicationNote ||
        snapshot.polishedStory?.dedicationNote ||
        "",
    },
    acts: rebuiltActs,
    coverScenePrompt:
      snapshot.polishedStory?.coverScenePrompt || base.coverScenePrompt,
    closingScenePrompt:
      snapshot.polishedStory?.closingScenePrompt || base.closingScenePrompt,
    currentStep: 5,
    session: {
      sessionCode: snapshot.sessionCode,
      email: snapshot.notifyEmail,
      lastSavedAt: snapshot.updatedAt,
      generationStatus: snapshot.status,
      generationProgress: {
        done: snapshot.doneCount,
        total: 12,
        failed: snapshot.failedCount,
        storyPolished: snapshot.storyPolished,
      },
      asyncJob: {
        jobId: snapshot.jobId,
        accessToken,
        runId: snapshot.runId,
        mode: "server_workflow",
        startedAt: snapshot.createdAt,
        status: snapshot.status,
        ingestedSlots: [],
      },
    },
  };

  const assembled = assemble28Pages(polishProjectLocally(drafted));
  return { ...assembled, currentStep: 5 };
}

function shouldReconnectJob(jobRef?: AsyncJobReference | null): boolean {
  if (!jobRef?.jobId || !jobRef?.accessToken) return false;
  if (jobRef.mode !== "server_workflow") return false;
  if (
    jobRef.status === "queued" ||
    jobRef.status === "polishing" ||
    jobRef.status === "illustrating" ||
    jobRef.status === "recovering"
  ) {
    return true;
  }
  return (jobRef.ingestedSlots?.length || 0) < 12;
}

function toPostEmailStep(
  step: KeepsakeProject["currentStep"],
  fallback: 2 | 3 | 4 | 5 | 6 = 2
): 2 | 3 | 4 | 5 | 6 {
  if (
    step === 2 ||
    step === 3 ||
    step === 4 ||
    step === 5 ||
    step === 6
  ) {
    return step;
  }
  return fallback;
}

export const KeepsakeStudio: React.FC<KeepsakeStudioProps> = ({
  aiConnected,
  customApiKey,
  initialProjectId,
  onConsumeInitialProjectId,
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
  const [artistChatOpen, setArtistChatOpen] = useState(false);
  const [activeSpreadContext, setActiveSpreadContext] =
    useState<FloatingArtistSpreadContext | null>(null);
  const [isBuildingArc, setIsBuildingArc] = useState(false);
  const [arcError, setArcError] = useState<string | null>(null);
  const [postEmailTargetStep, setPostEmailTargetStep] = useState<
    2 | 3 | 4 | 5 | 6
  >(2);
  const [emailPrefill, setEmailPrefill] = useState("");

  const whisper = useLocalWhisper();
  const createdUrlsRef = useRef<string[]>([]);
  const projectRef = useRef(project);
  const previewUrlsRef = useRef<Record<string, string>>({});
  const mediaMetaRef = useRef<Record<string, LocalMediaAsset>>({});
  const cancelUploadRef = useRef(false);
  const reconnectJobFnRef = useRef<
    ((jobRef: AsyncJobReference, proj: KeepsakeProject) => void) | null
  >(null);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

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
      if (normalized.pages.length !== 28 && (normalized.currentStep === 4 || normalized.currentStep === 5)) {
        const assembled = assemble28Pages(polishProjectLocally(normalized));
        return { ...assembled, currentStep: 5 };
      }
      if (normalized.currentStep === 4 && countGeneratedIllustrations(normalized) >= 12) {
        return { ...normalized, currentStep: 5 };
      }
      return normalized;
    },
    []
  );

  // Hydrate saved projects & media metadata from IndexedDB on mount, restoring ?session= / ?job=&t=
  useEffect(() => {
    let active = true;
    const init = async () => {
      const [projects, meta] = await Promise.all([
        loadAllKeepsakeProjects(),
        loadAllMediaMeta(),
      ]);
      if (!active) return;
      setSavedProjects(projects);
      mediaMetaRef.current = meta;
      setMediaMeta(meta);

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const requestedCode = params.get("session")?.trim().toUpperCase();
        const requestedJobId = params.get("job")?.trim();
        const requestedToken = params.get("t")?.trim();

        const localMatch = requestedCode
          ? projects.find(
              (p) =>
                p.session?.sessionCode?.trim().toUpperCase() === requestedCode
            )
          : undefined;

        if (localMatch) {
          const resumed = normalizeResumedProject(localMatch);
          const hasEmail = isValidEmail(resumed.session?.email);
          const targetStep = toPostEmailStep(resumed.currentStep, 2);
          if (!hasEmail) {
            setPostEmailTargetStep(targetStep);
            setEmailPrefill("");
            setProject({ ...resumed, currentStep: 0 });
          } else {
            setProject(resumed);
          }
          setSessionNotice(null);

          const jobRef =
            resumed.session?.asyncJob ||
            (requestedJobId && requestedToken
              ? ({
                  jobId: requestedJobId,
                  accessToken: requestedToken,
                  mode: "server_workflow",
                  startedAt: resumed.updatedAt || new Date().toISOString(),
                  status: "illustrating",
                  ingestedSlots: [],
                } satisfies AsyncJobReference)
              : null);

          if (jobRef && shouldReconnectJob(jobRef)) {
            window.setTimeout(() => {
              if (active) reconnectJobFnRef.current?.(jobRef, resumed);
            }, 0);
          }
        } else if (requestedJobId && requestedToken) {
          // Cross-device resume via cloud workflow job
          try {
            const res = await fetch(
              `/api/jobs/${encodeURIComponent(requestedJobId)}?token=${encodeURIComponent(
                requestedToken
              )}`,
              { cache: "no-store" }
            );
            if (res.ok) {
              const snapshot = (await res.json()) as AsyncBookJobPublicSnapshot;
              if (!active) return;
              const rebuilt = reconstructProjectFromServerSnapshot(
                snapshot,
                requestedToken
              );
              const hasEmail = isValidEmail(rebuilt.session?.email);
              const targetStep = toPostEmailStep(rebuilt.currentStep, 5);
              if (!hasEmail) {
                setPostEmailTargetStep(targetStep);
                setEmailPrefill("");
                setProject({ ...rebuilt, currentStep: 0 });
              } else {
                setProject(rebuilt);
              }
              setSessionNotice(null);
              if (rebuilt.session?.asyncJob) {
                window.setTimeout(() => {
                  if (active) {
                    reconnectJobFnRef.current?.(
                      rebuilt.session!.asyncJob!,
                      rebuilt
                    );
                  }
                }, 0);
              }
            } else {
              setSessionNotice(
                `Session ${requestedCode || requestedJobId} was not found or has expired. Start a new keepsake book below.`
              );
            }
          } catch {
            setSessionNotice(
              `Could not load cloud session ${requestedCode || requestedJobId}. Check your connection or start a new book below.`
            );
          }
        } else if (requestedCode) {
          setSessionNotice(
            `Session ${requestedCode} wasn't found in this browser. Uploaded photos are stored locally on the device where you started — open the link on that browser, or start a new book below.`
          );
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

  // Open a specific book from My Books directly into Spread Preview (Step 5)
  useEffect(() => {
    if (!hydrated || !initialProjectId) return;
    let cancelled = false;

    const openRequestedBook = async () => {
      let target = savedProjects.find((p) => p.id === initialProjectId);
      if (!target) {
        const all = await loadAllKeepsakeProjects();
        if (cancelled) return;
        setSavedProjects(all);
        target = all.find((p) => p.id === initialProjectId);
      }
      if (!target || cancelled) return;

      setReturnToPreviewAfterAct(false);
      setSessionNotice(null);
      let resumed = normalizeResumedProject(target);
      if (resumed.pages.length !== 28) {
        resumed = assemble28Pages(polishProjectLocally(resumed));
      }
      resumed = { ...resumed, currentStep: 5 };
      if (!isValidEmail(resumed.session?.email)) {
        setPostEmailTargetStep(5);
        setEmailPrefill("");
        setProject({ ...resumed, currentStep: 0 });
      } else {
        setProject(resumed);
      }
      if (shouldReconnectJob(resumed.session?.asyncJob)) {
        reconnectJobFnRef.current?.(resumed.session!.asyncJob!, resumed);
      }
      onConsumeInitialProjectId?.();
    };

    void openRequestedBook();
    return () => {
      cancelled = true;
    };
  }, [
    hydrated,
    initialProjectId,
    normalizeResumedProject,
    onConsumeInitialProjectId,
    savedProjects,
  ]);

  // Keep ?session= in URL and localStorage pointer in sync when actively building
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const code = project.session?.sessionCode;

    if (
      project.currentStep >= 2 &&
      code &&
      isValidEmail(project.session?.email)
    ) {
      let changed = false;
      if (url.searchParams.get("session") !== code) {
        url.searchParams.set("session", code);
        changed = true;
      }
      const aj = project.session?.asyncJob;
      if (aj?.jobId && aj?.accessToken) {
        if (url.searchParams.get("job") !== aj.jobId) {
          url.searchParams.set("job", aj.jobId);
          changed = true;
        }
        if (url.searchParams.get("t") !== aj.accessToken) {
          url.searchParams.set("t", aj.accessToken);
          changed = true;
        }
      }
      if (changed) {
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
      url.searchParams.delete("job");
      url.searchParams.delete("t");
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }, [
    hydrated,
    project.currentStep,
    project.id,
    project.session?.email,
    project.session?.sessionCode,
    project.session?.asyncJob?.jobId,
    project.session?.asyncJob?.accessToken,
  ]);

  const resolveCloudSlotUrl = useCallback(
    (assetId?: string | null, slotKey?: AsyncSlotKey): string | undefined => {
      if (assetId && mediaMetaRef.current[assetId]?.remoteAssetUrl) {
        return mediaMetaRef.current[assetId].remoteAssetUrl;
      }
      const proj = projectRef.current;
      const aj = proj.session?.asyncJob;
      if (!aj?.jobId || !aj?.accessToken) return undefined;

      let resolvedKey = slotKey;
      if (!resolvedKey && assetId) {
        if (proj.coverAssetId === assetId) resolvedKey = "cover";
        else if (proj.closingAssetId === assetId)
          resolvedKey = "closing-portrait";
        else {
          for (const act of proj.acts) {
            if (act.generatedHeroAssetId === assetId) {
              resolvedKey = `act-${act.actNumber}-hero` as AsyncSlotKey;
              break;
            }
            if (act.generatedCompanionAssetId === assetId) {
              resolvedKey = `act-${act.actNumber}-companion` as AsyncSlotKey;
              break;
            }
          }
        }
      }
      if (!resolvedKey) return undefined;
      return `/api/jobs/${encodeURIComponent(aj.jobId)}/asset/${encodeURIComponent(
        resolvedKey
      )}?token=${encodeURIComponent(aj.accessToken)}`;
    },
    []
  );

  const handleImageLoadError = useCallback(
    (assetId?: string | null, slotKey?: AsyncSlotKey) => {
      const fallbackUrl = resolveCloudSlotUrl(assetId, slotKey);
      if (!assetId || !fallbackUrl) return;
      setPreviewUrls((prev) => {
        if (prev[assetId] === fallbackUrl) return prev;
        return { ...prev, [assetId]: fallbackUrl };
      });
    },
    [resolveCloudSlotUrl]
  );

  // Hydrate preview object URLs for any referenced asset IDs not yet loaded
  const hydrateAssetUrls = useCallback(
    async (assetIds: string[]) => {
      const missing = assetIds.filter((id) => id && !previewUrlsRef.current[id]);
      if (missing.length === 0) return;

      const nextEntries: Record<string, string> = {};
      await Promise.all(
        missing.map(async (id) => {
          const blobs = await getMediaBlobs(id).catch(() => null);
          if (blobs?.previewBlob) {
            const url = URL.createObjectURL(blobs.previewBlob);
            createdUrlsRef.current.push(url);
            nextEntries[id] = url;
            return;
          }
          const remote =
            mediaMetaRef.current[id]?.remoteAssetUrl ||
            (id.startsWith("gen-") ? resolveCloudSlotUrl(id) : undefined);
          if (remote) {
            nextEntries[id] = remote;
          }
        })
      );

      if (Object.keys(nextEntries).length > 0) {
        setPreviewUrls((prev) => ({ ...prev, ...nextEntries }));
      }
    },
    [resolveCloudSlotUrl]
  );

  useEffect(() => {
    if (!hydrated) return;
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
    hydrated,
    hydrateAssetUrls,
    project.acts,
    project.memoryPhotos,
    project.closingAssetId,
    project.coverAssetId,
    project.pages,
  ]);

  // Auto-save active project (Steps 2–6) with 400ms debounce when email is confirmed
  useEffect(() => {
    if (
      !hydrated ||
      project.currentStep <= 1 ||
      !isValidEmail(project.session?.email)
    ) {
      return;
    }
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

  const syncSessionEmailToApi = useCallback(
    async (proj: KeepsakeProject, email: string) => {
      const normalized = ensureProjectSession(proj);
      const session = normalized.session!;
      let resumeUrl = "";
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("session", session.sessionCode);
        url.hash = "";
        resumeUrl = url.toString();
      }
      try {
        await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionCode: session.sessionCode,
            projectId: proj.id,
            email,
            bookTitle: proj.cast.bookTitle,
            occasion: proj.occasion,
            currentStep: 2,
            progressDone: 0,
            progressTotal: 12,
            resumeUrl,
          }),
        });
      } catch {
        // Non-blocking session email sync
      }
    },
    []
  );

  const handleSelectOccasion = (
    occasion: OccasionId,
    initialCast?: Partial<CastMetadata>,
    prefillEmail?: string
  ) => {
    const fresh = createDefaultKeepsakeProject(occasion);
    fresh.creationMode = "form";
    if (initialCast) {
      fresh.cast = { ...fresh.cast, ...initialCast };
    }
    fresh.currentStep = 0;
    setPostEmailTargetStep(2);
    setEmailPrefill(prefillEmail?.trim() || "");
    setReturnToPreviewAfterAct(false);
    setSessionNotice(null);
    setArcError(null);
    setIsBuildingArc(false);
    setArtistChatOpen(false);
    setProject(fresh);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const handleStartStoryChat = (
    occasion?: OccasionId,
    initialCast?: Partial<CastMetadata>,
    confirmedEmail?: string,
    prefillEmail?: string
  ) => {
    const fresh = createDefaultKeepsakeProject(occasion || "custom");
    fresh.creationMode = "chat";
    if (!occasion && !initialCast?.recipientRole) {
      fresh.cast.recipientRole = "";
    }
    if (initialCast) {
      fresh.cast = { ...fresh.cast, ...initialCast };
    }
    fresh.interview = createInitialInterviewState(occasion || null, initialCast);
    setReturnToPreviewAfterAct(false);
    setSessionNotice(null);
    setArcError(null);
    setIsBuildingArc(false);

    const cleanEmail = confirmedEmail?.trim() || "";
    if (cleanEmail && isValidEmail(cleanEmail)) {
      const nowIso = new Date().toISOString();
      saveRememberedEmail(cleanEmail);
      const withSession = ensureProjectSession(fresh);
      withSession.session = {
        ...withSession.session!,
        email: cleanEmail,
        emailSavedAt: nowIso,
        emailPromptDismissed: false,
        lastSavedAt: nowIso,
      };
      withSession.currentStep = 2;
      setPostEmailTargetStep(2);
      setEmailPrefill("");
      setArtistChatOpen(true);
      setProject(withSession);
      void syncSessionEmailToApi(withSession, cleanEmail);
    } else {
      fresh.currentStep = 0;
      setPostEmailTargetStep(2);
      setEmailPrefill(prefillEmail?.trim() || "");
      setArtistChatOpen(false);
      setProject(fresh);
    }

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const handleSwitchCreationMode = (mode: "chat" | "form") => {
    setArtistChatOpen(mode === "chat");
    setProject((prev) => ({
      ...prev,
      creationMode: mode,
      interview:
        mode === "chat"
          ? prev.interview ||
            createInitialInterviewState(prev.occasion, prev.cast)
          : prev.interview,
    }));
  };

  const handleNavigateToStep = useCallback(
    (targetStep: 0 | 1 | 2 | 3 | 4 | 5 | 6, mode?: "chat" | "form") => {
      setReturnToPreviewAfterAct(false);
      if (targetStep === 6 || targetStep === 0) {
        setArtistChatOpen(false);
      }
      const needsEmailGate =
        targetStep >= 2 && !isValidEmail(projectRef.current.session?.email);
      if (needsEmailGate) {
        setPostEmailTargetStep(targetStep as 2 | 3 | 4 | 5 | 6);
        setArtistChatOpen(false);
      }
      setProject((prev) => {
        const nextMode = mode || prev.creationMode;
        return {
          ...prev,
          creationMode: nextMode,
          currentStep: needsEmailGate ? 0 : targetStep,
          interview:
            nextMode === "chat"
              ? prev.interview ||
                createInitialInterviewState(prev.occasion, prev.cast)
              : prev.interview,
        };
      });
    },
    []
  );

  const handleBuildStoryArc = useCallback(
    async (revisionInstruction?: string) => {
      const current = projectRef.current;
      if (!isValidEmail(current.session?.email)) {
        setPostEmailTargetStep(2);
        setArtistChatOpen(false);
        setProject((prev) => ({ ...prev, currentStep: 0 }));
        return;
      }
      const interview =
        current.interview ||
        createInitialInterviewState(current.occasion, current.cast);
      const hadArc = Boolean(interview.storyArc);
      setIsBuildingArc(true);
      setArcError(null);
      try {
        const { arc, occasion, nextDirectives } =
          await buildStoryArcForProject({
            project: current,
            interview,
            mediaMeta: mediaMetaRef.current,
            aiConnected,
            customApiKey,
            revisionInstruction,
          });
        setProject((prev) => {
          const baseInterview =
            prev.interview ||
            createInitialInterviewState(prev.occasion, prev.cast);
          return {
            ...prev,
            occasion,
            creationMode: "chat",
            currentStep: prev.currentStep === 1 ? 2 : prev.currentStep,
            cast: {
              ...prev.cast,
              bookTitle: arc.bookTitle || prev.cast.bookTitle,
              subtitle: arc.subtitle || prev.cast.subtitle,
              dedicationNote: arc.dedicationNote || prev.cast.dedicationNote,
              visualDirectives: nextDirectives,
            },
            interview: {
              ...baseInterview,
              storyArc: arc,
              extractedProfile: {
                ...baseInterview.extractedProfile,
                occasion,
                suggestedTitle:
                  arc.bookTitle || baseInterview.extractedProfile.suggestedTitle,
                suggestedSubtitle:
                  arc.subtitle ||
                  baseInterview.extractedProfile.suggestedSubtitle,
                visualDirectives: nextDirectives,
              },
            },
          };
        });
        if (!hadArc && !revisionInstruction) {
          setArtistChatOpen(false);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not assemble your 5-chapter story outline. Please try again.";
        setArcError(msg);
      } finally {
        setIsBuildingArc(false);
      }
    },
    [aiConnected, customApiKey]
  );

  const handleUpdateInterview = useCallback(
    (
      updater: (prev: StoryInterviewState) => StoryInterviewState,
      castAndOccasionSync?: {
        occasion?: OccasionId;
        castPatch?: Partial<CastMetadata>;
      }
    ) => {
      setProject((prev) => {
        const currentInterview =
          prev.interview ||
          createInitialInterviewState(
            prev.currentStep === 1 ? null : prev.occasion,
            prev.currentStep === 1 ? undefined : prev.cast
          );
        const nextInterview = updater(currentInterview);
        const nextOccasion = castAndOccasionSync?.occasion || prev.occasion;
        const castPatch = castAndOccasionSync?.castPatch;
        const mergedCast: CastMetadata = castPatch
          ? { ...prev.cast, ...castPatch }
          : prev.cast;

        const nextSpec = getOccasionSpec(nextOccasion);
        const otherSpecs = OCCASION_SPECS.filter((s) => s.id !== nextOccasion);

        const staleTitleFromOther =
          !mergedCast.bookTitle.trim() ||
          otherSpecs.some((s) =>
            s.titlePresets.some((p) => p.title === mergedCast.bookTitle)
          );
        const isGenericPresetTitle =
          !mergedCast.bookTitle.trim() ||
          OCCASION_SPECS.some((s) =>
            s.titlePresets.some((p) => p.title === mergedCast.bookTitle)
          );
        const staleSubtitleFromOther =
          !mergedCast.subtitle.trim() ||
          otherSpecs.some((s) =>
            s.titlePresets.some((p) => p.subtitle === mergedCast.subtitle)
          );
        const staleRoleFromOther =
          !mergedCast.recipientRole.trim() ||
          otherSpecs.some(
            (s) => s.defaultRecipientRole === mergedCast.recipientRole
          );
        const staleLabelFromOther =
          !mergedCast.occasionLabel?.trim() ||
          otherSpecs.some((s) => s.title === mergedCast.occasionLabel);

        const destinationRaw = mergedCast.tripDestination?.trim() || "";
        const destinationTitle = destinationRaw
          ? destinationRaw
              .replace(/^(the|a|an)\s+/i, "")
              .replace(/\b\w/g, (c) => c.toUpperCase())
          : "";
        const childFirst = mergedCast.childName?.trim() || "";
        const hasChildAndDest =
          nextOccasion === "family_vacation" &&
          Boolean(childFirst) &&
          Boolean(destinationTitle);

        let nextCast = mergedCast;
        let nextActs = prev.acts;

        if (
          nextOccasion !== prev.occasion ||
          Boolean(castAndOccasionSync?.occasion) ||
          (hasChildAndDest && isGenericPresetTitle)
        ) {
          const defaultTitle = hasChildAndDest
            ? `${childFirst}'s ${destinationTitle} Adventure`
            : nextSpec.titlePresets[0].title;

          nextCast = {
            ...mergedCast,
            bookTitle:
              !castPatch?.bookTitle &&
              (staleTitleFromOther || (hasChildAndDest && isGenericPresetTitle))
                ? defaultTitle
                : mergedCast.bookTitle,
            subtitle:
              !castPatch?.subtitle && staleSubtitleFromOther
                ? nextSpec.titlePresets[0].subtitle
                : mergedCast.subtitle,
            recipientRole:
              !castPatch?.recipientRole &&
              nextOccasion !== prev.occasion &&
              staleRoleFromOther
                ? nextSpec.defaultRecipientRole
                : mergedCast.recipientRole,
            occasionLabel:
              !castPatch?.occasionLabel && staleLabelFromOther
                ? nextSpec.title
                : mergedCast.occasionLabel,
          };

          if (nextOccasion !== prev.occasion) {
            nextActs = prev.acts.map((act, idx) => {
              const staleChapter =
                !act.chapterTitle.trim() ||
                otherSpecs.some((s) => s.acts[idx]?.title === act.chapterTitle);
              return staleChapter && nextSpec.acts[idx]
                ? { ...act, chapterTitle: nextSpec.acts[idx].title }
                : act;
            }) as KeepsakeProject["acts"];
          }
        }

        return {
          ...prev,
          occasion: nextOccasion,
          cast: nextCast,
          acts: nextActs,
          interview: nextInterview,
        };
      });
    },
    []
  );


  const rebuildPagesPreservingEdits = (
    prevProject: KeepsakeProject,
    nextProject: KeepsakeProject
  ): KeepsakeProject => {
    const assembled = assemble28Pages(polishProjectLocally(nextProject));
    const edited = new Set(prevProject.session?.editedPageNumbers ?? []);
    if (edited.size === 0 || prevProject.pages.length !== 28) return assembled;
    return {
      ...assembled,
      pages: assembled.pages.map((pg) => {
        if (!edited.has(pg.pageNumber)) return pg;
        const old = prevProject.pages.find((x) => x.pageNumber === pg.pageNumber);
        if (!old) return pg;
        return {
          ...pg,
          kicker: old.kicker,
          headline: old.headline,
          bodyText: old.bodyText,
          pullQuote: old.pullQuote,
        };
      }),
    };
  };

  const handleAttachJobReference = useCallback(
    (
      jobRef: AsyncJobReference | null,
      progress: NonNullable<KeepsakeSessionInfo["generationProgress"]>,
      genStatus: NonNullable<KeepsakeSessionInfo["generationStatus"]>
    ) => {
      setProject((prev) => {
        const normalized = ensureProjectSession(prev);
        return {
          ...normalized,
          session: {
            ...normalized.session!,
            asyncJob: jobRef,
            generationProgress: progress,
            generationStatus: genStatus,
          },
        };
      });
    },
    []
  );

  const handleApplyPolishedStory = useCallback(
    (polished: PolishedStoryResult) => {
      setProject((prev) => {
        if (!Array.isArray(polished.acts) || polished.acts.length === 0) return prev;
        const nextActs = prev.acts.map((act, idx) => {
          const match =
            polished.acts.find((x) => x.actNumber === act.actNumber) ||
            polished.acts[idx];
          return {
            ...act,
            chapterTitle: match?.chapterTitle || act.chapterTitle,
            polishedBeat1: match?.polishedBeat1 || act.polishedBeat1,
            polishedBeat2: match?.polishedBeat2 || act.polishedBeat2,
            pullQuote: match?.pullQuote || act.pullQuote,
            heroScenePrompt: match?.heroScenePrompt || act.heroScenePrompt,
            companionScenePrompt:
              match?.companionScenePrompt || act.companionScenePrompt,
          };
        }) as KeepsakeProject["acts"];
        const next: KeepsakeProject = {
          ...prev,
          coverScenePrompt: polished.coverScenePrompt || prev.coverScenePrompt,
          closingScenePrompt:
            polished.closingScenePrompt || prev.closingScenePrompt,
          cast: {
            ...prev.cast,
            dedicationNote:
              prev.cast.dedicationNote.trim() || polished.dedicationNote || "",
          },
          acts: nextActs,
        };
        return rebuildPagesPreservingEdits(prev, next);
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleApplyGeneratedSlot = useCallback(
    (slotKey: AsyncSlotKey, asset: LocalMediaAsset) => {
      setProject((prev) => {
        let next: KeepsakeProject;
        if (slotKey === "cover") {
          next = { ...prev, coverAssetId: asset.id };
        } else if (slotKey === "closing-portrait") {
          next = { ...prev, closingAssetId: asset.id };
        } else {
          const m = /^act-(\d)-(hero|companion)$/.exec(slotKey);
          if (!m) return prev;
          const idx = Number(m[1]) - 1;
          const field =
            m[2] === "hero" ? "generatedHeroAssetId" : "generatedCompanionAssetId";
          next = {
            ...prev,
            acts: prev.acts.map((a, i) =>
              i === idx ? { ...a, [field]: asset.id } : a
            ) as KeepsakeProject["acts"],
          };
        }
        if (prev.pages.length !== 28) return next;
        return rebuildPagesPreservingEdits(prev, next);
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleMarkJobIngestedSlot = useCallback((slotKey: AsyncSlotKey) => {
    setProject((prev) => {
      const aj = prev.session?.asyncJob;
      if (!aj || aj.ingestedSlots.includes(slotKey)) return prev;
      return {
        ...prev,
        session: {
          ...prev.session!,
          asyncJob: { ...aj, ingestedSlots: [...aj.ingestedSlots, slotKey] },
        },
      };
    });
  }, []);

  const handleFinalizeSessionStatus = useCallback(
    (status: AsyncBookJobStatus, done: number, failed: number) => {
      setProject((prev) => {
        const normalized = ensureProjectSession(prev);
        const aj = normalized.session!.asyncJob;
        const updated: KeepsakeProject = {
          ...normalized,
          session: {
            ...normalized.session!,
            generationStatus: status,
            generationProgress: {
              done,
              failed,
              total: 12,
              storyPolished: true,
            },
            asyncJob: aj ? { ...aj, status } : aj,
          },
        };
        saveKeepsakeProject(updated).catch(() => {});
        return updated;
      });
    },
    []
  );

  const asyncGen = useAsyncBookGenerator({
    project,
    mediaMeta,
    previewUrls,
    aiConnected,
    customApiKey,
    onRegisterAsset: handleRegisterAsset,
    onAttachJobReference: handleAttachJobReference,
    onApplyPolishedStory: handleApplyPolishedStory,
    onApplyGeneratedSlot: handleApplyGeneratedSlot,
    onMarkJobIngestedSlot: handleMarkJobIngestedSlot,
    onFinalizeSessionStatus: handleFinalizeSessionStatus,
  });

  useEffect(() => {
    reconnectJobFnRef.current = asyncGen.reconnectJob;
  }, [asyncGen.reconnectJob]);

  const handleApproveStoryArcAndIllustrate = useCallback(
    (arc: GeneratedStoryArc) => {
      setReturnToPreviewAfterAct(false);
      const prev = projectRef.current;
      if (!isValidEmail(prev.session?.email)) {
        setPostEmailTargetStep(2);
        setArtistChatOpen(false);
        setProject({ ...prev, currentStep: 0 });
        return;
      }
      const normalized = ensureProjectSession(prev);
      const targetOccasion =
        prev.interview?.extractedProfile.occasion || prev.occasion;
      const mergedDirectives = Array.from(
        new Set(
          [
            ...(prev.cast.visualDirectives || []),
            ...(prev.interview?.extractedProfile.visualDirectives || []),
          ]
            .map((d) => d.trim())
            .filter(Boolean)
        )
      );

      const photos = prev.memoryPhotos || [];
      const metaMap = mediaMetaRef.current;
      const buckets =
        photos.length > 0 ? partitionPhotosIntoFiveActs(photos, metaMap) : null;

      const nextActs = prev.acts.map((act, idx) => {
        const arcAct =
          arc.acts.find((a) => a.actNumber === act.actNumber) ||
          arc.acts[idx];
        const group = buckets ? buckets[idx] || [] : [];
        const actPhotoIds =
          group.length > 0 ? group.map((g) => g.assetId) : act.photoIds;
        const locations = Array.from(
          new Set(
            group
              .map((g) => metaMap[g.assetId]?.locationName?.trim())
              .filter((v): v is string => Boolean(v))
          )
        );
        const dateRange =
          group.length > 0
            ? formatTripDateRange(
                group.map((g) => metaMap[g.assetId]?.capturedAt)
              )
            : act.dateSummary;

        return {
          ...act,
          status: "complete" as const,
          photoIds: actPhotoIds,
          locationSummary:
            locations.length > 0 ? locations.join(" → ") : act.locationSummary,
          dateSummary: dateRange || act.dateSummary,
          chapterTitle: arcAct?.chapterTitle || act.chapterTitle,
          polishedBeat1: arcAct?.polishedBeat1 || act.polishedBeat1,
          polishedBeat2: arcAct?.polishedBeat2 || act.polishedBeat2,
          pullQuote: arcAct?.pullQuote || act.pullQuote,
          heroScenePrompt: arcAct?.heroScenePrompt || act.heroScenePrompt,
          companionScenePrompt:
            arcAct?.companionScenePrompt || act.companionScenePrompt,
          generatedHeroAssetId: null,
          generatedCompanionAssetId: null,
        };
      }) as KeepsakeProject["acts"];

      const base: KeepsakeProject = {
        ...normalized,
        occasion: targetOccasion,
        cast: {
          ...normalized.cast,
          bookTitle: arc.bookTitle || normalized.cast.bookTitle,
          subtitle: arc.subtitle || normalized.cast.subtitle,
          dedicationNote: arc.dedicationNote || normalized.cast.dedicationNote,
          visualDirectives: mergedDirectives,
        },
        acts: nextActs,
        coverAssetId: null,
        coverScenePrompt: arc.coverScenePrompt || normalized.coverScenePrompt,
        closingAssetId: null,
        closingScenePrompt:
          arc.closingScenePrompt || normalized.closingScenePrompt,
        interview: normalized.interview
          ? {
              ...normalized.interview,
              storyArc: arc,
            }
          : normalized.interview,
        session: {
          ...normalized.session!,
          asyncJob: null,
          editedPageNumbers: [],
          generationStatus: "idle",
          generationProgress: {
            done: 0,
            total: 12,
            failed: 0,
            storyPolished: true,
          },
        },
      };

      const assembled = assemble28Pages(polishProjectLocally(base));
      const ready: KeepsakeProject = { ...assembled, currentStep: 5 };
      setArtistChatOpen(false);
      setProject(ready);
      void asyncGen.startGeneration(ready, metaMap);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [asyncGen.startGeneration]
  );

  const handleResumeProject = (draft: KeepsakeProject) => {
    setReturnToPreviewAfterAct(false);
    setSessionNotice(null);
    const resumed = normalizeResumedProject(draft);
    if (!isValidEmail(resumed.session?.email)) {
      const targetStep = toPostEmailStep(resumed.currentStep, 2);
      setPostEmailTargetStep(targetStep);
      setEmailPrefill("");
      setArtistChatOpen(false);
      setProject({ ...resumed, currentStep: 0 });
    } else {
      setProject(resumed);
    }
    if (shouldReconnectJob(resumed.session?.asyncJob)) {
      reconnectJobFnRef.current?.(resumed.session!.asyncJob!, resumed);
    }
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
      void asyncGen.syncNotifyEmail(email);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [asyncGen.syncNotifyEmail]
  );

  const handleCompleteEmailStep = useCallback(
    (email: string, _emailed: boolean, savedAt: string) => {
      const targetStep = postEmailTargetStep >= 2 ? postEmailTargetStep : 2;
      const shouldOpenChat =
        projectRef.current.creationMode === "chat" && targetStep === 2;
      setProject((prev) => {
        const normalized = ensureProjectSession(prev);
        const updated: KeepsakeProject = {
          ...normalized,
          currentStep: targetStep,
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
      if (shouldOpenChat) {
        setArtistChatOpen(true);
      }
      setEmailPrefill("");
      void asyncGen.syncNotifyEmail(email);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [postEmailTargetStep, asyncGen.syncNotifyEmail]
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
    if (project.session?.asyncJob || asyncGen.jobState.failedCount > 0) {
      void asyncGen.retryFailed();
    } else {
      void asyncGen.startGeneration(project, mediaMetaRef.current);
    }
    setProject((prev) => ({ ...prev, currentStep: 5 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, asyncGen.retryFailed, asyncGen.startGeneration, asyncGen.jobState.failedCount]);

  const handleUpdateCast = (patch: Partial<CastMetadata>) => {
    setProject((prev) => {
      const nextCast = { ...prev.cast, ...patch };
      const shouldSyncFrontMatter =
        prev.pages.length === 28 &&
        (patch.bookTitle !== undefined ||
          patch.subtitle !== undefined ||
          patch.dedicationNote !== undefined);
      const nextPages = shouldSyncFrontMatter
        ? prev.pages.map((p) => {
            if (p.pageNumber === 1) {
              return {
                ...p,
                headline: nextCast.bookTitle || p.headline,
                bodyText: nextCast.subtitle || p.bodyText,
              };
            }
            if (p.pageNumber === 3 && patch.dedicationNote !== undefined) {
              return {
                ...p,
                bodyText: patch.dedicationNote || p.bodyText,
              };
            }
            return p;
          })
        : prev.pages;
      return {
        ...prev,
        cast: nextCast,
        pages: nextPages,
      };
    });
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

  const computePreparedProject = (prev: KeepsakeProject): KeepsakeProject => {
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
  };

  const syncMemoryPhotosAndContinue = () => {
    if (!isValidEmail(project.session?.email)) {
      setPostEmailTargetStep(3);
      setArtistChatOpen(false);
      setProject((prev) => ({ ...prev, currentStep: 0 }));
      return;
    }
    const prepared = computePreparedProject(project);
    const base: KeepsakeProject = {
      ...prepared,
      coverAssetId: null,
      closingAssetId: null,
      acts: prepared.acts.map((a) => ({
        ...a,
        generatedHeroAssetId: null,
        generatedCompanionAssetId: null,
      })) as KeepsakeProject["acts"],
      session: {
        ...ensureProjectSession(prepared).session!,
        asyncJob: null,
        editedPageNumbers: [],
      },
    };
    const assembled = assemble28Pages(polishProjectLocally(base));
    const ready: KeepsakeProject = { ...assembled, currentStep: 5 };
    setReturnToPreviewAfterAct(false);
    setProject(ready);
    void asyncGen.startGeneration(ready, mediaMetaRef.current);
  };

  const handleUpdatePage = (
    pageNumber: number,
    patch: Partial<BookPageSpec>
  ) => {
    setProject((prev) => {
      const normalized = ensureProjectSession(prev);
      const edited = new Set(normalized.session!.editedPageNumbers ?? []);
      edited.add(pageNumber);
      return {
        ...normalized,
        pages: normalized.pages.map((p) =>
          p.pageNumber === pageNumber ? { ...p, ...patch } : p
        ),
        session: {
          ...normalized.session!,
          editedPageNumbers: Array.from(edited),
        },
      };
    });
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

  const mergeVisualDirective = (
    existing: string[] | undefined,
    addition?: string
  ): string[] => {
    const cleanAdd = addition?.trim();
    const list = [...(existing || [])];
    if (cleanAdd) list.push(cleanAdd);
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of list) {
      const clean = item.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    }
    return out;
  };

  const handleRegenerateSlotIllustration = async (
    pageNumber: number,
    slotId: string,
    options?: SlotEditOptions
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
      options?.customScenePrompt?.trim() ||
      slot.scenePrompt?.trim() ||
      page.kicker ||
      `Heartwarming family storybook illustration for "${project.cast.bookTitle}"`;

    const editInstruction = options?.editInstruction?.trim() || undefined;
    const nextDirectives = options?.saveAsGlobalDirective
      ? mergeVisualDirective(project.cast.visualDirectives, editInstruction)
      : project.cast.visualDirectives || [];

    const slotKey: AsyncSlotKey | undefined =
      slot.slotId === "cover" || slot.slotId === "closing-portrait"
        ? (slot.slotId as AsyncSlotKey)
        : /^act-[1-5]-(hero|companion)$/.test(slot.slotId)
          ? (slot.slotId as AsyncSlotKey)
          : slot.actNumber
            ? slot.slotId.endsWith("-hero")
              ? (`act-${slot.actNumber}-hero` as AsyncSlotKey)
              : (`act-${slot.actNumber}-companion` as AsyncSlotKey)
            : undefined;

    const slotRole: "cover" | "hero" | "companion" | "closing" =
      slotKey === "cover"
        ? "cover"
        : slotKey === "closing-portrait"
          ? "closing"
          : slotKey?.endsWith("-hero")
            ? "hero"
            : "companion";

    const avoidRepeatingScenes =
      !editInstruction && slotKey
        ? buildAvoidRepeatingScenesForSlot(
            buildSlotPlanForProject(project, mediaMeta).slots,
            {
              key: slotKey,
              actNumber: (slot.actNumber || 0) as 0 | 1 | 2 | 3 | 4 | 5,
              slotRole,
            }
          )
        : undefined;

    const res = await generateKeepsakeIllustration({
      scenePrompt: promptToUse,
      illustrationThemeId: project.cast.illustrationThemeId || "pixar_realistic",
      paletteThemeId: project.cast.themeId,
      mode: "page",
      actNumber: slot.actNumber || 0,
      slotKey,
      slotRole,
      avoidRepeatingScenes,
      label: slot.placeholderLabel || `Page ${pageNumber}`,
      chapterTitle: page.kicker || act?.chapterTitle,
      cast: project.cast,
      sourceAssetIds: sourceIds,
      styleAnchorAssetId:
        project.coverAssetId && project.coverAssetId.startsWith("gen-")
          ? project.coverAssetId
          : null,
      visualDirectives: nextDirectives,
      editInstruction,
      baseImageAssetId: editInstruction ? slot.assetId : null,
      baseImageFallbackUrl:
        editInstruction && slot.assetId
          ? resolveCloudSlotUrl(slot.assetId, slotKey)
          : null,
      customApiKey,
    });

    handleRegisterAsset(res.asset, res.previewUrl);

    const isCompanionSlot = Boolean(
      slot.actNumber &&
        (slotId.includes("companion") ||
          slotId.includes("secondary") ||
          slotId.includes("photo-"))
    );

    setProject((prev) => {
      const nextPages = prev.pages.map((p) => {
        if (p.pageNumber !== pageNumber) return p;
        if (isCompanionSlot && slot.actNumber) {
          const targetSlot =
            p.photoSlots.find((s) => s.slotId === slotId) || slot;
          return {
            ...p,
            template: "full_bleed_photo" as const,
            photoSlots: [
              {
                ...targetSlot,
                slotId: `act-${slot.actNumber}-companion`,
                assetId: res.asset.id,
                generatedAssetId: res.asset.id,
                scenePrompt: promptToUse,
                isGenerated: true,
              },
            ],
          };
        }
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

      const updatedDirectives = options?.saveAsGlobalDirective
        ? mergeVisualDirective(prev.cast.visualDirectives, editInstruction)
        : prev.cast.visualDirectives;

      return {
        ...prev,
        cast: {
          ...prev.cast,
          visualDirectives: updatedDirectives,
        },
        interview: prev.interview
          ? {
              ...prev.interview,
              extractedProfile: {
                ...prev.interview.extractedProfile,
                visualDirectives: updatedDirectives,
              },
            }
          : prev.interview,
        closingAssetId:
          pageNumber === 24 ? res.asset.id : prev.closingAssetId,
        closingScenePrompt:
          pageNumber === 24 ? promptToUse : prev.closingScenePrompt,
        acts: nextActs,
        pages: nextPages,
      };
    });
  };

  const handleRegenerateCoverIllustration = async (
    options?: SlotEditOptions
  ) => {
    const allUploadedIds = project.acts.flatMap((a) => a.photoIds);
    const coverSources =
      allUploadedIds.length >= 2
        ? [allUploadedIds[0], allUploadedIds[allUploadedIds.length - 1]]
        : allUploadedIds.slice(0, 2);

    const promptToUse =
      options?.customScenePrompt?.trim() ||
      project.coverScenePrompt?.trim() ||
      `Joyful keepsake cover for "${project.cast.bookTitle}"`;

    const editInstruction = options?.editInstruction?.trim() || undefined;
    const nextDirectives = options?.saveAsGlobalDirective
      ? mergeVisualDirective(project.cast.visualDirectives, editInstruction)
      : project.cast.visualDirectives || [];
    const avoidRepeatingScenes = !editInstruction
      ? buildAvoidRepeatingScenesForSlot(
          buildSlotPlanForProject(project, mediaMeta).slots,
          {
            key: "cover",
            actNumber: 0,
            slotRole: "cover",
          }
        )
      : undefined;

    const res = await generateKeepsakeIllustration({
      scenePrompt: promptToUse,
      illustrationThemeId: project.cast.illustrationThemeId || "pixar_realistic",
      paletteThemeId: project.cast.themeId,
      mode: "cover",
      actNumber: 0,
      slotKey: "cover",
      slotRole: "cover",
      avoidRepeatingScenes,
      label: `${project.cast.bookTitle} Cover`,
      cast: project.cast,
      sourceAssetIds: coverSources,
      visualDirectives: nextDirectives,
      editInstruction,
      baseImageAssetId: editInstruction ? project.coverAssetId : null,
      baseImageFallbackUrl:
        editInstruction && project.coverAssetId
          ? resolveCloudSlotUrl(project.coverAssetId, "cover")
          : null,
      customApiKey,
    });

    handleRegisterAsset(res.asset, res.previewUrl);
    setProject((prev) => {
      const updatedDirectives = options?.saveAsGlobalDirective
        ? mergeVisualDirective(prev.cast.visualDirectives, editInstruction)
        : prev.cast.visualDirectives;
      return {
        ...prev,
        cast: {
          ...prev.cast,
          visualDirectives: updatedDirectives,
        },
        interview: prev.interview
          ? {
              ...prev.interview,
              extractedProfile: {
                ...prev.interview.extractedProfile,
                visualDirectives: updatedDirectives,
              },
            }
          : prev.interview,
        coverAssetId: res.asset.id,
        coverScenePrompt: promptToUse,
      };
    });
  };

  const handleApplyVisualDirectiveGlobally = (
    directive: string,
    reillustrateNow: boolean
  ) => {
    const normalized = ensureProjectSession(project);
    const nextDirectives = mergeVisualDirective(
      normalized.cast.visualDirectives,
      directive
    );

    if (!reillustrateNow) {
      setProject((prev) => ({
        ...prev,
        cast: {
          ...prev.cast,
          visualDirectives: mergeVisualDirective(
            prev.cast.visualDirectives,
            directive
          ),
        },
        interview: prev.interview
          ? {
              ...prev.interview,
              extractedProfile: {
                ...prev.interview.extractedProfile,
                visualDirectives: mergeVisualDirective(
                  prev.interview.extractedProfile.visualDirectives,
                  directive
                ),
              },
            }
          : prev.interview,
      }));
      return;
    }

    const updated: KeepsakeProject = {
      ...normalized,
      cast: {
        ...normalized.cast,
        visualDirectives: nextDirectives,
      },
      interview: normalized.interview
        ? {
            ...normalized.interview,
            extractedProfile: {
              ...normalized.interview.extractedProfile,
              visualDirectives: nextDirectives,
            },
          }
        : normalized.interview,
      coverAssetId: null,
      closingAssetId: null,
      acts: normalized.acts.map((a) => ({
        ...a,
        generatedHeroAssetId: null,
        generatedCompanionAssetId: null,
      })) as KeepsakeProject["acts"],
      session: {
        ...normalized.session!,
        asyncJob: null,
        generationProgress: {
          done: 0,
          total: 12,
          failed: 0,
          storyPolished: true,
        },
      },
      currentStep: 5,
    };

    const rebuilt =
      updated.pages.length === 28 ? assemble28Pages(updated) : updated;
    setProject({ ...rebuilt, currentStep: 5 });
    void asyncGen.startGeneration(rebuilt, mediaMetaRef.current, {
      reillustrateAll: true,
    });
  };

  const handleApplyActEdit = (
    actNumber: 1 | 2 | 3 | 4 | 5,
    patch: Partial<ActInput>
  ) => {
    setProject((prev) => {
      const nextActs = prev.acts.map((a) =>
        a.actNumber === actNumber ? { ...a, ...patch } : a
      ) as KeepsakeProject["acts"];
      const updated = { ...prev, acts: nextActs };
      return reflowSingleActInPages(updated, actNumber);
    });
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
    const normalized = ensureProjectSession(project);
    const updated: KeepsakeProject = {
      ...normalized,
      cast: { ...normalized.cast, illustrationThemeId: newThemeId },
      coverAssetId: null,
      closingAssetId: null,
      acts: normalized.acts.map((a) => ({
        ...a,
        generatedHeroAssetId: null,
        generatedCompanionAssetId: null,
      })) as KeepsakeProject["acts"],
      session: { ...normalized.session!, asyncJob: null },
      currentStep: 5,
    };
    const rebuilt =
      updated.pages.length === 28
        ? assemble28Pages(updated)
        : updated;
    setProject({ ...rebuilt, currentStep: 5 });
    void asyncGen.startGeneration(rebuilt, mediaMetaRef.current, {
      reillustrateAll: true,
    });
  };

  const isAsyncRunning = Boolean(
    asyncGen.jobState &&
      (asyncGen.jobState.status === "queued" ||
        asyncGen.jobState.status === "polishing" ||
        asyncGen.jobState.status === "illustrating" ||
        asyncGen.jobState.status === "recovering")
  );

  const isHome = project.currentStep === 1;
  const isEmailStep = project.currentStep === 0;
  const hasValidEmail = isValidEmail(project.session?.email);
  const canCloseSessionModal = isHome || hasValidEmail;

  const activeBuilderIndex =
    project.currentStep === 0
      ? 1
      : project.creationMode === "chat"
        ? project.currentStep <= 3
          ? 2
          : project.currentStep <= 5
            ? 3
            : 4
        : project.currentStep === 2
          ? 2
          : project.currentStep === 3
            ? 3
            : project.currentStep <= 5
              ? 4
              : 5;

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
            setArtistChatOpen(false);
            setProject((p) => ({ ...p, currentStep: 1 }));
          }}
        >
          <span className="ks-brand-mark">
            <BookOpen size={18} />
          </span>
          <div>
            <strong>BookMagic</strong>
            <small className="bm-brand-sub">Personalized Illustrated Hardcovers</small>
          </div>
        </button>

        {isHome ? (
          <nav className="bm-home-nav" aria-label="Main navigation">
            <button
              type="button"
              className="bm-nav-link bm-desktop-only"
              onClick={() => scrollToHomeSection("mvp-editions")}
            >
              Our Books
            </button>
            <button
              type="button"
              className="bm-nav-link bm-desktop-only"
              onClick={() => scrollToHomeSection("how-it-works")}
            >
              How It Works
            </button>
            {onOpenLegacyBookshelf && (
              <button
                id="nav-my-books-btn"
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
            {(project.creationMode === "chat"
              ? CHAT_BUILDER_STEPS
              : BUILDER_STEPS
            ).map(({ id, label, targetStep }) => {
              const isCurrent = activeBuilderIndex === id;
              const isDone =
                activeBuilderIndex > id || (targetStep === 0 && hasValidEmail && !isCurrent);
              const canJump =
                targetStep === 0
                  ? true
                  : !hasValidEmail
                    ? false
                    : targetStep === 2
                      ? true
                      : targetStep === 3
                        ? project.currentStep >= 3 || project.pages.length === 28
                        : project.pages.length === 28 ||
                          (targetStep === 6 && project.currentStep === 6);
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
                      if (targetStep === 0) {
                        if (project.currentStep >= 2) {
                          setPostEmailTargetStep(
                            toPostEmailStep(project.currentStep, 2)
                          );
                        }
                        setArtistChatOpen(false);
                      } else if (targetStep === 6) {
                        setArtistChatOpen(false);
                      }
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
              id="header-start-book-btn"
              type="button"
              className="ks-btn ks-btn-primary ks-btn-xs"
              onClick={() => handleStartStoryChat()}
            >
              Start a Book
            </button>
          )}
          {!isHome && !isEmailStep && (
            <button
              type="button"
              className={`ks-btn ks-btn-xs bm-header-save-btn ${
                hasValidEmail ? "is-saved" : ""
              }`}
              title={
                project.session?.email
                  ? `Saved (${project.session.email}) — click to view link or change email`
                  : "Save progress or copy link"
              }
              onClick={() => setSessionModalOpen(true)}
            >
              {hasValidEmail ? (
                <>
                  <BookmarkCheck size={14} /> Saved
                </>
              ) : (
                <>
                  <Mail size={14} /> Save
                </>
              )}
            </button>
          )}
          {onOpenThemes && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-icon bm-desktop-only"
              title="Color Theme Studio"
              aria-label="Color Theme Studio"
              onClick={onOpenThemes}
            >
              <Palette size={15} />
            </button>
          )}
          <button
            id="keepsake-settings-btn"
            type="button"
            className="ks-btn ks-btn-ghost ks-btn-icon"
            title="Studio Settings"
            aria-label="Studio Settings"
            onClick={onOpenSettings}
          >
            <Settings size={15} />
          </button>
          {!isHome && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost ks-btn-icon"
              title="Start a new book"
              aria-label="Start a new book"
              onClick={() => {
                setReturnToPreviewAfterAct(false);
                setArtistChatOpen(false);
                setProject(createDefaultKeepsakeProject(project.occasion));
              }}
            >
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      </header>

      <main
        className={`ks-main ${
          artistChatOpen && !isHome && !isEmailStep && project.currentStep !== 6
            ? "has-floating-chat"
            : ""
        }`}
      >
        <KeepsakeErrorBoundary
          onReset={() => setProject((p) => ({ ...p, currentStep: 1 }))}
        >
        {project.currentStep === 0 && (
          <EmailStartStep
            project={project}
            initialEmail={emailPrefill}
            isResumingDraft={
              postEmailTargetStep > 2 ||
              project.pages.length > 0 ||
              (project.memoryPhotos?.length || 0) > 0 ||
              project.acts.some(
                (a) => a.photoIds.length > 0 || Boolean(a.rawTranscript.trim())
              )
            }
            onBack={() => {
              setReturnToPreviewAfterAct(false);
              setArtistChatOpen(false);
              setProject((p) => ({ ...p, currentStep: 1 }));
            }}
            onConfirmEmail={handleCompleteEmailStep}
          />
        )}

        {project.currentStep === 1 && (
          <OccasionStep
            savedProjects={savedProjects}
            sessionNotice={sessionNotice}
            onDismissSessionNotice={() => setSessionNotice(null)}
            onStartStoryChat={handleStartStoryChat}
            onSelectOccasion={handleSelectOccasion}
            onResumeProject={handleResumeProject}
            onDeleteProject={handleDeleteDraft}
          />
        )}

        {project.currentStep === 2 &&
          (project.creationMode === "chat" ? (
            <StoryInterviewStep
              project={project}
              mediaMeta={mediaMeta}
              previewUrls={previewUrls}
              artistChatOpen={artistChatOpen}
              isBuildingArc={isBuildingArc}
              arcError={arcError}
              uploadProgress={uploadProgress}
              onUpdateInterview={handleUpdateInterview}
              onUpdateCast={handleUpdateCast}
              onAddMemoryPhotos={handleAddMemoryPhotos}
              onRemoveMemoryPhoto={handleRemoveMemoryPhoto}
              onBuildStoryArc={handleBuildStoryArc}
              onApproveStoryArcAndIllustrate={handleApproveStoryArcAndIllustrate}
              onOpenArtistChat={() => setArtistChatOpen(true)}
              onSwitchToForm={() => handleSwitchCreationMode("form")}
              onBackHome={() => {
                setArtistChatOpen(false);
                setProject((p) => ({ ...p, currentStep: 1 }));
              }}
            />
          ) : (
            <CastSetupStep
              project={project}
              whisperStatus={whisper.status}
              whisperProgress={whisper.downloadProgress}
              onUpdateCast={handleUpdateCast}
              onOpenArtistChat={() => setArtistChatOpen(true)}
              onBack={() => {
                setPostEmailTargetStep(2);
                setProject((p) => ({ ...p, currentStep: 0 }));
              }}
              onContinue={() => {
                if (!isValidEmail(project.session?.email)) {
                  setPostEmailTargetStep(3);
                  setProject((p) => ({ ...p, currentStep: 0 }));
                  return;
                }
                setProject((p) => ({ ...p, currentStep: 3, activeAct: 1 }));
              }}
            />
          ))}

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
            jobState={asyncGen.jobState}
            getFallbackSlotUrl={resolveCloudSlotUrl}
            onBrowsePreview={() => setProject((p) => ({ ...p, currentStep: 5 }))}
            onRetryFailed={(onlyKeys) => void asyncGen.retryFailed(onlyKeys)}
            onStartMissing={() =>
              void asyncGen.startGeneration(project, mediaMetaRef.current)
            }
            onSaveSessionEmail={handleSaveSessionEmail}
            onDismissEmailPrompt={handleDismissEmailPrompt}
            onPauseAndExit={handlePauseAndExit}
          />
        )}

        {project.currentStep === 5 && (
          <SpreadPreviewStep
            project={project}
            mediaMeta={mediaMeta}
            previewUrls={previewUrls}
            aiConnected={aiConnected || Boolean(customApiKey?.trim())}
            artistChatOpen={artistChatOpen}
            onOpenArtistChat={() => setArtistChatOpen(true)}
            onActiveSpreadChange={setActiveSpreadContext}
            onUpdatePage={handleUpdatePage}
            onQuickFillSlot={handleQuickFillSlot}
            onRegenerateSlot={handleRegenerateSlotIllustration}
            onRegenerateCover={handleRegenerateCoverIllustration}
            onToggleSlotOriginal={handleToggleSlotOriginal}
            onReillustrateWithTheme={handleReillustrateWithTheme}
            onResumeMissingIllustrations={handleResumeMissingIllustrations}
            asyncJobState={asyncGen.jobState}
            onOpenIllustrationStudio={() =>
              setProject((p) => ({ ...p, currentStep: 4 }))
            }
            onRetryFailedSlots={() => void asyncGen.retryFailed()}
            getFallbackSlotUrl={resolveCloudSlotUrl}
            onImageLoadError={handleImageLoadError}
            onOpenSaveModal={() => setSessionModalOpen(true)}
            onDismissAsyncBanner={asyncGen.dismissBanner}
            onJumpToActForPhotos={handleJumpToActForPhotos}
            onUpdateFocalPoint={handleUpdateFocalPoint}
            onOpenSettings={onOpenSettings}
            onBackToActs={() => {
              setReturnToPreviewAfterAct(false);
              setProject((p) => ({ ...p, currentStep: 3 }));
            }}
            onContinueToExport={() => {
              setArtistChatOpen(false);
              setProject((p) => ({ ...p, currentStep: 6 }));
            }}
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
          onClick={() => {
            if (canCloseSessionModal) setSessionModalOpen(false);
          }}
        >
          <div
            className="ks-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ks-card-head" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Save Your Book Progress</h3>
              {canCloseSessionModal && (
                <button
                  type="button"
                  className="bm-icon-btn"
                  aria-label="Close save dialog"
                  onClick={() => setSessionModalOpen(false)}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <SessionSaveCard
              project={project}
              variant="modal"
              onEmailSaved={handleSaveSessionEmail}
            />
          </div>
        </div>
      )}

      {project.currentStep !== 0 && (
        <FloatingArtistChat
          isOpen={artistChatOpen}
          onOpen={() => setArtistChatOpen(true)}
          onMinimize={() => setArtistChatOpen(false)}
          project={project}
          mediaMeta={mediaMeta}
          previewUrls={previewUrls}
          aiConnected={aiConnected || Boolean(customApiKey?.trim())}
          customApiKey={customApiKey}
          isAsyncRunning={isAsyncRunning}
          isBuildingArc={isBuildingArc}
          activeSpread={activeSpreadContext}
          onOpenSettings={onOpenSettings}
          onConfirmSessionEmail={handleSaveSessionEmail}
          onNavigateToStep={handleNavigateToStep}
          onUpdateInterview={handleUpdateInterview}
          onAddMemoryPhotos={handleAddMemoryPhotos}
          onBuildStoryArc={handleBuildStoryArc}
          onIllustrateFromOutline={handleApproveStoryArcAndIllustrate}
          onEditCover={handleRegenerateCoverIllustration}
          onEditSlot={handleRegenerateSlotIllustration}
          onApplyVisualDirectiveGlobally={handleApplyVisualDirectiveGlobally}
          onUpdatePage={handleUpdatePage}
          onApplyActEdit={handleApplyActEdit}
          onUpdateCast={handleUpdateCast}
          onReillustrateWithTheme={handleReillustrateWithTheme}
        />
      )}
    </div>
  );
};
