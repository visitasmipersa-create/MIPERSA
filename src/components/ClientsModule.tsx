import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Upload,
  Download,
  Search,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Play,
  Pause,
  Plus,
  Edit2,
  Trash2,
  Database,
  Check,
  ChevronLeft,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { downloadClientsTemplate, exportWorkbook, parseClientsExcel } from '../lib/excel';
import { GeolocationReviewMap } from './MapComponents';
import type { AppSettings, Client, ClientStats, GeocodeCandidate } from '../types';

type ReviewFilterType = '' | 'alternatives' | 'pending' | 'partial_match' | 'not_found' | 'high_confidence';

interface ClientsModuleProps {
  settings: AppSettings;
  initialSubTab?: 'master' | 'geolocation';
  initialGeoOnlyDispatches?: boolean;
  initialDispatchDate?: string;
  initialReviewFilter?: ReviewFilterType;
  onDataChanged: () => void;
  onNavigateToDispatches?: () => void;
}

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  validated: { label: 'Ubicado', cls: 'text-emerald-700' },
  high_confidence: { label: 'Exacto por confirmar', cls: 'text-emerald-700' },
  partial_match: { label: 'Elegir alternativa', cls: 'text-amber-700' },
  not_found: { label: 'Pin manual', cls: 'text-red-700' },
  pending: { label: 'Sin buscar aún', cls: 'text-slate-500' },
};

export function ClientsModule({
  settings,
  initialSubTab = 'master',
  initialGeoOnlyDispatches = true,
  initialDispatchDate = '',
  initialReviewFilter = '',
  onDataChanged,
  onNavigateToDispatches,
}: ClientsModuleProps) {
  const [subTab, setSubTab] = useState<'master' | 'geolocation'>(initialSubTab);
  const [geoOnlyDispatches, setGeoOnlyDispatches] = useState<boolean>(initialGeoOnlyDispatches);
  const [dispatchDateFilter, setDispatchDateFilter] = useState<string>(initialDispatchDate);
  const [dispatchGeoClients, setDispatchGeoClients] = useState<Client[]>([]);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setGeoOnlyDispatches(initialGeoOnlyDispatches);
  }, [initialGeoOnlyDispatches]);

  useEffect(() => {
    setDispatchDateFilter(initialDispatchDate);
  }, [initialDispatchDate]);
  const [clients, setClients] = useState<Client[]>([]);
  const [stats, setStats] = useState<ClientStats>({
    total: 0,
    validated: 0,
    highConfidence: 0,
    partialMatch: 0,
    notFound: 0,
    pending: 0,
    issues: 0,
  });
  const [districts, setDistricts] = useState<string[]>([]);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  // Create / Edit Modal
  const [editingClient, setEditingClient] = useState<Partial<Client> | null>(null);
  const [savingClient, setSavingClient] = useState(false);

  // Batch Geolocation Runner
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProvider, setBatchProvider] = useState<'google' | 'osm'>('google');
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0, currentName: '' });
  const batchStopRef = useRef(false);

  // Review Queue (Geolocation Tab)
  const [reviewList, setReviewList] = useState<Client[]>([]);
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<ReviewFilterType>(initialReviewFilter);

  useEffect(() => {
    setReviewStatusFilter(initialReviewFilter);
  }, [initialReviewFilter]);
  const [showReviewQueue, setShowReviewQueue] = useState(true);
  const [mobileReviewPane, setMobileReviewPane] = useState<'list' | 'detail'>('list');
  const [selectedReviewClient, setSelectedReviewClient] = useState<Client | null>(null);
  const [selectedCandIdx, setSelectedCandIdx] = useState<number | null>(0);
  const [manualPin, setManualPin] = useState<{ lat: number; lng: number } | null>(null);
  const [manualQuery, setManualQuery] = useState('');
  const [extraCandidates, setExtraCandidates] = useState<GeocodeCandidate[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
      });
      if (search.trim()) params.set('search', search.trim());
      if (districtFilter) params.set('district', districtFilter);
      if (statusFilter) params.set('geocodeStatus', statusFilter);
      if (duplicatesOnly) params.set('duplicatesOnly', '1');

      const data = await apiFetch<{
        clients: Client[];
        totalFiltered: number;
        stats: ClientStats;
        districts: string[];
      }>(`/api/clients?${params.toString()}`);

      setClients(data.clients);
      setTotalFiltered(data.totalFiltered);
      setStats(data.stats);
      setDistricts(data.districts);
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error cargando clientes' });
    } finally {
      setLoading(false);
    }
  }, [page, search, districtFilter, statusFilter, duplicatesOnly]);

  const loadReviewQueue = useCallback(async () => {
    try {
      const dateParam = dispatchDateFilter ? `&dispatchDate=${encodeURIComponent(dispatchDateFilter)}` : '';
      const dispatchSuffix = geoOnlyDispatches ? `&hasPendingDispatch=pending_only${dateParam}` : '';
      const [highRes, partialRes, notFoundRes, pendingRes, allDispatchRes] = await Promise.all([
        apiFetch<{ clients: Client[] }>(`/api/clients?geocodeStatus=high_confidence&limit=250${dispatchSuffix}`),
        apiFetch<{ clients: Client[] }>(`/api/clients?geocodeStatus=partial_match&limit=250${dispatchSuffix}`),
        apiFetch<{ clients: Client[] }>(`/api/clients?geocodeStatus=not_found&limit=250${dispatchSuffix}`),
        geoOnlyDispatches
          ? apiFetch<{ clients: Client[] }>(`/api/clients?geocodeStatus=pending&limit=250${dispatchSuffix}`)
          : Promise.resolve({ clients: [] as Client[] }),
        apiFetch<{ clients: Client[] }>(`/api/clients?hasPendingDispatch=pending_only&limit=500${dateParam}`),
      ]);
      setDispatchGeoClients(allDispatchRes.clients);
      const combined = [...partialRes.clients, ...notFoundRes.clients, ...pendingRes.clients, ...highRes.clients];
      setReviewList(combined);
      if (combined.length > 0) {
        setSelectedReviewClient((prev) => {
          if (prev && combined.some((c) => c.id === prev.id)) return prev;
          selectForReview(combined[0]);
          return combined[0];
        });
      } else {
        setSelectedReviewClient(null);
      }
    } catch {
      // handled gracefully
    }
  }, [geoOnlyDispatches, dispatchDateFilter]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (subTab === 'geolocation') {
      loadReviewQueue();
    }
  }, [subTab, loadReviewQueue]);

  useEffect(() => {
    const matchesStatus = (c: Client) => {
      if (reviewStatusFilter === 'alternatives') {
        return c.geocode_status === 'partial_match' || c.geocode_status === 'not_found';
      }
      return !reviewStatusFilter || c.geocode_status === reviewStatusFilter;
    };
    const filtered = reviewList.filter(matchesStatus);
    if (filtered.length > 0 && (!selectedReviewClient || !filtered.some((c) => c.id === selectedReviewClient.id))) {
      selectForReview(filtered[0]);
    }
  }, [reviewList, reviewStatusFilter, selectedReviewClient]);

  function selectForReview(c: Client) {
    setSelectedReviewClient(c);
    setSelectedCandIdx(0);
    setManualPin(null);
    setExtraCandidates([]);
    setManualQuery(`${c.name} ${c.address} ${c.district} ${c.zone}`.trim());
  }

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const parsed = await parseClientsExcel(file);
      if (parsed.length === 0) {
        setFeedback({ type: 'err', msg: 'El archivo Excel no contiene filas válidas.' });
        return;
      }
      const res = await apiFetch<{ inserted: number; updated: number; skipped: number; duplicates: number }>(
        '/api/clients/import',
        {
          method: 'POST',
          body: JSON.stringify({ rows: parsed }),
        }
      );
      setFeedback({
        type: 'ok',
        msg: `Importación completada: ${res.inserted} nuevos, ${res.updated} actualizados, ${res.duplicates} duplicados detectados.`,
      });
      await loadClients();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error leyendo Excel' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSeedSample = async (mode: 'real_pdf' | 'standard' | 'bulk2000') => {
    setFeedback(null);
    try {
      const res = await apiFetch<{ inserted: number; duplicates: number }>('/api/clients/seed-sample', {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      setFeedback({
        type: 'ok',
        msg:
          mode === 'real_pdf'
            ? `Se cargaron ${res.inserted} clientes reales del padrón PDF (${res.duplicates} duplicados marcados para revisión).`
            : `Se cargaron ${res.inserted} clientes de muestra (${res.duplicates} duplicados marcados para revisión).`,
      });
      await loadClients();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error cargando padrón' });
    }
  };

  const handleExportMaster = async () => {
    try {
      const data = await apiFetch<{ clients: Client[] }>('/api/clients?limit=2500&offset=0');
      const rows = data.clients.map((c) => ({
        Codigo: c.code,
        Nombre: c.name,
        Direccion: c.address,
        Distrito: c.district,
        Zona: c.zone,
        Latitud: c.lat ?? '',
        Longitud: c.lng ?? '',
        EstadoGeolocalizacion: STATUS_LABELS[c.geocode_status]?.label || c.geocode_status,
        Confianza: c.confidence_score,
        DireccionGoogle: c.formatted_address || '',
        Horario: c.opening_hours,
      }));
      exportWorkbook(`maestro_clientes_${new Date().toISOString().slice(0, 10)}.xlsx`, [
        { name: 'MaestroClientes', rows },
      ]);
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error exportando Excel' });
    }
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    setSavingClient(true);
    try {
      if (editingClient.id) {
        await apiFetch(`/api/clients/${editingClient.id}`, {
          method: 'PATCH',
          body: JSON.stringify(editingClient),
        });
        setFeedback({ type: 'ok', msg: 'Cliente actualizado correctamente.' });
      } else {
        await apiFetch('/api/clients', {
          method: 'POST',
          body: JSON.stringify({ ...editingClient, autoGeocode: true }),
        });
        setFeedback({ type: 'ok', msg: 'Cliente registrado y geolocalizado automáticamente.' });
      }
      setEditingClient(null);
      await loadClients();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error guardando cliente' });
    } finally {
      setSavingClient(false);
    }
  };

  const handleDeleteClient = async (id: number) => {
    try {
      await apiFetch(`/api/clients/${id}`, { method: 'DELETE' });
      await loadClients();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error eliminando cliente' });
    }
  };

  const handleGeocodeSingle = async (c: Client, provider: 'google' | 'osm' = 'google') => {
    setFeedback(null);
    try {
      const res = await apiFetch<{ client: Client }>(`/api/clients/${c.id}/geocode`, {
        method: 'POST',
        body: JSON.stringify({ provider, forceRefresh: true }),
      });
      setFeedback({
        type: 'ok',
        msg: `${c.name} (${provider === 'osm' ? 'OpenStreetMap' : 'Google Maps'}): ${STATUS_LABELS[res.client.geocode_status]?.label || res.client.geocode_status} (${res.client.confidence_score}% confianza).`,
      });
      await loadClients();
      if (subTab === 'geolocation') {
        selectForReview(res.client);
        await loadReviewQueue();
      }
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error geolocalizando cliente' });
    }
  };

  const runBatchGeolocation = async (
    provider: 'google' | 'osm' = 'google',
    targetStatus: 'pending' | 'not_found' = 'pending',
    explicitClients?: Client[]
  ) => {
    setFeedback(null);
    batchStopRef.current = false;
    setBatchProvider(provider);
    setIsBatchRunning(true);
    let processedCount = 0;
    let skippedErrors = 0;
    let consecutiveErrors = 0;
    const processedIds = new Set<number>();
    const dateParam = dispatchDateFilter ? `&dispatchDate=${encodeURIComponent(dispatchDateFilter)}` : '';
    const dispatchSuffix = geoOnlyDispatches ? `&hasPendingDispatch=pending_only${dateParam}` : '';

    try {
      let queue: Client[] = [];
      let totalEstimated = 0;
      const isExplicitList = Array.isArray(explicitClients);

      if (isExplicitList) {
        queue = explicitClients;
        totalEstimated = explicitClients.length;
      } else {
        const firstPage = await apiFetch<{ clients: Client[]; totalFiltered: number }>(
          `/api/clients?geocodeStatus=${targetStatus}&limit=500${dispatchSuffix}`
        );
        queue = firstPage.clients;
        totalEstimated = firstPage.totalFiltered || firstPage.clients.length;
      }

      if (queue.length === 0) {
        setFeedback({ type: 'ok', msg: 'No hay clientes pendientes por geolocalizar.' });
        setIsBatchRunning(false);
        return;
      }

      setBatchProgress({ done: 0, total: totalEstimated, currentName: queue[0].name });
      let hitQuota = false;

      const geocodeWithRetry = async (clientId: number) => {
        const payload = {
          provider,
          autoValidateHighConfidence: false,
          forceRefresh: isExplicitList && provider === 'google',
        };
        try {
          await apiFetch(`/api/clients/${clientId}/geocode`, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (provider === 'google' && msg.toLowerCase().includes('cuota')) {
            throw err;
          }
          // Brief backoff and 1 automatic retry for transient network glitches
          await new Promise((r) => setTimeout(r, 1200));
          await apiFetch(`/api/clients/${clientId}/geocode`, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
        }
      };

      while (queue.length > 0 && !batchStopRef.current && !hitQuota) {
        for (let i = 0; i < queue.length; i++) {
          if (batchStopRef.current) break;
          const client = queue[i];
          if (processedIds.has(client.id)) continue;
          processedIds.add(client.id);

          setBatchProgress({ done: processedCount, total: totalEstimated, currentName: client.name });
          try {
            await geocodeWithRetry(client.id);
            processedCount++;
            consecutiveErrors = 0;
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Error geolocalizando lote.';
            if (provider === 'google' && msg.toLowerCase().includes('cuota')) {
              hitQuota = true;
              setFeedback({
                type: 'err',
                msg: `Cuota diaria de Google Maps (Demo Key) alcanzada tras procesar ${processedCount} clientes. Use "Ubicar Gratis (OSM / ArcGIS)" para procesar los clientes restantes sin límite.`,
              });
              break;
            }
            skippedErrors++;
            consecutiveErrors++;
            if (consecutiveErrors >= 5) {
              hitQuota = true;
              setFeedback({
                type: 'err',
                msg: `Se detuvo el lote tras 5 errores seguidos de red (${msg}). Ya se guardaron ${processedCount} clientes; puede reanudar cuando se restablezca la conexión.`,
              });
              break;
            }
          }

          setBatchProgress({ done: processedCount, total: totalEstimated, currentName: client.name });
          await new Promise((r) => setTimeout(r, provider === 'osm' ? 280 : 220));
        }

        if (batchStopRef.current || hitQuota || isExplicitList) break;

        const nextPage = await apiFetch<{ clients: Client[] }>(
          `/api/clients?geocodeStatus=${targetStatus}&limit=500${dispatchSuffix}`
        );
        queue = nextPage.clients.filter((c) => !processedIds.has(c.id));
      }

      if (!hitQuota && !batchStopRef.current && processedCount > 0) {
        setFeedback({
          type: 'ok',
          msg: `Geolocalización (${provider === 'osm' ? 'ArcGIS / OpenStreetMap' : 'Google Maps'}) completada: ${processedCount} clientes procesados${skippedErrors > 0 ? ` (${skippedErrors} omitidos por error de red)` : ''}.`,
        });
      }

      await loadClients();
      await loadReviewQueue();
      onDataChanged();
    } finally {
      setIsBatchRunning(false);
    }
  };

  const handleApproveHighConfidence = async () => {
    try {
      const res = await apiFetch<{ approvedCount: number }>('/api/clients/approve-high-confidence', {
        method: 'POST',
        body: JSON.stringify({
          onlyPendingDispatches: geoOnlyDispatches,
          dispatchDate: dispatchDateFilter,
        }),
      });
      setFeedback({
        type: 'ok',
        msg: `${res.approvedCount} ubicaciones de alta confianza validadas y guardadas permanentemente.`,
      });
      await loadClients();
      await loadReviewQueue();
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error aprobando lotes' });
    }
  };

  const handleConfirmSelectedReview = async () => {
    if (!selectedReviewClient) return;
    const parsedCands = parseCandidates(selectedReviewClient);
    const allCands = [...extraCandidates, ...parsedCands];

    let lat: number | undefined;
    let lng: number | undefined;
    let placeId = '';
    let formattedAddress = '';
    let matchedPlaceName = '';
    let method = 'manual_pin';

    if (manualPin) {
      lat = manualPin.lat;
      lng = manualPin.lng;
      formattedAddress = selectedReviewClient.address;
    } else if (selectedCandIdx !== null && allCands[selectedCandIdx]) {
      const c = allCands[selectedCandIdx];
      lat = c.lat;
      lng = c.lng;
      placeId = c.placeId;
      formattedAddress = c.formattedAddress;
      matchedPlaceName = c.displayName;
      method = c.source === 'geocoding' ? 'address' : 'name_and_address';
    }

    if (lat === undefined || lng === undefined) {
      setFeedback({ type: 'err', msg: 'Seleccione una alternativa o haga clic en el mapa para fijar el pin.' });
      return;
    }

    try {
      await apiFetch(`/api/clients/${selectedReviewClient.id}/validate`, {
        method: 'POST',
        body: JSON.stringify({ lat, lng, placeId, formattedAddress, matchedPlaceName, method }),
      });
      setFeedback({ type: 'ok', msg: `Ubicación confirmada para ${selectedReviewClient.name}.` });
      const remaining = reviewList.filter((r) => r.id !== selectedReviewClient.id);
      setReviewList(remaining);
      const nextMatching = remaining.find((r) => {
        if (reviewStatusFilter === 'alternatives') {
          return r.geocode_status === 'partial_match' || r.geocode_status === 'not_found';
        }
        return !reviewStatusFilter || r.geocode_status === reviewStatusFilter;
      });
      if (nextMatching) {
        selectForReview(nextMatching);
      } else if (remaining.length > 0) {
        selectForReview(remaining[0]);
      } else {
        setSelectedReviewClient(null);
      }
      await Promise.all([loadClients(), loadReviewQueue()]);
      onDataChanged();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error validando ubicación' });
    }
  };

  const handleManualPlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuery.trim()) return;
    setSearchingPlaces(true);
    try {
      const res = await apiFetch<{
        results: Array<{
          placeId: string;
          displayName: string;
          formattedAddress: string;
          lat: number;
          lng: number;
          types: string[];
        }>;
      }>('/api/places/search', {
        method: 'POST',
        body: JSON.stringify({
          query: manualQuery,
          biasLat: selectedReviewClient?.lat ?? (Number(settings.depot_lat) || -12.0488),
          biasLng: selectedReviewClient?.lng ?? (Number(settings.depot_lng) || -77.0715),
        }),
      });
      const mapped: GeocodeCandidate[] = res.results.map((r) => ({
        source: 'places_name_address',
        placeId: r.placeId,
        displayName: r.displayName,
        formattedAddress: r.formattedAddress,
        lat: r.lat,
        lng: r.lng,
        granularity: 'ESTABLISHMENT',
        types: r.types,
        matchScore: 85,
        matchReasons: ['Búsqueda manual asistida'],
      }));
      setExtraCandidates(mapped);
      setSelectedCandIdx(0);
      setManualPin(null);
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error buscando establecimiento' });
    } finally {
      setSearchingPlaces(false);
    }
  };

  function parseCandidates(c: Client): GeocodeCandidate[] {
    try {
      const arr = JSON.parse(c.geocode_candidates || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  const depotCenter = {
    lat: Number(settings.depot_lat) || -12.0488,
    lng: Number(settings.depot_lng) || -77.0715,
  };

  const reviewCandidates = selectedReviewClient
    ? [...extraCandidates, ...parseCandidates(selectedReviewClient)]
    : [];

  const locatedTotal = (stats.validated || 0) + (stats.highConfidence || 0);
  const needsWorkTotal = (stats.pending || 0) + (stats.partialMatch || 0) + (stats.notFound || 0);

  return (
    <div className="space-y-5">
      {/* 3 Clear, Actionable Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => {
            setStatusFilter('');
            setDuplicatesOnly(false);
            setPage(0);
            setSubTab('master');
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-5 py-4 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Total de clientes</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{stats.total || 0}</div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.issues > 0 ? `${stats.issues} por revisar datos o duplicados` : 'Padrón sin duplicados pendientes'}
          </div>
        </button>

        <button
          onClick={() => {
            setStatusFilter('validated');
            setDuplicatesOnly(false);
            setPage(0);
            setSubTab('master');
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-5 py-4 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Ubicados en el mapa</div>
          <div className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1">{locatedTotal}</div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.validated || 0} confirmados · {stats.highConfidence || 0} listos para aprobar
          </div>
        </button>

        <button
          onClick={() => {
            setGeoOnlyDispatches(true);
            setSubTab('geolocation');
          }}
          className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl px-5 py-4 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Faltan ubicar o revisar</div>
          <div className="text-2xl font-semibold text-amber-700 tabular-nums mt-1">{needsWorkTotal}</div>
          <div className="text-xs text-blue-700 font-medium mt-1">
            {needsWorkTotal > 0 ? 'Ubicar clientes del despacho →' : 'Todos los clientes ubicados'}
          </div>
        </button>
      </div>

      {/* Sub-navigation & Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setSubTab('master')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'master' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lista de Clientes
          </button>
          <button
            onClick={() => {
              setGeoOnlyDispatches(true);
              setSubTab('geolocation');
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'geolocation' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Buscador de Direcciones (Despacho del día)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelUpload}
            className="hidden"
          />
          <button
            onClick={downloadClientsTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Plantilla
          </button>
          <button
            onClick={handleExportMaster}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar Excel
          </button>
          <button
            onClick={() =>
              setEditingClient({
                code: `CLI-${String((stats.total || 0) + 1).padStart(4, '0')}`,
                name: '',
                address: '',
                district: '',
                zone: '',
                phone: '',
                contact_name: '',
                opening_hours: '08:00-18:00',
                service_minutes: 12,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo Cliente
          </button>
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
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-4">
            Cerrar
          </button>
        </div>
      )}

      {subTab === 'master' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {/* Filter Toolbar */}
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Buscar por código, razón social, dirección, distrito o vendedor..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <select
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Todos los distritos</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Todos los estados</option>
              <option value="validated">Ubicado</option>
              <option value="high_confidence">Por confirmar</option>
              <option value="partial_match">Revisar punto</option>
              <option value="not_found">Sin ubicar</option>
              <option value="pending">Falta ubicar</option>
            </select>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={duplicatesOnly}
                onChange={(e) => {
                  setDuplicatesOnly(e.target.checked);
                  setPage(0);
                }}
                className="rounded border-slate-300 text-blue-700"
              />
              Solo duplicados / incompletos
            </label>
          </div>

          {/* Empty state with sample seed options */}
          {!loading && stats.total === 0 ? (
            <div className="p-12 text-center">
              <Database className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900">El maestro de clientes está vacío</h3>
              <p className="text-sm text-slate-600 max-w-lg mx-auto mt-1 mb-5">
                Importe su padrón de clientes desde Excel (solo requiere nombres y direcciones escritas) o cargue un conjunto de muestra para probar el motor de geolocalización en dos pasos.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => handleSeedSample('real_pdf')}
                  className="px-4 py-2 text-sm font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg"
                >
                  Cargar Padrón Real (414 clientes PDF)
                </button>
                <button
                  onClick={() => handleSeedSample('standard')}
                  className="px-4 py-2 text-sm font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg"
                >
                  Muestra Lima (25 clientes)
                </button>
                <button
                  onClick={() => handleSeedSample('bulk2000')}
                  className="px-4 py-2 text-sm font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg"
                >
                  Generar Padrón 2.000 (Prueba de Escala)
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-2.5 px-4">Código</th>
                      <th className="py-2.5 px-4">Cliente / Razón Social</th>
                      <th className="py-2.5 px-4">Dirección Registrada</th>
                      <th className="py-2.5 px-4">Distrito / Dpto.</th>
                      <th className="py-2.5 px-4">Coordenadas</th>
                      <th className="py-2.5 px-4">Estado Geo</th>
                      <th className="py-2.5 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {clients.map((c) => {
                      const st = STATUS_LABELS[c.geocode_status] || STATUS_LABELS.pending;
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {c.code}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-slate-900">{c.name}</div>
                            {c.contact_name && (
                              <div className="text-[11px] text-slate-500">{c.contact_name}</div>
                            )}
                            {c.is_duplicate === 1 && (
                              <div className="text-xs text-red-700">
                                Posible duplicado de {c.duplicate_of_code}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 max-w-xs truncate" title={c.address}>
                            {c.address || <span className="text-red-600">Dirección faltante</span>}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                            <div>{c.district || <span className="text-amber-700">Sin distrito</span>}</div>
                            {c.zone && c.zone !== c.district && (
                              <div className="text-[11px] text-slate-400">{c.zone}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                            {c.lat !== null && c.lng !== null
                              ? `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span className={`text-xs font-medium ${st.cls}`}>
                              {st.label}
                              {c.confidence_score > 0 && c.geocode_status !== 'validated'
                                ? ` · ${c.confidence_score}%`
                                : ''}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => handleGeocodeSingle(c)}
                                title="Geolocalizar con Google Maps"
                                className="p-1.5 text-blue-700 hover:bg-blue-50 rounded"
                              >
                                <MapPin className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setEditingClient(c)}
                                title="Editar cliente"
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteClient(c.id)}
                                title="Eliminar"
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

              {/* Pagination Footer */}
              <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span className="tabular-nums">
                  Mostrando {clients.length} de {totalFiltered} registros filtrados
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="px-3 py-1.5 border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-50"
                  >
                    Anterior
                  </button>
                  <span className="tabular-nums font-medium">
                    Página {page + 1} de {Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE))}
                  </span>
                  <button
                    disabled={(page + 1) * PAGE_SIZE >= totalFiltered}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1.5 border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-50"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* GEOLOCATION PIPELINE & VALIDATION TAB */
        <div className="space-y-4">
          {/* Batch Runner Card with Dispatch-Only Scope Toggle */}
          {(() => {
            const dispatchToGoogleClients = geoOnlyDispatches
              ? dispatchGeoClients.filter(
                  (c) =>
                    c.geocode_status !== 'validated' &&
                    c.geocode_status !== 'high_confidence' &&
                    (c.geocode_status === 'pending' ||
                      c.geocode_status === 'not_found' ||
                      c.lat === null ||
                      c.lng === null ||
                      !c.geocode_method ||
                      c.geocode_method.startsWith('osm_') ||
                      c.geocode_method === 'cache_reuse')
                )
              : [];
            const scopePending = geoOnlyDispatches ? dispatchToGoogleClients.length : stats.pending;
            const scopeNotFound = geoOnlyDispatches
              ? dispatchGeoClients.filter((c) => c.geocode_status === 'not_found').length
              : stats.notFound;
            const scopePartial = geoOnlyDispatches
              ? dispatchGeoClients.filter((c) => c.geocode_status === 'partial_match').length
              : stats.partialMatch;
            const scopeHighConf = geoOnlyDispatches
              ? dispatchGeoClients.filter((c) => c.geocode_status === 'high_confidence').length
              : stats.highConfidence;
            const scopeAlternatives = scopePartial + scopeNotFound;

            return (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">¿A quiénes ubicar?</span>
                    <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setGeoOnlyDispatches(true)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          geoOnlyDispatches ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                        }`}
                      >
                        Solo despacho del día ({dispatchGeoClients.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setGeoOnlyDispatches(false)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          !geoOnlyDispatches ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                        }`}
                      >
                        Todo el padrón ({stats.total})
                      </button>
                    </div>
                    {geoOnlyDispatches && dispatchDateFilter && (
                      <button
                        type="button"
                        onClick={() => setDispatchDateFilter('')}
                        className="text-xs text-blue-700 hover:underline px-2 py-1"
                        title="Mostrar despachos pendientes de todas las fechas"
                      >
                        Fecha: {dispatchDateFilter} (ver todas)
                      </button>
                    )}
                  </div>

                  {onNavigateToDispatches && (
                    <button
                      type="button"
                      onClick={onNavigateToDispatches}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg whitespace-nowrap"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Volver a Pedidos del día
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="max-w-2xl">
                    <h3 className="text-base font-semibold text-slate-900">
                      {geoOnlyDispatches
                        ? '1. Buscar en Google → 2. Confirmar exactos → 3. Elegir alternativa'
                        : 'Ubicar todo el padrón de clientes'}
                    </h3>
                    <p className="text-sm text-slate-600 mt-0.5">
                      {geoOnlyDispatches
                        ? 'Ubica automáticamente todos los clientes del despacho en Google, confirma los exactos en 1 clic y elige abajo solo los que arrojaron 2 o más alternativas.'
                        : 'Busca los puntos de todo tu padrón o usa la opción gratuita antes de revisar los dudosos abajo.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {!isBatchRunning ? (
                      <>
                        {scopePending > 0 ? (
                          <>
                            <button
                              onClick={() =>
                                geoOnlyDispatches
                                  ? runBatchGeolocation('google', 'pending', dispatchToGoogleClients)
                                  : runBatchGeolocation('osm', 'pending')
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg whitespace-nowrap"
                            >
                              <Play className="w-4 h-4" />
                              {geoOnlyDispatches
                                ? `Buscar en Google (${scopePending})`
                                : `Ubicar ${scopePending} pendientes (Gratis)`}
                            </button>
                            <button
                              onClick={() =>
                                geoOnlyDispatches
                                  ? runBatchGeolocation('osm', 'pending', dispatchToGoogleClients)
                                  : runBatchGeolocation('google', 'pending')
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg whitespace-nowrap"
                            >
                              {geoOnlyDispatches ? `Buscar gratis (${scopePending})` : 'Probar con Google Maps'}
                            </button>
                          </>
                        ) : (
                          scopeNotFound > 0 && (
                            <button
                              onClick={() =>
                                runBatchGeolocation(geoOnlyDispatches ? 'google' : 'osm', 'not_found')
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              Reintentar {scopeNotFound} sin coincidencia
                            </button>
                          )
                        )}
                      </>
                    ) : (
                      <button
                        onClick={() => {
                          batchStopRef.current = true;
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-lg whitespace-nowrap"
                      >
                        <Pause className="w-4 h-4" />
                        Pausar proceso
                      </button>
                    )}

                    {scopeHighConf > 0 && (
                      <button
                        onClick={handleApproveHighConfidence}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirmar exactos ({scopeHighConf})
                      </button>
                    )}

                    {scopeAlternatives > 0 && (
                      <button
                        type="button"
                        onClick={() => setReviewStatusFilter('alternatives')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                          reviewStatusFilter === 'alternatives'
                            ? 'bg-amber-700 text-white'
                            : 'bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Elegir alternativa ({scopeAlternatives})
                      </button>
                    )}
                  </div>
                </div>

                {isBatchRunning && (
                  <div className="pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs text-slate-700 mb-1.5">
                      <span>
                        Ubicando ({batchProvider === 'osm' ? 'ArcGIS / OSM' : 'Google Maps'}):{' '}
                        {batchProgress.currentName}
                      </span>
                      <span className="font-mono tabular-nums">
                        {batchProgress.done} / {batchProgress.total}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-700 transition-all"
                        style={{
                          width: `${batchProgress.total > 0 ? Math.min(100, Math.round((batchProgress.done / batchProgress.total) * 100)) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Review Navigation Mode Bar (prevents accidental scroll jumping between queue and alternatives) */}
          {(() => {
            const tokens = reviewSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
            const filteredReview = reviewList.filter((c) => {
              if (reviewStatusFilter === 'alternatives') {
                if (c.geocode_status !== 'partial_match' && c.geocode_status !== 'not_found') return false;
              } else if (reviewStatusFilter && c.geocode_status !== reviewStatusFilter) {
                return false;
              }
              if (tokens.length > 0) {
                const hay = `${c.code} ${c.name} ${c.address} ${c.district}`.toLowerCase();
                if (!tokens.every((t) => hay.includes(t))) return false;
              }
              return true;
            });
            const currentIdx = selectedReviewClient
              ? filteredReview.findIndex((c) => c.id === selectedReviewClient.id)
              : -1;
            const prevClient = currentIdx > 0 ? filteredReview[currentIdx - 1] : null;
            const nextClient =
              currentIdx >= 0 && currentIdx < filteredReview.length - 1
                ? filteredReview[currentIdx + 1]
                : filteredReview.length > 0 && currentIdx === -1
                  ? filteredReview[0]
                  : null;

            return (
              <div className="space-y-3">
                {/* Mobile / Compact Switcher */}
                <div className="flex xl:hidden items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-2">
                  <button
                    type="button"
                    onClick={() => setMobileReviewPane('list')}
                    className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors ${
                      mobileReviewPane === 'list'
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    1. Lista por revisar ({filteredReview.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileReviewPane('detail')}
                    className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors ${
                      mobileReviewPane === 'detail'
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    2. Alternativas y Mapa
                  </button>
                </div>

                {/* Independent Split Panels with strict overscroll containment */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Panel 1: Review Queue List */}
                  {showReviewQueue && (
                    <div
                      className={`xl:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col h-[660px] overflow-hidden ${
                        mobileReviewPane === 'list' ? 'flex' : 'hidden xl:flex'
                      }`}
                    >
                      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            1. Clientes por revisar ({filteredReview.length})
                          </span>
                          <button
                            type="button"
                            onClick={loadReviewQueue}
                            className="text-xs text-blue-700 hover:underline font-medium"
                          >
                            Actualizar
                          </button>
                        </div>

                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={reviewSearch}
                            onChange={(e) => setReviewSearch(e.target.value)}
                            placeholder="Filtrar lista por nombre, código o distrito..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {[
                            { id: '', label: 'Todos' },
                            { id: 'alternatives', label: 'Elegir alternativa' },
                            { id: 'high_confidence', label: 'Exactos por confirmar' },
                            { id: 'pending', label: 'Sin buscar aún' },
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setReviewStatusFilter(f.id as ReviewFilterType)}
                              className={`px-2.5 py-1 text-[11px] font-medium rounded-md whitespace-nowrap transition-colors ${
                                reviewStatusFilter === f.id
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100 overflow-y-auto overscroll-contain flex-1">
                        {filteredReview.length === 0 ? (
                          <div className="p-8 text-center text-sm text-slate-600 space-y-3">
                            <p>
                              {reviewList.length === 0
                                ? geoOnlyDispatches
                                  ? '¡Todos los clientes con pedido pendiente ya tienen ubicación!'
                                  : 'No hay registros pendientes de revisión manual.'
                                : 'Ningún cliente coincide con el filtro actual.'}
                            </p>
                            {reviewList.length === 0 && geoOnlyDispatches && onNavigateToDispatches && (
                              <button
                                type="button"
                                onClick={onNavigateToDispatches}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg"
                              >
                                Volver a Pedidos del día para armar rutas
                              </button>
                            )}
                          </div>
                        ) : (
                          filteredReview.map((c) => {
                            const active = selectedReviewClient?.id === c.id;
                            const st = STATUS_LABELS[c.geocode_status] || STATUS_LABELS.pending;
                            const candCount = parseCandidates(c).length;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  selectForReview(c);
                                  setMobileReviewPane('detail');
                                }}
                                className={`w-full text-left px-4 py-3 transition-colors ${
                                  active
                                    ? 'bg-blue-50 ring-1 ring-inset ring-blue-200'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] text-slate-500">{c.code}</span>
                                  <span className={`text-[11px] font-medium ${st.cls}`}>
                                    {c.geocode_status === 'partial_match' && candCount > 1
                                      ? `${candCount} alternativas · ${c.confidence_score}%`
                                      : `${st.label}${c.confidence_score > 0 ? ` · ${c.confidence_score}%` : ''}`}
                                  </span>
                                </div>
                                <div className="text-sm font-medium text-slate-900 mt-0.5 truncate">{c.name}</div>
                                <div className="text-xs text-slate-500 truncate">
                                  {c.address} {c.district ? `· ${c.district}` : ''}
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* Panel 2: Selected Client Alternatives + Interactive Map */}
                  <div
                    className={`${showReviewQueue ? 'xl:col-span-8' : 'xl:col-span-12'} bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-h-[620px] xl:h-[660px] ${
                      mobileReviewPane === 'detail' ? 'flex' : 'hidden xl:flex'
                    }`}
                  >
                    {/* Top Navigation & Focus Bar inside Panel 2 */}
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setMobileReviewPane('list')}
                          className="xl:hidden inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          Volver a lista ({filteredReview.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReviewQueue((v) => !v)}
                          className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                        >
                          {showReviewQueue ? (
                            <>
                              <PanelLeftClose className="w-3.5 h-3.5" />
                              Ocultar lista (enfocar mapa)
                            </>
                          ) : (
                            <>
                              <PanelLeftOpen className="w-3.5 h-3.5" />
                              Mostrar lista ({filteredReview.length})
                            </>
                          )}
                        </button>
                        <span className="text-xs font-semibold text-slate-700">
                          2. Alternativas de ubicación
                        </span>
                      </div>

                      {filteredReview.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 tabular-nums mr-1">
                            {currentIdx >= 0 ? `${currentIdx + 1} de ${filteredReview.length}` : `${filteredReview.length} en cola`}
                          </span>
                          <button
                            type="button"
                            disabled={!prevClient}
                            onClick={() => prevClient && selectForReview(prevClient)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            Anterior
                          </button>
                          <button
                            type="button"
                            disabled={!nextClient}
                            onClick={() => nextClient && selectForReview(nextClient)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                          >
                            Siguiente
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {selectedReviewClient ? (
                      <>
                        <div className="p-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3 shrink-0">
                          <div className="min-w-0">
                            <div className="text-xs font-mono text-slate-500">
                              {selectedReviewClient.code} · {selectedReviewClient.district || 'Sin distrito'}
                            </div>
                            <h4 className="text-base font-semibold text-slate-900 truncate">
                              {selectedReviewClient.name}
                            </h4>
                            <div className="text-xs text-slate-600 mt-0.5">
                              Dirección: {selectedReviewClient.address}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleGeocodeSingle(selectedReviewClient, 'osm')}
                              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                            >
                              Buscar en mapa (Gratis)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleGeocodeSingle(selectedReviewClient, 'google')}
                              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                            >
                              Buscar en Google
                            </button>
                            <button
                              type="button"
                              onClick={handleConfirmSelectedReview}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Confirmar punto
                            </button>
                          </div>
                        </div>

                        {/* Manual Places Search */}
                        <form onSubmit={handleManualPlaceSearch} className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex gap-2 shrink-0">
                          <input
                            type="text"
                            value={manualQuery}
                            onChange={(e) => setManualQuery(e.target.value)}
                            placeholder="Buscar establecimiento o dirección alternativa en Google Places..."
                            className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                          />
                          <button
                            type="submit"
                            disabled={searchingPlaces}
                            className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
                          >
                            {searchingPlaces ? 'Buscando...' : 'Buscar en Google'}
                          </button>
                        </form>

                        <div className="grid grid-cols-1 md:grid-cols-2 flex-1 min-h-0">
                          {/* Candidate List (strictly isolated scroll) */}
                          <div className="border-r border-slate-200 p-3 space-y-2 overflow-y-auto overscroll-contain max-h-[340px] md:max-h-none md:h-full">
                            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-1">
                              Alternativas encontradas ({reviewCandidates.length})
                            </div>
                            {reviewCandidates.length === 0 ? (
                              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                                No se hallaron coincidencias automáticas. Use el buscador superior o haga clic directamente en el mapa para ubicar el pin manualmente.
                              </div>
                            ) : (
                              reviewCandidates.map((cand, idx) => {
                                const letter = String.fromCharCode(65 + idx);
                                const isSelected = selectedCandIdx === idx && !manualPin;
                                return (
                                  <button
                                    key={`${cand.placeId}-${idx}`}
                                    type="button"
                                    onClick={() => {
                                      setSelectedCandIdx(idx);
                                      setManualPin(null);
                                    }}
                                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                                      isSelected
                                        ? 'border-blue-600 bg-blue-50/60'
                                        : 'border-slate-200 hover:border-slate-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-bold text-slate-900">
                                        Opción {letter} · {cand.displayName}
                                      </span>
                                      <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                                        {cand.matchScore}%
                                      </span>
                                    </div>
                                    <div className="text-xs text-slate-600 mt-1">{cand.formattedAddress}</div>
                                    <div className="text-[11px] text-slate-500 mt-1">
                                      {cand.matchReasons.join(' · ') || cand.granularity}
                                    </div>
                                  </button>
                                );
                              })
                            )}

                            {manualPin && (
                              <div className="p-3 rounded-lg border border-emerald-500 bg-emerald-50 text-xs text-emerald-900">
                                <div className="font-semibold">Pin Manual Seleccionado</div>
                                <div className="font-mono mt-0.5 tabular-nums">
                                  {manualPin.lat.toFixed(6)}, {manualPin.lng.toFixed(6)}
                                </div>
                                <div className="text-[11px] mt-1">Puede arrastrar el pin en el mapa para mayor exactitud.</div>
                              </div>
                            )}
                          </div>

                          {/* Interactive Mini Map */}
                          <div className="relative h-[360px] md:h-full min-h-[320px]">
                            <GeolocationReviewMap
                              center={
                                selectedReviewClient.lat && selectedReviewClient.lng
                                  ? { lat: selectedReviewClient.lat, lng: selectedReviewClient.lng }
                                  : depotCenter
                              }
                              candidates={reviewCandidates}
                              selectedCandidateIndex={selectedCandIdx}
                              manualPin={manualPin}
                              onSelectCandidate={(idx) => {
                                setSelectedCandIdx(idx);
                                setManualPin(null);
                              }}
                              onManualPinChange={(coords) => setManualPin(coords)}
                            />
                            <div className="absolute bottom-3 left-3 right-3 bg-white/95 border border-slate-200 rounded px-3 py-1.5 text-[11px] text-slate-700 shadow-sm pointer-events-none">
                              Haga clic en cualquier punto del mapa para ubicar al cliente manualmente si las opciones no son exactas.
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="p-12 text-center text-sm text-slate-500 my-auto">
                        <AlertTriangle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        Seleccione un cliente de la lista para validar su ubicación geográfica en el mapa.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Create / Edit Client Modal */}
      {editingClient && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editingClient.id ? 'Editar Cliente' : 'Registrar Nuevo Cliente'}
              </h3>
              <button
                onClick={() => setEditingClient(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveClient} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Código Cliente *</label>
                  <input
                    required
                    value={editingClient.code || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, code: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Distrito</label>
                  <input
                    value={editingClient.district || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, district: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nombre / Razón Social *</label>
                <input
                  required
                  value={editingClient.name || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Dirección Escrita *</label>
                <input
                  required
                  value={editingClient.address || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Zona</label>
                  <input
                    value={editingClient.zone || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, zone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Horario Atención</label>
                  <input
                    value={editingClient.opening_hours || '08:00-18:00'}
                    onChange={(e) => setEditingClient({ ...editingClient, opening_hours: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Atención (min)</label>
                  <input
                    type="number"
                    min={1}
                    value={editingClient.service_minutes || 12}
                    onChange={(e) =>
                      setEditingClient({ ...editingClient, service_minutes: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Teléfono</label>
                  <input
                    value={editingClient.phone || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Contacto</label>
                  <input
                    value={editingClient.contact_name || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, contact_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingClient(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingClient}
                  className="px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg"
                >
                  {savingClient
                    ? 'Guardando y Geolocalizando...'
                    : editingClient.id
                      ? 'Guardar Cambios'
                      : 'Registrar y Geolocalizar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
