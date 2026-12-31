import type Database from 'better-sqlite3';
import * as dbq from '../db';
import { collectDocumentarySources, documentaryCandidateIds } from './threecat-doc';

/**
 * Fonts externes de "on veure-ho en català".
 * Dissenyat per a diversos proveïdors: cada adaptador extreu el seu catàleg
 * i fa matching contra el catàleg TMDb local.
 *
 * - 3Cat: catàleg complet (pel·lícules + sèries) incrustat al __NEXT_DATA__
 *   de les pàgines tot-cataleg. Només s'enllacen coincidències amb originals catalans.
 * - Altres plataformes: no es publiquen cerques ni disponibilitat sense confirmar l'idioma.
 */

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const PROVIDER = '3cat';
const KIND = 'free'; // tot el catàleg de 3Cat és gratuït

interface T3CatItem {
  titol?: string;
  nom_friendly?: string;
  nombonic?: string;
  id?: number;
  idiomes?: { id?: string }[];
  entradeta?: string;
  tipologia?: string;
  imatges?: { text?: string; rel_name?: string }[];
}

interface ScrapeResult {
  movies: T3CatItem[];
  series: T3CatItem[];
}

async function fetchPage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`3Cat HTTP ${res.status}`);
  return res.text();
}

function extractItems(html: string, type: 'movie' | 'series'): T3CatItem[] {
  const m = html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>(.*?)<\/script>/s);
  if (!m) throw new Error("3Cat: no s'ha trobat el catàleg estructurat");
  let data: unknown;
  try {
    data = JSON.parse(m[1]);
  } catch {
    throw new Error('3Cat: catàleg JSON invàlid');
  }
  const items = new Map<string, T3CatItem>();
  // Els ítems viuen en mòduls amb propietat `items` (pel·lícules: llista plana
  // amb tipologia/titol; sèries: grups {valor, item: [...]}).
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) {
      for (const v of o) walk(v);
      return;
    }
    if (o && typeof o === 'object') {
      const rec = o as Record<string, unknown>;
      if (Array.isArray(rec.items)) {
        for (const it of rec.items) {
          if (it && typeof it === 'object') {
            const r = it as Record<string, unknown>;
            if (Array.isArray(r.item)) {
              // wrapper de grups per lletra (sèries)
              for (const sub of r.item) collect(sub);
            } else {
              collect(r);
            }
          }
        }
      }
      for (const v of Object.values(rec)) walk(v);
    }
  };
  const collect = (r: Record<string, unknown>): void => {
    if (r && typeof r.titol === 'string' && r.titol.trim() && (r.tipologia || r.nom_friendly || r.entradeta)) {
      const it = r as T3CatItem;
      const url = urlOf(it, type);
      if (url) items.set(`${norm(it.titol || '')}|${url}`, it);
    }
  };
  walk(data);
  return [...items.values()];
}

/** Només un slug vàlid és un enllaç directe; una cerca no prova disponibilitat. */
function urlOf(it: T3CatItem, type: 'movie' | 'series'): string | null {
  // 3Cat lists programmes with nombonic and films with a video ID.
  // Never construct a direct link from a title or a search result alone.
  if (!Array.isArray(it.idiomes) || !it.idiomes.some(l => l?.id === 'PU_CATALA')) return null;
  const slug = type === 'series' ? it.nombonic : it.nom_friendly;
  if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/i.test(slug)) return null;
  if (type === 'series') {
    return it.tipologia === 'PTVC_PROGRAMA' ? `https://www.3cat.cat/3cat/${slug}/` : null;
  }
  return it.tipologia === 'DTY_VIDEO_MM' && Number.isSafeInteger(it.id) && Number(it.id) > 0
    ? `https://www.3cat.cat/3cat/${slug}/video/${it.id}/` : null;
}

function norm(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function scrape3Cat(): Promise<ScrapeResult> {
  const [moviesHtml, seriesHtml] = await Promise.all([
    fetchPage('https://www.3cat.cat/3cat/tot-cataleg/pellicules/'),
    fetchPage('https://www.3cat.cat/3cat/tot-cataleg/series/'),
  ]);
  return { movies: extractItems(moviesHtml, 'movie'), series: extractItems(seriesHtml, 'series') };
}

/** Índex de matching: títol normalitzat → llista de títols del catàleg local. */
interface CatalogIndexEntry {
  id: string;
  type: 'movie' | 'series';
  caNorm: string;
  origNorm: string;
}

function buildCatalogIndex(db: Database.Database): CatalogIndexEntry[] {
  const rows = db
    .prepare("SELECT id, type, catalan_title, original_title FROM titles WHERE type IN ('movie','series') AND original_language = 'ca'")
    .all() as { id: string; type: string; catalan_title: string | null; original_title: string }[];
  return rows.map((r) => ({
    id: r.id,
    type: r.type === 'series' ? 'series' : 'movie',
    caNorm: norm(r.catalan_title || ''),
    origNorm: norm(r.original_title || ''),
  }));
}

function matchItem(it: T3CatItem, type: 'movie' | 'series', index: CatalogIndexEntry[]): string | null {
  const t = norm(String(it.titol || ''));
  if (!t) return null;
  // Sense identificador compartit, una coincidència aproximada o ambigua no
  // justifica anunciar disponibilitat. Prioritzem precisió abans que cobertura.
  const exact = index.filter(e => e.type === type && (e.caNorm === t || e.origNorm === t));
  return exact.length === 1 ? exact[0].id : null;
}

export async function sync3CatSources(db: Database.Database): Promise<{ movies: number; series: number; matched: number }> {
  const { movies, series } = await scrape3Cat();
  const prev = JSON.parse(dbq.getSyncState(db, 'sources_3cat_stats') || '{}');
  // Una resposta buida o una davallada excepcional del catàleg normalment
  // indica una pàgina parcial o un canvi de format. Conservem l'última còpia.
  if (!movies.length || !series.length ||
      (Number.isFinite(prev.movies) && movies.length < prev.movies * 0.6) ||
      (Number.isFinite(prev.series) && series.length < prev.series * 0.6)) {
    throw new Error('3Cat: catàleg buit o incomplet; es conserven les fonts prèvies');
  }
  const index = buildCatalogIndex(db);
  const matched = new Map<string, Set<string>>();
  for (const [type, items] of [['movie', movies], ['series', series]] as const) {
    const titleCounts = new Map<string, number>();
    for (const it of items) {
      const title = norm(it.titol || '');
      titleCounts.set(title, (titleCounts.get(title) || 0) + 1);
    }
    for (const it of items) {
      const titleId = matchItem(it, type, index);
      const url = urlOf(it, type);
      if (!titleId || !url || titleCounts.get(norm(it.titol || '')) !== 1) continue;
      const urls = matched.get(titleId) || new Set<string>();
      urls.add(url);
      matched.set(titleId, urls);
    }
  }
  const sources = [...matched].filter(([, urls]) => urls.size === 1)
    .map(([titleId, urls]) => ({ titleId, provider: PROVIDER, kind: KIND, url: [...urls][0] }));
  const previous = dbq.sourceStats(db)[PROVIDER] || 0;
  if (previous > 0 && sources.length === 0) {
    throw new Error('3Cat: cap coincidència vàlida; es conserven les fonts prèvies');
  }
  const docs = await collectDocumentarySources(db, new Set(sources.map(s=>s.titleId)));
  sources.push(...docs.sources);
  const stats = { movies: movies.length, series: series.length, matched: sources.length };
  // La substitució i els marcadors de frescor són atòmics: una escriptura
  // fallida no pot deixar el catàleg parcial ni avançar la data de verificació.
  db.transaction(() => {
    // A transient supplemental failure must not erase previously verified
    // documentary links or renew their timestamps. They still expire naturally.
    if (docs.error) {
      const current=db.prepare("SELECT title_id FROM title_sources WHERE provider=?").all(PROVIDER) as {title_id:string}[];
      const drop=db.prepare("DELETE FROM title_sources WHERE provider=? AND title_id=?");
      for(const row of current) if(!documentaryCandidateIds.has(row.title_id)) drop.run(PROVIDER,row.title_id);
    } else dbq.clearTitleSources(db, PROVIDER);
    for (const s of sources) dbq.upsertTitleSource(db, s);
    dbq.setSyncState(db, 'sources_3cat_last_ok', new Date().toISOString());
    dbq.setSyncState(db, 'sources_3cat_stats', JSON.stringify(stats));
    dbq.setSyncState(db, 'sources_3cat_last_error', docs.error);
  })();
  return stats;
}

export function sourceSyncStatus(db: Database.Database): Record<string, unknown> {
  return {
    last3CatOk: dbq.getSyncState(db, 'sources_3cat_last_ok'),
    last3CatError: dbq.getSyncState(db, 'sources_3cat_last_error') || null,
    stats3Cat: JSON.parse(dbq.getSyncState(db, 'sources_3cat_stats') || '{}'),
    lastCccbError: dbq.getSyncState(db, 'sources_cccb_last_error') || null,
    lastCreacioPositivaError: dbq.getSyncState(db, 'sources_creaciopositiva_last_error') || null,
    lastWikimediaError: dbq.getSyncState(db, 'sources_wikimedia_last_error') || null,
    lastCaixaForumError: dbq.getSyncState(db, 'sources_caixaforum_last_error') || null,
    lastMubiError: dbq.getSyncState(db, 'sources_mubi_last_error') || null,
    lastIb3Error: dbq.getSyncState(db, 'sources_ib3_last_error') || null,
    lastApuntError: dbq.getSyncState(db, 'sources_apunt_last_error') || null,
    lastRtveError: dbq.getSyncState(db, 'sources_rtve_last_error') || null,
    lastAppleError: dbq.getSyncState(db, 'sources_apple_last_error') || null,
    lastNetflixError: dbq.getSyncState(db, 'sources_netflix_last_error') || null,
    lastPrimeVideoError: dbq.getSyncState(db, 'sources_primevideo_last_error') || null,
    lastFilminError: dbq.getSyncState(db, 'sources_filmin_last_error') || null,
    lastMovistarError: dbq.getSyncState(db, 'sources_movistar_last_error') || null,
    counts: dbq.sourceStats(db),
    cinema: dbq.cinemaStats(db),
  };
}
