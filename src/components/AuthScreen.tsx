import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, User as UserIcon } from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { apiFetch, setAuthToken } from '../lib/api';
import type { User } from '../types';

interface AuthScreenProps {
  needsSetup: boolean;
  onAuthenticated: (user: User) => void;
}

type AuthMode = 'login' | 'setup' | 'register';

export function AuthScreen({ needsSetup, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showForgotNote, setShowForgotNote] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setShowForgotNote(false);
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken();
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      await signOut(auth).catch(() => {});
      const msg = err instanceof Error ? err.message : 'No se pudo completar el acceso con Google.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Se cerró la ventana de selección de Google.');
      } else {
        setError(msg);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setShowForgotNote(false);
    setLoading(true);
    try {
      const isBootstrap = mode === 'setup' || mode === 'register';
      const endpoint = isBootstrap ? '/api/auth/bootstrap' : '/api/auth/login';
      const cleanEmail = email.trim().toLowerCase();
      const body = isBootstrap
        ? { email: cleanEmail, fullName: fullName.trim(), password }
        : { email: cleanEmail, password };

      const res = await apiFetch<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de autenticación');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setShowForgotNote(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[430px] flex flex-col items-center">
        {/* Centered Header Above Card */}
        <div className="text-center mb-7">
          <h1 className="text-[32px] font-extrabold text-slate-950 tracking-tight leading-tight">
            {mode === 'setup'
              ? 'Activar Administrador'
              : mode === 'register'
                ? 'Crear Cuenta'
                : 'Bienvenido'}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Ingresa con tu correo{' '}
            <span className="font-mono text-slate-700">@mipersa.pe</span>{' '}
            o cuenta autorizada
          </p>
        </div>

        {/* Main Card */}
        <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-7 shadow-xs">
          {/* Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-xl text-sm font-semibold text-slate-800 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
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

          {/* Divider */}
          <div className="relative my-5 flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-xs text-slate-400">o</span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              {error}
            </div>
          )}

          {showForgotNote && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
              Puedes ingresar directamente con <strong>Continuar con Google</strong> usando tu correo autorizado, o restablecer el acceso configurando tu clave inicial en <em>Configuración inicial: Activar Administrador</em> si aún no has creado una contraseña.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'setup' || mode === 'register') && (
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Nombre completo
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Piero Chuica"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C4162A]/15 focus:border-[#C4162A]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                Correo corporativo
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@mipersa.pe"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C4162A]/15 focus:border-[#C4162A]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Contraseña
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setShowForgotNote((v) => !v)}
                    className="text-xs font-semibold text-[#C4162A] hover:text-[#9E1020] cursor-pointer"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C4162A]/15 focus:border-[#C4162A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Mostrar u ocultar contraseña"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full py-3 px-4 bg-[#C4162A] hover:bg-[#A51122] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {loading
                ? 'Verificando...'
                : mode === 'setup'
                  ? 'Activar Administrador'
                  : mode === 'register'
                    ? 'Crear Cuenta'
                    : 'Ingresar'}
            </button>
          </form>
        </div>

        {/* Footer Links Below Card */}
        <div className="mt-6 text-center space-y-2.5">
          {mode === 'login' ? (
            <>
              <div className="text-xs text-slate-600">
                ¿No tienes cuenta?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-[#C4162A] hover:text-[#9E1020] cursor-pointer"
                >
                  Crear una
                </button>
              </div>
              {needsSetup && (
                <div>
                  <button
                    type="button"
                    onClick={() => switchMode('setup')}
                    className="text-xs text-slate-500 underline hover:text-slate-700 cursor-pointer"
                  >
                    Configuración inicial: Activar Administrador
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-slate-600">
              ¿Ya tienes acceso habilitado?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-semibold text-[#C4162A] hover:text-[#9E1020] cursor-pointer"
              >
                Volver a Ingresar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
