import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DEFAULT_ALLOWED_EMAILS = [
  'piero.chuica@mipersa.pe',
  'visitas.mipersa@gmail.com',
  'edward@mipersa.pe',
];
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedFirebaseProjectId: string | null = null;

function getFirebaseProjectId(): string {
  if (cachedFirebaseProjectId !== null) return cachedFirebaseProjectId;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      cachedFirebaseProjectId = (cfg.projectId || '').trim();
      return cachedFirebaseProjectId;
    }
  } catch {
    // ignore
  }
  cachedFirebaseProjectId = '';
  return '';
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error('No se pudieron obtener los certificados públicos de Google.');
  }
  const cacheHeader = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheHeader.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await res.json()) as Record<string, string>;
  cachedCerts = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string; emailVerified: boolean; name: string } | null> {
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    !payload.exp ||
    payload.exp <= nowSec ||
    (payload.iat && payload.iat > nowSec + 300)
  ) {
    return null;
  }

  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(cert, sigBuf)) {
    return null;
  }

  const email = (payload.email || '').trim().toLowerCase();
  if (!email || !isValidEmail(email)) return null;

  return {
    uid: payload.sub,
    email,
    emailVerified: Boolean(payload.email_verified),
    name: (payload.name || email.split('@')[0] || 'Usuario').trim(),
  };
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function getAllowedLoginEmails(): string[] {
  const raw = String(process.env.ALLOWED_EMAILS || '').trim();
  if (!raw || ['none', 'null', 'undefined', 'false', 'true'].includes(raw.toLowerCase())) {
    return DEFAULT_ALLOWED_EMAILS;
  }
  const configured = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => isValidEmail(e));
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_EMAILS;
}

export function isAllowedLoginEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return getAllowedLoginEmails().includes(normalized);
}

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role: 'dispatcher' | 'driver';
  driver_id: number | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createSessionToken(user: AuthUser): string {
  const payload = {
    uid: user.id,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): { uid: number; role: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      uid: number;
      role: string;
      exp: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, role: parsed.role };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión no autenticada.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const decoded = verifySessionToken(token);

  if (decoded) {
    const user = db
      .prepare('SELECT id, username, full_name, role, driver_id, active FROM users WHERE id = ?')
      .get(decoded.uid) as (AuthUser & { active: number }) | undefined;

    if (!user || !user.active || !isAllowedLoginEmail(user.username)) {
      res.status(401).json({ error: 'Usuario inactivo, no encontrado o sin acceso habilitado.' });
      return;
    }

    req.user = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      driver_id: user.driver_id,
    };
    next();
    return;
  }

  try {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified || !verified.emailVerified || !isAllowedLoginEmail(verified.email)) {
      res.status(401).json({ error: 'Token inválido, expirado o correo no autorizado.' });
      return;
    }

    let row = db
      .prepare('SELECT id, username, full_name, role, driver_id, active FROM users WHERE username = ?')
      .get(verified.email) as (AuthUser & { active: number }) | undefined;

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
      res.status(401).json({ error: 'Esta cuenta se encuentra inactiva.' });
      return;
    }

    req.user = {
      id: row.id,
      username: row.username,
      full_name: row.full_name,
      role: row.role,
      driver_id: row.driver_id,
    };
    next();
  } catch {
    res.status(401).json({ error: 'No se pudo validar el token de sesión.' });
  }
}

export function requireDispatcher(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Sesión no autenticada.' });
    return;
  }
  if (req.user.role !== 'dispatcher') {
    res.status(403).json({ error: 'Acceso restringido a Encargada de Distribución.' });
    return;
  }
  next();
}
