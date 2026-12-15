"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { generateKeepsakeIllustration } from "@/lib/keepsakeIllustrator";
import { polishProjectLocally } from "@/lib/keepsakePaginator";
import {
  getAssetBase64ForAi,
  ingestGeneratedIllustrationBlob,
} from "@/lib/keepsakeStorage";
import {
  AsyncJobReference,
  KeepsakeProject,
  KeepsakeSessionInfo,
  LocalMediaAsset,
  ensureProjectSession,
  getIllustrationTheme,
  isValidEmail,
} from "@/lib/keepsakeTypes";
import {
  ALL_ASYNC_SLOT_KEYS,
  AsyncBookJobPublicSnapshot,
  AsyncBookJobStatus,
  AsyncJobPhotoRef,
  AsyncSlotKey,
  AsyncSlotRecord,
  AsyncSlotStatus,
  PolishedStoryResult,
  buildAvoidRepeatingScenesForSlot,
  buildSlotPlanForProject,
} from "@/lib/jobTypes";

export interface AsyncJobUiSlot {
  key: AsyncSlotKey;
  label: string;
  actNumber: 0 | 1 | 2 | 3 | 4 | 5;
  status: AsyncSlotStatus;
  assetId?: string;
  previewUrl?: string;
  model?: string;
  usedSafeFallback?: boolean;
  error?: string;
}

export interface AsyncJobUiState {
  active: boolean;
  bannerDismissed: boolean;
  mode: "server_workflow" | "client_parallel";
  jobId?: string;
  accessToken?: string;
  status: AsyncBookJobStatus | "idle";
  stageMessage: string;
  slots: AsyncJobUiSlot[];
  doneCount: number;
  failedCount: number;
  generatingCount: number;
  progressPct: number;
  elapsedSec: number;
  storyPolished: boolean;
  warningNote: string | null;
}

interface UseAsyncBookGeneratorOptions {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  aiConnected: boolean;
  customApiKey?: string;
  onRegisterAsset: (asset: LocalMediaAsset, previewUrl: string) => void;
  onAttachJobReference: (
    jobRef: AsyncJobReference | null,
    progress: NonNullable<KeepsakeSessionInfo["generationProgress"]>,
    genStatus: NonNullable<KeepsakeSessionInfo["generationStatus"]>
  ) => void;
  onApplyPolishedStory: (polished: PolishedStoryResult) => void;
  onApplyGeneratedSlot: (
    slotKey: AsyncSlotKey,
    asset: LocalMediaAsset,
    previewUrl: string,
    usedSafeFallback?: boolean
  ) => void;
  onMarkJobIngestedSlot: (slotKey: AsyncSlotKey) => void;
  onFinalizeSessionStatus: (
    status: AsyncBookJobStatus,
    done: number,
    failed: number
  ) => void;
}

function isRunningJobStatus(status: AsyncBookJobStatus | "idle"): boolean {
  return (
    status === "queued" ||
    status === "polishing" ||
    status === "illustrating" ||
    status === "recovering"
  );
}

function computeProgressPct(
  status: AsyncBookJobStatus | "idle",
  doneCount: number,
  generatingCount: number,
  storyPolished: boolean
): number {
  if (status === "completed") return 100;
  if (status === "partial" || status === "failed") {
    return Math.max(12, Math.round((doneCount / 12) * 100));
  }
  if (status === "queued") return 5;
  if (status === "polishing" && !storyPolished) return 10;
  const base = 14 + Math.round((doneCount / 12) * 82);
  const bonus = generatingCount > 0 ? Math.min(4, generatingCount) : 0;
  return Math.min(98, base + bonus);
}

function formatStageMessage(
  status: AsyncBookJobStatus | "idle",
  themeName: string,
  doneCount: number,
  failedCount: number,
  generatingCount: number
): string {
  switch (status) {
    case "queued":
      return `Getting your ${themeName} studio ready...`;
    case "polishing":
      return `Writing your personalized ${themeName} story...`;
    case "illustrating":
      return `Illustrating ${doneCount} of 12 pages${
        generatingCount > 0 ? ` (${generatingCount} painting now)` : ""
      } — feel free to browse & edit now!`;
    case "recovering":
      return `Finishing remaining illustrations (${doneCount} of 12 ready)...`;
    case "completed":
      return `All 12 ${themeName} illustrations are ready!`;
    case "partial":
      return `${doneCount} of 12 illustrations ready (${failedCount} using your original photo — tap Retry anytime).`;
    case "failed":
      return "Couldn't finish illustrations right now — tap Retry to try again.";
    default:
      return "";
  }
}

function getSlotExistingAssetId(
  project: KeepsakeProject,
  key: AsyncSlotKey
): string | undefined {
  if (key === "cover") {
    return project.coverAssetId?.startsWith("gen-")
      ? project.coverAssetId
      : undefined;
  }
  if (key === "closing-portrait") {
    return project.closingAssetId?.startsWith("gen-")
      ? project.closingAssetId
      : undefined;
  }
  const m = /^act-([1-5])-(hero|companion)$/.exec(key);
  if (!m) return undefined;
  const act = project.acts[Number(m[1]) - 1];
  const candidate =
    m[2] === "hero"
      ? act?.generatedHeroAssetId
      : act?.generatedCompanionAssetId;
  return candidate?.startsWith("gen-") ? candidate : undefined;
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let index = 0;
  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (index < items.length) {
        const current = items[index++];
        await worker(current);
      }
    }
  );
  await Promise.all(runners);
}

function buildUiSlotsFromRecords(
  records: AsyncSlotRecord[],
  project: KeepsakeProject,
  previewUrls: Record<string, string>
): AsyncJobUiSlot[] {
  return records.map((r) => {
    const existingAssetId = getSlotExistingAssetId(project, r.key);
    return {
      key: r.key,
      label: r.label,
      actNumber: r.actNumber,
      status: r.status,
      assetId: existingAssetId,
      previewUrl: existingAssetId ? previewUrls[existingAssetId] : undefined,
      model: r.model,
      usedSafeFallback: r.usedSafeFallback,
      error: r.error,
    };
  });
}

export function useAsyncBookGenerator(options: UseAsyncBookGeneratorOptions) {
  const {
    project,
    mediaMeta,
    previewUrls,
    aiConnected,
    customApiKey,
    onRegisterAsset,
    onAttachJobReference,
    onApplyPolishedStory,
    onApplyGeneratedSlot,
    onMarkJobIngestedSlot,
    onFinalizeSessionStatus,
  } = options;

  const [jobState, setJobState] = useState<AsyncJobUiState>({
    active: false,
    bannerDismissed: false,
    mode: "server_workflow",
    status: "idle",
    stageMessage: "",
    slots: [],
    doneCount: 0,
    failedCount: 0,
    generatingCount: 0,
    progressPct: 0,
    elapsedSec: 0,
    storyPolished: false,
    warningNote: null,
  });

  const projectRef = useRef(project);
  const mediaMetaRef = useRef(mediaMeta);
  const previewUrlsRef = useRef(previewUrls);
  const onRegisterAssetRef = useRef(onRegisterAsset);
  const onAttachJobReferenceRef = useRef(onAttachJobReference);
  const onApplyPolishedStoryRef = useRef(onApplyPolishedStory);
  const onApplyGeneratedSlotRef = useRef(onApplyGeneratedSlot);
  const onMarkJobIngestedSlotRef = useRef(onMarkJobIngestedSlot);
  const onFinalizeSessionStatusRef = useRef(onFinalizeSessionStatus);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);
  useEffect(() => {
    mediaMetaRef.current = mediaMeta;
  }, [mediaMeta]);
  useEffect(() => {
    previewUrlsRef.current = previewUrls;
  }, [previewUrls]);
  useEffect(() => {
    onRegisterAssetRef.current = onRegisterAsset;
  }, [onRegisterAsset]);
  useEffect(() => {
    onAttachJobReferenceRef.current = onAttachJobReference;
  }, [onAttachJobReference]);
  useEffect(() => {
    onApplyPolishedStoryRef.current = onApplyPolishedStory;
  }, [onApplyPolishedStory]);
  useEffect(() => {
    onApplyGeneratedSlotRef.current = onApplyGeneratedSlot;
  }, [onApplyGeneratedSlot]);
  useEffect(() => {
    onMarkJobIngestedSlotRef.current = onMarkJobIngestedSlot;
  }, [onMarkJobIngestedSlot]);
  useEffect(() => {
    onFinalizeSessionStatusRef.current = onFinalizeSessionStatus;
  }, [onFinalizeSessionStatus]);

  const activeRunIdRef = useRef(0);
  const fallbackAbortRef = useRef<AbortController | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const visibilityCleanupRef = useRef<(() => void) | null>(null);
  const startedAtMsRef = useRef<number | null>(null);
  const ingestedSlotVersionsRef = useRef<Map<string, string>>(new Map());
  const preExistingSlotsRef = useRef<Set<string>>(new Set());
  const terminalGracePollsRef = useRef(0);
  const inFlightIngestRef = useRef<Set<string>>(new Set());
  const polishedAppliedJobRef = useRef<string | null>(null);
  const finalizedJobRef = useRef<string | null>(null);

  const stopTimersAndAbort = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    visibilityCleanupRef.current?.();
    visibilityCleanupRef.current = null;
    fallbackAbortRef.current?.abort();
    fallbackAbortRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stopTimersAndAbort();
    };
  }, [stopTimersAndAbort]);

  // 1-second timer only while job is actively running
  const running = isRunningJobStatus(jobState.status);
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      const origin = startedAtMsRef.current ?? Date.now();
      setJobState((prev) => ({
        ...prev,
        elapsedSec: Math.max(0, Math.floor((Date.now() - origin) / 1000)),
      }));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  const ingestServerSlotAsset = useCallback(
    async (
      jobId: string,
      slot: AsyncSlotRecord,
      illustrationThemeId: KeepsakeProject["cast"]["illustrationThemeId"],
      runId: number,
      allowCloudFallbackOnFetchError: boolean
    ) => {
      if (!slot.assetUrl) return;
      const slotVersion = slot.updatedAt || slot.assetUrl || "done";
      if (
        preExistingSlotsRef.current.has(slot.key) ||
        ingestedSlotVersionsRef.current.get(slot.key) === slotVersion ||
        inFlightIngestRef.current.has(slot.key)
      ) {
        return;
      }

      inFlightIngestRef.current.add(slot.key);
      try {
        let fetchedBlob: Blob | null = null;
        const retryDelays = [800, 1800];

        for (let attempt = 0; attempt < 3; attempt++) {
          if (runId !== activeRunIdRef.current) return;
          try {
            const res = await fetch(slot.assetUrl, { cache: "no-store" });
            if (res.ok) {
              const candidate = await res.blob();
              if (candidate && candidate.size > 0) {
                fetchedBlob = candidate;
                break;
              }
            }
          } catch {
            // Retry transiently
          }
          if (attempt < retryDelays.length) {
            await new Promise((r) => window.setTimeout(r, retryDelays[attempt]));
          }
        }

        if (runId !== activeRunIdRef.current) return;

        let asset: LocalMediaAsset;
        let previewUrl: string;

        if (fetchedBlob) {
          const ingested = await ingestGeneratedIllustrationBlob(
            fetchedBlob,
            slot.actNumber,
            {
              label: slot.label,
              illustrationThemeId,
              sourceAssetIds: slot.sourceAssetIds,
              scenePrompt: slot.scenePrompt,
              remoteAssetUrl: slot.assetUrl,
            }
          );
          asset = ingested.asset;
          previewUrl = ingested.previewUrl;
        } else if (allowCloudFallbackOnFetchError) {
          const safeBase =
            slot.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") || slot.key;
          asset = {
            id: `gen-${jobId}-${slot.key}`,
            actNumber: slot.actNumber,
            fileName: `${safeBase}.jpg`,
            width: 1024,
            height: 1024,
            aspectRatio: 1,
            dpiAtFullBleed: 180,
            focalPoint: { x: 0.5, y: 0.5 },
            caption: slot.label,
            createdAt: new Date().toISOString(),
            kind: "generated",
            illustrationThemeId,
            sourceAssetIds: slot.sourceAssetIds || [],
            scenePrompt: slot.scenePrompt || "",
            remoteAssetUrl: slot.assetUrl,
          };
          previewUrl = slot.assetUrl;
        } else {
          // Leave un-ingested so the next poll cycle retries downloading
          return;
        }

        if (runId !== activeRunIdRef.current) return;

        ingestedSlotVersionsRef.current.set(slot.key, slotVersion);
        preExistingSlotsRef.current.delete(slot.key);
        onRegisterAssetRef.current(asset, previewUrl);
        onApplyGeneratedSlotRef.current(
          slot.key,
          asset,
          previewUrl,
          slot.usedSafeFallback
        );
        onMarkJobIngestedSlotRef.current(slot.key);

        setJobState((prev) => {
          if (prev.jobId !== jobId) return prev;
          return {
            ...prev,
            slots: prev.slots.map((s) =>
              s.key === slot.key
                ? {
                    ...s,
                    status: "done",
                    assetId: asset.id,
                    previewUrl,
                    model: slot.model,
                    usedSafeFallback: slot.usedSafeFallback,
                    error: undefined,
                  }
                : s
            ),
          };
        });
      } catch (err) {
        console.warn(`[BookMagic] Failed to ingest asset ${slot.key}:`, err);
      } finally {
        inFlightIngestRef.current.delete(slot.key);
      }
    },
    []
  );

  const pollServerJobLoop = useCallback(
    (jobId: string, accessToken: string, runId: number) => {
      const executePoll = async () => {
        if (runId !== activeRunIdRef.current) return;
        if (pollTimerRef.current !== null) {
          window.clearTimeout(pollTimerRef.current);
          pollTimerRef.current = null;
        }

        try {
          const url = `/api/jobs/${encodeURIComponent(
            jobId
          )}?token=${encodeURIComponent(accessToken)}`;
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) {
            if (res.status === 404 || res.status === 403) {
              setJobState((prev) => ({
                ...prev,
                status: "failed",
                stageMessage: "Background session expired or unauthorized.",
                warningNote:
                  "This background job is no longer available on the server — tap Retry to start fresh.",
              }));
              return;
            }
            throw new Error(`Status check failed (HTTP ${res.status})`);
          }

          const snapshot = (await res.json()) as AsyncBookJobPublicSnapshot;
          if (runId !== activeRunIdRef.current) return;

          if (
            snapshot.polishedStory &&
            polishedAppliedJobRef.current !== jobId
          ) {
            polishedAppliedJobRef.current = jobId;
            onApplyPolishedStoryRef.current(snapshot.polishedStory);
          }

          const themeName = getIllustrationTheme(
            snapshot.cast.illustrationThemeId
          ).name;

          setJobState((prev) => {
            const currentProj = projectRef.current;
            const currentUrls = previewUrlsRef.current;
            const uiSlots: AsyncJobUiSlot[] = snapshot.slots.map((r) => {
              const prevSlot = prev.slots.find((ps) => ps.key === r.key);
              const existingAssetId =
                prevSlot?.assetId || getSlotExistingAssetId(currentProj, r.key);
              const isDone = r.status === "done";
              return {
                key: r.key,
                label: r.label,
                actNumber: r.actNumber,
                status: r.status,
                assetId: isDone ? existingAssetId : undefined,
                previewUrl: isDone
                  ? prevSlot?.previewUrl ||
                    (existingAssetId ? currentUrls[existingAssetId] : undefined) ||
                    r.assetUrl
                  : undefined,
                model: r.model,
                usedSafeFallback: r.usedSafeFallback,
                error: r.error,
              };
            });

            const origin = startedAtMsRef.current ?? Date.now();
            return {
              ...prev,
              active: true,
              mode: "server_workflow",
              jobId,
              accessToken,
              status: snapshot.status,
              stageMessage: formatStageMessage(
                snapshot.status,
                themeName,
                snapshot.doneCount,
                snapshot.failedCount,
                snapshot.generatingCount
              ),
              slots: uiSlots,
              doneCount: snapshot.doneCount,
              failedCount: snapshot.failedCount,
              generatingCount: snapshot.generatingCount,
              progressPct: computeProgressPct(
                snapshot.status,
                snapshot.doneCount,
                snapshot.generatingCount,
                snapshot.storyPolished
              ),
              elapsedSec: Math.max(0, Math.floor((Date.now() - origin) / 1000)),
              storyPolished: snapshot.storyPolished,
              warningNote: snapshot.fatalError || prev.warningNote,
            };
          });

          const isTerminal =
            snapshot.status === "completed" ||
            snapshot.status === "partial" ||
            snapshot.status === "failed";

          if (isTerminal) {
            terminalGracePollsRef.current += 1;
          } else {
            terminalGracePollsRef.current = 0;
          }

          const needsIngest = (s: AsyncSlotRecord) => {
            if (s.status !== "done" || !s.assetUrl) return false;
            if (preExistingSlotsRef.current.has(s.key)) return false;
            const ver = s.updatedAt || s.assetUrl || "done";
            return ingestedSlotVersionsRef.current.get(s.key) !== ver;
          };

          const toIngest = snapshot.slots.filter(needsIngest);
          if (toIngest.length > 0) {
            const allowFallback =
              isTerminal && terminalGracePollsRef.current >= 5;
            await runWithConcurrency(toIngest, 2, (slot) =>
              ingestServerSlotAsset(
                jobId,
                slot,
                snapshot.cast.illustrationThemeId,
                runId,
                allowFallback
              )
            );
          }

          if (runId !== activeRunIdRef.current) return;

          const stillMissingDone = snapshot.slots.some(needsIngest);
          if (
            isTerminal &&
            (!stillMissingDone || terminalGracePollsRef.current >= 5)
          ) {
            visibilityCleanupRef.current?.();
            visibilityCleanupRef.current = null;
            const finalKey = `${jobId}:${snapshot.status}:${snapshot.doneCount}:${snapshot.failedCount}`;
            if (finalizedJobRef.current !== finalKey) {
              finalizedJobRef.current = finalKey;
              onFinalizeSessionStatusRef.current(
                snapshot.status,
                snapshot.doneCount,
                snapshot.failedCount
              );
            }
            return;
          }
        } catch {
          // Transient poll failure — keep trying gracefully
        }

        if (runId !== activeRunIdRef.current) return;
        const delayMs =
          typeof document !== "undefined" && document.hidden ? 10_000 : 3_500;
        pollTimerRef.current = window.setTimeout(executePoll, delayMs);
      };

      const onVisibilityChange = () => {
        if (
          runId !== activeRunIdRef.current ||
          (typeof document !== "undefined" && document.hidden)
        ) {
          return;
        }
        executePoll();
      };

      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisibilityChange, {
          once: false,
        });
        visibilityCleanupRef.current = () => {
          document.removeEventListener(
            "visibilitychange",
            onVisibilityChange
          );
        };
      }

      executePoll();
    },
    [ingestServerSlotAsset]
  );

  const runClientParallelFallback = useCallback(
    async (
      targetProject: KeepsakeProject,
      targetMeta: Record<string, LocalMediaAsset>,
      plan: ReturnType<typeof buildSlotPlanForProject>,
      runId: number,
      onlyKeys?: AsyncSlotKey[]
    ) => {
      const controller = new AbortController();
      fallbackAbortRef.current = controller;
      const signal = controller.signal;
      const isStale = () => signal.aborted || runId !== activeRunIdRef.current;

      const theme = getIllustrationTheme(targetProject.cast.illustrationThemeId);
      const base64Cache = new Map<
        string,
        { base64: string; mimeType: string } | null
      >();

      let uiSlots = buildUiSlotsFromRecords(
        plan.slots,
        targetProject,
        previewUrlsRef.current
      );
      if (onlyKeys) {
        const keySet = new Set(onlyKeys);
        uiSlots = uiSlots.map((s) =>
          keySet.has(s.key)
            ? { ...s, status: "pending", error: undefined }
            : s
        );
      }

      const updateJobProgress = (
        status: AsyncBookJobStatus,
        storyPolishedFlag: boolean,
        warningNote: string | null = null
      ) => {
        const doneCount = uiSlots.filter((s) => s.status === "done").length;
        const failedCount = uiSlots.filter((s) => s.status === "failed").length;
        const generatingCount = uiSlots.filter(
          (s) => s.status === "generating" || s.status === "retrying"
        ).length;

        setJobState((prev) => ({
          ...prev,
          active: true,
          mode: "client_parallel",
          status,
          stageMessage: formatStageMessage(
            status,
            theme.name,
            doneCount,
            failedCount,
            generatingCount
          ),
          slots: [...uiSlots],
          doneCount,
          failedCount,
          generatingCount,
          progressPct: computeProgressPct(
            status,
            doneCount,
            generatingCount,
            storyPolishedFlag
          ),
          storyPolished: storyPolishedFlag,
          warningNote,
        }));
      };

      const alreadyPolished = Boolean(
        targetProject.session?.generationProgress?.storyPolished
      );
      let workingPlanSlots = [...plan.slots];
      let storyPolishedFlag = alreadyPolished;

      // 1. Optional AI story polish
      if (!alreadyPolished && !onlyKeys) {
        updateJobProgress("polishing", false);
        try {
          const polishActsPayload = await Promise.all(
            plan.polishActs.map(async (a) => {
              const samplePhoto = a.sampleAssetId
                ? await getAssetBase64ForAi(a.sampleAssetId, 384).catch(
                    () => null
                  )
                : null;
              return { ...a, samplePhoto };
            })
          );

          if (!isStale()) {
            const pCtrl = new AbortController();
            const onAbort = () => pCtrl.abort();
            signal.addEventListener("abort", onAbort, { once: true });
            const pTimer = window.setTimeout(() => pCtrl.abort(), 45_000);
            try {
              const res = await fetch("/api/polish-story", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: pCtrl.signal,
                body: JSON.stringify({
                  occasion: targetProject.occasion,
                  cast: targetProject.cast,
                  tripStops: plan.tripStops,
                  tripDateRange: plan.tripDateRange,
                  apiKey: customApiKey?.trim() || undefined,
                  acts: polishActsPayload,
                }),
              });
              if (res.ok) {
                const polished = (await res.json()) as PolishedStoryResult;
                if (Array.isArray(polished?.acts) && polished.acts.length === 5) {
                  storyPolishedFlag = true;
                  onApplyPolishedStoryRef.current(polished);
                  workingPlanSlots = workingPlanSlots.map((slot) => {
                    if (slot.key === "cover" && polished.coverScenePrompt) {
                      return { ...slot, scenePrompt: polished.coverScenePrompt };
                    }
                    if (
                      slot.key === "closing-portrait" &&
                      polished.closingScenePrompt
                    ) {
                      return { ...slot, scenePrompt: polished.closingScenePrompt };
                    }
                    const m = polished.acts.find(
                      (x) => x.actNumber === slot.actNumber
                    );
                    if (m) {
                      return {
                        ...slot,
                        chapterTitle: m.chapterTitle || slot.chapterTitle,
                        scenePrompt:
                          slot.slotRole === "hero"
                            ? m.heroScenePrompt || slot.scenePrompt
                            : m.companionScenePrompt || slot.scenePrompt,
                      };
                    }
                    return slot;
                  });
                }
              }
            } finally {
              window.clearTimeout(pTimer);
              signal.removeEventListener("abort", onAbort);
            }
          }
        } catch {
          // Local fallback beats are already shown in Preview
        }
      }

      if (isStale()) return;
      storyPolishedFlag = true;
      updateJobProgress("illustrating", true);

      let coverAnchorId: string | null =
        targetProject.coverAssetId?.startsWith("gen-")
          ? targetProject.coverAssetId
          : null;
      let fatalBillingErr: string | null = null;

      const executeSlot = async (
        slotRecord: AsyncSlotRecord,
        recoveryPass: boolean
      ) => {
        if (isStale()) return;
        uiSlots = uiSlots.map((s) =>
          s.key === slotRecord.key
            ? {
                ...s,
                status: recoveryPass ? "retrying" : "generating",
                error: undefined,
              }
            : s
        );
        updateJobProgress(
          recoveryPass ? "recovering" : "illustrating",
          true,
          fatalBillingErr
        );

        try {
          const avoidRepeatingScenes = buildAvoidRepeatingScenesForSlot(
            workingPlanSlots,
            slotRecord
          );
          const res = await generateKeepsakeIllustration({
            scenePrompt: slotRecord.scenePrompt,
            illustrationThemeId: theme.id,
            paletteThemeId: targetProject.cast.themeId,
            mode: slotRecord.mode,
            actNumber: slotRecord.actNumber,
            slotKey: slotRecord.key,
            slotRole: slotRecord.slotRole,
            avoidRepeatingScenes,
            label: slotRecord.label,
            chapterTitle: slotRecord.chapterTitle,
            locationContext: slotRecord.locationContext,
            timeOfDay: slotRecord.timeOfDay,
            cast: targetProject.cast,
            sourceAssetIds: slotRecord.sourceAssetIds,
            styleAnchorAssetId:
              slotRecord.mode === "page" ? coverAnchorId : null,
            visualDirectives: targetProject.cast.visualDirectives,
            customApiKey,
            base64Cache,
            signal,
            timeoutMs: 95_000,
            recoveryPass,
          });
          if (isStale()) return;
          if (slotRecord.key === "cover") {
            coverAnchorId = res.asset.id;
          }
          onRegisterAssetRef.current(res.asset, res.previewUrl);
          onApplyGeneratedSlotRef.current(
            slotRecord.key,
            res.asset,
            res.previewUrl,
            res.usedSafeFallback
          );
          uiSlots = uiSlots.map((s) =>
            s.key === slotRecord.key
              ? {
                  ...s,
                  status: "done",
                  assetId: res.asset.id,
                  previewUrl: res.previewUrl,
                  model: res.model,
                  usedSafeFallback: res.usedSafeFallback,
                  error: undefined,
                }
              : s
          );
          updateJobProgress(
            recoveryPass ? "recovering" : "illustrating",
            true
          );
        } catch (err) {
          if (isStale()) return;
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes("Free Tier") ||
            msg.includes("FreeTier") ||
            msg.includes("MISSING_API_KEY") ||
            msg.includes("No Gemini API key") ||
            msg.includes("need an API key") ||
            msg.includes("not configured")
          ) {
            fatalBillingErr = msg;
          }
          uiSlots = uiSlots.map((s) =>
            s.key === slotRecord.key
              ? { ...s, status: "failed", error: msg }
              : s
          );
          updateJobProgress(
            recoveryPass ? "recovering" : "illustrating",
            true,
            fatalBillingErr
          );
        }
      };

      const onlySet = onlyKeys ? new Set(onlyKeys) : null;
      const pendingRecords = workingPlanSlots.filter((r) =>
        onlySet
          ? onlySet.has(r.key)
          : uiSlots.find((u) => u.key === r.key)?.status !== "done"
      );

      // Run 4-way parallel waves immediately so Cover + interior start together
      for (let i = 0; i < pendingRecords.length; i += 4) {
        if (isStale() || fatalBillingErr) break;
        const wave = pendingRecords.slice(i, i + 4);
        await Promise.all(wave.map((rec) => executeSlot(rec, false)));
      }

      if (!isStale() && !fatalBillingErr) {
        const failedRecords = workingPlanSlots.filter(
          (r) => uiSlots.find((u) => u.key === r.key)?.status === "failed"
        );
        if (failedRecords.length > 0) {
          updateJobProgress("recovering", true);
          await new Promise((r) => window.setTimeout(r, 3000));
          for (let i = 0; i < failedRecords.length; i += 4) {
            if (isStale() || fatalBillingErr) break;
            const wave = failedRecords.slice(i, i + 4);
            await Promise.all(wave.map((rec) => executeSlot(rec, true)));
          }
        }
      }

      if (isStale()) return;
      const doneCount = uiSlots.filter((s) => s.status === "done").length;
      const failedCount = uiSlots.length - doneCount;
      const finalStatus: AsyncBookJobStatus = fatalBillingErr
        ? "failed"
        : doneCount === 0
          ? "failed"
          : failedCount === 0
            ? "completed"
            : "partial";

      updateJobProgress(
        finalStatus,
        true,
        fatalBillingErr ||
          (failedCount > 0
            ? `${failedCount} page${
                failedCount === 1 ? "" : "s"
              } kept your original photo — tap Retry anytime.`
            : null)
      );
      onFinalizeSessionStatusRef.current(finalStatus, doneCount, failedCount);
    },
    [customApiKey]
  );

  const startGeneration = useCallback(
    async (
      targetProject: KeepsakeProject,
      targetMeta: Record<string, LocalMediaAsset>,
      genOptions?: { reillustrateAll?: boolean }
    ) => {
      stopTimersAndAbort();
      const runId = ++activeRunIdRef.current;
      const normalized = ensureProjectSession(targetProject);
      const sessionCode = normalized.session!.sessionCode;
      const theme = getIllustrationTheme(normalized.cast.illustrationThemeId);

      startedAtMsRef.current = Date.now();
      ingestedSlotVersionsRef.current = new Map();
      preExistingSlotsRef.current = new Set();
      terminalGracePollsRef.current = 0;
      inFlightIngestRef.current = new Set();
      polishedAppliedJobRef.current = null;
      finalizedJobRef.current = null;

      if (!isValidEmail(normalized.session?.email)) {
        const earlyPlan = buildSlotPlanForProject(normalized, targetMeta, genOptions);
        const earlyUiSlots = buildUiSlotsFromRecords(
          earlyPlan.slots,
          normalized,
          previewUrlsRef.current
        );
        setJobState({
          active: true,
          bannerDismissed: false,
          mode: "server_workflow",
          status: "failed",
          stageMessage: "Email address required to generate your book.",
          slots: earlyUiSlots,
          doneCount: earlyUiSlots.filter((s) => s.status === "done").length,
          failedCount: earlyUiSlots.filter((s) => s.status !== "done").length,
          generatingCount: 0,
          progressPct: 0,
          elapsedSec: 0,
          storyPolished: false,
          warningNote:
            "A valid email address is required before generating illustrations.",
        });
        return;
      }

      const plan = buildSlotPlanForProject(normalized, targetMeta, genOptions);
      const pendingSlots = plan.slots.filter((s) => s.status !== "done");

      if (pendingSlots.length === 0) {
        const doneUiSlots = buildUiSlotsFromRecords(
          plan.slots,
          normalized,
          previewUrlsRef.current
        );
        setJobState({
          active: false,
          bannerDismissed: false,
          mode: "server_workflow",
          status: "completed",
          stageMessage: formatStageMessage("completed", theme.name, 12, 0, 0),
          slots: doneUiSlots,
          doneCount: 12,
          failedCount: 0,
          generatingCount: 0,
          progressPct: 100,
          elapsedSec: 0,
          storyPolished: true,
          warningNote: null,
        });
        return;
      }

      if (!aiConnected && !customApiKey?.trim()) {
        const uiSlots = buildUiSlotsFromRecords(
          plan.slots,
          normalized,
          previewUrlsRef.current
        );
        setJobState({
          active: true,
          bannerDismissed: false,
          mode: "client_parallel",
          status: "partial",
          stageMessage: "Preview ready with your story and photos.",
          slots: uiSlots,
          doneCount: 12 - pendingSlots.length,
          failedCount: 0,
          generatingCount: 0,
          progressPct: Math.round(((12 - pendingSlots.length) / 12) * 100),
          elapsedSec: 0,
          storyPolished: true,
          warningNote:
            "Open Settings to add a studio key for custom illustrations.",
        });
        return;
      }

      const useServerWorkflow = aiConnected && !customApiKey?.trim();
      const initialUiSlots = buildUiSlotsFromRecords(
        plan.slots,
        normalized,
        previewUrlsRef.current
      );

      setJobState({
        active: true,
        bannerDismissed: false,
        mode: useServerWorkflow ? "server_workflow" : "client_parallel",
        status: "queued",
        stageMessage: formatStageMessage(
          "queued",
          theme.name,
          12 - pendingSlots.length,
          0,
          0
        ),
        slots: initialUiSlots,
        doneCount: 12 - pendingSlots.length,
        failedCount: 0,
        generatingCount: 0,
        progressPct: 5,
        elapsedSec: 0,
        storyPolished: false,
        warningNote: null,
      });

      if (!useServerWorkflow) {
        runClientParallelFallback(normalized, targetMeta, plan, runId);
        return;
      }

      try {
        // Prepare compact 512px JPEGs for upload, shrinking to 384px (>2.0 MB) and 300px (>2.5 MB)
        const photosByAssetId: Record<string, AsyncJobPhotoRef> = {};
        let totalBase64Bytes = 0;

        await Promise.all(
          plan.uploadAssetIds.map(async (id) => {
            const p = await getAssetBase64ForAi(id, 512).catch(() => null);
            if (p) {
              photosByAssetId[id] = p;
              totalBase64Bytes += p.base64.length;
            }
          })
        );

        if (totalBase64Bytes > 2_000_000) {
          let nextBytes = 0;
          await Promise.all(
            Object.keys(photosByAssetId).map(async (id) => {
              const smaller = await getAssetBase64ForAi(id, 384).catch(
                () => null
              );
              if (smaller) photosByAssetId[id] = smaller;
              nextBytes += photosByAssetId[id]?.base64.length || 0;
            })
          );
          totalBase64Bytes = nextBytes;
        }

        if (totalBase64Bytes > 2_500_000) {
          await Promise.all(
            Object.keys(photosByAssetId).map(async (id) => {
              const tiny = await getAssetBase64ForAi(id, 300).catch(
                () => null
              );
              if (tiny) photosByAssetId[id] = tiny;
            })
          );
        }

        if (runId !== activeRunIdRef.current) return;

        const resumeBaseUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}${window.location.pathname}`
            : undefined;

        const res = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: normalized.id,
            sessionCode,
            occasion: normalized.occasion,
            cast: normalized.cast,
            tripStops: plan.tripStops,
            tripDateRange: plan.tripDateRange,
            actsSnapshot: plan.actsSnapshot,
            storyPolished: Boolean(
              normalized.session?.generationProgress?.storyPolished
            ),
            slots: plan.slots,
            refs: {
              photosByAssetId,
              polishActs: plan.polishActs,
            },
            notifyEmail: normalized.session?.email,
            resumeBaseUrl,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (runId !== activeRunIdRef.current) return;

        if (res.status === 400 && data?.code === "EMAIL_REQUIRED") {
          setJobState((prev) => ({
            ...prev,
            status: "failed",
            stageMessage: "Email address required to generate your book.",
            warningNote:
              data?.error ||
              "A valid email address is required to generate your book.",
          }));
          onFinalizeSessionStatusRef.current(
            "failed",
            12 - pendingSlots.length,
            pendingSlots.length
          );
          return;
        }

        if (res.status === 401) {
          setJobState((prev) => ({
            ...prev,
            status: "failed",
            stageMessage: "Studio key needed for custom illustrations.",
            warningNote:
              data?.error ||
              "Open Settings to add a studio key, then tap Retry.",
          }));
          onFinalizeSessionStatusRef.current(
            "failed",
            12 - pendingSlots.length,
            pendingSlots.length
          );
          return;
        }

        if (!res.ok || !data?.jobId || !data?.accessToken) {
          throw new Error(
            data?.error || `Background workflow start failed (HTTP ${res.status})`
          );
        }

        const preDoneKeys = plan.slots
          .filter((s) => s.status === "done")
          .map((s) => s.key);
        preExistingSlotsRef.current = new Set(preDoneKeys);

        const jobRef: AsyncJobReference = {
          jobId: data.jobId,
          accessToken: data.accessToken,
          runId: data.runId,
          mode: "server_workflow",
          startedAt: new Date().toISOString(),
          status: "queued",
          ingestedSlots: preDoneKeys,
        };

        onAttachJobReferenceRef.current(
          jobRef,
          {
            done: preDoneKeys.length,
            total: 12,
            failed: 0,
            storyPolished: false,
          },
          "queued"
        );

        pollServerJobLoop(data.jobId, data.accessToken, runId);
      } catch (err) {
        if (runId !== activeRunIdRef.current) return;
        console.warn(
          "[BookMagic] Falling back to client 4-way parallel studio:",
          err
        );
        setJobState((prev) => ({
          ...prev,
          mode: "client_parallel",
        }));
        runClientParallelFallback(normalized, targetMeta, plan, runId);
      }
    },
    [
      aiConnected,
      customApiKey,
      pollServerJobLoop,
      runClientParallelFallback,
      stopTimersAndAbort,
    ]
  );

  const reconnectJob = useCallback(
    (jobRef: AsyncJobReference, targetProject: KeepsakeProject) => {
      if (!jobRef.jobId || !jobRef.accessToken) return;
      stopTimersAndAbort();
      const runId = ++activeRunIdRef.current;

      startedAtMsRef.current = Date.parse(jobRef.startedAt) || Date.now();
      ingestedSlotVersionsRef.current = new Map();
      terminalGracePollsRef.current = 0;
      preExistingSlotsRef.current = new Set(
        (jobRef.ingestedSlots || []).filter((k) =>
          Boolean(getSlotExistingAssetId(targetProject, k as AsyncSlotKey))
        )
      );
      inFlightIngestRef.current = new Set();
      polishedAppliedJobRef.current = null;
      finalizedJobRef.current = null;

      const plan = buildSlotPlanForProject(targetProject, mediaMetaRef.current);
      const initialUiSlots = buildUiSlotsFromRecords(
        plan.slots,
        targetProject,
        previewUrlsRef.current
      );
      const themeName = getIllustrationTheme(
        targetProject.cast.illustrationThemeId
      ).name;
      const done = initialUiSlots.filter((s) => s.status === "done").length;

      setJobState({
        active: true,
        bannerDismissed: false,
        mode: "server_workflow",
        jobId: jobRef.jobId,
        accessToken: jobRef.accessToken,
        status: jobRef.status,
        stageMessage: formatStageMessage(jobRef.status, themeName, done, 0, 0),
        slots: initialUiSlots,
        doneCount: done,
        failedCount: 0,
        generatingCount: 0,
        progressPct: computeProgressPct(jobRef.status, done, 0, true),
        elapsedSec: Math.max(
          0,
          Math.floor((Date.now() - startedAtMsRef.current) / 1000)
        ),
        storyPolished: true,
        warningNote: null,
      });

      pollServerJobLoop(jobRef.jobId, jobRef.accessToken, runId);
    },
    [pollServerJobLoop, stopTimersAndAbort]
  );

  const retryFailed = useCallback(
    async (onlyKeys?: AsyncSlotKey[]) => {
      const currentProj = ensureProjectSession(projectRef.current);
      const asyncJob = currentProj.session?.asyncJob;
      const targetKeys =
        onlyKeys && onlyKeys.length > 0
          ? onlyKeys
          : (jobState.slots
              .filter((s) => s.status !== "done")
              .map((s) => s.key) as AsyncSlotKey[]);

      const keysToRetry =
        targetKeys.length > 0
          ? targetKeys
          : (ALL_ASYNC_SLOT_KEYS.filter(
              (k) => !getSlotExistingAssetId(currentProj, k)
            ) as AsyncSlotKey[]);

      if (keysToRetry.length === 0) return;

      if (
        asyncJob?.mode === "server_workflow" &&
        asyncJob.jobId &&
        asyncJob.accessToken &&
        !customApiKey?.trim()
      ) {
        stopTimersAndAbort();
        const runId = ++activeRunIdRef.current;
        startedAtMsRef.current = Date.now();
        terminalGracePollsRef.current = 0;
        keysToRetry.forEach((k) => {
          ingestedSlotVersionsRef.current.delete(k);
          preExistingSlotsRef.current.delete(k);
        });
        finalizedJobRef.current = null;

        setJobState((prev) => ({
          ...prev,
          active: true,
          bannerDismissed: false,
          status: "illustrating",
          warningNote: null,
          slots: prev.slots.map((s) =>
            keysToRetry.includes(s.key)
              ? {
                  ...s,
                  status: "pending",
                  error: undefined,
                  assetId: undefined,
                  previewUrl: undefined,
                }
              : s
          ),
        }));

        try {
          const res = await fetch(
            `/api/jobs/${encodeURIComponent(asyncJob.jobId)}/retry?token=${encodeURIComponent(
              asyncJob.accessToken
            )}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ slotKeys: keysToRetry }),
            }
          );
          if (res.ok) {
            pollServerJobLoop(asyncJob.jobId, asyncJob.accessToken, runId);
            return;
          }
          if (res.status === 401) {
            setJobState((prev) => ({
              ...prev,
              status: "failed",
              warningNote:
                "Open Settings to add a studio key, then tap Retry.",
            }));
            return;
          }
        } catch {
          // Fall through to client fallback retry
        }
      }

      // Client fallback retry for just the missing/failed slots
      stopTimersAndAbort();
      const runId = ++activeRunIdRef.current;
      startedAtMsRef.current = Date.now();
      const plan = buildSlotPlanForProject(currentProj, mediaMetaRef.current);
      runClientParallelFallback(
        currentProj,
        mediaMetaRef.current,
        plan,
        runId,
        keysToRetry
      );
    },
    [
      customApiKey,
      jobState.slots,
      pollServerJobLoop,
      runClientParallelFallback,
      stopTimersAndAbort,
    ]
  );

  const syncNotifyEmail = useCallback(
    async (email: string, resumeBaseUrl?: string) => {
      const asyncJob = projectRef.current.session?.asyncJob;
      if (!asyncJob?.jobId || !asyncJob.accessToken) return;
      try {
        await fetch(
          `/api/jobs/${encodeURIComponent(asyncJob.jobId)}?token=${encodeURIComponent(
            asyncJob.accessToken
          )}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              notifyEmail: email,
              resumeBaseUrl:
                resumeBaseUrl ||
                (typeof window !== "undefined"
                  ? `${window.location.origin}${window.location.pathname}`
                  : undefined),
            }),
          }
        );
      } catch {
        // Non-blocking sync
      }
    },
    []
  );

  const dismissBanner = useCallback(() => {
    setJobState((prev) => ({ ...prev, bannerDismissed: true }));
  }, []);

  return {
    jobState,
    startGeneration,
    reconnectJob,
    retryFailed,
    syncNotifyEmail,
    dismissBanner,
  };
}
