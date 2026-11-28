import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ClientSuperclusterMap } from './MapComponents';
import type { AppSettings, MapClientPoint } from '../types';

interface GeneralMapModuleProps {
  settings: AppSettings;
  refreshKey: number;
  onDispatchCreated: () => void;
}

export function GeneralMapModule({ settings, refreshKey, onDispatchCreated }: GeneralMapModuleProps) {
  const [points, setPoints] = useState<MapClientPoint[]>([]);
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [dispatchFilter, setDispatchFilter] = useState<'all' | 'pending' | 'active' | 'none'>('all');
  const [selectedClient, setSelectedClient] = useState<MapClientPoint | null>(null);
  const [quickDispatchClient, setQuickDispatchClient] = useState<MapClientPoint | null>(null);
  const [packages, setPackages] = useState(4);
  const [weightKg, setWeightKg] = useState(25);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    apiFetch<{ points: MapClientPoint[] }>('/api/clients/map-points')
      .then((res) => setPoints(res.points))
      .catch(() => {});
  }, [refreshKey]);

  const districts = useMemo(
    () => Array.from(new Set(points.map((p) => p.district).filter(Boolean))).sort(),
    [points]
  );

  const zones = useMemo(
    () => Array.from(new Set(points.map((p) => p.zone).filter(Boolean))).sort(),
    [points]
  );

  const filteredPoints = useMemo(() => {
    const tokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return points.filter((p) => {
      if (districtFilter && p.district !== districtFilter) return false;
      if (zoneFilter && p.zone !== zoneFilter) return false;
      if (dispatchFilter === 'pending' && p.pending_count === 0) return false;
      if (dispatchFilter === 'active' && p.active_count === 0) return false;
      if (dispatchFilter === 'none' && (p.pending_count > 0 || p.active_count > 0)) return false;
      if (tokens.length > 0) {
        const haystack = `${p.name} ${p.code} ${p.address} ${p.district}`.toLowerCase();
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }
      return true;
    });
  }, [points, search, districtFilter, zoneFilter, dispatchFilter]);

  const handleQuickDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDispatchClient) return;
    await apiFetch('/api/dispatches', {
      method: 'POST',
      body: JSON.stringify({
        clientId: quickDispatchClient.id,
        packages,
        weightKg,
      }),
    });
    setMsg(`Despacho pendiente creado para ${quickDispatchClient.name}.`);
    setQuickDispatchClient(null);
    const updated = await apiFetch<{ points: MapClientPoint[] }>('/api/clients/map-points');
    setPoints(updated.points);
    onDispatchCreated();
  };

  return (
    <div className="h-[calc(100vh-112px)] min-h-[580px] grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Filter & Client Search Sidebar */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Mapa General de Clientes
            </h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {filteredPoints.length} georreferenciados
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente por código o nombre..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Todos los distritos</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Todas las zonas</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'pending', label: 'Pendientes' },
              { id: 'active', label: 'En ruta' },
              { id: 'none', label: 'Sin pedido' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setDispatchFilter(tab.id as typeof dispatchFilter)}
                className={`flex-1 py-1.5 text-[11px] font-medium rounded transition-colors ${
                  dispatchFilter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" /> Despacho pendiente
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Asignado / En ruta
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-700 inline-block" /> Sin pedido
            </span>
          </div>
        </div>

        {msg && (
          <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-900 flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="underline">OK</button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredPoints.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No hay clientes con coordenadas validadas que coincidan con el filtro. Geolocalice clientes en el módulo Maestro de Clientes.
            </div>
          ) : (
            filteredPoints.slice(0, 200).map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedClient(c)}
                className={`w-full text-left px-4 py-2.5 transition-colors ${
                  selectedClient?.id === c.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-slate-500">{c.code}</span>
                  <span className="text-[11px] font-medium text-slate-600">
                    {c.pending_count > 0
                      ? `${c.pending_count} pendiente`
                      : c.active_count > 0
                        ? 'En ruta'
                        : c.district}
                  </span>
                </div>
                <div className="text-sm font-medium text-slate-900 truncate">{c.name}</div>
                <div className="text-xs text-slate-500 truncate">{c.address}</div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Interactive Map */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden relative h-full min-h-[460px]">
        <ClientSuperclusterMap
          points={filteredPoints}
          depot={{
            lat: Number(settings.depot_lat) || -12.0488,
            lng: Number(settings.depot_lng) || -77.0715,
            name: settings.depot_name || 'Almacén Central',
          }}
          selectedClientId={selectedClient?.id || null}
          onSelectClient={setSelectedClient}
          onCreateDispatch={(c) => setQuickDispatchClient(c)}
        />
      </div>

      {/* Quick Create Dispatch Modal */}
      {quickDispatchClient && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h4 className="text-sm font-semibold text-slate-900">Registrar Despacho Pendiente</h4>
              <button onClick={() => setQuickDispatchClient(null)} className="text-slate-400">
                <XCircle className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleQuickDispatch} className="mt-4 space-y-3">
              <div className="text-xs text-slate-600">
                Cliente: <strong className="text-slate-900">{quickDispatchClient.name}</strong> ({quickDispatchClient.code})
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Bultos</label>
                  <input
                    type="number"
                    min={1}
                    value={packages}
                    onChange={(e) => setPackages(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Peso (kg)</label>
                  <input
                    type="number"
                    min={1}
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuickDispatchClient(null)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" /> Crear Despacho
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
