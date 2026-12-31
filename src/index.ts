import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import express, { Request, Response, NextFunction } from 'express';
import { loadEnvFile, env, safeStat, ensureDir } from './util';
import { openDb, initSchema } from './db';
import * as dbq from './db';
import * as auth from './auth';
import { GoogleAuth, googleConfig, googleUser, GOOGLE_COOKIE, GOOGLE_FLOW_AGE } from './google-auth';
import * as ff from './lib/ffmpeg';
import { startCatalogSync, runCatalogSync, syncStatus } from './catalog/sync';
import { sourceSyncStatus } from './catalog/sources';
import { startCinemaSync } from './catalog/cinema';

loadEnvFile(path.join(process.cwd(), '.env'));
loadEnvFile(path.join(__dirname, '..', '.env'));

const DB_PATH = env('DB_PATH', '/opt/hermes/data/hermes.db');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
ensureDir(path.dirname(DB_PATH));

const db = openDb(DB_PATH);
initSchema(db);

const app = express();
app.disable('x-powered-by');
// Només el proxy local administrat pot comunicar la IP real i el protocol.
// TLS directe o el proxy HTTPS han d'estar configurats per a comptes públics.
if (env('TRUST_PROXY') === 'loopback') app.set('trust proxy', 'loopback');

const COOKIE = 'hermes_session';
function sessionToken(req: Request): string {
  const cookies = req.headers.cookie || '';
  const values = cookies.split(';').map(c => c.trim()).filter(c => c.startsWith(`${COOKIE}=`));
  // Rebutja cookies duplicades/ambigües en comptes d'escollir-ne una arbitràriament.
  return values.length === 1 ? values[0].slice(COOKIE.length + 1) : '';
}
function isLocalHttp(req: Request): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname) &&
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') &&
    !req.header('X-Forwarded-Proto');
}
function cookieOptions(req: Request) {
  return { httpOnly: true, secure: !isLocalHttp(req), sameSite: 'strict' as const, path: '/' };
}
function setSession(req: Request, res: Response, userId: string): void {
  auth.revokeSession(db, sessionToken(req));
  res.cookie(COOKIE, auth.createSession(db, userId), { ...cookieOptions(req), maxAge: auth.SESSION_MAX_AGE });
}
function clearSession(req: Request, res: Response): void {
  auth.revokeSession(db, sessionToken(req));
  res.clearCookie(COOKIE, cookieOptions(req));
}
function checkPrivateTransport(req: Request, res: Response): boolean {
  if (req.secure || isLocalHttp(req)) return true;
  res.status(403).json({ error: 'Cal HTTPS per utilitzar el compte' });
  return false;
}
function activeUser(req: Request): string | null {
  if (!(req.secure || isLocalHttp(req))) return null;
  return auth.sessionUser(db, sessionToken(req));
}

// Les escriptures del client necessiten una capçalera no simple, no admesa via
// formularis cross-origin. No obrim CORS; comprovem també l'origen (si existeix).
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path === '/sync') { next(); return; }
  const origin = req.header('Origin');
  const expected = `${req.protocol}://${req.get('host')}`;
  if (req.header('X-Hermes-Request') !== '1' || req.header('Sec-Fetch-Site') === 'cross-site' ||
      (origin && origin !== expected)) {
    res.status(403).json({ error: 'Petició no autoritzada' }); return;
  }
  next();
});


const asyncH = (fn: (req: Request, res: Response) => Promise<void> | void) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res)).catch(next);
};

app.set('json spaces', 2);

// ── Rate limiting bàsic (per IP, finestra fixa 60 s) ────────────────────────
// El streaming de vídeo té límit més alt per no interferir la reproducció.

const RATE_LIMIT = Number(env('RATE_LIMIT', '120')); // peticions/minut API normal
const RATE_LIMIT_STREAM = Number(env('RATE_LIMIT_STREAM', '600')); // reproducció
const isStreamPath = (p: string): boolean =>
  p.startsWith('/api/stream/') ||
  p.startsWith('/api/titles/') && /\/(stream|tracks|subtitles)/.test(p) ||
  p.startsWith('/api/episodes/');

const rateBuckets = new Map<string, { count: number; reset: number }>();

function clientIp(req: Request): string { return req.ip || req.socket.remoteAddress || ''; }

app.use('/api', (req, res, next) => {
  const now = Date.now();
  const ip = clientIp(req);
  const stream = (req.method === 'GET' || req.method === 'HEAD') && isStreamPath(req.originalUrl.split('?')[0]);
  const limit = stream ? RATE_LIMIT_STREAM : RATE_LIMIT;
  const key = `${stream ? 'stream' : 'api'}:${ip}`;
  let b = rateBuckets.get(key);
  if (!b || now >= b.reset) {
    if (rateBuckets.size >= 10_000) {
      for (const [k, v] of rateBuckets) if (now >= v.reset) rateBuckets.delete(k);
      if (rateBuckets.size >= 10_000) { res.status(429).json({ error: 'Massa peticions' }); return; }
    }
    b = { count: 0, reset: now + 60_000 };
    rateBuckets.set(key, b);
  }
  b.count++;
  res.set('X-RateLimit-Limit', String(limit));
  res.set('X-RateLimit-Remaining', String(Math.max(0, limit - b.count)));
  if (b.count > limit) {
    const retry = Math.ceil((b.reset - now) / 1000);
    res.set('Retry-After', String(retry));
    res.status(429).json({ error: 'Massa peticions. Torna-ho a provar en un minut.' });
    return;
  }
  next();
});

// Neteja periòdica dels buckets caducats
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets) if (now >= v.reset) rateBuckets.delete(k);
}, 120_000).unref();

// Limita les operacions amb scrypt (login, registre i canvis de credencials).
const authLimits = new Map<string, { count: number; reset: number }>();
function rateAuth(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const key = clientIp(req);
  let bucket = authLimits.get(key);
  if (!bucket || now >= bucket.reset) {
    if (authLimits.size >= 10000) {
      for (const [k, old] of authLimits) if (now >= old.reset) authLimits.delete(k);
      if (authLimits.size >= 10000) { res.status(429).json({ error: 'Massa intents. Torna-ho a provar més tard.' }); return; }
    }
    bucket = { count: 0, reset: now + 60_000 };
    authLimits.set(key, bucket);
  }
  if (++bucket.count > 20) {
    res.set('Retry-After', String(Math.ceil((bucket.reset - now) / 1000)));
    res.status(429).json({ error: 'Massa intents. Torna-ho a provar més tard.' }); return;
  }
  next();
}
// El límit de cos es verifica després del control d'origen i IP.
app.use(express.json({ limit: '1mb' }));

setupRemuxCleanup();

// ── Lock de remux (àudio alternatiu del contingut lliure) ───────────────────

const remuxInFlight = new Map<string, Promise<string>>();

function withRemuxLock(key: string, build: () => Promise<string>): Promise<string> {
  const existing = remuxInFlight.get(key);
  if (existing) return existing;
  const p = build().finally(() => remuxInFlight.delete(key));
  remuxInFlight.set(key, p);
  return p;
}

/** Neteja la cache de remux: fitxers de més de 30 dies + cap de 30 GB (els més vells fora). */
function setupRemuxCleanup(intervalMs = 6 * 60 * 60 * 1000): void {
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const CAP = 30 * 1024 ** 3;
  const run = () => {
    const dir = env('REMUX_DIR', '/opt/hermes/data/remux');
    if (!safeStat(dir)?.isDirectory()) return;
    let live: { p: string; mtime: number; size: number }[] = [];
    try {
      live = fs
        .readdirSync(dir)
        .map((n) => {
          const p = path.join(dir, n);
          const st = safeStat(p);
          if (!st?.isFile() || st.size <= 1024) return null;
          return { p, mtime: st.mtimeMs, size: st.size };
        })
        .filter((e): e is { p: string; mtime: number; size: number } => e !== null);
    } catch {
      return;
    }
    const now = Date.now();
    for (const e of live) {
      if (now - e.mtime > THIRTY_DAYS) {
        try {
          fs.rmSync(e.p, { force: true });
        } catch {
          /* ignore */
        }
      }
    }
    live = live.filter((e) => fs.existsSync(e.p));
    let total = live.reduce((s, e) => s + e.size, 0);
    if (total <= CAP) return;
    live.sort((a, b) => a.mtime - b.mtime);
    for (const e of live) {
      if (total <= CAP) break;
      try {
        fs.rmSync(e.p, { force: true });
        total -= e.size;
      } catch {
        /* ignore */
      }
    }
  };
  try {
    run();
  } catch {
    /* no és fatal */
  }
  setInterval(run, intervalMs).unref();
}

// ── Estàtics (frontend SPA) ─────────────────────────────────────────────────
app.use(express.static(PUBLIC_DIR, { etag: false, maxAge: 0 }));

/** Les rutes locals del reproductor no han de sortir mai de l'API pública. */
function publicTitle(title: Record<string, unknown>): Record<string, unknown> {
  const { file_path, provider_data, ...visible } = title;
  if (visible.playable || visible.is_free) visible.playable = Boolean(visible.is_free && typeof file_path === 'string' && safeStat(file_path)?.isFile());
  return visible;
}

// ── Catàleg (TMDb, contingut en català) ─────────────────────────────────────

app.get('/api/titles', (req, res) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit || '24'), 10) || 24));
  const q = String(req.query.q || '').trim();
  const type = String(req.query.type || '').trim();
  const genre = String(req.query.genre || '').trim();
  const provider = String(req.query.provider || '').trim();
  const sort = String(req.query.sort || 'popularity').trim();
  const yearRaw = String(req.query.year || '').trim();
  const freeRaw = String(req.query.free ?? '').trim();
  let animeRaw = String(req.query.anime ?? '').trim();
  if (animeRaw === '') {
    // Filtre per defecte segons la preferència de l'usuari (show_anime, per defecte actiu)
    const userId = activeUser(req);
    if (userId) {
      const prefs = dbq.getPreferences(db, userId) as { show_anime?: boolean };
      if (prefs.show_anime === false) animeRaw = '0';
    }
  }
  const data = dbq.listTitles(db, {
    q: q || undefined,
    type: type || undefined,
    genre: genre || undefined,
    provider: provider || undefined,
    direct: req.query.direct === '1',
    cinema: req.query.cinema === '1',
    sort,
    year: yearRaw ? parseInt(yearRaw, 10) || null : null,
    anime: animeRaw === '' ? null : animeRaw === '1' || animeRaw === 'true',
    free: freeRaw === '' ? null : freeRaw === '1' || freeRaw === 'true',
    page,
    limit,
  });
  res.json({ ...data, data: data.data.map(publicTitle) });
});

app.get('/api/genres', (req, res) => {
  const type = String(req.query.type || '').trim();
  const min = Math.max(1, parseInt(String(req.query.min || '3'), 10) || 3);
  res.json(dbq.listGenres(db, type || undefined, min));
});

app.get('/api/titles/:id', (req, res) => {
  const title = dbq.getTitle(db, req.params.id);
  if (!title) {
    res.status(404).json({ error: 'Títol no trobat' });
    return;
  }
  const userId = activeUser(req);
  res.json({ ...publicTitle(title), progress: userId ? dbq.getProgress(db, userId, req.params.id) : null });
});

app.get('/api/titles/:id/continue', (req, res) => {
  const title = dbq.getTitle(db, req.params.id);
  if (!title) {
    res.status(404).json({ error: 'Títol no trobat' });
    return;
  }
  const userId = activeUser(req);
  res.json(userId ? dbq.getTitleContinue(db, userId, req.params.id) : null);
});

// ── Progrés i "Continua veient" ─────────────────────────────────────────────

app.post('/api/progress', (req, res) => {
  const userId = activeUser(req);
  if (!userId) { res.status(401).json({ error: 'Cal una sessió' }); return; }
  const b = req.body || {};
  const titleId = String(b.titleId ?? b.title_id ?? b.episodeId ?? b.episode_id ?? '');
  const positionSeconds = Number(b.positionSeconds ?? b.position_seconds ?? 0);
  const completed = b.completed === true;
  if (!titleId || !dbq.getTitle(db, titleId)) {
    res.status(400).json({ error: 'Títol invàlid' });
    return;
  }
  if (!Number.isFinite(positionSeconds) || positionSeconds < 0) { res.status(400).json({ error: 'Progrés invàlid' }); return; }
  dbq.upsertProgress(db, userId, titleId, positionSeconds, completed);
  res.status(204).end();
});

app.get('/api/progress/:titleId', (req, res) => {
  const userId = activeUser(req);
  if (!userId) {
    res.status(401).json({ error: 'Cal una sessió' });
    return;
  }
  res.json(dbq.getProgress(db, userId, req.params.titleId));
});

app.get('/api/continue-watching', (req, res) => {
  const userId = activeUser(req);
  res.json(userId ? dbq.continueWatching(db, userId).map(publicTitle) : []);
});

// ── Watchlist ("La meva llista") ────────────────────────────────────────────

app.get('/api/me/watchlist/ids', (req, res) => {
  const userId = activeUser(req);
  res.json(userId ? dbq.getWatchlistIds(db, userId) : []);
});

app.get('/api/me/watchlist', (req, res) => {
  const userId = activeUser(req);
  res.json(userId ? dbq.getWatchlistTitles(db, userId).map(publicTitle) : []);
});

app.post('/api/me/watchlist/:titleId', (req, res) => {
  const userId = activeUser(req);
  if (!userId) {
    res.status(401).json({ error: 'Cal una sessió' });
    return;
  }
  if (!dbq.getTitle(db, req.params.titleId)) { res.status(404).json({ error: 'Títol no trobat' }); return; }
  res.json(dbq.setWatchlist(db, userId, req.params.titleId, true));
});

app.delete('/api/me/watchlist/:titleId', (req, res) => {
  const userId = activeUser(req);
  if (!userId) { res.status(401).json({ error: 'Cal una sessió' }); return; }
  res.json(dbq.setWatchlist(db, userId, req.params.titleId, false));
});

// ── Preferències personal ───────────────────────────────────────────────────

app.get('/api/me/preferences', (req, res) => {
  const userId = activeUser(req);
  res.json(userId ? dbq.getPreferences(db, userId) : {});
});

app.put('/api/me/preferences', (req, res) => {
  const userId = activeUser(req);
  if (!userId) { res.status(401).json({ error: 'Cal una sessió' }); return; }
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) { res.status(400).json({ error: 'Preferències invàlides' }); return; }
  dbq.setPreferences(db, userId, { ...dbq.getPreferences(db, userId), ...body });
  res.json({ ok: true });
});

// ── Compte actiu (perfil, foto, contrasenya) ────────────────────────────────

const PHOTO_MAX_BYTES = 300 * 1024;
const PHOTO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

app.get('/api/me', (req, res) => {
  const userId = activeUser(req);
  res.json(userId ? auth.getMe(db, userId) : null);
});

app.patch('/api/me', rateAuth, (req, res) => {
  const userId = activeUser(req);
  if (!userId) {
    res.status(401).json({ error: 'Cal una sessió' });
    return;
  }
  const b = req.body || {};
  const update: { displayName?: string; password?: string | null } = {};
  if (b.displayName != null) {
    const name = String(b.displayName).trim();
    const current = auth.getMe(db, userId);
    // Només valdem el format si el nom canvia (els comptes antics poden
    // tenir noms amb espais: no els bloquegem per editar la resta).
    if (name !== (current?.display_name || '') && !USERNAME_RE.test(name)) {
      res.status(400).json({ error: 'El nom ha de tenir 3-20 caràcters: lletres, números, punt, guió o guió baix' });
      return;
    }
    update.displayName = name;
  }
  if (b.password != null && b.password !== '') {
    const pwd = typeof b.password === 'string' ? b.password : '';
    if (pwd.length < 8 || pwd.length > 128) {
      res.status(400).json({ error: 'La contrasenya ha de tenir entre 8 i 128 caràcters' });
      return;
    }
    update.password = pwd;
  }
  const changesName = update.displayName != null && update.displayName !== auth.getMe(db, userId)?.display_name;
  if ((changesName || update.password != null) && !validCurrentPassword(req, userId)) {
    res.status(403).json({ error: 'La contrasenya actual no és correcta' }); return;
  }
  const r = auth.updateMe(db, userId, update);
  if (!r.ok) {
    res.status(r.error === 'Perfil no trobat' ? 404 : 409).json({ error: r.error });
    return;
  }
  if (update.password) {
    auth.revokeUserSessions(db, userId);
    setSession(req, res, userId);
  }
  res.json(auth.getMe(db, userId));
});

app.put('/api/me/avatar', (req, res) => {
  const userId = activeUser(req);
  if (!userId) {
    res.status(401).json({ error: 'Cal una sessió' });
    return;
  }
  const photo = String((req.body || {}).photo || '');
  if (!photo) {
    auth.setPhoto(db, userId, null);
    res.json({ ok: true, photo: null });
    return;
  }
  if (!PHOTO_RE.test(photo)) {
    res.status(400).json({ error: 'Format de foto no suportat (png, jpeg o webp)' });
    return;
  }
  if (photo.length > PHOTO_MAX_BYTES) {
    res.status(400).json({ error: 'La foto és massa gran (màxim ~300 KB)' });
    return;
  }
  auth.setPhoto(db, userId, photo);
  res.json({ ok: true, photo });
});

app.delete('/api/me/avatar', (req, res) => {
  const userId = activeUser(req);
  if (!userId) {
    res.status(401).json({ error: 'Cal una sessió' });
    return;
  }
  auth.setPhoto(db, userId, null);
  res.json({ ok: true, photo: null });
});

// ── Perfils i autenticació ──────────────────────────────────────────────────

app.get('/api/profiles', (req, res) => {
  const userId = activeUser(req);
  if (!userId) { res.status(401).json({ error: 'Cal una sessió' }); return; }
  res.json(auth.listProfiles(db, userId));
});

const googleSettings = googleConfig(process.env);
const google = googleSettings ? new GoogleAuth(googleSettings) : null;
function googleAvailable(req: Request): boolean {
  return !!google && req.secure && `https://${req.get('host')}` === google.config.origin;
}
const googleCookieOptions = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };
app.get('/api/auth/providers', (req, res) => {
  res.json({ google: googleAvailable(req) });
});
app.get('/api/auth/google/start', rateAuth, asyncH(async (req, res) => {
  if (!google || !googleAvailable(req)) { res.status(404).json({ error: 'Google no està disponible' }); return; }
  if (req.header('Sec-Fetch-Site') === 'cross-site') { res.status(403).json({ error: 'Petició no autoritzada' }); return; }
  res.set('Referrer-Policy', 'no-referrer');
  try {
    const { url, browser } = await google.begin();
    res.cookie(GOOGLE_COOKIE, browser, { ...googleCookieOptions, maxAge: GOOGLE_FLOW_AGE });
    res.redirect(303, url);
  } catch { res.redirect(303, `${google.config.origin}/?auth=google-error`); }
}));
app.get('/api/auth/google/callback', rateAuth, asyncH(async (req, res) => {
  if (!google || !googleAvailable(req)) { res.status(404).json({ error: 'Google no està disponible' }); return; }
  res.set('Referrer-Policy', 'no-referrer');
  const cookies = (req.header('Cookie') || '').split(';').map(c => c.trim()).filter(c => c.startsWith(`${GOOGLE_COOKIE}=`));
  const browser = cookies.length === 1 ? cookies[0].slice(GOOGLE_COOKIE.length + 1) : '';
  res.clearCookie(GOOGLE_COOKIE, googleCookieOptions);
  try {
    const identity = await google.finish(req.query.state, browser, req.query.error ? null : req.query.code);
    setSession(req, res, googleUser(db, identity));
    res.redirect(303, `${google.config.origin}/`);
  } catch {
    // Do not log provider errors, codes, tokens or secrets.
    res.redirect(303, `${google.config.origin}/?auth=google-error`);
  }
}));

const USERNAME_RE = /^[a-zA-Z0-9._-]{3,20}$/;
function validCurrentPassword(req: Request, userId: string): boolean {
  const password = req.body?.currentPassword;
  return typeof password === 'string' && password.length <= 1024 && auth.verifyCurrentPassword(db, userId, password);
}
function ownsProfile(req: Request, res: Response): string | null {
  const userId = activeUser(req);
  if (!userId) { res.status(401).json({ error: 'Cal una sessió' }); return null; }
  if (userId !== req.params.id) { res.status(403).json({ error: 'Operació no autoritzada' }); return null; }
  if (!validCurrentPassword(req, userId)) { res.status(403).json({ error: 'La contrasenya actual no és correcta' }); return null; }
  return userId;
}

app.post('/api/profiles', rateAuth, (req, res) => {
  if (!checkPrivateTransport(req, res)) return;
  const name = String((req.body || {}).displayName || '').trim();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name) {
    res.status(400).json({ error: "El nom d'usuari és obligatori" });
    return;
  }
  if (!USERNAME_RE.test(name)) {
    res.status(400).json({ error: "El nom ha de tenir 3-20 caràcters: lletres, números, punt, guió o guió baix" });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'La contrasenya ha de tenir entre 8 i 128 caràcters' });
    return;
  }
  if (auth.getUserByName(db, name)) {
    res.status(409).json({ error: 'Aquest nom ja existeix' });
    return;
  }
  const profile = auth.createProfile(db, name, password);
  setSession(req, res, profile.id);
  res.status(201).json(auth.getMe(db, profile.id));
});

// Hash fictici per reduir la diferència temporal entre comptes existents/inexistents.
const DUMMY_HASH = auth.hashPassword(crypto.randomBytes(32).toString('hex'));
app.post('/api/login', rateAuth, (req, res) => {
  if (!checkPrivateTransport(req, res)) return;
  const name = String((req.body || {}).displayName || '').trim();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name || name.length > 128 || !password || password.length > 1024) { res.status(401).json({ error: 'Nom o contrasenya incorrectes' }); return; }
  const user = auth.getUserByName(db, name);
  const valid = auth.verifyPassword(password, user?.password_hash || DUMMY_HASH);
  if (!valid || !user?.password_hash) {
    res.status(401).json({ error: 'Nom o contrasenya incorrectes' });
    return;
  }
  setSession(req, res, user.id);
  res.json(auth.getMe(db, user.id));
});

app.post('/api/logout', (req, res) => {
  clearSession(req, res);
  res.status(204).end();
});

app.delete('/api/profiles/:id', rateAuth, (req, res) => {
  const id = ownsProfile(req, res);
  if (!id) return;
  const deleted = auth.deleteProfile(db, id);
  if (!deleted) {
    res.status(404).json({ error: 'Perfil no trobat' });
    return;
  }
  clearSession(req, res);
  res.json({ deleted: true, currentDestroyed: true });
});

app.patch('/api/profiles/:id', rateAuth, (req, res) => {
  const id = ownsProfile(req, res);
  if (!id) return;
  const name = String((req.body || {}).displayName || '');
  if (!USERNAME_RE.test(name.trim())) {
    res.status(400).json({ error: "El nom ha de tenir 3-20 caràcters: lletres, números, punt, guió o guió baix" });
    return;
  }
  const r = auth.renameProfile(db, id, name);
  if (!r.ok) {
    res.status(r.error === 'Perfil no trobat' ? 404 : 400).json({ error: r.error });
    return;
  }
  res.json({ id, display_name: name.trim() });
});

// ── Sincronització del catàleg ──────────────────────────────────────────────

app.get('/api/sync/status', (req, res) => {
  const { lastError, ...visible } = syncStatus(db);
  res.json({ ...visible, failed: !!lastError, sources: sourceSyncStatus(db) });
});

app.post('/api/sync', (req, res) => {
  // Només l'operador del servidor, mai un compte normal, pot forçar un cicle.
  const expected = env('SYNC_ADMIN_TOKEN');
  const supplied = (req.header('Authorization') || '').match(/^Bearer (.+)$/)?.[1] || '';
  const hash = (value: string) => crypto.createHash('sha256').update(value).digest();
  if (!expected || !supplied || !crypto.timingSafeEqual(hash(expected), hash(supplied))) {
    res.status(403).json({ error: 'Operació no autoritzada' }); return;
  }
  if (!checkPrivateTransport(req, res)) return;
  void runCatalogSync(db);
  res.json({ ok: true });
});

app.get('/api/stats', (req, res) => {
  res.json(dbq.libraryStats(db));
});

// ── Reproductor (només contingut lliure amb fitxer local) ───────────────────

function playableTitle(id: string): Record<string, unknown> | null {
  const t = dbq.getTitle(db, id);
  if (!t || !t.is_free || !t.file_path) return null;
  const file = String(t.file_path);
  return safeStat(file)?.isFile() ? { ...t, file } : null;
}

async function handleTracks(req: Request, res: Response): Promise<void> {
  const t = playableTitle(req.params.id);
  if (!t) {
    res.status(404).json({ error: 'Contingut no reproduïble' });
    return;
  }
  try {
    res.json(await ff.getTracks(String(t.file)));
  } catch (e) {
    console.error('Pistes:', e);
    res.status(500).json({ error: 'No s’han pogut llegir les pistes' });
  }
}

async function handleEmbeddedSubtitle(req: Request, res: Response): Promise<void> {
  const t = playableTitle(req.params.id);
  if (!t) {
    res.status(404).json({ error: 'Contingut no reproduïble' });
    return;
  }
  const idx = parseInt(req.params.idx, 10);
  if (!Number.isInteger(idx)) {
    res.status(400).json({ error: 'Índex invàlid' });
    return;
  }
  try {
    const tracks = await ff.getTracks(String(t.file));
    const sub = (tracks.subtitles || []).find((s) => s.index === idx);
    if (!sub) {
      res.status(404).json({ error: 'Subtítol no trobat' });
      return;
    }
    const vtt = await ff.extractEmbeddedSubtitleVtt(String(t.file), sub.mapPos);
    res.set('Content-Type', 'text/vtt; charset=utf-8');
    res.set('Cache-Control', 'no-store');
    res.send(vtt);
  } catch (e) {
    console.error('Subtítols:', e);
    res.status(500).json({ error: 'Subtítol no disponible' });
  }
}

// ── Rutes de reproducció (àlies /api/episodes per compatibilitat client) ────

app.get('/api/titles/:id/tracks', asyncH(handleTracks));
app.get('/api/episodes/:id/tracks', asyncH(handleTracks));
app.get('/api/titles/:id/subtitles/embedded/:idx', asyncH(handleEmbeddedSubtitle));
app.get('/api/episodes/:id/subtitles/embedded/:idx', asyncH(handleEmbeddedSubtitle));

app.post('/api/episodes/:id/prefetch', (req, res) => {
  const t = playableTitle(req.params.id);
  if (!t) {
    res.json({ ok: false });
    return;
  }
  void (async () => {
    try {
      const tracks = await ff.getTracks(String(t.file));
      if (tracks.audios.length <= 1) return;
      const remuxDir = ensureDir(env('REMUX_DIR', '/opt/hermes/data/remux'));
      const key = String(t.id);
      const alts = tracks.audios.slice(1);
      let i = 0;
      const worker = (): Promise<void> => {
        const a = alts[i++];
        if (!a) return Promise.resolve();
        const lockKey = `${key}_a${a.index}`;
        return withRemuxLock(lockKey, () => ff.buildRemuxFile(String(t.file), tracks, a.index, remuxDir, key))
          .catch(() => {})
          .then(worker);
      };
      const workers = Array.from({ length: Math.min(2, alts.length) }, () => worker());
      await Promise.all(workers);
    } catch {
      /* es prefereix no fer fallar el client */
    }
  })();
  res.json({ ok: true });
});

// ── Streaming ───────────────────────────────────────────────────────────────

function streamFileWithRange(res: Response, file: string, mime: string): void {
  const stat = fs.statSync(file);
  const total = stat.size;
  const range = res.req.headers.range;
  res.set('Accept-Ranges', 'bytes');
  res.set('Content-Type', mime);
  if (!range) {
    res.set('Content-Length', String(total));
    res.status(200);
    const streamAll = fs.createReadStream(file);
    res.on('close', () => streamAll.destroy());
    streamAll.pipe(res);
    return;
  }
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  const unsatisfiable = () => { res.set('Content-Range', `bytes */${total}`); res.status(416).end(); };
  if (!m || (!m[1] && !m[2]) || total === 0) { unsatisfiable(); return; }
  let start: number, end: number;
  if (!m[1]) {
    const suffix = Number(m[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) { unsatisfiable(); return; }
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Number(m[2]) : total - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= total || end < start) { unsatisfiable(); return; }
    end = Math.min(end, total - 1);
  }
  res.status(206);
  res.set('Content-Range', `bytes ${start}-${end}/${total}`);
  res.set('Content-Length', String(end - start + 1));
  const stream = fs.createReadStream(file, { start, end });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

/** Stream d'un títol lliure ja resol·lat (amb fitxer existent). */
async function streamTitle(res: Response, t: Record<string, unknown>, audioRaw: string | null | undefined): Promise<void> {
  const file = String(t.file);
  if (audioRaw != null && audioRaw !== '' && !/^\d+$/.test(audioRaw)) { res.status(400).json({error:'Pista invàlida'}); return; }
  const audio = audioRaw != null && audioRaw !== '' ? Number(audioRaw) : null;
  if (audio !== null && !Number.isSafeInteger(audio)) { res.status(400).json({error:'Pista invàlida'}); return; }

  if (audio == null) {
    streamFileWithRange(res, file, ff.videoMime(file));
    return;
  }

  // Àudio alternatiu: remux a la cache i servir amb Range.
  const key = String(t.id);
  const remuxDir = ensureDir(env('REMUX_DIR', '/opt/hermes/data/remux'));
  const cached = path.join(remuxDir, `${key}_a${audio}.mp4`);
  if (fs.existsSync(cached) && fs.statSync(cached).size > 1024) {
    streamFileWithRange(res, cached, 'video/mp4');
    return;
  }
  try {
    const tracks = await ff.getTracks(file);
    if (!tracks.audios.some((a) => a.index === audio)) {
      res.status(404).json({ error: 'Pista d\'àudio no trobada' });
      return;
    }
    const lockKey = `${key}_a${audio}`;
    const built = await withRemuxLock(lockKey, () => ff.buildRemuxFile(file, tracks, audio, remuxDir, key));
    streamFileWithRange(res, built, 'video/mp4');
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      res.status(404).json({ error: 'Pista d\'àudio no trobada' });
      return;
    }
    console.error('Remux:', e);
    res.status(500).json({ error: 'No s’ha pogut generar el remux' });
  }
}

function handleStream(res: Response, id: string, audio: string | null | undefined): Promise<void> {
  const t = playableTitle(id);
  if (!t) {
    res.status(404).json({ error: 'Contingut no reproduïble' });
    return Promise.resolve();
  }
  return streamTitle(res, t, audio);
}

// Rutes de streaming antigues: mantenides com a àlies.
app.get('/api/stream/:id', asyncH(async (req, res) => {
  await handleStream(res, req.params.id, req.query.audio as string | undefined);
}));

app.get('/api/titles/:titleId/stream/:episodeId', asyncH(async (req, res) => {
  await handleStream(res, req.params.titleId, req.query.audio as string | undefined);
}));

// ── Fallback API ────────────────────────────────────────────────────────────
app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) { next(err); return; }
  console.error('Error API:', err);
  const status = (err as { status?: number })?.status;
  if (status === 400 || status === 413) res.status(status).json({ error: 'Petició invàlida' });
  else res.status(500).json({ error: 'Error intern' });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta no trobada' });
});

// ── Fallback SPA: qualsevol ruta (recàrrega de pàgina, enllaç directe) ──────
// /cataleg, /pelicules, /usuari, /detall/:id... han de servir l'app en lloc
// de donar «Cannot GET». Les rutes /api ja han estat ateses més amunt.
const INDEX_HTML = path.join(PUBLIC_DIR, 'index.html');
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'Ruta no trobada' });
    return;
  }
  res.sendFile(INDEX_HTML, (err) => {
    if (err && !res.headersSent) {
      res.status(err.name === 'ECONNABORTED' ? 500 : 500).end();
    }
  });
});

// ── Arrencada ───────────────────────────────────────────────────────────────

const PORT = Number(env('PORT', '3000'));
app.listen(PORT, env('HOST', '127.0.0.1'), () => {
  console.log(`Hermes API escoltant a http://127.0.0.1:${PORT} (DB: ${DB_PATH})`);
  startCatalogSync(db);
  if (env('TMDB_API_KEY')) startCinemaSync(db);
});

export { db };
