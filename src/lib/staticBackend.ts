import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { REAL_PDF_CLIENTS } from '../../server/realClientsData';
import {
  clusterDispatchesGeographically,
  evaluateRouteInsertion,
  haversineKm,
} from '../../server/routePlanner';
import { SAMPLE_LIMA_CLIENTS } from '../../server/sampleData';
import type {
  AppSettings,
  AuditLog,
  Client,
  ClientStats,
  DeliveryRoute,
  Dispatch,
  Driver,
  RouteStop,
  User,
  Vehicle,
} from '../types';
import {
  computeBrowserOptimizedRoute,
  geocodeClientBrowserGoogle,
  geocodeClientBrowserOSM,
  searchPlacesBrowser,
} from './browserMaps';
import { auth, db } from './firebase';
import { decodePolyline } from './polyline';

const CLIENT_CHUNK_SIZE = 450;
const ROUTE_COLORS = ['#1D4ED8', '#047857', '#B45309', '#7C3AED', '#BE123C', '#0E7490', '#4338CA', '#C2410C'];

interface StoredRoute extends Omit<DeliveryRoute, 'driver_name' | 'driver_phone' | 'vehicle_plate' | 'vehicle_label' | 'capacity_kg' | 'capacity_packages' | 'totalPackages' | 'totalWeightKg' | 'stops'> {
  stops: Array<{
    id: number;
    route_id: number;
    dispatch_id: number;
    client_id: number;
    stop_order: number;
    lat: number;
    lng: number;
    distance_from_prev_meters: number;
    duration_from_prev_sec: number;
    eta_time: string;
    service_minutes: number;
    status: 'pendiente' | 'en_camino' | 'entregado' | 'no_entregado' | 'reprogramado';
    actual_arrival_at: string | null;
    notes: string;
  }>;
}

interface WorkspaceState {
  settings: AppSettings;
  clients: Client[];
  dispatches: Dispatch[];
  vehicles: Vehicle[];
  drivers: Driver[];
  routes: StoredRoute[];
  users: User[];
  auditLogs: AuditLog[];
  gpsBreadcrumbs: Array<{ driver_id: number; route_id: number | null; lat: number; lng: number }>;
  nextIds: {
    client: number;
    dispatch: number;
    vehicle: number;
    driver: number;
    route: number;
    stop: number;
    user: number;
    audit: number;
  };
  clientsChunkCount: number;
}

let cachedState: WorkspaceState | null = null;
let initPromise: Promise<WorkspaceState> | null = null;

function nowIso(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function normalizeAddressCacheKey(address: string, district: string): string {
  const norm = (v: string) =>
    v
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const a = norm(address);
  const d = norm(district);
  return a ? `${a}|${d}` : '';
}

function addSecondsToHHMM(startHHMM: string, secondsToAdd: number): string {
  const [hStr, mStr] = (startHHMM || '08:00').split(':');
  const baseMins = (Number(hStr) || 8) * 60 + (Number(mStr) || 0);
  const totalMins = baseMins + Math.round(secondsToAdd / 60);
  const hh = Math.floor((totalMins % 1440) / 60);
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function recomputeDuplicatesInPlace(clients: Client[]): number {
  const seen = new Map<string, string>();
  let dupCount = 0;
  const sorted = [...clients].sort((a, b) => a.id - b.id);
  for (const c of sorted) {
    const key = `${normalizeStr(c.name)}|${normalizeStr(c.address)}`;
    const existingCode = seen.get(key);
    if (existingCode && existingCode !== c.code) {
      c.is_duplicate = 1;
      c.duplicate_of_code = existingCode;
      dupCount++;
    } else {
      seen.set(key, c.code);
      c.is_duplicate = 0;
      c.duplicate_of_code = '';
    }
  }
  return dupCount;
}

function createInitialState(): WorkspaceState {
  const created = nowIso();
  const settings: AppSettings = {
    depot_name: 'Almacén Central de Distribución',
    depot_address: 'Av. Argentina 2850, Cercado de Lima, Perú',
    depot_lat: '-12.0488',
    depot_lng: '-77.0715',
    region_code: 'pe',
    language_code: 'es',
    default_service_minutes: '12',
    work_start_time: '08:00',
  };

  const vehicles: Vehicle[] = [
    { id: 1, plate: 'B4K-812', label: 'Furgoneta Norte 01', type: 'Furgoneta', capacity_kg: 1200, capacity_packages: 85, max_stops: 22, active: 1 },
    { id: 2, plate: 'F7M-309', label: 'Furgoneta Sur 02', type: 'Furgoneta', capacity_kg: 1200, capacity_packages: 85, max_stops: 22, active: 1 },
    { id: 3, plate: 'C2R-541', label: 'Camión Ligero Este 03', type: 'Camión Ligero', capacity_kg: 2500, capacity_packages: 160, max_stops: 25, active: 1 },
    { id: 4, plate: 'A9T-118', label: 'Panel Express 04', type: 'Panel', capacity_kg: 800, capacity_packages: 55, max_stops: 18, active: 1 },
  ];

  const drivers: Driver[] = [
    { id: 1, code: 'REP-01', name: 'Carlos Mendoza Quispe', phone: '987 412 301', license: 'A-IIb-448120', status: 'available', vehicle_id: 1, last_lat: null, last_lng: null, last_gps_at: null, gps_sharing: 0 },
    { id: 2, code: 'REP-02', name: 'Luis Alberto Paredes', phone: '984 229 114', license: 'A-IIb-391042', status: 'available', vehicle_id: 2, last_lat: null, last_lng: null, last_gps_at: null, gps_sharing: 0 },
    { id: 3, code: 'REP-03', name: 'Jorge Ramírez Soto', phone: '991 550 872', license: 'A-IIIc-771209', status: 'available', vehicle_id: 3, last_lat: null, last_lng: null, last_gps_at: null, gps_sharing: 0 },
    { id: 4, code: 'REP-04', name: 'Miguel Ángel Torres', phone: '976 308 645', license: 'A-IIa-612094', status: 'available', vehicle_id: 4, last_lat: null, last_lng: null, last_gps_at: null, gps_sharing: 0 },
  ];

  const clients: Client[] = REAL_PDF_CLIENTS.map((c, idx) => {
    const zone = (c.department || c.province || '').trim();
    const notesParts: string[] = [];
    if (c.province && c.province !== c.department) {
      notesParts.push(`Prov: ${c.province}`);
    }
    if (c.salesperson) {
      notesParts.push(`Vendedor: ${c.salesperson}`);
    }
    return {
      id: idx + 1,
      code: c.code,
      name: c.name,
      address: c.address,
      district: c.district,
      zone,
      phone: '',
      contact_name: c.salesperson || '',
      opening_hours: '08:00-18:00',
      service_minutes: 12,
      notes: notesParts.join(' · '),
      lat: null,
      lng: null,
      place_id: null,
      formatted_address: null,
      matched_place_name: null,
      geocode_status: 'pending',
      confidence_score: 0,
      geocode_method: '',
      geocode_candidates: '[]',
      is_duplicate: 0,
      duplicate_of_code: '',
      validated_by: '',
      validated_at: null,
    };
  });

  recomputeDuplicatesInPlace(clients);

  const users: User[] = [
    { id: 1, username: 'piero.chuica@mipersa.pe', full_name: 'Piero Chuica', role: 'dispatcher', driver_id: null, active: 1, created_at: created },
    { id: 2, username: 'visitas.mipersa@gmail.com', full_name: 'Visitas Mipersa', role: 'dispatcher', driver_id: null, active: 1, created_at: created },
    { id: 3, username: 'edward@mipersa.pe', full_name: 'Edward', role: 'dispatcher', driver_id: null, active: 1, created_at: created },
  ];

  return {
    settings,
    clients,
    dispatches: [],
    vehicles,
    drivers,
    routes: [],
    users,
    auditLogs: [],
    gpsBreadcrumbs: [],
    nextIds: {
      client: clients.length + 1,
      dispatch: 1,
      vehicle: vehicles.length + 1,
      driver: drivers.length + 1,
      route: 1,
      stop: 1,
      user: users.length + 1,
      audit: 1,
    },
    clientsChunkCount: Math.max(1, Math.ceil(clients.length / CLIENT_CHUNK_SIZE)),
  };
}

function getCurrentActor(): { id: number; full_name: string; role: string; email: string } {
  const fbUser = auth.currentUser;
  const email = (fbUser?.email || 'admin@mipersa.pe').trim().toLowerCase();
  const fullName = (fbUser?.displayName || email.split('@')[0] || 'Administrador').trim();
  return { id: 1, full_name: fullName, role: 'dispatcher', email };
}

async function readShard<T>(docId: string): Promise<T | null> {
  if (!auth.currentUser) return null;
  try {
    const snap = await getDoc(doc(db, 'workspace_docs', docId));
    if (!snap.exists()) return null;
    const raw = snap.data()?.payload;
    if (typeof raw !== 'string') return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeShard(docId: string, value: unknown): Promise<void> {
  const actor = getCurrentActor();
  if (!auth.currentUser?.email) return;
  try {
    await setDoc(doc(db, 'workspace_docs', docId), {
      docId,
      payload: JSON.stringify(value),
      updatedBy: actor.email,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn(`No se pudo sincronizar ${docId} en Firestore:`, err);
  }
}

async function persistClients(state: WorkspaceState): Promise<void> {
  const neededChunks = Math.max(1, Math.ceil(state.clients.length / CLIENT_CHUNK_SIZE));
  const maxChunks = Math.max(neededChunks, state.clientsChunkCount);
  const writes: Array<Promise<void>> = [];

  for (let i = 0; i < maxChunks; i++) {
    const slice = state.clients.slice(i * CLIENT_CHUNK_SIZE, (i + 1) * CLIENT_CHUNK_SIZE);
    writes.push(writeShard(`clients_${i}`, slice));
  }
  state.clientsChunkCount = neededChunks;
  writes.push(
    writeShard('clients_meta', {
      chunkCount: neededChunks,
      nextClientId: state.nextIds.client,
    })
  );
  await Promise.all(writes);
}

async function persistOps(
  state: WorkspaceState,
  slices: Array<'settings' | 'fleet' | 'dispatches' | 'routes' | 'users' | 'audit'>
): Promise<void> {
  const writes: Array<Promise<void>> = [];
  for (const s of slices) {
    if (s === 'settings') writes.push(writeShard('settings', state.settings));
    if (s === 'fleet') {
      writes.push(
        writeShard('fleet', {
          vehicles: state.vehicles,
          drivers: state.drivers,
          nextVehicleId: state.nextIds.vehicle,
          nextDriverId: state.nextIds.driver,
        })
      );
    }
    if (s === 'dispatches') {
      writes.push(
        writeShard('dispatches', {
          dispatches: state.dispatches,
          nextDispatchId: state.nextIds.dispatch,
        })
      );
    }
    if (s === 'routes') {
      writes.push(
        writeShard('routes', {
          routes: state.routes,
          gpsBreadcrumbs: state.gpsBreadcrumbs,
          nextRouteId: state.nextIds.route,
          nextStopId: state.nextIds.stop,
        })
      );
    }
    if (s === 'users') {
      writes.push(
        writeShard('users', {
          users: state.users,
          nextUserId: state.nextIds.user,
        })
      );
    }
    if (s === 'audit') {
      writes.push(
        writeShard('audit_logs', {
          logs: state.auditLogs.slice(0, 120),
          nextAuditId: state.nextIds.audit,
        })
      );
    }
  }
  await Promise.all(writes);
}

async function ensureState(): Promise<WorkspaceState> {
  if (cachedState) return cachedState;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const base = createInitialState();
    if (!auth.currentUser) {
      cachedState = base;
      return base;
    }

    const [meta, settingsDoc, fleetDoc, dispatchDoc, routesDoc, usersDoc, auditDoc] = await Promise.all([
      readShard<{ chunkCount: number; nextClientId?: number }>('clients_meta'),
      readShard<AppSettings>('settings'),
      readShard<{ vehicles: Vehicle[]; drivers: Driver[]; nextVehicleId?: number; nextDriverId?: number }>('fleet'),
      readShard<{ dispatches: Dispatch[]; nextDispatchId?: number }>('dispatches'),
      readShard<{
        routes: StoredRoute[];
        gpsBreadcrumbs?: Array<{ driver_id: number; route_id: number | null; lat: number; lng: number }>;
        nextRouteId?: number;
        nextStopId?: number;
      }>('routes'),
      readShard<{ users: User[]; nextUserId?: number }>('users'),
      readShard<{ logs: AuditLog[]; nextAuditId?: number }>('audit_logs'),
    ]);

    if (settingsDoc) base.settings = { ...base.settings, ...settingsDoc };
    if (fleetDoc) {
      if (Array.isArray(fleetDoc.vehicles) && fleetDoc.vehicles.length > 0) base.vehicles = fleetDoc.vehicles;
      if (Array.isArray(fleetDoc.drivers) && fleetDoc.drivers.length > 0) base.drivers = fleetDoc.drivers;
      if (fleetDoc.nextVehicleId) base.nextIds.vehicle = fleetDoc.nextVehicleId;
      if (fleetDoc.nextDriverId) base.nextIds.driver = fleetDoc.nextDriverId;
    }
    if (dispatchDoc && Array.isArray(dispatchDoc.dispatches)) {
      base.dispatches = dispatchDoc.dispatches;
      if (dispatchDoc.nextDispatchId) base.nextIds.dispatch = dispatchDoc.nextDispatchId;
    }
    if (routesDoc && Array.isArray(routesDoc.routes)) {
      base.routes = routesDoc.routes;
      if (Array.isArray(routesDoc.gpsBreadcrumbs)) base.gpsBreadcrumbs = routesDoc.gpsBreadcrumbs;
      if (routesDoc.nextRouteId) base.nextIds.route = routesDoc.nextRouteId;
      if (routesDoc.nextStopId) base.nextIds.stop = routesDoc.nextStopId;
    }
    if (usersDoc && Array.isArray(usersDoc.users) && usersDoc.users.length > 0) {
      base.users = usersDoc.users;
      if (usersDoc.nextUserId) base.nextIds.user = usersDoc.nextUserId;
    }
    if (auditDoc && Array.isArray(auditDoc.logs)) {
      base.auditLogs = auditDoc.logs;
      if (auditDoc.nextAuditId) base.nextIds.audit = auditDoc.nextAuditId;
    }

    if (meta && meta.chunkCount > 0) {
      const chunkReads: Array<Promise<Client[] | null>> = [];
      for (let i = 0; i < meta.chunkCount; i++) {
        chunkReads.push(readShard<Client[]>(`clients_${i}`));
      }
      const chunks = await Promise.all(chunkReads);
      const loadedClients = chunks.flatMap((c) => (Array.isArray(c) ? c : []));
      if (loadedClients.length > 0) {
        base.clients = loadedClients;
        base.clientsChunkCount = meta.chunkCount;
        const maxId = loadedClients.reduce((m, c) => Math.max(m, c.id), 0);
        base.nextIds.client = Math.max(meta.nextClientId || 1, maxId + 1);
      } else {
        await persistClients(base);
      }
    } else {
      // First run on web/Vercel: automatically seed the 414 clients + fleet + settings into Firestore
      await Promise.all([
        persistClients(base),
        persistOps(base, ['settings', 'fleet', 'dispatches', 'routes', 'users']),
      ]);
    }

    cachedState = base;
    return base;
  })().finally(() => {
    initPromise = null;
  });

  return initPromise;
}

export function resetStaticBackendCache(): void {
  cachedState = null;
  initPromise = null;
}

function addAudit(state: WorkspaceState, action: string, entityType: string, entityId: string | number, details: string): void {
  const actor = getCurrentActor();
  state.auditLogs.unshift({
    id: state.nextIds.audit++,
    user_name: actor.full_name,
    user_role: actor.role,
    action,
    entity_type: entityType,
    entity_id: String(entityId),
    details,
    created_at: nowIso(),
  });
  if (state.auditLogs.length > 120) {
    state.auditLogs.length = 120;
  }
}

function enrichDispatches(state: WorkspaceState): Dispatch[] {
  const clientById = new Map(state.clients.map((c) => [c.id, c]));
  const driverById = new Map(state.drivers.map((d) => [d.id, d]));
  const routeById = new Map(state.routes.map((r) => [r.id, r]));

  return [...state.dispatches]
    .sort((a, b) => b.id - a.id)
    .map((d) => {
      const c = d.client_id ? clientById.get(d.client_id) : undefined;
      const dr = d.driver_id ? driverById.get(d.driver_id) : undefined;
      const rt = d.route_id ? routeById.get(d.route_id) : undefined;
      return {
        ...d,
        client_code: c?.code ?? undefined,
        client_name: c?.name ?? undefined,
        client_address: c?.address ?? undefined,
        client_district: c?.district ?? undefined,
        client_zone: c?.zone ?? undefined,
        lat: c?.lat ?? null,
        lng: c?.lng ?? null,
        geocode_status: c?.geocode_status ?? undefined,
        confidence_score: c?.confidence_score ?? undefined,
        formatted_address: c?.formatted_address ?? null,
        geocode_method: c?.geocode_method ?? undefined,
        geocode_candidates: c?.geocode_candidates ?? undefined,
        opening_hours: c?.opening_hours ?? undefined,
        service_minutes: c?.service_minutes ?? undefined,
        driver_name: dr?.name ?? null,
        route_code: rt?.code ?? null,
        route_color: rt?.color ?? null,
      };
    });
}

function enrichRoutes(state: WorkspaceState, routeDateFilter = ''): DeliveryRoute[] {
  const clientById = new Map(state.clients.map((c) => [c.id, c]));
  const dispatchById = new Map(state.dispatches.map((d) => [d.id, d]));
  const driverById = new Map(state.drivers.map((d) => [d.id, d]));
  const vehicleById = new Map(state.vehicles.map((v) => [v.id, v]));

  return [...state.routes]
    .filter((r) => !routeDateFilter || r.route_date === routeDateFilter)
    .sort((a, b) => b.id - a.id)
    .map((r) => {
      const dr = r.driver_id ? driverById.get(r.driver_id) : undefined;
      const v = r.vehicle_id ? vehicleById.get(r.vehicle_id) : undefined;
      const stops: RouteStop[] = [...r.stops]
        .sort((a, b) => a.stop_order - b.stop_order)
        .map((s) => {
          const c = clientById.get(s.client_id);
          const di = dispatchById.get(s.dispatch_id);
          return {
            ...s,
            client_code: c?.code || '',
            client_name: c?.name || '',
            client_address: c?.address || '',
            client_district: c?.district || '',
            client_phone: c?.phone || '',
            opening_hours: c?.opening_hours || '08:00-18:00',
            order_code: di?.order_code || '',
            packages: di?.packages || 1,
            weight_kg: di?.weight_kg || 10,
            priority: di?.priority || 'normal',
            time_window: di?.time_window || '08:00-18:00',
            incident_reason: di?.incident_reason || '',
            delivery_notes: di?.delivery_notes || '',
            delivered_at: di?.delivered_at || null,
          };
        });
      const totalPackages = stops.reduce((sum, s) => sum + (Number(s.packages) || 0), 0);
      const totalWeightKg = stops.reduce((sum, s) => sum + (Number(s.weight_kg) || 0), 0);
      return {
        ...r,
        driver_name: dr?.name || null,
        driver_phone: dr?.phone || undefined,
        vehicle_plate: v?.plate || null,
        vehicle_label: v?.label || null,
        capacity_kg: v?.capacity_kg || undefined,
        capacity_packages: v?.capacity_packages || undefined,
        totalPackages,
        totalWeightKg,
        stops,
      };
    });
}

async function recalculateStaticRoute(
  state: WorkspaceState,
  route: StoredRoute,
  optimizeOrder: boolean
): Promise<void> {
  const ordered = [...route.stops].sort((a, b) => a.stop_order - b.stop_order);
  if (ordered.length === 0) {
    route.total_distance_meters = 0;
    route.estimated_duration_sec = 0;
    route.encoded_polyline = '';
    route.stops = [];
    return;
  }

  const origin = { lat: route.origin_lat, lng: route.origin_lng };
  const dest = route.return_to_depot
    ? origin
    : { lat: ordered[ordered.length - 1].lat, lng: ordered[ordered.length - 1].lng };

  const computed = await computeBrowserOptimizedRoute({
    origin,
    destination: dest,
    stops: ordered.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })),
    optimizeWaypointOrder: optimizeOrder,
  });

  const stopMap = new Map(ordered.map((s) => [s.id, s]));
  let cumulativeSec = 0;
  let totalServiceSec = 0;

  const updatedStops: StoredRoute['stops'] = [];
  computed.orderedStopIds.forEach((sId, idx) => {
    const st = stopMap.get(sId)!;
    const leg = computed.legs[idx] || { distanceMeters: 0, durationSeconds: 0 };
    cumulativeSec += leg.durationSeconds;
    const eta = addSecondsToHHMM(route.start_time, cumulativeSec);
    const svcSec = (st.service_minutes || 12) * 60;
    cumulativeSec += svcSec;
    totalServiceSec += svcSec;
    updatedStops.push({
      ...st,
      stop_order: idx + 1,
      distance_from_prev_meters: leg.distanceMeters,
      duration_from_prev_sec: leg.durationSeconds,
      eta_time: eta,
    });
  });

  const totalEst = computed.totalDurationSeconds + totalServiceSec;
  route.stops = updatedStops;
  route.total_distance_meters = computed.totalDistanceMeters;
  route.estimated_duration_sec = totalEst;
  route.encoded_polyline = computed.encodedPolyline;
  route.estimated_finish_time = addSecondsToHHMM(route.start_time, totalEst);
}

export async function handleStaticBackend<T>(url: string, options: RequestInit = {}): Promise<T> {
  const state = await ensureState();
  const method = (options.method || 'GET').toUpperCase();
  const parsedUrl = new URL(url, 'http://localhost');
  const pathname = parsedUrl.pathname;
  const query = parsedUrl.searchParams;
  const body = options.body ? (JSON.parse(String(options.body)) as Record<string, unknown>) : {};

  // ---- SETTINGS ----
  if (pathname === '/api/settings' && method === 'GET') {
    const rawMapsKey = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
    const hasMapsKey = Boolean(rawMapsKey && !['none', 'null', 'undefined'].includes(rawMapsKey.toLowerCase()));
    return { settings: state.settings, hasMapsKey } as T;
  }

  if (pathname === '/api/settings' && method === 'PUT') {
    const allowedKeys: Array<keyof AppSettings> = [
      'depot_name',
      'depot_address',
      'depot_lat',
      'depot_lng',
      'region_code',
      'language_code',
      'default_service_minutes',
      'work_start_time',
    ];
    for (const k of allowedKeys) {
      if (body[k] !== undefined) {
        state.settings[k] = String(body[k]);
      }
    }
    addAudit(state, 'UPDATE_SETTINGS', 'settings', 'depot', 'Actualización de almacén/configuración');
    await persistOps(state, ['settings', 'audit']);
    return { settings: state.settings } as T;
  }

  // ---- CLIENTS ----
  if (pathname === '/api/clients' && method === 'GET') {
    const search = String(query.get('search') || '').trim();
    const district = String(query.get('district') || '').trim();
    const zone = String(query.get('zone') || '').trim();
    const geocodeStatus = String(query.get('geocodeStatus') || '').trim();
    const duplicatesOnly = query.get('duplicatesOnly') === '1';
    const hasPendingDispatch = String(query.get('hasPendingDispatch') || '').trim();
    const dispatchDate = String(query.get('dispatchDate') || '').trim();
    const limit = Math.min(2500, Math.max(10, Number(query.get('limit')) || 100));
    const offset = Math.max(0, Number(query.get('offset')) || 0);

    const pendingCounts = new Map<number, number>();
    const activeCounts = new Map<number, number>();
    const pendingClientIds = new Set<number>();
    const pendingClientIdsByDate = new Set<number>();
    const activeOrPendingClientIds = new Set<number>();

    for (const d of state.dispatches) {
      if (!d.client_id) continue;
      if (d.status === 'pendiente_asignacion') {
        pendingCounts.set(d.client_id, (pendingCounts.get(d.client_id) || 0) + 1);
        pendingClientIds.add(d.client_id);
        activeOrPendingClientIds.add(d.client_id);
        if (dispatchDate && d.batch_date === dispatchDate) {
          pendingClientIdsByDate.add(d.client_id);
        }
      } else if (d.status === 'asignado' || d.status === 'en_ruta') {
        activeCounts.set(d.client_id, (activeCounts.get(d.client_id) || 0) + 1);
        activeOrPendingClientIds.add(d.client_id);
      }
    }

    const tokens = search
      ? normalizeSearch(search).split(/\s+/).filter(Boolean).slice(0, 6)
      : [];

    const filtered = state.clients.filter((c) => {
      if (tokens.length > 0) {
        const hay = normalizeSearch(`${c.code} ${c.name} ${c.address} ${c.district} ${c.zone} ${c.contact_name}`);
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      if (district && c.district !== district) return false;
      if (zone && c.zone !== zone) return false;
      if (geocodeStatus && c.geocode_status !== geocodeStatus) return false;
      if (duplicatesOnly && !(c.is_duplicate === 1 || !c.address.trim() || !c.district.trim())) return false;
      if (hasPendingDispatch) {
        if (hasPendingDispatch === 'pending_only') {
          if (dispatchDate) {
            if (!pendingClientIdsByDate.has(c.id)) return false;
          } else if (!pendingClientIds.has(c.id)) {
            return false;
          }
        } else if (!activeOrPendingClientIds.has(c.id)) {
          return false;
        }
      }
      return true;
    });

    const page = filtered.slice(offset, offset + limit).map((c) => ({
      ...c,
      pending_dispatches: pendingCounts.get(c.id) || 0,
      active_dispatches: activeCounts.get(c.id) || 0,
    }));

    const stats: ClientStats = {
      total: state.clients.length,
      validated: state.clients.filter((c) => c.geocode_status === 'validated').length,
      highConfidence: state.clients.filter((c) => c.geocode_status === 'high_confidence').length,
      partialMatch: state.clients.filter((c) => c.geocode_status === 'partial_match').length,
      notFound: state.clients.filter((c) => c.geocode_status === 'not_found').length,
      pending: state.clients.filter((c) => c.geocode_status === 'pending').length,
      issues: state.clients.filter((c) => c.is_duplicate === 1 || !c.address.trim() || !c.district.trim()).length,
    };

    const districts = [...new Set(state.clients.map((c) => c.district.trim()).filter(Boolean))].sort();
    const zones = [...new Set(state.clients.map((c) => c.zone.trim()).filter(Boolean))].sort();

    return {
      clients: page,
      totalFiltered: filtered.length,
      stats,
      districts,
      zones,
    } as T;
  }

  if (pathname === '/api/clients/map-points' && method === 'GET') {
    const pendingCounts = new Map<number, number>();
    const activeCounts = new Map<number, number>();
    for (const d of state.dispatches) {
      if (!d.client_id) continue;
      if (d.status === 'pendiente_asignacion') pendingCounts.set(d.client_id, (pendingCounts.get(d.client_id) || 0) + 1);
      if (d.status === 'asignado' || d.status === 'en_ruta') activeCounts.set(d.client_id, (activeCounts.get(d.client_id) || 0) + 1);
    }

    const points = state.clients
      .filter((c) => c.lat !== null && c.lng !== null)
      .map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        address: c.address,
        district: c.district,
        zone: c.zone,
        phone: c.phone,
        opening_hours: c.opening_hours,
        lat: c.lat,
        lng: c.lng,
        geocode_status: c.geocode_status,
        confidence_score: c.confidence_score,
        formatted_address: c.formatted_address,
        pending_count: pendingCounts.get(c.id) || 0,
        active_count: activeCounts.get(c.id) || 0,
      }));
    return { points } as T;
  }

  if (pathname === '/api/clients' && method === 'POST') {
    const code = String(body.code || '').trim();
    const name = String(body.name || '').trim();
    const address = String(body.address || '').trim();
    if (!code || !name || !address) {
      throw new Error('Código, nombre y dirección son obligatorios.');
    }
    if (state.clients.some((c) => c.code.toLowerCase() === code.toLowerCase())) {
      throw new Error(`Ya existe un cliente con el código ${code}.`);
    }

    const district = String(body.district || '').trim();
    const zone = String(body.zone || '').trim();
    let lat = typeof body.lat === 'number' ? body.lat : null;
    let lng = typeof body.lng === 'number' ? body.lng : null;
    let geocode_status: Client['geocode_status'] = lat !== null && lng !== null ? 'validated' : 'pending';
    let confidence_score = lat !== null && lng !== null ? 100 : 0;
    let place_id = '';
    let formatted_address = '';
    let matched_place_name = '';
    let geocode_method = lat !== null ? 'manual_pin' : '';
    let geocode_candidates = '[]';

    if (lat === null && body.autoGeocode !== false) {
      const geo = await geocodeClientBrowserGoogle({
        name,
        address,
        district,
        zone,
        regionCode: state.settings.region_code || 'pe',
      });
      geocode_status = geo.status;
      confidence_score = geo.confidenceScore;
      geocode_method = geo.methodUsed;
      geocode_candidates = JSON.stringify(geo.candidates);
      if (geo.bestCandidate) {
        lat = geo.bestCandidate.lat;
        lng = geo.bestCandidate.lng;
        place_id = geo.bestCandidate.placeId;
        formatted_address = geo.bestCandidate.formattedAddress;
        matched_place_name = geo.bestCandidate.displayName;
      }
    }

    const client: Client = {
      id: state.nextIds.client++,
      code,
      name,
      address,
      district,
      zone,
      phone: String(body.phone || '').trim(),
      contact_name: String(body.contact_name || '').trim(),
      opening_hours: String(body.opening_hours || '08:00-18:00').trim(),
      service_minutes: Number(body.service_minutes) || 12,
      notes: String(body.notes || '').trim(),
      lat,
      lng,
      place_id,
      formatted_address,
      matched_place_name,
      geocode_status,
      confidence_score,
      geocode_method,
      geocode_candidates,
      is_duplicate: 0,
      duplicate_of_code: '',
      validated_by: '',
      validated_at: null,
    };

    state.clients.push(client);
    recomputeDuplicatesInPlace(state.clients);
    addAudit(state, 'CREATE_CLIENT', 'client', code, `Cliente ${name}`);
    await Promise.all([persistClients(state), persistOps(state, ['audit'])]);
    return { client } as T;
  }

  if (pathname === '/api/clients/import' && method === 'POST') {
    const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
    if (rows.length === 0) throw new Error('No se recibieron registros para importar.');

    const byCode = new Map(state.clients.map((c) => [c.code.trim().toLowerCase(), c]));
    let inserted = 0;
    let updated = 0;
    let skipped = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const code = String(r.code || '').trim() || `CLI-${String(Date.now()).slice(-4)}-${i + 1}`;
      const name = String(r.name || '').trim();
      const address = String(r.address || '').trim();
      if (!name) {
        skipped++;
        continue;
      }

      const existing = byCode.get(code.toLowerCase());
      if (existing) {
        existing.name = name;
        existing.address = address;
        existing.district = String(r.district || '').trim();
        existing.zone = String(r.zone || '').trim();
        existing.phone = String(r.phone || '').trim();
        existing.contact_name = String(r.contact_name || '').trim();
        existing.opening_hours = String(r.opening_hours || '08:00-18:00').trim();
        existing.service_minutes = Number(r.service_minutes) || 12;
        updated++;
      } else {
        const lat = typeof r.lat === 'number' && !Number.isNaN(r.lat) && r.lat !== 0 ? r.lat : null;
        const lng = typeof r.lng === 'number' && !Number.isNaN(r.lng) && r.lng !== 0 ? r.lng : null;
        const hasCoords = lat !== null && lng !== null;
        const created: Client = {
          id: state.nextIds.client++,
          code,
          name,
          address,
          district: String(r.district || '').trim(),
          zone: String(r.zone || '').trim(),
          phone: String(r.phone || '').trim(),
          contact_name: String(r.contact_name || '').trim(),
          opening_hours: String(r.opening_hours || '08:00-18:00').trim(),
          service_minutes: Number(r.service_minutes) || 12,
          notes: '',
          lat,
          lng,
          place_id: null,
          formatted_address: null,
          matched_place_name: null,
          geocode_status: hasCoords ? 'validated' : 'pending',
          confidence_score: hasCoords ? 100 : 0,
          geocode_method: hasCoords ? 'imported' : '',
          geocode_candidates: '[]',
          is_duplicate: 0,
          duplicate_of_code: '',
          validated_by: '',
          validated_at: null,
        };
        state.clients.push(created);
        byCode.set(code.toLowerCase(), created);
        inserted++;
      }
    }

    const duplicates = recomputeDuplicatesInPlace(state.clients);
    addAudit(state, 'IMPORT_CLIENTS', 'client', 'batch', `Importados: ${inserted} nuevos, ${updated} actualizados, ${skipped} omitidos`);
    await Promise.all([persistClients(state), persistOps(state, ['audit'])]);
    return { inserted, updated, skipped, duplicates } as T;
  }

  if (pathname === '/api/clients/seed-sample' && method === 'POST') {
    const mode = String(body.mode || 'real_pdf');
    const existingCodes = new Set(state.clients.map((c) => c.code.toLowerCase()));
    let inserted = 0;

    if (mode === 'real_pdf') {
      for (const c of REAL_PDF_CLIENTS) {
        if (existingCodes.has(c.code.toLowerCase())) continue;
        const zone = (c.department || c.province || '').trim();
        const notesParts: string[] = [];
        if (c.province && c.province !== c.department) notesParts.push(`Prov: ${c.province}`);
        if (c.salesperson) notesParts.push(`Vendedor: ${c.salesperson}`);
        state.clients.push({
          id: state.nextIds.client++,
          code: c.code,
          name: c.name,
          address: c.address,
          district: c.district,
          zone,
          phone: '',
          contact_name: c.salesperson || '',
          opening_hours: '08:00-18:00',
          service_minutes: 12,
          notes: notesParts.join(' · '),
          lat: null,
          lng: null,
          place_id: null,
          formatted_address: null,
          matched_place_name: null,
          geocode_status: 'pending',
          confidence_score: 0,
          geocode_method: '',
          geocode_candidates: '[]',
          is_duplicate: 0,
          duplicate_of_code: '',
          validated_by: '',
          validated_at: null,
        });
        existingCodes.add(c.code.toLowerCase());
        inserted++;
      }
    } else {
      for (const c of SAMPLE_LIMA_CLIENTS) {
        if (existingCodes.has(c.code.toLowerCase())) continue;
        state.clients.push({
          id: state.nextIds.client++,
          code: c.code,
          name: c.name,
          address: c.address,
          district: c.district,
          zone: c.zone,
          phone: c.phone,
          contact_name: c.contact_name,
          opening_hours: c.opening_hours,
          service_minutes: c.service_minutes,
          notes: '',
          lat: null,
          lng: null,
          place_id: null,
          formatted_address: null,
          matched_place_name: null,
          geocode_status: 'pending',
          confidence_score: 0,
          geocode_method: '',
          geocode_candidates: '[]',
          is_duplicate: 0,
          duplicate_of_code: '',
          validated_by: '',
          validated_at: null,
        });
        existingCodes.add(c.code.toLowerCase());
        inserted++;
      }
      if (mode === 'bulk2000') {
        const baseDistricts = [
          { d: 'Santiago de Surco', z: 'Sur', streets: ['Av. Caminos del Inca', 'Av. Benavides', 'Av. Tomás Marsano', 'Av. Los Próceres'] },
          { d: 'Miraflores', z: 'Centro-Sur', streets: ['Av. José Larco', 'Av. Pardo', 'Av. Arequipa', 'Av. Angamos Oeste'] },
          { d: 'San Isidro', z: 'Centro-Sur', streets: ['Calle Las Begonias', 'Av. Javier Prado Oeste', 'Av. Salaverry', 'Av. Conquistadores'] },
          { d: 'San Borja', z: 'Centro-Este', streets: ['Av. Aviación', 'Av. San Luis', 'Av. Primavera', 'Av. Javier Prado Este'] },
          { d: 'La Molina', z: 'Este', streets: ['Av. La Molina', 'Av. Raúl Ferrero', 'Av. Javier Prado Este', 'Av. El Corregidor'] },
          { d: 'Ate', z: 'Este', streets: ['Av. Nicolás Ayllón', 'Av. Separadora Industrial', 'Av. La Mar', 'Av. Metropolitana'] },
          { d: 'Lince', z: 'Centro', streets: ['Av. Arequipa', 'Av. Arenales', 'Av. Petit Thouars', 'Av. César Vallejo'] },
          { d: 'Chorrillos', z: 'Sur', streets: ['Av. Huaylas', 'Av. Guardia Civil', 'Av. Alameda Sur', 'Av. El Sol'] },
          { d: 'San Miguel', z: 'Oeste', streets: ['Av. La Marina', 'Av. Universitaria', 'Av. Elmer Faucett', 'Av. Venezuela'] },
        ];
        const prefixes = ['Bodega', 'Minimarket', 'Distribuidora', 'Comercial', 'Ferretería', 'Botica', 'Inversiones', 'Tienda'];
        for (let idx = 26; idx <= 2000; idx++) {
          const code = `CLI-${String(idx).padStart(4, '0')}`;
          if (existingCodes.has(code.toLowerCase())) continue;
          const dInfo = baseDistricts[idx % baseDistricts.length];
          const street = dInfo.streets[idx % dInfo.streets.length];
          const prefix = prefixes[idx % prefixes.length];
          const num = 100 + ((idx * 37) % 4800);
          state.clients.push({
            id: state.nextIds.client++,
            code,
            name: `${prefix} ${dInfo.d.split(' ')[0]} ${idx}`,
            address: `${street} ${num}`,
            district: dInfo.d,
            zone: dInfo.z,
            phone: `9${String(10000000 + idx).slice(0, 8)}`,
            contact_name: `Contacto ${idx}`,
            opening_hours: '08:00-18:00',
            service_minutes: 12,
            notes: '',
            lat: null,
            lng: null,
            place_id: null,
            formatted_address: null,
            matched_place_name: null,
            geocode_status: 'pending',
            confidence_score: 0,
            geocode_method: '',
            geocode_candidates: '[]',
            is_duplicate: 0,
            duplicate_of_code: '',
            validated_by: '',
            validated_at: null,
          });
          inserted++;
        }
      }
    }

    const duplicates = recomputeDuplicatesInPlace(state.clients);
    addAudit(state, 'SEED_CLIENTS', 'client', mode, `Cargados ${inserted} clientes (${mode})`);
    await Promise.all([persistClients(state), persistOps(state, ['audit'])]);
    return { inserted, duplicates } as T;
  }

  const clientGeocodeMatch = pathname.match(/^\/api\/clients\/(\d+)\/geocode$/);
  if (clientGeocodeMatch && method === 'POST') {
    const id = Number(clientGeocodeMatch[1]);
    const client = state.clients.find((c) => c.id === id);
    if (!client) throw new Error('Cliente no encontrado.');

    const provider = (body.provider as 'google' | 'osm') || 'google';
    const forceRefresh = Boolean(body.forceRefresh);
    const autoValidateHighConfidence = Boolean(body.autoValidateHighConfidence);
    const actor = getCurrentActor();
    const cacheKey = normalizeAddressCacheKey(client.address, client.district);

    if (!forceRefresh && cacheKey) {
      const cached = state.clients.find(
        (c) =>
          c.id !== id &&
          c.lat !== null &&
          c.lng !== null &&
          ['validated', 'high_confidence', 'partial_match'].includes(c.geocode_status) &&
          normalizeAddressCacheKey(c.address, c.district) === cacheKey
      );
      if (cached) {
        let reusedStatus: Client['geocode_status'] =
          cached.geocode_status === 'validated' ? 'high_confidence' : cached.geocode_status;
        if (autoValidateHighConfidence && reusedStatus === 'high_confidence') {
          reusedStatus = 'validated';
        }
        client.lat = cached.lat;
        client.lng = cached.lng;
        client.place_id = cached.place_id || '';
        client.formatted_address = cached.formatted_address || '';
        client.matched_place_name = cached.matched_place_name || '';
        client.geocode_status = reusedStatus;
        client.confidence_score = cached.confidence_score || 85;
        client.geocode_method = 'cache_reuse';
        client.geocode_candidates = cached.geocode_candidates || '[]';
        if (reusedStatus === 'validated') {
          client.validated_by = actor.full_name;
          client.validated_at = nowIso();
        }
        await persistClients(state);
        return { client, cached: true } as T;
      }
    }

    const result =
      provider === 'osm'
        ? await geocodeClientBrowserOSM({
            name: client.name,
            address: client.address,
            district: client.district,
            zone: client.zone,
          })
        : await geocodeClientBrowserGoogle({
            name: client.name,
            address: client.address,
            district: client.district,
            zone: client.zone,
            regionCode: state.settings.region_code || 'pe',
          });

    const best = result.bestCandidate;
    const savedMethod = provider === 'osm' ? `osm_${result.methodUsed}` : result.methodUsed;
    const finalStatus: Client['geocode_status'] =
      autoValidateHighConfidence && result.status === 'high_confidence' && best ? 'validated' : result.status;

    client.lat = best ? best.lat : null;
    client.lng = best ? best.lng : null;
    client.place_id = best ? best.placeId : '';
    client.formatted_address = best ? best.formattedAddress : '';
    client.matched_place_name = best ? best.displayName : '';
    client.geocode_status = finalStatus;
    client.confidence_score = result.confidenceScore;
    client.geocode_method = savedMethod;
    client.geocode_candidates = JSON.stringify(result.candidates);
    if (finalStatus === 'validated') {
      client.validated_by = actor.full_name;
      client.validated_at = nowIso();
    }

    await persistClients(state);
    return { client, resolution: result, provider } as T;
  }

  const clientValidateMatch = pathname.match(/^\/api\/clients\/(\d+)\/validate$/);
  if (clientValidateMatch && method === 'POST') {
    const id = Number(clientValidateMatch[1]);
    const client = state.clients.find((c) => c.id === id);
    if (!client) throw new Error('Cliente no encontrado.');
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error('Coordenadas lat/lng válidas requeridas.');

    const actor = getCurrentActor();
    client.lat = lat;
    client.lng = lng;
    client.place_id = String(body.placeId || '');
    client.formatted_address = String(body.formattedAddress || '');
    client.matched_place_name = String(body.matchedPlaceName || '');
    client.geocode_status = 'validated';
    client.confidence_score = 100;
    client.geocode_method = String(body.method || 'manual_pin');
    client.validated_by = actor.full_name;
    client.validated_at = nowIso();

    addAudit(state, 'VALIDATE_GEOCODE', 'client', id, `Ubicación validada (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
    await Promise.all([persistClients(state), persistOps(state, ['audit'])]);
    return { client } as T;
  }

  if (pathname === '/api/clients/approve-high-confidence' && method === 'POST') {
    const onlyPendingDispatches = Boolean(body.onlyPendingDispatches);
    const dispatchDate = String(body.dispatchDate || '').trim();
    const actor = getCurrentActor();
    const pendingClientIds = new Set(
      state.dispatches
        .filter((d) => d.client_id && d.status === 'pendiente_asignacion' && (!dispatchDate || d.batch_date === dispatchDate))
        .map((d) => d.client_id!)
    );

    let approvedCount = 0;
    const ts = nowIso();
    for (const c of state.clients) {
      if (c.geocode_status === 'high_confidence' && c.lat !== null && c.lng !== null) {
        if (onlyPendingDispatches && !pendingClientIds.has(c.id)) continue;
        c.geocode_status = 'validated';
        c.validated_by = actor.full_name;
        c.validated_at = ts;
        approvedCount++;
      }
    }
    addAudit(state, 'BULK_VALIDATE_GEOCODE', 'client', 'high_confidence', `${approvedCount} clientes validados masivamente`);
    await Promise.all([persistClients(state), persistOps(state, ['audit'])]);
    return { approvedCount } as T;
  }

  const clientIdMatch = pathname.match(/^\/api\/clients\/(\d+)$/);
  if (clientIdMatch && method === 'PATCH') {
    const id = Number(clientIdMatch[1]);
    const client = state.clients.find((c) => c.id === id);
    if (!client) throw new Error('Cliente no encontrado.');

    const strFields = ['code', 'name', 'address', 'district', 'zone', 'phone', 'contact_name', 'opening_hours', 'notes'] as const;
    for (const f of strFields) {
      if (body[f] !== undefined) client[f] = String(body[f]).trim();
    }
    if (body.service_minutes !== undefined) client.service_minutes = Number(body.service_minutes) || 12;
    if (typeof body.lat === 'number' && typeof body.lng === 'number') {
      client.lat = body.lat;
      client.lng = body.lng;
    }
    if (body.geocode_status) client.geocode_status = body.geocode_status as Client['geocode_status'];

    recomputeDuplicatesInPlace(state.clients);
    addAudit(state, 'UPDATE_CLIENT', 'client', id, 'Edición de ficha de cliente');
    await Promise.all([persistClients(state), persistOps(state, ['audit'])]);
    return { client } as T;
  }

  if (clientIdMatch && method === 'DELETE') {
    const id = Number(clientIdMatch[1]);
    state.clients = state.clients.filter((c) => c.id !== id);
    recomputeDuplicatesInPlace(state.clients);
    addAudit(state, 'DELETE_CLIENT', 'client', id, 'Eliminación de cliente');
    await Promise.all([persistClients(state), persistOps(state, ['audit'])]);
    return { ok: true } as T;
  }

  if (pathname === '/api/places/search' && method === 'POST') {
    const q = String(body.query || '').trim();
    if (q.length < 2) throw new Error('Consulta demasiado corta.');
    const results = await searchPlacesBrowser(q, state.settings.region_code || 'pe');
    return { results } as T;
  }

  // ---- DISPATCHES ----
  if (pathname === '/api/dispatches' && method === 'GET') {
    const status = String(query.get('status') || '').trim();
    const batchDate = String(query.get('batchDate') || '').trim();
    const search = String(query.get('search') || '').trim();
    const normQ = search ? normalizeSearch(search) : '';

    const enriched = enrichDispatches(state).filter((d) => {
      if (status && d.status !== status) return false;
      if (batchDate && d.batch_date !== batchDate) return false;
      if (normQ) {
        const hay = normalizeSearch(`${d.order_code} ${d.raw_client_name} ${d.raw_client_code} ${d.client_name || ''} ${d.client_code || ''}`);
        if (!hay.includes(normQ)) return false;
      }
      return true;
    });
    return { dispatches: enriched } as T;
  }

  if (pathname === '/api/dispatches' && method === 'POST') {
    const client = state.clients.find((c) => c.id === Number(body.clientId));
    if (!client) throw new Error('Cliente no encontrado.');
    const batchDate = String(body.batchDate || new Date().toISOString().slice(0, 10));
    const orderCode = String(body.orderCode || '').trim() || `PED-${Date.now().toString().slice(-6)}`;
    const id = state.nextIds.dispatch++;

    state.dispatches.push({
      id,
      batch_date: batchDate,
      order_code: orderCode,
      client_id: client.id,
      raw_client_code: client.code,
      raw_client_name: client.name,
      raw_address: client.address,
      raw_district: client.district,
      packages: Number(body.packages) || 1,
      weight_kg: Number(body.weightKg) || 10,
      priority: (body.priority as Dispatch['priority']) || 'normal',
      time_window: String(body.timeWindow || client.opening_hours || '08:00-18:00'),
      status: 'pendiente_asignacion',
      route_id: null,
      driver_id: null,
      incident_reason: '',
      delivery_notes: '',
      delivered_at: null,
    });
    addAudit(state, 'CREATE_DISPATCH', 'dispatch', orderCode, `Despacho para ${client.name}`);
    await persistOps(state, ['dispatches', 'audit']);
    return { id } as T;
  }

  if (pathname === '/api/dispatches/import' && method === 'POST') {
    const batchDate = String(body.batchDate || new Date().toISOString().slice(0, 10));
    const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
    if (rows.length === 0) throw new Error('Archivo sin registros de despachos.');

    const byCode = new Map(state.clients.map((c) => [c.code.trim().toLowerCase(), c]));
    const byNormName = new Map(state.clients.map((c) => [normalizeSearch(c.name), c]));
    let matched = 0;
    let unmatched = 0;
    let missingCoords = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rawCode = String(r.clientCode || '').trim();
      const rawName = String(r.clientName || '').trim();
      const orderCode =
        String(r.orderCode || '').trim() ||
        `PED-${batchDate.replace(/-/g, '')}-${String(i + 1).padStart(3, '0')}`;

      let found = rawCode ? byCode.get(rawCode.toLowerCase()) : undefined;
      if (!found && rawName) {
        const normTarget = normalizeSearch(rawName);
        found = byNormName.get(normTarget);
        if (!found) {
          found = state.clients.find(
            (c) => normalizeSearch(c.name).includes(normTarget) || normTarget.includes(normalizeSearch(c.name))
          );
        }
      }

      if (found) {
        matched++;
        if (found.lat === null || found.lng === null || found.geocode_status !== 'validated') {
          missingCoords++;
        }
      } else {
        unmatched++;
      }

      const rawPrio = String(r.priority || 'normal').toLowerCase();
      const priority: Dispatch['priority'] =
        rawPrio === 'urgente' ? 'urgente' : rawPrio === 'alta' ? 'alta' : 'normal';

      state.dispatches.push({
        id: state.nextIds.dispatch++,
        batch_date: batchDate,
        order_code: orderCode,
        client_id: found ? found.id : null,
        raw_client_code: rawCode || found?.code || '',
        raw_client_name: rawName || found?.name || '',
        raw_address: String(r.address || found?.address || '').trim(),
        raw_district: String(r.district || found?.district || '').trim(),
        packages: Number(r.packages) || 1,
        weight_kg: Number(r.weightKg) || 15,
        priority,
        time_window: String(r.timeWindow || found?.opening_hours || '08:00-18:00').trim(),
        status: 'pendiente_asignacion',
        route_id: null,
        driver_id: null,
        incident_reason: '',
        delivery_notes: '',
        delivered_at: null,
      });
    }

    addAudit(
      state,
      'IMPORT_DISPATCHES',
      'dispatch',
      batchDate,
      `Cargados ${rows.length} despachos (${matched} reconocidos, ${unmatched} sin maestro, ${missingCoords} sin coordenadas validadas)`
    );
    await persistOps(state, ['dispatches', 'audit']);
    return { total: rows.length, matched, unmatched, missingCoords } as T;
  }

  const dispatchIdMatch = pathname.match(/^\/api\/dispatches\/(\d+)$/);
  if (dispatchIdMatch && method === 'PATCH') {
    const id = Number(dispatchIdMatch[1]);
    const d = state.dispatches.find((x) => x.id === id);
    if (!d) throw new Error('Despacho no encontrado.');
    if (body.clientId !== undefined) d.client_id = Number(body.clientId);
    if (body.packages !== undefined) d.packages = Number(body.packages) || 1;
    if (body.weightKg !== undefined) d.weight_kg = Number(body.weightKg) || 10;
    if (body.priority) d.priority = body.priority as Dispatch['priority'];
    if (body.timeWindow) d.time_window = String(body.timeWindow);
    if (body.status) d.status = body.status as Dispatch['status'];
    addAudit(state, 'UPDATE_DISPATCH', 'dispatch', id, 'Actualización de despacho');
    await persistOps(state, ['dispatches', 'audit']);
    return { ok: true } as T;
  }

  if (dispatchIdMatch && method === 'DELETE') {
    const id = Number(dispatchIdMatch[1]);
    state.dispatches = state.dispatches.filter((x) => x.id !== id);
    await persistOps(state, ['dispatches']);
    return { ok: true } as T;
  }

  // ---- FLEET & USERS ----
  if (pathname === '/api/fleet' && method === 'GET') {
    const vById = new Map(state.vehicles.map((v) => [v.id, v]));
    const drivers = state.drivers.map((d) => {
      const v = d.vehicle_id ? vById.get(d.vehicle_id) : undefined;
      const activeRoutes = state.routes.filter(
        (r) => r.driver_id === d.id && (r.status === 'asignada' || r.status === 'en_curso')
      ).length;
      return {
        ...d,
        plate: v?.plate,
        vehicle_label: v?.label,
        vehicle_type: v?.type,
        capacity_kg: v?.capacity_kg,
        capacity_packages: v?.capacity_packages,
        max_stops: v?.max_stops,
        active_routes: activeRoutes,
      };
    });
    return { vehicles: state.vehicles, drivers } as T;
  }

  if (pathname === '/api/vehicles' && method === 'POST') {
    const plate = String(body.plate || '').trim().toUpperCase();
    const label = String(body.label || '').trim();
    if (!plate || !label) throw new Error('Placa y nombre del vehículo son obligatorios.');
    if (state.vehicles.some((v) => v.plate.toUpperCase() === plate)) {
      throw new Error('Ya existe un vehículo con esa placa.');
    }
    const id = state.nextIds.vehicle++;
    state.vehicles.push({
      id,
      plate,
      label,
      type: String(body.type || 'Furgoneta'),
      capacity_kg: Number(body.capacityKg) || 1200,
      capacity_packages: Number(body.capacityPackages) || 85,
      max_stops: Number(body.maxStops) || 25,
      active: 1,
    });
    addAudit(state, 'CREATE_VEHICLE', 'vehicle', plate, label);
    await persistOps(state, ['fleet', 'audit']);
    return { id } as T;
  }

  const vehIdMatch = pathname.match(/^\/api\/vehicles\/(\d+)$/);
  if (vehIdMatch && method === 'PATCH') {
    const id = Number(vehIdMatch[1]);
    const v = state.vehicles.find((x) => x.id === id);
    if (v) {
      if (body.label !== undefined) v.label = String(body.label);
      if (body.type !== undefined) v.type = String(body.type);
      if (body.capacityKg !== undefined) v.capacity_kg = Number(body.capacityKg);
      if (body.capacityPackages !== undefined) v.capacity_packages = Number(body.capacityPackages);
      if (body.maxStops !== undefined) v.max_stops = Number(body.maxStops);
      if (body.active !== undefined) v.active = body.active ? 1 : 0;
      await persistOps(state, ['fleet']);
    }
    return { ok: true } as T;
  }

  if (pathname === '/api/drivers' && method === 'POST') {
    const code = String(body.code || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    if (!code || !name) throw new Error('Código y nombre del repartidor son obligatorios.');
    if (state.drivers.some((d) => d.code.toUpperCase() === code)) {
      throw new Error('Ya existe un repartidor con ese código.');
    }
    const id = state.nextIds.driver++;
    state.drivers.push({
      id,
      code,
      name,
      phone: String(body.phone || '').trim(),
      license: String(body.license || '').trim(),
      status: 'available',
      vehicle_id: body.vehicleId ? Number(body.vehicleId) : null,
      last_lat: null,
      last_lng: null,
      last_gps_at: null,
      gps_sharing: 0,
    });
    addAudit(state, 'CREATE_DRIVER', 'driver', code, name);
    await persistOps(state, ['fleet', 'audit']);
    return { id } as T;
  }

  const drvIdMatch = pathname.match(/^\/api\/drivers\/(\d+)$/);
  if (drvIdMatch && method === 'PATCH') {
    const id = Number(drvIdMatch[1]);
    const d = state.drivers.find((x) => x.id === id);
    if (d) {
      if (body.name !== undefined) d.name = String(body.name);
      if (body.phone !== undefined) d.phone = String(body.phone);
      if (body.license !== undefined) d.license = String(body.license);
      if (body.status !== undefined) d.status = body.status as Driver['status'];
      if (body.vehicleId !== undefined) d.vehicle_id = body.vehicleId ? Number(body.vehicleId) : null;
      await persistOps(state, ['fleet']);
    }
    return { ok: true } as T;
  }

  if (pathname === '/api/users' && method === 'GET') {
    const dById = new Map(state.drivers.map((d) => [d.id, d]));
    const users = state.users.map((u) => ({
      ...u,
      driver_name: u.driver_id ? dById.get(u.driver_id)?.name || null : null,
    }));
    return { users } as T;
  }

  if (pathname === '/api/users' && method === 'POST') {
    const username = String(body.username || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const role = (body.role as User['role']) || 'driver';
    if (!username || !fullName) throw new Error('Correo y nombre completo obligatorios.');
    if (state.users.some((u) => u.username.toLowerCase() === username)) {
      throw new Error('Ese correo ya existe.');
    }
    const id = state.nextIds.user++;
    state.users.push({
      id,
      username,
      full_name: fullName,
      role,
      driver_id: role === 'driver' && body.driverId ? Number(body.driverId) : null,
      active: 1,
      created_at: nowIso(),
    });
    addAudit(state, 'CREATE_USER', 'user', username, `Rol ${role}`);
    await persistOps(state, ['users', 'audit']);
    return { id } as T;
  }

  const userIdMatch = pathname.match(/^\/api\/users\/(\d+)$/);
  if (userIdMatch && method === 'PATCH') {
    const id = Number(userIdMatch[1]);
    const u = state.users.find((x) => x.id === id);
    if (u) {
      if (body.fullName !== undefined) u.full_name = String(body.fullName);
      if (body.role !== undefined) u.role = body.role as User['role'];
      if (body.driverId !== undefined) u.driver_id = body.driverId ? Number(body.driverId) : null;
      if (body.active !== undefined) u.active = body.active ? 1 : 0;
      await persistOps(state, ['users']);
    }
    return { ok: true } as T;
  }

  // ---- ROUTE PLANNING ----
  if (pathname === '/api/routes/plan-preview' && method === 'POST') {
    const dispatchIds = Array.isArray(body.dispatchIds) ? body.dispatchIds.map(Number) : [];
    const driverIds = Array.isArray(body.driverIds) ? body.driverIds.map(Number) : [];
    const returnToDepot = body.returnToDepot !== false;
    const avoidTolls = Boolean(body.avoidTolls);
    const avoidHighways = Boolean(body.avoidHighways);

    if (dispatchIds.length === 0) throw new Error('Seleccione al menos un despacho pendiente.');
    if (driverIds.length === 0) throw new Error('Seleccione al menos un repartidor con vehículo.');

    const depot = {
      lat: Number(state.settings.depot_lat) || -12.0488,
      lng: Number(state.settings.depot_lng) || -77.0715,
      address: state.settings.depot_address || 'Almacén Central',
    };
    const routeStart = String(body.startTime || state.settings.work_start_time || '08:00');
    const clientById = new Map(state.clients.map((c) => [c.id, c]));

    const dispatches = state.dispatches
      .filter((d) => dispatchIds.includes(d.id))
      .map((d) => {
        const c = d.client_id ? clientById.get(d.client_id) : undefined;
        if (!c || c.lat === null || c.lng === null) return null;
        return {
          dispatchId: d.id,
          order_code: d.order_code,
          packages: d.packages,
          weightKg: d.weight_kg,
          priority: d.priority,
          time_window: d.time_window,
          clientId: c.id,
          clientCode: c.code,
          clientName: c.name,
          address: c.address,
          district: c.district,
          lat: c.lat,
          lng: c.lng,
          serviceMinutes: c.service_minutes || 12,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (dispatches.length === 0) {
      throw new Error('Los despachos seleccionados no tienen coordenadas validadas.');
    }

    const vById = new Map(state.vehicles.map((v) => [v.id, v]));
    const fleet = state.drivers
      .filter((d) => driverIds.includes(d.id) && d.vehicle_id && vById.has(d.vehicle_id))
      .map((d) => {
        const v = vById.get(d.vehicle_id!)!;
        return {
          driverId: d.id,
          driverName: d.name,
          vehicleId: v.id,
          vehicleLabel: v.label,
          capacityKg: v.capacity_kg,
          capacityPackages: v.capacity_packages,
          maxStops: v.max_stops,
        };
      });

    if (fleet.length === 0) {
      throw new Error('Los repartidores seleccionados deben tener un vehículo asignado.');
    }

    const clusters = clusterDispatchesGeographically(dispatches, fleet, depot);
    const dispatchById = new Map(dispatches.map((d) => [d.dispatchId, d]));
    const proposals = [];

    for (let i = 0; i < clusters.length; i++) {
      const cluster = clusters[i];
      const stopInputs = cluster.dispatches.map((d) => ({ id: d.dispatchId, lat: d.lat, lng: d.lng }));
      const last = stopInputs[stopInputs.length - 1];
      const destCoords = returnToDepot ? depot : { lat: last.lat, lng: last.lng };

      const optimized = await computeBrowserOptimizedRoute({
        origin: depot,
        destination: destCoords,
        stops: stopInputs,
        optimizeWaypointOrder: true,
        avoidTolls,
        avoidHighways,
      });

      let cumulativeSec = 0;
      const orderedStops = optimized.orderedStopIds.map((dId, idx) => {
        const dInfo = dispatchById.get(dId)!;
        const leg = optimized.legs[idx] || { distanceMeters: 0, durationSeconds: 0 };
        cumulativeSec += leg.durationSeconds;
        const eta = addSecondsToHHMM(routeStart, cumulativeSec);
        cumulativeSec += (dInfo.serviceMinutes || 12) * 60;
        return {
          stopOrder: idx + 1,
          dispatchId: dId,
          orderCode: dInfo.order_code,
          clientId: dInfo.clientId,
          clientCode: dInfo.clientCode,
          clientName: dInfo.clientName,
          address: dInfo.address,
          district: dInfo.district,
          lat: dInfo.lat,
          lng: dInfo.lng,
          packages: dInfo.packages,
          weightKg: dInfo.weightKg,
          timeWindow: dInfo.time_window,
          serviceMinutes: dInfo.serviceMinutes || 12,
          distanceFromPrevMeters: leg.distanceMeters,
          durationFromPrevSec: leg.durationSeconds,
          etaTime: eta,
        };
      });

      const returnLeg =
        returnToDepot && optimized.legs.length > orderedStops.length
          ? optimized.legs[orderedStops.length]
          : { distanceMeters: 0, durationSeconds: 0 };
      const totalServiceSec = orderedStops.reduce((acc, s) => acc + s.serviceMinutes * 60, 0);
      const totalEstimatedSec = optimized.totalDurationSeconds + totalServiceSec;

      proposals.push({
        tempId: `prop-${i + 1}`,
        name: `Ruta ${cluster.dominantZone || `Zona ${i + 1}`}`,
        zoneLabel: cluster.dominantZone,
        color: ROUTE_COLORS[i % ROUTE_COLORS.length],
        driverId: cluster.target.driverId,
        driverName: cluster.target.driverName,
        vehicleId: cluster.target.vehicleId,
        vehicleLabel: cluster.target.vehicleLabel,
        capacityKg: cluster.target.capacityKg,
        capacityPackages: cluster.target.capacityPackages,
        totalWeightKg: cluster.totalWeightKg,
        totalPackages: cluster.totalPackages,
        originLat: depot.lat,
        originLng: depot.lng,
        originAddress: depot.address,
        returnToDepot,
        totalDistanceMeters: optimized.totalDistanceMeters,
        drivingDurationSec: optimized.totalDurationSeconds,
        estimatedDurationSec: totalEstimatedSec,
        returnLegDurationSec: returnLeg.durationSeconds,
        encodedPolyline: optimized.encodedPolyline,
        startTime: routeStart,
        estimatedFinishTime: addSecondsToHHMM(routeStart, totalEstimatedSec),
        usedFallback: Boolean(optimized.usedFallback),
        stops: orderedStops,
      });
    }

    return { proposals } as T;
  }

  if (pathname === '/api/routes/confirm' && method === 'POST') {
    const routeDate = String(body.routeDate || new Date().toISOString().slice(0, 10));
    const proposals = Array.isArray(body.proposals) ? (body.proposals as Array<Record<string, unknown>>) : [];
    if (proposals.length === 0) throw new Error('No hay rutas propuestas para guardar.');

    const actor = getCurrentActor();
    const existingCnt = state.routes.filter((r) => r.route_date === routeDate).length;
    const createdIds: number[] = [];

    for (let i = 0; i < proposals.length; i++) {
      const p = proposals[i];
      const seq = existingCnt + i + 1;
      const routeId = state.nextIds.route++;
      const routeCode = `RUT-${routeDate.replace(/-/g, '')}-${String(seq).padStart(2, '0')}`;
      const pStops = Array.isArray(p.stops) ? (p.stops as Array<Record<string, unknown>>) : [];
      const driverId = Number(p.driverId);

      const newRoute: StoredRoute = {
        id: routeId,
        code: routeCode,
        route_date: routeDate,
        name: String(p.name || routeCode),
        zone_label: String(p.zoneLabel || ''),
        driver_id: driverId || null,
        vehicle_id: Number(p.vehicleId) || null,
        status: 'asignada',
        color: String(p.color || ROUTE_COLORS[i % ROUTE_COLORS.length]),
        origin_lat: Number(p.originLat),
        origin_lng: Number(p.originLng),
        origin_address: String(p.originAddress || ''),
        return_to_depot: p.returnToDepot ? 1 : 0,
        total_distance_meters: Number(p.totalDistanceMeters) || 0,
        estimated_duration_sec: Number(p.estimatedDurationSec) || 0,
        actual_duration_sec: null,
        encoded_polyline: String(p.encodedPolyline || ''),
        start_time: String(p.startTime || '08:00'),
        estimated_finish_time: String(p.estimatedFinishTime || ''),
        started_at: null,
        completed_at: null,
        created_by: actor.full_name,
        stops: pStops.map((s) => {
          const dispatchId = Number(s.dispatchId);
          const d = state.dispatches.find((x) => x.id === dispatchId);
          if (d) {
            d.status = 'asignado';
            d.route_id = routeId;
            d.driver_id = driverId || null;
          }
          return {
            id: state.nextIds.stop++,
            route_id: routeId,
            dispatch_id: dispatchId,
            client_id: Number(s.clientId),
            stop_order: Number(s.stopOrder),
            lat: Number(s.lat),
            lng: Number(s.lng),
            distance_from_prev_meters: Number(s.distanceFromPrevMeters) || 0,
            duration_from_prev_sec: Number(s.durationFromPrevSec) || 0,
            eta_time: String(s.etaTime || ''),
            service_minutes: Number(s.serviceMinutes) || 12,
            status: 'pendiente',
            actual_arrival_at: null,
            notes: '',
          };
        }),
      };

      state.routes.push(newRoute);
      createdIds.push(routeId);
    }

    addAudit(state, 'CONFIRM_ROUTES', 'route', createdIds.join(','), `Aprobadas y asignadas ${createdIds.length} rutas`);
    await persistOps(state, ['routes', 'dispatches', 'audit']);
    return { createdIds } as T;
  }

  if (pathname === '/api/routes' && method === 'GET') {
    const routeDate = String(query.get('routeDate') || '').trim();
    return { routes: enrichRoutes(state, routeDate) } as T;
  }

  const evalNearbyMatch = pathname.match(/^\/api\/routes\/(\d+)\/evaluate-nearby$/);
  if (evalNearbyMatch && method === 'GET') {
    const routeId = Number(evalNearbyMatch[1]);
    const route = state.routes.find((r) => r.id === routeId);
    if (!route) throw new Error('Ruta no encontrada.');

    const stops = [...route.stops]
      .sort((a, b) => a.stop_order - b.stop_order)
      .map((s) => ({ lat: s.lat, lng: s.lng }));
    const clientById = new Map(state.clients.map((c) => [c.id, c]));

    const candidates = state.dispatches
      .filter((d) => d.status === 'pendiente_asignacion' && d.client_id)
      .map((d) => {
        const c = clientById.get(d.client_id!);
        if (!c || c.lat === null || c.lng === null) return null;
        const evalRes = evaluateRouteInsertion(
          { lat: c.lat, lng: c.lng, serviceMinutes: c.service_minutes || 12 },
          { lat: route.origin_lat, lng: route.origin_lng },
          stops,
          Boolean(route.return_to_depot)
        );
        return {
          dispatchId: d.id,
          order_code: d.order_code,
          packages: d.packages,
          weight_kg: d.weight_kg,
          priority: d.priority,
          time_window: d.time_window,
          clientId: c.id,
          clientCode: c.code,
          clientName: c.name,
          address: c.address,
          district: c.district,
          lat: c.lat,
          lng: c.lng,
          serviceMinutes: c.service_minutes || 12,
          ...evalRes,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.addedKm - b.addedKm)
      .slice(0, 12);

    return { candidates } as T;
  }

  const insertDispMatch = pathname.match(/^\/api\/routes\/(\d+)\/insert-dispatch$/);
  if (insertDispMatch && method === 'POST') {
    const routeId = Number(insertDispMatch[1]);
    const route = state.routes.find((r) => r.id === routeId);
    const dispatch = state.dispatches.find((d) => d.id === Number(body.dispatchId));
    const client = dispatch?.client_id ? state.clients.find((c) => c.id === dispatch.client_id) : undefined;
    if (!route || !dispatch || !client || client.lat === null || client.lng === null) {
      throw new Error('Ruta o despacho inválido.');
    }

    const maxOrder = route.stops.reduce((m, s) => Math.max(m, s.stop_order), 0);
    route.stops.push({
      id: state.nextIds.stop++,
      route_id: routeId,
      dispatch_id: dispatch.id,
      client_id: client.id,
      stop_order: maxOrder + 1,
      lat: client.lat,
      lng: client.lng,
      distance_from_prev_meters: 0,
      duration_from_prev_sec: 0,
      eta_time: '',
      service_minutes: client.service_minutes || 12,
      status: 'pendiente',
      actual_arrival_at: null,
      notes: '',
    });
    dispatch.status = 'asignado';
    dispatch.route_id = routeId;
    dispatch.driver_id = route.driver_id;

    await recalculateStaticRoute(state, route, body.optimize !== false);
    addAudit(state, 'INSERT_STOP', 'route', route.code, `Incorporado despacho #${dispatch.id}`);
    await persistOps(state, ['routes', 'dispatches', 'audit']);
    return { ok: true } as T;
  }

  const reorderMatch = pathname.match(/^\/api\/routes\/(\d+)\/reorder-stops$/);
  if (reorderMatch && method === 'POST') {
    const routeId = Number(reorderMatch[1]);
    const route = state.routes.find((r) => r.id === routeId);
    if (!route) throw new Error('Ruta no encontrada.');
    const stopIds = Array.isArray(body.stopIds) ? body.stopIds.map(Number) : [];
    const optimize = Boolean(body.optimize);
    if (stopIds.length > 0 && !optimize) {
      stopIds.forEach((sId, idx) => {
        const st = route.stops.find((s) => s.id === sId);
        if (st) st.stop_order = idx + 1;
      });
    }
    await recalculateStaticRoute(state, route, optimize);
    addAudit(
      state,
      optimize ? 'REOPTIMIZE_ROUTE' : 'REORDER_STOPS',
      'route',
      routeId,
      optimize ? 'Reoptimización automática de paradas' : 'Reordenamiento manual de paradas'
    );
    await persistOps(state, ['routes', 'audit']);
    return { ok: true } as T;
  }

  const removeStopMatch = pathname.match(/^\/api\/routes\/(\d+)\/remove-stop\/(\d+)$/);
  if (removeStopMatch && method === 'POST') {
    const routeId = Number(removeStopMatch[1]);
    const stopId = Number(removeStopMatch[2]);
    const route = state.routes.find((r) => r.id === routeId);
    const stop = route?.stops.find((s) => s.id === stopId);
    if (!route || !stop) throw new Error('Parada no encontrada.');

    route.stops = route.stops.filter((s) => s.id !== stopId);
    const d = state.dispatches.find((x) => x.id === stop.dispatch_id);
    if (d) {
      d.status = 'pendiente_asignacion';
      d.route_id = null;
      d.driver_id = null;
    }
    await recalculateStaticRoute(state, route, false);
    addAudit(state, 'REMOVE_STOP', 'route', routeId, `Retirado despacho #${stop.dispatch_id} de la ruta`);
    await persistOps(state, ['routes', 'dispatches', 'audit']);
    return { ok: true } as T;
  }

  const assignRouteMatch = pathname.match(/^\/api\/routes\/(\d+)\/assign$/);
  if (assignRouteMatch && method === 'PATCH') {
    const routeId = Number(assignRouteMatch[1]);
    const route = state.routes.find((r) => r.id === routeId);
    if (route) {
      if (body.driverId !== undefined) {
        route.driver_id = body.driverId ? Number(body.driverId) : null;
        for (const d of state.dispatches) {
          if (d.route_id === routeId) d.driver_id = route.driver_id;
        }
      }
      if (body.vehicleId !== undefined) route.vehicle_id = body.vehicleId ? Number(body.vehicleId) : null;
      if (body.status) route.status = body.status as DeliveryRoute['status'];
      addAudit(state, 'ASSIGN_ROUTE', 'route', routeId, 'Reasignación de ruta');
      await persistOps(state, ['routes', 'dispatches', 'audit']);
    }
    return { ok: true } as T;
  }

  // ---- DELIVERY TRACKING ----
  const stopStatusMatch = pathname.match(/^\/api\/stops\/(\d+)\/status$/);
  if (stopStatusMatch && method === 'PATCH') {
    const stopId = Number(stopStatusMatch[1]);
    const status = body.status as RouteStop['status'] | undefined;
    if (!status) throw new Error('Estado requerido.');

    const route = state.routes.find((r) => r.stops.some((s) => s.id === stopId));
    const stop = route?.stops.find((s) => s.id === stopId);
    if (!route || !stop) throw new Error('Parada no encontrada.');

    const dispatchStatusMap: Record<string, Dispatch['status']> = {
      pendiente: 'asignado',
      en_camino: 'en_ruta',
      entregado: 'entregado',
      no_entregado: 'no_entregado',
      reprogramado: 'reprogramado',
    };
    const dStatus = dispatchStatusMap[status] || 'asignado';
    const ts = nowIso();

    stop.status = status;
    stop.notes = String(body.notes || '');
    if (['entregado', 'no_entregado', 'reprogramado'].includes(status)) {
      stop.actual_arrival_at = ts;
    }

    const d = state.dispatches.find((x) => x.id === stop.dispatch_id);
    if (d) {
      d.status = dStatus;
      d.incident_reason = String(body.incidentReason || '');
      d.delivery_notes = String(body.notes || '');
      if (dStatus === 'entregado') d.delivered_at = ts;
    }

    if (!route.started_at && ['en_camino', 'entregado', 'no_entregado'].includes(status)) {
      route.status = 'en_curso';
      route.started_at = ts;
      const drv = state.drivers.find((x) => x.id === route.driver_id);
      if (drv) drv.status = 'on_route';
    }

    const remaining = route.stops.filter((s) => s.status === 'pendiente' || s.status === 'en_camino').length;
    if (remaining === 0) {
      route.status = 'completada';
      route.completed_at = ts;
      route.actual_duration_sec = route.estimated_duration_sec;
      const drv = state.drivers.find((x) => x.id === route.driver_id);
      if (drv) drv.status = 'available';
    }

    addAudit(state, 'UPDATE_DELIVERY_STATUS', 'dispatch', stop.dispatch_id, `Estado actualizado a ${dStatus}`);
    await persistOps(state, ['routes', 'dispatches', 'fleet', 'audit']);
    return { ok: true } as T;
  }

  if (pathname === '/api/tracking/ping' && method === 'POST') {
    const targetDriverId = Number(body.driverId);
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!targetDriverId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error('Datos GPS inválidos.');
    }
    const drv = state.drivers.find((d) => d.id === targetDriverId);
    if (drv) {
      drv.last_lat = lat;
      drv.last_lng = lng;
      drv.last_gps_at = nowIso();
      drv.gps_sharing = body.gpsSharing === false ? 0 : 1;
    }
    if (body.gpsSharing !== false) {
      state.gpsBreadcrumbs.push({
        driver_id: targetDriverId,
        route_id: body.routeId ? Number(body.routeId) : null,
        lat,
        lng,
      });
    }
    await persistOps(state, ['fleet', 'routes']);
    return { ok: true } as T;
  }

  if (pathname === '/api/tracking/live' && method === 'GET') {
    const vById = new Map(state.vehicles.map((v) => [v.id, v]));
    const drivers = state.drivers.map((d) => {
      const v = d.vehicle_id ? vById.get(d.vehicle_id) : undefined;
      return {
        ...d,
        plate: v?.plate,
        vehicle_label: v?.label,
      };
    });
    return { drivers } as T;
  }

  // ---- REPORTS & AUDIT ----
  if (pathname === '/api/reports/summary' && method === 'GET') {
    const from = String(query.get('from') || '').trim();
    const to = String(query.get('to') || '').trim();
    const driverId = query.get('driverId') ? Number(query.get('driverId')) : null;
    const vehicleId = query.get('vehicleId') ? Number(query.get('vehicleId')) : null;
    const routeById = new Map(state.routes.map((r) => [r.id, r]));

    const filteredDispatches = state.dispatches.filter((d) => {
      if (from && d.batch_date < from) return false;
      if (to && d.batch_date > to) return false;
      if (driverId && d.driver_id !== driverId) return false;
      if (vehicleId) {
        const r = d.route_id ? routeById.get(d.route_id) : undefined;
        if (!r || r.vehicle_id !== vehicleId) return false;
      }
      return true;
    });

    const dispatchKpis = {
      total: filteredDispatches.length,
      pending_assignment: filteredDispatches.filter((d) => d.status === 'pendiente_asignacion').length,
      assigned: filteredDispatches.filter((d) =>
        ['asignado', 'en_ruta', 'entregado', 'no_entregado', 'reprogramado'].includes(d.status)
      ).length,
      delivered: filteredDispatches.filter((d) => d.status === 'entregado').length,
      failed: filteredDispatches.filter((d) => d.status === 'no_entregado').length,
      rescheduled: filteredDispatches.filter((d) => d.status === 'reprogramado').length,
      in_route: filteredDispatches.filter((d) => d.status === 'en_ruta').length,
    };

    const dById = new Map(state.drivers.map((d) => [d.id, d]));
    const vById = new Map(state.vehicles.map((v) => [v.id, v]));
    const cById = new Map(state.clients.map((c) => [c.id, c]));

    const filteredRoutes = state.routes.filter((r) => {
      if (from && r.route_date < from) return false;
      if (to && r.route_date > to) return false;
      if (driverId && r.driver_id !== driverId) return false;
      if (vehicleId && r.vehicle_id !== vehicleId) return false;
      return true;
    });

    const routes = filteredRoutes
      .sort((a, b) => b.route_date.localeCompare(a.route_date) || b.id - a.id)
      .map((r) => {
        const pts = state.gpsBreadcrumbs.filter((b) => b.route_id === r.id);
        let actualKm = 0;
        for (let i = 1; i < pts.length; i++) {
          actualKm += haversineKm(pts[i - 1].lat, pts[i - 1].lng, pts[i].lat, pts[i].lng);
        }
        const plannedKm = (r.total_distance_meters || 0) / 1000;
        return {
          ...r,
          driver_name: r.driver_id ? dById.get(r.driver_id)?.name || null : null,
          plate: r.vehicle_id ? vById.get(r.vehicle_id)?.plate || null : null,
          vehicle_label: r.vehicle_id ? vById.get(r.vehicle_id)?.label || null : null,
          total_stops: r.stops.length,
          delivered_stops: r.stops.filter((s) => s.status === 'entregado').length,
          failed_stops: r.stops.filter((s) => s.status === 'no_entregado').length,
          plannedKm: Number(plannedKm.toFixed(2)),
          actualTrackedKm: Number(actualKm.toFixed(2)),
          deviationKm: pts.length > 1 ? Number((actualKm - plannedKm).toFixed(2)) : 0,
          plannedPolylineCount: decodePolyline(r.encoded_polyline || '').length,
        };
      });

    const driverStats = state.drivers.map((dr) => {
      const v = dr.vehicle_id ? vById.get(dr.vehicle_id) : undefined;
      const drRoutes = filteredRoutes.filter((r) => r.driver_id === dr.id);
      const drDispatches = state.dispatches.filter((d) => d.driver_id === dr.id);
      return {
        id: dr.id,
        code: dr.code,
        name: dr.name,
        plate: v?.plate || null,
        vehicle_label: v?.label || null,
        routes_count: drRoutes.length,
        planned_km: drRoutes.reduce((s, r) => s + (r.total_distance_meters || 0) / 1000, 0),
        assigned_count: drDispatches.length,
        delivered_count: drDispatches.filter((d) => d.status === 'entregado').length,
        failed_count: drDispatches.filter((d) => d.status === 'no_entregado').length,
        rescheduled_count: drDispatches.filter((d) => d.status === 'reprogramado').length,
      };
    });

    const incidents = state.dispatches
      .filter((d) => ['no_entregado', 'reprogramado'].includes(d.status) || d.incident_reason.trim() !== '')
      .slice(-50)
      .reverse()
      .map((d) => {
        const c = d.client_id ? cById.get(d.client_id) : undefined;
        const dr = d.driver_id ? dById.get(d.driver_id) : undefined;
        return {
          order_code: d.order_code,
          status: d.status,
          incident_reason: d.incident_reason,
          delivery_notes: d.delivery_notes,
          batch_date: d.batch_date,
          client_name: c?.name || d.raw_client_name || null,
          district: c?.district || d.raw_district || null,
          driver_name: dr?.name || null,
        };
      });

    return { dispatchKpis, routes, driverStats, incidents } as T;
  }

  if (pathname === '/api/audit-logs' && method === 'GET') {
    return { logs: state.auditLogs } as T;
  }

  throw new Error(`Ruta no disponible en modo estático: ${pathname}`);
}
