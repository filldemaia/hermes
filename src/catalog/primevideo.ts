import type Database from 'better-sqlite3';
import * as dbq from '../db';

export const PRIME_CANDIDATE = {
  titleId: 'tmdb-movie-215828',
  asin: '0J34NDB5QDTFXRSDZDZM4SAWZP',
  gti: 'amzn1.dv.gti.4266a939-9b40-463e-bba5-1b1b56171185',
  title: 'Barcelona, noche de verano',
  year: 2013,
  kind: 'flatrate',
  duration: 5525,
  url: 'https://www.primevideo.com/-/es/detail/0J34NDB5QDTFXRSDZDZM4SAWZP?tr=es',
} as const;

export const PRIME_TVOD_CANDIDATE = {
  titleId: 'tmdb-movie-1174485', asin: '0NGUG7WU14BRNWDKDVCCLXC8LM',
  gti: 'amzn1.dv.gti.8c66d60d-51f3-4ebe-a26e-6138fc98ab8a',
  title: 'Centaures de la nit', year: 2025, duration: 6288, kind: 'rent',
  url: 'https://www.primevideo.com/-/es/detail/0NGUG7WU14BRNWDKDVCCLXC8LM',
} as const;
export const PRIME_EIXAM_CANDIDATE = {
  titleId: 'tmdb-movie-1740328', asin: '0JLCAR6CCBRMSVK9MPJMZ86XHQ',
  gti: 'amzn1.dv.gti.4af24206-b699-40dc-9ac1-c06593e1830e',
  title: 'Enjambre', year: 2026, duration: 5997, kind: 'rent',
  url: 'https://www.primevideo.com/-/es/detail/0JLCAR6CCBRMSVK9MPJMZ86XHQ',
} as const;
export const PRIME_SOMNI_CANDIDATE = {
  titleId: 'tmdb-movie-267311', asin: '0TFEI9ADA2CE524UXAUJ4YFVEF',
  gti: 'amzn1.dv.gti.f112691a-90e1-41bf-9b45-47480224eeb7',
  title: 'El Somni, El celler de Can Roca', year: 2014, duration: 4754, kind: 'flatrate',
  url: 'https://www.primevideo.com/-/es/detail/0TFEI9ADA2CE524UXAUJ4YFVEF?tr=es',
} as const;
export const PRIME_VAMPIRA_CANDIDATE = {"titleId":"tmdb-movie-742472","asin":"0KC3LU5HN595DFMQ6TYT8OUALT","gti":"amzn1.dv.gti.57805def-12e5-46f6-bd31-4c5b94d01931","title":"La vampira de Barcelona","year":2020,"duration":6349,"kind":"flatrate","url":"https://www.primevideo.com/-/es/detail/0KC3LU5HN595DFMQ6TYT8OUALT"} as const;
export const PRIME_IRRESPONSABLES_CANDIDATE = {"titleId":"tmdb-movie-1396371","asin":"0JBUQJGAC10LBUJO7BUJ1LZMZJ","gti":"amzn1.dv.gti.467ea05e-968f-4d5e-9900-7b25b30ee81f","title":"Las irresponsables","year":2025,"duration":5455,"kind":"rent","url":"https://www.primevideo.com/-/es/detail/0JBUQJGAC10LBUJO7BUJ1LZMZJ"} as const;
export const PRIME_MALA_CANDIDATE = {"titleId":"tmdb-movie-1634140","asin":"0FSG2N8DJP1CQTCMT8WSOG5QMY","gti":"amzn1.dv.gti.0ab71198-b9da-4928-b6f0-08a94b47461a","title":"Mala bèstia","year":2026,"duration":5622,"kind":"rent","url":"https://www.primevideo.com/-/es/detail/0FSG2N8DJP1CQTCMT8WSOG5QMY"} as const;
type Candidate = typeof PRIME_CANDIDATE | typeof PRIME_TVOD_CANDIDATE | typeof PRIME_EIXAM_CANDIDATE | typeof PRIME_SOMNI_CANDIDATE | typeof PRIME_VAMPIRA_CANDIDATE | typeof PRIME_IRRESPONSABLES_CANDIDATE | typeof PRIME_MALA_CANDIDATE;
const CANDIDATES: readonly Candidate[] = [PRIME_CANDIDATE, PRIME_TVOD_CANDIDATE, PRIME_EIXAM_CANDIDATE, PRIME_SOMNI_CANDIDATE, PRIME_VAMPIRA_CANDIDATE, PRIME_IRRESPONSABLES_CANDIDATE, PRIME_MALA_CANDIDATE];

// This reviewed offer is explicitly standard Amazon Prime, not a paid channel.
// The signup is inspected as inert metadata; nothing is clicked or purchased.
function primeMembership(a:Record<string,string>,candidate:Candidate):boolean{
  if(a['aria-label']!=='Suscribirse a Prime'||!a.class?.split(/\s+/).includes('dv-signup-button'))return false;
  try{
    const url=new URL(a.href,'https://www.primevideo.com');
    return url.origin==='https://www.primevideo.com'&&url.pathname==='/-/es/signup'&&!url.username&&!url.password&&!url.hash&&
      url.searchParams.getAll('cGTI').length===1&&url.searchParams.get('cGTI')===candidate.gti;
  }catch{return false;}
}

function decode(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (whole, dec, hex, named) => {
    if (dec || hex) {
      const n = parseInt(dec || hex, dec ? 10 : 16);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    const names: Record<string, string> = { amp:'&', quot:'"', apos:"'", nbsp:' ', euro:'€', aacute:'á', agrave:'à', eacute:'é', iacute:'í', oacute:'ó', uacute:'ú', ntilde:'ñ' };
    return names[named?.toLowerCase()] ?? whole;
  });
}
function attrs(tag: string): Record<string, string> {
  const values: Record<string, string> = {};
  const raw = tag.replace(/^<[\w-]+\s*|\s*\/?>$/g, '');
  for (const match of raw.matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g))
    values[match[1].toLowerCase()] = decode(match[2] ?? match[3] ?? match[4] ?? '');
  return values;
}
function plain(html: string): string {
  return decode(html.replace(/<[^>]*>/g, ' ')).replace(/[\u2066-\u2069]/g, '').replace(/\s+/g,' ').trim();
}
function hidden(a: Record<string,string>): boolean {
  return 'hidden' in a || 'disabled' in a || a['aria-hidden'] === 'true' || a['aria-disabled'] === 'true' ||
    /display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style ?? '');
}
function canonicalAsin(value: string, asin: string): boolean {
  try {
    const url = new URL(value);
    return url.origin === 'https://www.primevideo.com' &&
      (url.pathname === '/detail/'+asin || url.pathname === '/-/es/detail/'+asin) &&
      !url.username && !url.password && !url.hash &&
      (!url.search || url.search === '?tr=es');
  } catch { return false; }
}

const UNAVAILABLE = /este (?:vídeo|video|título|contenido) no est[aá] disponible|no (?:est[aá]|se encuentra) disponible en (?:tu|su|esta) (?:país|región|ubicación)|no se puede (?:reproducir|ver) en (?:tu|su) (?:país|región|ubicación)|dejar[aá] de estar disponible|ya no est[aá] disponible|ha caducado|ha expirado|this (?:video|title) is (?:not|no longer|currently un) ?available|not available in your (?:country|location|region)/i;

export function primeVideoVerified(html: string, responseUrl: string, candidate: Candidate = PRIME_CANDIDATE): boolean {
  if (responseUrl !== candidate.url || !canonicalAsin(responseUrl, candidate.asin)) return false;
  const links = Array.from(html.matchAll(/<link\b[^>]*>/gi), m => attrs(m[0])).filter(a => a.rel?.toLowerCase() === 'canonical');
  if (links.length !== 1 || links[0].href !== candidate.url || !canonicalAsin(links[0].href, candidate.asin)) return false;

  const scripts = Array.from(html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script\s*>/gi));
  const hydration = scripts.filter(m => attrs(m[1]).id === 'dv-web-page-hydration-data');
  if (hydration.length !== 1) return false;
  // Do not execute, evaluate, or follow any provider script or media URL.
  let data: any;
  try { data = JSON.parse(hydration[0][2]); } catch { return false; }
  const init = data?.init;
  if (init?.path !== '/detail/' + candidate.asin) return false;
  const detail = init?.preparations?.body?.atf?.state?.detail?.headerDetail?.[candidate.gti];
  if (!detail || detail.catalogId !== candidate.gti || detail.gti !== candidate.gti || detail.title !== candidate.title || detail.entityType !== 'Movie' ||
      detail.titleType !== 'movie' || detail.releaseYear !== candidate.year ||
      detail.duration !== candidate.duration || !Array.isArray(detail.audioTracks) ||
      !detail.audioTracks.some((track: unknown) => typeof track === 'string' && track.trim() === 'Català')) return false;

  // Active visible paid streaming offer in the ES storefront, not a generic site CTA,
  // trailer, purchase/rental price, hidden recommendation or subtitle metadata.
  const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  if (UNAVAILABLE.test(plain(body))) return false;
  if (candidate.kind === 'rent') {
    // These are current TVOD offers, not a subscription. Require each button's own price.
    const buttons = Array.from(body.matchAll(/(<button\b[^>]*>)([\s\S]*?)<\/button\s*>/gi));
    const hasOffer = (verb: 'Alquilar' | 'Comprar'): boolean => buttons.some(m => {
      const a = attrs(m[1]);
      if (hidden(a) || a.type !== 'submit' || !a.class?.split(/\s+/).includes('tvod-button')) return false;
      const spans = Array.from(m[2].matchAll(/(<span\b[^>]*>)([\s\S]*?)<\/span\s*>/gi))
        .filter(x => attrs(x[1])['data-testid'] === 'text-component' && !hidden(attrs(x[1])))
        .map(x => plain(x[2]));
      if (spans.length !== 2 || !new RegExp('^'+verb+' (?:HD|SD|UHD)$').test(spans[0])) return false;
      if (!/^\d+(?:[,.]\d{2})?\s*\u20ac$/.test(spans[1])) return false;
      return plain(a['aria-label'] ?? '') === spans.join(' ');
    });
    const entitlement = Array.from(body.matchAll(/(<span\b[^>]*>)([\s\S]*?)<\/span\s*>/gi)).some(m => {
      const a = attrs(m[1]);
      return a['data-testid'] === 'entitlement-message' && !hidden(a) && plain(m[2]) === 'Disponible para alquilar o comprar';
    });
    return hasOffer('Alquilar') && hasOffer('Comprar') && entitlement;
  }
  const trial = Array.from(body.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a\s*>/gi)).some(m => {
    const a = attrs(m[1]);
    const marker = a['data-testid'] === 'text-component' ||
      Array.from(m[2].matchAll(/<span\b[^>]*>/gi)).some(x => {
        const s = attrs(x[0]);
        return s['data-testid'] === 'text-component' && !hidden(s);
      });
    return marker && !hidden(a) && !!a.href &&
      (candidate.titleId!==PRIME_SOMNI_CANDIDATE.titleId&&candidate.titleId!==PRIME_VAMPIRA_CANDIDATE.titleId||primeMembership(a,candidate)) &&
      /^Periodo de prueba de \d{1,2} días gratis$/i.test(plain(m[2]));
  });
  const marker = Array.from(body.matchAll(/(<([a-z][\w-]*)\b(?=[^>]*\bdata-testid\s*=\s*['"]entitlement-message['"])[^>]*>)([\s\S]*?)<\/\2\s*>/gi))
    .some(m => !hidden(attrs(m[1])) &&
      /^Se renueva automáticamente por \d+(?:[,.]\d{2})?\s*€\/mes tras el periodo de prueba\.?$/i.test(plain(m[3])));
  return trial && marker;
}

export async function syncPrimeSources(db: Database.Database): Promise<void> {
  const remove = db.prepare("DELETE FROM title_sources WHERE title_id = ? AND provider = 'primevideo'");
  for (const candidate of CANDIDATES) {
    const title = db.prepare("SELECT id FROM titles WHERE id = ? AND original_language = 'ca' AND type = 'movie' AND year = ?").get(candidate.titleId, candidate.year);
    if (!title) { remove.run(candidate.titleId); continue; }
    // A non-404/410 transport failure throws before writing. The daily scheduler
    // retains the last confirmed state on access barriers and temporary outages.
    const res = await fetch(candidate.url, {
      signal: AbortSignal.timeout(15000),
      headers: { Accept: 'text/html', 'Accept-Language': 'es-ES,es;q=0.9' },
      redirect: 'follow',
    });
    if ([404,410].includes(res.status)) { remove.run(candidate.titleId); continue; }
    if (!res.ok) throw new Error('Prime Video HTTP ' + res.status);
    if (!primeVideoVerified(await res.text(), res.url, candidate)) { remove.run(candidate.titleId); continue; }
    dbq.upsertTitleSource(db, { titleId: candidate.titleId, provider:'primevideo', kind:candidate.kind, url:candidate.url });
  }
}

