// The link to LIMNA's API (api/ in this repo): the buoy's real readings and the
// farm's irrigation log on a server instead of only in this browser.
//
// Everything here is optional. When no API answers, the app works exactly as the
// demo always has: readings from the simulator, the log in the browser.
//
// Address: http://localhost:8000 when the app itself runs on localhost and
// https://api.limna.se on limna.se. Settings can change it; the choice is kept in
// this browser.
//
// An account (e-mail and password, made by us) opens one farm and the buoys
// linked to it: log in under Settings. Without a login the app is the demo, with
// simulated readings and everything kept in this browser. The old shared key
// still works for us and is sent the same way when there is no login.

import { EMBEDDED } from './util.js';

const URL_KEY = 'limna.api.url';
const KEY_KEY = 'limna.api.key';
const SESSION_KEY = 'limna.api.session';   // { token, email, farmId, buoys }
const TIMEOUT_MS = 5000;
const SLOW_MS = 30000;         // calls where the server sends an e-mail or gathers a lot

// The version of ../villkor.html shown next to the box. Must be the same as TERMS_VERSION
// in limna-server (api/limna_api/auth.py) and the date on the page.
export const TERMS_VERSION = '2026-12-24';
const BUOY_EVERY_MS = 60000;   // the buoy sends about once a minute
const RETRY_MS = 30000;        // without an answer, try again at most this often
export const HISTORY_HOURS = 24;
const HISTORY_EVERY = '5m';       // means over 5 minutes: smooth, but a new point shows within minutes

const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

const isPublic = ['limna.se', 'www.limna.se'].includes(location.hostname);

let base = readUrl();
let key = readKey();
let session = readSession();
let buoyLocked = false;                  // the server wants a login to show the buoy
let status = base ? 'unknown' : 'off';   // off | unknown | online | offline
let lastError = '';
let buoy = null;                         // { buoyId, reading, history, fetchedAt }
let buoyTimer = null;
let buoyFor = null;                      // { id, onChange }: what the polling was last started for
let reported = null;                     // the status the app was last told about
let lastTry = 0;
let queue = Promise.resolve();           // writes go out one at a time, in order

function readUrl() {
  if (EMBEDDED) return ''; // the phone on the front page: no server, no login, only the made-up farm
  try {
    const saved = localStorage.getItem(URL_KEY);
    if (saved !== null) return saved;
  } catch {
    // Blocked storage: use the default.
  }
  if (isPublic) return 'https://api.limna.se';
  return isLocal ? 'http://localhost:8000' : '';
}

function readKey() {
  if (EMBEDDED) return '';
  try {
    return localStorage.getItem(KEY_KEY) || '';
  } catch {
    return '';
  }
}

function readSession() {
  if (EMBEDDED) return null;
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return s && typeof s.token === 'string' && typeof s.farmId === 'string' ? s : null;
  } catch {
    return null;
  }
}

function writeSession(s) {
  session = s;
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Kept for this visit only.
  }
}

/** What goes in Authorization: the login first, else the old shared key. */
const bearer = () => (session ? session.token : key);

/** The account this browser is logged in to, or null. */
export function account() {
  return session ? { email: session.email, farmId: session.farmId, buoys: session.buoys || [], needsTerms: session.termsAccepted === false } : null;
}

/**
 * Log in. Resolves to the account, or throws with a message to show.
 * The server's answer decides; this browser only keeps the token.
 */
export async function login(email, password) {
  const r = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }), auth: false });
  writeSession(sessionFrom(r, r.token));
  buoyLocked = false;
  lastError = '';
  return account();
}

/**
 * Make an account. The server mails a link to the address; the account can log in
 * once the link is opened (verifyEmail). The server gives it a farm of its own.
 */
export function register(email, password) {
  return call('/api/auth/register', {
    method: 'POST', body: JSON.stringify({ email, password, acceptTerms: TERMS_VERSION }), auth: false, timeout: SLOW_MS });
}

const sessionFrom = (r, token) => ({
  token, email: r.email, farmId: r.farmId, buoys: r.buoys || [], termsAccepted: r.termsAccepted });

/** Ask the server who we are: a login from before may not have accepted the current terms. */
export async function refreshAccount() {
  if (!session || !base) return;
  const token = session.token;
  const r = await call('/api/auth/me');
  if (session?.token === token && r.email) writeSession(sessionFrom(r, token));
}

/** Something only the account itself can do. An older server without it must not look like a yes. */
async function own(path, body, extra = {}) {
  const r = await call(path, { ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}), timeout: SLOW_MS, ...extra });
  if (r?.notFound) throw new Error('Servern kan inte göra det här än. Mejla info@limna.se, så hjälper vi dig.');
  return r;
}

export async function acceptTerms() {
  await own('/api/auth/terms', { version: TERMS_VERSION });
  if (session) writeSession({ ...session, termsAccepted: true });
}

export const changePassword = (password, newPassword) => own('/api/auth/password', { password, newPassword });
export const forgotPassword = (email) => own('/api/auth/forgot', { email }, { auth: false });
export const resetPassword = (token, password) => own('/api/auth/reset', { token, password }, { auth: false });

/** Everything the server has about the account. */
export const exportAccount = () => own('/api/auth/export');

/** Remove the account and its farm on the server, for good. */
export async function deleteAccount(password) {
  await own('/api/auth/delete', { password });
  writeSession(null);
  buoy = null;
}

/** The link in the e-mail was opened: confirm the account and log in to it. */
export async function verifyEmail(token) {
  const r = await call('/api/auth/verify', { method: 'POST', body: JSON.stringify({ token }), auth: false });
  writeSession(sessionFrom(r, r.token));
  buoyLocked = false;
  lastError = '';
  return account();
}

/** Mail a new link to an account that is not confirmed yet. */
export function resendVerify(email) {
  return call('/api/auth/resend', { method: 'POST', body: JSON.stringify({ email }), auth: false });
}

/** Log out here and end the session on the server (best effort). */
export async function logout() {
  const token = session?.token;
  writeSession(null);
  buoy = null;
  if (token && base) {
    try {
      await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    } catch {
      // Gone from this browser either way; the server lets it expire.
    }
  }
}

/** The farm saved on the server for the logged-in account: { config } or { notFound }. */
export function fetchFarm(farmId) {
  return call(`/api/farms/${encodeURIComponent(farmId)}`);
}

/** Save the whole farm on the server. */
export function saveFarm(config) {
  return call(`/api/farms/${encodeURIComponent(config.farm.id)}`, { method: 'PUT', body: JSON.stringify(config) });
}

/** Change the key to the farm ('' = look only). */
export function setApiKey(value) {
  key = value.trim();
  lastError = '';
  try {
    localStorage.setItem(KEY_KEY, key);
  } catch {
    // Kept for this visit only.
  }
}

export function apiState() {
  return { url: base, status, error: lastError, buoy, hasKey: Boolean(bearer()), account: account(), buoyLocked };
}

/** Change the address ('' turns the API off). */
export function setApiUrl(url, onChange) {
  base = url.trim().replace(/\/+$/, '');
  try {
    localStorage.setItem(URL_KEY, base);
  } catch {
    // Kept for this visit only.
  }
  status = base ? 'unknown' : 'off';
  lastError = '';
  buoy = null;
  lastTry = 0;
  if (buoyFor) startBuoy(buoyFor.id, onChange, { now: true });
  onChange();
}

async function call(path, options = {}) {
  if (!base) throw new Error('no api');
  const { auth = true, timeout = TIMEOUT_MS, ...init } = options;
  const token = auth ? bearer() : '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: controller.signal,
    });
    if (res.status >= 500) throw new Error(`Servern svarade ${res.status}.`);
    status = 'online';
    if (path.startsWith('/api/farms/')) lastError = '';   // a buoy reading must not hide a wrong key
    if (res.status === 404) return { notFound: true };
    if (!res.ok) {
      // The server is there but refused this one: not an outage.
      let detail = '';
      try {
        detail = (await res.json()).detail;
      } catch {
        // No message from the server.
      }
      if (res.status === 401 && auth && session) writeSession(null);   // the login has run out
      const err = new Error(typeof detail === 'string' && detail ? detail
        : res.status === 401 ? 'Du är inte inloggad.' : `Servern tog inte emot det (${res.status}).`);
      err.refused = true;
      err.status = res.status;
      if (!path.startsWith('/api/buoys/') && !path.startsWith('/api/auth/')) lastError = err.message;
      throw err;
    }
    return res.status === 204 ? null : await res.json();
  } catch (err) {
    if (!err.refused) {
      status = 'offline';
      lastError = err.name === 'AbortError' || err instanceof TypeError ? 'Ingen kontakt med servern.' : err.message;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// --- Field blocks ------------------------------------------------------------

/** Jordbruksverket's field blocks around a point, through the server (the source has no CORS). */
export function fetchBlocks(lat, lon, radius) {
  return call(`/api/blocks?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&radius=${Math.round(radius)}`);
}

// --- The buoy --------------------------------------------------------------

/** Fetch the buoy's latest reading now and then every minute. Calls onChange when it changes. */
export function startBuoy(buoyId, onChange, { now = false } = {}) {
  buoyFor = { id: buoyId, onChange };
  clearInterval(buoyTimer);
  if (!base || !buoyId) return;
  const tick = async () => {
    if (status === 'offline' && Date.now() - lastTry < RETRY_MS) return;
    lastTry = Date.now();
    const before = JSON.stringify(buoy);
    try {
      const id = encodeURIComponent(buoyId);
      const r = await call(`/api/buoys/${id}/latest`);
      const h = await call(`/api/buoys/${id}/readings?hours=${HISTORY_HOURS}&every=${HISTORY_EVERY}`);
      buoy = {
        buoyId,
        reading: r.notFound ? null : r.reading,
        history: h.notFound ? [] : h.readings,
        fetchedAt: Date.now(),
      };
      buoyLocked = false;
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        // Not this visitor's buoy: show the demo instead, and ask again after a login.
        buoy = null;
        buoyLocked = true;
        clearInterval(buoyTimer);
      }
      // Otherwise keep the last reading we had; status says it is old.
    }
    // Compare with what the app was last told, not with the status before this tick:
    // a failed save in between may already have marked the server as away.
    if (JSON.stringify(buoy) !== before || status !== reported) {
      reported = status;
      onChange();
    }
  };
  buoyTimer = setInterval(tick, BUOY_EVERY_MS);
  if (now || !buoy) tick();
}

// --- The irrigation log ---------------------------------------------------------

/**
 * Bring this browser's log and the server's together: entries only on the server
 * are added here, entries only here are sent up (logged while offline).
 * Returns the merged log, or null when the server could not be reached.
 */
export async function syncLog(config, log) {
  if (!base || !bearer()) return null;
  const farmId = encodeURIComponent(config.farm.id);
  try {
    // The farm as set up in this browser goes first, so the server knows every field
    // an irrigation can be logged on (fields added before the server was there too).
    await call(`/api/farms/${farmId}`, { method: 'PUT', body: JSON.stringify(config) });
    // Undos made while the server was away go before anything is read back.
    await sendUndos(farmId);
    const r = await call(`/api/farms/${farmId}/irrigations`);
    const undone = readUndone();
    const server = new Map(r.irrigations.map((e) => [e.id, e]));
    const here = new Set(log.map((e) => e.id));
    const merged = [...log, ...r.irrigations.filter((e) => !here.has(e.id) && !undone.has(e.id))];
    // Pretend the server's entries were already sent, so only the missing ones go up.
    if (log.some((e) => !server.has(e.id))) pushChanges(config, log.filter((e) => server.has(e.id)), log, false);
    return merged;
  } catch {
    return null;
  }
}

/**
 * Send what changed between two versions of the log: new entries are posted,
 * removed ones deleted. The farm goes first when it changed, so a new field is
 * known before an irrigation on it arrives. Fire and forget: the app never waits.
 */
export function pushChanges(config, oldLog, newLog, configChanged) {
  if (!base || !bearer()) return;
  const farmId = encodeURIComponent(config.farm.id);
  const before = new Set(oldLog.map((e) => e.id));
  const after = new Set(newLog.map((e) => e.id));
  const added = newLog.filter((e) => !before.has(e.id));
  const removed = oldLog.filter((e) => !after.has(e.id));
  if (!added.length && !removed.length && !configChanged) return;
  // Remember undos at once: if the server is away, they must not come back with the next sync.
  if (removed.length) writeUndone(new Set([...readUndone(), ...removed.map((e) => e.id)]));
  const farm = JSON.stringify(config);
  queue = queue.then(async () => {
    try {
      if (configChanged) await call(`/api/farms/${farmId}`, { method: 'PUT', body: farm });
      for (const e of added) {
        try {
          await call(`/api/farms/${farmId}/irrigations`, { method: 'POST', body: JSON.stringify(toApi(e)) });
        } catch (err) {
          if (!err.refused) throw err;   // one bad entry must not hold back the rest
        }
      }
      await sendUndos(farmId);
    } catch {
      // Offline: the browser still has the log, and syncLog sends it next time.
    }
  });
}

/** Undos the server has not confirmed yet, kept in this browser. */
const UNDONE_KEY = 'limna.api.undone';

function readUndone() {
  try {
    return new Set(JSON.parse(localStorage.getItem(UNDONE_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function writeUndone(ids) {
  try {
    localStorage.setItem(UNDONE_KEY, JSON.stringify([...ids]));
  } catch {
    // Kept only until the page closes.
  }
}

async function sendUndos(farmId) {
  for (const id of readUndone()) {
    // 404 means it was never there or is already gone: done either way.
    await call(`/api/farms/${farmId}/irrigations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    const left = readUndone();
    left.delete(id);
    writeUndone(left);
  }
}

function toApi(e) {
  return {
    id: e.id, key: e.key, fieldId: e.fieldId, date: e.date, mm: e.mm,
    volumeM3: e.volumeM3, ts: e.ts, source: e.source === 'pump' ? 'pump' : 'manual',
  };
}
