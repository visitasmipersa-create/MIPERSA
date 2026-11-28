import React, { useCallback, useEffect, useState } from 'react';
import {
  Route as RouteIcon,
  Check,
  ArrowUp,
  ArrowDown,
  Trash2,
  PlusCircle,
  RefreshCw,
  Navigation,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatDistanceKm, formatDuration } from '../lib/polyline';
import { mapDeliveryRoutesToRender, mapProposalsToRender, RoutesMap } from './MapComponents';
import type { AppSettings, DeliveryRoute, Dispatch, Driver, RouteProposal } from '../types';

interface RoutePlannerModuleProps {
  settings: AppSettings;
  onDataChanged: () => void;
  onNavigateToDispatches?: () => void;
}

interface NearbyCandidate {
  dispatchId: number;
  order_code: string;
  clientName: string;
  address: string;
  district: string;
  packages: number;
  weight_kg: number;
  addedKm: number;
  addedMinutes: number;
  nearestStopKm: number;
}

export function RoutePlannerModule({ settings, onDataChanged, onNavigateToDispatches }: RoutePlannerModuleProps) {
  const [subMode, setSubMode] = useState<'plan' | 'manage'>('plan');
  const [pendingDispatches, setPendingDispatches] = useState<Dispatch[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [activeRoutes, setActiveRoutes] = useState<DeliveryRoute[]>([]);

  // Planner selections
  const [selectedDispatchIds, setSelectedDispatchIds] = useState<number[]>([]);
  const [selectedDriverIds, setSelectedDriverIds] = useState<number[]>([]);
  const [returnToDepot, setReturnToDepot] = useState(true);
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [startTime, setStartTime] = useState(settings.work_start_time || '08:00');
  const [proposals, setProposals] = useState<RouteProposal[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | number | null>(null);
  const [planning, setPlanning] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Route Management selections
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [nearbyCandidates, setNearbyCandidates] = useState<NearbyCandidate[]>([]);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const loadAll = useCallback(async () => {
    const [dRes, fRes, rRes] = await Promise.all([
      apiFetch<{ dispatches: Dispatch[] }>('/api/dispatches?status=pendiente_asignacion'),
      apiFetch<{ drivers: Driver[] }>('/api/fleet'),
      apiFetch<{ routes: DeliveryRoute[] }>('/api/routes'),
    ]);

    const ready = dRes.dispatches.filter((d) => d.lat !== null && d.lng !== null);
    setPendingDispatches(ready);
    setSelectedDispatchIds(ready.map((d) => d.id));

    const availDrivers = fRes.drivers.filter((dr) => dr.vehicle_id !== null);
    setDrivers(availDrivers);
    setSelectedDriverIds(availDrivers.slice(0, 3).map((dr) => dr.id));

    setActiveRoutes(rRes.routes);
    if (rRes.routes.length > 0 && !selectedRouteId) {
      setSelectedRouteId(rRes.routes[0].id);
    }
  }, [selectedRouteId]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  const handleGenerateProposals = async () => {
    if (selectedDispatchIds.length === 0 || selectedDriverIds.length === 0) {
      setFeedback({ type: 'err', msg: 'Seleccione despachos geolocalizados y al menos un repartidor.' });
      return;
    }
    setFeedback(null);
    setPlanning(true);
    try {
      const res = await apiFetch<{ proposals: RouteProposal[] }>('/api/routes/plan-preview', {
        method: 'POST',
        body: JSON.stringify({
          dispatchIds: selectedDispatchIds,
          driverIds: selectedDriverIds,
          returnToDepot,
          avoidTolls,
          startTime,
        }),
      });
      setProposals(res.proposals);
      if (res.proposals.length > 0) {
        setHighlightedId(res.proposals[0].tempId);
      }
      setFeedback({
        type: 'ok',
        msg: `Se generaron ${res.proposals.length} rutas optimizadas con agrupación geográfica equilibrada.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error generando rutas' });
    } finally {
      setPlanning(false);
    }
  };

  const handleConfirmProposals = async () => {
    if (proposals.length === 0) return;
    setConfirming(true);
    try {
      await apiFetch('/api/routes/confirm', {
        method: 'POST',
        body: JSON.stringify({
          routeDate: new Date().toISOString().slice(0, 10),
          proposals,
        }),
      });
      setProposals([]);
      setSubMode('manage');
      setFeedback({ type: 'ok', msg: 'Rutas aprobadas y asignadas a los repartidores.' });
      await loadAll();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error guardando rutas' });
    } finally {
      setConfirming(false);
    }
  };

  const selectedRoute = activeRoutes.find((r) => r.id === selectedRouteId) || null;

  const handleMoveStop = async (route: DeliveryRoute, index: number, dir: -1 | 1) => {
    const newIndex = index + dir;
    if (newIndex < 0 || newIndex >= route.stops.length) return;
    const ids = route.stops.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(newIndex, 0, moved);
    await apiFetch(`/api/routes/${route.id}/reorder-stops`, {
      method: 'POST',
      body: JSON.stringify({ stopIds: ids, optimize: false }),
    });
    await loadAll();
  };

  const handleReoptimizeRoute = async (routeId: number) => {
    await apiFetch(`/api/routes/${routeId}/reorder-stops`, {
      method: 'POST',
      body: JSON.stringify({ optimize: true }),
    });
    setFeedback({ type: 'ok', msg: 'Secuencia de paradas reoptimizada por carretera.' });
    await loadAll();
  };

  const handleRemoveStop = async (routeId: number, stopId: number) => {
    await apiFetch(`/api/routes/${routeId}/remove-stop/${stopId}`, { method: 'POST' });
    setFeedback({ type: 'ok', msg: 'Cliente retirado de la ruta y devuelto a pendientes.' });
    await loadAll();
    onDataChanged();
  };

  const handleReassignDriver = async (routeId: number, driverId: number) => {
    const drv = drivers.find((d) => d.id === driverId);
    await apiFetch(`/api/routes/${routeId}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ driverId, vehicleId: drv?.vehicle_id || undefined }),
    });
    setFeedback({ type: 'ok', msg: 'Repartidor actualizado en la ruta.' });
    await loadAll();
  };

  const handleEvaluateNearby = async (routeId: number) => {
    setLoadingNearby(true);
    try {
      const res = await apiFetch<{ candidates: NearbyCandidate[] }>(`/api/routes/${routeId}/evaluate-nearby`);
      setNearbyCandidates(res.candidates);
    } finally {
      setLoadingNearby(false);
    }
  };

  const handleInsertDispatch = async (routeId: number, dispatchId: number) => {
    await apiFetch(`/api/routes/${routeId}/insert-dispatch`, {
      method: 'POST',
      body: JSON.stringify({ dispatchId, optimize: true }),
    });
    setFeedback({ type: 'ok', msg: 'Despacho cercano incorporado y ruta recalculada.' });
    setNearbyCandidates((prev) => prev.filter((c) => c.dispatchId !== dispatchId));
    await loadAll();
    onDataChanged();
  };

  const depot = {
    lat: Number(settings.depot_lat) || -12.0488,
    lng: Number(settings.depot_lng) || -77.0715,
    name: settings.depot_name || 'Almacén Central',
  };

  const mapRoutes =
    subMode === 'plan'
      ? proposals.length > 0
        ? mapProposalsToRender(proposals)
        : []
      : mapDeliveryRoutesToRender(activeRoutes);

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setSubMode('plan')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subMode === 'plan' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            1. Crear rutas nuevas ({pendingDispatches.length})
          </button>
          <button
            onClick={() => setSubMode('manage')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subMode === 'manage' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            2. Rutas creadas ({activeRoutes.length})
          </button>
        </div>

        {subMode === 'plan' && proposals.length > 0 && (
          <button
            onClick={handleConfirmProposals}
            disabled={confirming}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            {confirming ? 'Guardando...' : `Aprobar y enviar ${proposals.length} rutas`}
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-sm flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{feedback.msg}</span>
          <button onClick={() => setFeedback(null)} className="text-xs underline">Cerrar</button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[620px]">
        {/* Left Control Column */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden max-h-[720px]">
          {subMode === 'plan' ? (
            <div className="flex flex-col h-full overflow-y-auto p-4 space-y-5">
              {/* Step 1: Select Fleet */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-slate-800">
                    Paso 1 · Repartidores para hoy
                  </h4>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {selectedDriverIds.length} elegidos
                  </span>
                </div>
                <div className="space-y-1.5">
                  {drivers.map((dr) => {
                    const checked = selectedDriverIds.includes(dr.id);
                    return (
                      <label
                        key={dr.id}
                        className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer text-xs ${
                          checked ? 'border-blue-600 bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedDriverIds((prev) =>
                                e.target.checked ? [...prev, dr.id] : prev.filter((id) => id !== dr.id)
                              );
                            }}
                            className="rounded border-slate-300 text-blue-700"
                          />
                          <div>
                            <div className="font-medium text-slate-900">{dr.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {dr.vehicle_label} · {dr.plate}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono text-[11px] text-slate-600 tabular-nums text-right">
                          {dr.capacity_kg} kg · {dr.max_stops} par.
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Select Pending Dispatches */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-slate-800">
                    Paso 2 · Pedidos listos ({pendingDispatches.length})
                  </h4>
                  {pendingDispatches.length > 0 && (
                    <button
                      onClick={() =>
                        setSelectedDispatchIds(
                          selectedDispatchIds.length === pendingDispatches.length
                            ? []
                            : pendingDispatches.map((d) => d.id)
                        )
                      }
                      className="text-xs text-blue-700 hover:underline"
                    >
                      {selectedDispatchIds.length === pendingDispatches.length ? 'Quitar todos' : 'Elegir todos'}
                    </button>
                  )}
                </div>
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {pendingDispatches.length === 0 ? (
                    <div className="p-4 text-xs text-slate-600 text-center space-y-2.5">
                      <p>No hay pedidos listos para repartir todavía.</p>
                      {onNavigateToDispatches && (
                        <button
                          onClick={onNavigateToDispatches}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg"
                        >
                          Ir a Pedidos del día →
                        </button>
                      )}
                    </div>
                  ) : (
                    pendingDispatches.map((d) => {
                      const checked = selectedDispatchIds.includes(d.id);
                      return (
                        <label
                          key={d.id}
                          className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedDispatchIds((prev) =>
                                  e.target.checked ? [...prev, d.id] : prev.filter((id) => id !== d.id)
                                )
                              }
                              className="rounded border-slate-300 text-blue-700"
                            />
                            <div className="truncate">
                              <span className="font-medium text-slate-900">{d.client_name}</span>
                              <span className="text-slate-500"> · {d.client_district}</span>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0 ml-2">
                            {d.weight_kg} kg
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Step 3: Optimization Parameters */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <h4 className="text-xs font-semibold text-slate-800">
                  Paso 3 · Hora de salida y opciones
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-600 mb-1">Hora de salida</label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-1.5">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={returnToDepot}
                        onChange={(e) => setReturnToDepot(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Regresar al almacén
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={avoidTolls}
                        onChange={(e) => setAvoidTolls(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Evitar peajes
                    </label>
                  </div>
                </div>

                <button
                  onClick={handleGenerateProposals}
                  disabled={planning || selectedDispatchIds.length === 0 || selectedDriverIds.length === 0}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
                >
                  <RouteIcon className="w-4 h-4" />
                  {planning ? 'Calculando mejores rutas...' : 'Calcular rutas sugeridas'}
                </button>
              </div>

              {/* Proposals Summary */}
              {proposals.length > 0 && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-emerald-900">
                        Paso 4 · Listo para confirmar
                      </div>
                      <div className="text-[11px] text-emerald-800 mt-0.5">
                        Revisa los colores en el mapa y envía las rutas.
                      </div>
                    </div>
                    <button
                      onClick={handleConfirmProposals}
                      disabled={confirming}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {confirming ? 'Enviando...' : 'Aprobar rutas'}
                    </button>
                  </div>
                  {proposals.map((p) => {
                    const loadPct = Math.min(100, Math.round((p.totalWeightKg / Math.max(1, p.capacityKg)) * 100));
                    return (
                      <div
                        key={p.tempId}
                        onClick={() => setHighlightedId(p.tempId)}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          highlightedId === p.tempId ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: p.color }}
                            />
                            <span className="text-sm font-semibold text-slate-900">{p.name}</span>
                          </div>
                          <span className="font-mono text-xs text-slate-700 tabular-nums">
                            {formatDistanceKm(p.totalDistanceMeters)} · {formatDuration(p.estimatedDurationSec)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          {p.driverName} · {p.vehicleLabel} · Fin est. {p.estimatedFinishTime}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                          <span>{p.stops.length} clientes · {p.totalPackages} bultos</span>
                          <span>Carga: {p.totalWeightKg}/{p.capacityKg} kg ({loadPct}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* ACTIVE ROUTES MANAGEMENT PANEL */
            <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4">
              {activeRoutes.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 my-auto space-y-3">
                  <p>Todavía no has creado rutas para hoy.</p>
                  <button
                    onClick={() => setSubMode('plan')}
                    className="px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg"
                  >
                    Crear rutas ahora
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Elige una ruta para revisar o ajustar
                    </label>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {activeRoutes.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => {
                            setSelectedRouteId(r.id);
                            setHighlightedId(r.id);
                            setNearbyCandidates([]);
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                            selectedRouteId === r.id ? 'border-blue-600 bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                              {r.code} · {r.name}
                            </span>
                            <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                              {formatDistanceKm(r.total_distance_meters)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {r.driver_name || 'Sin repartidor'} · {r.stops.length} paradas · Fin est. {r.estimated_finish_time} · {r.status}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedRoute && (
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">Repartidor Asignado</label>
                          <select
                            value={selectedRoute.driver_id || ''}
                            onChange={(e) => handleReassignDriver(selectedRoute.id, Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            {drivers.map((dr) => (
                              <option key={dr.id} value={dr.id}>
                                {dr.name} ({dr.plate})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-end gap-1.5">
                          <button
                            onClick={() => handleReoptimizeRoute(selectedRoute.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Reoptimizar
                          </button>
                          <button
                            onClick={() => handleEvaluateNearby(selectedRoute.id)}
                            disabled={loadingNearby}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-blue-600 text-blue-700 rounded-lg hover:bg-blue-50"
                          >
                            <Navigation className="w-3.5 h-3.5" /> Cercanos
                          </button>
                        </div>
                      </div>

                      {/* Nearby Dispatch Insertion Evaluator (§3.6) */}
                      {nearbyCandidates.length > 0 && (
                        <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-2">
                          <div className="text-xs font-semibold text-amber-900">
                            Despachos pendientes cercanos a esta ruta
                          </div>
                          {nearbyCandidates.map((cand) => (
                            <div
                              key={cand.dispatchId}
                              className="flex items-center justify-between gap-2 text-xs bg-white p-2 rounded border border-amber-100"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 truncate">{cand.clientName}</div>
                                <div className="text-[11px] text-slate-500 tabular-nums">
                                  +{cand.addedKm} km · +{cand.addedMinutes} min · {cand.district}
                                </div>
                              </div>
                              <button
                                onClick={() => handleInsertDispatch(selectedRoute.id, cand.dispatchId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-700 text-white rounded text-[11px] font-medium shrink-0"
                              >
                                <PlusCircle className="w-3 h-3" /> Añadir
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Ordered Stops List */}
                      <div>
                        <div className="text-xs font-semibold text-slate-700 mb-2">
                          Orden de Visita ({selectedRoute.stops.length} paradas · {formatDuration(selectedRoute.estimated_duration_sec)})
                        </div>
                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                          {selectedRoute.stops.map((st, idx) => (
                            <div key={st.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-5 h-5 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums"
                                  style={{ backgroundColor: selectedRoute.color }}
                                >
                                  {st.stop_order}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-medium text-slate-900 truncate">{st.client_name}</div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    ETA {st.eta_time} · {st.client_address}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  disabled={idx === 0}
                                  onClick={() => handleMoveStop(selectedRoute, idx, -1)}
                                  className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30"
                                  title="Subir parada"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  disabled={idx === selectedRoute.stops.length - 1}
                                  onClick={() => handleMoveStop(selectedRoute, idx, 1)}
                                  className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30"
                                  title="Bajar parada"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleRemoveStop(selectedRoute.id, st.id)}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded"
                                  title="Retirar de ruta"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Interactive Routes Map */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden relative min-h-[520px]">
          <RoutesMap
            depot={depot}
            routes={mapRoutes}
            highlightedRouteId={highlightedId}
            extraPendingPoints={
              subMode === 'plan' && proposals.length === 0
                ? pendingDispatches
                    .filter((d) => selectedDispatchIds.includes(d.id) && d.lat !== null && d.lng !== null)
                    .map((d) => ({ id: d.id, name: d.client_name || d.raw_client_name, lat: d.lat!, lng: d.lng! }))
                : []
            }
          />
        </div>
      </div>
    </div>
  );
}
