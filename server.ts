import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import {
  db,
  initDatabase,
  getSettingsMap,
  logAudit,
  recomputeClientDuplicates,
  seedRealPdfClients,
} from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  requireAuth,
  requireDispatcher,
  isValidEmail,
  isAllowedLoginEmail,
  verifyFirebaseIdToken,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  resolveClientGeolocation,
  resolveClientGeolocationOSM,
  searchPlacesText,
  computeOptimizedRoute,
  QuotaExceededError,
} from './server/mapsProxy.ts';
import {
  clusterDispatchesGeographically,
  evaluateRouteInsertion,
  haversineKm,
} from './server/routePlanner.ts';
import { SAMPLE_LIMA_CLIENTS } from './server/sampleData.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '15mb' }));

const ROUTE_COLORS = ['#1D4ED8', '#047857', '#B45309', '#7C3AED', '#BE123C', '#0E7490', '#4338CA', '#C2410C'];

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function addSecondsToHHMM(startHHMM: string, secondsToAdd: number): string {
  const [hStr, mStr] = (startHHMM || '08:00').split(':');
  const baseMins = (Number(hStr) || 8) * 60 + (Number(mStr) || 0);
  const totalMins = baseMins + Math.round(secondsToAdd / 60);
  const hh = Math.floor((totalMins % 1440) / 60);
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function decodePolylinePoints(encoded: string): Array<{ lat: number; lng: number }> {
  if (!encoded) return [];
  const poly: Array<{ lat: number; lng: number }> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let b = 0;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
}

// ======================= AUTH & BOOTSTRAP =======================

app.get('/api/auth/status', (_req, res) => {
  const count = (db.prepare("SELECT COUNT(*) as cnt FROM users WHERE password_hash != ''").get() as { cnt: number }).cnt;
  res.json({
    needsSetup: count === 0,
    hasEnvPasscode: Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0),
  });
});

app.post('/api/auth/google', async (req, res) => {
  const { idToken } = req.body as { idToken?: string };
  if (!idToken || typeof idToken !== 'string') {
    res.status(400).json({ error: 'Token de Google requerido.' });
    return;
  }

  try {
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'No se pudo verificar la cuenta de Google o el correo no está verificado.' });
      return;
    }

    if (!isAllowedLoginEmail(verified.email)) {
      res.status(403).json({
        error: `Correo no autorizado (${verified.email}). Por ahora el acceso está restringido a cuentas habilitadas.`,
      });
      return;
    }

    let row = db
      .prepare('SELECT id, username, full_name, role, driver_id, active FROM users WHERE username = ?')
      .get(verified.email) as
      | {
          id: number;
          username: string;
          full_name: string;
          role: 'dispatcher' | 'driver';
          driver_id: number | null;
          active: number;
        }
      | undefined;

    if (!row) {
      const info = db
        .prepare(
          "INSERT INTO users (username, full_name, role, driver_id, password_hash, salt) VALUES (?, ?, 'dispatcher', NULL, '', '')"
        )
        .run(verified.email, verified.name);
      row = {
        id: Number(info.lastInsertRowid),
        username: verified.email,
        full_name: verified.name,
        role: 'dispatcher',
        driver_id: null,
        active: 1,
      };
    }

    if (!row.active) {
      res.status(403).json({ error: 'Esta cuenta se encuentra inactiva.' });
      return;
    }

    const user = {
      id: row.id,
      username: row.username,
      full_name: row.full_name,
      role: row.role,
      driver_id: row.driver_id,
    };
    logAudit(user, 'GOOGLE_LOGIN', 'user', user.id, `Ingreso con Google (${verified.email})`);
    const token = createSessionToken(user);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error validando acceso con Google.' });
  }
});

app.post('/api/auth/bootstrap', (req, res) => {
  const { email, username, fullName, password } = req.body as {
    email?: string;
    username?: string;
    fullName?: string;
    password?: string;
  };
  const rawEmail = (email || username || '').trim().toLowerCase();
  if (!rawEmail || !fullName || !password || password.length < 6) {
    res.status(400).json({ error: 'Ingrese correo electrónico, nombre completo y contraseña (mínimo 6 caracteres).' });
    return;
  }
  if (!isValidEmail(rawEmail)) {
    res.status(400).json({ error: 'Ingrese un correo electrónico válido.' });
    return;
  }
  if (!isAllowedLoginEmail(rawEmail)) {
    res.status(403).json({ error: 'Correo no autorizado. Por ahora el acceso está restringido a cuentas habilitadas.' });
    return;
  }

  const configuredCount = (db.prepare("SELECT COUNT(*) as cnt FROM users WHERE password_hash != ''").get() as { cnt: number }).cnt;
  if (configuredCount > 0) {
    res.status(409).json({ error: 'La cuenta de administración ya fue configurada.' });
    return;
  }

  const { hash, salt } = hashPassword(password);
  const existing = db.prepare('SELECT id, role, driver_id FROM users WHERE username = ?').get(rawEmail) as
    | { id: number; role: 'dispatcher' | 'driver'; driver_id: number | null }
    | undefined;

  let userId: number;
  if (existing) {
    db.prepare('UPDATE users SET full_name = ?, password_hash = ?, salt = ? WHERE id = ?').run(
      fullName.trim(),
      hash,
      salt,
      existing.id
    );
    userId = existing.id;
  } else {
    const info = db
      .prepare(
        'INSERT INTO users (username, full_name, role, driver_id, password_hash, salt) VALUES (?, ?, ?, NULL, ?, ?)'
      )
      .run(rawEmail, fullName.trim(), 'dispatcher', hash, salt);
    userId = Number(info.lastInsertRowid);
  }

  const user = {
    id: userId,
    username: rawEmail,
    full_name: fullName.trim(),
    role: 'dispatcher' as const,
    driver_id: null,
  };
  logAudit(user, 'BOOTSTRAP_ADMIN', 'user', user.id, `Configuración inicial de cuenta (${rawEmail})`);
  const token = createSessionToken(user);
  res.json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, username, password } = req.body as {
    email?: string;
    username?: string;
    password?: string;
  };
  const rawEmail = (email || username || '').trim().toLowerCase();
  if (!rawEmail || !password) {
    res.status(400).json({ error: 'Correo electrónico y contraseña requeridos.' });
    return;
  }
  if (!isValidEmail(rawEmail)) {
    res.status(400).json({ error: 'Ingrese un correo electrónico válido.' });
    return;
  }
  if (!isAllowedLoginEmail(rawEmail)) {
    res.status(403).json({ error: 'Correo no autorizado. Por ahora el acceso está restringido a cuentas habilitadas.' });
    return;
  }

  const row = db
    .prepare('SELECT id, username, full_name, role, driver_id, password_hash, salt, active FROM users WHERE username = ?')
    .get(rawEmail) as
    | {
        id: number;
        username: string;
        full_name: string;
        role: 'dispatcher' | 'driver';
        driver_id: number | null;
        password_hash: string;
        salt: string;
        active: number;
      }
    | undefined;

  if (!row || !row.active) {
    res.status(401).json({ error: 'Credenciales inválidas o usuario inactivo.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const validEnvPasscode =
    row.role === 'dispatcher' && envPasscode && envPasscode.length > 0 && password === envPasscode;

  if (!validEnvPasscode) {
    if (!row.password_hash || !row.salt) {
      res.status(401).json({
        error: 'Esta cuenta aún no tiene contraseña local; usa "Continuar con Google" o "Configuración inicial: Activar Administrador".',
      });
      return;
    }
    if (!verifyPassword(password, row.password_hash, row.salt)) {
      res.status(401).json({ error: 'Credenciales inválidas.' });
      return;
    }
  }

  const user = {
    id: row.id,
    username: row.username,
    full_name: row.full_name,
    role: row.role,
    driver_id: row.driver_id,
  };
  const token = createSessionToken(user);
  res.json({ token, user });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

app.get('/api/users', requireAuth, requireDispatcher, (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.id, u.username, u.full_name, u.role, u.driver_id, u.active, u.created_at, d.name as driver_name
       FROM users u LEFT JOIN drivers d ON u.driver_id = d.id ORDER BY u.id ASC`
    )
    .all();
  res.json({ users });
});

app.post('/api/users', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const { email, username, fullName, password, role, driverId } = req.body as {
    email?: string;
    username?: string;
    fullName?: string;
    password?: string;
    role?: 'dispatcher' | 'driver';
    driverId?: number | null;
  };
  const rawEmail = (email || username || '').trim().toLowerCase();
  if (!rawEmail || !isValidEmail(rawEmail) || !fullName || !password || password.length < 6 || !role) {
    res.status(400).json({ error: 'Complete todos los campos con un correo válido (contraseña mín. 6 caracteres).' });
    return;
  }
  const { hash, salt } = hashPassword(password);
  try {
    const info = db
      .prepare(
        'INSERT INTO users (username, full_name, role, driver_id, password_hash, salt) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(rawEmail, fullName.trim(), role, role === 'driver' ? driverId || null : null, hash, salt);
    logAudit(req.user!, 'CREATE_USER', 'user', Number(info.lastInsertRowid), `Correo ${rawEmail} (${role})`);
    res.json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'Este correo electrónico ya está registrado.' });
  }
});

app.patch('/api/users/:id', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { active, password, role, driverId } = req.body as {
    active?: number;
    password?: string;
    role?: 'dispatcher' | 'driver';
    driverId?: number | null;
  };

  if (password && password.length >= 6) {
    const { hash, salt } = hashPassword(password);
    db.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE id = ?').run(hash, salt, id);
  }
  if (active !== undefined) {
    db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
  }
  if (role) {
    db.prepare('UPDATE users SET role = ?, driver_id = ? WHERE id = ?').run(
      role,
      role === 'driver' ? driverId || null : null,
      id
    );
  }
  logAudit(req.user!, 'UPDATE_USER', 'user', id, 'Actualización de permisos o estado');
  res.json({ ok: true });
});

// ======================= SETTINGS =======================

app.get('/api/settings', requireAuth, (_req, res) => {
  const settings = getSettingsMap();
  const hasMapsKey = Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY);
  res.json({ settings, hasMapsKey });
});

app.put('/api/settings', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const updates = req.body as Record<string, string>;
  const allowedKeys = [
    'depot_name',
    'depot_address',
    'depot_lat',
    'depot_lng',
    'region_code',
    'language_code',
    'default_service_minutes',
    'work_start_time',
  ];
  const stmt = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)');
  const tx = db.transaction(() => {
    for (const k of allowedKeys) {
      if (updates[k] !== undefined) {
        stmt.run(k, String(updates[k]));
      }
    }
  });
  tx();
  logAudit(req.user!, 'UPDATE_SETTINGS', 'settings', 'depot', 'Actualización de almacén/configuración');
  res.json({ settings: getSettingsMap() });
});

// ======================= CLIENTS MASTER & GEOCODING =======================

app.get('/api/clients', requireAuth, (req, res) => {
  const search = String(req.query.search || '').trim();
  const district = String(req.query.district || '').trim();
  const zone = String(req.query.zone || '').trim();
  const geocodeStatus = String(req.query.geocodeStatus || '').trim();
  const duplicatesOnly = req.query.duplicatesOnly === '1';
  const hasPendingDispatch = String(req.query.hasPendingDispatch || '').trim();
  const dispatchDate = String(req.query.dispatchDate || '').trim();
  const limit = Math.min(2500, Math.max(10, Number(req.query.limit) || 100));
  const offset = Math.max(0, Number(req.query.offset) || 0);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    const tokens = search.split(/\s+/).filter(Boolean).slice(0, 6);
    for (const token of tokens) {
      conditions.push('(c.code LIKE ? OR c.name LIKE ? OR c.address LIKE ? OR c.district LIKE ? OR c.zone LIKE ? OR c.contact_name LIKE ?)');
      const like = `%${token}%`;
      params.push(like, like, like, like, like, like);
    }
  }
  if (district) {
    conditions.push('c.district = ?');
    params.push(district);
  }
  if (zone) {
    conditions.push('c.zone = ?');
    params.push(zone);
  }
  if (geocodeStatus) {
    conditions.push('c.geocode_status = ?');
    params.push(geocodeStatus);
  }
  if (duplicatesOnly) {
    conditions.push("(c.is_duplicate = 1 OR trim(c.address) = '' OR trim(c.district) = '')");
  }
  if (hasPendingDispatch) {
    if (hasPendingDispatch === 'pending_only') {
      if (dispatchDate) {
        conditions.push(
          "EXISTS (SELECT 1 FROM dispatches d WHERE d.client_id = c.id AND d.status = 'pendiente_asignacion' AND d.batch_date = ?)"
        );
        params.push(dispatchDate);
      } else {
        conditions.push(
          "EXISTS (SELECT 1 FROM dispatches d WHERE d.client_id = c.id AND d.status = 'pendiente_asignacion')"
        );
      }
    } else {
      conditions.push(
        "EXISTS (SELECT 1 FROM dispatches d WHERE d.client_id = c.id AND d.status IN ('pendiente_asignacion', 'asignado', 'en_ruta'))"
      );
    }
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalFiltered = (
    db.prepare(`SELECT COUNT(*) as cnt FROM clients c ${whereSql}`).get(...params) as { cnt: number }
  ).cnt;

  const rows = db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM dispatches d WHERE d.client_id = c.id AND d.status = 'pendiente_asignacion') as pending_dispatches,
        (SELECT COUNT(*) FROM dispatches d WHERE d.client_id = c.id AND d.status IN ('asignado', 'en_ruta')) as active_dispatches
       FROM clients c ${whereSql}
       ORDER BY c.id ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const stats = db
    .prepare(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN geocode_status = 'validated' THEN 1 ELSE 0 END) as validated,
        SUM(CASE WHEN geocode_status = 'high_confidence' THEN 1 ELSE 0 END) as highConfidence,
        SUM(CASE WHEN geocode_status = 'partial_match' THEN 1 ELSE 0 END) as partialMatch,
        SUM(CASE WHEN geocode_status = 'not_found' THEN 1 ELSE 0 END) as notFound,
        SUM(CASE WHEN geocode_status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN is_duplicate = 1 OR trim(address) = '' OR trim(district) = '' THEN 1 ELSE 0 END) as issues
      FROM clients`
    )
    .get();

  const districts = (
    db.prepare("SELECT DISTINCT district FROM clients WHERE trim(district) != '' ORDER BY district ASC").all() as Array<{
      district: string;
    }>
  ).map((d) => d.district);

  const zones = (
    db.prepare("SELECT DISTINCT zone FROM clients WHERE trim(zone) != '' ORDER BY zone ASC").all() as Array<{
      zone: string;
    }>
  ).map((z) => z.zone);

  res.json({
    clients: rows,
    totalFiltered,
    stats,
    districts,
    zones,
  });
});

app.get('/api/clients/map-points', requireAuth, (_req, res) => {
  const points = db
    .prepare(
      `SELECT c.id, c.code, c.name, c.address, c.district, c.zone, c.phone, c.opening_hours,
              c.lat, c.lng, c.geocode_status, c.confidence_score, c.formatted_address,
              (SELECT COUNT(*) FROM dispatches d WHERE d.client_id = c.id AND d.status = 'pendiente_asignacion') as pending_count,
              (SELECT COUNT(*) FROM dispatches d WHERE d.client_id = c.id AND d.status IN ('asignado', 'en_ruta')) as active_count
       FROM clients c
       WHERE c.lat IS NOT NULL AND c.lng IS NOT NULL`
    )
    .all();
  res.json({ points });
});

app.post('/api/clients', requireAuth, requireDispatcher, async (req: AuthenticatedRequest, res) => {
  const {
    code,
    name,
    address,
    district = '',
    zone = '',
    phone = '',
    contact_name = '',
    opening_hours = '08:00-18:00',
    service_minutes = 12,
    notes = '',
    lat = null,
    lng = null,
    autoGeocode = true,
  } = req.body as Record<string, unknown>;

  if (!code || !name || !address) {
    res.status(400).json({ error: 'Código, nombre y dirección son obligatorios.' });
    return;
  }

  let finalLat = typeof lat === 'number' ? lat : null;
  let finalLng = typeof lng === 'number' ? lng : null;
  let geocodeStatus = finalLat !== null && finalLng !== null ? 'validated' : 'pending';
  let confidenceScore = finalLat !== null && finalLng !== null ? 100 : 0;
  let placeId = '';
  let formattedAddress = '';
  let matchedPlaceName = '';
  let geocodeMethod = finalLat !== null ? 'manual_pin' : '';
  let candidatesJson = '[]';

  if (finalLat === null && autoGeocode) {
    try {
      const settings = getSettingsMap();
      const geo = await resolveClientGeolocation({
        name: String(name),
        address: String(address),
        district: String(district),
        zone: String(zone),
        regionCode: settings.region_code || 'pe',
        languageCode: settings.language_code || 'es',
        biasLat: Number(settings.depot_lat) || undefined,
        biasLng: Number(settings.depot_lng) || undefined,
      });
      geocodeStatus = geo.status;
      confidenceScore = geo.confidenceScore;
      geocodeMethod = geo.methodUsed;
      candidatesJson = JSON.stringify(geo.candidates);
      if (geo.bestCandidate) {
        finalLat = geo.bestCandidate.lat;
        finalLng = geo.bestCandidate.lng;
        placeId = geo.bestCandidate.placeId;
        formattedAddress = geo.bestCandidate.formattedAddress;
        matchedPlaceName = geo.bestCandidate.displayName;
      }
    } catch (err) {
      if (err instanceof QuotaExceededError) {
        res.status(429).json({ error: 'Cuota de Google Maps excedida.', quotaExceeded: true });
        return;
      }
    }
  }

  try {
    const info = db
      .prepare(
        `INSERT INTO clients (
          code, name, address, district, zone, phone, contact_name, opening_hours, service_minutes, notes,
          lat, lng, place_id, formatted_address, matched_place_name, geocode_status, confidence_score,
          geocode_method, geocode_candidates
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(code).trim(),
        String(name).trim(),
        String(address).trim(),
        String(district).trim(),
        String(zone).trim(),
        String(phone).trim(),
        String(contact_name).trim(),
        String(opening_hours).trim(),
        Number(service_minutes) || 12,
        String(notes).trim(),
        finalLat,
        finalLng,
        placeId,
        formattedAddress,
        matchedPlaceName,
        geocodeStatus,
        confidenceScore,
        geocodeMethod,
        candidatesJson
      );
    recomputeClientDuplicates();
    logAudit(req.user!, 'CREATE_CLIENT', 'client', String(code), `Cliente ${name}`);
    const created = db.prepare('SELECT * FROM clients WHERE id = ?').get(Number(info.lastInsertRowid));
    res.json({ client: created });
  } catch {
    res.status(409).json({ error: `Ya existe un cliente con el código ${code}.` });
  }
});

app.post('/api/clients/import', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const { rows } = req.body as {
    rows?: Array<{
      code?: string;
      name?: string;
      address?: string;
      district?: string;
      zone?: string;
      phone?: string;
      contact_name?: string;
      opening_hours?: string;
      service_minutes?: number;
      lat?: number | null;
      lng?: number | null;
    }>;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'No se recibieron registros para importar.' });
    return;
  }

  const findStmt = db.prepare('SELECT id, lat, lng, geocode_status FROM clients WHERE code = ?');
  const insertStmt = db.prepare(
    `INSERT INTO clients (code, name, address, district, zone, phone, contact_name, opening_hours, service_minutes, lat, lng, geocode_status, confidence_score, geocode_method)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const updateStmt = db.prepare(
    `UPDATE clients SET name = ?, address = ?, district = ?, zone = ?, phone = ?, contact_name = ?, opening_hours = ?, service_minutes = ?, updated_at = datetime('now')
     WHERE id = ?`
  );

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  const tx = db.transaction(() => {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const code = String(r.code || '').trim() || `CLI-${String(Date.now()).slice(-4)}-${i + 1}`;
      const name = String(r.name || '').trim();
      const address = String(r.address || '').trim();
      if (!name) {
        skipped++;
        continue;
      }

      const existing = findStmt.get(code) as
        | { id: number; lat: number | null; lng: number | null; geocode_status: string }
        | undefined;

      if (existing) {
        updateStmt.run(
          name,
          address,
          String(r.district || '').trim(),
          String(r.zone || '').trim(),
          String(r.phone || '').trim(),
          String(r.contact_name || '').trim(),
          String(r.opening_hours || '08:00-18:00').trim(),
          Number(r.service_minutes) || 12,
          existing.id
        );
        updated++;
      } else {
        const hasCoords =
          typeof r.lat === 'number' &&
          typeof r.lng === 'number' &&
          !Number.isNaN(r.lat) &&
          !Number.isNaN(r.lng) &&
          r.lat !== 0 &&
          r.lng !== 0;
        insertStmt.run(
          code,
          name,
          address,
          String(r.district || '').trim(),
          String(r.zone || '').trim(),
          String(r.phone || '').trim(),
          String(r.contact_name || '').trim(),
          String(r.opening_hours || '08:00-18:00').trim(),
          Number(r.service_minutes) || 12,
          hasCoords ? r.lat : null,
          hasCoords ? r.lng : null,
          hasCoords ? 'validated' : 'pending',
          hasCoords ? 100 : 0,
          hasCoords ? 'imported' : ''
        );
        inserted++;
      }
    }
  });

  tx();
  const duplicates = recomputeClientDuplicates();
  logAudit(
    req.user!,
    'IMPORT_CLIENTS',
    'client',
    'batch',
    `Importados: ${inserted} nuevos, ${updated} actualizados, ${skipped} omitidos`
  );

  res.json({ inserted, updated, skipped, duplicates });
});

app.post('/api/clients/seed-sample', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const { mode = 'real_pdf' } = (req.body || {}) as { mode?: 'real_pdf' | 'standard' | 'bulk2000' };

  if (mode === 'real_pdf') {
    const result = seedRealPdfClients();
    logAudit(req.user!, 'SEED_REAL_PDF_CLIENTS', 'client', mode, `Cargados ${result.inserted} clientes reales del padrón PDF`);
    res.json(result);
    return;
  }

  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO clients (code, name, address, district, zone, phone, contact_name, opening_hours, service_minutes, geocode_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
  );

  let inserted = 0;
  const tx = db.transaction(() => {
    for (const c of SAMPLE_LIMA_CLIENTS) {
      const info = insertStmt.run(
        c.code,
        c.name,
        c.address,
        c.district,
        c.zone,
        c.phone,
        c.contact_name,
        c.opening_hours,
        c.service_minutes
      );
      if (info.changes > 0) inserted++;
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
        const dInfo = baseDistricts[idx % baseDistricts.length];
        const street = dInfo.streets[idx % dInfo.streets.length];
        const prefix = prefixes[idx % prefixes.length];
        const num = 100 + ((idx * 37) % 4800);
        const code = `CLI-${String(idx).padStart(4, '0')}`;
        const info = insertStmt.run(
          code,
          `${prefix} ${dInfo.d.split(' ')[0]} ${idx}`,
          `${street} ${num}`,
          dInfo.d,
          dInfo.z,
          `9${String(10000000 + idx).slice(0, 8)}`,
          `Contacto ${idx}`,
          '08:00-18:00',
          12
        );
        if (info.changes > 0) inserted++;
      }
    }
  });
  tx();
  const duplicates = recomputeClientDuplicates();
  logAudit(req.user!, 'SEED_SAMPLE_CLIENTS', 'client', mode, `Cargados ${inserted} clientes de muestra`);
  res.json({ inserted, duplicates });
});

app.patch('/api/clients/:id', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }

  const allowed = [
    'code',
    'name',
    'address',
    'district',
    'zone',
    'phone',
    'contact_name',
    'opening_hours',
    'service_minutes',
    'notes',
  ];
  const body = req.body as Record<string, unknown>;
  const sets: string[] = ["updated_at = datetime('now')"];
  const params: unknown[] = [];

  for (const field of allowed) {
    if (body[field] !== undefined) {
      sets.push(`${field} = ?`);
      params.push(field === 'service_minutes' ? Number(body[field]) || 12 : String(body[field]).trim());
    }
  }

  if (typeof body.lat === 'number' && typeof body.lng === 'number') {
    sets.push('lat = ?', 'lng = ?');
    params.push(body.lat, body.lng);
  }
  if (body.geocode_status) {
    sets.push('geocode_status = ?');
    params.push(String(body.geocode_status));
  }

  params.push(id);
  db.prepare(`UPDATE clients SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  recomputeClientDuplicates();
  logAudit(req.user!, 'UPDATE_CLIENT', 'client', id, 'Edición de ficha de cliente');
  res.json({ client: db.prepare('SELECT * FROM clients WHERE id = ?').get(id) });
});

app.delete('/api/clients/:id', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM clients WHERE id = ?').run(id);
  recomputeClientDuplicates();
  logAudit(req.user!, 'DELETE_CLIENT', 'client', id, 'Eliminación de cliente');
  res.json({ ok: true });
});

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

app.post('/api/clients/:id/geocode', requireAuth, requireDispatcher, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { provider = 'google', forceRefresh = false, autoValidateHighConfidence = false } = (req.body || {}) as {
    provider?: 'google' | 'osm';
    forceRefresh?: boolean;
    autoValidateHighConfidence?: boolean;
  };

  const client = db.prepare('SELECT id, code, name, address, district, zone FROM clients WHERE id = ?').get(id) as
    | {
        id: number;
        code: string;
        name: string;
        address: string;
        district: string;
        zone: string;
      }
    | undefined;

  if (!client) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }

  try {
    // 0. Local SQLite address-cache reuse (0 external API calls if exact normalized address+district already geolocated)
    const cacheKey = normalizeAddressCacheKey(client.address, client.district);
    if (!forceRefresh && cacheKey) {
      const candidatesRows = db
        .prepare(
          `SELECT id, address, district, lat, lng, place_id, formatted_address, matched_place_name,
                  geocode_status, confidence_score, geocode_candidates
           FROM clients
           WHERE id != ?
             AND lat IS NOT NULL
             AND lng IS NOT NULL
             AND geocode_status IN ('validated', 'high_confidence', 'partial_match')
             AND lower(trim(district)) = lower(trim(?))`
        )
        .all(id, client.district) as Array<{
        id: number;
        address: string;
        district: string;
        lat: number;
        lng: number;
        place_id: string;
        formatted_address: string;
        matched_place_name: string;
        geocode_status: string;
        confidence_score: number;
        geocode_candidates: string;
      }>;

      const cached = candidatesRows.find((r) => normalizeAddressCacheKey(r.address, r.district) === cacheKey);
      if (cached) {
        let reusedStatus = cached.geocode_status === 'validated' ? 'high_confidence' : cached.geocode_status;
        if (autoValidateHighConfidence && reusedStatus === 'high_confidence') {
          reusedStatus = 'validated';
        }
        db.prepare(
          `UPDATE clients SET
            lat = ?, lng = ?, place_id = ?, formatted_address = ?, matched_place_name = ?,
            geocode_status = ?, confidence_score = ?, geocode_method = 'cache_reuse', geocode_candidates = ?,
            validated_by = CASE WHEN ? = 'validated' THEN ? ELSE validated_by END,
            validated_at = CASE WHEN ? = 'validated' THEN datetime('now') ELSE validated_at END,
            updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          cached.lat,
          cached.lng,
          cached.place_id || '',
          cached.formatted_address || '',
          cached.matched_place_name || '',
          reusedStatus,
          cached.confidence_score || 85,
          cached.geocode_candidates || '[]',
          reusedStatus,
          req.user!.full_name,
          reusedStatus,
          id
        );
        const updated = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
        res.json({ client: updated, cached: true });
        return;
      }
    }

    const settings = getSettingsMap();
    const result =
      provider === 'osm'
        ? await resolveClientGeolocationOSM({
            name: client.name,
            address: client.address,
            district: client.district,
            zone: client.zone,
          })
        : await resolveClientGeolocation({
            name: client.name,
            address: client.address,
            district: client.district,
            zone: client.zone,
            regionCode: settings.region_code || 'pe',
            languageCode: settings.language_code || 'es',
            biasLat: Number(settings.depot_lat) || undefined,
            biasLng: Number(settings.depot_lng) || undefined,
          });

    const best = result.bestCandidate;
    const savedMethod = provider === 'osm' ? `osm_${result.methodUsed}` : result.methodUsed;
    const finalStatus =
      autoValidateHighConfidence && result.status === 'high_confidence' && best ? 'validated' : result.status;
    db.prepare(
      `UPDATE clients SET
        lat = ?, lng = ?, place_id = ?, formatted_address = ?, matched_place_name = ?,
        geocode_status = ?, confidence_score = ?, geocode_method = ?, geocode_candidates = ?,
        validated_by = CASE WHEN ? = 'validated' THEN ? ELSE validated_by END,
        validated_at = CASE WHEN ? = 'validated' THEN datetime('now') ELSE validated_at END,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      best ? best.lat : null,
      best ? best.lng : null,
      best ? best.placeId : '',
      best ? best.formattedAddress : '',
      best ? best.displayName : '',
      finalStatus,
      result.confidenceScore,
      savedMethod,
      JSON.stringify(result.candidates),
      finalStatus,
      req.user!.full_name,
      finalStatus,
      id
    );

    const updated = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
    res.json({ client: updated, resolution: result, provider });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      res.status(429).json({ error: 'Cuota de Google Maps Platform alcanzada.', quotaExceeded: true });
      return;
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error al geolocalizar cliente.' });
  }
});

app.post('/api/clients/:id/validate', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { lat, lng, placeId = '', formattedAddress = '', matchedPlaceName = '', method = 'manual_pin' } = req.body as {
    lat?: number;
    lng?: number;
    placeId?: string;
    formattedAddress?: string;
    matchedPlaceName?: string;
    method?: string;
  };

  if (typeof lat !== 'number' || typeof lng !== 'number') {
    res.status(400).json({ error: 'Coordenadas lat/lng válidas requeridas.' });
    return;
  }

  db.prepare(
    `UPDATE clients SET
      lat = ?, lng = ?, place_id = ?, formatted_address = ?, matched_place_name = ?,
      geocode_status = 'validated', confidence_score = 100, geocode_method = ?,
      validated_by = ?, validated_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ?`
  ).run(lat, lng, placeId, formattedAddress, matchedPlaceName, method, req.user!.full_name, id);

  logAudit(req.user!, 'VALIDATE_GEOCODE', 'client', id, `Ubicación validada (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
  res.json({ client: db.prepare('SELECT * FROM clients WHERE id = ?').get(id) });
});

app.post('/api/clients/approve-high-confidence', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const { onlyPendingDispatches = false, dispatchDate = '' } = (req.body || {}) as {
    onlyPendingDispatches?: boolean;
    dispatchDate?: string;
  };

  let sql = `UPDATE clients SET
        geocode_status = 'validated',
        validated_by = ?,
        validated_at = datetime('now'),
        updated_at = datetime('now')
       WHERE geocode_status = 'high_confidence' AND lat IS NOT NULL AND lng IS NOT NULL`;
  const params: unknown[] = [req.user!.full_name];

  if (onlyPendingDispatches) {
    if (dispatchDate) {
      sql += ` AND EXISTS (SELECT 1 FROM dispatches d WHERE d.client_id = clients.id AND d.status = 'pendiente_asignacion' AND d.batch_date = ?)`;
      params.push(dispatchDate);
    } else {
      sql += ` AND EXISTS (SELECT 1 FROM dispatches d WHERE d.client_id = clients.id AND d.status = 'pendiente_asignacion')`;
    }
  }

  const info = db.prepare(sql).run(...params);

  logAudit(
    req.user!,
    'BULK_VALIDATE_GEOCODE',
    'client',
    'high_confidence',
    `${info.changes} clientes validados masivamente`
  );
  res.json({ approvedCount: info.changes });
});

app.post('/api/places/search', requireAuth, async (req, res) => {
  const { query, biasLat, biasLng } = req.body as { query?: string; biasLat?: number; biasLng?: number };
  if (!query || query.trim().length < 2) {
    res.status(400).json({ error: 'Consulta demasiado corta.' });
    return;
  }
  try {
    const settings = getSettingsMap();
    const results = await searchPlacesText(query.trim(), {
      regionCode: settings.region_code || 'pe',
      languageCode: settings.language_code || 'es',
      biasLat: biasLat ?? (Number(settings.depot_lat) || undefined),
      biasLng: biasLng ?? (Number(settings.depot_lng) || undefined),
      biasRadiusMeters: 15000,
      pageSize: 6,
    });
    res.json({ results });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      res.status(429).json({ error: 'Cuota de Google Maps Platform alcanzada.', quotaExceeded: true });
      return;
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error buscando lugares.' });
  }
});

// ======================= DISPATCHES =======================

app.get('/api/dispatches', requireAuth, (req: AuthenticatedRequest, res) => {
  const status = String(req.query.status || '').trim();
  const batchDate = String(req.query.batchDate || '').trim();
  const search = String(req.query.search || '').trim();

  const conds: string[] = [];
  const params: unknown[] = [];

  if (req.user!.role === 'driver') {
    conds.push('d.driver_id = ?');
    params.push(req.user!.driver_id || -1);
  }
  if (status) {
    conds.push('d.status = ?');
    params.push(status);
  }
  if (batchDate) {
    conds.push('d.batch_date = ?');
    params.push(batchDate);
  }
  if (search) {
    conds.push('(d.order_code LIKE ? OR d.raw_client_name LIKE ? OR d.raw_client_code LIKE ? OR c.name LIKE ? OR c.code LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `SELECT d.*,
        c.code as client_code, c.name as client_name, c.address as client_address,
        c.district as client_district, c.zone as client_zone, c.lat, c.lng,
        c.geocode_status, c.confidence_score, c.formatted_address, c.geocode_method, c.geocode_candidates,
        c.opening_hours, c.service_minutes,
        dr.name as driver_name, r.code as route_code, r.color as route_color
       FROM dispatches d
       LEFT JOIN clients c ON d.client_id = c.id
       LEFT JOIN drivers dr ON d.driver_id = dr.id
       LEFT JOIN routes r ON d.route_id = r.id
       ${whereSql}
       ORDER BY d.id DESC`
    )
    .all(...params);

  res.json({ dispatches: rows });
});

app.post('/api/dispatches', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const {
    batchDate = new Date().toISOString().slice(0, 10),
    orderCode,
    clientId,
    packages = 1,
    weightKg = 10,
    priority = 'normal',
    timeWindow = '08:00-18:00',
  } = req.body as {
    batchDate?: string;
    orderCode?: string;
    clientId?: number;
    packages?: number;
    weightKg?: number;
    priority?: 'normal' | 'alta' | 'urgente';
    timeWindow?: string;
  };

  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(Number(clientId)) as
    | { id: number; code: string; name: string; address: string; district: string; opening_hours: string }
    | undefined;
  if (!client) {
    res.status(404).json({ error: 'Cliente no encontrado.' });
    return;
  }

  const finalOrder = orderCode?.trim() || `PED-${Date.now().toString().slice(-6)}`;
  const info = db
    .prepare(
      `INSERT INTO dispatches (batch_date, order_code, client_id, raw_client_code, raw_client_name, raw_address, raw_district, packages, weight_kg, priority, time_window, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente_asignacion')`
    )
    .run(
      batchDate,
      finalOrder,
      client.id,
      client.code,
      client.name,
      client.address,
      client.district,
      Number(packages) || 1,
      Number(weightKg) || 10,
      priority,
      timeWindow || client.opening_hours
    );

  logAudit(req.user!, 'CREATE_DISPATCH', 'dispatch', finalOrder, `Despacho para ${client.name}`);
  res.json({ id: Number(info.lastInsertRowid) });
});

app.post('/api/dispatches/import', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const {
    batchDate = new Date().toISOString().slice(0, 10),
    rows,
  } = req.body as {
    batchDate?: string;
    rows?: Array<{
      orderCode?: string;
      clientCode?: string;
      clientName?: string;
      address?: string;
      district?: string;
      packages?: number;
      weightKg?: number;
      priority?: string;
      timeWindow?: string;
    }>;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'Archivo sin registros de despachos.' });
    return;
  }

  const allClients = db
    .prepare('SELECT id, code, name, address, district, lat, lng, geocode_status, opening_hours FROM clients')
    .all() as Array<{
    id: number;
    code: string;
    name: string;
    address: string;
    district: string;
    lat: number | null;
    lng: number | null;
    geocode_status: string;
    opening_hours: string;
  }>;

  const byCode = new Map<string, (typeof allClients)[0]>();
  const byNormName = new Map<string, (typeof allClients)[0]>();
  for (const c of allClients) {
    byCode.set(c.code.trim().toLowerCase(), c);
    byNormName.set(normalizeSearch(c.name), c);
  }

  const insertStmt = db.prepare(
    `INSERT INTO dispatches (batch_date, order_code, client_id, raw_client_code, raw_client_name, raw_address, raw_district, packages, weight_kg, priority, time_window, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente_asignacion')`
  );

  let matched = 0;
  let unmatched = 0;
  let missingCoords = 0;

  const tx = db.transaction(() => {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rawCode = String(r.clientCode || '').trim();
      const rawName = String(r.clientName || '').trim();
      const orderCode = String(r.orderCode || '').trim() || `PED-${batchDate.replace(/-/g, '')}-${String(i + 1).padStart(3, '0')}`;

      let found = rawCode ? byCode.get(rawCode.toLowerCase()) : undefined;
      if (!found && rawName) {
        found = byNormName.get(normalizeSearch(rawName));
        if (!found) {
          const normTarget = normalizeSearch(rawName);
          found = allClients.find(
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
      const priority = rawPrio === 'urgente' ? 'urgente' : rawPrio === 'alta' ? 'alta' : 'normal';

      insertStmt.run(
        batchDate,
        orderCode,
        found ? found.id : null,
        rawCode || found?.code || '',
        rawName || found?.name || '',
        String(r.address || found?.address || '').trim(),
        String(r.district || found?.district || '').trim(),
        Number(r.packages) || 1,
        Number(r.weightKg) || 15,
        priority,
        String(r.timeWindow || found?.opening_hours || '08:00-18:00').trim()
      );
    }
  });
  tx();

  logAudit(
    req.user!,
    'IMPORT_DISPATCHES',
    'dispatch',
    batchDate,
    `Cargados ${rows.length} despachos (${matched} reconocidos, ${unmatched} sin maestro, ${missingCoords} sin coordenadas validadas)`
  );

  res.json({ total: rows.length, matched, unmatched, missingCoords });
});

app.patch('/api/dispatches/:id', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { clientId, packages, weightKg, priority, timeWindow, status } = req.body as {
    clientId?: number;
    packages?: number;
    weightKg?: number;
    priority?: string;
    timeWindow?: string;
    status?: string;
  };
  const sets: string[] = ["updated_at = datetime('now')"];
  const params: unknown[] = [];

  if (clientId !== undefined) {
    sets.push('client_id = ?');
    params.push(clientId);
  }
  if (packages !== undefined) {
    sets.push('packages = ?');
    params.push(Number(packages) || 1);
  }
  if (weightKg !== undefined) {
    sets.push('weight_kg = ?');
    params.push(Number(weightKg) || 10);
  }
  if (priority) {
    sets.push('priority = ?');
    params.push(priority);
  }
  if (timeWindow) {
    sets.push('time_window = ?');
    params.push(timeWindow);
  }
  if (status) {
    sets.push('status = ?');
    params.push(status);
  }

  params.push(id);
  db.prepare(`UPDATE dispatches SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  logAudit(req.user!, 'UPDATE_DISPATCH', 'dispatch', id, 'Actualización de despacho');
  res.json({ ok: true });
});

app.delete('/api/dispatches/:id', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM dispatches WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ======================= FLEET (DRIVERS & VEHICLES) =======================

app.get('/api/fleet', requireAuth, (_req, res) => {
  const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY id ASC').all();
  const drivers = db
    .prepare(
      `SELECT d.*, v.plate, v.label as vehicle_label, v.type as vehicle_type,
              v.capacity_kg, v.capacity_packages, v.max_stops,
              (SELECT COUNT(*) FROM routes r WHERE r.driver_id = d.id AND r.status IN ('asignada', 'en_curso')) as active_routes
       FROM drivers d
       LEFT JOIN vehicles v ON d.vehicle_id = v.id
       ORDER BY d.id ASC`
    )
    .all();
  res.json({ vehicles, drivers });
});

app.post('/api/vehicles', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const { plate, label, type = 'Furgoneta', capacityKg = 1200, capacityPackages = 85, maxStops = 25 } = req.body as {
    plate?: string;
    label?: string;
    type?: string;
    capacityKg?: number;
    capacityPackages?: number;
    maxStops?: number;
  };
  if (!plate || !label) {
    res.status(400).json({ error: 'Placa y nombre del vehículo son obligatorios.' });
    return;
  }
  try {
    const info = db
      .prepare(
        'INSERT INTO vehicles (plate, label, type, capacity_kg, capacity_packages, max_stops) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(plate.trim().toUpperCase(), label.trim(), type, Number(capacityKg) || 1200, Number(capacityPackages) || 85, Number(maxStops) || 25);
    logAudit(req.user!, 'CREATE_VEHICLE', 'vehicle', plate, label);
    res.json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'Ya existe un vehículo con esa placa.' });
  }
});

app.patch('/api/vehicles/:id', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { label, type, capacityKg, capacityPackages, maxStops, active } = req.body as Record<string, unknown>;
  const sets: string[] = [];
  const params: unknown[] = [];
  if (label !== undefined) { sets.push('label = ?'); params.push(label); }
  if (type !== undefined) { sets.push('type = ?'); params.push(type); }
  if (capacityKg !== undefined) { sets.push('capacity_kg = ?'); params.push(Number(capacityKg)); }
  if (capacityPackages !== undefined) { sets.push('capacity_packages = ?'); params.push(Number(capacityPackages)); }
  if (maxStops !== undefined) { sets.push('max_stops = ?'); params.push(Number(maxStops)); }
  if (active !== undefined) { sets.push('active = ?'); params.push(active ? 1 : 0); }
  if (sets.length > 0) {
    params.push(id);
    db.prepare(`UPDATE vehicles SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  }
  res.json({ ok: true });
});

app.post('/api/drivers', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const { code, name, phone = '', license = '', vehicleId = null } = req.body as {
    code?: string;
    name?: string;
    phone?: string;
    license?: string;
    vehicleId?: number | null;
  };
  if (!code || !name) {
    res.status(400).json({ error: 'Código y nombre del repartidor son obligatorios.' });
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO drivers (code, name, phone, license, vehicle_id) VALUES (?, ?, ?, ?, ?)')
      .run(code.trim().toUpperCase(), name.trim(), phone.trim(), license.trim(), vehicleId || null);
    logAudit(req.user!, 'CREATE_DRIVER', 'driver', code, name);
    res.json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'Ya existe un repartidor con ese código.' });
  }
});

app.patch('/api/drivers/:id', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { name, phone, license, status, vehicleId } = req.body as Record<string, unknown>;
  const sets: string[] = [];
  const params: unknown[] = [];
  if (name !== undefined) { sets.push('name = ?'); params.push(name); }
  if (phone !== undefined) { sets.push('phone = ?'); params.push(phone); }
  if (license !== undefined) { sets.push('license = ?'); params.push(license); }
  if (status !== undefined) { sets.push('status = ?'); params.push(status); }
  if (vehicleId !== undefined) { sets.push('vehicle_id = ?'); params.push(vehicleId || null); }
  if (sets.length > 0) {
    params.push(id);
    db.prepare(`UPDATE drivers SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  }
  res.json({ ok: true });
});

// ======================= ROUTE PLANNING & OPTIMIZATION =======================

app.post('/api/routes/plan-preview', requireAuth, requireDispatcher, async (req, res) => {
  const {
    dispatchIds,
    driverIds,
    returnToDepot = true,
    avoidTolls = false,
    avoidHighways = false,
    startTime,
  } = req.body as {
    dispatchIds?: number[];
    driverIds?: number[];
    returnToDepot?: boolean;
    avoidTolls?: boolean;
    avoidHighways?: boolean;
    startTime?: string;
  };

  if (!Array.isArray(dispatchIds) || dispatchIds.length === 0) {
    res.status(400).json({ error: 'Seleccione al menos un despacho pendiente.' });
    return;
  }
  if (!Array.isArray(driverIds) || driverIds.length === 0) {
    res.status(400).json({ error: 'Seleccione al menos un repartidor con vehículo.' });
    return;
  }

  const settings = getSettingsMap();
  const depot = {
    lat: Number(settings.depot_lat) || -12.0488,
    lng: Number(settings.depot_lng) || -77.0715,
    address: settings.depot_address || 'Almacén Central',
  };
  const routeStart = startTime || settings.work_start_time || '08:00';

  const placeholdersD = dispatchIds.map(() => '?').join(',');
  const dispatches = db
    .prepare(
      `SELECT d.id as dispatchId, d.order_code, d.packages, d.weight_kg as weightKg, d.priority, d.time_window,
              c.id as clientId, c.code as clientCode, c.name as clientName, c.address, c.district,
              c.lat, c.lng, c.service_minutes as serviceMinutes
       FROM dispatches d
       JOIN clients c ON d.client_id = c.id
       WHERE d.id IN (${placeholdersD}) AND c.lat IS NOT NULL AND c.lng IS NOT NULL`
    )
    .all(...dispatchIds) as Array<{
    dispatchId: number;
    order_code: string;
    packages: number;
    weightKg: number;
    priority: string;
    time_window: string;
    clientId: number;
    clientCode: string;
    clientName: string;
    address: string;
    district: string;
    lat: number;
    lng: number;
    serviceMinutes: number;
  }>;

  if (dispatches.length === 0) {
    res.status(400).json({ error: 'Los despachos seleccionados no tienen coordenadas validadas.' });
    return;
  }

  const placeholdersDr = driverIds.map(() => '?').join(',');
  const fleet = db
    .prepare(
      `SELECT d.id as driverId, d.name as driverName, v.id as vehicleId, v.label as vehicleLabel,
              v.capacity_kg as capacityKg, v.capacity_packages as capacityPackages, v.max_stops as maxStops
       FROM drivers d
       JOIN vehicles v ON d.vehicle_id = v.id
       WHERE d.id IN (${placeholdersDr})`
    )
    .all(...driverIds) as Array<{
    driverId: number;
    driverName: string;
    vehicleId: number;
    vehicleLabel: string;
    capacityKg: number;
    capacityPackages: number;
    maxStops: number;
  }>;

  if (fleet.length === 0) {
    res.status(400).json({ error: 'Los repartidores seleccionados deben tener un vehículo asignado.' });
    return;
  }

  const clusters = clusterDispatchesGeographically(dispatches, fleet, depot);
  const dispatchById = new Map(dispatches.map((d) => [d.dispatchId, d]));

  try {
    const proposals = [];
    for (let i = 0; i < clusters.length; i++) {
      const cluster = clusters[i];
      const stopInputs = cluster.dispatches.map((d) => ({
        id: d.dispatchId,
        lat: d.lat,
        lng: d.lng,
      }));

      const lastFallbackDest = stopInputs[stopInputs.length - 1];
      const destCoords = returnToDepot ? depot : { lat: lastFallbackDest.lat, lng: lastFallbackDest.lng };

      const optimized = await computeOptimizedRoute({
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

      const returnLeg = returnToDepot && optimized.legs.length > orderedStops.length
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

    res.json({ proposals });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      res.status(429).json({ error: 'Cuota de Google Maps Routes API alcanzada.', quotaExceeded: true });
      return;
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error generando rutas optimizadas.' });
  }
});

app.post('/api/routes/confirm', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const { routeDate = new Date().toISOString().slice(0, 10), proposals } = req.body as {
    routeDate?: string;
    proposals?: Array<{
      name: string;
      zoneLabel: string;
      color: string;
      driverId: number;
      vehicleId: number;
      originLat: number;
      originLng: number;
      originAddress: string;
      returnToDepot: boolean;
      totalDistanceMeters: number;
      estimatedDurationSec: number;
      encodedPolyline: string;
      startTime: string;
      estimatedFinishTime: string;
      stops: Array<{
        dispatchId: number;
        clientId: number;
        stopOrder: number;
        lat: number;
        lng: number;
        distanceFromPrevMeters: number;
        durationFromPrevSec: number;
        etaTime: string;
        serviceMinutes: number;
      }>;
    }>;
  };

  if (!Array.isArray(proposals) || proposals.length === 0) {
    res.status(400).json({ error: 'No hay rutas propuestas para guardar.' });
    return;
  }

  const insertRoute = db.prepare(
    `INSERT INTO routes (
      code, route_date, name, zone_label, driver_id, vehicle_id, status, color,
      origin_lat, origin_lng, origin_address, return_to_depot,
      total_distance_meters, estimated_duration_sec, encoded_polyline,
      start_time, estimated_finish_time, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, 'asignada', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertStop = db.prepare(
    `INSERT INTO route_stops (
      route_id, dispatch_id, client_id, stop_order, lat, lng,
      distance_from_prev_meters, duration_from_prev_sec, eta_time, service_minutes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente')`
  );

  const updateDispatch = db.prepare(
    `UPDATE dispatches SET status = 'asignado', route_id = ?, driver_id = ?, updated_at = datetime('now') WHERE id = ?`
  );

  const createdIds: number[] = [];
  const tx = db.transaction(() => {
    const existingCnt = (
      db.prepare('SELECT COUNT(*) as cnt FROM routes WHERE route_date = ?').get(routeDate) as { cnt: number }
    ).cnt;

    for (let i = 0; i < proposals.length; i++) {
      const p = proposals[i];
      const seq = existingCnt + i + 1;
      const routeCode = `RUT-${routeDate.replace(/-/g, '')}-${String(seq).padStart(2, '0')}`;
      const rInfo = insertRoute.run(
        routeCode,
        routeDate,
        p.name,
        p.zoneLabel || '',
        p.driverId,
        p.vehicleId,
        p.color || ROUTE_COLORS[i % ROUTE_COLORS.length],
        p.originLat,
        p.originLng,
        p.originAddress,
        p.returnToDepot ? 1 : 0,
        p.totalDistanceMeters,
        p.estimatedDurationSec,
        p.encodedPolyline || '',
        p.startTime || '08:00',
        p.estimatedFinishTime || '',
        req.user!.full_name
      );
      const routeId = Number(rInfo.lastInsertRowid);
      createdIds.push(routeId);

      for (const s of p.stops) {
        insertStop.run(
          routeId,
          s.dispatchId,
          s.clientId,
          s.stopOrder,
          s.lat,
          s.lng,
          s.distanceFromPrevMeters,
          s.durationFromPrevSec,
          s.etaTime,
          s.serviceMinutes
        );
        updateDispatch.run(routeId, p.driverId, s.dispatchId);
      }
    }
  });
  tx();

  logAudit(req.user!, 'CONFIRM_ROUTES', 'route', createdIds.join(','), `Aprobadas y asignadas ${createdIds.length} rutas`);
  res.json({ createdIds });
});

app.get('/api/routes', requireAuth, (req: AuthenticatedRequest, res) => {
  const routeDate = String(req.query.routeDate || '').trim();
  const conds: string[] = [];
  const params: unknown[] = [];

  if (req.user!.role === 'driver') {
    conds.push('r.driver_id = ?');
    params.push(req.user!.driver_id || -1);
  }
  if (routeDate) {
    conds.push('r.route_date = ?');
    params.push(routeDate);
  }

  const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  const routes = db
    .prepare(
      `SELECT r.*, d.name as driver_name, d.phone as driver_phone, d.last_lat as driver_lat, d.last_lng as driver_lng, d.last_gps_at,
              v.plate as vehicle_plate, v.label as vehicle_label, v.capacity_kg, v.capacity_packages
       FROM routes r
       LEFT JOIN drivers d ON r.driver_id = d.id
       LEFT JOIN vehicles v ON r.vehicle_id = v.id
       ${whereSql}
       ORDER BY r.id DESC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const stopStmt = db.prepare(
    `SELECT rs.*, c.code as client_code, c.name as client_name, c.address as client_address,
            c.district as client_district, c.phone as client_phone, c.opening_hours,
            di.order_code, di.packages, di.weight_kg, di.priority, di.time_window,
            di.incident_reason, di.delivery_notes, di.delivered_at
     FROM route_stops rs
     JOIN clients c ON rs.client_id = c.id
     JOIN dispatches di ON rs.dispatch_id = di.id
     WHERE rs.route_id = ?
     ORDER BY rs.stop_order ASC`
  );

  const enriched = routes.map((r) => {
    const stops = stopStmt.all(r.id) as Array<Record<string, unknown>>;
    const totalPackages = stops.reduce((sum, s) => sum + (Number(s.packages) || 0), 0);
    const totalWeightKg = stops.reduce((sum, s) => sum + (Number(s.weight_kg) || 0), 0);
    return {
      ...r,
      totalPackages,
      totalWeightKg,
      stops,
    };
  });

  res.json({ routes: enriched });
});

app.get('/api/routes/:id/evaluate-nearby', requireAuth, requireDispatcher, (req, res) => {
  const routeId = Number(req.params.id);
  const route = db.prepare('SELECT * FROM routes WHERE id = ?').get(routeId) as
    | { id: number; origin_lat: number; origin_lng: number; return_to_depot: number }
    | undefined;
  if (!route) {
    res.status(404).json({ error: 'Ruta no encontrada.' });
    return;
  }

  const stops = db
    .prepare('SELECT lat, lng FROM route_stops WHERE route_id = ? ORDER BY stop_order ASC')
    .all(routeId) as Array<{ lat: number; lng: number }>;

  const pending = db
    .prepare(
      `SELECT d.id as dispatchId, d.order_code, d.packages, d.weight_kg, d.priority, d.time_window,
              c.id as clientId, c.code as clientCode, c.name as clientName, c.address, c.district,
              c.lat, c.lng, c.service_minutes as serviceMinutes
       FROM dispatches d
       JOIN clients c ON d.client_id = c.id
       WHERE d.status = 'pendiente_asignacion' AND c.lat IS NOT NULL AND c.lng IS NOT NULL`
    )
    .all() as Array<{
    dispatchId: number;
    order_code: string;
    packages: number;
    weight_kg: number;
    priority: string;
    time_window: string;
    clientId: number;
    clientCode: string;
    clientName: string;
    address: string;
    district: string;
    lat: number;
    lng: number;
    serviceMinutes: number;
  }>;

  const evaluated = pending
    .map((p) => {
      const evalRes = evaluateRouteInsertion(
        { lat: p.lat, lng: p.lng, serviceMinutes: p.serviceMinutes || 12 },
        { lat: route.origin_lat, lng: route.origin_lng },
        stops,
        Boolean(route.return_to_depot)
      );
      return { ...p, ...evalRes };
    })
    .sort((a, b) => a.addedKm - b.addedKm)
    .slice(0, 12);

  res.json({ candidates: evaluated });
});

async function recalculateRouteGeometryAndEtas(routeId: number, optimizeOrder: boolean): Promise<void> {
  const route = db.prepare('SELECT * FROM routes WHERE id = ?').get(routeId) as
    | {
        id: number;
        origin_lat: number;
        origin_lng: number;
        return_to_depot: number;
        start_time: string;
      }
    | undefined;
  if (!route) return;

  const stops = db
    .prepare('SELECT id, dispatch_id, lat, lng, service_minutes FROM route_stops WHERE route_id = ? ORDER BY stop_order ASC')
    .all(routeId) as Array<{ id: number; dispatch_id: number; lat: number; lng: number; service_minutes: number }>;

  if (stops.length === 0) {
    db.prepare(
      "UPDATE routes SET total_distance_meters = 0, estimated_duration_sec = 0, encoded_polyline = '', updated_at = datetime('now') WHERE id = ?"
    ).run(routeId);
    return;
  }

  const origin = { lat: route.origin_lat, lng: route.origin_lng };
  const dest = route.return_to_depot ? origin : { lat: stops[stops.length - 1].lat, lng: stops[stops.length - 1].lng };

  const computed = await computeOptimizedRoute({
    origin,
    destination: dest,
    stops: stops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })),
    optimizeWaypointOrder: optimizeOrder,
  });

  const stopMap = new Map(stops.map((s) => [s.id, s]));
  let cumulativeSec = 0;
  let totalServiceSec = 0;

  const updateStop = db.prepare(
    'UPDATE route_stops SET stop_order = ?, distance_from_prev_meters = ?, duration_from_prev_sec = ?, eta_time = ? WHERE id = ?'
  );

  const tx = db.transaction(() => {
    computed.orderedStopIds.forEach((sId, idx) => {
      const st = stopMap.get(sId)!;
      const leg = computed.legs[idx] || { distanceMeters: 0, durationSeconds: 0 };
      cumulativeSec += leg.durationSeconds;
      const eta = addSecondsToHHMM(route.start_time, cumulativeSec);
      const svcSec = (st.service_minutes || 12) * 60;
      cumulativeSec += svcSec;
      totalServiceSec += svcSec;
      updateStop.run(idx + 1, leg.distanceMeters, leg.durationSeconds, eta, sId);
    });

    const totalEst = computed.totalDurationSeconds + totalServiceSec;
    const estFinish = addSecondsToHHMM(route.start_time, totalEst);

    db.prepare(
      `UPDATE routes SET
        total_distance_meters = ?, estimated_duration_sec = ?, encoded_polyline = ?,
        estimated_finish_time = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(computed.totalDistanceMeters, totalEst, computed.encodedPolyline, estFinish, routeId);
  });
  tx();
}

app.post('/api/routes/:id/insert-dispatch', requireAuth, requireDispatcher, async (req: AuthenticatedRequest, res) => {
  const routeId = Number(req.params.id);
  const { dispatchId, optimize = true } = req.body as { dispatchId?: number; optimize?: boolean };
  const route = db.prepare('SELECT * FROM routes WHERE id = ?').get(routeId) as
    | { id: number; driver_id: number | null; code: string }
    | undefined;
  const dispatch = db
    .prepare(
      `SELECT d.id, d.client_id, c.lat, c.lng, c.service_minutes
       FROM dispatches d JOIN clients c ON d.client_id = c.id
       WHERE d.id = ?`
    )
    .get(Number(dispatchId)) as
    | { id: number; client_id: number; lat: number | null; lng: number | null; service_minutes: number }
    | undefined;

  if (!route || !dispatch || dispatch.lat === null || dispatch.lng === null) {
    res.status(400).json({ error: 'Ruta o despacho inválido.' });
    return;
  }

  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(stop_order), 0) as mx FROM route_stops WHERE route_id = ?').get(routeId) as {
      mx: number;
    }
  ).mx;

  db.prepare(
    `INSERT INTO route_stops (route_id, dispatch_id, client_id, stop_order, lat, lng, service_minutes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente')`
  ).run(routeId, dispatch.id, dispatch.client_id, maxOrder + 1, dispatch.lat, dispatch.lng, dispatch.service_minutes || 12);

  db.prepare(
    "UPDATE dispatches SET status = 'asignado', route_id = ?, driver_id = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(routeId, route.driver_id, dispatch.id);

  try {
    await recalculateRouteGeometryAndEtas(routeId, optimize);
    logAudit(req.user!, 'INSERT_STOP', 'route', route.code, `Incorporado despacho #${dispatch.id}`);
    res.json({ ok: true });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      res.status(429).json({ error: 'Cuota de Google Maps excedida.', quotaExceeded: true });
      return;
    }
    res.status(500).json({ error: 'Parada agregada pero error recalculando polilínea.' });
  }
});

app.post('/api/routes/:id/reorder-stops', requireAuth, requireDispatcher, async (req: AuthenticatedRequest, res) => {
  const routeId = Number(req.params.id);
  const { stopIds, optimize = false } = req.body as { stopIds?: number[]; optimize?: boolean };

  if (Array.isArray(stopIds) && stopIds.length > 0 && !optimize) {
    const stmt = db.prepare('UPDATE route_stops SET stop_order = ? WHERE id = ? AND route_id = ?');
    const tx = db.transaction(() => {
      stopIds.forEach((sId, idx) => stmt.run(idx + 1, sId, routeId));
    });
    tx();
  }

  try {
    await recalculateRouteGeometryAndEtas(routeId, optimize);
    logAudit(
      req.user!,
      optimize ? 'REOPTIMIZE_ROUTE' : 'REORDER_STOPS',
      'route',
      routeId,
      optimize ? 'Reoptimización automática de paradas' : 'Reordenamiento manual de paradas'
    );
    res.json({ ok: true });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      res.status(429).json({ error: 'Cuota de Google Maps excedida.', quotaExceeded: true });
      return;
    }
    res.status(500).json({ error: 'Error recalculando ruta.' });
  }
});

app.post('/api/routes/:id/remove-stop/:stopId', requireAuth, requireDispatcher, async (req: AuthenticatedRequest, res) => {
  const routeId = Number(req.params.id);
  const stopId = Number(req.params.stopId);
  const stop = db.prepare('SELECT dispatch_id FROM route_stops WHERE id = ? AND route_id = ?').get(stopId, routeId) as
    | { dispatch_id: number }
    | undefined;
  if (!stop) {
    res.status(404).json({ error: 'Parada no encontrada.' });
    return;
  }

  db.prepare('DELETE FROM route_stops WHERE id = ?').run(stopId);
  db.prepare(
    "UPDATE dispatches SET status = 'pendiente_asignacion', route_id = NULL, driver_id = NULL, updated_at = datetime('now') WHERE id = ?"
  ).run(stop.dispatch_id);

  await recalculateRouteGeometryAndEtas(routeId, false);
  logAudit(req.user!, 'REMOVE_STOP', 'route', routeId, `Retirado despacho #${stop.dispatch_id} de la ruta`);
  res.json({ ok: true });
});

app.patch('/api/routes/:id/assign', requireAuth, requireDispatcher, (req: AuthenticatedRequest, res) => {
  const routeId = Number(req.params.id);
  const { driverId, vehicleId, status } = req.body as { driverId?: number; vehicleId?: number; status?: string };
  const sets: string[] = ["updated_at = datetime('now')"];
  const params: unknown[] = [];

  if (driverId !== undefined) {
    sets.push('driver_id = ?');
    params.push(driverId);
    db.prepare("UPDATE dispatches SET driver_id = ?, updated_at = datetime('now') WHERE route_id = ?").run(
      driverId,
      routeId
    );
  }
  if (vehicleId !== undefined) {
    sets.push('vehicle_id = ?');
    params.push(vehicleId);
  }
  if (status) {
    sets.push('status = ?');
    params.push(status);
  }
  params.push(routeId);
  db.prepare(`UPDATE routes SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  logAudit(req.user!, 'ASSIGN_ROUTE', 'route', routeId, `Reasignación de ruta (repartidor=${driverId ?? '-'}, estado=${status ?? '-'})`);
  res.json({ ok: true });
});

// ======================= DELIVERY TRACKING & DRIVER MODULE =======================

app.patch('/api/stops/:stopId/status', requireAuth, (req: AuthenticatedRequest, res) => {
  const stopId = Number(req.params.stopId);
  const { status, incidentReason = '', notes = '' } = req.body as {
    status?: 'pendiente' | 'en_camino' | 'entregado' | 'no_entregado' | 'reprogramado';
    incidentReason?: string;
    notes?: string;
  };

  if (!status) {
    res.status(400).json({ error: 'Estado requerido.' });
    return;
  }

  const stop = db
    .prepare(
      `SELECT rs.*, r.driver_id, r.started_at
       FROM route_stops rs JOIN routes r ON rs.route_id = r.id
       WHERE rs.id = ?`
    )
    .get(stopId) as { id: number; route_id: number; dispatch_id: number; driver_id: number | null; started_at: string | null } | undefined;

  if (!stop) {
    res.status(404).json({ error: 'Parada no encontrada.' });
    return;
  }

  if (req.user!.role === 'driver' && stop.driver_id !== req.user!.driver_id) {
    res.status(403).json({ error: 'No tiene permiso para modificar esta ruta.' });
    return;
  }

  const dispatchStatusMap: Record<string, string> = {
    pendiente: 'asignado',
    en_camino: 'en_ruta',
    entregado: 'entregado',
    no_entregado: 'no_entregado',
    reprogramado: 'reprogramado',
  };
  const dStatus = dispatchStatusMap[status] || 'asignado';

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE route_stops SET
        status = ?, notes = ?,
        actual_arrival_at = CASE WHEN ? IN ('entregado', 'no_entregado', 'reprogramado') THEN datetime('now') ELSE actual_arrival_at END
       WHERE id = ?`
    ).run(status, notes, status, stopId);

    db.prepare(
      `UPDATE dispatches SET
        status = ?, incident_reason = ?, delivery_notes = ?,
        delivered_at = CASE WHEN ? = 'entregado' THEN datetime('now') ELSE delivered_at END,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(dStatus, incidentReason, notes, dStatus, stop.dispatch_id);

    // Update parent route lifecycle
    if (!stop.started_at && (status === 'en_camino' || status === 'entregado' || status === 'no_entregado')) {
      db.prepare("UPDATE routes SET status = 'en_curso', started_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(
        stop.route_id
      );
      if (stop.driver_id) {
        db.prepare("UPDATE drivers SET status = 'on_route' WHERE id = ?").run(stop.driver_id);
      }
    }

    const remaining = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM route_stops WHERE route_id = ? AND status IN ('pendiente', 'en_camino')")
        .get(stop.route_id) as { cnt: number }
    ).cnt;

    if (remaining === 0) {
      db.prepare(
        `UPDATE routes SET
          status = 'completada',
          completed_at = datetime('now'),
          actual_duration_sec = CAST((julianday(datetime('now')) - julianday(COALESCE(started_at, datetime('now')))) * 86400 AS INTEGER),
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(stop.route_id);
      if (stop.driver_id) {
        db.prepare("UPDATE drivers SET status = 'available' WHERE id = ?").run(stop.driver_id);
      }
    }
  });
  tx();

  logAudit(req.user!, 'UPDATE_DELIVERY_STATUS', 'dispatch', stop.dispatch_id, `Estado actualizado a ${dStatus}`);
  res.json({ ok: true });
});

app.post('/api/tracking/ping', requireAuth, (req: AuthenticatedRequest, res) => {
  const { lat, lng, routeId = null, gpsSharing = true, driverId: bodyDriverId } = req.body as {
    lat?: number;
    lng?: number;
    routeId?: number | null;
    gpsSharing?: boolean;
    driverId?: number;
  };
  const targetDriverId = req.user!.role === 'driver' ? req.user!.driver_id : bodyDriverId;
  if (!targetDriverId || typeof lat !== 'number' || typeof lng !== 'number') {
    res.status(400).json({ error: 'Datos GPS inválidos.' });
    return;
  }

  db.prepare(
    "UPDATE drivers SET last_lat = ?, last_lng = ?, last_gps_at = datetime('now'), gps_sharing = ? WHERE id = ?"
  ).run(lat, lng, gpsSharing ? 1 : 0, targetDriverId);

  if (gpsSharing) {
    db.prepare('INSERT INTO gps_breadcrumbs (driver_id, route_id, lat, lng) VALUES (?, ?, ?, ?)').run(
      targetDriverId,
      routeId,
      lat,
      lng
    );
  }
  res.json({ ok: true });
});

app.get('/api/tracking/live', requireAuth, (_req, res) => {
  const drivers = db
    .prepare(
      `SELECT d.id, d.code, d.name, d.phone, d.status, d.last_lat, d.last_lng, d.last_gps_at, d.gps_sharing,
              v.plate, v.label as vehicle_label
       FROM drivers d LEFT JOIN vehicles v ON d.vehicle_id = v.id
       ORDER BY d.id ASC`
    )
    .all();
  res.json({ drivers });
});

// ======================= REPORTS & AUDIT LOGS =======================

app.get('/api/reports/summary', requireAuth, requireDispatcher, (req, res) => {
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  const driverId = req.query.driverId ? Number(req.query.driverId) : null;
  const vehicleId = req.query.vehicleId ? Number(req.query.vehicleId) : null;

  const dConds: string[] = [];
  const dParams: unknown[] = [];
  if (from) { dConds.push('d.batch_date >= ?'); dParams.push(from); }
  if (to) { dConds.push('d.batch_date <= ?'); dParams.push(to); }
  if (driverId) { dConds.push('d.driver_id = ?'); dParams.push(driverId); }
  if (vehicleId) { dConds.push('r.vehicle_id = ?'); dParams.push(vehicleId); }
  const dWhere = dConds.length > 0 ? `WHERE ${dConds.join(' AND ')}` : '';

  const dispatchKpis = db
    .prepare(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN d.status = 'pendiente_asignacion' THEN 1 ELSE 0 END) as pending_assignment,
        SUM(CASE WHEN d.status IN ('asignado', 'en_ruta', 'entregado', 'no_entregado', 'reprogramado') THEN 1 ELSE 0 END) as assigned,
        SUM(CASE WHEN d.status = 'entregado' THEN 1 ELSE 0 END) as delivered,
        SUM(CASE WHEN d.status = 'no_entregado' THEN 1 ELSE 0 END) as failed,
        SUM(CASE WHEN d.status = 'reprogramado' THEN 1 ELSE 0 END) as rescheduled,
        SUM(CASE WHEN d.status = 'en_ruta' THEN 1 ELSE 0 END) as in_route
      FROM dispatches d
      LEFT JOIN routes r ON d.route_id = r.id
      ${dWhere}`
    )
    .get(...dParams) as Record<string, number>;

  const rConds: string[] = [];
  const rParams: unknown[] = [];
  if (from) { rConds.push('r.route_date >= ?'); rParams.push(from); }
  if (to) { rConds.push('r.route_date <= ?'); rParams.push(to); }
  if (driverId) { rConds.push('r.driver_id = ?'); rParams.push(driverId); }
  if (vehicleId) { rConds.push('r.vehicle_id = ?'); rParams.push(vehicleId); }
  const rWhere = rConds.length > 0 ? `WHERE ${rConds.join(' AND ')}` : '';

  const routes = db
    .prepare(
      `SELECT r.*, dr.name as driver_name, v.plate, v.label as vehicle_label,
        (SELECT COUNT(*) FROM route_stops rs WHERE rs.route_id = r.id) as total_stops,
        (SELECT COUNT(*) FROM route_stops rs WHERE rs.route_id = r.id AND rs.status = 'entregado') as delivered_stops,
        (SELECT COUNT(*) FROM route_stops rs WHERE rs.route_id = r.id AND rs.status = 'no_entregado') as failed_stops
       FROM routes r
       LEFT JOIN drivers dr ON r.driver_id = dr.id
       LEFT JOIN vehicles v ON r.vehicle_id = v.id
       ${rWhere}
       ORDER BY r.route_date DESC, r.id DESC`
    )
    .all(...rParams) as Array<Record<string, unknown>>;

  const gpsStmt = db.prepare('SELECT lat, lng FROM gps_breadcrumbs WHERE route_id = ? ORDER BY id ASC');
  const routeDetails = routes.map((r) => {
    const pts = gpsStmt.all(r.id) as Array<{ lat: number; lng: number }>;
    let actualKm = 0;
    for (let i = 1; i < pts.length; i++) {
      actualKm += haversineKm(pts[i - 1].lat, pts[i - 1].lng, pts[i].lat, pts[i].lng);
    }
    const plannedKm = Number(r.total_distance_meters || 0) / 1000;
    return {
      ...r,
      plannedKm: Number(plannedKm.toFixed(2)),
      actualTrackedKm: Number(actualKm.toFixed(2)),
      deviationKm: pts.length > 1 ? Number((actualKm - plannedKm).toFixed(2)) : 0,
      plannedPolylineCount: decodePolylinePoints(String(r.encoded_polyline || '')).length,
    };
  });

  const driverStats = db
    .prepare(
      `SELECT dr.id, dr.code, dr.name, v.plate, v.label as vehicle_label,
        COUNT(DISTINCT r.id) as routes_count,
        COALESCE(SUM(r.total_distance_meters), 0) / 1000.0 as planned_km,
        (SELECT COUNT(*) FROM dispatches d WHERE d.driver_id = dr.id) as assigned_count,
        (SELECT COUNT(*) FROM dispatches d WHERE d.driver_id = dr.id AND d.status = 'entregado') as delivered_count,
        (SELECT COUNT(*) FROM dispatches d WHERE d.driver_id = dr.id AND d.status = 'no_entregado') as failed_count,
        (SELECT COUNT(*) FROM dispatches d WHERE d.driver_id = dr.id AND d.status = 'reprogramado') as rescheduled_count
       FROM drivers dr
       LEFT JOIN vehicles v ON dr.vehicle_id = v.id
       LEFT JOIN routes r ON r.driver_id = dr.id ${rConds.length > 0 ? `AND ${rConds.join(' AND ')}` : ''}
       GROUP BY dr.id
       ORDER BY delivered_count DESC`
    )
    .all(...rParams);

  const incidents = db
    .prepare(
      `SELECT d.order_code, d.status, d.incident_reason, d.delivery_notes, d.batch_date,
              c.name as client_name, c.district, dr.name as driver_name
       FROM dispatches d
       LEFT JOIN clients c ON d.client_id = c.id
       LEFT JOIN drivers dr ON d.driver_id = dr.id
       WHERE d.status IN ('no_entregado', 'reprogramado') OR trim(d.incident_reason) != ''
       ORDER BY d.updated_at DESC LIMIT 50`
    )
    .all();

  res.json({
    dispatchKpis,
    routes: routeDetails,
    driverStats,
    incidents,
  });
});

app.get('/api/audit-logs', requireAuth, requireDispatcher, (_req, res) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 120').all();
  res.json({ logs });
});

// ======================= VITE / STATIC SERVING =======================

async function startServer() {
  const PORT = 3000;
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RutaGeo Distribución server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
