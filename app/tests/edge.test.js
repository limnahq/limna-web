import { nearestOnEdge, snapEntrance, keepOnEdge, ENTRANCE_SNAP_M } from '../js/edge.js';
import { DEFAULT_CONFIG } from '../js/defaults.js';

const near = (a, b, m, what) => {
  // metres between two [lat, lon] points, flat
  const dy = (a[0] - b[0]) * 111195;
  const dx = (a[1] - b[1]) * 111195 * Math.cos((a[0] * Math.PI) / 180);
  const d = Math.hypot(dx, dy);
  if (d > m) throw new Error(`${what}: ${d.toFixed(2)} m off (${a} vs ${b})`);
};

// A square field about 100 x 100 m.
const SQ = [[55.0, 13.0], [55.0, 13.0015693], [55.0008993, 13.0015693], [55.0008993, 13.0]];

export const a_tap_inside_the_field_moves_out_to_the_nearest_edge = () => {
  const hit = nearestOnEdge([55.0001, 13.0008], SQ); // ~11 m in from the south side
  near(hit.point, [55.0, 13.0008], 0.5, 'south edge');
  if (hit.side !== 0) throw new Error(`side ${hit.side}`);
  if (Math.abs(hit.distanceM - 11.1) > 0.5) throw new Error(`distance ${hit.distanceM}`);
};

export const a_tap_outside_the_field_moves_in_to_the_edge = () => {
  const hit = nearestOnEdge([55.0004, 12.9997], SQ); // ~19 m west of the west side
  near(hit.point, [55.0004, 13.0], 0.5, 'west edge');
  if (hit.side !== 3) throw new Error(`side ${hit.side}`);
};

export const a_tap_past_a_corner_lands_on_the_corner = () => {
  const hit = nearestOnEdge([54.9998, 12.9997], SQ);
  near(hit.point, SQ[0], 0.5, 'corner');
};

export const a_closed_ring_gives_the_same_answer = () => {
  const a = nearestOnEdge([55.0004, 12.9997], SQ);
  const b = nearestOnEdge([55.0004, 12.9997], [...SQ, SQ[0]]);
  near(a.point, b.point, 0.01, 'closed ring');
};

export const the_nearest_field_wins_and_far_taps_are_refused = () => {
  const fields = DEFAULT_CONFIG.fields;
  const corner = fields[1].polygon[0]; // Dammskiftet
  const hit = snapEntrance([corner[0] + 0.0001, corner[1] + 0.0003], fields);
  if (!hit || hit.fieldId !== fields[1].id) throw new Error(`picked ${hit?.fieldId}`);
  if (hit.distanceM > ENTRANCE_SNAP_M) throw new Error('too far');
  if (snapEntrance([55.70, 13.40], fields) !== null) throw new Error('a tap kilometres away must be refused');
};

export const an_entrance_follows_its_side_when_the_field_is_redrawn = () => {
  const hit = nearestOnEdge([55.0001, 13.0008], SQ);
  const moved = SQ.map(([lat, lon]) => [lat + 0.0001, lon]); // field moved ~11 m north
  const kept = keepOnEdge({ id: 'e1', ...hit }, moved);
  near(kept.point, [55.0001, 13.0008], 0.5, 'kept on the moved south side');
  // A side that no longer exists: falls back to the nearest edge.
  const tri = SQ.slice(0, 3);
  const fallback = keepOnEdge({ id: 'e2', point: SQ[3], side: 3, t: 0.5 }, tri);
  if (fallback.side > 2) throw new Error(`side ${fallback.side}`);
};
