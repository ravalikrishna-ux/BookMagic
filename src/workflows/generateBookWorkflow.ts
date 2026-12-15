import { metric } from "@vercel/functions";
import { getStepMetadata, RetryableError, sleep } from "workflow";
import {
  generateKeepsakeSlotImage,
  isFatalBillingOrAuthError,
  isRateLimitError,
} from "@/lib/serverImageGenerator";
import { polishStoryWithGemini } from "@/lib/serverStoryPolisher";
import {
  loadJobManifest,
  loadJobRefs,
  loadSlotImage,
  mergeLatestSlotStatuses,
  saveJobManifest,
  saveSlotImage,
  saveSlotStatus,
} from "@/lib/jobStorage";
import {
  ALL_ASYNC_SLOT_KEYS,
  AsyncBookJobManifest,
  AsyncBookJobStatus,
  AsyncSlotKey,
  buildAvoidRepeatingScenesForSlot,
} from "@/lib/jobTypes";

const WAVE_SIZE = 3;

async function polishBookStep(jobId: string): Promise<{ storyPolished: boolean }> {
  "use step";

  const manifest = await loadJobManifest(jobId);
  if (!manifest) {
    throw new Error(`Job ${jobId} manifest not found.`);
  }

  if (manifest.storyPolished) {
    await saveJobManifest({
      ...manifest,
      status: "illustrating",
      updatedAt: new Date().toISOString(),
    });
    return { storyPolished: true };
  }

  const refs = await loadJobRefs(jobId);
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();

  if (!apiKey || !refs) {
    await saveJobManifest({
      ...manifest,
      storyPolished: true,
      status: "illustrating",
      updatedAt: new Date().toISOString(),
    });
    return { storyPolished: false };
  }

  await saveJobManifest({
    ...manifest,
    status: "polishing",
    updatedAt: new Date().toISOString(),
  });

  try {
    const actsPayload = refs.polishActs.map((a) => ({
      actNumber: a.actNumber,
      title: a.title,
      seedText: a.seedText,
      selectedChips: a.selectedChips,
      locationSummary: a.locationSummary,
      dateSummary: a.dateSummary,
      photoSignals: a.photoSignals,
      samplePhoto:
        a.sampleAssetId && refs.photosByAssetId[a.sampleAssetId]
          ? refs.photosByAssetId[a.sampleAssetId]
          : null,
    }));

    const polished = await polishStoryWithGemini({
      apiKey,
      occasion: manifest.occasion,
      cast: manifest.cast,
      acts: actsPayload,
      tripStops: manifest.tripStops,
      tripDateRange: manifest.tripDateRange,
      totalBudgetMs: 75_000,
    });

    const updatedSlots = manifest.slots.map((slot) => {
      if (slot.key === "cover" && polished.coverScenePrompt) {
        return { ...slot, scenePrompt: polished.coverScenePrompt };
      }
      if (slot.key === "closing-portrait" && polished.closingScenePrompt) {
        return { ...slot, scenePrompt: polished.closingScenePrompt };
      }
      if (slot.actNumber >= 1 && slot.actNumber <= 5) {
        const actMatch = polished.acts.find(
          (x) => x.actNumber === slot.actNumber
        );
        if (actMatch) {
          return {
            ...slot,
            chapterTitle: actMatch.chapterTitle || slot.chapterTitle,
            scenePrompt:
              slot.slotRole === "hero"
                ? actMatch.heroScenePrompt || slot.scenePrompt
                : actMatch.companionScenePrompt || slot.scenePrompt,
          };
        }
      }
      return slot;
    });

    const updatedActs = manifest.actsSnapshot.map((act) => {
      const actMatch = polished.acts.find((x) => x.actNumber === act.actNumber);
      if (!actMatch) return act;
      return {
        ...act,
        chapterTitle: actMatch.chapterTitle || act.chapterTitle,
        polishedBeat1: actMatch.polishedBeat1 || act.polishedBeat1,
        polishedBeat2: actMatch.polishedBeat2 || act.polishedBeat2,
        pullQuote: actMatch.pullQuote || act.pullQuote,
        heroScenePrompt: actMatch.heroScenePrompt || act.heroScenePrompt,
        companionScenePrompt:
          actMatch.companionScenePrompt || act.companionScenePrompt,
      };
    });

    await saveJobManifest({
      ...manifest,
      actsSnapshot: updatedActs,
      polishedStory: polished,
      storyPolished: true,
      slots: updatedSlots,
      status: "illustrating",
      updatedAt: new Date().toISOString(),
    });

    metric("keepsake.workflow_polish", 1, {
      outcome: "success",
      model: polished.model || "unknown",
    });

    return { storyPolished: true };
  } catch (err) {
    console.warn(
      `[BookMagic Workflow ${jobId}] AI polish fell back to local story beats:`,
      err
    );
    await saveJobManifest({
      ...manifest,
      storyPolished: true,
      status: "illustrating",
      updatedAt: new Date().toISOString(),
    });
    return { storyPolished: false };
  }
}

async function getSlotsToRunStep(
  jobId: string,
  onlyKeys?: AsyncSlotKey[]
): Promise<AsyncSlotKey[]> {
  "use step";

  const manifest = await loadJobManifest(jobId);
  if (!manifest) return [];
  const merged = await mergeLatestSlotStatuses(manifest);
  const filterSet = onlyKeys ? new Set(onlyKeys) : null;

  return merged
    .filter(
      (s) =>
        s.status !== "done" && (!filterSet || filterSet.has(s.key))
    )
    .map((s) => s.key);
}

async function generateSlotStep(
  jobId: string,
  slotKey: AsyncSlotKey,
  recoveryPass: boolean
): Promise<{ ok: boolean; fatalBillingError?: string }> {
  "use step";

  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim();
  if (!apiKey) {
    const msg =
      "No server GEMINI_API_KEY configured on this deployment.";
    await saveSlotStatus(jobId, {
      key: slotKey,
      status: "failed",
      error: msg,
      updatedAt: new Date().toISOString(),
    });
    return { ok: false, fatalBillingError: msg };
  }

  const [manifest, refs] = await Promise.all([
    loadJobManifest(jobId),
    loadJobRefs(jobId),
  ]);
  if (!manifest) {
    throw new Error(`Job ${jobId} manifest missing.`);
  }

  const slot = manifest.slots.find((s) => s.key === slotKey);
  if (!slot) {
    return { ok: false };
  }

  await saveSlotStatus(jobId, {
    key: slotKey,
    status: recoveryPass ? "retrying" : "generating",
    updatedAt: new Date().toISOString(),
  });

  const inspirationPhotos = (slot.sourceAssetIds || [])
    .map((id) => refs?.photosByAssetId[id])
    .filter((p): p is { base64: string; mimeType: string } =>
      Boolean(p?.base64 && p?.mimeType)
    )
    .slice(0, 2);

  // If cover is already done and we are illustrating an interior page, load cover style anchor
  let styleAnchor: { base64: string; mimeType: string } | null = null;
  if (slot.mode === "page") {
    const coverImg = await loadSlotImage(jobId, "cover").catch(() => null);
    if (coverImg?.buffer) {
      styleAnchor = {
        base64: coverImg.buffer.toString("base64"),
        mimeType: coverImg.mimeType,
      };
    }
  }

  try {
    const avoidRepeatingScenes = buildAvoidRepeatingScenesForSlot(
      manifest.slots,
      slot
    );
    const result = await generateKeepsakeSlotImage({
      apiKey,
      scenePrompt: slot.scenePrompt,
      illustrationThemeId: manifest.cast.illustrationThemeId,
      paletteThemeId: manifest.cast.themeId,
      mode: slot.mode,
      slotKey: slot.key,
      slotRole: slot.slotRole,
      actNumber: slot.actNumber,
      avoidRepeatingScenes,
      chapterTitle: slot.chapterTitle,
      locationContext: slot.locationContext,
      timeOfDay: slot.timeOfDay,
      cast: manifest.cast,
      inspirationPhotos,
      styleAnchor,
      visualDirectives: manifest.cast.visualDirectives,
      recoveryPass,
      totalBudgetMs: 115_000,
    });

    const imgBuffer = Buffer.from(result.base64, "base64");
    await saveSlotImage(jobId, slotKey, imgBuffer, result.mimeType);

    await saveSlotStatus(jobId, {
      key: slotKey,
      status: "done",
      model: result.model,
      mimeType: result.mimeType,
      usedSafeFallback: result.usedSafeFallback,
      updatedAt: new Date().toISOString(),
    });

    console.log(
      `[BookMagic Workflow ${jobId}] slot=${slotKey} ok=true model=${result.model} bytes=${imgBuffer.length} durationMs=${Math.round(
        result.durationMs
      )} recovery=${recoveryPass}`
    );

    metric("keepsake.workflow_slot", 1, {
      outcome: "success",
      model: result.model,
      recovery: String(recoveryPass),
    });

    return { ok: true };
  } catch (err) {
    const { attempt } = getStepMetadata();
    if (isRateLimitError(err) && attempt < 2) {
      await saveSlotStatus(jobId, {
        key: slotKey,
        status: "retrying",
        error: "Rate limited by AI provider; waiting before retrying...",
        updatedAt: new Date().toISOString(),
      });
      throw new RetryableError("Gemini rate limit", { retryAfter: "6s" });
    }

    const errMsg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[BookMagic Workflow ${jobId}] slot=${slotKey} ok=false recovery=${recoveryPass} error=${errMsg}`
    );
    await saveSlotStatus(jobId, {
      key: slotKey,
      status: "failed",
      error: errMsg,
      updatedAt: new Date().toISOString(),
    });

    metric("keepsake.workflow_slot", 1, {
      outcome: "error",
      model: "failed",
      recovery: String(recoveryPass),
    });

    if (isFatalBillingOrAuthError(err)) {
      return { ok: false, fatalBillingError: errMsg };
    }
    return { ok: false };
  }
}

async function syncManifestWaveStep(
  jobId: string,
  status: AsyncBookJobStatus,
  fatalError?: string
): Promise<void> {
  "use step";

  const manifest = await loadJobManifest(jobId);
  if (!manifest) return;
  const mergedSlots = await mergeLatestSlotStatuses(manifest);
  await saveJobManifest({
    ...manifest,
    slots: mergedSlots,
    status,
    fatalError: fatalError ?? manifest.fatalError,
    updatedAt: new Date().toISOString(),
  });
}

function escapeEmailHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function finalizeBookJobStep(
  jobId: string
): Promise<{ status: AsyncBookJobStatus; done: number; failed: number }> {
  "use step";

  const manifest = await loadJobManifest(jobId);
  if (!manifest) {
    return { status: "failed", done: 0, failed: 12 };
  }

  const mergedSlots = await mergeLatestSlotStatuses(
    manifest,
    [...ALL_ASYNC_SLOT_KEYS]
  );
  const doneCount = mergedSlots.filter((s) => s.status === "done").length;
  const failedCount = mergedSlots.length - doneCount;

  const finalStatus: AsyncBookJobStatus =
    manifest.status === "failed" && manifest.fatalError
      ? "failed"
      : doneCount === 0
        ? "failed"
        : failedCount === 0
          ? "completed"
          : "partial";

  const finalFatalError =
    finalStatus === "failed"
      ? manifest.fatalError || "Illustration generation failed."
      : null;

  let emailedReady = Boolean(manifest.emailedReady);
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (
    !emailedReady &&
    resendKey &&
    manifest.notifyEmail &&
    manifest.resumeBaseUrl &&
    doneCount > 0
  ) {
    try {
      const url = new URL(manifest.resumeBaseUrl);
      url.searchParams.set("session", manifest.sessionCode);
      url.searchParams.set("job", manifest.jobId);
      url.searchParams.set("t", manifest.accessToken);
      const resumeLink = url.toString();
      const fromAddress =
        process.env.SESSION_EMAIL_FROM?.trim() ||
        "BookMagic <noreply@bookmagic.app>";
      const title = manifest.cast.bookTitle || "Your Keepsake Storybook";

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [manifest.notifyEmail],
          subject: `Your BookMagic storybook "${title}" is ready (${manifest.sessionCode})`,
          html: `<div style="font-family: Georgia, serif; max-width: 540px; margin: 0 auto; padding: 24px; color: #1F242B; background: #FAF6EE; border-radius: 12px; border: 1px solid #E5DEC9;">
            <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #C8553D; margin: 0 0 8px;">BookMagic Ready</p>
            <h1 style="font-size: 22px; margin: 0 0 12px;">${escapeEmailHtml(title)}</h1>
            <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">
              ${doneCount} of 12 custom illustrations are finished for session <strong>${escapeEmailHtml(manifest.sessionCode)}</strong>.
            </p>
            <p style="margin: 0 0 20px;">
              <a href="${escapeEmailHtml(resumeLink)}" style="display: inline-block; padding: 12px 20px; background: #C8553D; color: #FFFFFF; text-decoration: none; border-radius: 999px; font-weight: bold;">
                Open Your Storybook
              </a>
            </p>
          </div>`,
          text: `Your BookMagic storybook "${title}" (${manifest.sessionCode}) has ${doneCount}/12 illustrations ready!\n\nOpen it here: ${resumeLink}`,
        }),
        signal: AbortSignal.timeout(6000),
      });
      emailedReady = res.ok;
    } catch {
      emailedReady = false;
    }
  }

  const completedAt = new Date().toISOString();
  const nextManifest: AsyncBookJobManifest = {
    ...manifest,
    slots: mergedSlots,
    status: finalStatus,
    fatalError: finalFatalError,
    emailedReady,
    completedAt,
    updatedAt: completedAt,
  };
  await saveJobManifest(nextManifest);

  metric("keepsake.workflow_complete", 1, {
    status: finalStatus,
    done: String(doneCount),
    failed: String(failedCount),
  });

  return { status: finalStatus, done: doneCount, failed: failedCount };
}

export async function generateBookWorkflow(jobId: string) {
  "use workflow";

  await polishBookStep(jobId);

  const pending = await getSlotsToRunStep(jobId);
  let fatalBillingError: string | undefined;

  // Run cover first so all 11 interior slots inherit the cover styleAnchor
  let interiorSlots = pending;
  if (pending.includes("cover")) {
    const coverResult = await generateSlotStep(jobId, "cover", false);
    if (coverResult.fatalBillingError) {
      await syncManifestWaveStep(
        jobId,
        "failed",
        coverResult.fatalBillingError
      );
      return await finalizeBookJobStep(jobId);
    }
    await syncManifestWaveStep(jobId, "illustrating");
    interiorSlots = pending.filter((k) => k !== "cover");
  }

  for (let i = 0; i < interiorSlots.length; i += WAVE_SIZE) {
    const wave = interiorSlots.slice(i, i + WAVE_SIZE);
    const waveResults = await Promise.allSettled(
      wave.map((slotKey) => generateSlotStep(jobId, slotKey, false))
    );

    for (const r of waveResults) {
      if (r.status === "fulfilled" && r.value?.fatalBillingError) {
        fatalBillingError = r.value.fatalBillingError;
      }
    }

    if (fatalBillingError) {
      await syncManifestWaveStep(jobId, "failed", fatalBillingError);
      return await finalizeBookJobStep(jobId);
    }

    await syncManifestWaveStep(jobId, "illustrating");
  }

  const failedAfterPrimary = await getSlotsToRunStep(jobId);
  if (failedAfterPrimary.length > 0) {
    await syncManifestWaveStep(jobId, "recovering");
    await sleep("5s");

    for (let i = 0; i < failedAfterPrimary.length; i += WAVE_SIZE) {
      const wave = failedAfterPrimary.slice(i, i + WAVE_SIZE);
      await Promise.allSettled(
        wave.map((slotKey) => generateSlotStep(jobId, slotKey, true))
      );
      await syncManifestWaveStep(jobId, "recovering");
    }
  }

  return await finalizeBookJobStep(jobId);
}

export async function retryFailedSlotsWorkflow(
  jobId: string,
  slotKeys: AsyncSlotKey[]
) {
  "use workflow";

  const keysToRun =
    slotKeys && slotKeys.length > 0
      ? slotKeys
      : await getSlotsToRunStep(jobId);

  let fatalBillingError: string | undefined;

  for (let i = 0; i < keysToRun.length; i += WAVE_SIZE) {
    const wave = keysToRun.slice(i, i + WAVE_SIZE);
    const waveResults = await Promise.allSettled(
      wave.map((slotKey) => generateSlotStep(jobId, slotKey, true))
    );

    for (const r of waveResults) {
      if (r.status === "fulfilled" && r.value?.fatalBillingError) {
        fatalBillingError = r.value.fatalBillingError;
      }
    }

    if (fatalBillingError) {
      await syncManifestWaveStep(jobId, "failed", fatalBillingError);
      return await finalizeBookJobStep(jobId);
    }

    await syncManifestWaveStep(jobId, "recovering");
  }

  return await finalizeBookJobStep(jobId);
}
