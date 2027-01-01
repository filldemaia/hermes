import type Database from 'better-sqlite3';
import * as dbq from '../db';

type Candidate = {
  titleId: string; year: number; type: 'movie' | 'series'; name: string; path: string;
  assetId?: number; programmeId?: number; minDurationSeconds?: number;
  requireCanonical?: boolean; verifyPrimaryEpisode?: boolean; expectedDateYear?: number; episodeCanonicalPath?: string;
};

// Individually reviewed official edition URLs, not search results or recommendations.
export const RTVE_SEGO_CAFE: Candidate = {titleId:"tmdb-series-307728",year:2025,type:"series",name:"El segon cafè",path:"el-segon-cafe/",programmeId:1001587,requireCanonical:true,verifyPrimaryEpisode:true,minDurationSeconds:1800};
export const RTVE_VENTILADOR: Candidate = {titleId:"tmdb-movie-1321756",year:2023,type:"movie",name:"El ventilador. Una història de rumba",path:"docu2/ventilador-documental-rumba/6919345/",assetId:6919345,minDurationSeconds:3300,requireCanonical:true,expectedDateYear:2023};
// Production premiered in December 2025; RTVE broadcast on 18 January 2026.
export const RTVE_ELS_GIRONA: Candidate = {titleId:"tmdb-movie-1607260",year:2025,type:"movie",name:"Els Girona",path:"docu2/els-girona/16892496/",assetId:16892496,minDurationSeconds:3000,requireCanonical:true,expectedDateYear:2026};
export const RTVE_FITMES: Candidate = {titleId:"tmdb-series-308996",year:2022,type:"series",name:"FitMés",path:"fitmes/",programmeId:145390,requireCanonical:true,verifyPrimaryEpisode:true,minDurationSeconds:1500};
export const RTVE_FONAMENTALS: Candidate = {titleId:"tmdb-series-327588",year:2026,type:"series",name:"Fonamentals",path:"fonamentals/",programmeId:1029962,requireCanonical:true,verifyPrimaryEpisode:true,minDurationSeconds:1500};
export const RTVE_GLUPS: Candidate = {titleId:"tmdb-movie-1405923",year:1985,type:"movie",name:"Glupss",path:"teatre-a-larxiu/arxiu-tve-catalunya-glupss/1717108/",assetId:1717108,requireCanonical:true,expectedDateYear:1985,minDurationSeconds:5700};
export const RTVE_GRAN_TONINO: Candidate = {titleId:"tmdb-series-310615",year:2026,type:"series",name:"Gran Tonino. La playlist de la teva vida",path:"gran-tonino-la-playlist-de-la-teva-vida/",programmeId:1029104,requireCanonical:true,verifyPrimaryEpisode:true,minDurationSeconds:1500};
export const RTVE_HISTORIES_CREU: Candidate = {"titleId":"tmdb-series-335832","year":1986,"type":"series","name":"Històries de cara i creu","path":"histories-de-cara-i-creu/","programmeId":1000360,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1800};
export const RTVE_I_ARA_QUE: Candidate = {titleId:"tmdb-series-327542",year:2026,type:"series",name:"I ara què?",path:"i-ara-que/",programmeId:1029671,requireCanonical:true,verifyPrimaryEpisode:true,minDurationSeconds:2400};
export const RTVE_JAVIER_CERCAS: Candidate = {"titleId":"tmdb-movie-1481003","year":2025,"type":"movie","name":"Javier Cercas i l'impostor","path":"docu2/javier-cercas-limpostor/16563025/","assetId":16563025,"minDurationSeconds":3000,"requireCanonical":true,"expectedDateYear":2025};
export const RTVE_1121: readonly Candidate[] = [{"titleId":"tmdb-series-308884","year":2024,"type":"series","name":"L'altaveu","path":"laltaveu/","programmeId":1000232,"episodeCanonicalPath":"l-altaveu/","minDurationSeconds":3600,"requireCanonical":true,"verifyPrimaryEpisode":true},{"titleId":"tmdb-series-307726","year":2025,"type":"series","name":"L'altaveu al pati","path":"laltaveu-al-pati/","programmeId":1001548,"episodeCanonicalPath":"l-altaveu-al-pati/","minDurationSeconds":2400,"requireCanonical":true,"verifyPrimaryEpisode":true},{"titleId":"tmdb-series-307713","year":2025,"type":"series","name":"L'any que vas néixer","path":"lany-que-vas-neixer/","programmeId":1001540,"episodeCanonicalPath":"l-any-que-vas-neixer/","minDurationSeconds":2400,"requireCanonical":true,"verifyPrimaryEpisode":true}];
// Original 2020 documentary; this exact Catalan RTVE television edition aired in December 2021.
export const RTVE_BOSNIA: Candidate = {"titleId":"tmdb-movie-855853","year":2020,"type":"movie","name":"La última cinta des de Bòsnia","path":"som-documentals/ultim-cinta-bosnia/6254359/","assetId":6254359,"minDurationSeconds":3200,"requireCanonical":true,"expectedDateYear":2021};
export const RTVE_1201: readonly Candidate[] = [{"titleId":"tmdb-movie-1800693","year":2026,"type":"movie","name":"La cadira buida","path":"docu2/cadira-buida/17371096/","assetId":17371096,"requireCanonical":true,"expectedDateYear":2026,"minDurationSeconds":2900},{"titleId":"tmdb-movie-1809869","year":2026,"type":"movie","name":"La casa de Peret","path":"docu2/casa-peret/17269386/","assetId":17269386,"requireCanonical":true,"expectedDateYear":2026,"minDurationSeconds":2700}];
export const RTVE_CLAROR: Candidate = {titleId:'tmdb-series-335864',year:1989,type:'series',name:'La claror daurada',path:'la-claror-daurada/',programmeId:133110,requireCanonical:true,verifyPrimaryEpisode:true,minDurationSeconds:1400};
export const RTVE_1321: readonly Candidate[] = [{"titleId":"tmdb-series-221518","year":1983,"type":"series","name":"La plaça del diamant","path":"la-placa-del-diamant/","programmeId":59290,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":3000},{"titleId":"tmdb-series-307766","year":2022,"type":"series","name":"La recepta perduda","path":"la-recepta-perduda/","programmeId":145611,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":2400}];
export const RTVE_1341: readonly Candidate[] = [{"titleId":"tmdb-series-335854","year":1984,"type":"series","name":"La Setmana Tràgica","path":"la-setmana-tragica/","programmeId":127933,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1300},{"titleId":"tmdb-series-327590","year":2024,"type":"series","name":"La Trampa","path":"la-trampa/","programmeId":1000529,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1100}];
export const RTVE_TIETA: Candidate = {"titleId":"tmdb-series-335831","year":1980,"type":"series","name":"Les nits de la tieta Rosa","path":"les-nits-de-la-tieta-rosa/","programmeId":118210,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1500};
export const RTVE_MAMARAZZIS: Candidate = {"titleId":"tmdb-series-307718","year":2025,"type":"series","name":"Mamarazzis pop & cor","path":"mamarazzis-pop-cor/","programmeId":1001551,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":3000};
export const RTVE_MARE_I_FILL: Candidate = {"titleId":"tmdb-series-335792","year":1980,"type":"series","name":"Mare i fill, societat limitada","path":"mare-i-fill-societat-limitada/","programmeId":59293,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1450};
export const RTVE_MARTA: Candidate = {"titleId":"tmdb-series-336641","year":1984,"type":"series","name":"Marta sempre, Marta tothora","path":"marta-sempre-marta-tothora/","programmeId":131810,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":2700};
export const RTVE_MUNEQUITA: Candidate = {"titleId":"tmdb-movie-1533489","year":2025,"type":"movie","name":"Muñequita linda","path":"docu2/munequita-linda/16798256/","assetId":16798256,"minDurationSeconds":3750,"requireCanonical":true,"expectedDateYear":2025};
export const RTVE_1641: readonly Candidate[] = [{"titleId":"tmdb-series-327538","year":2026,"type":"series","name":"No se n'ha parlat prou","path":"no-se-nha-parlat-prou/","programmeId":1030095,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":3000},{"titleId":"tmdb-series-308215","year":2015,"type":"series","name":"Noms propis","path":"noms-propis/","programmeId":92051,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1650},{"titleId":"tmdb-series-342008","year":2026,"type":"series","name":"Nous guerrers","path":"nous-guerrers/","programmeId":1031244,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":2700}];
// 2015 catalogue production, first TV broadcast 2016, exact Catalan documentary.
export const RTVE_PACO_CANDEL: Candidate = {"titleId":"tmdb-movie-1724484","year":2015,"type":"movie","name":"Paco Candel, l'altre català","path":"especials-en-catala/especials-tve-catalunya-paco-candel-laltre-catala/3524244/","assetId":3524244,"requireCanonical":true,"expectedDateYear":2016,"minDurationSeconds":3400};
export const RTVE_MARIT: Candidate = {"titleId":"tmdb-series-335750","year":1997,"name":"Per a què serveix un marit?","type":"series","programmeId":175350,"path":"per-a-que-serveix-un-marit/","requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1200};
export const RTVE_PERSPECTIVES: Candidate = {"titleId":"tmdb-movie-1724492","year":2026,"type":"movie","name":"Perspectives. Una manera de viure","path":"docu2/perspectives-manera-viure/17042432/","assetId":17042432,"requireCanonical":true,"expectedDateYear":2026,"minDurationSeconds":2700};
// RTVE announced the December 2022 premiere; current metadata records April 2026 rebroadcast.
export const RTVE_POETES: Candidate = {"titleId":"tmdb-movie-1725022","year":2022,"type":"movie","name":"Poetes, 50 anys després","path":"som-documentals/poetes-50-anys-despres/6765493/","assetId":6765493,"requireCanonical":true,"expectedDateYear":2026,"minDurationSeconds":2100};
export const RTVE_1801: readonly Candidate[] = [{"titleId":"tmdb-series-336642","year":1995,"type":"series","name":"Pret a Porter","path":"pret-a-porter/","programmeId":119293,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1200},{"titleId":"tmdb-series-308835","year":2016,"type":"series","name":"Punts de vista","path":"punts-de-vista/","programmeId":101631,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1200}];
export const RTVE_RAIMON: Candidate = {"titleId":"tmdb-movie-1664620","year":2023,"type":"movie","name":"Raimon, l'home que diu no","path":"docu2/raimon-home-cantautor/7005704/","assetId":7005704,"requireCanonical":true,"expectedDateYear":2023,"minDurationSeconds":3500};
export const RTVE_RESCAT: Candidate = {"titleId":"tmdb-series-327534","year":2026,"type":"series","name":"Rescat","path":"rescat/","programmeId":1030092,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":2100};
export const RTVE_TEMPS_ENRERE: Candidate = {"titleId":"tmdb-series-307715","year":2025,"type":"series","name":"Temps enrere","path":"temps-enrere/","programmeId":1001467,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1500};
export const RTVE_TOCAT: Candidate = {"titleId":"tmdb-series-334993","year":1997,"type":"series","name":"Tocat de l'ala","path":"tocat-de-lala/","programmeId":175330,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1200};
// 2013 festival premiere; current RTVE card carries 2014 broadcast date and an exact Spanish-spelling canonical alias.
export const RTVE_TOTI: Candidate = {"titleId":"tmdb-movie-319336","year":2013,"type":"movie","name":"Toti Soler: D'una manera silenciosa","path":"especials-en-catala/especial-tve-catalunya-toti-soler-duna-manera-silenciosa/2624984/","assetId":2624984,"requireCanonical":true,"expectedDateYear":2014,"minDurationSeconds":3250};
const CANDIDATES: readonly Candidate[] = [
  {"titleId":"tmdb-series-336653","year":1985,"type":"series","name":"Una parella al vostre gust","path":"una-parella-al-vostre-gust/","programmeId":119292,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1200},
  {"titleId":"tmdb-series-307770","year":2022,"type":"series","name":"Va de verd","path":"va-de-verd/","programmeId":167550,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1200},
  {"titleId":"tmdb-series-336655","year":1982,"type":"series","name":"V├¡dua, per├▓ no gaire","path":"vidua-pero-no-gaire/","programmeId":127974,"requireCanonical":true,"verifyPrimaryEpisode":true,"minDurationSeconds":1200},
  RTVE_TEMPS_ENRERE,
  RTVE_TOCAT,
  RTVE_TOTI,
  RTVE_RESCAT, RTVE_RAIMON, ...RTVE_1801, RTVE_POETES, RTVE_PERSPECTIVES, RTVE_MARIT, RTVE_PACO_CANDEL, ...RTVE_1641, RTVE_MUNEQUITA, ...RTVE_1321, ...RTVE_1341, RTVE_TIETA, RTVE_MAMARAZZIS, RTVE_MARE_I_FILL, RTVE_MARTA,
  RTVE_BOSNIA, ...RTVE_1121, ...RTVE_1201, RTVE_CLAROR,
  RTVE_I_ARA_QUE, RTVE_JAVIER_CERCAS,
  RTVE_HISTORIES_CREU,
  RTVE_GLUPS, RTVE_GRAN_TONINO,
  RTVE_FITMES, RTVE_FONAMENTALS,
  {"titleId":"tmdb-series-325062","year":1979,"type":"series","name":"Doctor Caparrós, medicina general","path":"doctor-caparros-medicina-general/","programmeId":59291},
  {"titleId":"tmdb-series-307724","year":2025,"type":"series","name":"Cuina Brutal","path":"cuina-brutal/","programmeId":1001529},
  {"titleId":"tmdb-movie-1710698","year":2025,"type":"movie","name":"De Badalona a Brooklyn","path":"docu2/badalona-brooklyn-jordi-fernandez/16987985/","assetId":16987985,"minDurationSeconds":3400},
  {"titleId":"tmdb-series-308995","year":2025,"type":"series","name":"De cara a barraca","path":"de-cara-a-barraca/","programmeId":1001536},

  {"titleId":"tmdb-movie-622086","year":2019,"type":"movie","name":"Cinema Mon Amour","path":"especials-en-catala/especial-tve-catalunya-cinema-mon-amour/5556744/","assetId":5556744,"minDurationSeconds":3000},

  {"titleId":"tmdb-series-342005","year":2026,"type":"series","name":"Catalunya fantàstica","path":"catalunya-fantastica/","programmeId":1031247},
  {"titleId":"tmdb-series-338697","year":2026,"type":"series","name":"Cervells mínims","path":"cervells-minims/","programmeId":1031357},

  {"titleId":"tmdb-series-307779","year":2020,"type":"series","name":"Cafè d'idees","path":"cafe-didees/","programmeId":131940},
  {"titleId":"tmdb-movie-1356425","year":2024,"type":"movie","name":"Anita, la miliciana tenia nom","path":"docu2/docu2-anita-miliciana-tenia-nom/16389990/","assetId":16389990,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1224496","year":1983,"type":"movie","name":"Antaviana","path":"teatre-a-larxiu/antaviana/6842409/","assetId":6842409},
  {"titleId":"tmdb-series-307722","year":2025,"type":"series","name":"Aquí la Terra","path":"aqui-la-terra/","programmeId":1001635},
  {"titleId":"tmdb-series-335036","year":1981,"type":"series","name":"Amor meu","path":"amor-meu/","programmeId":168650},
  {"titleId":"tmdb-series-336634","year":1987,"type":"series","name":"Amor, salut i feina","path":"amor-salut-i-feina/","programmeId":129453},
  {"titleId":"tmdb-movie-1464284","year":2025,"type":"movie","name":"Alexina B. Vides en composició","path":"docu2/alexina-vidas-composicion/16920006/","assetId":16920006},
  { titleId:'tmdb-movie-1873157', year:2026, type:'movie', name:'18.250 dies de Ràdio 4', path:'docu2/docu-2-18250-dies-radio-4/17352255/', assetId:17352255 },
  { titleId:'tmdb-series-335886', year:1988, type:'series', name:"A L'est del Besòs", path:'a-lest-del-besos/', programmeId:94150 },
  { titleId:'tmdb-movie-436828', year:2017, type:'movie', name:'Incerta glòria', path:'cinema-en-catala/incerta-gloria-vo/15927472/', assetId:15927472 },
  { titleId:'tmdb-movie-575440', year:2019, type:'movie', name:'Els dies que vindran', path:'cinema-en-catala/els-dies-vindran/16008596/', assetId:16008596 },
  { titleId:'tmdb-movie-438634', year:2017, type:'movie', name:'Verano 1993', path:'somos-cine/verano-1993/5926719/', assetId:5926719 },
  { titleId:'tmdb-movie-304739', year:1982, type:'movie', name:'La plaça del Diamant - Pel·lícula sencera', path:'cinema-en-catala/placa-diamant-pelicula-sencera/6706659/', assetId:6706659 },
  { titleId:'tmdb-movie-286250', year:2014, type:'movie', name:'Rastres de Sàndal', path:'cinema-en-catala/cinema-2-rastres-sandal/16880550/', assetId:16880550 },
  { titleId:'tmdb-movie-1007644', year:2022, type:'movie', name:'El techo amarillo', path:'el-techo-amarillo/techo-amarillo/6795513/', assetId:6795513 },
  { titleId:'tmdb-series-334867', year:2019, type:'series', name:'Bany compartit', path:'bany-compartit/', programmeId:125570 },
  RTVE_SEGO_CAFE, RTVE_VENTILADOR, RTVE_ELS_GIRONA,
];
const BASE = 'https://www.rtve.es/play/videos/';

function decode(s: string): string {
  return s.replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (_, n: string) => {
    const value = n[0].toLowerCase() === 'x' ? Number.parseInt(n.slice(1),16) : Number(n);
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : '';
  }).replace(/&(?:amp|quot|apos|nbsp);/g, n => ({'&amp;':'&','&quot;':'"','&apos;':"'",'&nbsp;':' '}[n] || n));
}
const clean = (s: string) => decode(s.replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim().normalize('NFC');
const unavailable = /(?:vídeo|video|contingut|contenido)\s+(?:ya\s+)?no\s+(?:está|està)\s+disponible|ha\s+caducad[oa]|no\s+disponible\s+en\s+tu\s+país|no\s+disponible\s+al\s+teu\s+país/i;

export function rtveVerified(html: string, candidate: Pick<Candidate,'name'|'type'|'assetId'|'programmeId'|'path'|'minDurationSeconds'|'requireCanonical'|'expectedDateYear'>, now = Date.now()): boolean {
  // The exact 3524244 Catalan documentary is served on the Catalan spelling,
  // while its HTML canonical still uses the Spanish spelling. No other alias.
  const canonicalPath = candidate.type==='movie' && candidate.assetId===3524244 &&
    candidate.name===RTVE_PACO_CANDEL.name && candidate.path===RTVE_PACO_CANDEL.path
    ? 'especiales-en-catala/especials-tve-catalunya-paco-candel-laltre-catala/3524244/'
    : candidate.type==='movie' && candidate.assetId===2624984 &&
      candidate.name===RTVE_TOTI.name && candidate.path===RTVE_TOTI.path
    ? 'especiales-en-catala/especial-tve-catalunya-toti-soler-duna-manera-silenciosa/2624984/' : candidate.path;
  if(candidate.requireCanonical&&!exactCanonical(html,BASE+canonicalPath))return false;
  const title = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  if (!title || clean(title) !== candidate.name || unavailable.test(html)) return false;
  const langs = [...html.matchAll(/<dt[^>]*>\s*Idiom(?:as|es)\s*<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)].map(m=>clean(m[1]));
  // The actual technical language field must explicitly name Catalan, not a subtitle or UI language.
  if (!langs.includes('Catalán')) return false;
  for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let x: Record<string,unknown>;
    try { x = JSON.parse(match[1]); } catch { continue; }
    if (!x || x.name !== candidate.name) continue;
    if(candidate.expectedDateYear!==undefined&&(typeof x.datePublished!=='string'||!x.datePublished.startsWith(candidate.expectedDateYear+'-')))continue;
    if (x.inLanguage !== 'ca' && !(x.inLanguage === undefined && x['@type'] === 'TVEpisode' && candidate.type === 'movie')) continue;
    if (x.expires !== undefined && (typeof x.expires !== 'string' || !(Date.parse(x.expires) > now))) return false;
    if (candidate.type === 'movie') {
      if (!['Movie','TVEpisode'].includes(String(x['@type'])) || !candidate.assetId || !x.video || typeof x.video !== 'object') continue;
      const v = x.video as Record<string,unknown>;
      if (v.embedUrl !== 'https://www.rtve.es/drmn/embed/video/'+candidate.assetId || v.name !== candidate.name) continue;
      const duration = typeof v.duration === 'string' && v.duration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
      if (!duration || Number(duration[1]||0)*3600 + Number(duration[2]||0)*60 + Number(duration[3]||0) < (candidate.minDurationSeconds ?? 3600)) continue;
      // The visible title page must retain its full-video player asset, not a teaser or archive entry.
      return new RegExp('data-idasset=["\']?'+candidate.assetId+'(?:["\']|\\s|>)','i').test(html)
        && [...html.matchAll(/data-setup='([\s\S]*?)'/g)].some(m=>{
          try { const setup=JSON.parse(decode(m[1])); return setup.id===candidate.assetId && String(setup.idAsset)===String(candidate.assetId) && setup.isLive===false; } catch { return false; }
        });
    } else {
      if (x['@type'] !== 'TVSeries' || !candidate.programmeId || (candidate.requireCanonical&&x.url!==BASE+candidate.path)) continue;
      if (!new RegExp('data-idprograma=["\']?'+candidate.programmeId+'(?:["\']|\\s|>)','i').test(html)) continue;
      // The official programme must still link directly to an episode via its primary play action.
      return !!rtvePrimaryEpisode(html,candidate.path);
    }
  }
  return false;
}

function exactCanonical(html:string,url:string):boolean{
  const links=[...html.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>/\brel=["']canonical["']/i.test(t));
  return links.length===1&&links[0].match(/\bhref=["']([^"']+)["']/i)?.[1]===url;
}
export function rtvePrimaryEpisode(html:string,path:string):{url:string,assetId:number}|null{
  const hits=[...html.matchAll(/<a\b[^>]*class=["']goto_media["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .filter(m=>!(/\s(?:hidden|disabled)(?:\s|=|>)/i.test(m[0].slice(0,m[0].indexOf('>')+1))||/aria-(?:hidden|disabled)=["']true["']/i.test(m[0].slice(0,m[0].indexOf('>')+1)))&&m[1].startsWith(BASE+path)&&/^[a-z0-9-]+\/[1-9]\d*\/$/.test(m[1].slice((BASE+path).length))&&/Mira-ho ara|Veure ara|Ver ahora/i.test(m[2]));
  if(!hits.length)return null;
  const url=hits[0][1],assetId=Number(url.split('/').at(-2));
  if(!Number.isSafeInteger(assetId))return null;
  return {url,assetId};
}
export function rtveSeriesEpisodeVerified(html:string,episode:{url:string,assetId:number},series:Candidate,now=Date.now()):boolean{
  const programme=BASE+series.path;
  if(!episode.url.startsWith(programme)||!/^[a-z0-9-]+\/[1-9]\d*\/$/.test(episode.url.slice(programme.length))||
    Number(episode.url.split('/').at(-2))!==episode.assetId)return false;
  // RTVE's three identified apostrophe titles have a pinned hyphenated canonical episode
  // alias, despite the programme CTA and structured URL using the non-hyphenated path.
  // Still require exact episode suffix, asset ID and programme structured identity.
  const canonicalEpisode=series.episodeCanonicalPath?BASE+series.episodeCanonicalPath+episode.url.slice(programme.length):episode.url;
  if(!exactCanonical(html,canonicalEpisode))return false;
  for(const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{
      const x=JSON.parse(m[1]),p=x?.partOfSeries;
      if(x?.['@type']!=='TVEpisode'||typeof x.name!=='string'||x.url!==episode.url||p?.['@type']!=='TVSeries'||p.name!==series.name||p.url!==programme||p.inLanguage!=='ca')continue;
      if(rtveVerified(html,{name:x.name,type:'movie',path:canonicalEpisode.slice(BASE.length),assetId:episode.assetId,minDurationSeconds:series.minDurationSeconds,requireCanonical:true},now))return true;
    }catch{continue;}
  }
  return false;
}

export async function syncRtveSources(db: Database.Database): Promise<void> {
  const remove = db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='rtve'");
  for (const candidate of CANDIDATES) {
    const title = db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type=? AND year=?").get(candidate.titleId,candidate.type,candidate.year);
    if (!title) { remove.run(candidate.titleId); continue; }
    const url = BASE+candidate.path;
    const page = await fetch(url,{signal:AbortSignal.timeout(15000),headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9,es;q=0.8'}});
    if ([404,410].includes(page.status)) { remove.run(candidate.titleId); continue; }
    if (!page.ok) throw new Error('RTVE HTTP '+page.status);
    const html=await page.text();
    let verified=page.url===url&&rtveVerified(html,candidate);
    if(verified&&candidate.verifyPrimaryEpisode){
      const episode=rtvePrimaryEpisode(html,candidate.path);
      if(!episode)verified=false;
      else{
        const ep=await fetch(episode.url,{signal:AbortSignal.timeout(15000),headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9,es;q=0.8'}});
        if([404,410].includes(ep.status))verified=false;
        else if(!ep.ok)throw Error('RTVE episode HTTP '+ep.status);
        else verified=ep.url===episode.url&&rtveSeriesEpisodeVerified(await ep.text(),episode,candidate);
      }
    }
    if(!verified)remove.run(candidate.titleId);
    else dbq.upsertTitleSource(db,{titleId:candidate.titleId,provider:'rtve',kind:'free',url});
    await new Promise<void>(r=>setTimeout(r,2000));
  }
}
