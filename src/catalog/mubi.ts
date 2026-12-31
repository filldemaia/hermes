import type Database from 'better-sqlite3';
import * as dbq from '../db';

type Candidate = { titleId: string; filmId: number; slug: string; originalTitle: string; year: number; displayYear?: number };
const CANDIDATES: readonly Candidate[] = [
  { titleId:'tmdb-movie-438634', filmId:165181, slug:'summer-1993-2017', originalTitle:'Estiu 1993', year:2017 },
  { titleId:'tmdb-movie-575440', filmId:226007, slug:'the-days-to-come', originalTitle:'Els dies que vindran', year:2019 },
  // Festival premiere 2015, commercial release 2016 (Catalan Films and Acadèmia del Cinema Català).
  { titleId:'tmdb-movie-338553', filmId:167490, slug:'agata-s-friends', originalTitle:"Les amigues de l'Àgata", year:2016, displayYear:2015 },
  { titleId:'tmdb-movie-1071846', filmId:372138, slug:'creatura-2023', originalTitle:'Creatura', year:2023 },
];
const BASE = 'https://mubi.com/es/es/films/';

type Page = { props?: {
  httpContext?: { 'Client-Country'?: string };
  pageProps?: { initFilm?: {
    id?: number; original_title?: string; slug?: string; year?: number;
    consumable?: { film_id?: number; availability?: string; available_at?: string;
      availability_ends_at?: string; expires_at?: string; offered?: {type?: string}[];
      playback_languages?: { audio_options?: string[]; original_audio_language?: string;
        media_options?: {duration?: number} };
    };
  }};
}};

// The public regional title page supplies its active edition and actual audio options.
// Marketing copy, catalogue name and a trailer do not establish availability.
export function mubiVerified(html: string, candidate: Omit<Candidate,'titleId'>, now = Date.now()): boolean {
  const match=html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return false;
  try {
    const page=JSON.parse(match[1]) as Page;
    const film=page.props?.pageProps?.initFilm;
    const c=film?.consumable;
    const l=c?.playback_languages;
    return page.props?.httpContext?.['Client-Country']==='ES'
      && film?.id===candidate.filmId && film.slug===candidate.slug
      && film.original_title===candidate.originalTitle && film.year===(candidate.displayYear ?? candidate.year)
      && c?.film_id===candidate.filmId && c.availability==='live'
      && Date.parse(c.available_at || '') <= now
      && Date.parse(c.availability_ends_at || '') > now
      && Date.parse(c.expires_at || '') > now
      && Array.isArray(c.offered) && c.offered.some(o=>o?.type==='catalogue')
      && l?.original_audio_language==='Catalán'
      && Array.isArray(l.audio_options) && l.audio_options.some(track=>track==='Catalán (Original)' || track==='Catalán')
      && typeof l.media_options?.duration==='number' && l.media_options.duration>=3600;
  } catch { return false; }
}

export async function syncMubiSources(db: Database.Database): Promise<void> {
  const remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='mubi'");
  for (const candidate of CANDIDATES) {
    const title=db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type='movie' AND year=?").get(candidate.titleId,candidate.year);
    if (!title) { remove.run(candidate.titleId); continue; }
    const url=BASE+candidate.slug;
    const res=await fetch(url,{signal:AbortSignal.timeout(15000),headers:{Accept:'text/html','Accept-Language':'es-ES,es;q=0.9'}});
    if ([404,410].includes(res.status)) { remove.run(candidate.titleId); continue; }
    if (!res.ok) throw new Error('MUBI HTTP '+res.status);
    if (res.url!==url || !mubiVerified(await res.text(),candidate)) remove.run(candidate.titleId);
    else dbq.upsertTitleSource(db,{titleId:candidate.titleId,provider:'mubi',kind:'flatrate',url});
    await new Promise<void>(r=>setTimeout(r,2000));
  }
}
