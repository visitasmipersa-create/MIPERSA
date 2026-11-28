import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { REAL_PDF_CLIENTS } from './realClientsData.ts';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'rutacontrol.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = DELETE');
db.pragma('synchronous = FULL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('dispatcher', 'driver')),
      driver_id INTEGER,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plate TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      type TEXT NOT NULL,
      capacity_kg REAL NOT NULL DEFAULT 1200,
      capacity_packages INTEGER NOT NULL DEFAULT 80,
      max_stops INTEGER NOT NULL DEFAULT 25,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      license TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'on_route', 'off_duty')),
      vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
      last_lat REAL,
      last_lng REAL,
      last_gps_at TEXT,
      gps_sharing INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      district TEXT NOT NULL DEFAULT '',
      zone TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      contact_name TEXT NOT NULL DEFAULT '',
      opening_hours TEXT NOT NULL DEFAULT '08:00-18:00',
      service_minutes INTEGER NOT NULL DEFAULT 12,
      notes TEXT NOT NULL DEFAULT '',
      lat REAL,
      lng REAL,
      place_id TEXT,
      formatted_address TEXT,
      matched_place_name TEXT,
      geocode_status TEXT NOT NULL DEFAULT 'pending' CHECK(geocode_status IN ('pending', 'high_confidence', 'partial_match', 'not_found', 'validated')),
      confidence_score INTEGER NOT NULL DEFAULT 0,
      geocode_method TEXT DEFAULT '',
      geocode_candidates TEXT DEFAULT '[]',
      is_duplicate INTEGER NOT NULL DEFAULT 0,
      duplicate_of_code TEXT DEFAULT '',
      validated_by TEXT DEFAULT '',
      validated_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_clients_code ON clients(code);
    CREATE INDEX IF NOT EXISTS idx_clients_district ON clients(district);
    CREATE INDEX IF NOT EXISTS idx_clients_geocode_status ON clients(geocode_status);

    CREATE TABLE IF NOT EXISTS routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      route_date TEXT NOT NULL,
      name TEXT NOT NULL,
      zone_label TEXT NOT NULL DEFAULT '',
      driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,
      vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'borrador' CHECK(status IN ('borrador', 'asignada', 'en_curso', 'completada')),
      color TEXT NOT NULL DEFAULT '#1D4ED8',
      origin_lat REAL NOT NULL,
      origin_lng REAL NOT NULL,
      origin_address TEXT NOT NULL,
      return_to_depot INTEGER NOT NULL DEFAULT 1,
      total_distance_meters INTEGER NOT NULL DEFAULT 0,
      estimated_duration_sec INTEGER NOT NULL DEFAULT 0,
      actual_duration_sec INTEGER,
      encoded_polyline TEXT NOT NULL DEFAULT '',
      start_time TEXT NOT NULL DEFAULT '08:00',
      estimated_finish_time TEXT NOT NULL DEFAULT '',
      started_at TEXT,
      completed_at TEXT,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dispatches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_date TEXT NOT NULL,
      order_code TEXT NOT NULL,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      raw_client_code TEXT NOT NULL DEFAULT '',
      raw_client_name TEXT NOT NULL DEFAULT '',
      raw_address TEXT NOT NULL DEFAULT '',
      raw_district TEXT NOT NULL DEFAULT '',
      packages INTEGER NOT NULL DEFAULT 1,
      weight_kg REAL NOT NULL DEFAULT 10,
      priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('normal', 'alta', 'urgente')),
      time_window TEXT NOT NULL DEFAULT '08:00-18:00',
      status TEXT NOT NULL DEFAULT 'pendiente_asignacion' CHECK(status IN ('pendiente_asignacion', 'asignado', 'en_ruta', 'entregado', 'no_entregado', 'reprogramado')),
      route_id INTEGER REFERENCES routes(id) ON DELETE SET NULL,
      driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,
      incident_reason TEXT NOT NULL DEFAULT '',
      delivery_notes TEXT NOT NULL DEFAULT '',
      delivered_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_dispatches_status ON dispatches(status);
    CREATE INDEX IF NOT EXISTS idx_dispatches_batch_date ON dispatches(batch_date);
    CREATE INDEX IF NOT EXISTS idx_dispatches_client_id ON dispatches(client_id);

    CREATE TABLE IF NOT EXISTS route_stops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
      dispatch_id INTEGER NOT NULL REFERENCES dispatches(id) ON DELETE CASCADE,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      stop_order INTEGER NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      distance_from_prev_meters INTEGER NOT NULL DEFAULT 0,
      duration_from_prev_sec INTEGER NOT NULL DEFAULT 0,
      eta_time TEXT NOT NULL DEFAULT '',
      service_minutes INTEGER NOT NULL DEFAULT 12,
      status TEXT NOT NULL DEFAULT 'pendiente' CHECK(status IN ('pendiente', 'en_camino', 'entregado', 'no_entregado', 'reprogramado')),
      actual_arrival_at TEXT,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS gps_breadcrumbs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      driver_id INTEGER NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
      route_id INTEGER REFERENCES routes(id) ON DELETE SET NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const defaultSettings: Record<string, string> = {
    depot_name: 'Almacén Central de Distribución',
    depot_address: 'Av. Argentina 2850, Cercado de Lima, Perú',
    depot_lat: '-12.0488',
    depot_lng: '-77.0715',
    region_code: 'pe',
    language_code: 'es',
    default_service_minutes: '12',
    work_start_time: '08:00',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  const vehicleCount = (db.prepare('SELECT COUNT(*) as cnt FROM vehicles').get() as { cnt: number }).cnt;
  if (vehicleCount === 0) {
    const insertVehicle = db.prepare(
      'INSERT INTO vehicles (plate, label, type, capacity_kg, capacity_packages, max_stops) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const v1 = insertVehicle.run('B4K-812', 'Furgoneta Norte 01', 'Furgoneta', 1200, 85, 22).lastInsertRowid;
    const v2 = insertVehicle.run('F7M-309', 'Furgoneta Sur 02', 'Furgoneta', 1200, 85, 22).lastInsertRowid;
    const v3 = insertVehicle.run('C2R-541', 'Camión Ligero Este 03', 'Camión Ligero', 2500, 160, 25).lastInsertRowid;
    const v4 = insertVehicle.run('A9T-118', 'Panel Express 04', 'Panel', 800, 55, 18).lastInsertRowid;

    const insertDriver = db.prepare(
      'INSERT INTO drivers (code, name, phone, license, status, vehicle_id) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertDriver.run('REP-01', 'Carlos Mendoza Quispe', '987 412 301', 'A-IIb-448120', 'available', v1);
    insertDriver.run('REP-02', 'Luis Alberto Paredes', '984 229 114', 'A-IIb-391042', 'available', v2);
    insertDriver.run('REP-03', 'Jorge Ramírez Soto', '991 550 872', 'A-IIIc-771209', 'available', v3);
    insertDriver.run('REP-04', 'Miguel Ángel Torres', '976 308 645', 'A-IIa-612094', 'available', v4);
  }

  const clientCount = (db.prepare('SELECT COUNT(*) as cnt FROM clients').get() as { cnt: number }).cnt;
  if (clientCount === 0 && REAL_PDF_CLIENTS.length > 0) {
    seedRealPdfClients();
  }
}

export function seedRealPdfClients(): { inserted: number; duplicates: number } {
  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO clients (
      code, name, address, district, zone, phone, contact_name, opening_hours, service_minutes, notes, geocode_status
    ) VALUES (?, ?, ?, ?, ?, '', ?, '08:00-18:00', 12, ?, 'pending')`
  );

  let inserted = 0;
  const tx = db.transaction(() => {
    for (const c of REAL_PDF_CLIENTS) {
      const zone = (c.department || c.province || '').trim();
      const notesParts: string[] = [];
      if (c.province && c.province !== c.department) {
        notesParts.push(`Prov: ${c.province}`);
      }
      if (c.salesperson) {
        notesParts.push(`Vendedor: ${c.salesperson}`);
      }
      const info = insertStmt.run(
        c.code,
        c.name,
        c.address,
        c.district,
        zone,
        c.salesperson,
        notesParts.join(' · ')
      );
      if (info.changes > 0) inserted++;
    }
  });
  tx();
  const duplicates = recomputeClientDuplicates();
  return { inserted, duplicates };
}

export function getSettingsMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

export function logAudit(
  user: { id?: number; full_name: string; role: string } | null,
  action: string,
  entityType: string,
  entityId: string | number,
  details: string
): void {
  db.prepare(
    'INSERT INTO audit_logs (user_id, user_name, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    user?.id ?? null,
    user?.full_name ?? 'Sistema',
    user?.role ?? 'system',
    action,
    entityType,
    String(entityId),
    details
  );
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

export function recomputeClientDuplicates(): number {
  const rows = db.prepare('SELECT id, code, name, address, district FROM clients ORDER BY id ASC').all() as Array<{
    id: number;
    code: string;
    name: string;
    address: string;
    district: string;
  }>;

  const seenByNameAddr = new Map<string, string>();
  const updateStmt = db.prepare('UPDATE clients SET is_duplicate = ?, duplicate_of_code = ? WHERE id = ?');
  let dupCount = 0;

  const runTx = db.transaction(() => {
    for (const r of rows) {
      const key = `${normalizeStr(r.name)}|${normalizeStr(r.address)}`;
      const existingCode = seenByNameAddr.get(key);
      if (existingCode && existingCode !== r.code) {
        updateStmt.run(1, existingCode, r.id);
        dupCount++;
      } else {
        seenByNameAddr.set(key, r.code);
        updateStmt.run(0, '', r.id);
      }
    }
  });
  runTx();
  return dupCount;
}
