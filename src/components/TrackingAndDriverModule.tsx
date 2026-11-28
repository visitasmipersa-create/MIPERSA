import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Navigation,
  MapPin,
  CheckCircle2,
  XCircle,
  CalendarClock,
  Truck,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  LocateFixed,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatDistanceKm, formatDuration } from '../lib/polyline';
import { mapDeliveryRoutesToRender, RoutesMap } from './MapComponents';
import type { AppSettings, DeliveryRoute, Dispatch, Driver, RouteStop, User } from '../types';

interface TrackingAndDriverModuleProps {
  user: User;
  settings: AppSettings;
  onDataChanged: () => void;
}

const DISPATCH_STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  pendiente_asignacion: { label: 'Sin ruta aún', tone: 'text-amber-700' },
  asignado: { label: 'Asignado', tone: 'text-blue-700' },
  en_ruta: { label: 'En camino', tone: 'text-indigo-700' },
  entregado: { label: 'Entregado', tone: 'text-emerald-700' },
  no_entregado: { label: 'No entregado', tone: 'text-red-700' },
  reprogramado: { label: 'Reprogramado', tone: 'text-orange-700' },
};

const STOP_STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  pendiente: { label: 'Pendiente', tone: 'text-slate-600' },
  en_camino: { label: 'En camino', tone: 'text-indigo-700' },
  entregado: { label: 'Entregado', tone: 'text-emerald-700' },
  no_entregado: { label: 'No entregado', tone: 'text-red-700' },
  reprogramado: { label: 'Reprogramado', tone: 'text-orange-700' },
};

const INCIDENT_REASONS = [
  'Local cerrado en horario de visita',
  'Cliente ausente / sin recepción',
  'Dirección incorrecta o incompleta',
  'Pedido rechazado por cliente',
  'Tráfico intenso / cierre de vía',
  'Otro motivo operativo',
];

export function TrackingAndDriverModule({ user, settings, onDataChanged }: TrackingAndDriverModuleProps) {
  const isDriver = user.role === 'driver';
  const [viewMode, setViewMode] = useState<'tower' | 'driver'>(isDriver ? 'driver' : 'tower');
  const [routes, setRoutes] = useState<DeliveryRoute[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Stop Incident / Notes Modal
  const [modalStop, setModalStop] = useState<{
    stop: RouteStop;
    targetStatus: 'entregado' | 'no_entregado' | 'reprogramado';
  } | null>(null);
  const [incidentReason, setIncidentReason] = useState(INCIDENT_REASONS[0]);
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Driver Live GPS Consent & Watch State
  const [gpsConsent, setGpsConsent] = useState(false);
  const [gpsStatusText, setGpsStatusText] = useState('GPS desactivado (requiere consentimiento)');
  const watchIdRef = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [rRes, tRes, dRes] = await Promise.all([
        apiFetch<{ routes: DeliveryRoute[] }>('/api/routes'),
        apiFetch<{ drivers: Driver[] }>('/api/tracking/live'),
        apiFetch<{ dispatches: Dispatch[] }>('/api/dispatches'),
      ]);
      setRoutes(rRes.routes);
      setDrivers(tRes.drivers);
      setDispatches(dRes.dispatches);
      if (rRes.routes.length > 0) {
        setSelectedRouteId((prev) =>
          prev && rRes.routes.some((r) => r.id === prev) ? prev : rRes.routes[0].id
        );
      } else {
        setSelectedRouteId(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData().catch(() => {});
  }, [loadData]);

  // Periodic polling for live tracking tower (every 15s when mounted)
  useEffect(() => {
    const timer = window.setInterval(() => {
      loadData().catch(() => {});
    }, 15000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  // Manage navigator.geolocation.watchPosition when user gives explicit consent
  useEffect(() => {
    if (!gpsConsent) {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsStatusText('Navegador sin soporte de geolocalización. Puede usar pulso manual.');
      return;
    }

    setGpsStatusText('Solicitando permiso de ubicación al navegador...');
    const wid = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          await apiFetch('/api/tracking/ping', {
            method: 'POST',
            body: JSON.stringify({
              lat,
              lng,
              routeId: selectedRouteId,
              gpsSharing: true,
              driverId: user.driver_id || selectedRoute?.driver_id || undefined,
            }),
          });
          setGpsStatusText(`Compartiendo GPS en vivo (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
        } catch {
          setGpsStatusText('Error enviando coordenada GPS al servidor.');
        }
      },
      (err) => {
        setGpsStatusText(`Permiso GPS denegado o no disponible (${err.message}).`);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
    watchIdRef.current = wid;

    return () => {
      navigator.geolocation.clearWatch(wid);
      watchIdRef.current = null;
    };
  }, [gpsConsent, selectedRouteId, user.driver_id]);

  const toggleGpsConsent = async (enabled: boolean) => {
    setGpsConsent(enabled);
    if (!enabled) {
      setGpsStatusText('GPS detenido por el usuario.');
      const targetDriverId = user.driver_id || selectedRoute?.driver_id;
      if (targetDriverId && selectedRoute) {
        try {
          await apiFetch('/api/tracking/ping', {
            method: 'POST',
            body: JSON.stringify({
              lat: selectedRoute.origin_lat,
              lng: selectedRoute.origin_lng,
              routeId: selectedRoute.id,
              gpsSharing: false,
              driverId: targetDriverId,
            }),
          });
          loadData();
        } catch {
          // ignore cleanup failure
        }
      }
    }
  };

  const handleSendTestPing = async () => {
    const route = routes.find((r) => r.id === selectedRouteId) || routes[0];
    const targetDriverId = user.driver_id || route?.driver_id;
    if (!targetDriverId) {
      setFeedback({ type: 'err', msg: 'No hay repartidor vinculado para registrar pulso GPS.' });
      return;
    }
    const nextStop =
      route?.stops.find((s) => s.status === 'en_camino' || s.status === 'pendiente') || route?.stops[0];
    const lat = nextStop ? nextStop.lat - 0.0012 : Number(settings.depot_lat) || -12.0875;
    const lng = nextStop ? nextStop.lng + 0.0012 : Number(settings.depot_lng) || -77.0025;

    try {
      await apiFetch('/api/tracking/ping', {
        method: 'POST',
        body: JSON.stringify({
          lat,
          lng,
          routeId: route?.id || null,
          gpsSharing: true,
          driverId: targetDriverId,
        }),
      });
      setGpsStatusText(`Pulso de prueba registrado (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
      loadData();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error enviando GPS' });
    }
  };

  const handleQuickStatus = async (stop: RouteStop, status: 'en_camino' | 'pendiente') => {
    setSavingStatus(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/stops/${stop.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: 'ok', msg: `Parada #${stop.stop_order} (${stop.client_name}) marcada como ${status === 'en_camino' ? 'En camino' : 'Pendiente'}.` });
      await loadData();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error actualizando parada' });
    } finally {
      setSavingStatus(false);
    }
  };

  const handleConfirmModalStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalStop) return;
    setSavingStatus(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/stops/${modalStop.stop.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: modalStop.targetStatus,
          incidentReason: modalStop.targetStatus === 'entregado' ? '' : incidentReason,
          notes: deliveryNotes,
        }),
      });
      setModalStop(null);
      setDeliveryNotes('');
      setFeedback({ type: 'ok', msg: 'Estado de entrega actualizado correctamente.' });
      await loadData();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error guardando estado' });
    } finally {
      setSavingStatus(false);
    }
  };

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) || null;
  const depot = {
    lat: Number(settings.depot_lat) || -12.0875,
    lng: Number(settings.depot_lng) || -77.0025,
    name: settings.depot_name || 'Almacén Central',
  };

  // Counts across 6 operational states
  const stateCounts = {
    pendiente_asignacion: dispatches.filter((d) => d.status === 'pendiente_asignacion').length,
    asignado: dispatches.filter((d) => d.status === 'asignado').length,
    en_ruta: dispatches.filter((d) => d.status === 'en_ruta').length,
    entregado: dispatches.filter((d) => d.status === 'entregado').length,
    no_entregado: dispatches.filter((d) => d.status === 'no_entregado').length,
    reprogramado: dispatches.filter((d) => d.status === 'reprogramado').length,
  };

  const filteredDispatches = statusFilter
    ? dispatches.filter((d) => d.status === statusFilter)
    : dispatches;

  return (
    <div className="space-y-4">
      {/* Header & Role View Switch */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {isDriver ? 'Mi Ruta de Hoy' : 'Entregas en Vivo'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Sigue el avance de cada repartidor y actualiza el estado de las paradas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isDriver && (
            <div className="inline-flex border border-slate-200 rounded-md overflow-hidden">
              <button
                onClick={() => setViewMode('tower')}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  viewMode === 'tower' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Vista Supervisora
              </button>
              <button
                onClick={() => setViewMode('driver')}
                className={`px-3 py-1.5 text-xs font-medium border-l border-slate-200 whitespace-nowrap ${
                  viewMode === 'driver' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Vista Repartidor
              </button>
            </div>
          )}

          <button
            onClick={() => loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualizar
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-md border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{feedback.msg}</span>
          <button onClick={() => setFeedback(null)} className="underline ml-3">
            Cerrar
          </button>
        </div>
      )}

      {/* 6-state Operational Counters */}
      {!isDriver && viewMode === 'tower' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Object.entries(DISPATCH_STATUS_LABELS).map(([key, meta]) => {
            const count = stateCounts[key as keyof typeof stateCounts] || 0;
            const active = statusFilter === key;
            return (
              <button
                key={key}
                onClick={() => setStatusFilter(active ? '' : key)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className={`text-[11px] font-medium ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {meta.label}
                </div>
                <div className="text-xl font-bold tabular-nums mt-1">{count}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Split: Routes Map + Active Route / Driver Stop Checklist */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Map + Fleet GPS Panel */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <MapPin className="w-4 h-4 text-blue-700" />
                Mapa de Rutas y Ubicación de Flota en Campo
              </div>
              <select
                value={selectedRouteId ?? ''}
                onChange={(e) => setSelectedRouteId(e.target.value ? Number(e.target.value) : null)}
                className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-700"
              >
                {routes.length === 0 && <option value="">Sin rutas registradas</option>}
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.driver_name || 'Sin asignar'} ({r.stops.length} paradas)
                  </option>
                ))}
              </select>
            </div>
            <div className="h-[420px] w-full relative">
              <RoutesMap
                depot={depot}
                routes={mapDeliveryRoutesToRender(
                  viewMode === 'driver' && selectedRoute ? [selectedRoute] : routes
                )}
                highlightedRouteId={selectedRouteId}
                liveDrivers={drivers.filter((d) => d.gps_sharing === 1)}
              />
            </div>
          </div>

          {/* Live Fleet GPS Status (Dispatcher Tower) */}
          {!isDriver && viewMode === 'tower' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-2">
                <Truck className="w-4 h-4 text-slate-600" />
                Estado GPS en Vivo por Repartidor
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Repartidor</th>
                      <th className="px-3 py-2 font-semibold">Vehículo</th>
                      <th className="px-3 py-2 font-semibold">GPS Activo</th>
                      <th className="px-3 py-2 font-semibold">Última Posición</th>
                      <th className="px-3 py-2 font-semibold">Último Pulso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drivers.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {d.code} · {d.name}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{d.plate || 'Sin unidad'}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`text-xs font-medium ${
                              d.gps_sharing ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {d.gps_sharing ? 'Compartiendo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-600 tabular-nums">
                          {d.last_lat !== null && d.last_lng !== null
                            ? `${d.last_lat.toFixed(5)}, ${d.last_lng.toFixed(5)}`
                            : 'Sin lectura'}
                        </td>
                        <td className="px-3 py-2 text-slate-500 tabular-nums">
                          {d.last_gps_at || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right: Active Route Stop Sequence + Driver Consent GPS */}
        <div className="xl:col-span-5 space-y-4">
          {/* Revocable GPS Consent Panel (Driver Mode or Testing) */}
          {(isDriver || viewMode === 'driver') && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Compartir Ubicación GPS Durante la Ruta
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Al activar esta opción autoriza el envío periódico de su posición para seguimiento operativo. Puede desactivarlo en cualquier momento.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={gpsConsent}
                    onChange={(e) => toggleGpsConsent(e.target.checked)}
                    className="w-4 h-4 accent-blue-700"
                  />
                  <span className="text-xs font-medium text-slate-800">
                    {gpsConsent ? 'Activo' : 'Activar'}
                  </span>
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                <span className="font-mono">{gpsStatusText}</span>
                <button
                  type="button"
                  onClick={handleSendTestPing}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Simular ubicación
                </button>
              </div>
            </div>
          )}

          {/* Selected Route Stop List */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  {selectedRoute ? `${selectedRoute.code} · ${selectedRoute.name}` : 'Sin ruta seleccionada'}
                </div>
                {selectedRoute && (
                  <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {selectedRoute.driver_name || 'Sin repartidor'} · {selectedRoute.vehicle_plate || '—'} ·{' '}
                    {formatDistanceKm(selectedRoute.total_distance_meters)} ·{' '}
                    {formatDuration(selectedRoute.estimated_duration_sec)} · Fin est.{' '}
                    {selectedRoute.estimated_finish_time || '—'}
                  </div>
                )}
              </div>
              {selectedRoute && (
                <span className="text-[11px] font-semibold text-slate-600 uppercase">
                  {selectedRoute.status}
                </span>
              )}
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">Cargando rutas asignadas...</div>
            ) : !selectedRoute || selectedRoute.stops.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No hay paradas asignadas en esta ruta. Planifique y confirme rutas desde el módulo de Rutas.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
                {selectedRoute.stops.map((stop) => {
                  const sMeta = STOP_STATUS_LABELS[stop.status] || STOP_STATUS_LABELS.pendiente;
                  const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}`;
                  return (
                    <div key={stop.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <div
                            style={{ backgroundColor: selectedRoute.color || '#1D4ED8' }}
                            className="w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5"
                          >
                            {stop.stop_order}
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-slate-900">
                              {stop.client_name}{' '}
                              <span className="font-mono text-[11px] font-normal text-slate-500">
                                ({stop.client_code})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {stop.client_address} · {stop.client_district}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              Pedido {stop.order_code} · {stop.packages} bultos · {stop.weight_kg} kg · ETA{' '}
                              {stop.eta_time || '—'} · Ventana {stop.time_window}
                            </div>
                            {stop.incident_reason && (
                              <div className="text-[11px] text-red-700 mt-1 font-medium">
                                Incidencia: {stop.incident_reason}
                                {stop.delivery_notes ? ` — ${stop.delivery_notes}` : ''}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className={`text-[11px] font-semibold shrink-0 ${sMeta.tone}`}>
                          {sMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <a
                          href={navUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-medium"
                        >
                          <Navigation className="w-3 h-3" />
                          Abrir en Google Maps
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        {stop.status !== 'en_camino' && stop.status !== 'entregado' && (
                          <button
                            disabled={savingStatus}
                            onClick={() => handleQuickStatus(stop, 'en_camino')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 text-[11px] font-medium"
                          >
                            En camino
                          </button>
                        )}

                        {stop.status !== 'entregado' && (
                          <button
                            disabled={savingStatus}
                            onClick={() => {
                              setDeliveryNotes('');
                              setModalStop({ stop, targetStatus: 'entregado' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-medium"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Entregado
                          </button>
                        )}

                        <button
                          disabled={savingStatus}
                          onClick={() => {
                            setIncidentReason(INCIDENT_REASONS[0]);
                            setDeliveryNotes('');
                            setModalStop({ stop, targetStatus: 'no_entregado' });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 bg-white hover:bg-red-50 text-red-700 text-[11px] font-medium"
                        >
                          <XCircle className="w-3 h-3" />
                          No entregado
                        </button>

                        <button
                          disabled={savingStatus}
                          onClick={() => {
                            setIncidentReason('Cliente solicita reprogramación');
                            setDeliveryNotes('');
                            setModalStop({ stop, targetStatus: 'reprogramado' });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-orange-200 bg-white hover:bg-orange-50 text-orange-700 text-[11px] font-medium"
                        >
                          <CalendarClock className="w-3 h-3" />
                          Reprogramar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tower Full Dispatch Monitor Table */}
      {!isDriver && viewMode === 'tower' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="text-xs font-semibold text-slate-900">
              Monitor Global de Despachos ({filteredDispatches.length})
            </div>
            {statusFilter && (
              <button
                onClick={() => setStatusFilter('')}
                className="text-xs text-blue-700 hover:underline font-medium"
              >
                Limpiar filtro ({DISPATCH_STATUS_LABELS[statusFilter]?.label})
              </button>
            )}
          </div>
          <div className="overflow-x-auto max-h-[340px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">Pedido</th>
                  <th className="px-3 py-2 font-semibold">Cliente</th>
                  <th className="px-3 py-2 font-semibold">Distrito</th>
                  <th className="px-3 py-2 font-semibold">Ruta / Repartidor</th>
                  <th className="px-3 py-2 font-semibold">Estado</th>
                  <th className="px-3 py-2 font-semibold">Observación / Motivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDispatches.slice(0, 100).map((d) => {
                  const meta = DISPATCH_STATUS_LABELS[d.status] || DISPATCH_STATUS_LABELS.pendiente_asignacion;
                  return (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono font-medium text-slate-900">{d.order_code}</td>
                      <td className="px-3 py-2 text-slate-800">{d.client_name || d.raw_client_name}</td>
                      <td className="px-3 py-2 text-slate-600">{d.client_district || d.raw_district || '—'}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {d.route_code ? `${d.route_code} · ${d.driver_name || ''}` : 'Sin ruta'}
                      </td>
                      <td className="px-3 py-2">
                        <span className={`text-xs font-medium ${meta.tone}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {d.incident_reason || d.delivery_notes || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal for Confirming Delivery / Reporting Non-Delivery / Rescheduling */}
      {modalStop && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmModalStatus}
            className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {modalStop.targetStatus === 'entregado'
                  ? 'Confirmar Entrega Completada'
                  : modalStop.targetStatus === 'no_entregado'
                    ? 'Registrar Entrega No Realizada'
                    : 'Reprogramar Despacho'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Parada #{modalStop.stop.stop_order} · {modalStop.stop.client_name} ({modalStop.stop.order_code})
              </p>
            </div>

            {modalStop.targetStatus !== 'entregado' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Motivo operativo</label>
                <select
                  value={incidentReason}
                  onChange={(e) => setIncidentReason(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-md px-3 py-2 bg-white text-slate-800"
                >
                  {INCIDENT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  <option value="Cliente solicita reprogramación">Cliente solicita reprogramación</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Notas de entrega / receptor (opcional)
              </label>
              <textarea
                rows={3}
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Ej: Recibido por almacén / DNI receptor / observación en puerta..."
                className="w-full text-xs border border-slate-300 rounded-md px-3 py-2 text-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalStop(null)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingStatus}
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-slate-900 hover:bg-slate-800 text-white"
              >
                {savingStatus ? 'Guardando...' : 'Confirmar Registro'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
