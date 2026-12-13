import { getAssetBase64ForAi } from "@/lib/keepsakeStorage";
import {
  GeneratedStoryArc,
  KeepsakeProject,
  LocalMediaAsset,
  OccasionId,
  StoryInterviewState,
} from "@/lib/keepsakeTypes";
import { buildLocalStoryArcFallback } from "@/lib/localInterviewFallback";

function dedupeStrings(items: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = typeof item === "string" ? item.trim() : "";
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export interface BuildStoryArcParams {
  project: KeepsakeProject;
  interview: StoryInterviewState;
  mediaMeta: Record<string, LocalMediaAsset>;
  aiConnected: boolean;
  customApiKey?: string;
  revisionInstruction?: string;
}

export interface BuildStoryArcOutput {
  arc: GeneratedStoryArc;
  occasion: OccasionId;
  nextDirectives: string[];
}

export async function buildStoryArcForProject({
  project,
  interview,
  mediaMeta,
  aiConnected,
  customApiKey,
  revisionInstruction,
}: BuildStoryArcParams): Promise<BuildStoryArcOutput> {
  const cleanRev = revisionInstruction?.trim();
  const activeOccasion: OccasionId =
    interview.extractedProfile.occasion || project.occasion;
  const combinedDirectives = dedupeStrings([
    ...(project.cast.visualDirectives || []),
    ...(interview.extractedProfile.visualDirectives || []),
  ]);
  const memoryPhotos = project.memoryPhotos || [];

  if (!aiConnected) {
    await new Promise((r) => setTimeout(r, 320));
    const localArc = buildLocalStoryArcFallback(
      project,
      {
        ...interview.extractedProfile,
        occasion: activeOccasion,
        visualDirectives: combinedDirectives,
      },
      cleanRev
    );
    return {
      arc: localArc,
      occasion: activeOccasion,
      nextDirectives: localArc.updatedVisualDirectives,
    };
  }

  const samplePhotos = (
    await Promise.all(
      memoryPhotos.slice(0, 5).map(async (m) => {
        const b64 = await getAssetBase64ForAi(m.assetId, 384).catch(
          () => null
        );
        if (!b64) return null;
        return {
          base64: b64.base64,
          mimeType: b64.mimeType,
          label:
            m.caption || mediaMeta[m.assetId]?.locationName || undefined,
        };
      })
    )
  ).filter((x): x is NonNullable<typeof x> => Boolean(x));

  const photoSignals = memoryPhotos.slice(0, 12).map((m) => {
    const meta = mediaMeta[m.assetId];
    return {
      capturedAt: meta?.capturedAt || null,
      locationName: meta?.locationName || null,
      gps: meta?.gps || null,
      caption: m.caption || undefined,
    };
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (customApiKey?.trim()) {
    headers["x-gemini-api-key"] = customApiKey.trim();
  }

  const res = await fetch("/api/build-story-arc", {
    method: "POST",
    headers,
    body: JSON.stringify({
      occasion: activeOccasion,
      cast: {
        ...project.cast,
        visualDirectives: combinedDirectives,
      },
      interviewMessages: interview.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      extractedProfile: {
        ...interview.extractedProfile,
        occasion: activeOccasion,
        visualDirectives: combinedDirectives,
      },
      photoSignals,
      samplePhotos,
      currentStoryArc: cleanRev ? interview.storyArc || null : null,
      revisionInstruction: cleanRev || undefined,
      apiKey: customApiKey?.trim() || undefined,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error || `Could not write the story outline (HTTP ${res.status}).`
    );
  }

  const nextDirectives = dedupeStrings([
    ...combinedDirectives,
    ...(Array.isArray(data.updatedVisualDirectives)
      ? data.updatedVisualDirectives
      : []),
  ]);

  const builtArc: GeneratedStoryArc = {
    bookTitle: data.bookTitle || project.cast.bookTitle,
    subtitle: data.subtitle || project.cast.subtitle,
    arcSummary: data.arcSummary || "",
    emotionalTheme: data.emotionalTheme || "",
    visualStyleNotes: data.visualStyleNotes || "",
    dedicationNote: data.dedicationNote || project.cast.dedicationNote,
    coverScenePrompt: data.coverScenePrompt || "",
    closingScenePrompt: data.closingScenePrompt || "",
    acts: data.acts,
    model: data.model,
    generatedAt: data.generatedAt || new Date().toISOString(),
  };

  return {
    arc: builtArc,
    occasion: activeOccasion,
    nextDirectives,
  };
}
