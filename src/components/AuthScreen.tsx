import React, { useState } from 'react';
import { signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import {
  auth,
  googleProvider,
  isAllowedFrontendEmail,
  mapFirebaseUserToAppUser,
} from '../lib/firebase';
import { setAuthToken } from '../lib/api';
import type { User } from '../types';

interface AuthScreenProps {
  initialError?: string;
  onAuthenticated: (user: User) => void;
}

export function AuthScreen({ initialError = '', onAuthenticated }: AuthScreenProps) {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(initialError);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleGoogleSignIn = async (preferRedirect = false) => {
    setError('');
    setGoogleLoading(true);
    try {
      if (preferRedirect && !isInIframe) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }

      const cred = await signInWithPopup(auth, googleProvider);
      const fbEmail = (cred.user.email || '').trim().toLowerCase();

      if (!fbEmail || !cred.user.emailVerified) {
        await signOut(auth).catch(() => {});
        setError('La cuenta de Google no tiene un correo verificado.');
        return;
      }

      if (!isAllowedFrontendEmail(fbEmail)) {
        await signOut(auth).catch(() => {});
        setError(
          `Correo no autorizado (${fbEmail}). Por ahora el acceso está restringido a cuentas habilitadas.`
        );
        return;
      }

      const idToken = await cred.user.getIdToken();
      setAuthToken(idToken);
      onAuthenticated(mapFirebaseUserToAppUser(cred.user));
    } catch (err) {
      await signOut(auth).catch(() => {});
      const code = (err as { code?: string } | null)?.code || '';
      const msg = err instanceof Error ? err.message : 'No se pudo completar el acceso con Google.';

      if (
        !isInIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          msg.includes('popup-blocked'))
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }

      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setError('Se cerró la ventana de selección de Google.');
      } else if (code === 'auth/cancelled-popup-request' || msg.includes('cancelled-popup-request')) {
        setError('Ya hay una ventana de Google abierta. Completa el acceso o intenta de nuevo.');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setError('El navegador bloqueó la ventana de Google. Permite ventanas emergentes e intenta otra vez.');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setError('Este dominio aún no está autorizado en Firebase Authentication.');
      } else if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
        setError('Sin conexión con Google. Verifica tu internet e intenta nuevamente.');
      } else {
        setError(msg);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[430px] flex flex-col items-center">
        <div className="text-center mb-7">
          <h1 className="text-[32px] font-extrabold text-slate-950 tracking-tight leading-tight">
            Bienvenido
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Ingresa con tu correo{' '}
            <span className="font-mono text-slate-700">@mipersa.pe</span>{' '}
            o cuenta autorizada
          </p>
        </div>

        <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-7 shadow-xs">
          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleGoogleSignIn(false)}
            disabled={googleLoading}
            className="w-full py-3 px-4 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-xl text-sm font-semibold text-slate-800 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{googleLoading ? 'Conectando con Google...' : 'Continuar con Google'}</span>
          </button>

          {!isInIframe && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => void handleGoogleSignIn(true)}
                disabled={googleLoading}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer disabled:opacity-50"
              >
                ¿Tu navegador bloquea ventanas emergentes? Ingresar por redirección
              </button>
            </div>
          )}

          <p className="mt-4 text-center text-[11px] text-slate-400">
            Acceso verificado directamente con Firebase Authentication.
          </p>
        </div>
      </div>
    </div>
  );
}
