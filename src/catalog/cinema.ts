import type Database from 'better-sqlite3';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import * as dbq from '../db';

export const CINEMA_DATASET='https://analisi.transparenciacatalunya.cat/Cultura-oci/Cinema-en-catal-/y2v3-axzp';
const ROOT='https://www.gencat.cat/llengua/cinema/';
const FEEDS=['provacin','cinemes','film_sessions'] as const;
const XML_LIMIT=2_000_000;
type Row=Record<string,unknown>;
type Candidate={id:string;original_title:string;catalan_title:string|null;year:number};
const norm=(s:unknown)=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const str=(v:unknown)=>typeof v==='string'?v.trim():'';
function numeric(v:unknown){return /^[1-9]\d{0,8}$/.test(str(v))?Number(v):null;}
function parseDay(value:unknown):string|null{
  const m=str(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!m)return null;
  const iso=m[3]+'-'+m[2]+'-'+m[1],d=new Date(iso+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso?iso:null;
}
function catalanOriginal(value:unknown){
  // The feed distinguishes the original language, including multilingual editions.
  // Never infer audio from translated titles, dubbed or subtitled screening codes.
  return norm(value).split(' ').some((part,i)=>part==='catala'||part==='valencia');
}
const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,trimValues:true,processEntities:true});
function parseFeed(xml:string,file:typeof FEEDS[number],tag:string,now:Date):{rows:Row[],generated:string}{
  if(xml.length>XML_LIMIT||/<!DOCTYPE|<!ENTITY/i.test(xml)||XMLValidator.validate(xml)!==true)throw Error('Cartellera XML no vàlid: '+file);
  const root=parser.parse(xml)?.dataroot;
  if(!root||root['@_xsi:noNamespaceSchemaLocation']!==file+'.xsd')throw Error('Cartellera esquema inesperat: '+file);
  const generated=str(root['@_generated']);
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(generated))throw Error('Cartellera sense data: '+file);
  const date=generated.slice(0,10),today=dbq.cinemaDay(now);
  const latest=new Date(today+'T00:00:00Z'),earliest=new Date(latest.getTime()-86400000);
  if(date<earliest.toISOString().slice(0,10)||date>today)throw Error('Cartellera desactualitzada: '+file);
  const all=root[tag]==null?[]:Array.isArray(root[tag])?root[tag]:[root[tag]];
  if(!all.every((x:unknown)=>x&&typeof x==='object'&&!Array.isArray(x)))throw Error('Cartellera files incompletes: '+file);
  return {rows:all,generated};
}
// The original productions and their commercial releases are independently corroborated:
// https://www.caramelfilms.es/peliculas/viva/ and https://sede.mcu.gob.es/CatalogoICAA/es-es/Peliculas/Detalle?Pelicula=196924
// https://atalantecinema.com/film/forastera/ and https://sede.mcu.gob.es/CatalogoICAA/es-es/Peliculas/Detalle?pelicula=106022
const RELEASE_EDITION:Record<number,{name:string;director:string;year:number;releaseYear:number;id:string}>={
  40830:{name:'Viva',director:'Aina Clotet',year:2025,releaseYear:2026,id:'tmdb-movie-1474225'},
  40828:{name:'Forastera',director:'Lucía Aleñar Iglesias',year:2025,releaseYear:2026,id:'tmdb-movie-1274757'}
};
function matchFilm(f:Row,films:Candidate[]):string|null{
  const year=Number(str(f.ANY)),names=new Set([norm(f.TITOL),norm(f.ORIGINAL)].filter(Boolean));
  const exact=films.filter(c=>c.year===year&&(names.has(norm(c.original_title))||names.has(norm(c.catalan_title))));
  const e=RELEASE_EDITION[numeric(f.IDFILM)??0];
  if(e&&e.year===year&&norm(f.TITOL)===norm(e.name)&&norm(f.DIRECCIO)===norm(e.director)&&parseDay(f.ESTRENA)?.startsWith(String(e.releaseYear))&&
      films.some(c=>c.id===e.id&&c.year===e.releaseYear&&(norm(c.original_title)===norm(e.name)||norm(c.catalan_title)===norm(e.name))))return exact.length===0?e.id:null;
  return exact.length===1?exact[0].id:null;
}
export function collectCinemaSessions(db:Database.Database,xmls:readonly [string,string,string],now=new Date()){
  const [f,c,s]=[parseFeed(xmls[0],'provacin','FILM',now),parseFeed(xmls[1],'cinemes','CINEMES',now),parseFeed(xmls[2],'film_sessions','SESSIONS',now)];
  if(new Set([f.generated.slice(0,10),c.generated.slice(0,10),s.generated.slice(0,10)]).size!==1)throw Error('Cartellera versions de feeds inconsistents');
  if(!f.rows.length||!c.rows.length)throw Error('Cartellera catàleg incomplet');
  const catalogue=db.prepare("SELECT id,original_title,catalan_title,year FROM titles WHERE original_language='ca' AND type='movie'").all() as Candidate[];
  const byFilm=new Map<number,{id:string,title:string}>();
  const byCinema=new Map<number,Row>();
  const seenFilm=new Set<number>(),seenCinema=new Set<number>();
  for(const film of f.rows){
    const id=numeric(film.IDFILM);
    if(!id||!str(film.TITOL)||seenFilm.has(id))throw Error('Cartellera identificadors de pel·lícula inconsistents');
    seenFilm.add(id);
    if(!catalanOriginal(film.IDIOMA_x0020_ORIGINAL))continue;
    const match=matchFilm(film,catalogue);
    if(match)byFilm.set(id,{id:match,title:norm(film.TITOL)});
  }
  for(const venue of c.rows){
    const id=numeric(venue.CINEID),name=str(venue.CINENOM);
    if(!id||!name||seenCinema.has(id))throw Error('Cartellera identificadors de sala inconsistents');
    seenCinema.add(id);
    if(!str(venue.LOCALITAT)||!str(venue.CINEADRECA)||norm(name).includes('pendent de confirmar')||norm(venue.LOCALITAT).includes('pendent de confirmar'))continue;
    byCinema.set(id,venue);
  }
  const today=dbq.cinemaDay(now),rows=new Map<string,dbq.CinemaInput>();
  for(const x of s.rows){
    const film=numeric(x.IDFILM),cinema=numeric(x.CINEID),date=parseDay(x.ses_data);
    if(!film||!cinema||!date||str(x.ORDRESESSIO)!==date.replace(/-/g,''))throw Error('Cartellera sessió malformada');
    if(date<today||str(x.ver)!=='VO')continue;
    const title=byFilm.get(film),venue=byCinema.get(cinema);
    if(!title||!venue||norm(x.TITOL)!==title.title||norm(x.CINENOM)!==norm(venue.CINENOM)||norm(x.LOCALITAT)!==norm(venue.LOCALITAT))continue;
    rows.set(title.id+'|'+cinema+'|'+date,{titleId:title.id,filmId:film,cinemaId:cinema,date,venue:str(venue.CINENOM),city:str(venue.LOCALITAT),address:str(venue.CINEADRECA),region:str(venue.COMARCA),sourceUpdated:s.generated});
  }
  return {rows:[...rows.values()],generated:s.generated,films:f.rows.length,venues:c.rows.length,screenings:s.rows.length};
}
export async function syncCinemaSources(db:Database.Database):Promise<{sessions:number;titols:number;generated:string}>{
  const get=async(file:typeof FEEDS[number])=>{
    const url=ROOT+file+'.xml',r=await fetch(url,{headers:{Accept:'application/xml,text/xml'},signal:AbortSignal.timeout(15000)});
    if(!r.ok||r.url!==url||!/(?:application|text)\/xml/i.test(r.headers.get('content-type')||''))throw Error('Cartellera HTTP '+r.status+' ('+file+')');
    const xml=await r.text();if(xml.length>XML_LIMIT)throw Error('Cartellera massa gran');return xml;
  };
  const xmls=await Promise.all(FEEDS.map(get)) as [string,string,string];
  const result=collectCinemaSessions(db,xmls);
  // A complete, current snapshot replaces the previous one, including cancellations.
  db.transaction(()=>{
    dbq.replaceCinemaSessions(db,result.rows);
    dbq.setSyncState(db,'cinema_generated',result.generated);
    dbq.setSyncState(db,'cinema_last_ok',new Date().toISOString());
    dbq.setSyncState(db,'cinema_last_error','');
  })();
  return {sessions:result.rows.length,titols:new Set(result.rows.map(r=>r.titleId)).size,generated:result.generated};
}
let running=false;
export function startCinemaSync(db:Database.Database):void{
  const tick=async()=>{
    if(!running){
      running=true;
      try{await syncCinemaSources(db);}catch(e){dbq.setSyncState(db,'cinema_last_error',String((e as Error).message||e));}
      finally{running=false;}
    }
    setTimeout(()=>void tick(),6*60*60*1000).unref();
  };
  setTimeout(()=>void tick(),2500).unref();
}
