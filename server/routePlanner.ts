export interface ClusterableDispatch {
  dispatchId: number;
  clientId: number;
  clientName: string;
  district: string;
  lat: number;
  lng: number;
  packages: number;
  weightKg: number;
  serviceMinutes: number;
}

export interface FleetTarget {
  driverId: number;
  driverName: string;
  vehicleId: number;
  vehicleLabel: string;
  capacityKg: number;
  capacityPackages: number;
  maxStops: number;
}

export interface SpatialCluster {
  clusterIndex: number;
  target: FleetTarget;
  dispatches: ClusterableDispatch[];
  centroidLat: number;
  centroidLng: number;
  totalWeightKg: number;
  totalPackages: number;
  dominantZone: string;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Balanced geographic clustering (K-Means + capacity/workload equilibration)
 * Groups nearby dispatches regardless of administrative district boundaries.
 */
export function clusterDispatchesGeographically(
  dispatches: ClusterableDispatch[],
  fleet: FleetTarget[],
  depot: { lat: number; lng: number }
): SpatialCluster[] {
  if (dispatches.length === 0 || fleet.length === 0) return [];

  const k = Math.min(fleet.length, dispatches.length);
  const activeFleet = fleet.slice(0, k);

  // Initialize centroids using polar angle sweep from depot for clean spatial separation
  const sortedByAngle = [...dispatches].sort((a, b) => {
    const angA = Math.atan2(a.lat - depot.lat, a.lng - depot.lng);
    const angB = Math.atan2(b.lat - depot.lat, b.lng - depot.lng);
    return angA - angB;
  });

  const centroids: Array<{ lat: number; lng: number }> = [];
  for (let i = 0; i < k; i++) {
    const sampleIdx = Math.min(
      sortedByAngle.length - 1,
      Math.floor(((i + 0.5) * sortedByAngle.length) / k)
    );
    centroids.push({
      lat: sortedByAngle[sampleIdx].lat,
      lng: sortedByAngle[sampleIdx].lng,
    });
  }

  let assignments = new Array<number>(dispatches.length).fill(0);
  const idealCount = Math.ceil(dispatches.length / k);

  // Run K-Means iterations with soft capacity & workload balancing penalty
  for (let iter = 0; iter < 15; iter++) {
    const clusterCounts = new Array<number>(k).fill(0);
    const clusterWeights = new Array<number>(k).fill(0);
    const clusterPkgs = new Array<number>(k).fill(0);
    const nextAssignments = new Array<number>(dispatches.length).fill(0);

    // Assign farthest points first or standard order
    for (let i = 0; i < dispatches.length; i++) {
      const d = dispatches[i];
      let bestC = 0;
      let bestCost = Infinity;

      for (let c = 0; c < k; c++) {
        const dist = haversineKm(d.lat, d.lng, centroids[c].lat, centroids[c].lng);
        const capTarget = activeFleet[c];
        const overStops = Math.max(0, clusterCounts[c] - idealCount);
        const weightRatio = (clusterWeights[c] + d.weightKg) / Math.max(1, capTarget.capacityKg);
        const pkgRatio = (clusterPkgs[c] + d.packages) / Math.max(1, capTarget.capacityPackages);
        const capPenalty =
          (weightRatio > 1 ? (weightRatio - 1) * 18 : 0) +
          (pkgRatio > 1 ? (pkgRatio - 1) * 15 : 0) +
          (clusterCounts[c] >= capTarget.maxStops ? 25 : 0) +
          overStops * 0.85;

        const cost = dist + capPenalty;
        if (cost < bestCost) {
          bestCost = cost;
          bestC = c;
        }
      }

      nextAssignments[i] = bestC;
      clusterCounts[bestC]++;
      clusterWeights[bestC] += d.weightKg;
      clusterPkgs[bestC] += d.packages;
    }

    assignments = nextAssignments;

    // Update centroids
    for (let c = 0; c < k; c++) {
      let sumLat = 0;
      let sumLng = 0;
      let cnt = 0;
      for (let i = 0; i < dispatches.length; i++) {
        if (assignments[i] === c) {
          sumLat += dispatches[i].lat;
          sumLng += dispatches[i].lng;
          cnt++;
        }
      }
      if (cnt > 0) {
        centroids[c] = { lat: sumLat / cnt, lng: sumLng / cnt };
      }
    }
  }

  const clusters: SpatialCluster[] = activeFleet.map((target, idx) => ({
    clusterIndex: idx,
    target,
    dispatches: [],
    centroidLat: centroids[idx].lat,
    centroidLng: centroids[idx].lng,
    totalWeightKg: 0,
    totalPackages: 0,
    dominantZone: '',
  }));

  for (let i = 0; i < dispatches.length; i++) {
    const c = clusters[assignments[i]];
    const d = dispatches[i];
    c.dispatches.push(d);
    c.totalWeightKg += d.weightKg;
    c.totalPackages += d.packages;
  }

  // Compute dominant district label for each cluster
  for (const c of clusters) {
    if (c.dispatches.length > 0) {
      const counts = new Map<string, number>();
      let sumLat = 0;
      let sumLng = 0;
      for (const d of c.dispatches) {
        sumLat += d.lat;
        sumLng += d.lng;
        const label = d.district || 'Zona General';
        counts.set(label, (counts.get(label) || 0) + 1);
      }
      c.centroidLat = sumLat / c.dispatches.length;
      c.centroidLng = sumLng / c.dispatches.length;
      const topDistricts = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map((x) => x[0]);
      c.dominantZone = topDistricts.join(' / ');
    }
  }

  return clusters.filter((c) => c.dispatches.length > 0);
}

/**
 * Evaluates inserting a pending dispatch into existing routes
 * by finding the minimum-detour insertion position among route stops.
 */
export function evaluateRouteInsertion(
  candidate: { lat: number; lng: number; serviceMinutes: number },
  origin: { lat: number; lng: number },
  stops: Array<{ lat: number; lng: number }>,
  returnToDepot: boolean
): {
  bestInsertIndex: number;
  addedKm: number;
  addedMinutes: number;
  nearestStopKm: number;
} {
  if (stops.length === 0) {
    const leg = haversineKm(origin.lat, origin.lng, candidate.lat, candidate.lng) * 1.32;
    const totalAddedKm = returnToDepot ? leg * 2 : leg;
    return {
      bestInsertIndex: 0,
      addedKm: Number(totalAddedKm.toFixed(2)),
      addedMinutes: Math.round((totalAddedKm / 25) * 60 + candidate.serviceMinutes),
      nearestStopKm: Number(leg.toFixed(2)),
    };
  }

  const chain: Array<{ lat: number; lng: number }> = [origin, ...stops];
  if (returnToDepot) {
    chain.push(origin);
  }

  let bestDetourKm = Infinity;
  let bestIdx = stops.length;

  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i];
    const b = chain[i + 1];
    const direct = haversineKm(a.lat, a.lng, b.lat, b.lng);
    const via =
      haversineKm(a.lat, a.lng, candidate.lat, candidate.lng) +
      haversineKm(candidate.lat, candidate.lng, b.lat, b.lng);
    const detour = Math.max(0, (via - direct) * 1.32);
    if (detour < bestDetourKm) {
      bestDetourKm = detour;
      bestIdx = i; // insert before stop i
    }
  }

  // If open-ended route, also check appending at end
  if (!returnToDepot) {
    const last = stops[stops.length - 1];
    const appendDist = haversineKm(last.lat, last.lng, candidate.lat, candidate.lng) * 1.32;
    if (appendDist < bestDetourKm) {
      bestDetourKm = appendDist;
      bestIdx = stops.length;
    }
  }

  let minStopKm = Infinity;
  for (const s of stops) {
    const dist = haversineKm(s.lat, s.lng, candidate.lat, candidate.lng);
    if (dist < minStopKm) minStopKm = dist;
  }

  return {
    bestInsertIndex: Math.min(bestIdx, stops.length),
    addedKm: Number(bestDetourKm.toFixed(2)),
    addedMinutes: Math.round((bestDetourKm / 25) * 60 + candidate.serviceMinutes),
    nearestStopKm: Number(minStopKm.toFixed(2)),
  };
}
