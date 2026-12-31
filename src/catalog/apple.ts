import type Database from 'better-sqlite3';
import * as dbq from '../db';

// Only title editions reviewed on the official Spanish storefront.
const CANDIDATES: readonly {titleId:string;trackId:number;year:number;storeYear?:number;name:string;path:string}[] = [
  { titleId:'tmdb-movie-804251', trackId:1773439199, year:2022, name:'Alcarr\u00e0s', path:'alcarras/umc.cmc.3g6hebxy1plmpi22c7158fx6p' },
  { titleId:'tmdb-movie-1174481', trackId:1783544077, year:2024, name:'El 47', path:'el-47/umc.cmc.4ui4pu6xe5fj30fajk7qlw20h' },
  { titleId:'tmdb-movie-1022725', trackId:1703988737, year:2023, name:'Els encantats (Los encantados)', path:'els-encantats/umc.cmc.2stw934ert5j7guqe8u59cmbd' },
  { titleId:'tmdb-movie-1138248', trackId:1721236890, year:2023, name:'Saben aquell', path:'saben-aquell/umc.cmc.16bjvz4wpyhx4v7jmt3uivwz1' },
  { titleId:'tmdb-movie-438634', trackId:1773448840, year:2017, name:'Verano 1993', path:'verano-1993/umc.cmc.4qc5uythw1thu3cvfw7m6ygb8' },
  { titleId:'tmdb-movie-441583', trackId:1446649403, year:2018, name:'Las distancias', path:'las-distancias/umc.cmc.7fao85r55wa1cb5qpf1r1y4d8' },
  { titleId:'tmdb-movie-623634', trackId:1504489819, year:2019, storeYear:2020, name:'La Inocencia', path:'la-inocencia/umc.cmc.1zu16glm9i349k6bmjnb1paoi' },
  { titleId:'tmdb-movie-835268', trackId:1667037024, year:2022, name:'Suro', path:'suro/umc.cmc.2khafix1tx1ent0n2dcpsdw0p' },
  { titleId:'tmdb-movie-123362', trackId:718311638, year:2012, storeYear:2013, name:'Insensibles', path:'insensibles/umc.cmc.5f9l14bbsiv7no9oz4h78kg7m' },
  { titleId:'tmdb-movie-596998', trackId:1516616440, year:2018, storeYear:2019, name:'Can\u00e7\u00f3 per a tu', path:'canco-per-a-tu/umc.cmc.2tglubv3y2tpckda5ph2d6vk4' },
  { titleId:'tmdb-movie-1306284', trackId:1806388654, year:2025, name:'Wolfgang', path:'wolfgang/umc.cmc.72r7zkjhz4ifp75bllcng0cqc' },
  { titleId:'tmdb-movie-676679', trackId:1878656481, year:2025, name:'Olivia y el terremoto invisible', path:'olivia-y-el-terremoto-invisible/umc.cmc.4vudyydm7q75yu1kl069irfcd' },
];

export function appleOffer(item: Record<string, unknown> | undefined, id: number, name: string, year: number): 'rent' | 'buy' | null {
  if (!item || item.trackId !== id || item.trackName !== name || item.country !== 'ESP' ||
      typeof item.releaseDate !== 'string' || !item.releaseDate.startsWith(year+'-')) return null;
  const positive = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  if (positive(item.trackRentalPrice) || positive(item.trackHdRentalPrice)) return 'rent';
  return positive(item.trackPrice) || positive(item.trackHdPrice) ? 'buy' : null;
}

export function appleCatalanAudio(html: string): boolean {
  const block = html.match(/<dt[^>]*data-testid="languages-audio"[^>]*>\s*Audio\s*<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/i)?.[1];
  if (!block) return false;
  const text = block.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/[\u2066-\u2069]/g, '').replace(/\s+/g,' ').trim();
  return /(?:^|,\s*)Catal\u00e1n(?:\s*\(Espa\u00f1a\))?(?:\s*\([^)]*\))?(?=\s*,|\s*$)/i.test(text)
    && !/Catal\u00e1n[^(,]*(?:audiodescripci\u00f3n|descripci\u00f3n de audio)/i.test(text);
}

export async function syncAppleSources(db: Database.Database): Promise<void> {
  const remove = db.prepare("DELETE FROM title_sources WHERE title_id = ? AND provider = 'apple'");
  for (const candidate of CANDIDATES) {
    const title = db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type='movie' AND year=?").get(candidate.titleId, candidate.year);
    if (!title) { remove.run(candidate.titleId); continue; }
    const lookup = await fetch('https://itunes.apple.com/lookup?country=es&id='+candidate.trackId+'&entity=movie', { signal: AbortSignal.timeout(15000) });
    if (!lookup.ok) throw new Error('Apple lookup HTTP '+lookup.status);
    const data = await lookup.json() as {results?: Record<string,unknown>[]};
    if (!Array.isArray(data.results)) throw new Error('Apple lookup: incomplete response');
    const offer = appleOffer(data.results.find(r=>r.trackId===candidate.trackId), candidate.trackId, candidate.name, candidate.storeYear ?? candidate.year);
    if (!offer) { remove.run(candidate.titleId); continue; }
    const url = 'https://tv.apple.com/es/movie/'+candidate.path+'?playableId=tvs.sbd.9001:'+candidate.trackId;
    const page = await fetch(url,{signal:AbortSignal.timeout(15000),headers:{'Accept-Language':'es-ES,es;q=0.9',Accept:'text/html'}});
    if ([404,410].includes(page.status)) { remove.run(candidate.titleId); continue; }
    if (!page.ok) throw new Error('Apple TV HTTP '+page.status);
    const html = await page.text();
    if (page.url !== url && page.url !== url.replace('9001:', '9001%3A') || !appleCatalanAudio(html)) remove.run(candidate.titleId);
    else dbq.upsertTitleSource(db,{titleId:candidate.titleId,provider:'apple',kind:offer,url});
    await new Promise<void>(r=>setTimeout(r,3500));
  }
}
