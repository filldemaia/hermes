import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './util';

export interface ProgressState {
  position_seconds: number;
  completed: boolean;
}

export function openDb(dbPath: string): Database.Database {
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma(`busy_timeout = ${Number(env('DB_BUSY_TIMEOUT', '10000'))}`);
  return db;
}

/**
 * Esquema v2: catàleg TMDb de produccions originals en català.
 * Els títols ja no neixen de fitxers del disc: el sincronitzador els baixa
 * de TMDb. La reproducció local queda reservada a contingut lliure (is_free).
 */
function searchText(value: unknown): string {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'");
}

function verifiedSource(provider: unknown, type: unknown, kind: unknown, url: unknown): number {
  if (typeof url !== 'string') return 0;
  if (provider === '3cat' && kind === 'free') {
    return Number(type === 'movie'
      ? /^https:\/\/www\.3cat\.cat\/3cat\/[a-z0-9][a-z0-9_-]*\/video\/[1-9][0-9]*\/$/i.test(url)
      : type === 'series' && /^https:\/\/www\.3cat\.cat\/3cat\/[a-z0-9][0-9a-z_-]*\/$/i.test(url));
  }
  if (provider === 'rtve' && kind === 'free') return Number(type === 'movie'
    ? /^https:\/\/www\.rtve\.es\/play\/videos\/[a-z0-9-]+\/[a-z0-9-]+\/[1-9][0-9]*\/$/.test(url)
    : type === 'series' && /^https:\/\/www\.rtve\.es\/play\/videos\/[a-z0-9-]+\/$/.test(url));
  if (provider === 'ib3' && kind === 'free') return Number(type === 'series' && ['https://totib3.org/play/tv/envidateva','https://totib3.org/play/tv/favaritx','https://totib3.org/play/tv/jahoval'].includes(url));
  if (provider === 'apunt' && kind === 'free') return Number(type === 'movie' && url === 'https://www.apuntmedia.es/documentals/hercules-cent-anys-d-un-mite_134_1603783.html');
  if (provider === 'wikimedia' && kind === 'free') return Number(type === 'movie' && url === 'https://commons.wikimedia.org/wiki/File:El_valenci%C3%A0_a_Alacant_Una_hist%C3%B2ria_amagada.ogv');
  if (provider === 'beteve' && kind === 'free') return Number(type === 'series' && url === 'https://beteve.cat/oh-my-goig/t1-omg/');
  if (provider === 'directa' && kind === 'free') return Number(type === 'movie' && url === 'https://directa.cat/la-directa-estrena-el-documental-sobre-la-lluita-de-casa-orsola/');
  if (provider === 'creaciopositiva' && kind === 'free') return Number(type === 'movie' && url === 'https://www.creacionpositiva.org/ca/sensibilitzacio-i-incidencia-politica/lesbofobia-documental/');
  if (provider === 'cccb' && kind === 'free') return Number(type === 'movie' && ['https://www.cccb.org/ca/w/videos/el-bon-auguri','https://www.cccb.org/ca/w/videos/la-ciutat-a-la-vora','https://www.cccb.org/ca/w/videos/somorrostro-en-tres-actes'].includes(url));
  if (provider === 'caixaforum' && kind === 'free') return Number(type === 'movie'
    ? /^https:\/\/caixaforumplus\.org\/v\/[a-z0-9-]+$/.test(url)
    : type === 'series' && /^https:\/\/caixaforumplus\.org\/c\/[a-z0-9-]+$/.test(url));
  if (provider === 'primevideo') return Number(type === 'movie' && (
    kind === 'flatrate' && (/^https:\/\/www\.primevideo\.com\/-\/es\/detail\/[A-Z0-9]{26}\?tr=es$/.test(url) || url === 'https://www.primevideo.com/-/es/detail/0KC3LU5HN595DFMQ6TYT8OUALT') ||
    kind === 'rent' && url !== 'https://www.primevideo.com/-/es/detail/0KC3LU5HN595DFMQ6TYT8OUALT' && /^https:\/\/www\.primevideo\.com\/-\/es\/detail\/[A-Z0-9]{26}$/.test(url)));
  if (provider === 'filmin' && type === 'series') return Number(kind === 'flatrate' && (url === 'https://www.filmin.cat/serie/sicilia-sense-morts' || url === 'https://www.filmin.cat/serie/treufoc'));
  if (provider === 'filmin') return Number(type === 'movie' && (
    kind === 'flatrate' && url !== 'https://www.filmin.cat/pelicula/la-vida-es-verdi' && (/^https:\/\/www\.filmin\.(?:cat|es)\/(?:pelicula|curt)\/[a-z0-9-]+$/.test(url) || url === 'https://www.filmin.es/corto/finca-regia') ||
    kind === 'rent' && url === 'https://www.filmin.cat/pelicula/la-vida-es-verdi'));
  if (provider === 'movistar') return Number(type === 'movie' && kind === 'flatrate' &&
    (/^https:\/\/www\.movistarplus\.es\/cine\/[a-z0-9-]+\/ficha\?id=[1-9][0-9]*&tipo=E$/.test(url) || url === 'https://www.movistarplus.es/documentales/quien-mato-a-cachou/ficha?id=3404018&tipo=E'));
  if (provider === 'mubi') return Number(type === 'movie' && kind === 'flatrate' &&
    /^https:\/\/mubi\.com\/es\/es\/films\/[a-z0-9-]+$/.test(url));
  if (provider === 'apple') return Number(type === 'movie' && (kind === 'rent' || kind === 'buy') &&
    /^https:\/\/tv\.apple\.com\/es\/movie\/[a-z0-9-]+\/umc\.cmc\.[a-z0-9]+\?playableId=tvs\.sbd\.9001:[1-9][0-9]*$/.test(url));
  return Number(provider === 'netflix' && kind === 'flatrate' &&
    /^https:\/\/www\.netflix\.com\/es\/title\/[1-9][0-9]*$/.test(url));
}
const VERIFIED_SOURCE = "s.updated_at >= datetime('now', CASE WHEN s.provider IN ('primevideo','filmin','movistar','cccb','wikimedia','ib3','apunt','creaciopositiva','beteve','directa') THEN '-2 days' ELSE '-7 days' END) AND verified_source(s.provider, t.type, s.kind, s.url) = 1 AND (s.url <> 'https://www.primevideo.com/-/es/detail/0KC3LU5HN595DFMQ6TYT8OUALT' OR (s.provider='primevideo' AND s.kind='flatrate' AND t.id='tmdb-movie-742472' AND t.year=2020 AND t.original_language='ca')) AND (s.url <> 'https://www.movistarplus.es/cine/ningu-borda/ficha?id=4445899&tipo=E' OR (s.provider='movistar' AND s.kind='flatrate' AND t.id='tmdb-movie-1557169' AND t.year=2025 AND t.original_language='ca')) AND (s.url <> 'https://www.movistarplus.es/documentales/quien-mato-a-cachou/ficha?id=3404018&tipo=E' OR (s.provider='movistar' AND s.kind='flatrate' AND t.id='tmdb-movie-1271626' AND t.year=2024 AND t.original_language='ca')) AND (s.url <> 'https://www.filmin.cat/serie/treufoc' OR (s.provider='filmin' AND s.kind='flatrate' AND t.id='tmdb-series-112592' AND t.year=2017 AND t.original_language='ca')) AND (s.url <> 'https://www.filmin.cat/serie/sicilia-sense-morts' OR (s.provider='filmin' AND s.kind='flatrate' AND t.id='tmdb-series-218669' AND t.year=2022 AND t.original_language='ca')) AND (s.provider <> 'filmin' OR s.kind <> 'rent' OR (t.id='tmdb-movie-1634018' AND t.year=2026 AND t.original_language='ca')) AND (s.url <> 'https://www.filmin.es/corto/finca-regia' OR (s.provider='filmin' AND t.id='tmdb-movie-848512' AND t.year=2020)) AND (s.provider <> 'apunt' OR (t.id='tmdb-movie-1314234' AND t.year=2023 AND t.original_language='ca')) AND (s.provider <> 'beteve' OR (t.id='tmdb-series-295451' AND t.year=2017 AND t.original_language='ca' AND s.url='https://beteve.cat/oh-my-goig/t1-omg/')) AND (s.provider <> 'directa' OR (t.id='tmdb-movie-1622885' AND t.year=2025 AND t.original_language='ca' AND s.kind='free' AND s.url='https://directa.cat/la-directa-estrena-el-documental-sobre-la-lluita-de-casa-orsola/')) AND (s.provider <> 'creaciopositiva' OR (t.id='tmdb-movie-679820' AND t.year=2019 AND t.original_language='ca' AND s.url='https://www.creacionpositiva.org/ca/sensibilitzacio-i-incidencia-politica/lesbofobia-documental/')) AND (s.provider <> 'cccb' OR ((t.id='tmdb-movie-1298458' AND t.year=2024 AND s.url='https://www.cccb.org/ca/w/videos/el-bon-auguri') OR (t.id='tmdb-movie-1123680' AND t.year=2022 AND s.url='https://www.cccb.org/ca/w/videos/la-ciutat-a-la-vora') OR (t.id='tmdb-movie-1107012' AND t.year=2023 AND t.original_language='ca' AND t.type='movie' AND s.kind='free' AND s.url='https://www.cccb.org/ca/w/videos/somorrostro-en-tres-actes'))) AND (s.provider <> 'wikimedia' OR t.id = 'tmdb-movie-1306345') AND (s.provider <> 'ib3' OR ((t.id = 'tmdb-series-323172' AND t.year=2018 AND s.url='https://totib3.org/play/tv/envidateva') OR (t.id='tmdb-series-282772' AND t.year=2025 AND s.url='https://totib3.org/play/tv/favaritx') OR (t.id='tmdb-series-338054' AND t.year=2014 AND s.url='https://totib3.org/play/tv/jahoval')))";

export function registerCatalogueFunctions(db: Database.Database): void {
  db.function('verified_source', { deterministic: true }, verifiedSource);
  db.function('search_text', { deterministic: true }, searchText);
}

export function initSchema(db: Database.Database): void {
  registerCatalogueFunctions(db);
  // Migració v1→v2 (condicional, només si hi ha esquema antic centrat en fitxers).
  // El catàleg nou el reconstrueix el sincronitzador TMDb.
  const tcols = (db.prepare('PRAGMA table_info(titles)').all() as { name: string }[]).map((c) => c.name);
  const oldTitles = tcols.length > 0 && !tcols.includes('tmdb_id');
  const wpCols = (db.prepare('PRAGMA table_info(watch_progress)').all() as { name: string }[]).map((c) => c.name);
  const oldWp = wpCols.length > 0 && !wpCols.includes('title_id');
  if (oldWp) db.exec('DROP TABLE watch_progress;');
  if (oldTitles) db.exec('DROP TABLE IF EXISTS watchlist; DROP TABLE titles;');
  db.exec(`
DROP TABLE IF EXISTS episodes;
DROP TABLE IF EXISTS scan_jobs;
DROP TABLE IF EXISTS quarantine;
DROP TABLE IF EXISTS metadata_cache;
`);

  db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  password_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS oidc_identities (
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (issuer, subject),
  UNIQUE (issuer, user_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS titles (
  id TEXT PRIMARY KEY,              -- tmdb-movie-27205 / tmdb-tv-14743
  tmdb_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('movie', 'series')),
  original_title TEXT NOT NULL,
  catalan_title TEXT,
  year INTEGER,
  synopsis_ca TEXT,
  poster_url TEXT,
  backdrop_url TEXT,
  genres TEXT NOT NULL DEFAULT '[]',
  original_language TEXT,
  popularity REAL NOT NULL DEFAULT 0,
  vote_average REAL NOT NULL DEFAULT 0,
  is_anime INTEGER NOT NULL DEFAULT 0,
  has_ca INTEGER NOT NULL DEFAULT 0,     -- idioma/traducció segons TMDb; no demostra un doblatge
  is_free INTEGER NOT NULL DEFAULT 0,    -- contingut de drets lliures: reproduïble
  file_path TEXT,                        -- fitxer local (només contingut lliure)
  provider_data TEXT,                    -- JSON watch/providers (regió ES)
  details_synced INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(type, tmdb_id)
);

CREATE TABLE IF NOT EXISTS watch_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  position_seconds INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, title_id)
);

CREATE TABLE IF NOT EXISTS watchlist (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, title_id)
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sync_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS title_sources (
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,                -- '3cat', 'filmincat', ...
  kind TEXT NOT NULL DEFAULT 'link',     -- 'free' | 'flatrate' | 'rent' | 'buy' | 'link'
  url TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (title_id, provider)
);

CREATE TABLE IF NOT EXISTS cinema_sessions (
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL,
  cinema_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  venue TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  region TEXT NOT NULL,
  source_updated TEXT NOT NULL,
  checked_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (title_id, cinema_id, date)
);
CREATE INDEX IF NOT EXISTS idx_cinema_date ON cinema_sessions(date, title_id);

CREATE INDEX IF NOT EXISTS idx_titles_type ON titles(type);
CREATE INDEX IF NOT EXISTS idx_titles_year ON titles(year);
CREATE INDEX IF NOT EXISTS idx_titles_popularity ON titles(popularity DESC);
CREATE INDEX IF NOT EXISTS idx_titles_created ON titles(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_titles_sort_title
  ON titles(COALESCE(NULLIF(catalan_title, ''), original_title) COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_titles_anime ON titles(is_anime);
CREATE INDEX IF NOT EXISTS idx_titles_details ON titles(details_synced);
CREATE INDEX IF NOT EXISTS idx_watchlist_user ON watchlist(user_id);
`);

  // Migracions suaus
  const cols = (db.prepare('PRAGMA table_info(users)').all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes('password_hash')) {
    db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }
  if (!cols.includes('photo')) {
    db.exec('ALTER TABLE users ADD COLUMN photo TEXT');
  }
  const tcol = (db.prepare('PRAGMA table_info(titles)').all() as { name: string }[]).map((c) => c.name);
  if (tcol.includes('tmdb_id') && !tcol.includes('runtime')) {
    db.exec('ALTER TABLE titles ADD COLUMN runtime INTEGER');
  }
  if (!tcol.includes('details_checked_at')) db.exec('ALTER TABLE titles ADD COLUMN details_checked_at TEXT');
  if (!tcol.includes('providers_checked_at')) db.exec('ALTER TABLE titles ADD COLUMN providers_checked_at TEXT');
  if (!tcol.includes('details_missing_at')) db.exec('ALTER TABLE titles ADD COLUMN details_missing_at TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS idx_titles_original_language ON titles(original_language)');

  migrateGenresToCa(db);
}

/** Gèneres TMDb en anglès → català (TMDb no té traducció ca dels gèneres). */
const GENRE_EN_TO_CA: Record<string, string> = {
  'Action': 'Acció',
  'Adventure': 'Aventura',
  'Animation': 'Animació',
  'Comedy': 'Comèdia',
  'Crime': 'Crim',
  'Documentary': 'Documental',
  'Drama': 'Drama',
  'Family': 'Familiar',
  'Fantasy': 'Fantasia',
  'History': 'Història',
  'Horror': 'Terror',
  'Music': 'Música',
  'Mystery': 'Misteri',
  'Romance': 'Romàntic',
  'Science Fiction': 'Ciència-ficció',
  'TV Movie': 'Pel·lícula de televisió',
  'War': 'Bèl·lica',
  'Action & Adventure': 'Acció i aventura',
  'Kids': 'Infantil',
  'News': 'Notícies',
  'Reality': 'Realitat',
  'Sci-Fi & Fantasy': 'Ciència-ficció i fantasia',
  'Soap': 'Telenovel·la',
  'Talk': 'Tertúlia',
  'War & Politics': 'Guerra i política',
};

/** Converteix una vegada els gèneres guardats en anglès a català (idempotent). */
function migrateGenresToCa(db: Database.Database): void {
  const rows = db.prepare('SELECT id, genres FROM titles').all() as { id: string; genres: string }[];
  const upd = db.prepare('UPDATE titles SET genres = ? WHERE id = ?');
  for (const r of rows) {
    let arr: unknown[];
    try {
      arr = JSON.parse(r.genres || '[]');
    } catch {
      continue;
    }
    if (!Array.isArray(arr)) continue;
    const mapped = arr.map((g) => (typeof g === 'string' ? GENRE_EN_TO_CA[g] || g : g));
    if (JSON.stringify(mapped) !== JSON.stringify(arr)) {
      upd.run(JSON.stringify(mapped), r.id);
    }
  }
}

export function tmdbRowId(type: 'movie' | 'series', tmdbId: number): string {
  return `tmdb-${type}-${tmdbId}`;
}

// ── Estat de sincronització ─────────────────────────────────────────────────

export function getSyncState(db: Database.Database, key: string): string | null {
  const r = db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key) as { value: string } | undefined;
  return r?.value ?? null;
}

export function setSyncState(db: Database.Database, key: string, value: string): void {
  db.prepare(
    `INSERT INTO sync_state (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  ).run(key, value);
}

// ── Upserts del sincronitzador ──────────────────────────────────────────────

export interface CatalogUpsert {
  tmdbId: number;
  type: 'movie' | 'series';
  originalTitle: string;
  catalanTitle: string | null;
  year: number | null;
  synopsisCa: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  genres: string[];
  originalLanguage: string | null;
  popularity: number;
  voteAverage: number;
  hasCa: number;
  isAnime: number;
  providerData?: string | null; // undefined: resposta incompleta, conserva l'última verificació
  detailsSynced: number;
  runtime?: number | null;
}

export function upsertCatalogTitle(db: Database.Database, t: CatalogUpsert): void {
  db.prepare(
    `INSERT INTO titles (id, tmdb_id, type, original_title, catalan_title, year, synopsis_ca, poster_url, backdrop_url,
                         genres, original_language, popularity, vote_average, is_anime, has_ca, is_free, file_path,
                         provider_data, runtime, details_synced, details_checked_at, providers_checked_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       original_title = excluded.original_title,
       catalan_title = COALESCE(excluded.catalan_title, titles.catalan_title),
       year = COALESCE(excluded.year, titles.year),
       synopsis_ca = COALESCE(excluded.synopsis_ca, titles.synopsis_ca),
       poster_url = COALESCE(excluded.poster_url, titles.poster_url),
       backdrop_url = COALESCE(excluded.backdrop_url, titles.backdrop_url),
       genres = CASE WHEN excluded.genres != '[]' THEN excluded.genres ELSE titles.genres END,
       original_language = CASE WHEN excluded.details_synced = 1 OR titles.original_language IS NULL OR titles.original_language = 'ca'
                                THEN COALESCE(excluded.original_language, titles.original_language)
                                ELSE titles.original_language END,
       popularity = excluded.popularity,
       vote_average = excluded.vote_average,
       is_anime = CASE WHEN excluded.details_synced = 1 THEN excluded.is_anime ELSE titles.is_anime END,
       has_ca = CASE WHEN excluded.details_synced = 1 THEN excluded.has_ca ELSE MAX(titles.has_ca, excluded.has_ca) END,
       provider_data = CASE WHEN excluded.providers_checked_at IS NOT NULL THEN excluded.provider_data ELSE titles.provider_data END,
       runtime = COALESCE(excluded.runtime, titles.runtime),
       details_synced = CASE WHEN excluded.details_synced = 0 AND excluded.original_language = 'ca'
                                  AND COALESCE(titles.original_language, '') != 'ca' THEN 0
                             ELSE MAX(titles.details_synced, excluded.details_synced) END,
       details_checked_at = COALESCE(excluded.details_checked_at, titles.details_checked_at),
       details_missing_at = CASE WHEN excluded.details_synced = 1 THEN NULL ELSE titles.details_missing_at END,
       providers_checked_at = COALESCE(excluded.providers_checked_at, titles.providers_checked_at),
       updated_at = datetime('now')`
  ).run(
    tmdbRowId(t.type, t.tmdbId),
    t.tmdbId,
    t.type,
    t.originalTitle,
    t.catalanTitle,
    t.year,
    t.synopsisCa,
    t.posterUrl,
    t.backdropUrl,
    JSON.stringify(t.genres),
    t.originalLanguage,
    t.popularity,
    t.voteAverage,
    t.isAnime,
    t.hasCa,
    t.providerData ?? null,
    t.runtime ?? null,
    t.detailsSynced,
    t.detailsSynced ? new Date().toISOString() : null,
    t.detailsSynced && t.providerData !== undefined ? new Date().toISOString() : null
  );
}

/** Noves fitxes i originals amb metadades o disponibilitat antigues. */
const DETAILS_DUE = `(details_synced = 0 OR (original_language = 'ca' AND (
  details_checked_at IS NULL OR datetime(details_checked_at) <= datetime('now', '-7 days') OR
  providers_checked_at IS NULL OR datetime(providers_checked_at) <= datetime('now', '-7 days'))))
  AND (details_missing_at IS NULL OR datetime(details_missing_at) <= datetime('now', '-7 days'))`;

export function pendingDetails(db: Database.Database): { id: string; tmdb_id: number; type: string }[] {
  return db.prepare(`SELECT id, tmdb_id, type FROM titles WHERE ${DETAILS_DUE}
    ORDER BY details_checked_at ASC, popularity DESC`).all() as { id: string; tmdb_id: number; type: string }[];
}

export function countPendingDetails(db: Database.Database): number {
  return (db.prepare(`SELECT COUNT(*) AS c FROM titles WHERE ${DETAILS_DUE}`).get() as { c: number }).c;
}

/** Refresca la classificació sense esborrar la llista o el progrés d'usuaris. */
export function markMissingDetails(db: Database.Database, id: string): void {
  db.prepare('UPDATE titles SET details_missing_at = ? WHERE id = ?').run(new Date().toISOString(), id);
}

export function countMissingDetails(db: Database.Database): number {
  return (db.prepare("SELECT COUNT(*) AS c FROM titles WHERE original_language = 'ca' AND details_missing_at IS NOT NULL").get() as { c: number }).c;
}

export function markNonCatalanTitle(db: Database.Database, id: string, language: string): void {
  db.prepare(`UPDATE titles SET original_language = ?, details_synced = 1, details_checked_at = ?, details_missing_at = NULL WHERE id = ?`)
    .run(language, new Date().toISOString(), id);
}

// ── Consultes del catàleg (frontend) ────────────────────────────────────────

export interface TitleFilters {
  q?: string;
  type?: string;
  genre?: string;
  year?: number | null;
  anime?: boolean | null;
  free?: boolean | null;
  provider?: string;
  direct?: boolean;
  cinema?: boolean;
  sort?: string;
  page: number;
  limit: number;
}

const SORTS: Record<string, string> = {
  popularity: 't.popularity DESC',
  new: 't.created_at DESC, t.popularity DESC',
  year: 't.year DESC, t.popularity DESC',
  rating: 't.vote_average DESC, t.popularity DESC',
  title: 'COALESCE(NULLIF(t.catalan_title, \'\'), t.original_title) COLLATE NOCASE ASC',
};

export function listTitles(db: Database.Database, f: TitleFilters): { data: Record<string, unknown>[]; total: number; page: number; totalPages: number } {
  // Include all Catalan originals, including works with no poster.
  const where: string[] = ["t.original_language = 'ca'"];
  const params: unknown[] = [];
  if (f.direct || f.provider) {
    where.push(`EXISTS (SELECT 1 FROM title_sources s WHERE s.title_id = t.id AND ${VERIFIED_SOURCE}${f.provider ? ' AND s.provider = lower(?)' : ''})`);
    if (f.provider) params.push(f.provider);
  }
  if (f.cinema) {
    where.push("EXISTS (SELECT 1 FROM cinema_sessions c WHERE c.title_id=t.id AND "+CURRENT_CINEMA+")");
    params.push(cinemaDay());
  }
  if (f.type === 'movie' || f.type === 'series') {
    where.push('t.type = ?');
    params.push(f.type);
  }
  if (f.genre) {
    where.push("EXISTS (SELECT 1 FROM json_each(t.genres) g WHERE g.value = ?)");
    params.push(f.genre);
  }
  if (f.year) {
    where.push('t.year = ?');
    params.push(f.year);
  }
  if (f.anime != null) {
    where.push('t.is_anime = ?');
    params.push(f.anime ? 1 : 0);
  }
  if (f.free != null) {
    where.push('t.is_free = ?');
    params.push(f.free ? 1 : 0);
  }
  if (f.q) {
    where.push("(instr(search_text(t.original_title), ?) > 0 OR instr(search_text(t.catalan_title), ?) > 0)");
    params.push(searchText(f.q), searchText(f.q));
  }
  const whereSql = where.join(' AND ');
  const sort = f.sort && Object.prototype.hasOwnProperty.call(SORTS, f.sort) ? f.sort : 'popularity';
  const orderSql = (sort === 'popularity' && !f.q ? '(t.poster_url IS NULL), ' : '') + SORTS[sort] + ', t.id ASC';
  const total = (db.prepare(`SELECT COUNT(*) AS c FROM titles t WHERE ${whereSql}`).get(...params) as { c: number }).c;
  const rows = db
    .prepare(`SELECT t.* FROM titles t WHERE ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`)
    .all(...params, f.limit, (f.page - 1) * f.limit) as Record<string, unknown>[];
  const out = rows.map(parseRow);
  const totalPages = Math.max(1, Math.ceil(total / f.limit));
  return { data: out, total, page: f.page, totalPages };
}

function parseRow(r: Record<string, unknown>): Record<string, unknown> {
  const row: Record<string, unknown> = { ...r, genres: JSON.parse(String(r.genres || '[]')), episode_count: 0 };
  row.playable = !!row.is_free && !!row.file_path;
  if (row.details_missing_at) row.provider_data = null;
  return row;
}

export function getTitle(db: Database.Database, id: string): Record<string, unknown> | null {
  const t = db.prepare("SELECT * FROM titles WHERE id = ? AND original_language = 'ca'").get(id) as Record<string, unknown> | undefined;
  if (!t) return null;
  const row = parseRow(t);
  row.providers = getProvidersFor(db, id);
  row.cinema_sessions = getCinemaSessions(db, id);
  row.search_links = [];
  return row;
}

export interface CinemaInput {
  titleId:string; filmId:number; cinemaId:number; date:string; venue:string; city:string; address:string; region:string; sourceUpdated:string;
}
export function cinemaDay(now=new Date()):string {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
const CURRENT_CINEMA="c.date >= ? AND c.checked_at >= datetime('now','-48 hours') AND datetime(c.source_updated) >= datetime('now','-48 hours')";
export function replaceCinemaSessions(db:Database.Database,rows:readonly CinemaInput[]):void {
  const put=db.prepare("INSERT INTO cinema_sessions(title_id,film_id,cinema_id,date,venue,city,address,region,source_updated) VALUES (?,?,?,?,?,?,?,?,?)");
  db.transaction(()=>{
    db.exec('DELETE FROM cinema_sessions');
    for(const r of rows)put.run(r.titleId,r.filmId,r.cinemaId,r.date,r.venue,r.city,r.address,r.region,r.sourceUpdated);
  })();
}
export function getCinemaSessions(db:Database.Database,titleId:string,now=new Date()) {
  const rows=db.prepare("SELECT c.film_id,c.cinema_id,c.date,c.venue,c.city,c.address,c.region,c.source_updated FROM cinema_sessions c JOIN titles t ON t.id=c.title_id WHERE c.title_id=? AND t.type='movie' AND t.original_language='ca' AND "+CURRENT_CINEMA+" ORDER BY c.date,c.city,c.venue").all(titleId,cinemaDay(now)) as {film_id:number;cinema_id:number;date:string;venue:string;city:string;address:string;region:string;source_updated:string}[];
  return rows.filter(r=>Number.isSafeInteger(r.film_id)&&r.film_id>0&&Number.isSafeInteger(r.cinema_id)&&r.cinema_id>0&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)).map(r=>({
    date:r.date,venue:r.venue,city:r.city,address:r.address,region:r.region,
    source_updated:r.source_updated,version:'VO',audio:'ca',verified:true,
    url:'https://www.gencat.cat/llengua/cinema/sessions_film.html?film='+r.film_id+'&captacine='+r.cinema_id+'&captadata='+r.date.split('-').reverse().join('/')
  }));
}
export function cinemaStats(db:Database.Database) {
  const r=db.prepare("SELECT COUNT(*) AS sessions,COUNT(DISTINCT c.title_id) AS titles FROM cinema_sessions c JOIN titles t ON t.id=c.title_id WHERE t.type='movie' AND t.original_language='ca' AND "+CURRENT_CINEMA).get(cinemaDay()) as {sessions:number;titles:number};
  return {...r,sourceUpdated:getSyncState(db,'cinema_generated'),lastOk:getSyncState(db,'cinema_last_ok'),lastError:getSyncState(db,'cinema_last_error')||null};
}

export interface SourceUpsert {
  titleId: string;
  provider: string;
  kind: string;
  url: string;
}

export function upsertTitleSource(db: Database.Database, s: SourceUpsert): void {
  db.prepare(
    `INSERT INTO title_sources (title_id, provider, kind, url, created_at, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))
     ON CONFLICT(title_id, provider) DO UPDATE SET kind = excluded.kind, url = excluded.url, updated_at = datetime('now')`
  ).run(s.titleId, s.provider, s.kind, s.url);
}

export function clearTitleSources(db: Database.Database, provider: string): void {
  db.prepare('DELETE FROM title_sources WHERE provider = ?').run(provider);
}

export function sourceStats(db: Database.Database): Record<string, number> {
  const rows = db.prepare("SELECT s.provider, COUNT(*) AS c FROM title_sources s JOIN titles t ON t.id = s.title_id WHERE t.original_language = 'ca' AND "+VERIFIED_SOURCE+" GROUP BY s.provider").all() as { provider: string; c: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) out[r.provider] = r.c;
  return out;
}

/**
 * Operator-only, read-only inventory. A TMDb lead is not a confirmed offer.
 * No accounts, viewing history, credentials or file paths are consulted.
 */
export function availabilityAudit(db: Database.Database) {
  registerCatalogueFunctions(db);
  const titles = db.prepare(`SELECT id,original_title,catalan_title,year,type,provider_data,providers_checked_at,details_missing_at
    FROM titles WHERE original_language='ca' ORDER BY id`).all() as {
      id:string; original_title:string; catalan_title:string|null; year:number|null; type:string;
      provider_data:string|null; providers_checked_at:string|null; details_missing_at:string|null;
    }[];
  const byTitle = db.prepare(`SELECT s.provider,s.kind,s.url,s.updated_at AS checked_at
    FROM title_sources s JOIN titles t ON t.id=s.title_id WHERE s.title_id=? AND t.original_language='ca' AND `+VERIFIED_SOURCE+` ORDER BY s.provider`);
  let verifiedTitles=0, verifiedLinks=0, titlesWithLeads=0, titlesWithoutHints=0, titlesWithoutProviderCheck=0;
  let cinemaTitles=0, cinemaSessions=0, titlesWithoutAnyLink=0;
  const rows=titles.map(title=>{
    const verified=byTitle.all(title.id);
    const hints=new Set<string>();
    const providerCheckComplete=!!title.providers_checked_at && !title.details_missing_at;
    let validSnapshot=providerCheckComplete;
    if(providerCheckComplete && title.provider_data){
      try{
        const data=JSON.parse(title.provider_data) as Record<string,unknown>;
        if(!data || typeof data!=='object' || Array.isArray(data)) validSnapshot=false;
        else for(const kind of ['flatrate','rent','buy','free','ads']){
          const leads=data[kind];
          if(Array.isArray(leads)) for(const lead of leads){
            if(typeof lead?.provider_name==='string' && lead.provider_name.trim()) hints.add(lead.provider_name.trim());
          }
        }
      }catch{validSnapshot=false;}
    }
    const cinema=title.type==='movie'?getCinemaSessions(db,title.id):[];
    if(cinema.length){cinemaTitles++;cinemaSessions+=cinema.length;}
    if(!verified.length&&!cinema.length)titlesWithoutAnyLink++;
    if(verified.length){verifiedTitles++;verifiedLinks+=verified.length;}
    if(hints.size)titlesWithLeads++;
    else if(validSnapshot)titlesWithoutHints++;
    else titlesWithoutProviderCheck++;
    return {id:title.id,title:title.catalan_title||title.original_title,original_title:title.original_title,year:title.year,
      type:title.type,availability:verified.length?'verified':'not_verified',verified_sources:verified,
      cinema_sessions:cinema,tmdb_provider_hints:[...hints].sort(),tmdb_checked_at:validSnapshot?title.providers_checked_at:null};
  });
  return {checked_at:new Date().toISOString(),summary:{titles:rows.length,verifiedTitles,verifiedLinks,
    unverifiedTitles:rows.length-verifiedTitles,titlesWithLeads,titlesWithoutHints,titlesWithoutProviderCheck,cinemaTitles,cinemaSessions,titlesWithoutAnyLink},titles:rows};
}

/** Noms de marca per als proveïdors de fonts pròpies. */
const SOURCE_NAMES: Record<string, string> = {
  '3cat': '3Cat',
  'netflix': 'Netflix',
  'apple': 'Apple TV Store',
  'rtve': 'RTVE Play',
  'ib3': 'tot IB3',
  'apunt': 'À Punt',
  'mubi': 'MUBI',
  'cccb': 'CCCB',
  'beteve': 'betevé',
  'directa': 'La Directa',
  'creaciopositiva': 'Creación Positiva',
  'wikimedia': 'Wikimedia Commons',
  'caixaforum': 'CaixaForum+',
  'primevideo': 'Prime Video',
  'filmin': 'Filmin',
  'movistar': 'Movistar Plus+',
};

/** Only recent first-party evidence is exposed as availability. TMDb ES is an internal discovery hint. */
function getProvidersFor(db: Database.Database, titleId: string): ProviderEntry[] {
  const rows = db.prepare("SELECT s.provider, s.kind, s.url, strftime('%Y-%m-%dT%H:%M:%fZ', s.updated_at) AS checked_at FROM title_sources s JOIN titles t ON t.id=s.title_id WHERE s.title_id=? AND t.original_language='ca' AND " + VERIFIED_SOURCE + " ORDER BY CASE s.provider WHEN '3cat' THEN 0 ELSE 1 END, s.provider")
    .all(titleId) as { provider: string; kind: ProviderEntry['kind']; url: string; checked_at: string }[];
  return rows.map(r => ({ name: SOURCE_NAMES[r.provider], kind: r.kind, url: r.url,
    source: r.provider, checked_at: r.checked_at, audio: 'ca', verified: true,
    ...(r.provider==='directa'&&titleId==='tmdb-movie-1622885'?{evidence_url:'https://canodrom.barcelona/ca/esdeveniment-agenda/docs-hedy-lamarr-2026-orsola'}:r.provider==='filmin'&&titleId==='tmdb-movie-1658070'?{evidence_url:'https://goitaquefanara.cat/item/sucia-per-que-no-vas-fer-res'}:r.provider==='filmin'&&titleId==='tmdb-movie-1256237'?{evidence_url:'https://goitaquefanara.cat/item/stay-homas-la-banda-que-no-hauria-d-existir'}:r.provider==='filmin'&&titleId==='tmdb-movie-1259188'?{evidence_url:'https://goitaquefanara.cat/item/sa-cuina-des-records'}:r.provider==='filmin'&&titleId==='tmdb-movie-1776569'?{evidence_url:'https://goitaquefanara.cat/item/metode-victor-nubla-d-interpretacio-de-victor-nubla-musica-soroll-i-fantasmes'}:r.provider==='filmin'&&titleId==='tmdb-movie-636356'?{evidence_url:'https://goitaquefanara.cat/item/m-esperaras'}:r.provider==='movistar'&&titleId==='tmdb-movie-1271626'?{evidence_url:'https://goitaquefanara.cat/item/qui-va-matar-cachou'}:r.provider==='movistar'&&titleId==='tmdb-movie-1557169'?{evidence_url:'https://goitaquefanara.cat/item/ningu-borda'}:r.provider==='movistar'&&titleId==='tmdb-movie-1634140'?{evidence_url:'https://goitaquefanara.cat/item/mala-bestia'}:r.provider==='filmin'?{evidence_url:'https://goitaquefanara.cat/item/'+new URL(r.url).pathname.split('/').pop()}:r.provider==='movistar'&&titleId==='tmdb-movie-1653854'?{evidence_url:'https://goitaquefanara.cat/item/WgfDRqIB1MZFvS6qsiPz'}:r.provider==='movistar'&&titleId==='tmdb-movie-1025389'?{evidence_url:'https://goitaquefanara.cat/item/estrany-riu'}:r.provider==='apunt'&&titleId==='tmdb-movie-1314234'?{evidence_url:'https://www.desdelsofa.cat/cataleg/hercules-cent-anys-dun-mite/'}:r.provider==='ib3'&&titleId==='tmdb-series-338054'?{evidence_url:'https://www.desdelsofa.cat/cataleg/ja-ho-val/'}:r.provider==='ib3'&&titleId==='tmdb-series-282772'?{evidence_url:'https://www.desdelsofa.cat/cataleg/favaritx/'}:r.provider==='ib3'&&titleId==='tmdb-series-323172'?{evidence_url:'https://www.desdelsofa.cat/cataleg/en-vida-teva/'}:{}), }));
}

export interface ProviderEntry {
  name: string;
  kind: 'flatrate' | 'rent' | 'buy' | 'free';
  url: string;
  source: string;
  checked_at: string;
  audio: 'ca';
  verified: true;
  evidence_url?: string;
}

export function getProgress(db: Database.Database, userId: string, titleId: string): ProgressState | null {
  const r = db.prepare("SELECT wp.position_seconds, wp.completed FROM watch_progress wp JOIN titles t ON t.id = wp.title_id WHERE wp.user_id = ? AND wp.title_id = ? AND t.original_language = 'ca'").get(userId, titleId) as
    | { position_seconds: number; completed: number }
    | undefined;
  if (!r) return null;
  return { position_seconds: r.position_seconds, completed: !!r.completed };
}

export function upsertProgress(db: Database.Database, userId: string, titleId: string, positionSeconds: number, completed: boolean): void {
  db.prepare(
    `INSERT INTO watch_progress (user_id, title_id, position_seconds, completed, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, title_id) DO UPDATE SET
       position_seconds = excluded.position_seconds,
       completed = excluded.completed,
       updated_at = datetime('now')`
  ).run(userId, titleId, Math.max(0, Math.floor(positionSeconds || 0)), completed ? 1 : 0);
}

export function continueWatching(db: Database.Database, userId: string, limit = 20): Record<string, unknown>[] {
  return db
    .prepare(
      `SELECT wp.position_seconds AS position_seconds,
              wp.completed AS completed,
              wp.title_id AS title_id,
              wp.title_id AS episode_id,
              t.original_title,
              t.catalan_title,
              t.poster_url,
              t.type,
              t.year,
              t.is_free,
              t.file_path
       FROM watch_progress wp
       JOIN titles t ON t.id = wp.title_id
       WHERE wp.user_id = ? AND t.original_language = 'ca' AND (wp.position_seconds > 0 AND wp.completed = 0)
       ORDER BY wp.updated_at DESC
       LIMIT ?`
    )
    .all(userId, limit) as Record<string, unknown>[];
}

export function getTitleContinue(db: Database.Database, userId: string, titleId: string): Record<string, unknown> | null {
  return (db
    .prepare(
      `SELECT wp.position_seconds AS position_seconds,
              wp.completed AS completed,
              wp.updated_at AS updated_at,
              wp.title_id AS title_id,
              wp.title_id AS episode_id
       FROM watch_progress wp JOIN titles t ON t.id = wp.title_id
       WHERE wp.user_id = ? AND wp.title_id = ? AND wp.completed = 0 AND t.original_language = 'ca'
       LIMIT 1`
    )
    .get(userId, titleId) as Record<string, unknown> | undefined) || null;
}

// ── Watchlist ───────────────────────────────────────────────────────────────

export function getWatchlistIds(db: Database.Database, userId: string): string[] {
  const rows = db.prepare("SELECT w.title_id FROM watchlist w JOIN titles t ON t.id = w.title_id WHERE w.user_id = ? AND t.original_language = 'ca'").all(userId) as { title_id: string }[];
  return rows.map((r) => r.title_id);
}

export function getWatchlistTitles(db: Database.Database, userId: string): Record<string, unknown>[] {
  const rows = db
    .prepare(
      `SELECT t.* FROM watchlist w
       JOIN titles t ON t.id = w.title_id
       WHERE w.user_id = ? AND t.original_language = 'ca'
       ORDER BY w.created_at DESC`
    )
    .all(userId) as Record<string, unknown>[];
  return rows.map(parseRow);
}

export function setWatchlist(db: Database.Database, userId: string, titleId: string, saved: boolean): { saved: boolean } {
  if (saved) {
    if (!db.prepare("SELECT 1 FROM titles WHERE id = ? AND original_language = 'ca'").get(titleId)) return { saved: false };
    db.prepare('INSERT OR IGNORE INTO watchlist (user_id, title_id) VALUES (?, ?)').run(userId, titleId);
  } else {
    db.prepare('DELETE FROM watchlist WHERE user_id = ? AND title_id = ?').run(userId, titleId);
  }
  return { saved };
}

// ── Preferències ────────────────────────────────────────────────────────────

export function getPreferences(db: Database.Database, userId: string): Record<string, unknown> {
  const row = db.prepare('SELECT data FROM user_preferences WHERE user_id = ?').get(userId) as { data: string } | undefined;
  if (!row) return {};
  try {
    return JSON.parse(row.data);
  } catch {
    return {};
  }
}

export function setPreferences(db: Database.Database, userId: string, data: Record<string, unknown>): void {
  db.prepare(
    `INSERT INTO user_preferences (user_id, data, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`
  ).run(userId, JSON.stringify(data));
}

/** Gèneres disponibles amb recomptes, per a les fileres per categoria. */
export function listGenres(db: Database.Database, type: string | undefined, minCount = 3, limit = 50): { genre: string; count: number }[] {
  const where: string[] = ["t.original_language = 'ca'"];
  const params: unknown[] = [];
  if (type === 'movie' || type === 'series') {
    where.push("t.type = ?");
    params.push(type);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT g.value AS genre, COUNT(*) AS count
       FROM titles t, json_each(t.genres) g
       ${whereSql}
       GROUP BY g.value
       HAVING COUNT(*) >= ?
       ORDER BY count DESC, genre ASC
       LIMIT ?`
    )
    .all(...params, minCount, limit) as { genre: string; count: number }[];
  return rows;
}

// ── Estadístiques ───────────────────────────────────────────────────────────

export function libraryStats(db: Database.Database): Record<string, number> {
  const one = (sql: string): number => (db.prepare(sql).get() as { c: number }).c;
  return {
    titles: one("SELECT COUNT(*) AS c FROM titles WHERE original_language = 'ca'"),
    movies: one("SELECT COUNT(*) AS c FROM titles WHERE type='movie' AND original_language = 'ca'"),
    series: one("SELECT COUNT(*) AS c FROM titles WHERE type='series' AND original_language = 'ca'"),
    anime: one("SELECT COUNT(*) AS c FROM titles WHERE is_anime = 1 AND original_language = 'ca'"),
    originalsCa: one("SELECT COUNT(*) AS c FROM titles WHERE original_language = 'ca'"),
    free: one("SELECT COUNT(*) AS c FROM titles WHERE is_free = 1 AND original_language = 'ca'"),
    users: one('SELECT COUNT(*) AS c FROM users'),
  };
}

export function ensureDataDir(): string {
  const dir = path.resolve(env('DB_PATH', '/opt/hermes/data/hermes.db')).replace(/hermes\.db$/, '');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
