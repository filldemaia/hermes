import type Database from 'better-sqlite3';
import * as dbq from '../db';

type Video = {slug:string; asset:string; name:string; year:number; minutes:number; creditedYear?:'MNAC, 2026'};
type Movie = Video & {titleId:string; catalogueYear:number};
const MOVIES: readonly Movie[] = [
  // Official CaixaForum release 14 March 2024; exact page credits 2023 production.
  {"titleId":"tmdb-movie-1319568","catalogueYear":2024,"slug":"una-pedra-a-la-sabata-perejaume-brossa-baixas","asset":"6341835801112","name":"Una pedra a la sabata. Perejaume + Brossa + Baixas","year":2023,"minutes":67},
  {"titleId":"tmdb-movie-1356548","catalogueYear":2023,"slug":"sert-miro-dibujado-por-la-luz","asset":"6330352334112","name":"Sert/Miró. Dibujado por la luz","year":2023,"minutes":58},
  {"titleId":"tmdb-movie-1199209","catalogueYear":2023,"slug":"revolutionary-quartet-el-enigma-gerhard","asset":"6344269995112","name":"Revolutionary Quartet, el enigma Gerhard","year":2023,"minutes":94},
  {"titleId":"tmdb-movie-1691897","catalogueYear":2026,"slug":"pere-gimferrer-retrat-dun-artista-adolescent","asset":"6393692744112","name":"Pere Gimferrer. Retrat d'un artista adolescent","year":2026,"minutes":60},
  {titleId:'tmdb-movie-1619786',catalogueYear:2023,slug:'la-ciutat-del-mar',asset:'6396663398112',name:'La ciutat del mar',year:2023,minutes:57},
  // MACBA producer confirms exact 2026 title; Spanish-market offer has Catalan audio and full 31-minute CTA.
  {titleId:'tmdb-movie-1840872',catalogueYear:2026,slug:'habitare-els-nostres-noms',asset:'6405862204112',name:'Habitaré els nostres noms',year:2026,minutes:31},
  {titleId:'tmdb-movie-1758911',catalogueYear:2026,slug:'lodissea-del-vell-mari',asset:'6398074914112',name:"L'odissea del vell marí",year:2026,minutes:62},
  {titleId:'tmdb-movie-1401332',catalogueYear:2024,slug:'tapies-el-joc-de-saber-mirar',asset:'6364949433112',name:'Tàpies, el joc de saber mirar',year:2024,minutes:54},
  {titleId:'tmdb-movie-1319646',catalogueYear:2019,slug:'resurreccio',asset:'6360344604112',name:'Resurrecció',year:2019,minutes:53},
  {titleId:'tmdb-movie-1292353',catalogueYear:2023,slug:'joan-oro-la-formula-de-la-vida',asset:'6338863092112',name:'Joan Oró. La fórmula de la vida',year:2023,minutes:55},
  {titleId:'tmdb-movie-1320323',catalogueYear:2024,slug:'constel-lacio-portabella',asset:'6364638584112',name:'Constel·lació Portabella',year:2024,minutes:88},
  {titleId:'tmdb-movie-1490428',catalogueYear:2025,slug:'el-secret-de-miro',asset:'6368043339112',name:'El Secret de Miró',year:2025,minutes:51},
  // 3Cat credits the 2025 co-production released 16 March 2026.
  {titleId:'tmdb-movie-1653053',catalogueYear:2026,slug:'eclosio',asset:'6390303291112',name:'Eclosió',year:2025,minutes:41},
  // Fundació Joan Miró announced the documentary in January 2023, made in 2022.
  {titleId:'tmdb-movie-1338355',catalogueYear:2023,slug:'los-tapices-de-miro',asset:'6318791287112',name:'Los tapices de Miró',year:2022,minutes:40},
];
const SERIES={titleId:'tmdb-series-259043',year:2023,slug:'el-poder-femenino-en-el-cine',asset:'251',name:'El poder femenino en el cine',
  episodes:[
    {slug:'sobre-el-amor',asset:'6337790568112',name:'Sobre el amor',year:2023,minutes:12},
    {slug:'sobre-la-creacion',asset:'6337861184112',name:'Sobre la creación',year:2023,minutes:15},
    {slug:'sobre-el-deseo',asset:'6337862081112',name:'Sobre el deseo',year:2023,minutes:12},
    {slug:'sobre-el-pecat',asset:'6337867901112',name:'Sobre el pecat',year:2023,minutes:12},
    {slug:'sobre-la-transformacion',asset:'6337868291112',name:'Sobre la transformación',year:2023,minutes:11},
  ] as readonly Video[],
};
// Exact 2024 documentary miniseries about the creation of Alexina B., not a concert offer.
export const JE_SUIS_UN_ANGE={titleId:'tmdb-series-284951',year:2024,slug:'je-suis-un-ange',asset:'257',name:'Je suis un ange',
  episodes:[
    {slug:'iestadisticamente-muy-improbable',asset:'6344221987112',name:'I.Estadísticamente muy improbable',year:2024,minutes:33},
    {slug:'iiser-extraordinario',asset:'6344253890112',name:'II.Ser extraordinario',year:2024,minutes:36},
    {slug:'iiiel-verde-es-el-sistema',asset:'6344256744112',name:'III.El verde es el sistema',year:2024,minutes:31},
    {slug:'ivel-doble-de-uno',asset:'6344255480112',name:'IV.El doble de uno',year:2024,minutes:28},
  ] as readonly Video[],
};
// The producer MNAC credits the 2026 edition in each episode, not the generic country credit.
export const CAIXA_CIENCIA={titleId:'tmdb-series-329197',year:2026,slug:'la-ciencia-de-lart',asset:'320',name:"La ciència de l'art",
  episodes:[
    {slug:'el-penediment-disidre-nonell',asset:'6396153973112',name:'El penediment d’Isidre Nonell',year:2026,minutes:13,creditedYear:'MNAC, 2026'},
    {slug:'la-foscor-de-francisco-de-zurbaran',asset:'6396152325112',name:'La foscor de Francisco de Zurbarán',year:2026,minutes:12,creditedYear:'MNAC, 2026'},
    {slug:'la-reconstruccio-del-milicia-ferit',asset:'6396154377112',name:'La reconstrucció del Milicià ferit',year:2026,minutes:13,creditedYear:'MNAC, 2026'},
    {slug:'el-trencaclosques-de-sant-pere-del-burgal',asset:'6396154941112',name:'El trencaclosques de Sant Pere del Burgal',year:2026,minutes:14,creditedYear:'MNAC, 2026'},
    {slug:'el-secret-de-quentin-latour-el-millor-pastelista-del-mon',asset:'6396247079112',name:'El secret de Quentin Latour, el millor pastelista del món',year:2026,minutes:14,creditedYear:'MNAC, 2026'},
    {slug:'el-periple-del-marbre-de-sant-pere-de-rodes',asset:'6396241567112',name:'El periple del marbre de Sant Pere de Rodes',year:2026,minutes:17,creditedYear:'MNAC, 2026'},
  ] as readonly Video[],
};
 // Offstage: all four original 2022 season-one episodes are explicitly Catalan.
export const CAIXA_OFFSTAGE = {"titleId":"tmdb-series-259567","year":2022,"slug":"offstage","asset":"231","name":"Offstage","episodes":[{"slug":"offstage-con-xavier-sabata-y-daniel-riera","asset":"6322218674112","name":"Offstage con Xavier Sabata y Daniel Riera","year":2022,"minutes":30},{"slug":"offstage-con-anja-bihlmaier-y-laia-palau","asset":"6322225006112","name":"Offstage con Anja Bihlmaier y Laia Palau","year":2022,"minutes":14},{"slug":"offstage-con-jaume-plensa-y-quartet-casals","asset":"6322662561112","name":"Offstage con Jaume Plensa y Quartet Casals ","year":2022,"minutes":19},{"slug":"offstage-con-antonio-ruz-y-cesc-casadesus","asset":"6322661870112","name":"Offstage con Antonio Ruz y Cesc Casadesús","year":2022,"minutes":22}]};
const COLLECTIONS=[SERIES, JE_SUIS_UN_ANGE, CAIXA_CIENCIA, CAIXA_OFFSTAGE] as const;
const BASE='https://caixaforumplus.org/';
function decode(s:string):string {
  return s.replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n:string)=>{
    const x=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);
    return x>0&&x<=0x10ffff?String.fromCodePoint(x):'';
  }).replace(/&(?:amp|quot|apos|nbsp|ntilde|aacute|eacute|iacute|oacute|uacute);/g,n=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&nbsp;':' ','&ntilde;':'ñ','&aacute;':'á','&eacute;':'é','&iacute;':'í','&oacute;':'ó','&uacute;':'ú'}[n]||n));
}
const clean=(s:string)=>decode(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const attr=(tag:string,key:string)=>decode(tag.match(new RegExp('(?:^|\\s)'+key+'="([^"]*)"'))?.[1]||'');
const hasCanonical=(html:string,url:string)=>[...html.matchAll(/<link\b[^>]*>/gi)].some(m=>attr(m[0],'rel')==='canonical'&&attr(m[0],'href')===url);
function hasShare(html:string,action:string,asset:string,name:string):boolean{
  return [...html.matchAll(/<[^>]*\bdata-share-action="[^"]+"[^>]*>/g)].some(m=>attr(m[0],'data-share-action')===action&&attr(m[0],'data-share-id')===asset&&attr(m[0],'data-share-name')===name);
}
function hasPlay(html:string,klass:string):boolean {
  return [...html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)].some(m=>{
    const tag=m[0].slice(0,m[0].indexOf('>')+1);
    return attr(tag,'class').split(/\s+/).includes(klass)&&!/(?:\sdisabled(?:\s|=|>))/i.test(tag)&&clean(m[1]).includes('Empezar a ver');
  });
}
export function caixaVideoVerified(html:string,v:Video):boolean {
  if(!hasCanonical(html,BASE+'v/'+v.slug)||!hasShare(html,'share_video',v.asset,v.name)||!hasPlay(html,'p-capsule__start-watch'))return false;
  const audio=html.match(/<div class="p-capsule__audioValues">([\s\S]*?)<\/div>\s*<\/div>/)?.[1];
  if(!audio||![...audio.matchAll(/<div class="p-capsule__audioValue">([^<]+)(?:<\/div>|$)/g)].some(m=>clean(m[1])==='Catalán'))return false;
  const duration=html.match(/<div class="p-capsule__duration">Duración:\s*(?:(\d+)h\s*)?(\d+)min<\/div>/);
  const wholeHours=html.match(/<div class="p-capsule__duration">Duración:\s*(\d+)h<\/div>/);
  if(duration?60*Number(duration[1]||0)+Number(duration[2])!==v.minutes:!wholeHours||60*Number(wholeHours[1])!==v.minutes)return false;
  const synopsis=html.match(/<div class="p-capsule__synopsis-content">([\s\S]*?)<\/div>/)?.[1]||'';
  return v.creditedYear===undefined?clean(synopsis).includes('España, '+v.year):v.year===2026&&clean(synopsis).endsWith(v.creditedYear);
}
export function caixaSeriesVerified(html:string,series:typeof SERIES=SERIES):boolean {
  return hasCanonical(html,BASE+'c/'+series.slug)&&hasShare(html,'share_collection',series.asset,series.name)
    && hasPlay(html,'p-collection__start-watch')&&series.episodes.every(e=>html.includes('href="/v/'+e.slug+'"'))
    && (series.titleId!==CAIXA_CIENCIA.titleId||clean(html.match(/<div class="p-collection__synopsis-content">([\s\S]*?)<\/div>/)?.[1]||'').endsWith("Museu Nacional d'Art de Catalunya, 2026"));
}

export async function syncCaixaSources(db:Database.Database):Promise<void>{
  const remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='caixaforum'");
  const exists=db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type=? AND year=?");
  const fetchPage=async(url:string):Promise<string|null>=>{
    const r=await fetch(url,{headers:{Accept:'text/html','Accept-Language':'es-ES,es;q=0.9'},signal:AbortSignal.timeout(15000)});
    if([404,410].includes(r.status))return null;
    if(!r.ok)throw Error('CaixaForum+ HTTP '+r.status);
    if(r.url!==url)return null;
    const html=await r.text();
    await new Promise<void>(r=>setTimeout(r,1500));
    return html;
  };
  for(const v of MOVIES){
    if(!exists.get(v.titleId,'movie',v.catalogueYear)){remove.run(v.titleId);continue;}
    const url=BASE+'v/'+v.slug,html=await fetchPage(url);
    if(html&&caixaVideoVerified(html,v))dbq.upsertTitleSource(db,{titleId:v.titleId,provider:'caixaforum',kind:'free',url});
    else remove.run(v.titleId);
  }
  for(const series of COLLECTIONS){
    if(!exists.get(series.titleId,'series',series.year)){remove.run(series.titleId);continue;}
    const url=BASE+'c/'+series.slug,html=await fetchPage(url);
    if(!html||!caixaSeriesVerified(html,series)){remove.run(series.titleId);continue;}
    let verified=true;
    for(const v of series.episodes){
      const page=await fetchPage(BASE+'v/'+v.slug);
      if(!page||!caixaVideoVerified(page,v)){verified=false;break;}
    }
    if(verified)dbq.upsertTitleSource(db,{titleId:series.titleId,provider:'caixaforum',kind:'free',url});
    else remove.run(series.titleId);
  }
}
