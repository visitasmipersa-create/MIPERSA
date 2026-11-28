import * as XLSX from 'xlsx';

function normalizeKey(k: string): string {
  return k
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function pickField(row: Record<string, unknown>, aliases: string[]): string {
  const keys = Object.keys(row);
  for (const alias of aliases) {
    const found = keys.find((k) => normalizeKey(k) === alias);
    if (found !== undefined && row[found] !== undefined && row[found] !== null) {
      return String(row[found]).trim();
    }
  }
  return '';
}

function pickNumber(row: Record<string, unknown>, aliases: string[]): number | null {
  const raw = pickField(row, aliases);
  if (!raw) return null;
  const num = Number(raw.replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

export interface ParsedClientRow {
  code: string;
  name: string;
  address: string;
  district: string;
  zone: string;
  phone: string;
  contact_name: string;
  opening_hours: string;
  service_minutes: number;
  lat: number | null;
  lng: number | null;
}

export async function parseClientsExcel(file: File): Promise<ParsedClientRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  return json.map((row) => ({
    code: pickField(row, ['codigo', 'codigocliente', 'code', 'idcliente', 'ruc']),
    name: pickField(row, ['nombre', 'razonsocial', 'cliente', 'nombrecomercial', 'name', 'establecimiento']),
    address: pickField(row, ['direccion', 'address', 'domicilio', 'calle']),
    district: pickField(row, ['distrito', 'district', 'ciudad', 'localidad']),
    zone: pickField(row, ['zona', 'zone', 'sector']),
    phone: pickField(row, ['telefono', 'celular', 'phone', 'contacto']),
    contact_name: pickField(row, ['personacontacto', 'contactname', 'responsable']),
    opening_hours: pickField(row, ['horario', 'horarioatencion', 'openinghours']) || '08:00-18:00',
    service_minutes: pickNumber(row, ['tiempoatencion', 'serviceminutes', 'minutos']) || 12,
    lat: pickNumber(row, ['lat', 'latitud', 'latitude']),
    lng: pickNumber(row, ['lng', 'lon', 'longitud', 'longitude']),
  }));
}

export interface ParsedDispatchRow {
  orderCode: string;
  clientCode: string;
  clientName: string;
  address: string;
  district: string;
  packages: number;
  weightKg: number;
  priority: string;
  timeWindow: string;
}

export async function parseDispatchesExcel(file: File): Promise<ParsedDispatchRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  return json.map((row) => ({
    orderCode: pickField(row, ['pedido', 'npedido', 'numeropedido', 'ordercode', 'guia', 'despacho']),
    clientCode: pickField(row, ['codigocliente', 'codigo', 'clientcode', 'idcliente']),
    clientName: pickField(row, ['cliente', 'nombre', 'razonsocial', 'nombrecliente', 'clientname']),
    address: pickField(row, ['direccion', 'address']),
    district: pickField(row, ['distrito', 'district']),
    packages: pickNumber(row, ['bultos', 'cajas', 'paquetes', 'packages', 'cantidad']) || 1,
    weightKg: pickNumber(row, ['peso', 'pesokg', 'weight', 'weightkg', 'kg']) || 15,
    priority: pickField(row, ['prioridad', 'priority']) || 'normal',
    timeWindow: pickField(row, ['ventana', 'ventanahoraria', 'horario', 'timewindow']) || '08:00-18:00',
  }));
}

export function downloadClientsTemplate(): void {
  const sample = [
    {
      Codigo: 'CLI-1001',
      Nombre: 'Distribuidora Los Próceres SAC',
      Direccion: 'Av. Los Próceres 450',
      Distrito: 'Santiago de Surco',
      Zona: 'Sur',
      Telefono: '987654321',
      PersonaContacto: 'Ana Torres',
      Horario: '08:00-18:00',
      TiempoAtencionMin: 15,
    },
    {
      Codigo: 'CLI-1002',
      Nombre: 'Minimarket Larco Express',
      Direccion: 'Av. José Larco 745',
      Distrito: 'Miraflores',
      Zona: 'Centro-Sur',
      Telefono: '981223344',
      PersonaContacto: 'Carlos Ruiz',
      Horario: '08:30-19:30',
      TiempoAtencionMin: 12,
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Clientes');
  XLSX.writeFile(wb, 'plantilla_maestro_clientes.xlsx');
}

export function downloadDispatchesTemplate(): void {
  const sample = [
    {
      Pedido: 'PED-2026-001',
      CodigoCliente: 'CLI-0001',
      NombreCliente: 'Distribuidora ABC',
      Bultos: 8,
      PesoKg: 64,
      Prioridad: 'alta',
      VentanaHoraria: '08:00-13:00',
    },
    {
      Pedido: 'PED-2026-002',
      CodigoCliente: 'CLI-0005',
      NombreCliente: 'Market Larco Miraflores',
      Bultos: 5,
      PesoKg: 35,
      Prioridad: 'normal',
      VentanaHoraria: '09:00-17:00',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Despachos');
  XLSX.writeFile(wb, 'plantilla_despachos_pendientes.xlsx');
}

export function exportWorkbook(
  filename: string,
  sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>
): void {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows.length > 0 ? s.rows : [{ SinDatos: 'Sin registros' }]);
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}
