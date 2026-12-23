// Field entrances sit on the field's boundary.
//
// An entrance (infart) is where the tractor or the irrigation reel gets into
// the field, so it can be neither out in the road nor in the middle of the
// crop. Wherever the farmer taps, the point is moved to the nearest spot on
// the nearest field's edge. A tap too far from any field is refused, since it
// most likely was meant for something else.
//
// Pure functions on [lat, lon] points and polygons (the shape fields are
// stored in), so they can be tested without a map. Distances use a flat
// projection around the point: at farm scale far below a metre off.

const R = 6371008.8;
const RAD = Math.PI / 180;

/** How far from an edge a tap may land and still count as an entrance on it, in metres. */
export const ENTRANCE_SNAP_M = 60;

function flat(lat0, lon0) {
  const k = Math.cos(lat0 * RAD);
  return {
    toXY: ([lat, lon]) => [(lon - lon0) * RAD * R * k, (lat - lat0) * RAD * R],
    toLatLon: ([x, y]) => [lat0 + y / (RAD * R), lon0 + x / (RAD * R * k)],
  };
}

/** The ring's corners without a repeated closing corner. */
const openRing = (ring) => {
  if (ring.length > 1) {
    const [a, b] = [ring[0], ring[ring.length - 1]];
    if (a[0] === b[0] && a[1] === b[1]) return ring.slice(0, -1);
  }
  return ring;
};

/**
 * The nearest point on a polygon's edge.
 * Returns { point: [lat, lon], side, t, distanceM }:
 *   side      index of the side, from corner `side` to the next one
 *   t         0–1, how far along that side
 *   distanceM how far the given point was from the edge
 * or null for a polygon with fewer than two corners.
 */
export function nearestOnEdge(point, polygon) {
  const ring = openRing(polygon || []);
  if (ring.length < 2) return null;
  const pr = flat(point[0], point[1]);
  const pts = ring.map(pr.toXY);
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (ring.length === 2 && i === 1) break; // a single line, not a closed shape
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    // The point itself is at the origin of the projection.
    const t = len2 ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / len2)) : 0;
    const x = a[0] + t * dx;
    const y = a[1] + t * dy;
    const d = Math.hypot(x, y);
    if (!best || d < best.distanceM) best = { side: i, t, distanceM: d, xy: [x, y] };
  }
  return { point: pr.toLatLon(best.xy), side: best.side, t: best.t, distanceM: best.distanceM };
}

/**
 * Where an entrance tapped at `point` goes: on the edge of the nearest field.
 * Returns { fieldId, point, side, t, distanceM }, or null if no field edge is
 * within `maxM` metres.
 */
export function snapEntrance(point, fields, maxM = ENTRANCE_SNAP_M) {
  let best = null;
  for (const f of fields || []) {
    const hit = nearestOnEdge(point, f.polygon);
    if (hit && hit.distanceM <= maxM && (!best || hit.distanceM < best.distanceM)) best = { fieldId: f.id, ...hit };
  }
  return best;
}

/**
 * An entrance stored with its side and t is put back on its field's edge after the
 * field has been redrawn, so it never ends up off the boundary. If the field has
 * changed so much that the side is gone, the nearest point on the new edge is used.
 */
export function keepOnEdge(entrance, polygon) {
  const ring = openRing(polygon || []);
  if (ring.length < 2) return null;
  const { side, t } = entrance;
  if (Number.isInteger(side) && side < ring.length && Number.isFinite(t)) {
    const a = ring[side];
    const b = ring[(side + 1) % ring.length];
    const pr = flat(a[0], a[1]);
    const [ax, ay] = pr.toXY(a);
    const [bx, by] = pr.toXY(b);
    return { ...entrance, point: pr.toLatLon([ax + t * (bx - ax), ay + t * (by - ay)]) };
  }
  const hit = nearestOnEdge(entrance.point, polygon);
  return hit ? { ...entrance, point: hit.point, side: hit.side, t: hit.t } : null;
}
