"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
  Palette,
  PauseCircle,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { generateKeepsakeIllustration } from "@/lib/keepsakeIllustrator";
import {
  assemble28Pages,
  getActSeedText,
  polishProjectLocally,
} from "@/lib/keepsakePaginator";
import {
  getAssetBase64ForAi,
  saveKeepsakeProject,
} from "@/lib/keepsakeStorage";
import {
  KeepsakeProject,
  LocalMediaAsset,
  ensureProjectSession,
  getIllustrationTheme,
  getOccasionSpec,
} from "@/lib/keepsakeTypes";
import {
  formatTripDateRange,
  getTimeOfDayLabel,
  summarizeTripStops,
} from "@/lib/photoMetadata";
import { SessionSaveCard } from "./SessionSaveCard";

interface StoryAssemblyStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  aiConnected: boolean;
  customApiKey?: string;
  onRegisterAsset: (asset: LocalMediaAsset, previewUrl: string) => void;
  onCheckpoint: (partialProject: KeepsakeProject) => void;
  onSaveSessionEmail: (email: string, emailed: boolean, savedAt: string) => void;
  onDismissEmailPrompt: () => void;
  onPauseAndExit?: () => void;
  onComplete: (assembled: KeepsakeProject, usedAi: boolean) => void;
}

type SlotState = "pending" | "generating" | "done" | "failed";

interface SlotStatusItem {
  key: string;
  label: string;
  state: SlotState;
  assetId?: string;
  previewUrl?: string;
  error?: string;
}

interface IllustrationJob {
  key: string;
  label: string;
  actNumber: 0 | 1 | 2 | 3 | 4 | 5;
  slot: "hero" | "companion" | "closing";
  chapterTitle: string;
  scenePrompt: string;
  locationContext?: string;
  timeOfDay?: string;
  sourceAssetIds: string[];
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === "AbortError"
    : err instanceof Error && err.name === "AbortError";
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function buildInitialSlotList(
  working: KeepsakeProject,
  urls: Record<string, string>
): SlotStatusItem[] {
  const list: SlotStatusItem[] = [];
  const coverId =
    working.coverAssetId && working.coverAssetId.startsWith("gen-")
      ? working.coverAssetId
      : undefined;
  list.push({
    key: "cover",
    label: "Cover",
    state: coverId ? "done" : "pending",
    assetId: coverId,
    previewUrl: coverId ? urls[coverId] : undefined,
  });

  for (const act of working.acts) {
    const heroId =
      act.generatedHeroAssetId && act.generatedHeroAssetId.startsWith("gen-")
        ? act.generatedHeroAssetId
        : undefined;
    list.push({
      key: `act-${act.actNumber}-hero`,
      label: `Act ${act.actNumber} Hero`,
      state: heroId ? "done" : "pending",
      assetId: heroId,
      previewUrl: heroId ? urls[heroId] : undefined,
    });

    const compId =
      act.generatedCompanionAssetId &&
      act.generatedCompanionAssetId.startsWith("gen-")
        ? act.generatedCompanionAssetId
        : undefined;
    list.push({
      key: `act-${act.actNumber}-companion`,
      label: `Act ${act.actNumber} Scene 2`,
      state: compId ? "done" : "pending",
      assetId: compId,
      previewUrl: compId ? urls[compId] : undefined,
    });
  }

  const closingId =
    working.closingAssetId && working.closingAssetId.startsWith("gen-")
      ? working.closingAssetId
      : undefined;
  list.push({
    key: "closing-portrait",
    label: "Closing Portrait",
    state: closingId ? "done" : "pending",
    assetId: closingId,
    previewUrl: closingId ? urls[closingId] : undefined,
  });

  return list;
}

export const StoryAssemblyStep: React.FC<StoryAssemblyStepProps> = ({
  project,
  mediaMeta,
  previewUrls,
  aiConnected,
  customApiKey,
  onRegisterAsset,
  onCheckpoint,
  onSaveSessionEmail,
  onDismissEmailPrompt,
  onPauseAndExit,
  onComplete,
}) => {
  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const [stage, setStage] = useState<
    "polishing" | "illustrating" | "paginating" | "done"
  >("polishing");
  const [statusMessage, setStatusMessage] = useState(
    aiConnected
      ? `Analyzing your photo timeline & GPS places, then weaving your ${artTheme.name} story...`
      : "Weaving your 5 acts into print-ready keepsake prose on-device..."
  );
  const [slots, setSlots] = useState<SlotStatusItem[]>(() =>
    buildInitialSlotList(project, previewUrls)
  );
  const [warningNote, setWarningNote] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [secondsSinceProgress, setSecondsSinceProgress] = useState(0);
  const [retryTick, setRetryTick] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  // Refs to avoid re-running generation effect when parent updates mediaMeta / previewUrls / project
  const mediaMetaRef = useRef(mediaMeta);
  const previewUrlsRef = useRef(previewUrls);
  const onRegisterAssetRef = useRef(onRegisterAsset);
  const onCheckpointRef = useRef(onCheckpoint);
  const onCompleteRef = useRef(onComplete);
  const onPauseAndExitRef = useRef(onPauseAndExit);
  const projectSnapshotRef = useRef(project);
  const workingRef = useRef<KeepsakeProject>(ensureProjectSession(project));
  const abortControllerRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);
  const lastProgressAtRef = useRef<number>(0);
  const usedAiRef = useRef(false);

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
    onCheckpointRef.current = onCheckpoint;
  }, [onCheckpoint]);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    onPauseAndExitRef.current = onPauseAndExit;
  }, [onPauseAndExit]);
  useEffect(() => {
    projectSnapshotRef.current = project;
  }, [project]);

  // 1-second timer for live elapsed counter and slow-generation detection
  useEffect(() => {
    const startedAt = Date.now();
    lastProgressAtRef.current = startedAt;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setElapsedSec(Math.floor((now - startedAt) / 1000));
      setSecondsSinceProgress(
        Math.floor((now - lastProgressAtRef.current) / 1000)
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [retryTick]);

  // Main generation effect — NEVER depends on mediaMeta or project so registering assets never self-cancels
  useEffect(() => {
    const runId = ++runIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const signal = controller.signal;

    const isStale = () => signal.aborted || runId !== runIdRef.current;

    const persistCheckpoint = (
      working: KeepsakeProject,
      genStatus: NonNullable<KeepsakeProject["session"]>["generationStatus"],
      storyPolished: boolean,
      slotList: SlotStatusItem[]
    ) => {
      const latestSession = projectSnapshotRef.current.session;
      const done = slotList.filter((s) => s.state === "done").length;
      const failed = slotList.filter((s) => s.state === "failed").length;
      const nextProj: KeepsakeProject = ensureProjectSession({
        ...working,
        session: {
          ...(latestSession || working.session!),
          generationStatus: genStatus,
          generationProgress: {
            done,
            total: 12,
            failed,
            storyPolished,
          },
        },
      });
      workingRef.current = nextProj;
      onCheckpointRef.current(nextProj);
      saveKeepsakeProject(nextProj).catch(() => {});
    };

    const run = async () => {
      const baseProject = ensureProjectSession(projectSnapshotRef.current);
      const spec = getOccasionSpec(baseProject.occasion);
      const selectedTheme = getIllustrationTheme(
        baseProject.cast.illustrationThemeId
      );
      const currentMeta = mediaMetaRef.current;
      const currentUrls = previewUrlsRef.current;

      let working: KeepsakeProject = {
        ...baseProject,
        acts: baseProject.acts.map((a) => ({ ...a })) as KeepsakeProject["acts"],
      };
      workingRef.current = working;

      let slotList = buildInitialSlotList(working, currentUrls);
      setSlots(slotList);
      setWarningNote(null);

      const updateSlot = (
        key: string,
        patch: Partial<SlotStatusItem>,
        markProgress = false
      ) => {
        slotList = slotList.map((s) =>
          s.key === key ? { ...s, ...patch } : s
        );
        if (markProgress) {
          lastProgressAtRef.current = Date.now();
          setSecondsSinceProgress(0);
        }
        setSlots([...slotList]);
        return slotList;
      };

      // Map captions by assetId for rich per-photo context
      const captionByAssetId = new Map<string, string>();
      for (const mem of working.memoryPhotos || []) {
        if (mem.assetId && mem.caption.trim()) {
          captionByAssetId.set(mem.assetId, mem.caption.trim());
        }
      }

      const tripStops = summarizeTripStops(
        working.memoryPhotos || [],
        currentMeta
      );
      const tripDateRange = formatTripDateRange(
        (working.memoryPhotos || []).map((m) => currentMeta[m.assetId]?.capturedAt)
      );

      // Check if story was already polished on a prior attempt of this session
      const alreadyPolished = Boolean(
        working.session?.generationProgress?.storyPolished &&
          working.acts.every(
            (a) => a.polishedBeat1.trim() && a.polishedBeat2.trim()
          )
      );

      let storyPolished = alreadyPolished;
      usedAiRef.current = alreadyPolished;

      // 1. Story polish + vivid scene prompt generation (skip if already polished on resume)
      if (!alreadyPolished && (aiConnected || customApiKey?.trim())) {
        setStage("polishing");
        setStatusMessage(
          `Analyzing your photo timeline & GPS places, then weaving your ${selectedTheme.name} story...`
        );
        persistCheckpoint(working, "polishing", false, slotList);

        try {
          const actsPayload = await Promise.all(
            working.acts.map(async (a, idx) => {
              const photoSignals = a.photoIds.slice(0, 6).map((pid) => {
                const m = currentMeta[pid];
                return {
                  capturedAt: m?.capturedAt || null,
                  timeOfDay: getTimeOfDayLabel(m?.capturedAt),
                  locationName: m?.locationName || null,
                  gps: m?.gps || null,
                  caption: captionByAssetId.get(pid) || "",
                };
              });

              const repPhotoId = a.photoIds[0];
              const samplePhoto = repPhotoId
                ? await getAssetBase64ForAi(repPhotoId, 384).catch(() => null)
                : null;

              return {
                actNumber: a.actNumber,
                title: a.chapterTitle || spec.acts[idx].title,
                seedText: getActSeedText(a, spec.acts[idx]),
                selectedChips: a.selectedChips,
                locationSummary: a.locationSummary || "",
                dateSummary: a.dateSummary || "",
                photoSignals,
                samplePhoto,
              };
            })
          );

          if (isStale()) return;

          const polishController = new AbortController();
          const onRunAbort = () => polishController.abort();
          signal.addEventListener("abort", onRunAbort, { once: true });
          const polishTimeout = window.setTimeout(
            () => polishController.abort(),
            45_000
          );

          try {
            const res = await fetch("/api/polish-story", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: polishController.signal,
              body: JSON.stringify({
                occasion: working.occasion,
                cast: working.cast,
                tripStops,
                tripDateRange,
                apiKey: customApiKey || undefined,
                acts: actsPayload,
              }),
            });

            if (res.ok) {
              const data = await res.json();
              if (Array.isArray(data.acts) && data.acts.length === 5) {
                usedAiRef.current = true;
                storyPolished = true;
                const nextActs = working.acts.map((act, idx) => {
                  const match =
                    data.acts.find(
                      (x: { actNumber: number }) => x.actNumber === act.actNumber
                    ) || data.acts[idx];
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

                working = {
                  ...working,
                  coverScenePrompt:
                    data.coverScenePrompt || working.coverScenePrompt,
                  closingScenePrompt:
                    data.closingScenePrompt || working.closingScenePrompt,
                  cast: {
                    ...working.cast,
                    dedicationNote:
                      working.cast.dedicationNote.trim() ||
                      data.dedicationNote ||
                      "",
                  },
                  acts: nextActs,
                };
              }
            }
          } finally {
            window.clearTimeout(polishTimeout);
            signal.removeEventListener("abort", onRunAbort);
          }
        } catch {
          if (isStale()) return;
          // Graceful fallback to local deterministic polish
        }
      }

      if (isStale()) return;

      // Fill any missing beats or scene prompts deterministically
      working = polishProjectLocally(working);
      storyPolished = true;
      lastProgressAtRef.current = Date.now();
      setSecondsSinceProgress(0);
      persistCheckpoint(working, "illustrating", storyPolished, slotList);

      // 2. Generate custom themed illustrations (only missing slots, resuming cleanly)
      const canIllustrate = aiConnected || Boolean(customApiKey?.trim());
      if (canIllustrate) {
        setStage("illustrating");

        const base64Cache = new Map<
          string,
          { base64: string; mimeType: string } | null
        >();
        const allUploadedIds = working.acts.flatMap((a) => a.photoIds);

        const coverInspirationIds =
          allUploadedIds.length >= 2
            ? [allUploadedIds[0], allUploadedIds[allUploadedIds.length - 1]]
            : allUploadedIds.slice(0, 2);

        let coverAnchorId: string | null =
          working.coverAssetId && working.coverAssetId.startsWith("gen-")
            ? working.coverAssetId
            : null;
        let fatalAuthOrBillingError: string | null = null;

        // 2a. Cover illustration (run first if not yet generated)
        if (!coverAnchorId) {
          updateSlot("cover", { state: "generating" });
          setStatusMessage(
            `Painting your custom ${selectedTheme.name} cover illustration inspired by your photos...`
          );

          try {
            const coverRes = await generateKeepsakeIllustration({
              scenePrompt:
                working.coverScenePrompt ||
                `Joyful keepsake cover for "${working.cast.bookTitle}"`,
              illustrationThemeId: selectedTheme.id,
              paletteThemeId: working.cast.themeId,
              mode: "cover",
              actNumber: 0,
              label: `${working.cast.bookTitle} Cover`,
              locationContext:
                tripStops.length > 0
                  ? tripStops.join(" / ")
                  : working.cast.tripDestination,
              cast: working.cast,
              sourceAssetIds: coverInspirationIds,
              customApiKey,
              base64Cache,
              signal,
              timeoutMs: 65_000,
            });
            if (isStale()) return;
            coverAnchorId = coverRes.asset.id;
            working = { ...working, coverAssetId: coverRes.asset.id };
            onRegisterAssetRef.current(coverRes.asset, coverRes.previewUrl);
            const updated = updateSlot(
              "cover",
              {
                state: "done",
                assetId: coverRes.asset.id,
                previewUrl: coverRes.previewUrl,
              },
              true
            );
            persistCheckpoint(working, "illustrating", storyPolished, updated);
          } catch (err) {
            if (isStale() || isAbortError(err)) return;
            const msg = err instanceof Error ? err.message : String(err);
            if (
              msg.includes("Free Tier") ||
              msg.includes("FreeTier") ||
              msg.includes("MISSING_API_KEY") ||
              msg.includes("No Gemini API key")
            ) {
              fatalAuthOrBillingError = msg;
            }
            const updated = updateSlot(
              "cover",
              { state: "failed", error: msg },
              true
            );
            persistCheckpoint(working, "illustrating", storyPolished, updated);
          }
        }

        if (fatalAuthOrBillingError) {
          if (!isStale()) {
            setWarningNote(fatalAuthOrBillingError);
          }
        } else if (!isStale()) {
          // 2b. Build pending interior jobs (skipping any slots already painted in this session)
          const pendingJobs: IllustrationJob[] = [];

          working.acts.forEach((act, idx) => {
            const actSpec = spec.acts[idx];
            const actPhotos = act.photoIds || [];
            const heroSources =
              actPhotos.length > 0
                ? actPhotos.slice(0, 2)
                : allUploadedIds.slice(0, 2);
            const companionSources =
              actPhotos.length >= 2
                ? actPhotos.slice(
                    Math.max(1, Math.floor(actPhotos.length / 2)),
                    Math.max(1, Math.floor(actPhotos.length / 2)) + 2
                  )
                : actPhotos.length === 1
                  ? actPhotos
                  : allUploadedIds.slice(-2);

            const heroMeta = heroSources[0]
              ? currentMeta[heroSources[0]]
              : null;
            const compMeta = companionSources[0]
              ? currentMeta[companionSources[0]]
              : heroMeta;

            if (
              !(
                act.generatedHeroAssetId &&
                act.generatedHeroAssetId.startsWith("gen-")
              )
            ) {
              pendingJobs.push({
                key: `act-${act.actNumber}-hero`,
                label: `Act ${act.actNumber} Hero`,
                actNumber: act.actNumber,
                slot: "hero",
                chapterTitle: act.chapterTitle || actSpec.title,
                scenePrompt: act.heroScenePrompt || act.polishedBeat1,
                locationContext:
                  heroMeta?.locationName ||
                  act.locationSummary ||
                  working.cast.tripDestination,
                timeOfDay: getTimeOfDayLabel(heroMeta?.capturedAt),
                sourceAssetIds: heroSources,
              });
            }

            if (
              !(
                act.generatedCompanionAssetId &&
                act.generatedCompanionAssetId.startsWith("gen-")
              )
            ) {
              pendingJobs.push({
                key: `act-${act.actNumber}-companion`,
                label: `Act ${act.actNumber} Scene 2`,
                actNumber: act.actNumber,
                slot: "companion",
                chapterTitle: act.chapterTitle || actSpec.title,
                scenePrompt: act.companionScenePrompt || act.polishedBeat2,
                locationContext:
                  compMeta?.locationName ||
                  act.locationSummary ||
                  working.cast.tripDestination,
                timeOfDay: getTimeOfDayLabel(compMeta?.capturedAt),
                sourceAssetIds: companionSources,
              });
            }
          });

          if (
            !(working.closingAssetId && working.closingAssetId.startsWith("gen-"))
          ) {
            const lastPhotoMeta =
              allUploadedIds.length > 0
                ? currentMeta[allUploadedIds[allUploadedIds.length - 1]]
                : null;

            pendingJobs.push({
              key: "closing-portrait",
              label: "Closing Portrait",
              actNumber: 0,
              slot: "closing",
              chapterTitle: "Closing Family Portrait",
              scenePrompt:
                working.closingScenePrompt ||
                "Tender closing family portrait at golden hour",
              locationContext:
                lastPhotoMeta?.locationName ||
                tripStops[tripStops.length - 1] ||
                working.cast.tripDestination,
              timeOfDay: "golden hour",
              sourceAssetIds: allUploadedIds.slice(-2),
            });
          }

          // Dynamic 2-worker pool so one slow request never stalls the rest
          let cursor = 0;
          const activeLabels = new Set<string>();

          const syncActiveMessage = () => {
            if (activeLabels.size === 0) return;
            const list = Array.from(activeLabels);
            setStatusMessage(
              `Painting ${selectedTheme.name}: ${list.join(" & ")}...`
            );
          };

          const runWorker = async () => {
            while (cursor < pendingJobs.length && !isStale()) {
              const job = pendingJobs[cursor++];
              if (!job) break;

              activeLabels.add(job.label);
              updateSlot(job.key, { state: "generating" });
              syncActiveMessage();

              try {
                const res = await generateKeepsakeIllustration({
                  scenePrompt: job.scenePrompt,
                  illustrationThemeId: selectedTheme.id,
                  paletteThemeId: working.cast.themeId,
                  mode: "page",
                  actNumber: job.actNumber,
                  label: job.label,
                  chapterTitle: job.chapterTitle,
                  locationContext: job.locationContext,
                  timeOfDay: job.timeOfDay,
                  cast: working.cast,
                  sourceAssetIds: job.sourceAssetIds,
                  styleAnchorAssetId: coverAnchorId,
                  customApiKey,
                  base64Cache,
                  signal,
                  timeoutMs: 65_000,
                });

                if (isStale()) return;
                onRegisterAssetRef.current(res.asset, res.previewUrl);

                if (job.slot === "closing") {
                  working = { ...working, closingAssetId: res.asset.id };
                } else if (job.actNumber >= 1 && job.actNumber <= 5) {
                  const nextActs = working.acts.map((a) => {
                    if (a.actNumber !== job.actNumber) return a;
                    return job.slot === "hero"
                      ? { ...a, generatedHeroAssetId: res.asset.id }
                      : { ...a, generatedCompanionAssetId: res.asset.id };
                  }) as KeepsakeProject["acts"];
                  working = { ...working, acts: nextActs };
                }

                const updated = updateSlot(
                  job.key,
                  {
                    state: "done",
                    assetId: res.asset.id,
                    previewUrl: res.previewUrl,
                  },
                  true
                );
                persistCheckpoint(working, "illustrating", storyPolished, updated);
              } catch (err) {
                if (isStale() || isAbortError(err)) return;
                const msg = err instanceof Error ? err.message : String(err);
                console.warn(
                  `[BookMagic Keepsake] Illustration ${job.key} failed:`,
                  msg
                );
                const updated = updateSlot(
                  job.key,
                  { state: "failed", error: msg },
                  true
                );
                persistCheckpoint(working, "illustrating", storyPolished, updated);
              } finally {
                activeLabels.delete(job.label);
                syncActiveMessage();
              }
            }
          };

          if (pendingJobs.length > 0) {
            const workerCount = Math.min(2, pendingJobs.length);
            await Promise.all(
              Array.from({ length: workerCount }, () => runWorker())
            );
          }

          if (isStale()) return;
          const failedCount = slotList.filter((s) => s.state === "failed").length;
          if (failedCount > 0) {
            setWarningNote(
              `${failedCount} custom illustration${
                failedCount === 1 ? "" : "s"
              } could not finish right now — you can tap "Re-illustrate" on any page in Preview or "Retry Failed".`
            );
          }
        }
      } else {
        setWarningNote(
          "No Gemini API key detected — custom AI illustrations require a Gemini API key. Open Settings (gear icon) to add your key, then tap Re-illustrate on any spread."
        );
      }

      if (isStale()) return;
      setStage("paginating");
      setStatusMessage(
        'Paginating 28 square hardcover pages (8.5" × 8.5" with 0.125" bleed)...'
      );

      await new Promise((r) => window.setTimeout(r, 350));
      if (isStale()) return;

      const assembled = assemble28Pages(working);
      const completedSession: KeepsakeProject = ensureProjectSession({
        ...assembled,
        session: {
          ...(projectSnapshotRef.current.session || assembled.session!),
          generationStatus: "completed",
          generationProgress: {
            done: slotList.filter((s) => s.state === "done").length,
            total: 12,
            failed: slotList.filter((s) => s.state === "failed").length,
            storyPolished: true,
          },
        },
      });
      workingRef.current = completedSession;

      setStage("done");
      setStatusMessage(
        `Your 28-page ${selectedTheme.name} storybook is ready to preview!`
      );

      await new Promise((r) => window.setTimeout(r, 400));
      if (!isStale()) {
        onCompleteRef.current(completedSession, usedAiRef.current);
      }
    };

    run();

    return () => {
      controller.abort();
    };
  }, [aiConnected, customApiKey, retryTick]);

  const doneCount = slots.filter((s) => s.state === "done").length;
  const failedCount = slots.filter((s) => s.state === "failed").length;
  const generatingCount = slots.filter((s) => s.state === "generating").length;

  let progressPct = 8;
  if (stage === "polishing") {
    progressPct = Math.min(11, 4 + Math.floor(elapsedSec / 3));
  } else if (stage === "illustrating") {
    const basePct = 12 + Math.round((doneCount / 12) * 82);
    const activeBonus = generatingCount > 0 ? Math.min(4, generatingCount * 2) : 0;
    progressPct = Math.min(94, basePct + activeBonus);
  } else if (stage === "paginating") {
    progressPct = 97;
  } else if (stage === "done") {
    progressPct = 100;
  }

  const handleOpenPreviewNow = () => {
    setIsExiting(true);
    abortControllerRef.current?.abort();
    const polished = polishProjectLocally(workingRef.current);
    const assembled = assemble28Pages(polished);
    const pausedProject = ensureProjectSession({
      ...assembled,
      session: {
        ...(projectSnapshotRef.current.session || assembled.session!),
        generationStatus: doneCount >= 12 ? "completed" : "paused",
        generationProgress: {
          done: doneCount,
          total: 12,
          failed: failedCount,
          storyPolished: true,
        },
      },
    });
    saveKeepsakeProject(pausedProject).catch(() => {});
    onCompleteRef.current(pausedProject, usedAiRef.current);
  };

  const handlePauseAndSaveExit = () => {
    setIsExiting(true);
    abortControllerRef.current?.abort();
    const pausedProject = ensureProjectSession({
      ...workingRef.current,
      currentStep: 4,
      session: {
        ...(projectSnapshotRef.current.session || workingRef.current.session!),
        generationStatus: "paused",
        generationProgress: {
          done: doneCount,
          total: 12,
          failed: failedCount,
          storyPolished: stage !== "polishing",
        },
      },
    });
    onCheckpointRef.current(pausedProject);
    saveKeepsakeProject(pausedProject).catch(() => {});
    onPauseAndExitRef.current?.();
  };

  const handleRetryFailed = () => {
    projectSnapshotRef.current = workingRef.current;
    setRetryTick((t) => t + 1);
  };

  const sessionCode = ensureProjectSession(project).session?.sessionCode || "";
  const showEscapeActions =
    stage === "illustrating" || (stage === "polishing" && elapsedSec >= 15);

  return (
    <div className="ks-step ks-assembly-step">
      <div className="ks-assembly-card ks-assembly-card-wide">
        <div className="ks-assembly-icon">
          {stage === "done" ? (
            <CheckCircle2 size={38} />
          ) : (
            <Loader2 size={38} className="ks-spin" />
          )}
        </div>
        <span className="ks-kicker">
          Step 4 &mdash; Story Polish &amp; {artTheme.name} Illustration Studio
          {sessionCode ? ` · Session ${sessionCode}` : ""}
        </span>
        <h2>Creating &ldquo;{project.cast.bookTitle}&rdquo;</h2>
        <p className="ks-muted">{statusMessage}</p>

        {/* Always-visible overall progress bar across every stage */}
        <div className="ks-progress-wrap" role="status" aria-live="polite">
          <div
            className="ks-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
          >
            <div
              className="ks-progress-fill"
              style={{ width: `${Math.max(5, progressPct)}%` }}
            />
          </div>
          <div className="ks-progress-meta">
            <span className="ks-progress-label">
              {stage === "polishing"
                ? `Weaving story & scene prompts (${progressPct}%)`
                : stage === "paginating"
                  ? `Binding 28 print pages (${progressPct}%)`
                  : stage === "done"
                    ? `All ${doneCount} / 12 illustrations complete (100%)`
                    : `${doneCount} / 12 illustrations painted (${progressPct}%)`}
            </span>
            <span className="ks-elapsed-pill">
              <Clock size={12} /> Elapsed {formatElapsed(elapsedSec)}
            </span>
          </div>
        </div>

        {/* Slow-generation reassurance banner */}
        {secondsSinceProgress >= 25 && stage !== "done" && !isExiting && (
          <div className="ks-slow-note">
            <Clock size={15} />
            <span>
              This illustration is taking a little longer than usual — still
              working, and every completed page is already saved to your
              session.
            </span>
          </div>
        )}

        {/* 12-slot live grid */}
        {stage !== "polishing" && (
          <div className="ks-slot-progress-grid" aria-label="Illustration slots">
            {slots.map((slot) => {
              const thumbUrl =
                slot.previewUrl ||
                (slot.assetId ? previewUrls[slot.assetId] : undefined);
              return (
                <div
                  key={slot.key}
                  className={`ks-slot-tile is-${slot.state}`}
                  title={slot.error || slot.label}
                >
                  <div className="ks-slot-tile-media">
                    {thumbUrl ? (
                      <img src={thumbUrl} alt={slot.label} />
                    ) : slot.state === "generating" ? (
                      <Loader2 size={18} className="ks-spin" />
                    ) : slot.state === "failed" ? (
                      <AlertTriangle size={16} />
                    ) : (
                      <Wand2 size={14} />
                    )}
                  </div>
                  <span className="ks-slot-tile-label">{slot.label}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Action controls while generating */}
        {showEscapeActions && !isExiting && (
          <div className="ks-assembly-actions">
            {failedCount > 0 && generatingCount === 0 && (
              <button
                type="button"
                className="ks-btn ks-btn-secondary ks-btn-xs"
                onClick={handleRetryFailed}
              >
                <RefreshCw size={13} /> Retry {failedCount} Failed
              </button>
            )}
            <button
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={handleOpenPreviewNow}
            >
              Open Preview Now <ArrowRight size={13} />
            </button>
            {onPauseAndExit && (
              <button
                type="button"
                className="ks-btn ks-btn-ghost ks-btn-xs"
                onClick={handlePauseAndSaveExit}
              >
                <PauseCircle size={13} /> Save &amp; Continue Later
              </button>
            )}
          </div>
        )}

        {/* Optional Email Session Save Card */}
        {(!project.session?.emailPromptDismissed || Boolean(project.session?.email)) && (
          <div style={{ marginTop: 18, textAlign: "left" }}>
            <SessionSaveCard
              project={project}
              variant="inline"
              headline={
                project.session?.email
                  ? "Session saved while we illustrate"
                  : "Want to save your work while images generate?"
              }
              description={
                project.session?.email
                  ? undefined
                  : "Enter your email to save this session. If you close the tab or step away, your progress is saved locally and you can resume right where you left off."
              }
              onEmailSaved={onSaveSessionEmail}
              onDismiss={
                project.session?.email ? undefined : onDismissEmailPrompt
              }
            />
          </div>
        )}

        <div className="ks-assembly-checklist">
          <div
            className={`ks-check-item ${
              stage !== "polishing" ? "is-done" : "is-active"
            }`}
          >
            <Sparkles size={16} />
            <span>Narrative polish &amp; scene direction across all 5 acts</span>
          </div>
          <div
            className={`ks-check-item ${
              stage === "paginating" || stage === "done"
                ? "is-done"
                : stage === "illustrating"
                  ? "is-active"
                  : ""
            }`}
          >
            <Wand2 size={16} />
            <span>
              Reimagining your photos as brand-new <strong>{artTheme.name}</strong> art
            </span>
          </div>
          <div
            className={`ks-check-item ${
              stage === "done"
                ? "is-done"
                : stage === "paginating"
                  ? "is-active"
                  : ""
            }`}
          >
            <BookOpen size={16} />
            <span>
              Mapping 14 facing spreads (28 pages &middot; 8.5&quot; &times; 8.5&quot;)
            </span>
          </div>
          <div className="ks-check-item is-done">
            <Palette size={16} />
            <span>
              Theme: <strong>{artTheme.name}</strong> ({artTheme.badge})
            </span>
          </div>
        </div>

        {warningNote && (
          <div className="ks-inline-alert" style={{ marginTop: 14, textAlign: "left" }}>
            <AlertTriangle size={15} />
            <span>{warningNote}</span>
          </div>
        )}
      </div>
    </div>
  );
};
