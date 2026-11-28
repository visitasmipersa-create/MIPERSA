export type UserRole = 'dispatcher' | 'driver';

export interface User {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  driver_id: number | null;
  driver_name?: string | null;
  active?: number;
  created_at?: string;
}

export interface GeocodeCandidate {
  source: 'geocoding' | 'places_name_address' | 'places_name_bias';
  placeId: string;
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  granularity: string;
  types: string[];
  matchScore: number;
  matchReasons: string[];
}

export type GeocodeStatus =
  | 'pending'
  | 'high_confidence'
  | 'partial_match'
  | 'not_found'
  | 'validated';

export interface Client {
  id: number;
  code: string;
  name: string;
  address: string;
  district: string;
  zone: string;
  phone: string;
  contact_name: string;
  opening_hours: string;
  service_minutes: number;
  notes: string;
  lat: number | null;
  lng: number | null;
  place_id: string | null;
  formatted_address: string | null;
  matched_place_name: string | null;
  geocode_status: GeocodeStatus;
  confidence_score: number;
  geocode_method: string;
  geocode_candidates: string;
  is_duplicate: number;
  duplicate_of_code: string;
  validated_by: string;
  validated_at: string | null;
  pending_dispatches?: number;
  active_dispatches?: number;
}

export interface ClientStats {
  total: number;
  validated: number;
  highConfidence: number;
  partialMatch: number;
  notFound: number;
  pending: number;
  issues: number;
}

export interface MapClientPoint {
  id: number;
  code: string;
  name: string;
  address: string;
  district: string;
  zone: string;
  phone: string;
  opening_hours: string;
  lat: number;
  lng: number;
  geocode_status: GeocodeStatus;
  confidence_score: number;
  formatted_address: string | null;
  pending_count: number;
  active_count: number;
}

export type DispatchStatus =
  | 'pendiente_asignacion'
  | 'asignado'
  | 'en_ruta'
  | 'entregado'
  | 'no_entregado'
  | 'reprogramado';

export interface Dispatch {
  id: number;
  batch_date: string;
  order_code: string;
  client_id: number | null;
  raw_client_code: string;
  raw_client_name: string;
  raw_address: string;
  raw_district: string;
  packages: number;
  weight_kg: number;
  priority: 'normal' | 'alta' | 'urgente';
  time_window: string;
  status: DispatchStatus;
  route_id: number | null;
  driver_id: number | null;
  incident_reason: string;
  delivery_notes: string;
  delivered_at: string | null;
  client_code?: string;
  client_name?: string;
  client_address?: string;
  client_district?: string;
  client_zone?: string;
  lat?: number | null;
  lng?: number | null;
  geocode_status?: GeocodeStatus;
  confidence_score?: number;
  formatted_address?: string | null;
  geocode_method?: string;
  geocode_candidates?: string;
  opening_hours?: string;
  service_minutes?: number;
  driver_name?: string | null;
  route_code?: string | null;
  route_color?: string | null;
}

export interface Vehicle {
  id: number;
  plate: string;
  label: string;
  type: string;
  capacity_kg: number;
  capacity_packages: number;
  max_stops: number;
  active: number;
}

export interface Driver {
  id: number;
  code: string;
  name: string;
  phone: string;
  license: string;
  status: 'available' | 'on_route' | 'off_duty';
  vehicle_id: number | null;
  plate?: string;
  vehicle_label?: string;
  vehicle_type?: string;
  capacity_kg?: number;
  capacity_packages?: number;
  max_stops?: number;
  active_routes?: number;
  last_lat: number | null;
  last_lng: number | null;
  last_gps_at: string | null;
  gps_sharing: number;
}

export interface RouteStop {
  id: number;
  route_id: number;
  dispatch_id: number;
  client_id: number;
  stop_order: number;
  lat: number;
  lng: number;
  distance_from_prev_meters: number;
  duration_from_prev_sec: number;
  eta_time: string;
  service_minutes: number;
  status: 'pendiente' | 'en_camino' | 'entregado' | 'no_entregado' | 'reprogramado';
  actual_arrival_at: string | null;
  notes: string;
  client_code: string;
  client_name: string;
  client_address: string;
  client_district: string;
  client_phone: string;
  opening_hours: string;
  order_code: string;
  packages: number;
  weight_kg: number;
  priority: string;
  time_window: string;
  incident_reason: string;
  delivery_notes: string;
}

export interface DeliveryRoute {
  id: number;
  code: string;
  route_date: string;
  name: string;
  zone_label: string;
  driver_id: number | null;
  vehicle_id: number | null;
  status: 'borrador' | 'asignada' | 'en_curso' | 'completada';
  color: string;
  origin_lat: number;
  origin_lng: number;
  origin_address: string;
  return_to_depot: number;
  total_distance_meters: number;
  estimated_duration_sec: number;
  actual_duration_sec: number | null;
  encoded_polyline: string;
  start_time: string;
  estimated_finish_time: string;
  started_at: string | null;
  completed_at: string | null;
  created_by: string;
  driver_name: string | null;
  driver_phone?: string;
  driver_lat?: number | null;
  driver_lng?: number | null;
  vehicle_plate: string | null;
  vehicle_label: string | null;
  capacity_kg?: number;
  capacity_packages?: number;
  totalPackages: number;
  totalWeightKg: number;
  stops: RouteStop[];
}

export interface RouteProposal {
  tempId: string;
  name: string;
  zoneLabel: string;
  color: string;
  driverId: number;
  driverName: string;
  vehicleId: number;
  vehicleLabel: string;
  capacityKg: number;
  capacityPackages: number;
  totalWeightKg: number;
  totalPackages: number;
  originLat: number;
  originLng: number;
  originAddress: string;
  returnToDepot: boolean;
  totalDistanceMeters: number;
  drivingDurationSec: number;
  estimatedDurationSec: number;
  encodedPolyline: string;
  startTime: string;
  estimatedFinishTime: string;
  usedFallback: boolean;
  stops: Array<{
    stopOrder: number;
    dispatchId: number;
    orderCode: string;
    clientId: number;
    clientCode: string;
    clientName: string;
    address: string;
    district: string;
    lat: number;
    lng: number;
    packages: number;
    weightKg: number;
    timeWindow: string;
    serviceMinutes: number;
    distanceFromPrevMeters: number;
    durationFromPrevSec: number;
    etaTime: string;
  }>;
}

export interface AuditLog {
  id: number;
  user_name: string;
  user_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  created_at: string;
}

export interface AppSettings {
  depot_name: string;
  depot_address: string;
  depot_lat: string;
  depot_lng: string;
  region_code: string;
  language_code: string;
  default_service_minutes: string;
  work_start_time: string;
}
