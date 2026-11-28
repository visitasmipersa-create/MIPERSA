import React, { useCallback, useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  Truck,
  Users,
  Settings,
  ShieldAlert,
  Plus,
  Save,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { exportWorkbook } from '../lib/excel';
import { formatDuration } from '../lib/polyline';
import type { AppSettings, AuditLog, Driver, User, Vehicle } from '../types';

interface ReportsAndFleetModuleProps {
  settings: AppSettings;
  onSettingsUpdated: (s: AppSettings) => void;
}

interface ReportSummaryResponse {
  dispatchKpis: {
    total: number;
    pending_assignment: number;
    assigned: number;
    delivered: number;
    failed: number;
    rescheduled: number;
    in_route: number;
  };
  routes: Array<{
    id: number;
    code: string;
    route_date: string;
    name: string;
    driver_name: string | null;
    plate: string | null;
    status: string;
    total_stops: number;
    delivered_stops: number;
    failed_stops: number;
    estimated_duration_sec: number;
    actual_duration_sec: number | null;
    plannedKm: number;
    actualTrackedKm: number;
    deviationKm: number;
  }>;
  driverStats: Array<{
    id: number;
    code: string;
    name: string;
    plate: string | null;
    vehicle_label: string | null;
    routes_count: number;
    planned_km: number;
    assigned_count: number;
    delivered_count: number;
    failed_count: number;
    rescheduled_count: number;
  }>;
  incidents: Array<{
    order_code: string;
    status: string;
    incident_reason: string;
    delivery_notes: string;
    batch_date: string;
    client_name: string | null;
    district: string | null;
    driver_name: string | null;
  }>;
}

export function ReportsAndFleetModule({ settings, onSettingsUpdated }: ReportsAndFleetModuleProps) {
  const [tab, setTab] = useState<'reports' | 'fleet' | 'settings'>('reports');

  // Reports State
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [filterDriverId, setFilterDriverId] = useState('');
  const [filterVehicleId, setFilterVehicleId] = useState('');
  const [report, setReport] = useState<ReportSummaryResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Fleet, Users & Audit
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // New Vehicle Form
  const [vehForm, setVehForm] = useState({
    plate: '',
    label: '',
    type: 'Furgoneta',
    capacityKg: 1200,
    capacityPackages: 85,
    maxStops: 25,
  });

  // New Driver Form
  const [drvForm, setDrvForm] = useState({
    code: '',
    name: '',
    phone: '',
    license: '',
    vehicleId: '',
  });

  // New User RBAC Form
  const [usrForm, setUsrForm] = useState({
    username: '',
    fullName: '',
    password: '',
    role: 'driver' as 'dispatcher' | 'driver',
    driverId: '',
  });

  // Settings Form
  const [depotForm, setDepotForm] = useState<AppSettings>(settings);

  useEffect(() => {
    setDepotForm(settings);
  }, [settings]);

  const loadFleetAndUsers = useCallback(async () => {
    const [fRes, uRes, aRes] = await Promise.all([
      apiFetch<{ vehicles: Vehicle[]; drivers: Driver[] }>('/api/fleet'),
      apiFetch<{ users: User[] }>('/api/users'),
      apiFetch<{ logs: AuditLog[] }>('/api/audit-logs'),
    ]);
    setVehicles(fRes.vehicles);
    setDrivers(fRes.drivers);
    setUsers(uRes.users);
    setAuditLogs(aRes.logs);
  }, []);

  const loadReports = useCallback(async () => {
    setLoadingReport(true);
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      if (filterDriverId) qs.set('driverId', filterDriverId);
      if (filterVehicleId) qs.set('vehicleId', filterVehicleId);
      const data = await apiFetch<ReportSummaryResponse>(`/api/reports/summary?${qs.toString()}`);
      setReport(data);
    } finally {
      setLoadingReport(false);
    }
  }, [fromDate, toDate, filterDriverId, filterVehicleId]);

  useEffect(() => {
    loadFleetAndUsers().catch(() => {});
  }, [loadFleetAndUsers]);

  useEffect(() => {
    loadReports().catch(() => {});
  }, [loadReports]);

  const handleExportExcel = () => {
    if (!report) return;
    const kpis = report.dispatchKpis;
    const compliancePct =
      kpis.assigned > 0 ? Number(((kpis.delivered / kpis.assigned) * 100).toFixed(1)) : 0;

    exportWorkbook(`reporte_rutageo_${new Date().toISOString().slice(0, 10)}.xlsx`, [
      {
        name: 'ResumenKPI',
        rows: [
          {
            TotalDespachos: kpis.total,
            Asignados: kpis.assigned,
            Entregados: kpis.delivered,
            NoEntregados: kpis.failed,
            Reprogramados: kpis.rescheduled,
            EnRuta: kpis.in_route,
            PendientesAsignacion: kpis.pending_assignment,
            CumplimientoPorc: `${compliancePct}%`,
          },
        ],
      },
      {
        name: 'ProductividadRepartidores',
        rows: report.driverStats.map((d) => ({
          Codigo: d.code,
          Repartidor: d.name,
          Vehiculo: d.plate || 'Sin asignar',
          Rutas: d.routes_count,
          KmPlanificados: Number(d.planned_km || 0).toFixed(2),
          Asignados: d.assigned_count,
          Entregados: d.delivered_count,
          NoEntregados: d.failed_count,
          Reprogramados: d.rescheduled_count,
        })),
      },
      {
        name: 'RutasPlanVsReal',
        rows: report.routes.map((r) => ({
          Codigo: r.code,
          Fecha: r.route_date,
          Ruta: r.name,
          Repartidor: r.driver_name || 'Sin asignar',
          Placa: r.plate || '—',
          Estado: r.status,
          ParadasTotales: r.total_stops,
          Entregadas: r.delivered_stops,
          NoEntregadas: r.failed_stops,
          KmPlanificados: r.plannedKm,
          KmRastreadosGPS: r.actualTrackedKm,
          DesviacionKm: r.deviationKm,
          DuracionEstimadaMin: Math.round((r.estimated_duration_sec || 0) / 60),
          DuracionRealMin: r.actual_duration_sec ? Math.round(r.actual_duration_sec / 60) : '—',
        })),
      },
      {
        name: 'Incidencias',
        rows: report.incidents.map((inc) => ({
          Pedido: inc.order_code,
          Fecha: inc.batch_date,
          Cliente: inc.client_name || '—',
          Distrito: inc.district || '—',
          Repartidor: inc.driver_name || '—',
          Estado: inc.status,
          Motivo: inc.incident_reason,
          Notas: inc.delivery_notes,
        })),
      },
    ]);
  };

  const handleCreateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/vehicles', { method: 'POST', body: JSON.stringify(vehForm) });
      setVehForm({ plate: '', label: '', type: 'Furgoneta', capacityKg: 1200, capacityPackages: 85, maxStops: 25 });
      setFeedback({ type: 'ok', msg: 'Vehículo agregado correctamente.' });
      loadFleetAndUsers();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error creando vehículo' });
    }
  };

  const handleCreateDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/drivers', {
        method: 'POST',
        body: JSON.stringify({
          ...drvForm,
          vehicleId: drvForm.vehicleId ? Number(drvForm.vehicleId) : null,
        }),
      });
      setDrvForm({ code: '', name: '', phone: '', license: '', vehicleId: '' });
      setFeedback({ type: 'ok', msg: 'Repartidor registrado.' });
      loadFleetAndUsers();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error creando repartidor' });
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          ...usrForm,
          driverId: usrForm.role === 'driver' && usrForm.driverId ? Number(usrForm.driverId) : null,
        }),
      });
      setUsrForm({ username: '', fullName: '', password: '', role: 'driver', driverId: '' });
      setFeedback({ type: 'ok', msg: 'Cuenta de acceso creada.' });
      loadFleetAndUsers();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error creando usuario' });
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiFetch<{ settings: AppSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(depotForm),
      });
      onSettingsUpdated(res.settings);
      setFeedback({ type: 'ok', msg: 'Parámetros de almacén y operación guardados.' });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Error guardando configuración' });
    }
  };

  const kpis = report?.dispatchKpis;
  const compliancePct =
    kpis && kpis.assigned > 0 ? Math.round((kpis.delivered / kpis.assigned) * 100) : 0;
  const totalPlannedKm =
    report?.routes.reduce((sum, r) => sum + (r.plannedKm || 0), 0) || 0;
  const totalTrackedKm =
    report?.routes.reduce((sum, r) => sum + (r.actualTrackedKm || 0), 0) || 0;

  return (
    <div className="space-y-4">
      {/* Navigation Sub-tabs */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setTab('reports')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
              tab === 'reports' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Reportes e Indicadores
          </button>
          <button
            onClick={() => setTab('fleet')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
              tab === 'fleet' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            Flota, Repartidores y Accesos
          </button>
          <button
            onClick={() => setTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
              tab === 'settings' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Almacén Central y Auditoría
          </button>
        </div>

        {tab === 'reports' && (
          <button
            onClick={handleExportExcel}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Exportar Reporte Excel (.xlsx)
          </button>
        )}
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
          <button onClick={() => setFeedback(null)} className="underline">
            Cerrar
          </button>
        </div>
      )}

      {/* ==================== TAB 1: REPORTS ==================== */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Desde</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Hasta</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Repartidor</label>
              <select
                value={filterDriverId}
                onChange={(e) => setFilterDriverId(e.target.value)}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="">Todos los repartidores</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Vehículo</label>
              <select
                value={filterVehicleId}
                onChange={(e) => setFilterVehicleId(e.target.value)}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="">Todos los vehículos</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.plate} · {v.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => loadReports()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
              Aplicar Filtros
            </button>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 font-medium">Despachos Asignados</div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{kpis?.assigned ?? 0}</div>
              <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                de {kpis?.total ?? 0} totales
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 font-medium">Entregas Completadas</div>
              <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">{kpis?.delivered ?? 0}</div>
              <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                Cumplimiento: {compliancePct}%
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 font-medium">No Entregados</div>
              <div className="text-2xl font-bold text-red-700 tabular-nums mt-1">{kpis?.failed ?? 0}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Con motivo registrado</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 font-medium">Reprogramados</div>
              <div className="text-2xl font-bold text-orange-700 tabular-nums mt-1">{kpis?.rescheduled ?? 0}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Pendientes de nueva visita</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 font-medium">Km Planificados</div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {totalPlannedKm.toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Según Google Routes API</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 font-medium">Km Rastreados GPS</div>
              <div className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
                {totalTrackedKm.toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Trazado en campo</div>
            </div>
          </div>

          {/* Driver Productivity & Workload Balance */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-900">
              Productividad y Equilibrio de Carga por Repartidor
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Repartidor</th>
                    <th className="px-3 py-2 font-semibold">Unidad</th>
                    <th className="px-3 py-2 font-semibold text-right">Rutas</th>
                    <th className="px-3 py-2 font-semibold text-right">Km Planif.</th>
                    <th className="px-3 py-2 font-semibold text-right">Asignados</th>
                    <th className="px-3 py-2 font-semibold text-right">Entregados</th>
                    <th className="px-3 py-2 font-semibold text-right">Fallidos / Reprog.</th>
                    <th className="px-3 py-2 font-semibold text-right">Efectividad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report?.driverStats || []).map((d) => {
                    const eff = d.assigned_count > 0 ? Math.round((d.delivered_count / d.assigned_count) * 100) : 0;
                    return (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {d.code} · {d.name}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{d.plate || '—'}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{d.routes_count}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{Number(d.planned_km || 0).toFixed(1)} km</td>
                        <td className="px-3 py-2 text-right tabular-nums">{d.assigned_count}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-emerald-700">
                          {d.delivered_count}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-red-700">
                          {d.failed_count + d.rescheduled_count}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">{eff}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Route Comparison: Planned vs Actual */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-900">
              Comparativo de Rutas Planificadas vs. Recorrido Real
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Código</th>
                    <th className="px-3 py-2 font-semibold">Fecha</th>
                    <th className="px-3 py-2 font-semibold">Repartidor</th>
                    <th className="px-3 py-2 font-semibold">Estado</th>
                    <th className="px-3 py-2 font-semibold text-right">Paradas</th>
                    <th className="px-3 py-2 font-semibold text-right">Km Planif.</th>
                    <th className="px-3 py-2 font-semibold text-right">Km GPS</th>
                    <th className="px-3 py-2 font-semibold text-right">Desviación</th>
                    <th className="px-3 py-2 font-semibold text-right">Tiempo Est. / Real</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report?.routes || []).length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-3 py-6 text-center text-slate-500">
                        Sin rutas registradas para el período seleccionado.
                      </td>
                    </tr>
                  ) : (
                    (report?.routes || []).map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-medium text-slate-900">{r.code}</td>
                        <td className="px-3 py-2 tabular-nums text-slate-600">{r.route_date}</td>
                        <td className="px-3 py-2 text-slate-800">{r.driver_name || 'Sin asignar'}</td>
                        <td className="px-3 py-2 uppercase text-[11px] font-semibold text-slate-700">{r.status}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {r.delivered_stops}/{r.total_stops}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.plannedKm.toFixed(1)} km</td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.actualTrackedKm.toFixed(1)} km</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {r.deviationKm > 0 ? `+${r.deviationKm}` : r.deviationKm} km
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {formatDuration(r.estimated_duration_sec)} /{' '}
                          {r.actual_duration_sec ? formatDuration(r.actual_duration_sec) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Incidents */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-900">
              Registro de Incidencias y Entregas No Realizadas ({report?.incidents.length || 0})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Pedido</th>
                    <th className="px-3 py-2 font-semibold">Fecha</th>
                    <th className="px-3 py-2 font-semibold">Cliente</th>
                    <th className="px-3 py-2 font-semibold">Repartidor</th>
                    <th className="px-3 py-2 font-semibold">Motivo</th>
                    <th className="px-3 py-2 font-semibold">Notas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report?.incidents || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-5 text-center text-slate-500">
                        Sin incidencias reportadas.
                      </td>
                    </tr>
                  ) : (
                    (report?.incidents || []).map((inc, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono">{inc.order_code}</td>
                        <td className="px-3 py-2 tabular-nums">{inc.batch_date}</td>
                        <td className="px-3 py-2">{inc.client_name || '—'}</td>
                        <td className="px-3 py-2">{inc.driver_name || '—'}</td>
                        <td className="px-3 py-2 font-medium text-red-700">{inc.incident_reason}</td>
                        <td className="px-3 py-2 text-slate-600">{inc.delivery_notes || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: FLEET & USERS ==================== */}
      {tab === 'fleet' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Vehicles */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-700" />
              Flota de Vehículos ({vehicles.length})
            </div>
            <div className="overflow-x-auto max-h-[240px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2">Placa</th>
                    <th className="px-2.5 py-2">Unidad</th>
                    <th className="px-2.5 py-2 text-right">Cap. Kg</th>
                    <th className="px-2.5 py-2 text-right">Bultos</th>
                    <th className="px-2.5 py-2 text-right">Máx. Paradas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vehicles.map((v) => (
                    <tr key={v.id}>
                      <td className="px-2.5 py-1.5 font-mono font-semibold">{v.plate}</td>
                      <td className="px-2.5 py-1.5">
                        {v.label} ({v.type})
                      </td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">{v.capacity_kg}</td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">{v.capacity_packages}</td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">{v.max_stops}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateVehicle} className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Placa (ej. B9K-412)"
                value={vehForm.plate}
                onChange={(e) => setVehForm({ ...vehForm, plate: e.target.value })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
              <input
                required
                placeholder="Descripción unidad"
                value={vehForm.label}
                onChange={(e) => setVehForm({ ...vehForm, label: e.target.value })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
              <input
                type="number"
                placeholder="Capacidad Kg"
                value={vehForm.capacityKg}
                onChange={(e) => setVehForm({ ...vehForm, capacityKg: Number(e.target.value) })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
              <input
                type="number"
                placeholder="Capacidad Bultos"
                value={vehForm.capacityPackages}
                onChange={(e) => setVehForm({ ...vehForm, capacityPackages: Number(e.target.value) })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
              <button
                type="submit"
                className="col-span-2 inline-flex items-center justify-center gap-1.5 py-1.5 rounded bg-slate-900 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar Vehículo
              </button>
            </form>
          </div>

          {/* Drivers */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-700" />
              Repartidores ({drivers.length})
            </div>
            <div className="overflow-x-auto max-h-[240px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2">Código</th>
                    <th className="px-2.5 py-2">Nombre</th>
                    <th className="px-2.5 py-2">Teléfono</th>
                    <th className="px-2.5 py-2">Vehículo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {drivers.map((d) => (
                    <tr key={d.id}>
                      <td className="px-2.5 py-1.5 font-mono">{d.code}</td>
                      <td className="px-2.5 py-1.5 font-medium">{d.name}</td>
                      <td className="px-2.5 py-1.5 text-slate-600">{d.phone || '—'}</td>
                      <td className="px-2.5 py-1.5 text-slate-600">{d.plate || 'Sin unidad'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateDriver} className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Código (ej. REP-05)"
                value={drvForm.code}
                onChange={(e) => setDrvForm({ ...drvForm, code: e.target.value })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
              <input
                required
                placeholder="Nombre completo"
                value={drvForm.name}
                onChange={(e) => setDrvForm({ ...drvForm, name: e.target.value })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
              <input
                placeholder="Teléfono"
                value={drvForm.phone}
                onChange={(e) => setDrvForm({ ...drvForm, phone: e.target.value })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5"
              />
              <select
                value={drvForm.vehicleId}
                onChange={(e) => setDrvForm({ ...drvForm, vehicleId: e.target.value })}
                className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="">Asignar vehículo...</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.plate} · {v.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="col-span-2 inline-flex items-center justify-center gap-1.5 py-1.5 rounded bg-slate-900 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Registrar Repartidor
              </button>
            </form>
          </div>

          {/* RBAC User Accounts */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div className="text-sm font-semibold text-slate-900">
              Cuentas de Usuario y Control de Acceso (RBAC)
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Correo</th>
                      <th className="px-3 py-2">Nombre</th>
                      <th className="px-3 py-2">Rol</th>
                      <th className="px-3 py-2">Repartidor Vinculado</th>
                      <th className="px-3 py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-3 py-2 font-mono">{u.username}</td>
                        <td className="px-3 py-2 font-medium">{u.full_name}</td>
                        <td className="px-3 py-2">
                          {u.role === 'dispatcher' ? 'Encargada de Distribución' : 'Repartidor'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{u.driver_name || '—'}</td>
                        <td className="px-3 py-2">{u.active ? 'Activo' : 'Inactivo'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={handleCreateUser} className="lg:col-span-5 space-y-2 border border-slate-200 rounded-md p-3 bg-slate-50">
                <div className="text-xs font-semibold text-slate-800">Crear Nuevo Acceso</div>
                <input
                  required
                  type="email"
                  placeholder="Correo electrónico (ej. reparto@mipersa.pe)"
                  value={usrForm.username}
                  onChange={(e) => setUsrForm({ ...usrForm, username: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
                <input
                  required
                  placeholder="Nombre completo"
                  value={usrForm.fullName}
                  onChange={(e) => setUsrForm({ ...usrForm, fullName: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Contraseña (mín. 6 caracteres)"
                  value={usrForm.password}
                  onChange={(e) => setUsrForm({ ...usrForm, password: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={usrForm.role}
                    onChange={(e) => setUsrForm({ ...usrForm, role: e.target.value as 'dispatcher' | 'driver' })}
                    className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  >
                    <option value="driver">Repartidor</option>
                    <option value="dispatcher">Encargada</option>
                  </select>
                  {usrForm.role === 'driver' && (
                    <select
                      required
                      value={usrForm.driverId}
                      onChange={(e) => setUsrForm({ ...usrForm, driverId: e.target.value })}
                      className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    >
                      <option value="">Vincular repartidor...</option>
                      {drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} · {d.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <button
                  type="submit"
                  className="w-full py-1.5 rounded bg-slate-900 text-white text-xs font-semibold"
                >
                  Crear Usuario
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: DEPOT SETTINGS & AUDIT LOG ==================== */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-4 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">
              Punto de Partida (Almacén Central) y Parámetros
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Nombre del Almacén</label>
              <input
                value={depotForm.depot_name}
                onChange={(e) => setDepotForm({ ...depotForm, depot_name: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Dirección del Almacén</label>
              <input
                value={depotForm.depot_address}
                onChange={(e) => setDepotForm({ ...depotForm, depot_address: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded px-3 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Latitud</label>
                <input
                  value={depotForm.depot_lat}
                  onChange={(e) => setDepotForm({ ...depotForm, depot_lat: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-3 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Longitud</label>
                <input
                  value={depotForm.depot_lng}
                  onChange={(e) => setDepotForm({ ...depotForm, depot_lng: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-3 py-1.5 font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">País (ISO)</label>
                <input
                  value={depotForm.region_code}
                  onChange={(e) => setDepotForm({ ...depotForm, region_code: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Inicio Jornada</label>
                <input
                  type="time"
                  value={depotForm.work_start_time}
                  onChange={(e) => setDepotForm({ ...depotForm, work_start_time: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Min. Atención</label>
                <input
                  type="number"
                  value={depotForm.default_service_minutes}
                  onChange={(e) => setDepotForm({ ...depotForm, default_service_minutes: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded px-3 py-1.5"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-slate-900 text-white text-xs font-semibold"
            >
              <Save className="w-3.5 h-3.5" />
              Guardar Configuración
            </button>
          </form>

          {/* Audit Log */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-slate-600" />
              Bitácora de Auditoría de Operaciones
            </div>
            <div className="overflow-x-auto max-h-[380px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Fecha/Hora</th>
                    <th className="px-3 py-2">Usuario</th>
                    <th className="px-3 py-2">Acción</th>
                    <th className="px-3 py-2">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-3 py-1.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {log.created_at}
                      </td>
                      <td className="px-3 py-1.5 font-medium text-slate-800">{log.user_name}</td>
                      <td className="px-3 py-1.5 font-mono text-[11px] text-blue-700">{log.action}</td>
                      <td className="px-3 py-1.5 text-slate-600">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
