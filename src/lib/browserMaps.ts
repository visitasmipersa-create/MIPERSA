import { haversineKm } from '../../server/routePlanner';
import type { GeocodeCandidate } from '../types';
import { encodePolyline } from './polyline';

interface GoogleMapsRuntime {
  maps?: {
    Geocoder?: new () => {
      geocode: (
        req: {
          address?: string;
          region?: string;
          componentRestrictions?: { country?: string };
        },
        cb: (
          results: Array<{
            place_id?: string;
            formatted_address?: string;
            types?: string[];
            geometry?: {
              location?: { lat: () => number; lng: () => number };
              location_type?: string;
            };
          }> | null,
          status: string
        ) => void
      ) => void;
    };
    DirectionsService?: new () => {
      route: (
        req: {
          origin: { lat: number; lng: number };
          destination: { lat: number; lng: number };
          waypoints?: Array<{ location: { lat: number; lng: number }; stopover: boolean }>;
          optimizeWaypoints?: boolean;
          travelMode: string;
          avoidTolls?: boolean;
          avoidHighways?: boolean;
        },
        cb: (
          result: {
            routes?: Array<{
              overview_polyline?: string | { points?: string };
              waypoint_order?: number[];
              legs?: Array<{
                distance?: { value?: number };
                duration?: { value?: number };
              }>;
            }>;
          } | null,
          status: string
        ) => void
      ) => void;
    };
  };
}

function getGoogleMaps(): GoogleMapsRuntime['maps'] | null {
  if (typeof window === 'undefined') return null;
  const g = (window as unknown as { google?: GoogleMapsRuntime }).google;
  return g?.maps || null;
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanAddressForSearch(address: string): string {
  return address
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(NRO|NO|N°|MZ|MZA|LT|LOTE|URB|PJ|AA\.?HH\.?|INT|DPTO|PISO|KM|ALT)\b\.?/gi, ' $1 ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreCandidate(
  formattedAddress: string,
  displayName: string,
  locationType: string,
  targetDistrict: string,
  targetAddress: string,
  targetName: string
): { score: number; reasons: string[] } {
  let score = 45;
  const reasons: string[] = [];

  if (locationType === 'ROOFTOP') {
    score += 32;
    reasons.push('Coordenada exacta (ROOFTOP)');
  } else if (locationType === 'RANGE_INTERPOLATED') {
    score += 22;
    reasons.push('Numeración interpolada en calle');
  } else if (locationType === 'GEOMETRIC_CENTER') {
    score += 12;
    reasons.push('Centro geométrico de vía/zona');
  } else {
    score += 4;
    reasons.push('Aproximación por zona');
  }

  const normFormatted = normalizeText(`${displayName} ${formattedAddress}`);
  const normDistrict = normalizeText(targetDistrict);
  if (normDistrict && normFormatted.includes(normDistrict)) {
    score += 15;
    reasons.push(`Coincide distrito ${targetDistrict}`);
  }

  const addrTokens = normalizeText(targetAddress)
    .split(' ')
    .filter((t) => t.length >= 3);
  const matchedTokens = addrTokens.filter((t) => normFormatted.includes(t));
  if (matchedTokens.length > 0) {
    const ratio = matchedTokens.length / Math.max(1, addrTokens.length);
    const pts = Math.round(ratio * 15);
    score += pts;
    reasons.push('Coincidencia de vía/numeración');
  }

  const nameTokens = normalizeText(targetName)
    .split(' ')
    .filter((t) => t.length >= 4 && !['sac', 'srl', 'eirl', 'peru'].includes(t));
  if (nameTokens.some((t) => normFormatted.includes(t))) {
    score += 8;
    reasons.push('Coincide nombre comercial');
  }

  return {
    score: Math.min(99, Math.max(15, score)),
    reasons,
  };
}

export async function geocodeClientBrowserGoogle(input: {
  name: string;
  address: string;
  district: string;
  zone: string;
  regionCode?: string;
}): Promise<{
  status: 'high_confidence' | 'partial_match' | 'not_found';
  confidenceScore: number;
  methodUsed: string;
  candidates: GeocodeCandidate[];
  bestCandidate: GeocodeCandidate | null;
}> {
  const maps = getGoogleMaps();
  if (!maps?.Geocoder) {
    return geocodeClientBrowserOSM(input);
  }

  const geocoder = new maps.Geocoder();
  const cleaned = cleanAddressForSearch(input.address);
  const queries = [
    [cleaned, input.district, input.zone, 'Peru'].filter(Boolean).join(', '),
    [input.name, input.district, 'Peru'].filter(Boolean).join(', '),
  ].filter((q, idx, arr) => q.length > 4 && arr.indexOf(q) === idx);

  const candidatesMap = new Map<string, GeocodeCandidate>();

  for (let qi = 0; qi < queries.length; qi++) {
    const q = queries[qi];
    const results = await new Promise<
      Array<{
        place_id?: string;
        formatted_address?: string;
        types?: string[];
        geometry?: {
          location?: { lat: () => number; lng: () => number };
          location_type?: string;
        };
      }>
    >((resolve) => {
      geocoder.geocode(
        {
          address: q,
          region: input.regionCode || 'pe',
          componentRestrictions: { country: 'PE' },
        },
        (res, status) => {
          if (status === 'OK' && Array.isArray(res)) {
            resolve(res);
          } else {
            resolve([]);
          }
        }
      );
    });

    for (const r of results.slice(0, 4)) {
      const lat = r.geometry?.location?.lat();
      const lng = r.geometry?.location?.lng();
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;

      const placeId = r.place_id || `g-${lat.toFixed(5)}-${lng.toFixed(5)}`;
      if (candidatesMap.has(placeId)) continue;

      const locType = r.geometry?.location_type || 'APPROXIMATE';
      const formatted = r.formatted_address || q;
      const scored = scoreCandidate(
        formatted,
        qi === 1 ? input.name : '',
        locType,
        input.district,
        input.address,
        input.name
      );

      candidatesMap.set(placeId, {
        source: qi === 0 ? 'geocoding' : 'places_name_address',
        placeId,
        displayName: formatted.split(',')[0] || input.name,
        formattedAddress: formatted,
        lat,
        lng,
        granularity: locType,
        types: Array.isArray(r.types) ? r.types : [],
        matchScore: scored.score,
        matchReasons: scored.reasons,
      });
    }

    if (candidatesMap.size > 0 && qi === 0) {
      const top = [...candidatesMap.values()].sort((a, b) => b.matchScore - a.matchScore)[0];
      if (top && top.matchScore >= 82) break;
    }
  }

  const candidates = [...candidatesMap.values()]
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 6);

  if (candidates.length === 0) {
    return geocodeClientBrowserOSM(input);
  }

  const best = candidates[0];
  const isExact = best.matchScore >= 80 && candidates.length === 1;
  return {
    status: isExact ? 'high_confidence' : 'partial_match',
    confidenceScore: best.matchScore,
    methodUsed: 'browser_google_geocoder',
    candidates,
    bestCandidate: best,
  };
}

let lastOsmCallAt = 0;

export async function geocodeClientBrowserOSM(input: {
  name: string;
  address: string;
  district: string;
  zone: string;
}): Promise<{
  status: 'high_confidence' | 'partial_match' | 'not_found';
  confidenceScore: number;
  methodUsed: string;
  candidates: GeocodeCandidate[];
  bestCandidate: GeocodeCandidate | null;
}> {
  const now = Date.now();
  const wait = Math.max(0, 650 - (now - lastOsmCallAt));
  if (wait > 0) {
    await new Promise((r) => setTimeout(r, wait));
  }
  lastOsmCallAt = Date.now();

  const cleaned = cleanAddressForSearch(input.address);
  const queries = [
    [cleaned, input.district, 'Peru'].filter(Boolean).join(', '),
    [input.district, input.zone, 'Peru'].filter(Boolean).join(', '),
  ].filter((q, idx, arr) => q.length > 3 && arr.indexOf(q) === idx);

  const candidates: GeocodeCandidate[] = [];

  for (const q of queries) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=pe&limit=4&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const rows = (await res.json()) as Array<{
        place_id?: number;
        display_name?: string;
        lat?: string;
        lon?: string;
        type?: string;
      }>;
      for (const r of rows) {
        const lat = Number(r.lat);
        const lng = Number(r.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const formatted = r.display_name || q;
        const scored = scoreCandidate(
          formatted,
          '',
          r.type === 'house' ? 'ROOFTOP' : 'GEOMETRIC_CENTER',
          input.district,
          input.address,
          input.name
        );
        candidates.push({
          source: 'geocoding',
          placeId: `osm-${r.place_id || `${lat}-${lng}`}`,
          displayName: formatted.split(',')[0] || input.name,
          formattedAddress: formatted,
          lat,
          lng,
          granularity: r.type || 'APPROXIMATE',
          types: r.type ? [r.type] : [],
          matchScore: Math.min(78, scored.score),
          matchReasons: [...scored.reasons, 'Pre-ubicación OpenStreetMap'],
        });
      }
      if (candidates.length > 0) break;
    } catch {
      // ignore network/CORS/rate limit and try next query
    }
  }

  candidates.sort((a, b) => b.matchScore - a.matchScore);
  const unique = candidates.slice(0, 5);
  if (unique.length === 0) {
    return {
      status: 'not_found',
      confidenceScore: 0,
      methodUsed: 'osm_not_found',
      candidates: [],
      bestCandidate: null,
    };
  }

  return {
    status: 'partial_match',
    confidenceScore: unique[0].matchScore,
    methodUsed: 'osm_nominatim',
    candidates: unique,
    bestCandidate: unique[0],
  };
}

export async function searchPlacesBrowser(
  query: string,
  regionCode = 'pe'
): Promise<
  Array<{
    placeId: string;
    displayName: string;
    formattedAddress: string;
    lat: number;
    lng: number;
    types: string[];
  }>
> {
  const maps = getGoogleMaps();
  if (maps?.Geocoder) {
    const geocoder = new maps.Geocoder();
    const resList = await new Promise<
      Array<{
        place_id?: string;
        formatted_address?: string;
        types?: string[];
        geometry?: { location?: { lat: () => number; lng: () => number } };
      }>
    >((resolve) => {
      geocoder.geocode(
        {
          address: query.toLowerCase().includes('peru') ? query : `${query}, Peru`,
          region: regionCode,
          componentRestrictions: { country: 'PE' },
        },
        (res, status) => {
          resolve(status === 'OK' && Array.isArray(res) ? res : []);
        }
      );
    });

    if (resList.length > 0) {
      return resList
        .map((r) => {
          const lat = r.geometry?.location?.lat();
          const lng = r.geometry?.location?.lng();
          if (typeof lat !== 'number' || typeof lng !== 'number') return null;
          const formatted = r.formatted_address || query;
          return {
            placeId: r.place_id || `g-${lat.toFixed(5)}-${lng.toFixed(5)}`,
            displayName: formatted.split(',')[0] || query,
            formattedAddress: formatted,
            lat,
            lng,
            types: Array.isArray(r.types) ? r.types : [],
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 6);
    }
  }

  const osm = await geocodeClientBrowserOSM({
    name: query,
    address: query,
    district: '',
    zone: '',
  });
  return osm.candidates.map((c) => ({
    placeId: c.placeId,
    displayName: c.displayName,
    formattedAddress: c.formattedAddress,
    lat: c.lat,
    lng: c.lng,
    types: c.types,
  }));
}

export async function computeBrowserOptimizedRoute(input: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  stops: Array<{ id: number; lat: number; lng: number }>;
  optimizeWaypointOrder: boolean;
  avoidTolls?: boolean;
  avoidHighways?: boolean;
}): Promise<{
  orderedStopIds: number[];
  legs: Array<{ distanceMeters: number; durationSeconds: number }>;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  encodedPolyline: string;
  usedFallback: boolean;
}> {
  const maps = getGoogleMaps();
  if (maps?.DirectionsService && input.stops.length > 0 && input.stops.length <= 25) {
    const svc = new maps.DirectionsService();
    const dirResult = await new Promise<{
      routes?: Array<{
        overview_polyline?: string | { points?: string };
        waypoint_order?: number[];
        legs?: Array<{ distance?: { value?: number }; duration?: { value?: number } }>;
      }>;
    } | null>((resolve) => {
      svc.route(
        {
          origin: input.origin,
          destination: input.destination,
          waypoints: input.stops.map((s) => ({
            location: { lat: s.lat, lng: s.lng },
            stopover: true,
          })),
          optimizeWaypoints: input.optimizeWaypointOrder,
          travelMode: 'DRIVING',
          avoidTolls: Boolean(input.avoidTolls),
          avoidHighways: Boolean(input.avoidHighways),
        },
        (res, status) => {
          resolve(status === 'OK' ? res : null);
        }
      );
    });

    const route = dirResult?.routes?.[0];
    if (route && Array.isArray(route.legs) && route.legs.length > 0) {
      const orderIndices =
        input.optimizeWaypointOrder &&
        Array.isArray(route.waypoint_order) &&
        route.waypoint_order.length === input.stops.length
          ? route.waypoint_order
          : input.stops.map((_, idx) => idx);

      const orderedStopIds = orderIndices.map((idx) => input.stops[idx].id);
      const legs = route.legs.map((l) => ({
        distanceMeters: Number(l.distance?.value || 0),
        durationSeconds: Number(l.duration?.value || 0),
      }));
      const totalDistanceMeters = legs.reduce((s, l) => s + l.distanceMeters, 0);
      const totalDurationSeconds = legs.reduce((s, l) => s + l.durationSeconds, 0);
      const polyRaw = route.overview_polyline;
      const encodedPolyline =
        typeof polyRaw === 'string' ? polyRaw : typeof polyRaw?.points === 'string' ? polyRaw.points : '';

      return {
        orderedStopIds,
        legs,
        totalDistanceMeters,
        totalDurationSeconds,
        encodedPolyline,
        usedFallback: false,
      };
    }
  }

  // Nearest-neighbor TSP + Haversine fallback
  const remaining = [...input.stops];
  const ordered: Array<{ id: number; lat: number; lng: number }> = [];
  let cursor = input.origin;

  if (input.optimizeWaypointOrder) {
    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = haversineKm(cursor.lat, cursor.lng, remaining[i].lat, remaining[i].lng);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const [chosen] = remaining.splice(bestIdx, 1);
      ordered.push(chosen);
      cursor = chosen;
    }
  } else {
    ordered.push(...remaining);
  }

  const points: Array<{ lat: number; lng: number }> = [
    input.origin,
    ...ordered.map((s) => ({ lat: s.lat, lng: s.lng })),
  ];
  const isReturning =
    Math.abs(input.destination.lat - input.origin.lat) < 0.0001 &&
    Math.abs(input.destination.lng - input.origin.lng) < 0.0001;
  if (isReturning) {
    points.push(input.destination);
  }

  const legs: Array<{ distanceMeters: number; durationSeconds: number }> = [];
  let totalDistanceMeters = 0;
  let totalDurationSeconds = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const km = haversineKm(points[i].lat, points[i].lng, points[i + 1].lat, points[i + 1].lng) * 1.32;
    const distanceMeters = Math.max(120, Math.round(km * 1000));
    const durationSeconds = Math.max(90, Math.round((km / 24) * 3600));
    legs.push({ distanceMeters, durationSeconds });
    totalDistanceMeters += distanceMeters;
    totalDurationSeconds += durationSeconds;
  }

  return {
    orderedStopIds: ordered.map((s) => s.id),
    legs,
    totalDistanceMeters,
    totalDurationSeconds,
    encodedPolyline: encodePolyline(points),
    usedFallback: true,
  };
}
