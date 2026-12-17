// Minimal PocketBase REST client.
//
// Hand-rolled rather than pulling the official SDK, because the project rule is no
// bundler and no dependencies — and the slice of the API this app needs is small:
// password auth, listing records, creating records with file uploads.
//
// Everything above this layer speaks the JSON contract in CLAUDE.md, not PocketBase.
// Record shapes are translated in data-pb.js; nothing PocketBase-specific escapes it.

/**
 * Where the API lives.
 *
 * Two arrangements exist and they are not distinguishable by looking:
 *
 *   PocketBase serves the page itself — production behind https, and the container run
 *   locally. The API is then on the same origin and the base is empty.
 *
 *   The development flow — the frontend comes off serve.py on its own port while
 *   PocketBase runs separately on 8090.
 *
 * Guessing from the port was wrong, and wrong in the worst direction: a container on
 * 8080 would have gone looking for an API on 8090 that was sitting right there beside it,
 * so the app would work in production and break in the rehearsal for it. So this ASKS —
 * once, on the way in — whether the page's own origin answers as PocketBase.
 *
 * Whichever it turns out to be, the host is the one the page came from, never a hardcoded
 * 127.0.0.1: this is a mobile-first app and gets opened on a phone, where localhost is
 * the phone.
 */
import { publishToken } from './sw-token.js';

let apiBase = null;

export async function resolveApiBase() {
  if (apiBase !== null) return apiBase;
  try {
    // Same-origin, so this costs nothing when the answer is yes. A static file server
    // answers 404 here, which is the whole signal.
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (res.ok) {
      apiBase = '';
      return apiBase;
    }
  } catch { /* the page's own origin is not PocketBase */ }
  apiBase = `http://${location.hostname || '127.0.0.1'}:8090`;
  return apiBase;
}

/**
 * The base, for the one caller that cannot wait for it. Every request() resolves it
 * first, and file URLs are only ever built from records a request already fetched, so by
 * then it is settled. The fallback is production's answer, which is the safe one to be
 * wrong with.
 */
export const apiUrl = () => apiBase ?? '';

const TOKEN_KEY = 'scrapbook.auth';

let auth = load();

// Published on the way in, not only when the token next changes. persist() covers every
// CHANGE, but a device that opens the scrapbook offline — or whose refresh fails — would
// otherwise never seed the cache the service worker reads, and every notification on that
// device would quietly fall back to wording with no author and no deep link. Opening the
// app once should be enough to fix that, and this is what makes it enough.
publishToken(auth?.token || null, apiUrl());

function load() {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY)) || null;
  } catch {
    return null; // corrupt entry is the same as being logged out
  }
}

function persist(next) {
  auth = next;
  if (next) localStorage.setItem(TOKEN_KEY, JSON.stringify(next));
  else localStorage.removeItem(TOKEN_KEY);
  // The ONE place a token changes, which makes it the one place worth telling the service
  // worker from. A worker cannot read localStorage, so without this a push has no way to
  // ask who posted. Deliberately not awaited: a notification detail must never hold up
  // signing in, and publishToken swallows its own failures.
  publishToken(next ? next.token : null, apiUrl());
}

/** The signed-in parent, or null. `{ id, name, email }` */
export function currentUser() {
  return auth ? auth.record : null;
}

/**
 * Replace the cached copy of the signed-in account, keeping the same token.
 *
 * For when a person changes something about themselves and the stored record would
 * otherwise report the old answer until they next sign in — a switch that springs back
 * the moment the page is reloaded reads as a switch that did not work.
 */
export function rememberUser(record) {
  if (!auth || !record) return;
  persist({ token: auth.token, record });
}

export function isSignedIn() {
  return Boolean(auth && auth.token);
}

export function signOut() {
  persist(null);
}

/** Thrown for any non-2xx response, carrying the status so callers can branch on 401. */
export class PbError extends Error {
  constructor(status, body) {
    super(body?.message || `PocketBase request failed (${status})`);
    this.name = 'PbError';
    this.status = status;
    this.data = body?.data || null;
  }
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const opts = { method, headers: { ...headers } };

  if (body instanceof FormData) {
    opts.body = body; // let the browser set the multipart boundary
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  if (auth?.token) opts.headers.Authorization = auth.token;

  const res = await fetch(`${await resolveApiBase()}${path}`, opts);
  const payload = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    // A rejected token is indistinguishable from being logged out — drop it so the app
    // shows the sign-in screen instead of looping on failed requests.
    if (res.status === 401) persist(null);
    throw new PbError(res.status, payload);
  }
  return payload;
}

/**
 * Sign in one of the parents.
 * @param {string} identity a username or email — see identityFields on the collection
 * @param {string} password
 */
export async function signIn(identity, password) {
  const out = await request('/api/collections/users/auth-with-password', {
    method: 'POST',
    body: { identity, password },
  });
  persist({ token: out.token, record: out.record });
  return out.record;
}

/** Exchange a still-valid token for a fresh one, and confirm the session is real. */
export async function refresh() {
  if (!auth?.token) return null;
  try {
    const out = await request('/api/collections/users/auth-refresh', { method: 'POST' });
    persist({ token: out.token, record: out.record });
    return out.record;
  } catch (err) {
    if (err instanceof PbError && err.status === 401) return null; // already cleared
    throw err;
  }
}

/**
 * List records from a collection.
 * @param {string} collection
 * @param {{page?: number, perPage?: number, sort?: string, filter?: string, expand?: string}} q
 */
export async function list(collection, q = {}) {
  const params = new URLSearchParams({ page: String(q.page ?? 1), perPage: String(q.perPage ?? 30) });
  if (q.sort) params.set('sort', q.sort);
  if (q.filter) params.set('filter', q.filter);
  if (q.expand) params.set('expand', q.expand);
  return request(`/api/collections/${collection}/records?${params}`);
}

/** Create a record. Pass FormData when the record carries a file. */
export async function create(collection, body) {
  return request(`/api/collections/${collection}/records`, { method: 'POST', body });
}

/** Patch a record. Only the fields you pass are touched. */
export async function update(collection, id, body) {
  return request(`/api/collections/${collection}/records/${id}`, { method: 'PATCH', body });
}

/** Delete a record. Relations marked cascadeDelete go with it. */
export async function remove(collection, id) {
  return request(`/api/collections/${collection}/records/${id}`, { method: 'DELETE' });
}

/** Public URL for a file stored on a record. */
export function fileUrl(collectionIdOrName, recordId, filename, thumb = null) {
  const base = `${apiUrl()}/api/files/${collectionIdOrName}/${recordId}/${filename}`;
  // Only sizes DECLARED on the field are honoured; anything else is served as the original
  // at full size, with a 200 and no complaint. See pb_migrations/1756100000_photo_thumbs.js
  // — asking here for a size that is not declared there is silently a no-op.
  return thumb ? `${base}?thumb=${thumb}` : base;
}

/** Escape a value for use inside a PocketBase filter string. */
export function quote(value) {
  return `"${String(value).replace(/["\\]/g, '\\$&')}"`;
}

// Recheck when a suspended tab returns or another tab switches accounts.
export function watchReviewSession(id) {
  const check = () => {
    if (load()?.record?.id !== id) location.replace('/');
  };
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key === TOKEN_KEY) check();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) check();
  });
}

// Keep the token in the Authorization header. The reel never gets a public URL.
export async function fetchReview() {
  const res = await fetch('/api/finnbook/review/2026', {
    headers: { Authorization: auth.token }, cache: 'no-store',
  });
  if (!res.ok || !res.headers.get('Content-Type')?.startsWith('text/html')) {
    throw new Error('Review unavailable');
  }
  return res.text();
}

// Version pinning keeps an open reel from mixing two different uploads.
export async function reviewContent(name, release) {
  const path = '/api/finnbook/review/2026/content/' + encodeURIComponent(name);
  const response = await fetch(path + (release ? '?release=' + encodeURIComponent(release) : ''), {
    headers: { Authorization: auth.token }, cache: 'no-store',
  });
  if (!response.ok) throw new Error('Review content unavailable');
  return name === 'status' || name === 'stats.json' ? response.json() : response.blob();
}

// Keep playback independent of analytics availability, including during page exit.
export function logReview(event) {
  if (!auth?.record?.id) return;
  fetch('/api/collections/reviewEvents/records', {
    method: 'POST',
    headers: { Authorization: auth.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...event, user: auth.record.id, edition: '2026' }),
    keepalive: true,
  }).catch(() => {});
}

export function manageInvitations(action, params = {}) {
  return request('/api/finnbook/invitations/2026', {
    method: 'POST', body: { action, ...params },
  });
}
