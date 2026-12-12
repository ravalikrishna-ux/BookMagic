import exifr from "exifr";
import {
  LocalMediaAsset,
  MemoryPhotoItem,
  PhotoGpsCoords,
} from "./keepsakeTypes";

export interface ExtractedPhotoSignals {
  capturedAt: string | null;
  capturedAtSource: "exif" | "file" | null;
  gps: PhotoGpsCoords | null;
}

export interface ResolvedLocation {
  placeName: string;
  city?: string;
  region?: string;
  country?: string;
}

export interface GpsCluster {
  clusterId: string;
  lat: number;
  lng: number;
  assetIds: string[];
}

function toValidDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val;
  }
  if (typeof val === "string") {
    // Handle EXIF format "YYYY:MM:DD HH:MM:SS"
    const normalized = val
      .trim()
      .replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
    const d = new Date(normalized);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (typeof val === "number" && val > 0) {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

/**
 * Extracts EXIF capture timestamp and GPS coordinates from an uploaded photo
 * BEFORE canvas re-encoding strips EXIF headers. Never throws.
 */
export async function extractPhotoSignals(
  file: File
): Promise<ExtractedPhotoSignals> {
  let capturedAt: string | null = null;
  let capturedAtSource: "exif" | "file" | null = null;
  let gps: PhotoGpsCoords | null = null;

  try {
    const parsed = await exifr.parse(file, {
      gps: true,
      tiff: true,
      exif: true,
      translateKeys: true,
      translateValues: true,
      reviveValues: true,
    });

    if (parsed && typeof parsed === "object") {
      const exifDate =
        toValidDate(parsed.DateTimeOriginal) ||
        toValidDate(parsed.CreateDate) ||
        toValidDate(parsed.DateTimeDigitized) ||
        toValidDate(parsed.ModifyDate);

      if (exifDate) {
        capturedAt = exifDate.toISOString();
        capturedAtSource = "exif";
      }

      const lat =
        typeof parsed.latitude === "number" && Number.isFinite(parsed.latitude)
          ? parsed.latitude
          : null;
      const lng =
        typeof parsed.longitude === "number" && Number.isFinite(parsed.longitude)
          ? parsed.longitude
          : null;

      if (
        lat !== null &&
        lng !== null &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180 &&
        !(Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001)
      ) {
        gps = {
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        };
      }
    }
  } catch {
    // Non-EXIF images (PNG, WEBP, stripped JPEGs) gracefully fall back below
  }

  if (!capturedAt && file.lastModified && file.lastModified > 0) {
    const fallback = toValidDate(file.lastModified);
    if (fallback) {
      capturedAt = fallback.toISOString();
      capturedAtSource = "file";
    }
  }

  return { capturedAt, capturedAtSource, gps };
}

/**
 * Haversine distance in kilometers between two GPS coordinates.
 */
export function haversineKm(a: PhotoGpsCoords, b: PhotoGpsCoords): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Clusters nearby photo GPS points (within ~1.5 km) so reverse geocoding
 * only makes one lookup per unique trip stop.
 */
export function clusterPhotoGps(
  assets: LocalMediaAsset[],
  radiusKm = 1.5
): GpsCluster[] {
  const clusters: GpsCluster[] = [];

  for (const asset of assets) {
    if (!asset.gps) continue;
    let matched: GpsCluster | null = null;
    for (const c of clusters) {
      if (haversineKm({ lat: c.lat, lng: c.lng }, asset.gps) <= radiusKm) {
        matched = c;
        break;
      }
    }
    if (matched) {
      matched.assetIds.push(asset.id);
    } else {
      clusters.push({
        clusterId: `loc-${clusters.length + 1}`,
        lat: asset.gps.lat,
        lng: asset.gps.lng,
        assetIds: [asset.id],
      });
    }
  }

  return clusters;
}

export function getTimeOfDayLabel(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hour = d.getHours();
  if (hour < 6) return "early morning";
  if (hour < 11) return "morning";
  if (hour < 14) return "midday";
  if (hour < 17) return "afternoon";
  if (hour < 20) return "golden hour";
  return "evening";
}

export function formatPhotoDateBadge(
  iso?: string | null,
  tripStartIso?: string | null
): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";

  const timeStr = d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });

  if (tripStartIso) {
    const start = new Date(tripStartIso);
    if (!Number.isNaN(start.getTime())) {
      const startDay = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate()
      ).getTime();
      const thisDay = new Date(
        d.getFullYear(),
        d.getMonth(),
        d.getDate()
      ).getTime();
      const dayNum = Math.floor((thisDay - startDay) / (24 * 60 * 60 * 1000)) + 1;
      if (dayNum >= 1 && dayNum <= 60) {
        return `Day ${dayNum} · ${timeStr}`;
      }
    }
  }

  const dateStr = d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `${dateStr} · ${timeStr}`;
}

export function formatTripDateRange(isos: (string | null | undefined)[]): string {
  const valid = isos
    .filter((s): s is string => Boolean(s))
    .map((s) => new Date(s))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  if (valid.length === 0) return "";
  const first = valid[0];
  const last = valid[valid.length - 1];

  const sameDay =
    first.getFullYear() === last.getFullYear() &&
    first.getMonth() === last.getMonth() &&
    first.getDate() === last.getDate();

  if (sameDay) {
    return first.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  const sameMonth =
    first.getFullYear() === last.getFullYear() &&
    first.getMonth() === last.getMonth();

  if (sameMonth) {
    return `${first.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    })} – ${last.getDate()}, ${last.getFullYear()}`;
  }

  const sameYear = first.getFullYear() === last.getFullYear();
  if (sameYear) {
    return `${first.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    })} – ${last.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}`;
  }

  return `${first.toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  })} – ${last.toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  })}`;
}

/**
 * Sorts memory photos chronologically using EXIF capture timestamp first,
 * falling back to file lastModified / original order.
 */
export function sortMemoryPhotosChronologically(
  photos: MemoryPhotoItem[],
  mediaMeta: Record<string, LocalMediaAsset>
): MemoryPhotoItem[] {
  return [...photos]
    .map((item, idx) => {
      const meta = mediaMeta[item.assetId];
      const ts = meta?.capturedAt ? new Date(meta.capturedAt).getTime() : NaN;
      return { item, idx, ts };
    })
    .sort((a, b) => {
      const aValid = Number.isFinite(a.ts);
      const bValid = Number.isFinite(b.ts);
      if (aValid && bValid && a.ts !== b.ts) {
        return a.ts - b.ts;
      }
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

/**
 * Summarizes the detected trip locations in chronological order
 * (deduplicating consecutive identical stops).
 */
export function summarizeTripStops(
  photos: MemoryPhotoItem[],
  mediaMeta: Record<string, LocalMediaAsset>
): string[] {
  const ordered = sortMemoryPhotosChronologically(photos, mediaMeta);
  const stops: string[] = [];
  for (const p of ordered) {
    const loc = mediaMeta[p.assetId]?.locationName?.trim();
    if (!loc) continue;
    if (stops[stops.length - 1] !== loc) {
      stops.push(loc);
    }
  }
  return stops;
}

/**
 * Builds a concise destination label from detected GPS locations
 * (e.g., "Tokyo & Kyoto, Japan" or "Orlando, FL").
 */
export function deriveTripDestination(
  photos: MemoryPhotoItem[],
  mediaMeta: Record<string, LocalMediaAsset>
): string {
  const ordered = sortMemoryPhotosChronologically(photos, mediaMeta);
  const cities: string[] = [];
  const countries: string[] = [];

  for (const p of ordered) {
    const meta = mediaMeta[p.assetId];
    const city = meta?.locationCity?.trim() || meta?.locationName?.split(",")[0]?.trim();
    const country = meta?.locationCountry?.trim();
    if (city && !cities.includes(city)) cities.push(city);
    if (country && !countries.includes(country)) countries.push(country);
  }

  if (cities.length === 0) return "";
  const cityPart =
    cities.length === 1
      ? cities[0]
      : cities.length === 2
        ? `${cities[0]} & ${cities[1]}`
        : `${cities[0]}, ${cities[1]} & More`;

  if (countries.length === 1 && !cityPart.includes(countries[0])) {
    return `${cityPart}, ${countries[0]}`;
  }
  return cityPart;
}

/**
 * Partitions chronologically ordered memory photos into 5 narrative act buckets
 * using natural timeline gaps and GPS location shifts when available.
 */
export function partitionPhotosIntoFiveActs(
  photos: MemoryPhotoItem[],
  mediaMeta: Record<string, LocalMediaAsset>
): MemoryPhotoItem[][] {
  const buckets: MemoryPhotoItem[][] = [[], [], [], [], []];
  if (photos.length === 0) return buckets;

  if (photos.length <= 5) {
    photos.forEach((p, idx) => {
      buckets[idx].push(p);
    });
    return buckets;
  }

  // Score each boundary between photo[i-1] and photo[i] by time gap + GPS jump
  const boundaryScores: { index: number; score: number }[] = [];
  for (let i = 1; i < photos.length; i++) {
    const prev = mediaMeta[photos[i - 1].assetId];
    const curr = mediaMeta[photos[i].assetId];
    let score = 0;

    if (prev?.capturedAt && curr?.capturedAt) {
      const gapHours =
        Math.abs(
          new Date(curr.capturedAt).getTime() -
            new Date(prev.capturedAt).getTime()
        ) /
        (1000 * 60 * 60);
      if (gapHours >= 12) score += 6;
      else if (gapHours >= 4) score += 3.5;
      else if (gapHours >= 1.5) score += 1.5;
    }

    if (prev?.gps && curr?.gps) {
      const km = haversineKm(prev.gps, curr.gps);
      if (km >= 25) score += 5;
      else if (km >= 3) score += 3;
      else if (km >= 0.8) score += 1.5;
    } else if (
      prev?.locationName &&
      curr?.locationName &&
      prev.locationName !== curr.locationName
    ) {
      score += 3;
    }

    // Slight preference for balanced chapters so no single act gets starved
    const idealPositions = [0.2, 0.4, 0.6, 0.8].map((r) => r * photos.length);
    const minDist = Math.min(
      ...idealPositions.map((pos) => Math.abs(i - pos))
    );
    score += Math.max(0, 1.5 - minDist * 0.4);

    boundaryScores.push({ index: i, score });
  }

  // Pick 4 highest-scoring split points to create 5 chapters
  const chosenSplits = boundaryScores
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((b) => b.index)
    .sort((a, b) => a - b);

  const ranges = [0, ...chosenSplits, photos.length];
  for (let a = 0; a < 5; a++) {
    buckets[a] = photos.slice(ranges[a], ranges[a + 1]);
  }

  return buckets;
}
