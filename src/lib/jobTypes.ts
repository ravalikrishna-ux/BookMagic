import {
  ActInput,
  CastMetadata,
  KeepsakeProject,
  LocalMediaAsset,
  OccasionId,
  getIllustrationTheme,
  getOccasionSpec,
} from "./keepsakeTypes";
import { getActSeedText } from "./keepsakePaginator";
import {
  formatTripDateRange,
  getTimeOfDayLabel,
  summarizeTripStops,
} from "./photoMetadata";

export const ALL_ASYNC_SLOT_KEYS = [
  "cover",
  "act-1-hero",
  "act-1-companion",
  "act-2-hero",
  "act-2-companion",
  "act-3-hero",
  "act-3-companion",
  "act-4-hero",
  "act-4-companion",
  "act-5-hero",
  "act-5-companion",
  "closing-portrait",
] as const;

export type AsyncSlotKey = (typeof ALL_ASYNC_SLOT_KEYS)[number];

export function isValidAsyncSlotKey(val: string): val is AsyncSlotKey {
  return (ALL_ASYNC_SLOT_KEYS as readonly string[]).includes(val);
}

export type AsyncSlotStatus =
  | "pending"
  | "generating"
  | "retrying"
  | "done"
  | "failed";

export interface AsyncSlotRecord {
  key: AsyncSlotKey;
  label: string;
  mode: "cover" | "page";
  actNumber: 0 | 1 | 2 | 3 | 4 | 5;
  slotRole: "cover" | "hero" | "companion" | "closing";
  chapterTitle: string;
  scenePrompt: string;
  locationContext?: string;
  timeOfDay?: string;
  sourceAssetIds: string[];
  status: AsyncSlotStatus;
  model?: string;
  mimeType?: string;
  usedSafeFallback?: boolean;
  error?: string;
  updatedAt?: string;
  assetUrl?: string;
}

export interface AsyncSlotStatusPatch {
  key: AsyncSlotKey;
  status: AsyncSlotStatus;
  model?: string;
  mimeType?: string;
  usedSafeFallback?: boolean;
  error?: string;
  updatedAt: string;
}

export interface PolishedActResult {
  actNumber: 1 | 2 | 3 | 4 | 5;
  chapterTitle: string;
  polishedBeat1: string;
  polishedBeat2: string;
  pullQuote: string;
  heroScenePrompt: string;
  companionScenePrompt: string;
}

export interface PolishedStoryResult {
  dedicationNote: string;
  coverScenePrompt: string;
  closingScenePrompt: string;
  acts: PolishedActResult[];
  model?: string;
}

export interface AsyncJobPhotoRef {
  base64: string;
  mimeType: string;
}

export interface AsyncJobActSignalPayload {
  actNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  seedText: string;
  selectedChips: string[];
  locationSummary?: string;
  dateSummary?: string;
  sampleAssetId?: string | null;
  photoSignals: {
    capturedAt?: string | null;
    timeOfDay?: string;
    locationName?: string | null;
    gps?: { lat: number; lng: number } | null;
    caption?: string;
  }[];
}

export interface AsyncJobRefsPayload {
  photosByAssetId: Record<string, AsyncJobPhotoRef>;
  polishActs: AsyncJobActSignalPayload[];
}

export type AsyncBookJobStatus =
  | "queued"
  | "polishing"
  | "illustrating"
  | "recovering"
  | "completed"
  | "partial"
  | "failed";

export interface AsyncActSnapshot {
  actNumber: 1 | 2 | 3 | 4 | 5;
  chapterTitle: string;
  photoIds: string[];
  rawTranscript: string;
  selectedChips: string[];
  locationSummary?: string;
  dateSummary?: string;
  polishedBeat1: string;
  polishedBeat2: string;
  pullQuote: string;
  heroScenePrompt: string;
  companionScenePrompt: string;
}

export interface AsyncBookJobManifest {
  jobId: string;
  accessToken: string;
  runId?: string;
  projectId: string;
  sessionCode: string;
  occasion: OccasionId;
  cast: CastMetadata;
  tripStops: string[];
  tripDateRange: string;
  actsSnapshot: AsyncActSnapshot[];
  storyPolished: boolean;
  polishedStory?: PolishedStoryResult | null;
  slots: AsyncSlotRecord[];
  status: AsyncBookJobStatus;
  fatalError?: string | null;
  notifyEmail?: string;
  resumeBaseUrl?: string;
  emailedReady?: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

export interface AsyncBookJobPublicSnapshot {
  jobId: string;
  runId?: string;
  projectId: string;
  sessionCode: string;
  occasion: OccasionId;
  cast: CastMetadata;
  tripStops: string[];
  tripDateRange: string;
  actsSnapshot: AsyncActSnapshot[];
  storyPolished: boolean;
  polishedStory?: PolishedStoryResult | null;
  slots: AsyncSlotRecord[];
  status: AsyncBookJobStatus;
  doneCount: number;
  failedCount: number;
  generatingCount: number;
  fatalError?: string | null;
  notifyEmail?: string;
  emailedReady?: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

export interface AsyncBookCreatePayload {
  projectId: string;
  sessionCode: string;
  occasion: OccasionId;
  cast: CastMetadata;
  tripStops: string[];
  tripDateRange: string;
  actsSnapshot: AsyncActSnapshot[];
  storyPolished: boolean;
  slots: AsyncSlotRecord[];
  refs: AsyncJobRefsPayload;
  notifyEmail?: string;
  resumeBaseUrl?: string;
}

export function buildSlotPlanForProject(
  project: KeepsakeProject,
  mediaMeta: Record<string, LocalMediaAsset>,
  options?: {
    reillustrateAll?: boolean;
  }
): {
  slots: AsyncSlotRecord[];
  uploadAssetIds: string[];
  tripStops: string[];
  tripDateRange: string;
  actsSnapshot: AsyncActSnapshot[];
  polishActs: AsyncJobActSignalPayload[];
} {
  const spec = getOccasionSpec(project.occasion);
  const reillustrateAll = Boolean(options?.reillustrateAll);
  const allUploadedIds = project.acts.flatMap((a) => a.photoIds || []);
  const tripStops = summarizeTripStops(project.memoryPhotos || [], mediaMeta);
  const tripDateRange = formatTripDateRange(
    (project.memoryPhotos || []).map((m) => mediaMeta[m.assetId]?.capturedAt)
  );

  const captionByAssetId = new Map<string, string>();
  for (const mem of project.memoryPhotos || []) {
    if (mem.assetId && mem.caption.trim()) {
      captionByAssetId.set(mem.assetId, mem.caption.trim());
    }
  }

  const slots: AsyncSlotRecord[] = [];

  // Cover slot
  const coverExisting =
    !reillustrateAll &&
    Boolean(project.coverAssetId && project.coverAssetId.startsWith("gen-"));
  const coverSources =
    allUploadedIds.length >= 2
      ? [allUploadedIds[0], allUploadedIds[allUploadedIds.length - 1]]
      : allUploadedIds.slice(0, 2);

  slots.push({
    key: "cover",
    label: "Cover",
    mode: "cover",
    actNumber: 0,
    slotRole: "cover",
    chapterTitle: `${project.cast.bookTitle || spec.titlePresets[0].title} Cover`,
    scenePrompt:
      project.coverScenePrompt ||
      `Joyful keepsake cover for "${project.cast.bookTitle || spec.titlePresets[0].title}"`,
    locationContext:
      tripStops.length > 0 ? tripStops.join(" / ") : project.cast.tripDestination,
    sourceAssetIds: coverSources,
    status: coverExisting ? "done" : "pending",
  });

  // 10 Interior act slots (hero + companion per act)
  const actsSnapshot: AsyncActSnapshot[] = [];
  const polishActs: AsyncJobActSignalPayload[] = [];

  project.acts.forEach((act: ActInput, idx: number) => {
    const actSpec = spec.acts[idx];
    const actPhotos = act.photoIds || [];
    let heroSources: string[];
    let companionSources: string[];

    if (actPhotos.length >= 3) {
      const split = Math.max(1, Math.floor(actPhotos.length / 2));
      heroSources = actPhotos.slice(0, Math.min(2, split));
      companionSources = actPhotos.slice(split, split + 2);
      if (heroSources.length === 0) heroSources = [actPhotos[0]];
      if (companionSources.length === 0) companionSources = [actPhotos[actPhotos.length - 1]];
    } else if (actPhotos.length === 2) {
      heroSources = [actPhotos[0]];
      companionSources = [actPhotos[1]];
    } else if (actPhotos.length === 1) {
      heroSources = [actPhotos[0]];
      companionSources = [actPhotos[0]];
    } else if (allUploadedIds.length > 0) {
      const hIdx = (idx * 2) % allUploadedIds.length;
      const cIdx = (idx * 2 + 1) % allUploadedIds.length;
      heroSources = [allUploadedIds[hIdx]];
      companionSources = [allUploadedIds[cIdx]];
    } else {
      heroSources = [];
      companionSources = [];
    }

    const heroMeta = heroSources[0] ? mediaMeta[heroSources[0]] : null;
    const compMeta = companionSources[0]
      ? mediaMeta[companionSources[0]]
      : heroMeta;

    const heroDone =
      !reillustrateAll &&
      Boolean(act.generatedHeroAssetId && act.generatedHeroAssetId.startsWith("gen-"));
    const compDone =
      !reillustrateAll &&
      Boolean(
        act.generatedCompanionAssetId &&
          act.generatedCompanionAssetId.startsWith("gen-")
      );

    const chapterTitle = act.chapterTitle || actSpec.title;

    slots.push({
      key: `act-${act.actNumber}-hero` as AsyncSlotKey,
      label: `Act ${act.actNumber} Hero`,
      mode: "page",
      actNumber: act.actNumber,
      slotRole: "hero",
      chapterTitle,
      scenePrompt:
        act.heroScenePrompt || act.polishedBeat1 || getActSeedText(act, actSpec),
      locationContext:
        heroMeta?.locationName ||
        act.locationSummary ||
        project.cast.tripDestination,
      timeOfDay: getTimeOfDayLabel(heroMeta?.capturedAt),
      sourceAssetIds: heroSources,
      status: heroDone ? "done" : "pending",
    });

    slots.push({
      key: `act-${act.actNumber}-companion` as AsyncSlotKey,
      label: `Act ${act.actNumber} Scene 2`,
      mode: "page",
      actNumber: act.actNumber,
      slotRole: "companion",
      chapterTitle,
      scenePrompt:
        act.companionScenePrompt ||
        act.polishedBeat2 ||
        getActSeedText(act, actSpec),
      locationContext:
        compMeta?.locationName ||
        act.locationSummary ||
        project.cast.tripDestination,
      timeOfDay: getTimeOfDayLabel(compMeta?.capturedAt),
      sourceAssetIds: companionSources,
      status: compDone ? "done" : "pending",
    });

    actsSnapshot.push({
      actNumber: act.actNumber,
      chapterTitle,
      photoIds: actPhotos,
      rawTranscript: act.rawTranscript || "",
      selectedChips: act.selectedChips || [],
      locationSummary: act.locationSummary || "",
      dateSummary: act.dateSummary || "",
      polishedBeat1: act.polishedBeat1 || "",
      polishedBeat2: act.polishedBeat2 || "",
      pullQuote: act.pullQuote || "",
      heroScenePrompt: act.heroScenePrompt || "",
      companionScenePrompt: act.companionScenePrompt || "",
    });

    const sampleAssetId = actPhotos[0] || null;

    polishActs.push({
      actNumber: act.actNumber,
      title: chapterTitle,
      seedText: getActSeedText(act, actSpec),
      selectedChips: act.selectedChips || [],
      locationSummary: act.locationSummary || "",
      dateSummary: act.dateSummary || "",
      sampleAssetId,
      photoSignals: actPhotos.slice(0, 6).map((pid) => {
        const m = mediaMeta[pid];
        return {
          capturedAt: m?.capturedAt || null,
          timeOfDay: getTimeOfDayLabel(m?.capturedAt),
          locationName: m?.locationName || null,
          gps: m?.gps || null,
          caption: captionByAssetId.get(pid) || "",
        };
      }),
    });
  });

  // Closing portrait slot
  const closingDone =
    !reillustrateAll &&
    Boolean(project.closingAssetId && project.closingAssetId.startsWith("gen-"));
  const closingSources = allUploadedIds.slice(-2);
  const lastPhotoMeta =
    allUploadedIds.length > 0
      ? mediaMeta[allUploadedIds[allUploadedIds.length - 1]]
      : null;

  slots.push({
    key: "closing-portrait",
    label: "Closing Portrait",
    mode: "page",
    actNumber: 0,
    slotRole: "closing",
    chapterTitle: "Closing Family Portrait",
    scenePrompt:
      project.closingScenePrompt ||
      "Tender closing family portrait at golden hour",
    locationContext:
      lastPhotoMeta?.locationName ||
      tripStops[tripStops.length - 1] ||
      project.cast.tripDestination,
    timeOfDay: "golden hour",
    sourceAssetIds: closingSources,
    status: closingDone ? "done" : "pending",
  });

  // Fair round-robin upload selection across all 5 acts, cover, and closing (up to 15 unique photos)
  const MAX_UPLOAD_PHOTOS = 15;
  const uploadAssetSet = new Set<string>();
  const addUploadId = (id?: string | null) => {
    if (!id || id.startsWith("gen-")) return;
    if (uploadAssetSet.size < MAX_UPLOAD_PHOTOS) {
      uploadAssetSet.add(id);
    }
  };

  const pendingHeroSlots = slots.filter(
    (s) => s.slotRole === "hero" && s.status !== "done"
  );
  const pendingCompanionSlots = slots.filter(
    (s) => s.slotRole === "companion" && s.status !== "done"
  );
  const coverSlot = slots.find((s) => s.slotRole === "cover");
  const closingSlot = slots.find((s) => s.slotRole === "closing");

  // Pass 1: 1st source photo of each act's hero slot + story polish samples
  for (const s of pendingHeroSlots) addUploadId(s.sourceAssetIds[0]);
  for (const pa of polishActs) addUploadId(pa.sampleAssetId);
  // Pass 2: 1st source photo of each act's companion slot
  for (const s of pendingCompanionSlots) addUploadId(s.sourceAssetIds[0]);
  // Pass 3: Cover and Closing Portrait sources
  if (coverSlot && coverSlot.status !== "done") {
    coverSlot.sourceAssetIds.forEach(addUploadId);
  }
  if (closingSlot && closingSlot.status !== "done") {
    closingSlot.sourceAssetIds.forEach(addUploadId);
  }
  // Pass 4: Remaining 2nd source photos across Acts 1..5
  for (const s of pendingHeroSlots) addUploadId(s.sourceAssetIds[1]);
  for (const s of pendingCompanionSlots) addUploadId(s.sourceAssetIds[1]);

  // Ensure illustrationThemeId is valid
  getIllustrationTheme(project.cast.illustrationThemeId);

  return {
    slots,
    uploadAssetIds: Array.from(uploadAssetSet),
    tripStops,
    tripDateRange,
    actsSnapshot,
    polishActs,
  };
}

export function getSpreadIndexForSlotKey(slotKey: AsyncSlotKey): number {
  if (slotKey === "cover") return 0;
  if (slotKey === "closing-portrait") return 13; // Pages 24-25 -> spread index 13
  const match = /^act-([1-5])-(hero|companion)$/.exec(slotKey);
  if (!match) return 0;
  const actNum = Number(match[1]);
  const role = match[2];
  // Cover=0, p1=1, p2-3=2, p4-5=3, ..., p22-23=12, p24-25=13
  const basePage = 4 + (actNum - 1) * 4;
  return role === "hero" ? basePage / 2 + 1 : (basePage + 2) / 2 + 1;
}

export function buildAvoidRepeatingScenesForSlot(
  allSlots: AsyncSlotRecord[],
  currentSlot: Pick<AsyncSlotRecord, "key" | "actNumber" | "slotRole">
): string[] {
  const summarize = (label: string, text?: string): string | null => {
    const clean = (text || "").replace(/\s+/g, " ").trim();
    if (!clean) return null;
    const clipped = clean.length > 130 ? `${clean.slice(0, 127).trim()}...` : clean;
    return `${label}: ${clipped}`;
  };

  const findSlot = (key: AsyncSlotKey | string) =>
    allSlots.find((s) => s.key === key);

  const candidateKeys: string[] = [];
  if (currentSlot.key === "cover") {
    candidateKeys.push("act-1-hero", "act-3-hero", "closing-portrait");
  } else if (currentSlot.slotRole === "closing" || currentSlot.key === "closing-portrait") {
    candidateKeys.push("cover", "act-5-hero", "act-5-companion");
  } else if (currentSlot.actNumber >= 1 && currentSlot.actNumber <= 5) {
    const siblingRole = currentSlot.slotRole === "hero" ? "companion" : "hero";
    candidateKeys.push("cover", `act-${currentSlot.actNumber}-${siblingRole}`);
    if (currentSlot.actNumber > 1) {
      candidateKeys.push(`act-${currentSlot.actNumber - 1}-hero`);
    } else {
      candidateKeys.push("act-2-hero");
    }
  } else {
    candidateKeys.push("cover", "act-1-hero", "closing-portrait");
  }

  const out: string[] = [];
  const seen = new Set<string>();
  for (const key of candidateKeys) {
    if (key === currentSlot.key) continue;
    const slot = findSlot(key);
    if (!slot) continue;
    const summary = summarize(slot.label || slot.key, slot.scenePrompt);
    if (summary && !seen.has(summary)) {
      seen.add(summary);
      out.push(summary);
    }
    if (out.length >= 3) break;
  }

  return out;
}
