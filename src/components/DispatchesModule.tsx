import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Download, Plus, Search, Trash2, Link2, MapPin, AlertTriangle, XCircle, Play, Pause, CheckCircle2, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { downloadDispatchesTemplate, parseDispatchesExcel } from '../lib/excel';
import { ClientAutocomplete } from './ClientAutocomplete';
import type { Client, Dispatch, GeocodeStatus } from '../types';

interface DispatchesModuleProps {
  onDataChanged: () => void;
  onNavigateToPlanner: () => void;
  onNavigateToClientsGeo?: (opts?: {
    dispatchOnly?: boolean;
    dispatchDate?: string;
    reviewFilter?: '' | 'alternatives' | 'high_confidence' | 'pending' | 'partial_match' | 'not_found';
  }) => void;
}

const DISPATCH_STATUS_UI: Record<string, { label: string; cls: string }> = {
  pendiente_asignacion: { label: 'Sin ruta aún', cls: 'text-amber-700' },
  asignado: { label: 'Asignado', cls: 'text-blue-700' },
  en_ruta: { label: 'En camino', cls: 'text-indigo-700' },
  entregado: { label: 'Entregado', cls: 'text-emerald-700' },
  no_entregado: { label: 'No entregado', cls: 'text-red-700' },
  reprogramado: { label: 'Reprogramado', cls: 'text-orange-700' },
};

export function DispatchesModule({ onDataChanged, onNavigateToPlanner, onNavigateToClientsGeo }: DispatchesModuleProps) {
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [batchDate, setBatchDate] = useState(new Date().toISOString().slice(0, 10));
  const [filterByBatchDate, setFilterByBatchDate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [linkingDispatch, setLinkingDispatch] = useState<Dispatch | null>(null);
  const [selectedLinkClient, setSelectedLinkClient] = useState<Client | null>(null);

  // New dispatch form
  const [selectedNewClient, setSelectedNewClient] = useState<Client | null>(null);
  const [newPackages, setNewPackages] = useState(5);
  const [newWeightKg, setNewWeightKg] = useState(30);
  const [newPriority, setNewPriority] = useState<'normal' | 'alta' | 'urgente'>('normal');
  const [newTimeWindow, setNewTimeWindow] = useState('08:00-18:00');

  // Dispatch-only batch geolocation state
  const [isGeoRunning, setIsGeoRunning] = useState(false);
  const [geoProvider, setGeoProvider] = useState<'google' | 'osm'>('google');
  const [geoProgress, setGeoProgress] = useState({ done: 0, total: 0, currentName: '' });
  const [showExactPreview, setShowExactPreview] = useState(false);
  const [googleAttemptedIds, setGoogleAttemptedIds] = useState<Set<number>>(new Set());
  const geoStopRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    if (filterByBatchDate && batchDate) params.set('batchDate', batchDate);

    const dRes = await apiFetch<{ dispatches: Dispatch[] }>(`/api/dispatches?${params.toString()}`);
    setDispatches(dRes.dispatches);
  }, [statusFilter, search, filterByBatchDate, batchDate]);

  useEffect(() => {
    loadData().catch(() => {});
  }, [loadData]);

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const parsed = await parseDispatchesExcel(file);
      if (parsed.length === 0) {
        setFeedback({ type: 'err', msg: 'El archivo Excel no contiene despachos válidos.' });
        return;
      }
      const res = await apiFetch<{ total: number; matched: number; unmatched: number; missingCoords: number }>(
        '/api/dispatches/import',
        {
          method: 'POST',
          body: JSON.stringify({ batchDate, rows: parsed }),
        }
      );
      setFilterByBatchDate(true);
      setGoogleAttemptedIds(new Set());
      setShowExactPreview(false);
      setFeedback({
        type: 'ok',
        msg: `Importados ${res.total} despachos para ${batchDate}: ${res.matched} reconocidos en el maestro, ${res.unmatched} sin cliente vinculado, ${res.missingCoords} sin coordenadas validadas.`,
      });
      await loadData();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error importando despachos' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSeedSampleDispatches = async () => {
    const cRes = await apiFetch<{ clients: Client[] }>('/api/clients?geocodeStatus=validated&limit=50');
    const validated = cRes.clients.filter((c) => c.lat !== null && c.lng !== null);
    if (validated.length === 0) {
      setFeedback({
        type: 'err',
        msg: 'Primero geolocalice clientes en el módulo Clientes para generar pedidos de prueba con coordenadas.',
      });
      return;
    }
    const sampleRows = validated.slice(0, 14).map((c, idx) => ({
      orderCode: `PED-${batchDate.replace(/-/g, '')}-${String(idx + 1).padStart(3, '0')}`,
      clientCode: c.code,
      clientName: c.name,
      packages: 3 + (idx % 9),
      weightKg: 18 + (idx % 7) * 12,
      priority: idx % 5 === 0 ? 'alta' : 'normal',
      timeWindow: c.opening_hours || '08:00-18:00',
    }));

    const res = await apiFetch<{ total: number; matched: number }>('/api/dispatches/import', {
      method: 'POST',
      body: JSON.stringify({ batchDate, rows: sampleRows }),
    });
    setFeedback({
      type: 'ok',
      msg: `Generados ${res.total} pedidos pendientes vinculados automáticamente al maestro de clientes.`,
    });
    await loadData();
    onDataChanged();
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNewClient) return;
    await apiFetch('/api/dispatches', {
      method: 'POST',
      body: JSON.stringify({
        batchDate,
        clientId: selectedNewClient.id,
        packages: newPackages,
        weightKg: newWeightKg,
        priority: newPriority,
        timeWindow: newTimeWindow,
      }),
    });
    setShowNewModal(false);
    setSelectedNewClient(null);
    setFeedback({ type: 'ok', msg: 'Pedido registrado.' });
    await loadData();
    onDataChanged();
  };

  const handleLinkClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkingDispatch || !selectedLinkClient) return;
    await apiFetch(`/api/dispatches/${linkingDispatch.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ clientId: selectedLinkClient.id }),
    });
    setLinkingDispatch(null);
    setSelectedLinkClient(null);
    await loadData();
    onDataChanged();
  };

  const handleGeocodeLinkedClient = async (clientId: number, provider: 'google' | 'osm' = 'google') => {
    try {
      const res = await apiFetch<{ client: Client }>(`/api/clients/${clientId}/geocode`, {
        method: 'POST',
        body: JSON.stringify({ provider, autoValidateHighConfidence: false, forceRefresh: true }),
      });
      if (res.client.geocode_status === 'high_confidence' || res.client.geocode_status === 'validated') {
        setFeedback({ type: 'ok', msg: `Ubicación exacta encontrada para ${res.client.name}. Haz clic en "Confirmar exactos" para guardarla.` });
      } else {
        setFeedback({
          type: 'ok',
          msg: `${res.client.name} arrojó varias alternativas o requiere pin en "Elegir alternativa".`,
        });
      }
      await loadData();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error ubicando cliente' });
    }
  };

  const runDispatchOnlyGeolocation = async (
    provider: 'google' | 'osm',
    targetsList: Array<{ id: number; name: string }>
  ) => {
    if (targetsList.length === 0) {
      setFeedback({ type: 'ok', msg: 'Todos los clientes con pedido pendiente ya fueron buscados.' });
      return;
    }

    setFeedback(null);
    geoStopRef.current = false;
    setGeoProvider(provider);
    setIsGeoRunning(true);
    setGeoProgress({ done: 0, total: targetsList.length, currentName: targetsList[0].name });

    let exactCount = 0;
    let altCount = 0;
    let errorCount = 0;
    const attemptedNow: number[] = [];

    try {
      for (let i = 0; i < targetsList.length; i++) {
        if (geoStopRef.current) break;
        const target = targetsList[i];
        setGeoProgress({ done: i, total: targetsList.length, currentName: target.name });
        try {
          const res = await apiFetch<{ client: Client }>(`/api/clients/${target.id}/geocode`, {
            method: 'POST',
            body: JSON.stringify({ provider, autoValidateHighConfidence: false, forceRefresh: true }),
          });
          attemptedNow.push(target.id);
          if (res.client.geocode_status === 'high_confidence' || res.client.geocode_status === 'validated') {
            exactCount++;
          } else {
            altCount++;
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error';
          if (provider === 'google' && msg.toLowerCase().includes('cuota')) {
            setFeedback({
              type: 'err',
              msg: `Cuota de Google Maps alcanzada tras ubicar ${exactCount + altCount} de ${targetsList.length}. Puedes continuar con los restantes usando "Buscar Gratis (OSM)".`,
            });
            break;
          }
          errorCount++;
        }
        setGeoProgress({ done: i + 1, total: targetsList.length, currentName: target.name });
        await new Promise((r) => setTimeout(r, provider === 'osm' ? 250 : 200));
      }

      if (attemptedNow.length > 0 && provider === 'google') {
        setGoogleAttemptedIds((prev) => {
          const next = new Set(prev);
          attemptedNow.forEach((id) => next.add(id));
          return next;
        });
      }

      if (!geoStopRef.current && (exactCount > 0 || altCount > 0)) {
        const parts: string[] = [];
        if (exactCount > 0) parts.push(`${exactCount} ubicados exactos (listos en "Confirmar exactos")`);
        if (altCount > 0) parts.push(`${altCount} con alternativas o pin pendiente (en "Elegir alternativa")`);
        if (errorCount > 0) parts.push(`${errorCount} con error de red`);
        setFeedback({
          type: 'ok',
          msg: `Búsqueda (${provider === 'google' ? 'Google Maps' : 'OSM'}) completada: ${parts.join(' y ')}.`,
        });
      }

      await loadData();
      onDataChanged();
    } finally {
      setIsGeoRunning(false);
    }
  };

  const handleConfirmHighConfidence = async () => {
    const res = await apiFetch<{ approvedCount: number }>('/api/clients/approve-high-confidence', {
      method: 'POST',
      body: JSON.stringify({
        onlyPendingDispatches: true,
        dispatchDate: filterByBatchDate ? batchDate : '',
      }),
    });
    setShowExactPreview(false);
    setFeedback({ type: 'ok', msg: `${res.approvedCount} clientes exactos confirmados y listos para armar ruta.` });
    await loadData();
    onDataChanged();
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/dispatches/${id}`, { method: 'DELETE' });
    await loadData();
    onDataChanged();
  };

  const pendingDispatches = dispatches.filter((d) => d.status === 'pendiente_asignacion');
  const readyToPlanCount = pendingDispatches.filter(
    (d) => d.lat !== null && d.lng !== null && d.geocode_status === 'validated'
  ).length;
  const attentionCount = pendingDispatches.filter(
    (d) => !d.client_id || d.geocode_status !== 'validated' || d.lat === null || d.lng === null
  ).length;

  // Unique client geolocation breakdown ONLY for pending dispatches
  const uniquePendingClients = new Map<
    number,
    {
      id: number;
      code: string;
      name: string;
      address: string;
      district: string;
      formattedAddress: string;
      confidence: number;
      status: GeocodeStatus;
      method: string;
      candidateCount: number;
      hasCoords: boolean;
    }
  >();
  let unlinkedDispatchCount = 0;
  for (const d of pendingDispatches) {
    if (!d.client_id) {
      unlinkedDispatchCount++;
      continue;
    }
    if (!uniquePendingClients.has(d.client_id)) {
      let candidateCount = 0;
      try {
        const arr = JSON.parse(d.geocode_candidates || '[]');
        if (Array.isArray(arr)) candidateCount = arr.length;
      } catch {
        candidateCount = 0;
      }
      uniquePendingClients.set(d.client_id, {
        id: d.client_id,
        code: d.client_code || d.raw_client_code || '',
        name: d.client_name || d.raw_client_name,
        address: d.client_address || d.raw_address || '',
        district: d.client_district || d.raw_district || '',
        formattedAddress: d.formatted_address || '',
        confidence: d.confidence_score || 0,
        status: (d.geocode_status || 'pending') as GeocodeStatus,
        method: d.geocode_method || '',
        candidateCount,
        hasCoords: d.lat !== null && d.lng !== null,
      });
    }
  }
  const uniqueList = Array.from(uniquePendingClients.values());
  const exactDispatchClientsCount = uniqueList.filter((c) => c.status === 'validated').length;
  const toLocateClients = uniqueList.filter(
    (c) =>
      c.status !== 'validated' &&
      c.status !== 'high_confidence' &&
      !googleAttemptedIds.has(c.id) &&
      (c.status === 'pending' ||
        c.status === 'not_found' ||
        !c.hasCoords ||
        !c.method ||
        c.method.startsWith('osm_') ||
        c.method === 'cache_reuse')
  );
  const toLocateSet = new Set(toLocateClients.map((c) => c.id));
  const highConfClients = uniqueList.filter((c) => c.status === 'high_confidence');
  const alternativesClients = uniqueList.filter(
    (c) => c.status !== 'validated' && c.status !== 'high_confidence' && !toLocateSet.has(c.id)
  );
  const reSearchableAlts = alternativesClients.filter((c) => !googleAttemptedIds.has(c.id));

  const toSearchDispatchClientsCount = toLocateClients.length;
  const highConfDispatchClientsCount = highConfClients.length;
  const reviewDispatchClientsCount = alternativesClients.length;

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500">Fecha de reparto</label>
            <input
              type="date"
              value={batchDate}
              onChange={(e) => setBatchDate(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer pt-4">
            <input
              type="checkbox"
              checked={filterByBatchDate}
              onChange={(e) => setFilterByBatchDate(e.target.checked)}
              className="rounded border-slate-300 text-blue-700"
            />
            Solo esta fecha
          </label>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-900 tabular-nums">{readyToPlanCount}</span> pedidos listos para rutear
            {attentionCount > 0 && (
              <>
                {' · '}
                <button
                  onClick={() =>
                    onNavigateToClientsGeo?.({
                      dispatchOnly: true,
                      dispatchDate: filterByBatchDate ? batchDate : '',
                    })
                  }
                  className="font-semibold text-amber-700 hover:underline tabular-nums"
                >
                  {attentionCount} faltan ubicar
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelImport}
            className="hidden"
          />
          <button
            onClick={downloadDispatchesTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            Plantilla
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            <Upload className="w-3.5 h-3.5" />
            Subir Excel
          </button>
          <button
            onClick={() => {
              setSelectedNewClient(null);
              setShowNewModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo pedido
          </button>
          {readyToPlanCount > 0 && (
            <button
              onClick={onNavigateToPlanner}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg"
            >
              Armar rutas ({readyToPlanCount}) →
            </button>
          )}
        </div>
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
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-3 shrink-0">Cerrar</button>
        </div>
      )}

      {/* Focused Dispatch-Only 3-Step Geolocation Card */}
      {pendingDispatches.length > 0 && (toSearchDispatchClientsCount > 0 || highConfDispatchClientsCount > 0 || reviewDispatchClientsCount > 0 || unlinkedDispatchCount > 0 || isGeoRunning) && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900">
                Ubicación de clientes del despacho ({uniqueList.length} clientes)
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                <span className="text-emerald-700 font-medium">
                  {exactDispatchClientsCount} ya confirmados en el mapa
                </span>
                {toSearchDispatchClientsCount > 0 && (
                  <span className="text-blue-700 font-medium">
                    · {toSearchDispatchClientsCount} sin ubicar aún
                  </span>
                )}
                {highConfDispatchClientsCount > 0 && (
                  <span className="text-emerald-700 font-medium">
                    · {highConfDispatchClientsCount} ubicados exactos por confirmar
                  </span>
                )}
                {reviewDispatchClientsCount > 0 && (
                  <span className="text-amber-700 font-medium">
                    · {reviewDispatchClientsCount} con 2+ alternativas / pin manual
                  </span>
                )}
                {unlinkedDispatchCount > 0 && (
                  <span className="text-red-700 font-medium">
                    · {unlinkedDispatchCount} sin vincular al maestro
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isGeoRunning ? (
                <>
                  {toSearchDispatchClientsCount > 0 ? (
                    <>
                      <button
                        onClick={() => runDispatchOnlyGeolocation('google', toLocateClients)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Buscar en Google ({toSearchDispatchClientsCount})
                      </button>
                      <button
                        onClick={() => runDispatchOnlyGeolocation('osm', toLocateClients)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg whitespace-nowrap"
                      >
                        Buscar gratis ({toSearchDispatchClientsCount})
                      </button>
                    </>
                  ) : (
                    reSearchableAlts.length > 0 && (
                      <button
                        onClick={() => runDispatchOnlyGeolocation('google', reSearchableAlts)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Buscar en Google ({reSearchableAlts.length})
                      </button>
                    )
                  )}
                  {highConfDispatchClientsCount > 0 && (
                    <>
                      <button
                        onClick={handleConfirmHighConfidence}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirmar exactos ({highConfDispatchClientsCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowExactPreview((v) => !v)}
                        className="px-2.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 border border-emerald-200 rounded-lg whitespace-nowrap"
                      >
                        {showExactPreview ? 'Ocultar lista' : 'Ver exactos'}
                      </button>
                    </>
                  )}
                  {reviewDispatchClientsCount > 0 && (
                    <button
                      onClick={() =>
                        onNavigateToClientsGeo?.({
                          dispatchOnly: true,
                          dispatchDate: filterByBatchDate ? batchDate : '',
                          reviewFilter: 'alternatives',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg whitespace-nowrap"
                    >
                      Elegir alternativa ({reviewDispatchClientsCount})
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              ) : (
                <button
                  onClick={() => {
                    geoStopRef.current = true;
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-lg"
                >
                  <Pause className="w-3.5 h-3.5" />
                  Pausar búsqueda
                </button>
              )}
            </div>
          </div>

          {showExactPreview && highConfClients.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-700">
                <span className="font-semibold">
                  Clientes ubicados con exactitud por Google ({highConfClients.length}):
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToClientsGeo?.({
                      dispatchOnly: true,
                      dispatchDate: filterByBatchDate ? batchDate : '',
                      reviewFilter: 'high_confidence',
                    })
                  }
                  className="text-blue-700 hover:underline font-medium"
                >
                  Revisar uno por uno en el mapa →
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto overscroll-contain border border-slate-200 rounded-lg divide-y divide-slate-100">
                {highConfClients.map((c) => (
                  <div key={c.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs bg-slate-50/40">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">
                        {c.code ? `${c.code} · ` : ''}{c.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Google: {c.formattedAddress || `${c.address}${c.district ? `, ${c.district}` : ''}`}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-emerald-700 shrink-0 tabular-nums">
                      {c.confidence}% exacto
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isGeoRunning && (
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs text-slate-700 mb-1">
                <span>
                  Ubicando clientes del despacho ({geoProvider === 'google' ? 'Google Maps' : 'OSM / ArcGIS'}):{' '}
                  <strong>{geoProgress.currentName}</strong>
                </span>
                <span className="font-mono tabular-nums">
                  {geoProgress.done} / {geoProgress.total}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-700 transition-all"
                  style={{
                    width: `${geoProgress.total > 0 ? Math.min(100, Math.round((geoProgress.done / geoProgress.total) * 100)) : 0}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Filter Bar & Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por pedido o nombre de cliente..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Todos los estados</option>
            <option value="pendiente_asignacion">Sin ruta aún</option>
            <option value="asignado">Asignado</option>
            <option value="en_ruta">En camino</option>
            <option value="entregado">Entregado</option>
            <option value="no_entregado">No entregado</option>
            <option value="reprogramado">Reprogramado</option>
          </select>
        </div>

        {dispatches.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="text-base font-semibold text-slate-900">Aún no hay pedidos para hoy</h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto mt-1 mb-5">
              Sube tu archivo Excel de pedidos del día o crea pedidos de prueba con tus clientes ya ubicados para armar las rutas.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-sm font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg"
              >
                Subir Excel de pedidos
              </button>
              <button
                onClick={handleSeedSampleDispatches}
                className="px-4 py-2 text-sm font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg"
              >
                Crear pedidos de prueba (clientes ubicados)
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Pedido</th>
                  <th className="py-2.5 px-4">Cliente</th>
                  <th className="py-2.5 px-4">Dirección</th>
                  <th className="py-2.5 px-4">Mapa</th>
                  <th className="py-2.5 px-4 text-right">Carga</th>
                  <th className="py-2.5 px-4">Estado</th>
                  <th className="py-2.5 px-4">Ruta / Repartidor</th>
                  <th className="py-2.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {dispatches.map((d) => {
                  const st = DISPATCH_STATUS_UI[d.status] || DISPATCH_STATUS_UI.pendiente_asignacion;
                  const missingClient = !d.client_id;
                  const missingGeo = d.client_id && (d.lat === null || d.lng === null);
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        <div>{d.order_code}</div>
                        <div className="text-[11px] text-slate-400">{d.batch_date}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">
                          {d.client_name || d.raw_client_name}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {d.client_code || d.raw_client_code || 'Sin código'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs">
                        <div className="truncate">{d.client_address || d.raw_address || '—'}</div>
                        <div>{d.client_district || d.raw_district || '—'}</div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-xs">
                        {missingClient ? (
                          <button
                            onClick={() => {
                              setLinkingDispatch(d);
                              setSelectedLinkClient(null);
                            }}
                            className="inline-flex items-center gap-1 text-red-700 font-medium hover:underline"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" /> Vincular cliente
                          </button>
                        ) : missingGeo || (d.client_id && toLocateSet.has(d.client_id)) ? (
                          <button
                            onClick={() => handleGeocodeLinkedClient(d.client_id!, 'google')}
                            className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
                          >
                            <MapPin className="w-3.5 h-3.5" /> Buscar en Google
                          </button>
                        ) : d.geocode_status === 'partial_match' || d.geocode_status === 'not_found' ? (
                          <button
                            onClick={() =>
                              onNavigateToClientsGeo?.({
                                dispatchOnly: true,
                                dispatchDate: filterByBatchDate ? batchDate : '',
                                reviewFilter: 'alternatives',
                              })
                            }
                            className="inline-flex items-center gap-1 text-amber-700 font-medium hover:underline"
                          >
                            <MapPin className="w-3.5 h-3.5" /> Elegir alternativa
                          </button>
                        ) : d.geocode_status === 'high_confidence' ? (
                          <span className="font-medium text-emerald-700">Exacto por confirmar</span>
                        ) : (
                          <span className="font-medium text-emerald-700">Ubicado</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {d.packages} bultos · {d.weight_kg} kg
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-medium ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {d.route_code ? (
                          <div>
                            <div className="font-mono font-medium text-slate-900">{d.route_code}</div>
                            <div>{d.driver_name || 'Sin repartidor'}</div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {missingClient && (
                            <button
                              onClick={() => {
                                setLinkingDispatch(d);
                                setSelectedLinkClient(null);
                              }}
                              title="Vincular a cliente del maestro"
                              className="p-1.5 text-blue-700 hover:bg-blue-50 rounded"
                            >
                              <Link2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(d.id)}
                            title="Eliminar despacho"
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Manual Dispatch Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Registrar Despacho Pendiente</h3>
              <button onClick={() => setShowNewModal(false)} className="text-slate-400">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateManual} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Buscar cliente (escribe nombre, código o dirección)
                </label>
                <ClientAutocomplete
                  selectedClient={selectedNewClient}
                  onSelect={setSelectedNewClient}
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Bultos</label>
                  <input
                    type="number"
                    min={1}
                    value={newPackages}
                    onChange={(e) => setNewPackages(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Peso (kg)</label>
                  <input
                    type="number"
                    min={1}
                    value={newWeightKg}
                    onChange={(e) => setNewWeightKg(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Prioridad</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as typeof newPriority)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="alta">Alta</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ventana Horaria</label>
                  <input
                    value={newTimeWindow}
                    onChange={(e) => setNewTimeWindow(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!selectedNewClient}
                  className="px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white rounded-lg"
                >
                  Guardar Pedido
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Unmatched Client Modal */}
      {linkingDispatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <h3 className="text-base font-semibold text-slate-900">Vincular Pedido a Cliente</h3>
            <p className="text-xs text-slate-600 mt-1">
              Pedido {linkingDispatch.order_code} ({linkingDispatch.raw_client_name})
            </p>
            <form onSubmit={handleLinkClient} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Buscar cliente en el maestro
                </label>
                <ClientAutocomplete
                  selectedClient={selectedLinkClient}
                  onSelect={setSelectedLinkClient}
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLinkingDispatch(null)}
                  className="px-4 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!selectedLinkClient}
                  className="px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white rounded-lg"
                >
                  Vincular Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
