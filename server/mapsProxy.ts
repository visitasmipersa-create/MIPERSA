// Google Maps Platform server-side proxy for Geocoding API v4, Places API (New), and Routes API v2.
// Keeping REST API calls server-side prevents browser CORS restrictions and protects server headers.

export interface CandidateLocation {
  source: 'geocoding' | 'places_name_address' | 'places_name_bias';
  placeId: string;
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  granularity: string;
  types: string[];
  matchScore: number;
  matchReasons: string[];
}

export interface GeolocationResolution {
  status: 'high_confidence' | 'partial_match' | 'not_found';
  confidenceScore: number;
  methodUsed: 'address' | 'name_and_address';
  bestCandidate: CandidateLocation | null;
  candidates: CandidateLocation[];
}

export class QuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

function getMapsApiKey(): string {
  return process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(av|av\.|avenida|jr|jr\.|jiron|ca|ca\.|calle|cal|psj|pasaje|mz|mza|manzana|lote|lt|nro|urb|urbanizacion|sac|s\.a\.c\.|s\.a\.c|srl|s\.r\.l\.|eirl|e\.i\.r\.l\.|sa|s\.a\.|s\.a|distribuidora|bodega|tienda|minimarket|comercial|ferreteria|botica)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanPeruvianAddress(address: string): string {
  return address
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\bNRO\.?\s*/gi, '')
    .replace(/\bMZA?\.?\s*/gi, 'Mz ')
    .replace(/\bLOTE\.?\s*/gi, 'Lt ')
    .replace(/\bLT\.?\s*/gi, 'Lt ')
    .replace(/\bCAL\.?\s*/gi, 'Calle ')
    .replace(/\bCA\.?\s*/gi, 'Calle ')
    .replace(/\bJR\.?\s*/gi, 'Jirón ')
    .replace(/\bAV\.?\s*/gi, 'Avenida ')
    .replace(/\bPSJ?\.?\s*/gi, 'Pasaje ')
    .replace(/\bURB\.?\s*/gi, 'Urbanización ')
    .replace(/\bASC\.?\s*/gi, 'Asociación ')
    .replace(/\bSEC\.?\s*/gi, 'Sector ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractPrimaryStreet(address: string): string {
  return cleanPeruvianAddress(address)
    .replace(/\b(Mz|Lt|Int|Dpto|Piso|Etapa|Sector|Urbanización|Asociación)\b[^,]*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapScore(a: string, b: string): number {
  const normA = normalizeText(a);
  const normB = normalizeText(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 100;
  if (normA.includes(normB) || normB.includes(normA)) return 88;

  const tokensA = new Set(normA.split(' ').filter((t) => t.length > 1));
  const tokensB = new Set(normB.split(' ').filter((t) => t.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let matches = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) matches++;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  const jaccard = matches / union;
  const containment = matches / Math.min(tokensA.size, tokensB.size);
  return Math.round((jaccard * 0.55 + containment * 0.45) * 100);
}

function extractStreetNumbers(s: string): string[] {
  return (s.match(/\b\d{2,5}\b/g) || []);
}

function scoreCandidate(
  clientName: string,
  clientAddress: string,
  clientDistrict: string,
  cand: Omit<CandidateLocation, 'matchScore' | 'matchReasons'>
): CandidateLocation {
  let score = 0;
  const reasons: string[] = [];

  const addrScore = tokenOverlapScore(clientAddress, cand.formattedAddress);
  const distScore = clientDistrict ? tokenOverlapScore(clientDistrict, cand.formattedAddress) : 60;
  const nameScore = cand.displayName ? tokenOverlapScore(clientName, cand.displayName) : 0;

  const clientNums = extractStreetNumbers(clientAddress);
  const candNums = extractStreetNumbers(cand.formattedAddress);
  const numMatch = clientNums.length > 0 && clientNums.some((n) => candNums.includes(n));

  if (cand.source === 'geocoding') {
    if (cand.granularity === 'ROOFTOP') {
      score += 48;
      reasons.push('Precisión exacta en edificio (ROOFTOP)');
    } else if (cand.granularity === 'RANGE_INTERPOLATED') {
      score += 36;
      reasons.push('Numeración interpolada en vía');
    } else if (cand.granularity === 'GEOMETRIC_CENTER') {
      score += 22;
      reasons.push('Centro geométrico de calle/manzana');
    } else {
      score += 10;
      reasons.push('Coincidencia aproximada de zona');
    }
    score += Math.round(addrScore * 0.35);
    if (numMatch) {
      score += 12;
      reasons.push('Coincide numeración de calle');
    }
    if (distScore >= 50) {
      score += 8;
      reasons.push('Coincide distrito');
    }
  } else {
    // Places API (New) match combining Name + Address
    score += Math.round(nameScore * 0.55);
    score += Math.round(addrScore * 0.30);
    if (nameScore >= 70) {
      reasons.push(`Nombre comercial coincidente (${nameScore}%)`);
    } else if (nameScore >= 40) {
      reasons.push(`Coincidencia parcial de nombre (${nameScore}%)`);
    }
    if (numMatch) {
      score += 10;
      reasons.push('Coincide numeración de dirección');
    }
    if (distScore >= 50) {
      score += 8;
      reasons.push('Ubicado en el distrito registrado');
    }
  }

  return {
    ...cand,
    matchScore: Math.min(100, Math.max(0, score)),
    matchReasons: reasons,
  };
}

function checkQuotaResponse(status: number, bodyText: string): void {
  if (
    status === 429 ||
    bodyText.includes('RESOURCE_EXHAUSTED') ||
    bodyText.includes('OVER_QUERY_LIMIT')
  ) {
    throw new QuotaExceededError('Google Maps Platform quota exceeded.');
  }
}

async function geocodeAddressStep1(
  addressQuery: string,
  regionCode: string,
  languageCode: string,
  apiKey: string
): Promise<Array<Omit<CandidateLocation, 'matchScore' | 'matchReasons'>>> {
  // Primary: Geocoding API v4
  const encodedAddr = encodeURIComponent(addressQuery);
  const v4Url = `https://geocode.googleapis.com/v4/geocode/address/${encodedAddr}?regionCode=${encodeURIComponent(regionCode)}&languageCode=${encodeURIComponent(languageCode)}`;

  let res: Response;
  try {
    res = await fetch(v4Url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'results.placeId,results.location,results.formattedAddress,results.granularity,results.types',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error('Error de conexión con Google Maps Geocoding. Reintente o use el modo sin cuota.');
  }

  if (res.ok) {
    const data = (await res.json()) as {
      results?: Array<{
        placeId?: string;
        formattedAddress?: string;
        location?: { latitude: number; longitude: number };
        granularity?: string;
        types?: string[];
      }>;
    };
    return (data.results || [])
      .filter((r) => r.location)
      .map((r) => ({
        source: 'geocoding' as const,
        placeId: r.placeId || '',
        displayName: r.formattedAddress || addressQuery,
        formattedAddress: r.formattedAddress || addressQuery,
        lat: r.location!.latitude,
        lng: r.location!.longitude,
        granularity: r.granularity || 'APPROXIMATE',
        types: r.types || [],
      }));
  }

  const errText = await res.text();
  checkQuotaResponse(res.status, errText);

  // Fallback: standard Geocoding REST JSON endpoint
  const fallbackUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodedAddr}&region=${encodeURIComponent(regionCode)}&language=${encodeURIComponent(languageCode)}&key=${encodeURIComponent(apiKey)}`;
  let fbRes: Response;
  try {
    fbRes = await fetch(fallbackUrl, { signal: AbortSignal.timeout(10000) });
  } catch {
    return [];
  }
  const fbText = await fbRes.text();
  checkQuotaResponse(fbRes.status, fbText);

  if (!fbRes.ok) return [];
  const fbData = JSON.parse(fbText) as {
    status?: string;
    results?: Array<{
      place_id?: string;
      formatted_address?: string;
      geometry?: { location?: { lat: number; lng: number }; location_type?: string };
      types?: string[];
    }>;
  };
  if (fbData.status === 'OVER_QUERY_LIMIT') {
    throw new QuotaExceededError('Google Geocoding API quota exceeded.');
  }

  return (fbData.results || [])
    .filter((r) => r.geometry?.location)
    .map((r) => ({
      source: 'geocoding' as const,
      placeId: r.place_id || '',
      displayName: r.formatted_address || addressQuery,
      formattedAddress: r.formatted_address || addressQuery,
      lat: r.geometry!.location!.lat,
      lng: r.geometry!.location!.lng,
      granularity: r.geometry?.location_type || 'APPROXIMATE',
      types: r.types || [],
    }));
}

export async function searchPlacesText(
  textQuery: string,
  options: {
    regionCode?: string;
    languageCode?: string;
    biasLat?: number;
    biasLng?: number;
    biasRadiusMeters?: number;
    pageSize?: number;
  } = {}
): Promise<Array<Omit<CandidateLocation, 'matchScore' | 'matchReasons'>>> {
  const apiKey = getMapsApiKey();
  if (!apiKey) {
    throw new Error('Google Maps API key no configurada en el servidor.');
  }

  const body: Record<string, unknown> = {
    textQuery,
    pageSize: options.pageSize ?? 5,
    languageCode: options.languageCode || 'es',
    regionCode: options.regionCode || 'pe',
  };

  if (options.biasLat !== undefined && options.biasLng !== undefined) {
    body.locationBias = {
      circle: {
        center: { latitude: options.biasLat, longitude: options.biasLng },
        radius: options.biasRadiusMeters ?? 5000.0,
      },
    };
  }

  let res: Response;
  try {
    res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return [];
  }

  const text = await res.text();
  checkQuotaResponse(res.status, text);

  if (!res.ok) {
    return [];
  }

  const data = JSON.parse(text) as {
    places?: Array<{
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude: number; longitude: number };
      types?: string[];
    }>;
  };

  return (data.places || [])
    .filter((p) => p.location)
    .map((p) => ({
      source: 'places_name_address' as const,
      placeId: p.id || '',
      displayName: p.displayName?.text || textQuery,
      formattedAddress: p.formattedAddress || '',
      lat: p.location!.latitude,
      lng: p.location!.longitude,
      granularity: 'ESTABLISHMENT',
      types: p.types || [],
    }));
}

export async function resolveClientGeolocation(input: {
  name: string;
  address: string;
  district?: string;
  zone?: string;
  regionCode?: string;
  languageCode?: string;
  biasLat?: number;
  biasLng?: number;
}): Promise<GeolocationResolution> {
  const apiKey = getMapsApiKey();
  if (!apiKey) {
    throw new Error('Google Maps API key no configurada en el servidor.');
  }

  const regionCode = input.regionCode || 'pe';
  const languageCode = input.languageCode || 'es';
  const cleanZone = (input.zone || '').trim();
  const cleanDistrict = (input.district || '').trim();
  const locParts = [cleanDistrict, cleanZone && cleanZone !== cleanDistrict ? cleanZone : '', 'Peru']
    .filter(Boolean)
    .join(', ');
  const normalizedAddr = cleanPeruvianAddress(input.address) || input.address;
  const fullAddress = `${normalizedAddr}, ${locParts}`;

  // STEP 1: Single optimized address query
  const addrRaw = await geocodeAddressStep1(fullAddress, regionCode, languageCode, apiKey);

  const locationContext = `${cleanDistrict} ${cleanZone}`.trim();
  const addrScored = addrRaw.map((c) =>
    scoreCandidate(input.name, input.address, locationContext, c)
  );

  let methodUsed: 'address' | 'name_and_address' = 'address';
  let allScored = [...addrScored];

  const topAddr = addrScored[0];
  const needsSecondSearch =
    addrScored.length === 0 ||
    addrScored.length > 2 ||
    !topAddr ||
    ((topAddr.granularity !== 'ROOFTOP' && topAddr.granularity !== 'RANGE_INTERPOLATED') || topAddr.matchScore < 74);

  // STEP 2: Search by commercial name + address / district (Places API New) only when needed
  if (needsSecondSearch && input.name.trim().length > 1) {
    methodUsed = 'name_and_address';
    const zoneUpper = cleanZone.toUpperCase();
    const isMetroLima = !zoneUpper || zoneUpper.includes('LIMA') || zoneUpper.includes('CALLAO');
    const biasLat = topAddr?.lat ?? (isMetroLima ? input.biasLat : undefined);
    const biasLng = topAddr?.lng ?? (isMetroLima ? input.biasLng : undefined);

    const placeQuery = `${input.name} ${normalizedAddr} ${cleanDistrict} ${cleanZone}`.trim();
    const placeRaw = await searchPlacesText(placeQuery, {
      regionCode,
      languageCode,
      biasLat,
      biasLng,
      biasRadiusMeters: 6000,
      pageSize: 5,
    });

    const placeScored = placeRaw.map((c) =>
      scoreCandidate(input.name, input.address, locationContext, c)
    );
    allScored = [...placeScored, ...addrScored];
  }

  // Deduplicate by placeId or near-identical coordinates (~15m)
  const deduped: CandidateLocation[] = [];
  for (const cand of allScored.sort((a, b) => b.matchScore - a.matchScore)) {
    const duplicate = deduped.find(
      (d) =>
        (cand.placeId && d.placeId && cand.placeId === d.placeId) ||
        (Math.abs(d.lat - cand.lat) < 0.00015 && Math.abs(d.lng - cand.lng) < 0.00015 && d.source === cand.source)
    );
    if (!duplicate) {
      deduped.push(cand);
    }
  }

  const topCandidates = deduped.slice(0, 5);
  const best = topCandidates[0] || null;
  const second = topCandidates[1] || null;

  if (!best || best.matchScore < 42) {
    return {
      status: 'not_found',
      confidenceScore: best?.matchScore ?? 0,
      methodUsed,
      bestCandidate: best,
      candidates: topCandidates,
    };
  }

  const isAmbiguous =
    second !== null &&
    best.matchScore - second.matchScore <= 10 &&
    (Math.abs(best.lat - second.lat) > 0.0012 || Math.abs(best.lng - second.lng) > 0.0012);

  if (best.matchScore >= 78 && !isAmbiguous) {
    return {
      status: 'high_confidence',
      confidenceScore: best.matchScore,
      methodUsed,
      bestCandidate: best,
      candidates: topCandidates,
    };
  }

  return {
    status: 'partial_match',
    confidenceScore: best.matchScore,
    methodUsed,
    bestCandidate: best,
    candidates: topCandidates,
  };
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    locality?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    countrycode?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

let photonBlockedUntil = 0;

async function safeFetchJson<T>(url: string, headers: Record<string, string> = {}, timeoutMs = 8000): Promise<{ ok: boolean; data: T | null; networkError: boolean }> {
  try {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return { ok: false, data: null, networkError: res.status >= 500 || res.status === 429 };
    }
    const data = (await res.json()) as T;
    return { ok: true, data, networkError: false };
  } catch {
    return { ok: false, data: null, networkError: true };
  }
}

interface ArcGISCandidate {
  address?: string;
  location?: { x?: number; y?: number };
  score?: number;
  attributes?: {
    Match_addr?: string;
    Addr_type?: string;
    PlaceName?: string;
    City?: string;
    Region?: string;
  };
}

function mapArcGISGranularity(addrType?: string): { granularity: string; isPoi: boolean } {
  const t = (addrType || '').toLowerCase();
  if (t === 'pointaddress' || t === 'subaddress' || t === 'buildingname') {
    return { granularity: 'ROOFTOP', isPoi: false };
  }
  if (t === 'poi') {
    return { granularity: 'ESTABLISHMENT', isPoi: true };
  }
  if (t === 'streetaddress' || t === 'streetint' || t === 'streetname') {
    return { granularity: 'RANGE_INTERPOLATED', isPoi: false };
  }
  if (t === 'neighborhood' || t === 'district' || t === 'postal' || t === 'postalext') {
    return { granularity: 'GEOMETRIC_CENTER', isPoi: false };
  }
  return { granularity: 'APPROXIMATE', isPoi: false };
}

async function queryArcGISWorld(
  query: string,
  limit = 5
): Promise<Array<Omit<CandidateLocation, 'matchScore' | 'matchReasons'>>> {
  const url =
    `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates` +
    `?SingleLine=${encodeURIComponent(query)}&countryCode=PER&maxLocations=${limit}` +
    `&outFields=Match_addr,Addr_type,PlaceName,City,Region&f=json`;

  const { ok, data } = await safeFetchJson<{ candidates?: ArcGISCandidate[] }>(url, {}, 8000);
  if (!ok || !data?.candidates) return [];

  return data.candidates
    .filter((c) => typeof c.location?.y === 'number' && typeof c.location?.x === 'number')
    .map((c) => {
      const lat = c.location!.y!;
      const lng = c.location!.x!;
      const attrs = c.attributes || {};
      const addrType = attrs.Addr_type || 'Locality';
      const { granularity, isPoi } = mapArcGISGranularity(addrType);
      const formattedAddress = attrs.Match_addr || c.address || query;
      const displayName = attrs.PlaceName || formattedAddress;

      return {
        source: isPoi ? ('places_name_address' as const) : ('geocoding' as const),
        placeId: `arcgis:${lat.toFixed(5)},${lng.toFixed(5)}`,
        displayName,
        formattedAddress,
        lat,
        lng,
        granularity,
        types: [addrType],
      };
    });
}

async function queryPhotonOSM(query: string, limit = 5): Promise<Array<Omit<CandidateLocation, 'matchScore' | 'matchReasons'>>> {
  if (Date.now() < photonBlockedUntil) {
    return [];
  }
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=${limit}`;
  const { ok, data, networkError } = await safeFetchJson<{ features?: PhotonFeature[] }>(
    url,
    { 'User-Agent': 'RutaGeoDistribucion/1.0' },
    5500
  );
  if (networkError) {
    photonBlockedUntil = Date.now() + 90_000;
    return [];
  }
  if (!ok || !data?.features) return [];

  return data.features
    .filter((f) => {
      const coords = f.geometry?.coordinates;
      const cc = f.properties?.countrycode?.toUpperCase();
      return Array.isArray(coords) && coords.length === 2 && (!cc || cc === 'PE');
    })
    .map((f) => {
      const p = f.properties || {};
      const [lng, lat] = f.geometry!.coordinates!;
      const streetLine = [p.street || p.name, p.housenumber].filter(Boolean).join(' ').trim();
      const addrLine = [streetLine, p.locality || p.district, p.city || p.county, p.state, 'Perú']
        .filter(Boolean)
        .join(', ');
      const isPoi = p.osm_key === 'shop' || p.osm_key === 'amenity' || p.osm_key === 'office' || p.osm_key === 'industrial';
      return {
        source: isPoi ? ('places_name_address' as const) : ('geocoding' as const),
        placeId: `osm:${p.osm_type || 'N'}:${p.osm_id || `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
        displayName: p.name || streetLine || addrLine || query,
        formattedAddress: addrLine || query,
        lat,
        lng,
        granularity: p.housenumber ? 'ROOFTOP' : streetLine ? 'RANGE_INTERPOLATED' : 'APPROXIMATE',
        types: [p.osm_key, p.osm_value].filter(Boolean) as string[],
      };
    });
}

async function queryNominatimOSM(query: string, limit = 4): Promise<Array<Omit<CandidateLocation, 'matchScore' | 'matchReasons'>>> {
  const url =
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}` +
    `&format=json&limit=${limit}&countrycodes=pe&addressdetails=1`;
  const { ok, data } = await safeFetchJson<
    Array<{
      place_id?: number;
      display_name?: string;
      lat?: string;
      lon?: string;
      type?: string;
      class?: string;
    }>
  >(url, { 'User-Agent': 'RutaGeoDistribucion/1.0 (distribucion@mipersa.pe)' }, 6000);
  if (!ok || !Array.isArray(data)) return [];

  return data
    .filter((item) => item.lat && item.lon)
    .map((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      const isRoad = item.class === 'highway' || item.type === 'house' || item.class === 'building';
      return {
        source: 'geocoding' as const,
        placeId: `nominatim:${item.place_id || `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
        displayName: item.display_name || query,
        formattedAddress: item.display_name || query,
        lat,
        lng,
        granularity: item.type === 'house' ? 'ROOFTOP' : isRoad ? 'RANGE_INTERPOLATED' : 'GEOMETRIC_CENTER',
        types: [item.class, item.type].filter(Boolean) as string[],
      };
    });
}

export async function resolveClientGeolocationOSM(input: {
  name: string;
  address: string;
  district?: string;
  zone?: string;
}): Promise<GeolocationResolution> {
  const cleanDistrict = (input.district || '').trim();
  const cleanZone = (input.zone || '').trim();
  const locParts = [cleanDistrict, cleanZone && cleanZone !== cleanDistrict ? cleanZone : '', 'Peru']
    .filter(Boolean)
    .join(', ');
  const cleanedAddr = cleanPeruvianAddress(input.address) || input.address;
  const primaryStreet = extractPrimaryStreet(input.address);
  const locationContext = `${cleanDistrict} ${cleanZone}`.trim();

  // Step 1: Primary free geocoder (ArcGIS World Geocoder) using cleaned Peruvian address
  let raw = await queryArcGISWorld(`${cleanedAddr}, ${locParts}`.trim(), 5);
  const hasStreetMatch = (list: typeof raw) =>
    list.some((c) => c.granularity === 'ROOFTOP' || c.granularity === 'RANGE_INTERPOLATED');

  if (!hasStreetMatch(raw) && primaryStreet && primaryStreet !== cleanedAddr) {
    const streetRaw = await queryArcGISWorld(`${primaryStreet}, ${locParts}`.trim(), 5);
    raw = [...streetRaw, ...raw];
  }

  // Step 2: OpenStreetMap fallback (Photon if available, plus commercial name search on ArcGIS / Nominatim)
  let methodUsed: 'address' | 'name_and_address' = 'address';
  if (!hasStreetMatch(raw)) {
    const photonRaw = await queryPhotonOSM(`${primaryStreet || cleanedAddr} ${cleanDistrict} Peru`.trim(), 4);
    raw = [...raw, ...photonRaw];
  }

  if (!hasStreetMatch(raw) && input.name.trim().length > 2) {
    methodUsed = 'name_and_address';
    const poiRaw = await queryArcGISWorld(`${input.name}, ${cleanDistrict}, Peru`.trim(), 4);
    raw = [...raw, ...poiRaw];
  }

  if (raw.length === 0) {
    const nomRaw = await queryNominatimOSM(`${primaryStreet || cleanedAddr}, ${cleanDistrict}, Peru`.trim(), 4);
    raw = [...nomRaw];
  }

  const scored = raw.map((c) => scoreCandidate(input.name, input.address, locationContext, c));
  const deduped: CandidateLocation[] = [];
  for (const cand of scored.sort((a, b) => b.matchScore - a.matchScore)) {
    const dup = deduped.find(
      (d) => Math.abs(d.lat - cand.lat) < 0.0002 && Math.abs(d.lng - cand.lng) < 0.0002
    );
    if (!dup) deduped.push(cand);
  }

  const topCandidates = deduped.slice(0, 5);
  const best = topCandidates[0] || null;

  if (!best || best.matchScore < 35) {
    return {
      status: 'not_found',
      confidenceScore: best?.matchScore ?? 0,
      methodUsed,
      bestCandidate: best,
      candidates: topCandidates,
    };
  }

  if (best.matchScore >= 76) {
    return {
      status: 'high_confidence',
      confidenceScore: best.matchScore,
      methodUsed,
      bestCandidate: best,
      candidates: topCandidates,
    };
  }

  return {
    status: 'partial_match',
    confidenceScore: best.matchScore,
    methodUsed,
    bestCandidate: best,
    candidates: topCandidates,
  };
}

export interface RouteStopInput {
  id: number;
  lat: number;
  lng: number;
}

export interface ComputedRouteResult {
  orderedStopIds: number[];
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  encodedPolyline: string;
  legs: Array<{ distanceMeters: number; durationSeconds: number }>;
  usedFallback?: boolean;
}

function parseDurationSeconds(durationStr?: string): number {
  if (!durationStr) return 0;
  const match = durationStr.match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Math.round(Number(match[1])) : 0;
}

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const q = s1 * s1 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(q)));
}

function localNearestNeighborOrder(origin: { lat: number; lng: number }, stops: RouteStopInput[]): RouteStopInput[] {
  const remaining = [...stops];
  const ordered: RouteStopInput[] = [];
  let current = origin;
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineMeters(current, remaining[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    ordered.push(next);
    current = next;
  }
  return ordered;
}

export async function computeOptimizedRoute(params: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  stops: RouteStopInput[];
  optimizeWaypointOrder: boolean;
  avoidTolls?: boolean;
  avoidHighways?: boolean;
}): Promise<ComputedRouteResult> {
  const apiKey = getMapsApiKey();
  const { origin, destination, stops, optimizeWaypointOrder } = params;

  if (stops.length === 0) {
    return {
      orderedStopIds: [],
      totalDistanceMeters: 0,
      totalDurationSeconds: 0,
      encodedPolyline: '',
      legs: [],
    };
  }

  // If >25 stops, pre-order locally and compute first 25 via Routes API (or leg segments)
  const canOptimizeViaApi = optimizeWaypointOrder && stops.length >= 2 && stops.length <= 25;
  const workingStops = stops.length > 25 ? localNearestNeighborOrder(origin, stops) : stops;

  if (!apiKey || workingStops.length > 25) {
    // Compute chunked or local road-factor estimate if >25 stops
    if (apiKey && workingStops.length > 25) {
      // Call Routes API for the ordered 25-stop chunks and concatenate metrics
      let totalDistanceMeters = 0;
      let totalDurationSeconds = 0;
      const allLegs: Array<{ distanceMeters: number; durationSeconds: number }> = [];
      let combinedPolyline = '';

      for (let i = 0; i < workingStops.length; i += 23) {
        const chunk = workingStops.slice(i, i + 23);
        const chunkOrigin = i === 0 ? origin : workingStops[i - 1];
        const chunkDest = i + 23 >= workingStops.length ? destination : workingStops[i + 23];
        const subRes = await computeSingleRoutesApiCall({
          apiKey,
          origin: chunkOrigin,
          destination: chunkDest,
          intermediates: chunk,
          optimizeWaypointOrder: false,
          avoidTolls: params.avoidTolls,
          avoidHighways: params.avoidHighways,
        });
        totalDistanceMeters += subRes.totalDistanceMeters;
        totalDurationSeconds += subRes.totalDurationSeconds;
        allLegs.push(...subRes.legs);
        if (!combinedPolyline) combinedPolyline = subRes.encodedPolyline;
      }

      return {
        orderedStopIds: workingStops.map((s) => s.id),
        totalDistanceMeters,
        totalDurationSeconds,
        encodedPolyline: combinedPolyline,
        legs: allLegs,
      };
    }

    const ordered = optimizeWaypointOrder ? localNearestNeighborOrder(origin, workingStops) : workingStops;
    let totalDist = 0;
    let totalDur = 0;
    const legs: Array<{ distanceMeters: number; durationSeconds: number }> = [];
    let prev = origin;
    for (const s of ordered) {
      const dist = Math.round(haversineMeters(prev, s) * 1.32);
      const dur = Math.round(dist / 7.2); // ~26 km/h urban speed
      totalDist += dist;
      totalDur += dur;
      legs.push({ distanceMeters: dist, durationSeconds: dur });
      prev = s;
    }
    const lastDist = Math.round(haversineMeters(prev, destination) * 1.32);
    const lastDur = Math.round(lastDist / 7.2);
    totalDist += lastDist;
    totalDur += lastDur;
    legs.push({ distanceMeters: lastDist, durationSeconds: lastDur });

    return {
      orderedStopIds: ordered.map((s) => s.id),
      totalDistanceMeters: totalDist,
      totalDurationSeconds: totalDur,
      encodedPolyline: '',
      legs,
      usedFallback: true,
    };
  }

  try {
    const res = await computeSingleRoutesApiCall({
      apiKey,
      origin,
      destination,
      intermediates: workingStops,
      optimizeWaypointOrder: canOptimizeViaApi,
      avoidTolls: params.avoidTolls,
      avoidHighways: params.avoidHighways,
    });
    return res;
  } catch (err) {
    if (err instanceof QuotaExceededError) throw err;
    // Graceful road-factor fallback if Routes API is temporarily unreachable
    const ordered = optimizeWaypointOrder ? localNearestNeighborOrder(origin, workingStops) : workingStops;
    let totalDist = 0;
    let totalDur = 0;
    const legs: Array<{ distanceMeters: number; durationSeconds: number }> = [];
    let prev = origin;
    for (const s of ordered) {
      const dist = Math.round(haversineMeters(prev, s) * 1.32);
      const dur = Math.round(dist / 7.2);
      totalDist += dist;
      totalDur += dur;
      legs.push({ distanceMeters: dist, durationSeconds: dur });
      prev = s;
    }
    const lastDist = Math.round(haversineMeters(prev, destination) * 1.32);
    const lastDur = Math.round(lastDist / 7.2);
    totalDist += lastDist;
    totalDur += lastDur;
    legs.push({ distanceMeters: lastDist, durationSeconds: lastDur });
    return {
      orderedStopIds: ordered.map((s) => s.id),
      totalDistanceMeters: totalDist,
      totalDurationSeconds: totalDur,
      encodedPolyline: '',
      legs,
      usedFallback: true,
    };
  }
}

async function computeSingleRoutesApiCall(params: {
  apiKey: string;
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  intermediates: RouteStopInput[];
  optimizeWaypointOrder: boolean;
  avoidTolls?: boolean;
  avoidHighways?: boolean;
}): Promise<ComputedRouteResult> {
  const { apiKey, origin, destination, intermediates, optimizeWaypointOrder } = params;

  const fieldMaskParts = [
    'routes.duration',
    'routes.distanceMeters',
    'routes.polyline.encodedPolyline',
    'routes.legs.duration',
    'routes.legs.distanceMeters',
  ];
  if (optimizeWaypointOrder) {
    fieldMaskParts.push('routes.optimizedIntermediateWaypointIndex');
  }

  const requestBody: Record<string, unknown> = {
    origin: {
      location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
    },
    destination: {
      location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
    },
    intermediates: intermediates.map((s) => ({
      location: { latLng: { latitude: s.lat, longitude: s.lng } },
    })),
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
    optimizeWaypointOrder,
  };

  if (params.avoidTolls || params.avoidHighways) {
    requestBody.routeModifiers = {
      avoidTolls: Boolean(params.avoidTolls),
      avoidHighways: Boolean(params.avoidHighways),
    };
  }

  const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      'X-Goog-FieldMask': fieldMaskParts.join(','),
    },
    body: JSON.stringify(requestBody),
  });

  const text = await response.text();
  checkQuotaResponse(response.status, text);

  if (!response.ok) {
    throw new Error(`Routes API error (${response.status}): ${text}`);
  }

  const data = JSON.parse(text) as {
    routes?: Array<{
      distanceMeters?: number;
      duration?: string;
      polyline?: { encodedPolyline?: string };
      optimizedIntermediateWaypointIndex?: number[];
      legs?: Array<{ distanceMeters?: number; duration?: string }>;
    }>;
  };

  const route = data.routes?.[0];
  if (!route) {
    throw new Error('Routes API returned no route');
  }

  let orderedStopIds = intermediates.map((s) => s.id);
  if (
    optimizeWaypointOrder &&
    Array.isArray(route.optimizedIntermediateWaypointIndex) &&
    route.optimizedIntermediateWaypointIndex.length === intermediates.length
  ) {
    orderedStopIds = route.optimizedIntermediateWaypointIndex.map((idx) => intermediates[idx].id);
  }

  return {
    orderedStopIds,
    totalDistanceMeters: route.distanceMeters || 0,
    totalDurationSeconds: parseDurationSeconds(route.duration),
    encodedPolyline: route.polyline?.encodedPolyline || '',
    legs: (route.legs || []).map((l) => ({
      distanceMeters: l.distanceMeters || 0,
      durationSeconds: parseDurationSeconds(l.duration),
    })),
  };
}
