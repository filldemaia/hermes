import type Database from 'better-sqlite3';
import { env } from '../util';
import * as dbq from '../db';
import { sync3CatSources } from './sources';
import { syncNetflixSources } from './netflix';
import { syncAppleSources } from './apple';
import { syncRtveSources } from './rtve';
import { syncIb3Sources } from './ib3';
import { syncApuntSources } from './apunt';
import { syncMubiSources } from './mubi';
import { syncCaixaSources } from './caixaforum';
import { syncCccbSources } from './cccb';
import { syncBeteveSources } from './beteve';
import { syncCreacioPositivaSources } from './creaciopositiva';
import { syncDirectaSources } from './directa';
import { syncWikimediaSources } from './wikimedia';
import { syncPrimeSources } from './primevideo';
import { syncFilminSources } from './filmin';
import { syncMovistarSources } from './movistar';

const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p';
const REQ_DELAY_MS = 120; // ~8 peticions/s: lluny del límit de TMDb

const JP = 'JP';

/**
 * Gèneres TMDb → català (mapa estàtic per id: els gèneres són una llista
 * fixa i TMDb no en té traducció al català; amb language=ca-ES tornen anglesos).
 */
const GENRE_BY_ID: Record<number, string> = {
  28: 'Acció',
  12: 'Aventura',
  16: 'Animació',
  35: 'Comèdia',
  80: 'Crim',
  99: 'Documental',
  18: 'Drama',
  10751: 'Familiar',
  14: 'Fantasia',
  36: 'Història',
  27: 'Terror',
  10402: 'Música',
  9648: 'Misteri',
  10749: 'Romàntic',
  878: 'Ciència-ficció',
  10770: 'Pel·lícula de televisió',
  53: 'Thriller',
  10752: 'Bèl·lica',
  37: 'Western',
  10759: 'Acció i aventura',
  10762: 'Infantil',
  10763: 'Notícies',
  10764: 'Realitat',
  10765: 'Ciència-ficció i fantasia',
  10766: 'Telenovel·la',
  10767: 'Tertúlia',
  10768: 'Guerra i política',
};

interface DiscoverResult {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  origin_country?: string[];
  original_language?: string;
  popularity?: number;
  vote_average?: number;
}

interface DetailsResult extends DiscoverResult {
  genres?: { id: number; name: string }[];
  origin_country?: string[];
  original_language?: string;
  runtime?: number | null;
  episode_run_time?: number[];
  production_countries?: { iso_3166_1: string }[];
  translations?: { translations: { iso_639_1: string; data?: Record<string, string | undefined> }[] };
  'watch/providers'?: { results: Record<string, unknown> };
}

function key(): string {
  const k = env('TMDB_API_KEY');
  if (!k) throw new Error('TMDB_API_KEY no configurada');
  return k;
}

class TmdbHttpError extends Error {
  constructor(readonly status: number, path: string) { super(`TMDb HTTP ${status} a ${path}`); }
}

async function tmdbJson(path: string, params: Record<string, string> = {}, retries = 2): Promise<any> {
  const qs = new URLSearchParams({ api_key: key(), language: 'ca-ES', ...params });
  const res = await fetch(`${BASE}${path}?${qs}`, { signal: AbortSignal.timeout(15000) });
  if (res.status === 429 && retries > 0) {
    const retry = Number(res.headers.get('retry-after') || '2');
    await sleep(Math.min(30, Math.max(0, Number.isFinite(retry) ? retry : 2)) * 1000 + 250);
    return tmdbJson(path, params, retries - 1);
  }
  if (!res.ok) throw new TmdbHttpError(res.status, path);
  return res.json();
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function yearOf(d: DiscoverResult): number | null {
  return Number((d.release_date || d.first_air_date || '').slice(0, 4)) || null;
}

function titleOf(d: DiscoverResult): string {
  return String(d.title || d.name || d.original_title || d.original_name || '');
}

function imgUrl(p: string | null | undefined, size: string): string | null {
  return p ? `${IMG}/${size}${p}` : null;
}

/** Ingesta mínima d'un resultat de discover (fase de descobriment). */
function ingestDiscover(db: Database.Database, r: DiscoverResult, kind: 'movie' | 'series'): void {
  const genres = (r.genre_ids || []).map((g) => GENRE_BY_ID[g]).filter(Boolean);
  const isAnime = genres.includes('Animació') && (kind === 'series' ? (r.origin_country || []).includes(JP) : false);
  dbq.upsertCatalogTitle(db, {
    tmdbId: r.id,
    type: kind,
    originalTitle: String(r.original_title || r.original_name || titleOf(r)),
    catalanTitle: titleOf(r) || null,
    year: yearOf(r),
    synopsisCa: r.overview || null,
    posterUrl: imgUrl(r.poster_path, 'w500'),
    backdropUrl: imgUrl(r.backdrop_path, 'w1280'),
    genres,
    originalLanguage: r.original_language || null,
    popularity: Number(r.popularity || 0),
    voteAverage: Number(r.vote_average || 0),
    hasCa: 1,
    isAnime: isAnime ? 1 : 0,
    detailsSynced: 0,
  });
}

/** Descobriment diari; es reprèn a la pàgina següent si falla la xarxa. */
async function syncOriginals(db: Database.Database): Promise<string[]> {
  const errors: string[] = [];
  for (const kind of ['movie', 'series'] as const) {
    try {
      const path = kind === 'movie' ? '/discover/movie' : '/discover/tv';
      const stateKey = `originals_${kind}_page`;
      const successKey = `originals_${kind}_last_ok`;
      const saved = dbq.getSyncState(db, stateKey);
      const lastOk = Date.parse(dbq.getSyncState(db, successKey) || '');
      if (saved === 'done' && Date.now() - lastOk < 24 * 60 * 60 * 1000) continue;
      let page = Math.max(1, Math.min(500, Number.parseInt(saved || '1', 10) || 1));
      for (;;) {
        const d = await tmdbJson(path, {
          with_original_language: 'ca',
          sort_by: 'popularity.desc',
          page: String(page),
        }) as { results?: DiscoverResult[]; total_pages?: number };
        if (!Array.isArray(d?.results) || !Number.isInteger(d.total_pages) || d.total_pages! < 0 ||
            d.results.some(r => !r || !Number.isInteger(r.id) || r.id <= 0 || !titleOf(r) || !r.original_language) ||
            (d.results.length === 0 && page <= d.total_pages!)) {
          throw new Error(`TMDb discover: resposta incompleta (${kind}, pàgina ${page})`);
        }
        const totalPages = Math.min(500, d.total_pages!);
        // Cada pàgina i el seu cursor es desen junts; cap resultat de traducció
        // o doblatge és admès com a original català.
        db.transaction(() => {
          for (const r of d.results!) {
            if (r.original_language === 'ca') ingestDiscover(db, r, kind);
          }
          dbq.setSyncState(db, stateKey, page >= totalPages ? 'done' : String(page + 1));
          if (page >= totalPages) dbq.setSyncState(db, successKey, new Date().toISOString());
        })();
        if (page >= totalPages) break;
        page++;
        await sleep(REQ_DELAY_MS);
      }
    } catch (e) {
      errors.push(`${kind}: ${(e as Error).message}`);
    }
  }
  return errors;
}

/**
 * undefined = resposta parcial/no fiable (no esborrem disponibilitat anterior).
 * null = TMDb ha retornat un mapa vàlid sense disponibilitat a Espanya.
 */
function providerSnapshot(d: DetailsResult): string | null | undefined {
  const results = d['watch/providers']?.results;
  if (!results || typeof results !== 'object' || Array.isArray(results)) return undefined;
  if (Object.entries(results).some(([region, value]) => !/^[A-Z]{2}$/.test(region) || !value || typeof value !== 'object' || Array.isArray(value))) return undefined;
  if (!Object.prototype.hasOwnProperty.call(results, 'ES')) return null;
  const es = results.ES;
  if (!es || typeof es !== 'object' || Array.isArray(es)) return undefined;
  const data = es as Record<string, unknown>;
  if (typeof data.link !== 'string' || !data.link.startsWith('https://')) return undefined;
  if (!['flatrate', 'rent', 'buy', 'free', 'ads'].some(kind => Array.isArray(data[kind]))) return undefined;
  for (const kind of ['flatrate', 'rent', 'buy', 'free', 'ads']) {
    if (kind in data && (!Array.isArray(data[kind]) || !(data[kind] as unknown[]).every(
      p => !!p && typeof p === 'object' && typeof (p as {provider_name?: unknown}).provider_name === 'string'
    ))) return undefined;
  }
  return JSON.stringify(es);
}

/**
 * Enriquiment (1 petició/títol amb append_to_response).
 * Afegeix: backdrop complet, gèneres oficials, país d'origen (anime),
 * traducció catalana del títol/sinopsi i providers de la regió ES.
 * Els títols que fallen queden pendents per al proper cicle diari.
 */
async function syncDetails(db: Database.Database): Promise<number> {
  // Instantània del treball pendent: un títol que falla no bloqueja els següents.
  const pending = dbq.pendingDetails(db);
  let failed = 0;
  for (const row of pending) {
    const kind = row.type === 'series' ? 'tv' : 'movie';
    try {
      const d = (await tmdbJson(`/${kind}/${row.tmdb_id}`, {
        append_to_response: 'translations,watch/providers',
      })) as DetailsResult;
      if (!d || d.id !== row.tmdb_id || typeof d.original_language !== 'string' || !d.original_language) {
        throw new Error('TMDb: detall incomplet');
      }
      if (d.original_language !== 'ca') {
        dbq.markNonCatalanTitle(db, row.id, d.original_language);
      } else {
        if (!titleOf(d)) throw new Error('TMDb: títol incomplet');
        const genreList = (d.genres || []).map((g) => GENRE_BY_ID[g.id] || g.name).filter(Boolean);
        const countries = [...(d.origin_country || []), ...(d.production_countries || []).map((c) => c.iso_3166_1)];
        const isAnime = genreList.includes('Animació') && countries.includes(JP) ? 1 : 0;
        const caTr = (d.translations?.translations || []).find((t) => t.iso_639_1 === 'ca');
        const caTitle = caTr?.data?.title || caTr?.data?.name || d.original_title || d.original_name || titleOf(d);
        const caOverview = caTr?.data?.overview || d.overview || null;
        const providerData = providerSnapshot(d);
        if (providerData === undefined) failed++;
        const runtime = kind === 'movie'
          ? (d.runtime ?? null)
          : ((d.episode_run_time || []).length ? Math.max(...(d.episode_run_time || [])) : null);
        dbq.upsertCatalogTitle(db, {
          tmdbId: row.tmdb_id,
          type: kind === 'movie' ? 'movie' : 'series',
          originalTitle: String(d.original_title || d.original_name || titleOf(d)),
          catalanTitle: caTitle,
          year: yearOf(d),
          synopsisCa: caOverview,
          posterUrl: imgUrl(d.poster_path, 'w500'),
          backdropUrl: imgUrl(d.backdrop_path, 'w1280'),
          genres: genreList,
          originalLanguage: d.original_language,
          popularity: Number(d.popularity || 0),
          voteAverage: Number(d.vote_average || 0),
          hasCa: 1,
          isAnime,
          providerData,
          runtime,
          detailsSynced: 1,
        });
      }
    } catch (e) {
      if (e instanceof TmdbHttpError && e.status === 404) dbq.markMissingDetails(db, row.id);
      else failed++;
    }
    await sleep(REQ_DELAY_MS);
  }
  return failed;
}

let syncRunning = false;

/** Executa un cicle complet de sincronització (idempotent i reprenible). */
export async function runCatalogSync(db: Database.Database): Promise<void> {
  if (syncRunning) return;
  if (!env('TMDB_API_KEY')) return;
  syncRunning = true;
  try {
    dbq.setSyncState(db, 'sync_last_run', new Date().toISOString());
    const errors = await syncOriginals(db);
    const failed = await syncDetails(db);
    if (failed) errors.push(`${failed} fitxes pendents de verificació`);
    if (errors.length === 0) {
      dbq.setSyncState(db, 'sync_last_ok', new Date().toISOString());
      dbq.setSyncState(db, 'sync_last_error', '');
    } else {
      dbq.setSyncState(db, 'sync_last_error', errors.join('; '));
    }
    // Fonts externes de "on veure-ho": un cop el catàleg TMDb és al dia.
    try {
      await sync3CatSources(db);
    } catch (e) {
      dbq.setSyncState(db, 'sources_3cat_last_error', String((e as Error).message || e));
    }
    try {
      await syncNetflixSources(db);
      dbq.setSyncState(db, 'sources_netflix_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_netflix_last_error', String((e as Error).message || e));
    }
    try {
      await syncAppleSources(db);
      dbq.setSyncState(db, 'sources_apple_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_apple_last_error', String((e as Error).message || e));
    }
    try {
      await syncRtveSources(db);
      dbq.setSyncState(db, 'sources_rtve_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_rtve_last_error', String((e as Error).message || e));
    }
    try {
      await syncIb3Sources(db);
      dbq.setSyncState(db, 'sources_ib3_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_ib3_last_error', String((e as Error).message || e));
    }
    try {
      await syncApuntSources(db);
      dbq.setSyncState(db, 'sources_apunt_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_apunt_last_error', String((e as Error).message || e));
    }
    try {
      await syncMubiSources(db);
      dbq.setSyncState(db, 'sources_mubi_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_mubi_last_error', String((e as Error).message || e));
    }
    try {
      await syncCaixaSources(db);
      dbq.setSyncState(db, 'sources_caixaforum_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_caixaforum_last_error', String((e as Error).message || e));
    }
    try {
      await syncBeteveSources(db);
      dbq.setSyncState(db, 'sources_beteve_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_beteve_last_error', String((e as Error).message || e));
    }
    try {
      await syncCreacioPositivaSources(db);
      dbq.setSyncState(db, 'sources_creaciopositiva_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_creaciopositiva_last_error', String((e as Error).message || e));
    }
    try {
      await syncDirectaSources(db);
      dbq.setSyncState(db, 'sources_directa_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_directa_last_error', String((e as Error).message || e));
    }
    try {
      await syncCccbSources(db);
      dbq.setSyncState(db, 'sources_cccb_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_cccb_last_error', String((e as Error).message || e));
    }
    try {
      await syncWikimediaSources(db);
      dbq.setSyncState(db, 'sources_wikimedia_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_wikimedia_last_error', String((e as Error).message || e));
    }
    try {
      await syncPrimeSources(db);
      dbq.setSyncState(db, 'sources_primevideo_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_primevideo_last_error', String((e as Error).message || e));
    }
    try {
      await syncFilminSources(db);
      dbq.setSyncState(db, 'sources_filmin_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_filmin_last_error', String((e as Error).message || e));
    }
    try {
      await syncMovistarSources(db);
      dbq.setSyncState(db, 'sources_movistar_last_error', '');
    } catch (e) {
      dbq.setSyncState(db, 'sources_movistar_last_error', String((e as Error).message || e));
    }
  } catch (e) {
    dbq.setSyncState(db, 'sync_last_error', String((e as Error).message || e));
  } finally {
    try { dbq.setSyncState(db, 'sync_last_finished', new Date().toISOString()); }
    finally { syncRunning = false; }
  }
}

/** Arrenca el sincronitzador: primer cicle en segon pla + repetició diària. */
const CATALOG_INTERVAL_MS=24*60*60*1000;
const INTERRUPTED_RETRY_MS=30*60*1000;
// Preserve the daily cadence across restarts/deployments. An interrupted cycle
// is retried after a short cooldown rather than repeating every boot.
export function catalogStartupDelay(lastRun:string|null|undefined,lastFinished:string|null|undefined,now=Date.now()):number{
  const time=(stamp:string|null|undefined)=>{const t=Date.parse(stamp||'');return Number.isFinite(t)&&t<=now?t:0;};
  const started=time(lastRun),finished=time(lastFinished);
  if(finished&&finished>=started)return Math.max(1500,finished+CATALOG_INTERVAL_MS-now);
  if(started)return Math.max(1500,started+INTERRUPTED_RETRY_MS-now);
  return 1500;
}
export function startCatalogSync(db: Database.Database): void {
  // Programar el següent cicle a partir del final, no de l'inici: altrament
  // el llindar de frescor de 24 h saltaria un dia complet cada dos cicles.
  const tick = async () => {
    try {
      await runCatalogSync(db);
    } finally {
      setTimeout(() => void tick(), CATALOG_INTERVAL_MS).unref();
    }
  };
  setTimeout(() => void tick(), catalogStartupDelay(dbq.getSyncState(db,'sync_last_run'),dbq.getSyncState(db,'sync_last_finished'))).unref();
}

export function syncStatus(db: Database.Database): Record<string, unknown> {
  return {
    running: syncRunning,
    lastRun: dbq.getSyncState(db, 'sync_last_run'),
    lastOk: dbq.getSyncState(db, 'sync_last_ok'),
    lastError: dbq.getSyncState(db, 'sync_last_error') || null,
    pendingDetails: dbq.countPendingDetails(db),
    missingDetails: dbq.countMissingDetails(db),
    originalsMoviePage: dbq.getSyncState(db, 'originals_movie_page'),
    originalsMovieLastOk: dbq.getSyncState(db, 'originals_movie_last_ok'),
    originalsSeriesPage: dbq.getSyncState(db, 'originals_series_page'),
    originalsSeriesLastOk: dbq.getSyncState(db, 'originals_series_last_ok'),
  };
}
