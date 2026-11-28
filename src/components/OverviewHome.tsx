import React, { useEffect, useState } from 'react';
import {
  MapPin,
  ClipboardList,
  Route as RouteIcon,
  Navigation,
  ArrowRight,
  Map as MapIcon,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AppSettings, ClientStats, DeliveryRoute, Dispatch, Driver } from '../types';

export type NavTarget = 'home' | 'clients' | 'clients_geo' | 'map' | 'dispatches' | 'planner' | 'tracking' | 'reports';

interface OverviewHomeProps {
  userName: string;
  settings: AppSettings;
  clientStats: ClientStats | null;
  refreshKey: number;
  onNavigate: (target: NavTarget) => void;
}

export function OverviewHome({
  userName,
  settings,
  clientStats,
  refreshKey,
  onNavigate,
}: OverviewHomeProps) {
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [routes, setRoutes] = useState<DeliveryRoute[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ dispatches: Dispatch[] }>('/api/dispatches'),
      apiFetch<{ routes: DeliveryRoute[] }>('/api/routes'),
      apiFetch<{ drivers: Driver[] }>('/api/fleet'),
    ])
      .then(([dRes, rRes, fRes]) => {
        if (!active) return;
        setDispatches(dRes.dispatches);
        setRoutes(rRes.routes);
        setDrivers(fRes.drivers);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const totalClients = clientStats?.total || 0;
  const locatedClients = (clientStats?.validated || 0) + (clientStats?.highConfidence || 0);

  const readyDispatches = dispatches.filter(
    (d) => d.status === 'pendiente_asignacion' && d.lat !== null && d.lng !== null
  ).length;
  const attentionDispatches = dispatches.filter(
    (d) => d.status === 'pendiente_asignacion' && (!d.client_id || d.lat === null || d.lng === null)
  ).length;
  const doubtfulDispatches = dispatches.filter(
    (d) =>
      d.status === 'pendiente_asignacion' &&
      d.client_id &&
      (d.geocode_status === 'partial_match' || d.geocode_status === 'not_found')
  ).length;
  const inRouteDispatches = dispatches.filter((d) => d.status === 'asignado' || d.status === 'en_ruta').length;
  const deliveredDispatches = dispatches.filter((d) => d.status === 'entregado').length;

  const activeDriversCount = drivers.filter((d) => d.vehicle_id !== null).length;

  // Suggest the single most helpful next action focused ONLY on clients that actually have dispatches
  const suggestedAction =
    attentionDispatches > 0 || doubtfulDispatches > 0
      ? {
          title: `Tienes ${attentionDispatches + doubtfulDispatches} pedidos pendientes cuyos clientes necesitan ubicación`,
          desc: 'No hace falta ubicar los 2,000 clientes del maestro. Busca o elige la alternativa solo de quienes tienen despacho hoy.',
          cta: 'Ubicar clientes de hoy',
          target: 'dispatches' as NavTarget,
        }
      : readyDispatches > 0
        ? {
            title: `Tienes ${readyDispatches} pedidos listos para repartir`,
            desc: 'Sus clientes ya tienen ubicación exacta en el mapa. Agrúpalos por cercanía y asígnalos a tus repartidores.',
            cta: 'Armar rutas ahora',
            target: 'planner' as NavTarget,
          }
        : routes.length > 0
          ? {
              title: `Hay ${routes.length} rutas activas en seguimiento`,
              desc: 'Revisa el avance de cada repartidor y las entregas completadas en tiempo real.',
              cta: 'Ver entregas en vivo',
              target: 'tracking' as NavTarget,
            }
          : {
              title: 'Sube o registra los pedidos pendientes de hoy',
              desc: 'Una vez cargados los pedidos del día, el sistema ubicará solo a esos clientes para ahorrar tiempo y cuota de mapas.',
              cta: 'Ir a Pedidos del día',
              target: 'dispatches' as NavTarget,
            };

  const steps = [
    {
      num: 'Paso 1',
      title: 'Padrón de clientes',
      desc: 'Mantén registrados tus clientes y direcciones. No necesitas ubicar los 2,000 de golpe.',
      metric: `${totalClients} clientes registrados`,
      subMetric: `${locatedClients} ya tienen punto en mapa`,
      done: totalClients > 0,
      cta: 'Ver clientes',
      target: 'clients' as NavTarget,
      icon: MapPin,
    },
    {
      num: 'Paso 2',
      title: 'Pedidos de hoy y ubicación',
      desc: 'Sube los pedidos pendientes y ubica únicamente a los clientes que van a despacho hoy.',
      metric: `${readyDispatches} pedidos listos`,
      subMetric:
        attentionDispatches > 0
          ? `${attentionDispatches} clientes por ubicar`
          : doubtfulDispatches > 0
            ? `${doubtfulDispatches} por elegir alternativa`
            : `${dispatches.length} pedidos totales`,
      done: readyDispatches > 0 && attentionDispatches === 0,
      cta: 'Gestionar pedidos',
      target: 'dispatches' as NavTarget,
      icon: ClipboardList,
    },
    {
      num: 'Paso 3',
      title: 'Arma y asigna las rutas',
      desc: 'Elige a los repartidores disponibles y agrupa los pedidos cercanos en un clic.',
      metric: `${routes.length} rutas creadas`,
      subMetric: `${activeDriversCount} repartidores con unidad`,
      done: routes.length > 0,
      cta: 'Armar rutas',
      target: 'planner' as NavTarget,
      icon: RouteIcon,
    },
    {
      num: 'Paso 4',
      title: 'Controla las entregas',
      desc: 'Mira qué pedidos ya fueron entregados, cuáles siguen en calle y sus incidencias.',
      metric: `${deliveredDispatches} entregados`,
      subMetric: `${inRouteDispatches} en camino o asignados`,
      done: deliveredDispatches > 0,
      cta: 'Ver seguimiento',
      target: 'tracking' as NavTarget,
      icon: Navigation,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome + Single Clear Primary Next Action */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-slate-500">
            Hola, {userName} · {settings.depot_name}
          </div>
          <h2 className="text-xl lg:text-2xl font-semibold text-slate-900 tracking-tight">
            {suggestedAction.title}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {suggestedAction.desc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => onNavigate(suggestedAction.target)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            {suggestedAction.cta}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4-Step Guided Daily Workflow */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Flujo diario paso a paso
          </h3>
          <span className="text-xs text-slate-500">
            Sigue este orden para planificar tu reparto sin complicaciones
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-700">{step.num}</span>
                    {step.done ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Listo
                      </span>
                    ) : (
                      <Icon className="w-4 h-4 text-slate-400" />
                    )}
                  </div>

                  <div>
                    <h4 className="text-base font-semibold text-slate-900">{step.title}</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.desc}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 tabular-nums">
                      {loading && step.num !== 'Paso 1' ? 'Cargando...' : step.metric}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums mt-0.5">{step.subMetric}</div>
                  </div>

                  <button
                    onClick={() => onNavigate(step.target)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {step.cta}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Utility Shortcuts */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Accesos rápidos de consulta</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Explora todos tus clientes ubicados en el mapa o administra vehículos, repartidores y reportes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('map')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg whitespace-nowrap"
          >
            <MapIcon className="w-4 h-4 text-slate-600" />
            Ver Mapa de Clientes
          </button>
          <button
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg whitespace-nowrap"
          >
            <Truck className="w-4 h-4 text-slate-600" />
            Flota, Almacén y Reportes
          </button>
        </div>
      </div>
    </div>
  );
}
