import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ChildProcess, spawn } from 'node:child_process';
import { googleConfig, verifiedIdentity, googleUser, GOOGLE_FLOW_AGE } from './google-auth';
import { openDb, initSchema } from './db';
import { createProfile, getMe, verifyCurrentPassword } from './auth';

const cfgEnv = { GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret', PUBLIC_BASE_URL: 'https://hermes.example.test' };
const cfg = googleConfig(cfgEnv)!;
const now = Math.floor(Date.now()/1000);
const claims = { sub: 'proof', iss: 'https://accounts.google.com', aud: cfg.clientId, name: 'Alicia', iat: now, exp: now + 300, nonce: 'one-use' };

test('Google is disabled by default and requires a fixed HTTPS origin', () => {
  assert.equal(googleConfig({}), null);
  assert.equal(googleConfig({ ...cfgEnv, GOOGLE_CLIENT_SECRET: '' }), null);
  for (const url of ['http://example.test', 'https://example.test/a', 'https://example.test/?x=1', 'https://u@x.test', 'invalid']) {
    assert.equal(googleConfig({ ...cfgEnv, PUBLIC_BASE_URL: url }), null);
  }
  assert.equal(cfg.redirectUri, 'https://hermes.example.test/api/auth/google/callback');
});
test('nonce, issuer, expiration, audience, presenter and subject checked after signature validation', () => {
  assert.deepEqual(verifiedIdentity(claims, cfg, claims.nonce), { subject: 'proof', name: 'Alicia' });
  for (const update of [{ iss: 'https://evil.test' }, { aud: 'other' }, { azp: 'other' }, { nonce: 'other' }, { exp: now-1 }, { sub: '' }]) {
    assert.throws(() => verifiedIdentity({ ...claims, ...update }, cfg, claims.nonce));
  }
  assert.throws(() => verifiedIdentity(undefined, cfg, claims.nonce));
});
test('same verified subject maps one account, different subjects and local names never link', () => {
  const db = openDb(':memory:');
  initSchema(db);
  const local = createProfile(db, 'Alicia', 'safety-password');
  const one = googleUser(db, { subject: 'first', name: 'Alicia' });
  assert.notEqual(one, local.id);
  assert.equal(one, googleUser(db, { subject: 'first', name: 'Changed' }));
  assert.notEqual(one, googleUser(db, { subject: 'second', name: 'Alicia' }));
  assert.equal(getMe(db, one)?.has_password, false);
  assert.equal(getMe(db, one)?.google_account, true);
  assert.ok(verifyCurrentPassword(db, local.id, 'safety-password'));
  db.close();
});

// Integration: use the real app and real SDK signature validation, replacing only
// Google's network calls with test signed tokens. No network or provider account.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-oidc-'));
const dbPath = path.join(tmp, 'test.db');
const port = 20000 + Math.floor(Math.random() * 30000);
const base = `http://127.0.0.1:${port}`;
let child: ChildProcess;
let logs = '';
const mockFile = path.join(tmp, 'provider.cjs');
before(async () => {
  const db = openDb(dbPath); initSchema(db);
  createProfile(db, 'Alicia', 'safety-password'); db.close();
  fs.writeFileSync(mockFile, `
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { OAuth2Client } = require(${JSON.stringify(require.resolve('google-auth-library'))});
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const certs = { key: publicKey.export({ type: 'spki', format: 'pem' }) };
OAuth2Client.prototype.getFederatedSignonCertsAsync = async function () { return { certs, format: 'PEM' }; };
OAuth2Client.prototype.getToken = async function(opts) {
  const data = JSON.parse(Buffer.from(opts.code, 'base64url').toString());
  const challenge = crypto.createHash('sha256').update(opts.codeVerifier).digest('base64url');
  assert.equal(challenge, data.challenge);
  assert.equal(opts.redirect_uri, 'https://hermes.example.test/api/auth/google/callback');
  const now = Math.floor(Date.now()/1000);
  const p = { iss: 'https://accounts.google.com', aud: 'test-client', iat: now, exp: now+300, sub: 'one', name: 'Alicia', nonce: data.nonce, ...data.claims };
  const signed = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'key' })).toString('base64url') + '.' + Buffer.from(JSON.stringify(p)).toString('base64url');
  const sig = data.forged ? 'bad' : crypto.sign('RSA-SHA256', Buffer.from(signed), privateKey).toString('base64url');
  return { tokens: { id_token: signed + '.' + sig, access_token: 'discard-this-token' } };
};`);
  child = spawn(process.execPath, ['-r', mockFile, path.join(__dirname, 'index.js')], { env: { ...process.env, ...cfgEnv, HOST: '127.0.0.1', PORT: String(port), DB_PATH: dbPath, TRUST_PROXY: 'loopback', TMDB_API_KEY: '', REMUX_DIR: path.join(tmp,'remux'), RATE_LIMIT: '300' }, stdio: ['ignore', 'ignore', 'pipe'] });
  child.stderr!.on('data', x => logs += x);
  for(let i=0;i<80;i++) { try { if ((await fetch(base)).ok) return; } catch {} await new Promise(r=>setTimeout(r,100)); }
  throw new Error('Test server not ready: ' + logs);
});
after(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = new Promise<void>(resolve => child.once('exit', () => resolve()));
    child.kill('SIGTERM');
    await exited;
  }
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const proxyHeaders = { Host: 'hermes.example.test', 'X-Forwarded-Proto': 'https' };
const send = (route: string, extra: { method?: string; headers?: Record<string, string>; body?: string } = {}) => new Promise<Response>((resolve, reject) => {
  const request = http.request(base+route, { method: extra.method || 'GET', headers: { ...proxyHeaders, ...extra.headers, ...(extra.body ? { 'Content-Length': Buffer.byteLength(extra.body).toString() } : {}) } }, response => {
    const headers = new Headers();
    for (let i=0; i<response.rawHeaders.length; i+=2) headers.append(response.rawHeaders[i], response.rawHeaders[i+1]);
    const data: Buffer[] = [];
    response.on('data', chunk => data.push(chunk));
    response.on('end', () => resolve(new Response(Buffer.concat(data), {status: response.statusCode, headers})));
  });
  request.on('error', e => reject(new Error(`${route}: ${e.message}; ${logs}`)));
  request.end(extra.body);
});
async function start() {
  const r = await send('/api/auth/google/start');
  assert.equal(r.status, 303);
  const url = new URL(r.headers.get('location')!);
  const cookies = r.headers.get('set-cookie')!;
  assert.match(cookies, /__Host-hermes_google=/);
  assert.match(cookies, /HttpOnly/i);
  assert.match(cookies, /Secure/i);
  assert.match(cookies, /SameSite=Lax/i);
  assert.match(cookies, /Path=\//);
  assert.match(cookies, new RegExp(`Max-Age=${GOOGLE_FLOW_AGE/1000}`));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), cfg.redirectUri);
  assert.equal(url.searchParams.get('scope'), 'openid profile');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.ok(!url.href.includes('test-secret'));
  return { cookie: cookies.split(';')[0], state: url.searchParams.get('state'), nonce: url.searchParams.get('nonce'), challenge: url.searchParams.get('code_challenge') };
}
async function callback(flow: Awaited<ReturnType<typeof start>>, overrides: Record<string, unknown> = {}, cookie = flow.cookie) {
  const code = Buffer.from(JSON.stringify({ challenge: flow.challenge, nonce: flow.nonce, ...overrides })).toString('base64url');
  return send(`/api/auth/google/callback?state=${flow.state}&code=${code}`, { headers: { Cookie: cookie } });
}
const failure = `${cfg.origin}/?auth=google-error`;
const session = (r: Response) => r.headers.get('set-cookie')?.match(/hermes_session=[\w-]{43}/)?.[0];
let oauthCookie: string;
let oauthId: string;
test('provider endpoint and start strictly gated by TLS and fixed host', async () => {
  assert.deepEqual(await (await send('/api/auth/providers')).json(), { google: true });
  assert.deepEqual(await (await fetch(base+'/api/auth/providers')).json(), { google: false });
  assert.equal((await send('/api/auth/google/start', { headers: { Host: 'evil.test' } })).status, 404);
  assert.equal((await send('/api/auth/google/start', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
});
test('PKCE, state and browser cookie bind successful callback; replay is rejected', async () => {
  const flow = await start();
  const wrong = await callback(flow, {}, '__Host-hermes_google=' + crypto.randomBytes(32).toString('base64url'));
  assert.equal(wrong.headers.get('location'), failure);
  assert.equal(session(wrong), undefined);
  const result = await callback(flow);
  assert.equal(result.headers.get('location'), `${cfg.origin}/`);
  assert.match(result.headers.get('set-cookie')!, /hermes_session=[\w-]{43}.*SameSite=Strict/i);
  assert.match(result.headers.get('set-cookie')!, /__Host-hermes_google=;.*Expires=/i);
  oauthCookie = session(result)!;
  assert.ok(oauthCookie);
  const me = await (await send('/api/me', { headers: { Cookie: oauthCookie } })).json() as { id: string; has_password: boolean; google_account: boolean; display_name: string };
  oauthId = me.id;
  assert.equal(me.google_account, true);
  assert.equal(me.has_password, false);
  assert.notEqual(me.display_name, 'Alicia');
  const replay = await callback(flow);
  assert.equal(replay.headers.get('location'), failure);
  assert.equal(session(replay), undefined);
  // Repeated login retains the same account.
  const repeated = await callback(await start());
  const nextCookie = session(repeated)!;
  assert.equal((await (await send('/api/me', { headers: { Cookie: nextCookie } })).json() as {id: string}).id, oauthId);
});
test('invalid nonce, issuer, aud, expiry and forged SDK signature create no session', async () => {
  for (const overrides of [{claims:{ nonce:'other' }}, {claims:{ iss:'https://evil.test' }}, {claims:{ aud:'other' }}, {claims:{ exp:now-1 }}, {forged:true}]) {
    const r = await callback(await start(), overrides);
    assert.equal(r.headers.get('location'), failure);
    assert.equal(session(r), undefined);
  }
  const db = openDb(dbPath);
  assert.equal((db.prepare('SELECT count(*) n FROM users').get() as { n:number }).n, 2);
  assert.equal((db.prepare('SELECT count(*) n FROM oidc_identities').get() as { n:number }).n, 1);
  db.close();
});
test('OAuth-only user can edit preferences but cannot set a password, rename, delete or access local account', async () => {
  const headers = { Cookie: oauthCookie, 'X-Hermes-Request': '1', 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.25' };
  for (const body of [{password:'stolen-pass'}, {displayName:'Alicia'}]) {
    assert.equal((await send('/api/me', { method:'PATCH', headers, body: JSON.stringify(body) })).status, 403);
  }
  assert.equal((await send(`/api/profiles/${oauthId}`, { method:'DELETE', headers, body:'{}' })).status, 403);
  assert.equal((await send('/api/me/preferences', { method:'PUT', headers, body:'{"show_anime":false}' })).status, 200);
  const local = await send('/api/login', { method:'POST', headers, body:'{"displayName":"Alicia","password":"safety-password"}' });
  assert.equal(local.status, 200);
  assert.notEqual((await local.json() as { id: string }).id, oauthId);
});
