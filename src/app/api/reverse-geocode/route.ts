import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 30;

interface GeocodeClusterInput {
  clusterId: string;
  lat: number;
  lng: number;
}

interface ResolvedPlace {
  clusterId: string;
  placeName: string;
  city?: string;
  region?: string;
  country?: string;
}

const geocodeCache = new Map<string, Omit<ResolvedPlace, "clusterId">>();

function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

interface NominatimAddress {
  tourism?: string;
  attraction?: string;
  leisure?: string;
  park?: string;
  natural?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  region?: string;
  country?: string;
}

interface NominatimResponse {
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

function formatNominatimPlace(
  data: NominatimResponse
): Omit<ResolvedPlace, "clusterId"> | null {
  const addr = data.address || {};
  const landmark =
    addr.tourism ||
    addr.attraction ||
    addr.leisure ||
    addr.park ||
    addr.natural ||
    (data.name && data.name.length <= 42 ? data.name : undefined);

  const neighborhood =
    addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district;
  const city =
    addr.city || addr.town || addr.village || addr.municipality || addr.county;
  const region = addr.state || addr.region;
  const country = addr.country;

  const parts: string[] = [];
  const pushUnique = (val?: string) => {
    const clean = val?.trim();
    if (!clean) return;
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  };

  if (landmark) {
    pushUnique(landmark);
    pushUnique(city);
    if (!city) pushUnique(region);
  } else if (neighborhood && city) {
    pushUnique(neighborhood);
    pushUnique(city);
  } else {
    pushUnique(city);
    pushUnique(region);
  }

  if (parts.length < 2 && country) {
    pushUnique(country);
  } else if (country && country !== "United States" && parts.length === 2) {
    pushUnique(country);
  }

  if (parts.length === 0 && data.display_name) {
    const fallback = data.display_name
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2)
      .join(", ");
    if (fallback) {
      return { placeName: fallback, city, region, country };
    }
  }

  if (parts.length === 0) return null;
  return {
    placeName: parts.join(", "),
    city: city || neighborhood,
    region,
    country,
  };
}

async function lookupCluster(
  cluster: GeocodeClusterInput
): Promise<ResolvedPlace | null> {
  if (
    !Number.isFinite(cluster.lat) ||
    !Number.isFinite(cluster.lng) ||
    Math.abs(cluster.lat) > 90 ||
    Math.abs(cluster.lng) > 180
  ) {
    return null;
  }

  const key = cacheKey(cluster.lat, cluster.lng);
  const cached = geocodeCache.get(key);
  if (cached) {
    return { clusterId: cluster.clusterId, ...cached };
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      cluster.lat
    )}&lon=${encodeURIComponent(cluster.lng)}&zoom=14&accept-language=en`;

    const res = await fetch(url, {
      headers: {
        "User-Agent": "BookMagic-KeepsakeStudio/1.0 (https://bookmagic.app)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as NominatimResponse;
    const formatted = formatNominatimPlace(json);
    if (!formatted) return null;

    geocodeCache.set(key, formatted);
    return { clusterId: cluster.clusterId, ...formatted };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = (await req.json()) as { clusters?: GeocodeClusterInput[] };
    const clusters = Array.isArray(body.clusters)
      ? body.clusters.slice(0, 12)
      : [];

    if (clusters.length === 0) {
      return NextResponse.json({ locations: {} });
    }

    const locations: Record<string, Omit<ResolvedPlace, "clusterId">> = {};

    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i];
      const resolved = await lookupCluster(c);
      if (resolved) {
        locations[c.clusterId] = {
          placeName: resolved.placeName,
          city: resolved.city,
          region: resolved.region,
          country: resolved.country,
        };
      }
      // Be polite to Nominatim rate limits between uncached lookups
      if (i < clusters.length - 1) {
        await new Promise((r) => setTimeout(r, 220));
      }
    }

    metric("keepsake.geocode", 1, {
      outcome: "success",
      count: String(Object.keys(locations).length),
    });
    metric("keepsake.geocode_ms", performance.now() - startedAt, {
      outcome: "success",
    });

    return NextResponse.json({ locations });
  } catch (err) {
    metric("keepsake.geocode", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to reverse geocode GPS.",
        locations: {},
      },
      { status: 200 }
    );
  }
}
