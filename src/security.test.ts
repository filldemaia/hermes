import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { openDb, initSchema, upsertCatalogTitle } from './db';
import { hashPassword } from './auth';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-security-'));
const dbPath = path.join(tmp, 'security.db');
const port = 20000 + Math.floor(Math.random() * 30000);
const base = `http://127.0.0.1:${port}`;
const id = 'tmdb-movie-7001';
const legacyId = 'legacy-id';
const secretPath = path.join(tmp, 'private-media.mp4');
const adminToken = 'test-operator-only-secret';
let server: ChildProcess;
let logs = '';
let alice = { id: '', cookie: '' };
let bob = { id: '', cookie: '' };

function send(route: string, method: string = 'GET', body?: unknown, cookie?: string, headers: Record<string, string> = {}) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'X-Hermes-Request': '1', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
function getCookie(r: Response): string {
  return r.headers.get('set-cookie')!.split(';')[0];
}
async function register(name: string) {
  const r = await send('/api/profiles', 'POST', { displayName: name, password: 'strong-123' });
  assert.equal(r.status, 201);
  const profile = await r.json() as { id: string };
  return { id: profile.id, cookie: getCookie(r), fullCookie: r.headers.get('set-cookie')! };
}
async function login(name: string, password = 'strong-123') {
  const r = await send('/api/login', 'POST', { displayName: name, password });
  assert.equal(r.status, 200);
  return getCookie(r);
}
before(async () => {
  const db = openDb(dbPath);
  initSchema(db);
  upsertCatalogTitle(db, {
    tmdbId: 7001, type: 'movie', originalTitle: 'Pel·lícula de prova', catalanTitle: 'Pel·lícula de prova', year: 2020,
    posterUrl: 'https://example.test/poster.png', backdropUrl: null, synopsisCa: 'Sinopsi', genres: ['Drama'],
    originalLanguage: 'ca', popularity: 1, voteAverage: 5, hasCa: 1, isAnime: 0, detailsSynced: 1, providerData: null,
  });
  db.prepare('UPDATE titles SET is_free = 1, file_path = ? WHERE id = ?').run(secretPath, id);
  db.prepare('INSERT INTO users (id, display_name, password_hash) VALUES (?, ?, ?)').run(legacyId, 'Compte antic', hashPassword('legacy-pass'));
  db.prepare('INSERT INTO users (id, display_name) VALUES (?, ?)').run('passwordless', 'Compte sense clau');
  db.close();
  server = spawn(process.execPath, [path.join(__dirname, 'index.js')], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), DB_PATH: dbPath, REMUX_DIR: path.join(tmp, 'remux'),
      TMDB_API_KEY: '', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', PUBLIC_BASE_URL: '', TRUST_PROXY: 'off', SYNC_ADMIN_TOKEN: adminToken, RATE_LIMIT: '300' },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  server.stderr!.on('data', chunk => { logs += String(chunk); });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(base)).ok) return; } catch { /* encara arrenca */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('No ha arrencat el servidor de proves: ' + logs);
});
async function stopChild(child: ChildProcess | undefined): Promise<void> {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  await exited;
}
after(async () => { await stopChild(server); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); });



test('sense configuració de Google no hi ha cap flux OAuth actiu', async () => {
  assert.deepEqual(await (await send('/api/auth/providers')).json(), { google: false });
  assert.equal((await send('/api/auth/google/start')).status, 404);
  assert.equal((await send('/api/auth/google/callback')).status, 404);
});

test('registra una sessió aleatòria, HttpOnly, SameSite Strict; la BD guarda només el hash', async () => {
  const a = await register('alicia_prova');
  alice = a;
  assert.match(a.fullCookie, /HttpOnly/i);
  assert.match(a.fullCookie, /SameSite=Strict/i);
  assert.match(a.fullCookie, /Max-Age=2592000/i);
  assert.match(a.cookie, /^hermes_session=[\w-]{43}$/);
  const token = a.cookie.split('=')[1];
  const db = openDb(dbPath);
  const row = db.prepare('SELECT * FROM sessions WHERE user_id = ?').get(a.id) as { token_hash: string; expires_at: number };
  assert.equal(row.token_hash, createHash('sha256').update(token).digest('hex'));
  assert.notEqual(row.token_hash, token);
  assert.ok(row.expires_at > Date.now());
  db.close();
  assert.equal((await (await send('/api/me', 'GET', undefined, alice.cookie)).json() as { id: string }).id, alice.id);
});

test('navegació com a convidat, IDs antics sense poder i llistes de comptes privades', async () => {
  bob = await register('bob_prova');
  const forgery = { 'X-User-Id': alice.id };
  assert.equal(await (await send('/api/me', 'GET', undefined, undefined, forgery)).json(), null);
  assert.equal((await send('/api/profiles', 'GET')).status, 401);
  const profiles = await (await send('/api/profiles', 'GET', undefined, bob.cookie)).json() as { id: string }[];
  assert.deepEqual(profiles.map(p => p.id), [bob.id]);
  assert.equal((await send(`/api/profiles/${alice.id}`, 'PATCH', { displayName: 'robatori' }, undefined, forgery)).status, 401);
  assert.equal((await send(`/api/profiles/${alice.id}`, 'DELETE', { currentPassword: 'strong-123' }, bob.cookie)).status, 403);
  assert.equal((await send(`/api/profiles/${alice.id}`, 'PATCH', { displayName: 'robatori', currentPassword: 'strong-123' }, bob.cookie)).status, 403);
  assert.equal(await (await send('/api/me/watchlist/ids', 'GET', undefined, undefined, forgery)).json() instanceof Array, true);
  assert.equal((await send('/api/progress', 'POST', { titleId: id }, undefined, forgery)).status, 401);
  assert.equal((await send('/api/me/preferences', 'PUT', { show_anime: false }, undefined, forgery)).status, 401);
  assert.equal((await send(`/api/me/watchlist/${id}`, 'POST', undefined, undefined, forgery)).status, 401);
  assert.equal((await send(`/api/me/watchlist/${id}`, 'DELETE', undefined, undefined, forgery)).status, 401);
  assert.equal((await send('/api/titles')).status, 200);
});

test('protegeix CSRF, aïlla la llista/progrés i no exposa fitxers locals', async () => {
  assert.equal((await fetch(`${base}/api/me/watchlist/${id}`, { method: 'POST', headers: { Cookie: alice.cookie } })).status, 403);
  assert.equal((await send(`/api/me/watchlist/${id}`, 'POST', undefined, alice.cookie, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await send(`/api/me/watchlist/${id}`, 'POST', undefined, alice.cookie, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await send(`/api/me/watchlist/${id}`, 'POST', undefined, alice.cookie, { Origin: base })).status, 200);
  assert.equal((await send('/api/progress', 'POST', { titleId: id, positionSeconds: 30 }, alice.cookie)).status, 204);
  for (const route of ['/api/titles', `/api/titles/${id}`, '/api/me/watchlist', '/api/continue-watching']) {
    const r = await send(route, 'GET', undefined, alice.cookie);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('cache-control')!, /no-store/i);
    const raw = await r.text();
    assert.ok(!raw.includes('file_path') && !raw.includes(secretPath));
  }
  assert.deepEqual(await (await send('/api/me/watchlist/ids', 'GET', undefined, bob.cookie)).json(), []);
  assert.deepEqual(await (await send('/api/continue-watching', 'GET', undefined, bob.cookie)).json(), []);
  assert.deepEqual(await (await send('/api/me/watchlist/ids', 'GET', undefined, alice.cookie)).json(), [id]);
});

test('reautenticació en canvis de credencials, rotació de sessions i tancament real', async () => {
  const stale = await login('alicia_prova');
  const denied = await send('/api/me', 'PATCH', { password: 'canvi-secret' }, alice.cookie);
  assert.equal(denied.status, 403);
  assert.equal((await send('/api/me', 'PATCH', { displayName: 'nou_nom', currentPassword: 'incorrecta' }, alice.cookie)).status, 403);
  const changed = await send('/api/me', 'PATCH', { password: 'canvi-secret', currentPassword: 'strong-123' }, alice.cookie);
  assert.equal(changed.status, 200);
  const newer = getCookie(changed);
  assert.notEqual(newer, alice.cookie);
  assert.equal(await (await send('/api/me', 'GET', undefined, alice.cookie)).json(), null);
  assert.equal(await (await send('/api/me', 'GET', undefined, stale)).json(), null);
  alice.cookie = newer;
  const exited = await send('/api/logout', 'POST', undefined, newer);
  assert.equal(exited.status, 204);
  assert.match(exited.headers.get('set-cookie')!, /Expires=Thu, 01 Jan 1970/i);
  assert.equal(await (await send('/api/me', 'GET', undefined, newer)).json(), null);
  alice.cookie = await login('alicia_prova', 'canvi-secret');
});

test('expira sessions, no elimina comptes antics, i refusa comptes sense clau', async () => {
  const db = openDb(dbPath);
  db.prepare('UPDATE sessions SET expires_at = ? WHERE user_id = ?').run(Date.now() - 60_000, bob.id);
  db.close();
  assert.equal(await (await send('/api/me', 'GET', undefined, bob.cookie)).json(), null);
  const legacyCookie = await login('Compte antic', 'legacy-pass');
  assert.equal((await (await send('/api/me', 'GET', undefined, legacyCookie)).json() as { id: string }).id, legacyId);
  const bad = await send('/api/login', 'POST', { displayName: 'Compte sense clau', password: 'qualsevol' });
  assert.equal(bad.status, 401);
  assert.equal((await send('/api/profiles', 'POST', { displayName: 'sense_clau' })).status, 400);
});

test('sincronització privilegiada i errors redactats', async () => {
  assert.equal((await send('/api/sync', 'POST')).status, 403);
  assert.equal((await send('/api/sync', 'POST', undefined, alice.cookie)).status, 403);
  assert.equal((await send('/api/sync', 'POST', undefined, undefined, { Authorization: 'Bearer falsa' })).status, 403);
  assert.equal((await send('/api/sync', 'POST', undefined, undefined, { Authorization: 'Bearer ' + adminToken })).status, 200);
});

test('eliminació del propi compte exigeix contrasenya i revoca sessió', async () => {
  bob.cookie = await login('bob_prova');
  const denied = await send(`/api/profiles/${bob.id}`, 'DELETE', {}, bob.cookie);
  assert.equal(denied.status, 403);
  const deleted = await send(`/api/profiles/${bob.id}`, 'DELETE', { currentPassword: 'strong-123' }, bob.cookie);
  assert.equal(deleted.status, 200);
  assert.equal(await (await send('/api/me', 'GET', undefined, bob.cookie)).json(), null);
  assert.equal((await (await send('/api/me','GET', undefined, alice.cookie)).json() as { id: string }).id, alice.id);
});

test('no confia en X-Forwarded-Proto ni permet eludir límits d’IP amb capçaleres arbitràries', async () => {
  assert.equal((await send('/api/login', 'POST', { displayName: 'alicia_prova', password: 'canvi-secret' }, undefined, { 'X-Forwarded-Proto': 'https' })).status, 403);
  let limited = false;
  for (let i = 1; i < 24; i++) {
    const r = await send('/api/login', 'POST', { displayName: 'inexistent', password: 'incorrecta' }, undefined, { 'X-Forwarded-For': `203.0.113.${i}`, 'CF-Connecting-IP': `198.51.100.${i}` });
    if (r.status === 429) { limited = true; break; }
    assert.equal(r.status, 401);
  }
  assert.ok(limited);
});


test('darrere del proxy local configurat, la cookie pública és Secure i l’origen HTTPS es valida', async () => {
  const proxyPort = 20000 + Math.floor(Math.random() * 30000);
  const url = `http://127.0.0.1:${proxyPort}`;
  const proxyServer = spawn(process.execPath, [path.join(__dirname, 'index.js')], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(proxyPort), DB_PATH: path.join(tmp, 'proxy.db'),
      REMUX_DIR: path.join(tmp, 'proxy-remux'), TMDB_API_KEY: '', TRUST_PROXY: 'loopback' }, stdio: 'ignore'
  });
  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(url)).ok) { ready = true; break; } } catch { /* encara arrenca */ }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready);
    // Simulem les capçaleres que ha sobreescrit el Nginx de producció.
    const headers = { 'X-Hermes-Request': '1', 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https',
      'X-Forwarded-For': '203.0.113.1', Origin: `https://127.0.0.1:${proxyPort}` };
    const r = await fetch(url + '/api/profiles', { method: 'POST', headers, body: JSON.stringify({ displayName: 'proxyuser', password: 'strong-123' }) });
    assert.equal(r.status, 201);
    assert.match(r.headers.get('set-cookie')!, /; Secure(?:;|$)/i);
    const insecure = await fetch(url + '/api/login', { method: 'POST', headers: { ...headers, 'X-Forwarded-Proto': 'http', Origin: url }, body: JSON.stringify({ displayName: 'proxyuser', password: 'strong-123' }) });
    assert.equal(insecure.status, 403);
  } finally { await stopChild(proxyServer); }
});
