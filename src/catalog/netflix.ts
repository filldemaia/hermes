import type Database from 'better-sqlite3';
import * as dbq from '../db';

// Explicit identity mapping: no title-derived URL or regional availability guesses.
const CANDIDATES = [
  { titleId: 'tmdb-movie-1218193', netflixId: '81698637', heading: 'Casa en flames', year: 2024 },
  { titleId: 'tmdb-movie-348555', netflixId: '80173605', heading: 'La pr\u00f3xima piel', year: 2016 },
] as const;

export function netflixVerified(html: string, heading: string, year: number): boolean {
  const h1 = html.match(/<h1(?:\s[^>]*)?>([^<]+)<\/h1>/i)?.[1]?.trim();
  const audio = html.match(/<h4[^>]*>Audio<\/h4>\s*<span[^>]*>([^<]+)<\/span>/i)?.[1];
  return h1 === heading && !!audio && /\bCatal\u00e1n\s*\[V\.O\.\]/i.test(audio)
    && new RegExp('<li[^>]*>\\s*' + year + '\\s*</li>', 'i').test(html)
    && /aria-label="Suscr\u00edbete a Netflix o reactiva tu suscripci\u00f3n\."/i.test(html)
    && !/no puede verse en tu pa\u00eds|no est\u00e1 disponible en tu pa\u00eds|no est\u00e1 disponible en tu regi\u00f3n/i.test(html);
}

export async function syncNetflixSources(db: Database.Database): Promise<void> {
  const remove = db.prepare("DELETE FROM title_sources WHERE title_id = ? AND provider = 'netflix'");
  for (const candidate of CANDIDATES) {
    const title = db.prepare("SELECT id FROM titles WHERE id = ? AND original_language = 'ca' AND year = ?").get(candidate.titleId, candidate.year);
    if (!title) { remove.run(candidate.titleId); continue; }
    const url = 'https://www.netflix.com/es/title/' + candidate.netflixId;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'Accept-Language': 'es-ES,es;q=0.9', Accept: 'text/html' } });
    if ([404, 410].includes(res.status)) { remove.run(candidate.titleId); continue; }
    if (!res.ok) throw new Error('Netflix HTTP ' + res.status);
    const html = await res.text();
    if (res.url !== url || !netflixVerified(html, candidate.heading, candidate.year)) {
      remove.run(candidate.titleId);
      continue;
    }
    dbq.upsertTitleSource(db, { titleId: candidate.titleId, provider: 'netflix', kind: 'flatrate', url });
  }
}
