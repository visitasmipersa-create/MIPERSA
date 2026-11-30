import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User as FirebaseUser } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { User } from '../types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const DEFAULT_ALLOWED_EMAILS = [
  'piero.chuica@mipersa.pe',
  'visitas.mipersa@gmail.com',
  'edward@mipersa.pe',
];
const PLACEHOLDER_ENV_VALUES = new Set(['', 'none', 'null', 'undefined', 'false', 'true']);

export function getAllowedFrontendEmails(): string[] {
  const raw = String(import.meta.env.VITE_ALLOWED_EMAILS || '').trim();
  if (PLACEHOLDER_ENV_VALUES.has(raw.toLowerCase())) {
    return DEFAULT_ALLOWED_EMAILS;
  }
  const parsed = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e === '*' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  return parsed.length > 0 ? parsed : DEFAULT_ALLOWED_EMAILS;
}

export function isAllowedFrontendEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const allowed = getAllowedFrontendEmails();
  if (allowed.includes('*')) return true;
  return allowed.includes(normalized);
}

export function mapFirebaseUserToAppUser(fbUser: FirebaseUser): User {
  const email = (fbUser.email || '').trim().toLowerCase();
  return {
    id: 1,
    username: email,
    full_name: (fbUser.displayName || email.split('@')[0] || 'Administrador').trim(),
    role: 'dispatcher',
    driver_id: null,
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
