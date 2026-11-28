/// <reference types="google.maps" />
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import Supercluster, { type ClusterProperties } from 'supercluster';
import type { BBox, Feature, FeatureCollection, Point } from 'geojson';
import { decodePolyline } from '../lib/polyline';
import type { DeliveryRoute, Driver, GeocodeCandidate, MapClientPoint, RouteProposal } from '../types';

// ======================== SHARED MAP VIEWPORT & SUPERCLUSTER HOOKS ========================

function degreesPerPixel(zoomLevel: number): number {
  return 360 / (Math.pow(2, zoomLevel) * 256);
}

function useMapViewport(padding = 80) {
  const map = useMap();
  const [bbox, setBbox] = useState<BBox>([-180, -90, 180, 90]);
  const [zoom, setZoom] = useState(12);

  useEffect(() => {
    if (!map) return;
    const update = () => {
      const bounds = map.getBounds();
      const z = map.getZoom();
      if (!bounds || z === undefined) return;
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      const padDeg = degreesPerPixel(z) * padding;
      setBbox([
        sw.lng() - padDeg,
        Math.max(-90, sw.lat() - padDeg),
        ne.lng() + padDeg,
        Math.min(90, ne.lat() + padDeg),
      ]);
      setZoom(z);
    };
    const listener = map.addListener('idle', update);
    update();
    return () => listener.remove();
  }, [map, padding]);

  return { bbox, zoom };
}

// ======================== 1. GENERAL CLIENT SUPERCLUSTER MAP ========================

interface ClientClusterProps {
  points: MapClientPoint[];
  depot: { lat: number; lng: number; name: string };
  selectedClientId: number | null;
  onSelectClient: (client: MapClientPoint | null) => void;
  onCreateDispatch?: (client: MapClientPoint) => void;
}

export function ClientSuperclusterMap({
  points,
  depot,
  selectedClientId,
  onSelectClient,
  onCreateDispatch,
}: ClientClusterProps) {
  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      defaultCenter={{ lat: depot.lat, lng: depot.lng }}
      defaultZoom={12}
      gestureHandling="greedy"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      onClick={() => onSelectClient(null)}
      style={{ width: '100%', height: '100%' }}
    >
      <ClientClusterLayer
        points={points}
        depot={depot}
        selectedClientId={selectedClientId}
        onSelectClient={onSelectClient}
        onCreateDispatch={onCreateDispatch}
      />
    </GoogleMap>
  );
}

function ClientClusterLayer({
  points,
  depot,
  selectedClientId,
  onSelectClient,
  onCreateDispatch,
}: ClientClusterProps) {
  const map = useMap();
  const { bbox, zoom } = useMapViewport(80);
  const [activeMarker, setActiveMarker] = useState<{
    anchor: google.maps.marker.AdvancedMarkerElement;
    client: MapClientPoint;
  } | null>(null);

  const geojson = useMemo<FeatureCollection<Point, MapClientPoint>>(() => {
    return {
      type: 'FeatureCollection',
      features: points.map((p) => ({
        type: 'Feature',
        id: p.id,
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: p,
      })),
    };
  }, [points]);

  const clusterer = useMemo(() => {
    const sc = new Supercluster<MapClientPoint, ClusterProperties>({
      radius: 56,
      maxZoom: 16,
    });
    sc.load(geojson.features as Array<Feature<Point, MapClientPoint>>);
    return sc;
  }, [geojson]);

  const clusters = useMemo(() => {
    return clusterer.getClusters(bbox, Math.floor(zoom));
  }, [clusterer, bbox, zoom]);

  // Pan to externally selected client (e.g. from search list)
  useEffect(() => {
    if (!map || !selectedClientId) return;
    const target = points.find((p) => p.id === selectedClientId);
    if (target) {
      map.panTo({ lat: target.lat, lng: target.lng });
      if ((map.getZoom() || 12) < 15) {
        map.setZoom(15);
      }
    }
  }, [map, selectedClientId, points]);

  const selectedPoint = useMemo(
    () => points.find((p) => p.id === selectedClientId) || null,
    [points, selectedClientId]
  );

  return (
    <>
      {/* Depot marker */}
      <AdvancedMarker position={{ lat: depot.lat, lng: depot.lng }} title={depot.name} zIndex={50}>
        <div className="px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold shadow border border-white whitespace-nowrap">
          ALMACÉN
        </div>
      </AdvancedMarker>

      {clusters.map((feat) => {
        const [lng, lat] = feat.geometry.coordinates;
        const props = feat.properties as ClusterProperties & MapClientPoint;
        if (props.cluster) {
          const count = props.point_count;
          const size = count >= 100 ? 44 : count >= 20 ? 38 : 32;
          return (
            <AdvancedMarker
              key={`cluster-${props.cluster_id}`}
              position={{ lat, lng }}
              onClick={() => {
                if (!map) return;
                const expZoom = Math.min(17, clusterer.getClusterExpansionZoom(props.cluster_id));
                map.panTo({ lat, lng });
                map.setZoom(expZoom);
              }}
            >
              <div
                style={{ width: size, height: size }}
                className="rounded-full bg-slate-900/90 text-white border-2 border-white flex items-center justify-center text-xs font-semibold tabular-nums shadow-md cursor-pointer hover:scale-105 transition-transform"
              >
                {props.point_count_abbreviated}
              </div>
            </AdvancedMarker>
          );
        }

        const client = feat.properties as MapClientPoint;
        const isSelected = client.id === selectedClientId;
        const hasPending = client.pending_count > 0;
        const hasActive = client.active_count > 0;

        return (
          <ClientPinMarker
            key={`client-${client.id}`}
            client={client}
            isSelected={isSelected}
            hasPending={hasPending}
            hasActive={hasActive}
            onSelect={(anchor) => {
              onSelectClient(client);
              setActiveMarker({ anchor, client });
            }}
          />
        );
      })}

      {(activeMarker || selectedPoint) && (
        <InfoWindow
          anchor={activeMarker?.client.id === selectedPoint?.id ? activeMarker?.anchor : undefined}
          position={
            activeMarker?.client.id === selectedPoint?.id
              ? undefined
              : selectedPoint
                ? { lat: selectedPoint.lat, lng: selectedPoint.lng }
                : undefined
          }
          onCloseClick={() => {
            setActiveMarker(null);
            onSelectClient(null);
          }}
        >
          {(() => {
            const c = selectedPoint || activeMarker?.client;
            if (!c) return null;
            return (
              <div className="min-w-[220px] max-w-[270px] p-1 text-slate-900">
                <div className="text-[11px] font-mono text-slate-500">{c.code}</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">{c.name}</div>
                <div className="text-xs text-slate-600 mt-1">{c.address}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {c.district || 'Sin distrito'} · {c.opening_hours}
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">
                    {c.pending_count > 0
                      ? `${c.pending_count} despacho(s) pendiente(s)`
                      : c.active_count > 0
                        ? `${c.active_count} en ruta / asignado`
                        : 'Sin despachos hoy'}
                  </span>
                  {onCreateDispatch && (
                    <button
                      onClick={() => onCreateDispatch(c)}
                      className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                    >
                      + Despacho
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </InfoWindow>
      )}
    </>
  );
}

function ClientPinMarker({
  client,
  isSelected,
  hasPending,
  hasActive,
  onSelect,
}: {
  client: MapClientPoint;
  isSelected: boolean;
  hasPending: boolean;
  hasActive: boolean;
  onSelect: (anchor: google.maps.marker.AdvancedMarkerElement) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const bg = hasPending
    ? 'bg-amber-600 border-white'
    : hasActive
      ? 'bg-emerald-600 border-white'
      : 'bg-blue-700 border-white';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: client.lat, lng: client.lng }}
      title={`${client.code} - ${client.name}`}
      zIndex={isSelected ? 40 : hasPending ? 20 : 10}
      onClick={() => {
        if (marker) onSelect(marker);
      }}
    >
      <div
        className={`rounded-full border-2 shadow cursor-pointer transition-transform ${bg} ${
          isSelected ? 'w-5 h-5 ring-4 ring-blue-500/30 scale-125' : 'w-3.5 h-3.5 hover:scale-125'
        }`}
      />
    </AdvancedMarker>
  );
}

// ======================== 2. GEOLOCATION REVIEW & MANUAL PIN MAP ========================

interface GeolocationReviewMapProps {
  center: { lat: number; lng: number };
  candidates: GeocodeCandidate[];
  selectedCandidateIndex: number | null;
  manualPin: { lat: number; lng: number } | null;
  onSelectCandidate: (index: number) => void;
  onManualPinChange: (coords: { lat: number; lng: number }) => void;
}

export function GeolocationReviewMap({
  center,
  candidates,
  selectedCandidateIndex,
  manualPin,
  onSelectCandidate,
  onManualPinChange,
}: GeolocationReviewMapProps) {
  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      center={manualPin || (selectedCandidateIndex !== null && candidates[selectedCandidateIndex] ? { lat: candidates[selectedCandidateIndex].lat, lng: candidates[selectedCandidateIndex].lng } : center)}
      defaultZoom={15}
      gestureHandling="greedy"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      onClick={(ev) => {
        if (ev.detail.latLng) {
          onManualPinChange({ lat: ev.detail.latLng.lat, lng: ev.detail.latLng.lng });
        }
      }}
      style={{ width: '100%', height: '100%' }}
    >
      {candidates.map((cand, idx) => {
        const letter = String.fromCharCode(65 + idx);
        const isSelected = selectedCandidateIndex === idx && !manualPin;
        return (
          <AdvancedMarker
            key={`${cand.placeId}-${idx}`}
            position={{ lat: cand.lat, lng: cand.lng }}
            title={`${letter}: ${cand.displayName}`}
            zIndex={isSelected ? 30 : 10}
            onClick={() => onSelectCandidate(idx)}
          >
            <div
              className={`w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-xs font-bold shadow cursor-pointer ${
                isSelected ? 'bg-blue-700 text-white scale-110' : 'bg-slate-700 text-white'
              }`}
            >
              {letter}
            </div>
          </AdvancedMarker>
        );
      })}

      {manualPin && (
        <AdvancedMarker
          position={manualPin}
          draggable
          zIndex={40}
          onDragEnd={(e) => {
            if (e.latLng) {
              onManualPinChange({ lat: e.latLng.lat(), lng: e.latLng.lng() });
            }
          }}
          title="Ubicación manual"
        >
          <div className="px-2 py-1 rounded-full bg-emerald-700 text-white text-xs font-bold border-2 border-white shadow-md">
            PIN MANUAL
          </div>
        </AdvancedMarker>
      )}
    </GoogleMap>
  );
}

// ======================== 3. ROUTES & LIVE FLEET MAP ========================

interface RoutesMapRouteItem {
  id: string | number;
  name: string;
  color: string;
  encodedPolyline: string;
  originLat: number;
  originLng: number;
  stops: Array<{
    id: number | string;
    stopOrder: number;
    clientName: string;
    clientCode: string;
    address: string;
    lat: number;
    lng: number;
    status?: string;
    etaTime?: string;
  }>;
}

interface RoutesMapProps {
  depot: { lat: number; lng: number; name: string };
  routes: RoutesMapRouteItem[];
  highlightedRouteId?: string | number | null;
  liveDrivers?: Driver[];
  extraPendingPoints?: Array<{ id: number; name: string; lat: number; lng: number }>;
}

export function RoutesMap({
  depot,
  routes,
  highlightedRouteId,
  liveDrivers = [],
  extraPendingPoints = [],
}: RoutesMapProps) {
  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      defaultCenter={{ lat: depot.lat, lng: depot.lng }}
      defaultZoom={12}
      gestureHandling="greedy"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: '100%' }}
    >
      <RoutesMapOverlay
        depot={depot}
        routes={routes}
        highlightedRouteId={highlightedRouteId}
        liveDrivers={liveDrivers}
        extraPendingPoints={extraPendingPoints}
      />
    </GoogleMap>
  );
}

function RoutesMapOverlay({
  depot,
  routes,
  highlightedRouteId,
  liveDrivers = [],
  extraPendingPoints = [],
}: RoutesMapProps) {
  const map = useMap();
  const [selectedStop, setSelectedStop] = useState<{
    lat: number;
    lng: number;
    title: string;
    subtitle: string;
  } | null>(null);

  // Render Google Maps Polylines imperatively with proper cleanup
  useEffect(() => {
    if (!map) return;
    const polylines: google.maps.Polyline[] = [];
    const bounds = new google.maps.LatLngBounds();
    let hasBounds = false;

    bounds.extend({ lat: depot.lat, lng: depot.lng });

    routes.forEach((route) => {
      const isHighlighted = !highlightedRouteId || highlightedRouteId === route.id;
      let path = decodePolyline(route.encodedPolyline);
      if (path.length === 0 && route.stops.length > 0) {
        path = [
          { lat: route.originLat, lng: route.originLng },
          ...route.stops.map((s) => ({ lat: s.lat, lng: s.lng })),
        ];
      }
      path.forEach((pt) => {
        bounds.extend(pt);
        hasBounds = true;
      });
      route.stops.forEach((s) => {
        bounds.extend({ lat: s.lat, lng: s.lng });
        hasBounds = true;
      });

      if (path.length >= 2) {
        const poly = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: route.color || '#1D4ED8',
          strokeOpacity: isHighlighted ? 0.92 : 0.25,
          strokeWeight: isHighlighted ? 5 : 3,
          zIndex: isHighlighted ? 20 : 5,
          map,
        });
        polylines.push(poly);
      }
    });

    if (hasBounds) {
      map.fitBounds(bounds, 48);
    }

    return () => {
      polylines.forEach((p) => p.setMap(null));
    };
  }, [map, routes, highlightedRouteId, depot.lat, depot.lng]);

  const handleSelectStop = useCallback(
    (s: RoutesMapRouteItem['stops'][0], routeName: string) => {
      setSelectedStop({
        lat: s.lat,
        lng: s.lng,
        title: `#${s.stopOrder} · ${s.clientName}`,
        subtitle: `${routeName} · ${s.address}${s.etaTime ? ` · ETA ${s.etaTime}` : ''}`,
      });
    },
    []
  );

  return (
    <>
      <AdvancedMarker position={{ lat: depot.lat, lng: depot.lng }} title={depot.name} zIndex={60}>
        <div className="px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold border border-white shadow">
          ALMACÉN
        </div>
      </AdvancedMarker>

      {routes.map((route) => {
        const isHighlighted = !highlightedRouteId || highlightedRouteId === route.id;
        return route.stops.map((s) => {
          const isDelivered = s.status === 'entregado';
          const isFailed = s.status === 'no_entregado';
          return (
            <AdvancedMarker
              key={`${route.id}-${s.id}`}
              position={{ lat: s.lat, lng: s.lng }}
              zIndex={isHighlighted ? 40 : 15}
              onClick={() => handleSelectStop(s, route.name)}
            >
              <div
                style={{
                  backgroundColor: isDelivered ? '#15803D' : isFailed ? '#B91C1C' : route.color,
                  opacity: isHighlighted ? 1 : 0.45,
                }}
                className="w-6 h-6 rounded-full border-2 border-white text-white text-[11px] font-bold flex items-center justify-center shadow cursor-pointer tabular-nums"
              >
                {s.stopOrder}
              </div>
            </AdvancedMarker>
          );
        });
      })}

      {extraPendingPoints.map((pt) => (
        <AdvancedMarker key={`pending-${pt.id}`} position={{ lat: pt.lat, lng: pt.lng }} zIndex={35}>
          <div className="w-4 h-4 rounded-sm rotate-45 bg-amber-500 border-2 border-white shadow" title={pt.name} />
        </AdvancedMarker>
      ))}

      {liveDrivers
        .filter((d) => d.last_lat !== null && d.last_lng !== null)
        .map((d) => (
          <AdvancedMarker
            key={`drv-${d.id}`}
            position={{ lat: d.last_lat!, lng: d.last_lng! }}
            zIndex={70}
            title={`${d.name} (${d.plate || ''})`}
          >
            <div className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-semibold border-2 border-white shadow whitespace-nowrap">
              {d.code}
            </div>
          </AdvancedMarker>
        ))}

      {selectedStop && (
        <InfoWindow position={{ lat: selectedStop.lat, lng: selectedStop.lng }} onCloseClick={() => setSelectedStop(null)}>
          <div className="p-1 text-slate-900 max-w-[240px]">
            <div className="text-xs font-semibold">{selectedStop.title}</div>
            <div className="text-[11px] text-slate-600 mt-0.5">{selectedStop.subtitle}</div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function mapDeliveryRoutesToRender(routes: DeliveryRoute[]): RoutesMapRouteItem[] {
  return routes.map((r) => ({
    id: r.id,
    name: `${r.code} (${r.driver_name || 'Sin asignar'})`,
    color: r.color || '#1D4ED8',
    encodedPolyline: r.encoded_polyline || '',
    originLat: r.origin_lat,
    originLng: r.origin_lng,
    stops: (r.stops || []).map((s) => ({
      id: s.id,
      stopOrder: s.stop_order,
      clientName: s.client_name,
      clientCode: s.client_code,
      address: s.client_address,
      lat: s.lat,
      lng: s.lng,
      status: s.status,
      etaTime: s.eta_time,
    })),
  }));
}

export function mapProposalsToRender(proposals: RouteProposal[]): RoutesMapRouteItem[] {
  return proposals.map((p) => ({
    id: p.tempId,
    name: `${p.name} (${p.driverName})`,
    color: p.color,
    encodedPolyline: p.encodedPolyline,
    originLat: p.originLat,
    originLng: p.originLng,
    stops: p.stops.map((s) => ({
      id: s.dispatchId,
      stopOrder: s.stopOrder,
      clientName: s.clientName,
      clientCode: s.clientCode,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      etaTime: s.etaTime,
    })),
  }));
}
