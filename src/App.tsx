/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Home,
  Users,
  Map as MapIcon,
  ClipboardList,
  Route as RouteIcon,
  Navigation,
  BarChart3,
  LogOut,
  AlertTriangle,
  Menu,
  X,
} from 'lucide-react';
import { getRedirectResult, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, isAllowedFrontendEmail, mapFirebaseUserToAppUser } from './lib/firebase';
import { ApiError, apiFetch, setAuthToken } from './lib/api';
import { AuthScreen } from './components/AuthScreen';
import { OverviewHome, type NavTarget } from './components/OverviewHome';
import { ClientsModule } from './components/ClientsModule';
import { GeneralMapModule } from './components/GeneralMapModule';
import { DispatchesModule } from './components/DispatchesModule';
import { RoutePlannerModule } from './components/RoutePlannerModule';
import { TrackingAndDriverModule } from './components/TrackingAndDriverModule';
import { ReportsAndFleetModule } from './components/ReportsAndFleetModule';
import type { AppSettings, ClientStats, User } from './types';

type NavKey = 'home' | 'clients' | 'map' | 'dispatches' | 'planner' | 'tracking' | 'reports';

const DEFAULT_SETTINGS: AppSettings = {
  depot_name: 'Almacén Central Lima',
  depot_address: 'Av. Nicolás Arriola 1250, La Victoria, Lima',
  depot_lat: '-12.0875',
  depot_lng: '-77.0025',
  region_code: 'pe',
  language_code: 'es',
  default_service_minutes: '12',
  work_start_time: '08:00',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authBannerError, setAuthBannerError] = useState('');
  const [activeNav, setActiveNav] = useState<NavKey>('home');
  const [clientsInitialTab, setClientsInitialTab] = useState<'master' | 'geolocation'>('master');
  const [clientsGeoOnlyDispatches, setClientsGeoOnlyDispatches] = useState(true);
  const [clientsDispatchDate, setClientsDispatchDate] = useState('');
  const [clientsReviewFilter, setClientsReviewFilter] = useState<'' | 'alternatives' | 'high_confidence' | 'pending' | 'partial_match' | 'not_found'>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [clientStats, setClientStats] = useState<ClientStats | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const rawMapsKey = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const apiKey = ['none', 'null', 'undefined'].includes(rawMapsKey.toLowerCase()) ? '' : rawMapsKey;

  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  useEffect(() => {
    let mounted = true;

    const handleFirebaseUser = async (fbUser: import('firebase/auth').User | null) => {
      if (!mounted) return;
      if (!fbUser) {
        setAuthToken(null);
        setUser(null);
        setCheckingAuth(false);
        return;
      }

      const fbEmail = (fbUser.email || '').trim().toLowerCase();
      if (!fbEmail || !fbUser.emailVerified) {
        await signOut(auth).catch(() => {});
        if (mounted) {
          setAuthToken(null);
          setUser(null);
          setAuthBannerError('La cuenta de Google no tiene un correo verificado.');
          setCheckingAuth(false);
        }
        return;
      }

      if (!isAllowedFrontendEmail(fbEmail)) {
        await signOut(auth).catch(() => {});
        if (mounted) {
          setAuthToken(null);
          setUser(null);
          setAuthBannerError(
            `Correo no autorizado (${fbEmail}). Por ahora el acceso está restringido a cuentas habilitadas.`
          );
          setCheckingAuth(false);
        }
        return;
      }

      const idToken = await fbUser.getIdToken().catch(() => null);
      if (!mounted) return;
      if (idToken) {
        setAuthBannerError('');
        setAuthToken(idToken);
        setUser((prev) => prev || mapFirebaseUserToAppUser(fbUser));
      }
      setCheckingAuth(false);
    };

    void getRedirectResult(auth)
      .then((redirectCred) => {
        if (redirectCred?.user && mounted) {
          return handleFirebaseUser(redirectCred.user);
        }
        return undefined;
      })
      .catch((err) => {
        if (mounted) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('unauthorized-domain')) {
            setAuthBannerError('Este dominio aún no está autorizado en Firebase Authentication.');
          }
        }
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      void handleFirebaseUser(fbUser);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const refreshContext = useCallback(async () => {
    try {
      const [sRes, cRes] = await Promise.all([
        apiFetch<{ settings: AppSettings }>('/api/settings'),
        apiFetch<{ stats: ClientStats }>('/api/clients?limit=10&offset=0'),
      ]);
      setBackendAvailable(true);
      setSettings(sRes.settings);
      setClientStats(cRes.stats);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      if (err instanceof ApiError && err.isMissingBackend) {
        setBackendAvailable(false);
      }
    }
  }, []);

  useEffect(() => {
    if (user) {
      setActiveNav(user.role === 'driver' ? 'tracking' : 'home');
      void refreshContext();
    }
  }, [user, refreshContext]);

  const handleLogout = () => {
    void signOut(auth).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setActiveNav('home');
  };

  const handleNavigate = (
    target: NavTarget,
    opts?: {
      dispatchOnly?: boolean;
      dispatchDate?: string;
      reviewFilter?: '' | 'alternatives' | 'high_confidence' | 'pending' | 'partial_match' | 'not_found';
    }
  ) => {
    if (target === 'clients_geo') {
      setClientsInitialTab('geolocation');
      setClientsGeoOnlyDispatches(opts?.dispatchOnly ?? true);
      setClientsDispatchDate(opts?.dispatchDate || '');
      setClientsReviewFilter(opts?.reviewFilter ?? '');
      setActiveNav('clients');
      return;
    }
    if (target === 'clients') {
      setClientsInitialTab('master');
      setClientsGeoOnlyDispatches(true);
      setClientsDispatchDate('');
      setClientsReviewFilter('');
    }
    setActiveNav(target);
  };

  const pendingClientsCount = clientStats
    ? clientStats.pending + clientStats.partialMatch + clientStats.notFound
    : 0;

  const navItems: Array<{
    key: NavKey;
    label: string;
    hint?: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: Array<'dispatcher' | 'driver'>;
    section?: 'main' | 'tools';
  }> = [
    { key: 'home', label: 'Inicio', icon: Home, roles: ['dispatcher'], section: 'main' },
    {
      key: 'clients',
      label: '1. Clientes',
      hint: pendingClientsCount > 0 ? String(pendingClientsCount) : undefined,
      icon: Users,
      roles: ['dispatcher'],
      section: 'main',
    },
    { key: 'dispatches', label: '2. Pedidos del día', icon: ClipboardList, roles: ['dispatcher'], section: 'main' },
    { key: 'planner', label: '3. Armar rutas', icon: RouteIcon, roles: ['dispatcher'], section: 'main' },
    {
      key: 'tracking',
      label: user?.role === 'driver' ? 'Mi ruta hoy' : '4. Entregas en vivo',
      icon: Navigation,
      roles: ['dispatcher', 'driver'],
      section: 'main',
    },
    { key: 'map', label: 'Mapa de clientes', icon: MapIcon, roles: ['dispatcher'], section: 'tools' },
    { key: 'reports', label: 'Flota y reportes', icon: BarChart3, roles: ['dispatcher'], section: 'tools' },
  ];

  const visibleNav = user ? navItems.filter((item) => item.roles.includes(user.role)) : [];
  const mainNav = visibleNav.filter((n) => n.section === 'main');
  const toolNav = visibleNav.filter((n) => n.section === 'tools');
  const activeTitle =
    activeNav === 'home'
      ? 'Resumen de Operación'
      : visibleNav.find((n) => n.key === activeNav)?.label.replace(/^\d+\.\s*/, '') || 'Panel Operativo';

  return (
    <APIProvider apiKey={apiKey} language="es" region="PE">
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        {quotaExceeded && (
          <div className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 px-4 py-2 text-xs text-amber-950 flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Google Maps Demo Key quota exceeded.</strong> Daily or per-minute usage limits for this demonstration key have been reached. To continue using Google Maps without interruption,{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-900"
              >
                enable billing and configure your own Google Cloud API key
              </a>
              .
            </span>
          </div>
        )}

        {checkingAuth ? (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
            Iniciando RutaGeo Distribución...
          </div>
        ) : !user ? (
          <AuthScreen
            initialError={authBannerError}
            onAuthenticated={(loggedUser) => {
              setAuthBannerError('');
              setUser(loggedUser);
            }}
          />
        ) : (
          <div className="flex-1 flex min-h-0">
            {/* Desktop Left Sidebar */}
            <aside className="hidden lg:flex w-64 bg-slate-950 text-slate-100 flex-col shrink-0 border-r border-slate-800">
              <div className="px-5 py-4 border-b border-slate-800">
                <div className="text-sm font-bold tracking-tight text-white">RutaGeo Distribución</div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">{settings.depot_name}</div>
              </div>

              <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
                <div className="space-y-1">
                  {user.role === 'dispatcher' && (
                    <div className="px-3 pb-1 text-[11px] font-medium text-slate-400">
                      Flujo de trabajo
                    </div>
                  )}
                  {mainNav.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.key;
                    return (
                      <button
                        key={item.key}
                        onClick={() => handleNavigate(item.key)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-700 text-white'
                            : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.hint && (
                          <span className={`font-mono text-[11px] tabular-nums ${isActive ? 'text-blue-100' : 'text-amber-400'}`}>
                            {item.hint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {toolNav.length > 0 && (
                  <div className="space-y-1 pt-2 border-t border-slate-800/80">
                    <div className="px-3 pb-1 text-[11px] font-medium text-slate-400">
                      Consulta y ajustes
                    </div>
                    {toolNav.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeNav === item.key;
                      return (
                        <button
                          key={item.key}
                          onClick={() => handleNavigate(item.key)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left whitespace-nowrap ${
                            isActive
                              ? 'bg-blue-700 text-white'
                              : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </nav>

              <div className="p-3 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
                  <div className="text-[11px] text-slate-400">
                    {user.role === 'dispatcher' ? 'Encargada de Distribución' : 'Repartidor'}
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </aside>

            {/* Mobile Drawer */}
            {mobileMenuOpen && (
              <div className="fixed inset-0 z-40 lg:hidden flex">
                <div className="w-64 bg-slate-950 text-slate-100 flex flex-col p-3">
                  <div className="flex items-center justify-between px-2 py-2 border-b border-slate-800 mb-2">
                    <span className="text-sm font-bold">RutaGeo</span>
                    <button onClick={() => setMobileMenuOpen(false)}>
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex-1 space-y-1 overflow-y-auto">
                    {visibleNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          onClick={() => {
                            handleNavigate(item.key);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium text-left ${
                            activeNav === item.key ? 'bg-blue-700 text-white' : 'text-slate-300'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4" />
                            <span>{item.label}</span>
                          </span>
                          {item.hint && <span className="font-mono text-[11px] text-amber-400">{item.hint}</span>}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-slate-300 border-t border-slate-800 mt-2 pt-3"
                  >
                    <LogOut className="w-4 h-4" />
                    Cerrar sesión
                  </button>
                </div>
                <div className="flex-1 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
              </div>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0">
              <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-8 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => setMobileMenuOpen(true)}
                    className="lg:hidden p-1.5 rounded border border-slate-200 text-slate-700"
                  >
                    <Menu className="w-4 h-4" />
                  </button>
                  <h1 className="text-sm lg:text-base font-semibold text-slate-900 truncate">{activeTitle}</h1>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
                  <span className="hidden md:inline truncate max-w-xs">{settings.depot_address}</span>
                  <span className="hidden md:inline text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-700 font-medium whitespace-nowrap">
                    {user.role === 'dispatcher' ? 'Encargada' : 'Repartidor'}
                  </span>
                </div>
              </header>

              <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
                <div className="max-w-[1440px] mx-auto">
                  {!backendAvailable && (
                    <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      Sesión iniciada con Firebase en modo solo web. La sincronización de clientes, pedidos y rutas requiere un servidor de datos conectado.
                    </div>
                  )}
                  {activeNav === 'home' && user.role === 'dispatcher' && (
                    <OverviewHome
                      userName={user.full_name}
                      settings={settings}
                      clientStats={clientStats}
                      refreshKey={refreshKey}
                      onNavigate={handleNavigate}
                    />
                  )}
                  {activeNav === 'clients' && user.role === 'dispatcher' && (
                    <ClientsModule
                      settings={settings}
                      initialSubTab={clientsInitialTab}
                      initialGeoOnlyDispatches={clientsGeoOnlyDispatches}
                      initialDispatchDate={clientsDispatchDate}
                      initialReviewFilter={clientsReviewFilter}
                      onDataChanged={refreshContext}
                      onNavigateToDispatches={() => setActiveNav('dispatches')}
                    />
                  )}
                  {activeNav === 'map' && user.role === 'dispatcher' && (
                    <GeneralMapModule
                      settings={settings}
                      refreshKey={refreshKey}
                      onDispatchCreated={refreshContext}
                    />
                  )}
                  {activeNav === 'dispatches' && user.role === 'dispatcher' && (
                    <DispatchesModule
                      onDataChanged={refreshContext}
                      onNavigateToPlanner={() => setActiveNav('planner')}
                      onNavigateToClientsGeo={(opts) => handleNavigate('clients_geo', opts)}
                    />
                  )}
                  {activeNav === 'planner' && user.role === 'dispatcher' && (
                    <RoutePlannerModule
                      settings={settings}
                      onDataChanged={refreshContext}
                      onNavigateToDispatches={() => setActiveNav('dispatches')}
                    />
                  )}
                  {activeNav === 'tracking' && (
                    <TrackingAndDriverModule
                      user={user}
                      settings={settings}
                      onDataChanged={refreshContext}
                    />
                  )}
                  {activeNav === 'reports' && user.role === 'dispatcher' && (
                    <ReportsAndFleetModule
                      settings={settings}
                      onSettingsUpdated={(s) => setSettings(s)}
                    />
                  )}
                </div>
              </main>
            </div>
          </div>
        )}
      </div>
    </APIProvider>
  );
}
