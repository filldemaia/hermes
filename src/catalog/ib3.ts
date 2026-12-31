import type Database from 'better-sqlite3';
import * as dbq from '../db';

// Only the original 2018 two-part series, independently documented as VO Catalan.
// These are public metadata documents, never the associated media URLs.
export const IB3_TITLE='tmdb-series-323172';
export const IB3_URL='https://totib3.org/play/tv/envidateva';
export const IB3_EVIDENCE='https://www.desdelsofa.cat/cataleg/en-vida-teva/';
export const IB3_IDENTITY='https://3xp.cat/serie/en-vida-teva/';
const IDs=['EVT-01','EVT-02'] as const;
type Episode=typeof IDs[number];
type Result='verified'|'negative'|'unrecognized';
const normalize=(s:string)=>s.normalize('NFC').replace(/\s+/g,' ').trim();
const decode=(s:string)=>s.replace(/&(?:amp|nbsp|quot|apos);/g,m=>({'&amp;':'&','&nbsp;':' ','&quot;':'"','&apos;':"'"})[m]||m)
 .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n:string)=>{const x=n.startsWith('x')?parseInt(n.slice(1),16):Number(n);return x>0&&x<=0x10ffff?String.fromCodePoint(x):'';});
const visible=(s:string)=>s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(?:script|style|template)\b[^>]*>[\s\S]*?<\/(?:script|style|template)\s*>/gi,'');
const clean=(s:string)=>normalize(decode(s.replace(/<[^>]*>/g,' ')));
function attr(tag:string,name:string):string|null {
 for(const m of tag.matchAll(/\b([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/g))if(m[1].toLowerCase()===name)return decode(m[2]??m[3]??m[4]);
 return null;
}
function tags(html:string,name:string):string[]{return [...html.matchAll(new RegExp('<'+name+'\\b[^>]*>','gi'))].map(m=>m[0]);}
function canonical(html:string,value:string):boolean{
 const rows=tags(html,'link').filter(t=>attr(t,'rel')==='canonical');
 return rows.length===1&&attr(rows[0],'href')===value;
}
function title(html:string):string {return clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');}
function links(html:string){return [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>({head:m[0].slice(0,m[0].indexOf('>')+1),body:m[1]})).filter(x=>!(/\s(?:hidden|disabled)(?:\s|=|>)/i.test(x.head)||['true'].includes(attr(x.head,'aria-hidden')??'')||attr(x.head,'aria-disabled')==='true'));}
export function identityVerified(raw:string):Result{
 const h=visible(raw), a=links(h), body=clean(h);
 if(!canonical(h,IB3_IDENTITY)||title(h)!=='En vida teva'||!a.some(x=>attr(x.head,'href')==='https://www.themoviedb.org/tv/323172?language=ca'))return 'unrecognized';
 return body.includes('Versió original en català')&&a.some(x=>attr(x.head,'href')===IB3_URL&&clean(x.body)==='Mira-la a IB3')?'verified':'negative';
}
export function audioOfferVerified(raw:string):Result{
 const h=visible(raw);
 if(!canonical(h,IB3_EVIDENCE)||title(h)!=='En vida teva')return 'unrecognized';
 const row=links(h).filter(x=>attr(x.head,'href')===IB3_URL&&attr(x.head,'class')?.split(/\s+/).includes('plat-ib3'));
 return row.length===1&&clean(row[0].body.match(/<small\b[^>]*>([\s\S]*?)<\/small>/i)?.[1]||'')==='VO català - (Gratuït) - (2 vídeos)'?'verified':'negative';
}
export function ib3ProgrammeVerified(raw:string):Result{
 const h=visible(raw), ms=tags(h,'meta'), a=links(h);
 if(!ms.some(t=>attr(t,'property')==='og:title'&&attr(t,'content')==='tot IB3 | En vida teva')
    ||!ms.some(t=>attr(t,'property')==='og:url'&&attr(t,'content')==='/play/tv/envidateva'))return 'unrecognized';
 if(!a.some(x=>attr(x.head,'aria-label')==='Veure ara'&&IDs.some(id=>attr(x.head,'href')==='/play/tv/envidateva/e'+id)))return 'negative';
 return IDs.every(id=>a.some(x=>attr(x.head,'href')==='/play/tv/envidateva/e'+id&&attr(x.head,'class')?.split(/\s+/).includes('epiConDesc')&&clean(x.body).includes('Capítol '+id)&&clean(x.body).includes('49 min')))?'verified':'negative';
}
export function ib3EpisodeVerified(raw:string,id:Episode,now=Date.now()):Result{
 const h=visible(raw);
 // Server-rendered fallback is a generic element; require the full player container and
 // dated exact VideoObject, plus the active two-episode offer in both catalogue pages.
 const expected=IB3_URL+'%2Fe'+id, movieName='En vida teva | En vida teva  | E'+id;
 const header=tags(h,'meta').some(t=>attr(t,'property')==='og:title'&&attr(t,'content')==='tot IB3 | '+movieName);
 if(!header)return 'unrecognized';
 for(const m of raw.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
   try{
    const x=JSON.parse(m[1]);
    if(x['@type']!=='TVEpisode'||normalize(x.name??'')!=='En vida teva'||x.episodeNumber!==id||x.url!==expected||x.partOfTVSeries?.name!=='En vida teva'||x.partOfTVSeries?.url!==IB3_URL)continue;
    const v=x.video, p=x.publication;
    if(v?.['@type']!=='VideoObject'||v.name!==movieName||v.duration!=='PT49M'||typeof v.contentUrl!=='string'||!v.contentUrl.startsWith('https://')||!Array.isArray(p)||p.length!==1||p[0]['@type']!=='OnDemandEvent')return 'negative';
    const start=Date.parse(p[0].startDate??'');
    if(!Number.isFinite(start)||start>now||p[0].startDate!==v.uploadDate||!p[0].startDate.startsWith(id==='EVT-01'?'2018-01-22':'2018-01-29'))return 'negative';
    for(const expiry of [x.expires,v.expires,p[0].endDate])if(expiry!==undefined&&!(Date.parse(expiry)>now))return 'negative';
    return tags(h,'div').some(t=>attr(t,'id')==='ib3-player')&&tags(h,'video').some(t=>attr(t,'id')==='myVideo')?'verified':'negative';
   }catch{/* ignore unrelated scripts */}
 }
 return 'unrecognized';
}
async function get(url:string):Promise<string|null>{
 const r=await fetch(url,{headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9,es;q=0.8'},redirect:'manual',signal:AbortSignal.timeout(15000)});
 if([404,410].includes(r.status))return null;
 if(!r.ok||r.url!==url||!r.headers.get('content-type')?.toLowerCase().includes('text/html'))throw new Error('IB3 HTTP '+r.status);
 const reader=r.body?.getReader();if(!reader)throw new Error('IB3 empty response');
 const d=new TextDecoder();let size=0,s='';
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2*1024*1024){await reader.cancel();throw new Error('IB3 HTML too large');}s+=d.decode(value,{stream:true});}
 return s+d.decode();
}

export const FAV_TITLE='tmdb-series-282772';
export const FAV_URL='https://totib3.org/play/tv/favaritx';
export const FAV_IDENTITY='https://3xp.cat/serie/favartix/';
export const FAV_EVIDENCE='https://www.desdelsofa.cat/cataleg/favaritx/';
const FAV_EPISODES=[
 {id:1,minutes:55,date:'2025-05-19'}, {id:2,minutes:57,date:'2025-05-26'},
 {id:3,minutes:58,date:'2025-06-02'}, {id:4,minutes:58,date:'2025-06-09'},
 {id:5,minutes:57,date:'2025-06-16'},
] as const;
export function favIdentityVerified(raw:string):Result{
 const h=visible(raw),a=links(h),body=clean(h);
 if(!canonical(h,FAV_IDENTITY)||title(h)!=='Favàritx'||!a.some(x=>attr(x.head,'href')==='https://www.themoviedb.org/tv/282772?language=ca'))return 'unrecognized';
 // The programme link is verified independently in the current explicit VO/free row.
 return body.includes('Versió original en català')?'verified':'negative';
}
export function favOfferVerified(raw:string):Result{
 const h=visible(raw);
 if(!canonical(h,FAV_EVIDENCE)||title(h)!=='Favàritx')return 'unrecognized';
 const row=links(h).filter(x=>attr(x.head,'href')===FAV_URL&&attr(x.head,'class')?.split(/\s+/).includes('plat-ib3'));
 return row.length===1&&clean(row[0].body.match(/<small\b[^>]*>([\s\S]*?)<\/small>/i)?.[1]||'')==='VO català / VOSC - (Gratuït) - (5 vídeos)'?'verified':'negative';
}
export function favProgrammeVerified(raw:string):Result{
 const h=visible(raw),ms=tags(h,'meta'),a=links(h);
 if(!ms.some(t=>attr(t,'property')==='og:title'&&attr(t,'content')==='tot IB3 | Favàritx')
    ||!ms.some(t=>attr(t,'property')==='og:url'&&attr(t,'content')==='/play/tv/favaritx'))return 'unrecognized';
 if(!a.some(x=>attr(x.head,'aria-label')==='Veure ara'&&FAV_EPISODES.some(e=>attr(x.head,'href')==='/play/tv/favaritx/e'+e.id)))return 'negative';
 return FAV_EPISODES.every(e=>a.some(x=>attr(x.head,'href')==='/play/tv/favaritx/e'+e.id&&attr(x.head,'class')?.split(/\s+/).includes('epiConDesc')&&clean(x.body).includes('Capítol '+e.id)&&clean(x.body).includes(e.minutes+' min')))?'verified':'negative';
}
export function favEpisodeVerified(raw:string,id:number,now=Date.now()):Result{
 const episode=FAV_EPISODES.find(e=>e.id===id);
 if(!episode)return 'unrecognized';
 const h=visible(raw),expected=FAV_URL+'%2Fe'+id,movieName='Favàritx | Favàritx | E'+id;
 if(!tags(h,'meta').some(t=>attr(t,'property')==='og:title'&&attr(t,'content')==='tot IB3 | '+movieName))return 'unrecognized';
 for(const m of raw.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
   try{
    const x=JSON.parse(m[1]);
    if(x['@type']!=='TVEpisode'||normalize(x.name??'')!=='Favàritx'||x.episodeNumber!==id||x.url!==expected||x.partOfTVSeries?.name!=='Favàritx'||x.partOfTVSeries?.url!==FAV_URL)continue;
    const v=x.video,p=x.publication;
    if(v?.['@type']!=='VideoObject'||v.name!==movieName||v.duration!=='PT'+episode.minutes+'M'||typeof v.contentUrl!=='string'||!v.contentUrl.startsWith('https://')||!Array.isArray(p)||p.length!==1||p[0]['@type']!=='OnDemandEvent')return 'negative';
    const start=Date.parse(p[0].startDate??'');
    if(!Number.isFinite(start)||start>now||p[0].startDate!==v.uploadDate||!p[0].startDate.startsWith(episode.date+'T'))return 'negative';
    for(const expiry of [x.expires,v.expires,p[0].endDate])if(expiry!==undefined&&!(Date.parse(expiry)>now))return 'negative';
    return tags(h,'div').some(t=>attr(t,'id')==='ib3-player')&&tags(h,'video').some(t=>attr(t,'id')==='myVideo')?'verified':'negative';
   }catch{/* ignore unrelated scripts */}
 }
 return 'unrecognized';
}

export const JA_TITLE='tmdb-series-338054';
export const JA_URL='https://totib3.org/play/tv/jahoval';
export const JA_IDENTITY='https://3xp.cat/serie/ja-ho-val/';
export const JA_EVIDENCE='https://www.desdelsofa.cat/cataleg/ja-ho-val/';
const JA_EPISODE=49;
const JA_EPISODE_NAME='El perruquí';
export function jaIdentityVerified(raw:string):Result{
 const h=visible(raw),a=links(h),body=clean(h);
 if(!canonical(h,JA_IDENTITY)||title(h)!=='Ja ho val'||!a.some(x=>attr(x.head,'href')==='https://www.themoviedb.org/tv/338054?language=ca'))return 'unrecognized';
 return body.includes('Versió original en català')?'verified':'negative';
}
export function jaOfferVerified(raw:string):Result{
 const h=visible(raw);
 if(!canonical(h,JA_EVIDENCE)||title(h)!=='Ja ho val')return 'unrecognized';
 const row=links(h).filter(x=>attr(x.head,'href')===JA_URL&&attr(x.head,'class')?.split(/\s+/).includes('plat-ib3'));
 return row.length===1&&/^VO català - \(Gratuït\) - \([1-9]\d* vídeos\)$/.test(clean(row[0].body.match(/<small\b[^>]*>([\s\S]*?)<\/small>/i)?.[1]||''))?'verified':'negative';
}
export function jaProgrammeVerified(raw:string):Result{
 const h=visible(raw),ms=tags(h,'meta'),a=links(h);
 if(!ms.some(t=>attr(t,'property')==='og:title'&&attr(t,'content')==='tot IB3 | Ja ho val')
 ||!ms.some(t=>attr(t,'property')==='og:url'&&attr(t,'content')==='/play/tv/jahoval'))return 'unrecognized';
 const ep='/play/tv/jahoval/e'+JA_EPISODE;
 return clean(h).includes('Ja ho val · 2014 · Sèries')&&a.some(x=>attr(x.head,'href')===ep&&attr(x.head,'aria-label')==='Veure ara')
 &&a.some(x=>attr(x.head,'href')===ep&&attr(x.head,'class')?.split(/\s+/).includes('epiConDesc')&&clean(x.body).includes(JA_EPISODE_NAME)&&clean(x.body).includes('Capítol 49')&&clean(x.body).includes('11 min'))?'verified':'negative';
}
export function jaEpisodeVerified(raw:string,now=Date.now()):Result{
 const h=visible(raw),expected=JA_URL+'%2Fe49',videoName='Ja ho val | El perruquí | E49';
 if(!tags(h,'meta').some(t=>attr(t,'property')==='og:title'&&attr(t,'content')==='tot IB3 | '+videoName))return 'unrecognized';
 for(const m of raw.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
   try{
    const x=JSON.parse(m[1]);
    if(x['@type']!=='TVEpisode'||normalize(x.name??'')!==JA_EPISODE_NAME||x.episodeNumber!==JA_EPISODE||x.url!==expected||x.partOfTVSeries?.name!=='Ja ho val'||x.partOfTVSeries?.url!==JA_URL)continue;
    const v=x.video,p=x.publication;
    if(v?.['@type']!=='VideoObject'||v.name!==videoName||v.duration!=='PT12M'||typeof v.contentUrl!=='string'||!v.contentUrl.startsWith('https://')||!Array.isArray(p)||p.length!==1||p[0]['@type']!=='OnDemandEvent')return 'negative';
    const start=Date.parse(p[0].startDate??'');
    if(!Number.isFinite(start)||start>now||p[0].startDate!==v.uploadDate||!p[0].startDate.startsWith('2015-03-22T'))return 'negative';
    for(const expiry of [x.expires,v.expires,p[0].endDate])if(expiry!==undefined&&!(Date.parse(expiry)>now))return 'negative';
    return tags(h,'div').some(t=>attr(t,'id')==='ib3-player')&&tags(h,'video').some(t=>attr(t,'id')==='myVideo')?'verified':'negative';
   }catch{/* ignore unrelated scripts */}
 }
 return 'unrecognized';
}

type Check=[string,(html:string)=>Result];
async function syncCandidate(db:Database.Database,titleId:string,year:number,url:string,checks:Check[]):Promise<void>{
 const remove=()=>db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='ib3'").run(titleId);
 if(!db.prepare("SELECT id FROM titles WHERE id=? AND type='series' AND original_language='ca' AND year=?").get(titleId,year)){remove();return;}
 for(let i=0;i<checks.length;i++){
   const [page,check]=checks[i];
   const html=await get(page);if(html===null){remove();return;}
   const result=check(html);
   if(result==='unrecognized')throw new Error('IB3 identity/markup unrecognized: '+page);
   if(result==='negative'){remove();return;}
   if(i<checks.length-1)await new Promise<void>(r=>setTimeout(r,500));
 }
 dbq.upsertTitleSource(db,{titleId,provider:'ib3',kind:'free',url});
}
export async function syncIb3Sources(db:Database.Database):Promise<void>{
 await syncCandidate(db,IB3_TITLE,2018,IB3_URL,[[IB3_IDENTITY,identityVerified],[IB3_EVIDENCE,audioOfferVerified],[IB3_URL,ib3ProgrammeVerified],...IDs.map(id=>[IB3_URL+'/e'+id,(h:string)=>ib3EpisodeVerified(h,id)] as Check)]);
 await syncCandidate(db,JA_TITLE,2014,JA_URL,[[JA_IDENTITY,jaIdentityVerified],[JA_EVIDENCE,jaOfferVerified],[JA_URL,jaProgrammeVerified],[JA_URL+'/e49',jaEpisodeVerified]]);
 await syncCandidate(db,FAV_TITLE,2025,FAV_URL,[[FAV_IDENTITY,favIdentityVerified],[FAV_EVIDENCE,favOfferVerified],[FAV_URL,favProgrammeVerified],...FAV_EPISODES.map(e=>[FAV_URL+'/e'+e.id,(h:string)=>favEpisodeVerified(h,e.id)] as Check)]);
}
