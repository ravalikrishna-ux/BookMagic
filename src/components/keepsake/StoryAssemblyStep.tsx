"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Palette,
  Sparkles,
  Wand2,
} from "lucide-react";
import { generateKeepsakeIllustration } from "@/lib/keepsakeIllustrator";
import {
  assemble28Pages,
  getActSeedText,
  polishProjectLocally,
} from "@/lib/keepsakePaginator";
import { getAssetBase64ForAi } from "@/lib/keepsakeStorage";
import {
  KeepsakeProject,
  LocalMediaAsset,
  getIllustrationTheme,
  getOccasionSpec,
} from "@/lib/keepsakeTypes";
import {
  formatTripDateRange,
  getTimeOfDayLabel,
  summarizeTripStops,
} from "@/lib/photoMetadata";

interface StoryAssemblyStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  aiConnected: boolean;
  customApiKey?: string;
  onRegisterAsset: (asset: LocalMediaAsset, previewUrl: string) => void;
  onComplete: (assembled: KeepsakeProject, usedAi: boolean) => void;
}

interface LiveThumb {
  id: string;
  label: string;
  url: string;
}

export const StoryAssemblyStep: React.FC<StoryAssemblyStepProps> = ({
  project,
  mediaMeta,
  aiConnected,
  customApiKey,
  onRegisterAsset,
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
  const [illusDone, setIllusDone] = useState(0);
  const [illusTotal] = useState(12);
  const [liveThumbs, setLiveThumbs] = useState<LiveThumb[]>([]);
  const [warningNote, setWarningNote] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;

    const run = async () => {
      const spec = getOccasionSpec(project.occasion);
      const selectedTheme = getIllustrationTheme(
        project.cast.illustrationThemeId
      );
      let working: KeepsakeProject = {
        ...project,
        acts: project.acts.map((a) => ({ ...a })) as KeepsakeProject["acts"],
      };
      let usedAi = false;

      // Map captions by assetId for rich per-photo context
      const captionByAssetId = new Map<string, string>();
      for (const mem of project.memoryPhotos || []) {
        if (mem.assetId && mem.caption.trim()) {
          captionByAssetId.set(mem.assetId, mem.caption.trim());
        }
      }

      const tripStops = summarizeTripStops(project.memoryPhotos || [], mediaMeta);
      const tripDateRange = formatTripDateRange(
        (project.memoryPhotos || []).map((m) => mediaMeta[m.assetId]?.capturedAt)
      );

      // 1. Story polish + vivid scene prompt generation (with timeline, GPS, & visual photo thumbnails)
      if (aiConnected || customApiKey?.trim()) {
        try {
          const actsPayload = await Promise.all(
            project.acts.map(async (a, idx) => {
              const photoSignals = a.photoIds.slice(0, 6).map((pid) => {
                const m = mediaMeta[pid];
                return {
                  capturedAt: m?.capturedAt || null,
                  timeOfDay: getTimeOfDayLabel(m?.capturedAt),
                  locationName: m?.locationName || null,
                  gps: m?.gps || null,
                  caption: captionByAssetId.get(pid) || "",
                };
              });

              // Attach 1 compact 384px thumbnail per act so Gemini sees the real scene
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

          const res = await fetch("/api/polish-story", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              occasion: project.occasion,
              cast: project.cast,
              tripStops,
              tripDateRange,
              apiKey: customApiKey || undefined,
              acts: actsPayload,
            }),
          });

          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.acts) && data.acts.length === 5) {
              usedAi = true;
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
        } catch {
          // Graceful fallback to local deterministic polish
        }
      }

      // Fill any missing beats or scene prompts deterministically
      working = polishProjectLocally(working);

      if (cancelled) return;

      // 2. Generate brand-new custom themed illustrations inspired by uploaded photos + GPS/timeline
      const canIllustrate = aiConnected || Boolean(customApiKey?.trim());
      if (canIllustrate) {
        setStage("illustrating");
        setStatusMessage(
          `Painting your custom ${selectedTheme.name} cover illustration inspired by your photos...`
        );

        const base64Cache = new Map<
          string,
          { base64: string; mimeType: string } | null
        >();
        const allUploadedIds = working.acts.flatMap((a) => a.photoIds);

        // Pick up to 2 best family photos across acts for the Cover
        const coverInspirationIds =
          allUploadedIds.length >= 2
            ? [allUploadedIds[0], allUploadedIds[allUploadedIds.length - 1]]
            : allUploadedIds.slice(0, 2);

        let coverAnchorId: string | null = null;
        let fatalAuthOrBillingError: string | null = null;
        let completed = 0;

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
          });
          if (!cancelled) {
            coverAnchorId = coverRes.asset.id;
            working.coverAssetId = coverRes.asset.id;
            onRegisterAsset(coverRes.asset, coverRes.previewUrl);
            completed += 1;
            setIllusDone(completed);
            setLiveThumbs((prev) => [
              ...prev,
              { id: coverRes.asset.id, label: "Cover", url: coverRes.previewUrl },
            ]);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes("Free Tier") ||
            msg.includes("FreeTier") ||
            msg.includes("MISSING_API_KEY") ||
            msg.includes("No Gemini API key")
          ) {
            fatalAuthOrBillingError = msg;
          } else {
            console.warn("[BookMagic Keepsake] Cover generation failed:", msg);
          }
          completed += 1;
          setIllusDone(completed);
        }

        if (fatalAuthOrBillingError) {
          if (!cancelled) {
            setWarningNote(fatalAuthOrBillingError);
          }
        } else if (!cancelled) {
          // Build the 11 interior jobs (5 acts × 2 custom illustrations + closing portrait)
          interface InteriorJob {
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

          const jobs: InteriorJob[] = [];

          working.acts.forEach((act, idx) => {
            const actSpec = spec.acts[idx];
            const actPhotos = act.photoIds || [];
            const heroSources =
              actPhotos.length > 0
                ? actPhotos.slice(0, 2)
                : allUploadedIds.slice(0, 2);
            const companionSources =
              actPhotos.length >= 2
                ? actPhotos.slice(Math.max(1, Math.floor(actPhotos.length / 2)), Math.max(1, Math.floor(actPhotos.length / 2)) + 2)
                : actPhotos.length === 1
                  ? actPhotos
                  : allUploadedIds.slice(-2);

            const heroMeta = heroSources[0] ? mediaMeta[heroSources[0]] : null;
            const compMeta = companionSources[0]
              ? mediaMeta[companionSources[0]]
              : heroMeta;

            jobs.push({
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

            jobs.push({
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
          });

          const lastPhotoMeta =
            allUploadedIds.length > 0
              ? mediaMeta[allUploadedIds[allUploadedIds.length - 1]]
              : null;

          jobs.push({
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

          // Controlled concurrency of 2 prevents browser memory spikes and Gemini rate-limit drops
          const BATCH_SIZE = 2;
          let failedCount = 0;

          for (let i = 0; i < jobs.length; i += BATCH_SIZE) {
            if (cancelled) break;
            const batch = jobs.slice(i, i + BATCH_SIZE);
            setStatusMessage(
              `Painting custom ${selectedTheme.name} illustrations (${Math.min(
                completed + 1,
                illusTotal
              )}–${Math.min(completed + batch.length, illusTotal)} of ${illusTotal}): ${batch
                .map((b) => b.label)
                .join(", ")}...`
            );

            await Promise.all(
              batch.map(async (job) => {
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
                  });

                  if (cancelled) return;
                  onRegisterAsset(res.asset, res.previewUrl);

                  if (job.slot === "closing") {
                    working.closingAssetId = res.asset.id;
                  } else if (job.actNumber >= 1 && job.actNumber <= 5) {
                    const targetAct = working.acts[job.actNumber - 1];
                    if (job.slot === "hero") {
                      targetAct.generatedHeroAssetId = res.asset.id;
                    } else {
                      targetAct.generatedCompanionAssetId = res.asset.id;
                    }
                  }

                  setLiveThumbs((prev) => [
                    ...prev,
                    { id: res.asset.id, label: job.label, url: res.previewUrl },
                  ]);
                } catch (err) {
                  failedCount += 1;
                  console.warn(
                    `[BookMagic Keepsake] Illustration ${job.key} failed:`,
                    err instanceof Error ? err.message : err
                  );
                } finally {
                  if (!cancelled) {
                    completed += 1;
                    setIllusDone(completed);
                  }
                }
              })
            );
          }

          if (failedCount > 0 && !cancelled) {
            setWarningNote(
              `${failedCount} custom illustration${failedCount === 1 ? "" : "s"} could not finish right now — you can tap "Re-illustrate" on any page in Preview.`
            );
          }
        }
      } else {
        setWarningNote(
          "No Gemini API key detected — custom AI illustrations require a Gemini API key. Open Settings (gear icon) to add your key, then tap Re-illustrate on any spread."
        );
      }

      if (cancelled) return;
      setStage("paginating");
      setStatusMessage(
        "Paginating 28 square hardcover pages (8.5\" × 8.5\" with 0.125\" bleed)..."
      );

      await new Promise((r) => window.setTimeout(r, 350));
      const assembled = assemble28Pages(working);

      if (cancelled) return;
      setStage("done");
      setStatusMessage(
        `Your 28-page ${selectedTheme.name} storybook is ready to preview!`
      );

      await new Promise((r) => window.setTimeout(r, 450));
      if (!cancelled) {
        onComplete(assembled, usedAi);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [aiConnected, customApiKey, illusTotal, mediaMeta, onComplete, onRegisterAsset, project]);

  const progressPct = Math.round((illusDone / illusTotal) * 100);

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
        </span>
        <h2>Creating &ldquo;{project.cast.bookTitle}&rdquo;</h2>
        <p className="ks-muted">{statusMessage}</p>

        {stage === "illustrating" && (
          <div className="ks-progress-wrap">
            <div className="ks-progress-track">
              <div
                className="ks-progress-fill"
                style={{ width: `${Math.max(6, progressPct)}%` }}
              />
            </div>
            <span className="ks-progress-label">
              {illusDone} / {illusTotal} themed illustrations painted ({progressPct}%)
            </span>
          </div>
        )}

        {liveThumbs.length > 0 && (
          <div className="ks-live-gallery">
            {liveThumbs.map((t) => (
              <div key={t.id} className="ks-live-thumb" title={t.label}>
                <img src={t.url} alt={t.label} />
                <span>{t.label}</span>
              </div>
            ))}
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
