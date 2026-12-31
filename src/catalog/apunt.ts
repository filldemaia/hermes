import type Database from 'better-sqlite3';
import * as dbq from '../db';

// Only the verified 2023 full documentary, not the unrelated series/store listing.
// Public HTML metadata exclusively; none of the player/content URLs are requested.
export const APUNT_TITLE='tmdb-movie-1314234';
export const APUNT_URL='https://www.apuntmedia.es/documentals/hercules-cent-anys-d-un-mite_134_1603783.html';
export const APUNT_EVIDENCE='https://www.desdelsofa.cat/cataleg/hercules-cent-anys-dun-mite/';
export const APUNT_LESSON='https://www.apuntsdellengua.es/nivell-mecr/b1/b1-14/video-expressions-comprensions-lectores_140_1656468.html';
const NAME="Hèrcules, cent anys d'un mite";
type Result='verified'|'negative'|'unrecognized';
const decode=(s:string)=>s.replace(/&(?:amp|nbsp|quot|apos);/g,m=>({'&amp;':'&','&nbsp;':' ','&quot;':'"','&apos;':"'"})[m]||m)
 .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n:string)=>{const x=n.startsWith('x')?parseInt(n.slice(1),16):Number(n);return x>0&&x<=0x10ffff?String.fromCodePoint(x):'';});
const norm=(s:unknown)=>String(s??'').normalize('NFC').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const visible=(s:string)=>s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(?:script|style|template)\b[^>]*>[\s\S]*?<\/(?:script|style|template)\s*>/gi,'');
const clean=(s:string)=>norm(decode(s.replace(/<[^>]*>/g,' ')));
function attr(tag:string,name:string):string|null{
 for(const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/g))if(m[1].toLowerCase()===name)return decode(m[2]??m[3]??m[4]);
 return null;
}
function tags(h:string,name:string){return [...h.matchAll(new RegExp('<'+name+'\\b[^>]*>','gi'))].map(m=>m[0]);}
function canonical(h:string,u:string){
 const links=tags(h,'link').filter(t=>attr(t,'rel')==='canonical');
 return links.length===1&&attr(links[0],'href')===u;
}
function heading(h:string,level:number){return clean(h.match(new RegExp('<h'+level+'\\b[^>]*>([\\s\\S]*?)<\\/h'+level+'>','i'))?.[1]||'');}
function isHidden(tag:string){return /\s(?:hidden|disabled)(?:\s|=|>)/i.test(tag)||attr(tag,'aria-hidden')==='true'||attr(tag,'aria-disabled')==='true';}
function* records(value:unknown):Generator<Record<string,unknown>>{
 if(Array.isArray(value)){for(const x of value)yield*records(x);}
 else if(value&&typeof value==='object'){const o=value as Record<string,unknown>;yield o;for(const x of Object.values(o))yield*records(x);}
}
function jsonld(raw:string){
 const out:Record<string,unknown>[]=[];
 for(const m of raw.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{out.push(...records(JSON.parse(m[1])));}catch{/* unrelated/changed markup */}}
 return out;
}
export function apuntOfferVerified(raw:string):Result{
 const h=visible(raw);
 if(!canonical(h,APUNT_EVIDENCE)||heading(h,1)!==NAME)return 'unrecognized';
 if(!jsonld(raw).some(x=>x['@type']==='Movie'&&norm(x.name)===NAME&&x.datePublished==='2023'&&x.duration==='PT62M'))return 'unrecognized';
 const links=[...h.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>({head:m[0].slice(0,m[0].indexOf('>')+1),body:m[1]}))
  .filter(x=>attr(x.head,'class')?.split(/\s+/).includes('plat-a-punt')&&!isHidden(x.head));
 if(links.length>1)return 'unrecognized';
 return links.length===1&&attr(links[0].head,'href')===APUNT_URL&&clean(links[0].body.match(/<small\b[^>]*>([\s\S]*?)<\/small>/i)?.[1]||'')==='VO valencià - (Gratuït)'?'verified':'negative';
}
export function apuntLessonVerified(raw:string):Result{
 const h=visible(raw);
 if(!canonical(h,APUNT_LESSON)||heading(h,1)!=='Expressions en comprensions lectores')return 'unrecognized';
 const section=tags(h,'meta').some(t=>attr(t,'property')==='article:section'&&attr(t,'content')==='B1.14');
 const subtitle=[...h.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].find(m=>attr(m[0].slice(0,m[0].indexOf('>')+1),'class')?.split(/\s+/).includes('subtitle'));
 if(!section||!subtitle)return 'unrecognized';
 return clean(subtitle[1]).replace(/\s+([,.])/g,'$1')===norm("En este fragment del documental Hèrcules, cent anys d'un mite, es parla de la història del camp de futbol d'este club centenari valencià.")?'verified':'unrecognized';
}
export function apuntVideoVerified(raw:string,now=Date.now()):Result{
 const h=visible(raw);
 if(!canonical(h,APUNT_URL)||heading(h,2)!==NAME)return 'unrecognized';
 if(/(?:contingut|vídeo|emissió) (?:no (?:està )?disponible|ha caducat)/i.test(clean(h)))return 'negative';
 const videos=jsonld(raw).filter(x=>x['@type']==='VideoObject'&&norm(x.name)===NAME);
 if(videos.length!==1)return 'unrecognized';
 const v=videos[0];
 if(v.duration!=='P0DT1H2M23S'||typeof v.uploadDate!=='string'||!v.uploadDate.startsWith('2023-04-02T')||!(Date.parse(v.uploadDate)<=now)||typeof v.contentUrl!=='string'||!v.contentUrl.startsWith('https://'))return 'unrecognized';
 for(const expiry of [v.expires,v.endDate])if(expiry!==undefined&&!(typeof expiry==='string'&&Date.parse(expiry)>now))return 'negative';
 if(v.inLanguage!==undefined&&!['ca','ca-ES','ca-valencia'].includes(String(v.inLanguage)))return 'negative';
 const players=tags(h,'ap-multimedia-opening').filter(t=>!isHidden(t)&&attr(t,':registered-only')==='false'&&attr(t,'multimedia-account')==='6057955885001');
 if(players.length!==1)return 'unrecognized';
 try{
  const c=JSON.parse(attr(players[0],':multimedia-card')||'null'),p=c?.player;
  if(c?.id!==1603783||norm(c.title)!==NAME||c.type!=='video'||p?.id!==1603783||norm(p.title)!==NAME||p.duration!==3743||p.bcId!=='1761893967174961880'||p.bcPlayer!=='default'||p.bcEmbed!=='default')return 'unrecognized';
  if(!['','ca','ca-ES','ca-valencia'].includes(p.audioTrackLanguage))return 'negative';
  return 'verified';
 }catch{return 'unrecognized';}
}
async function get(url:string):Promise<string|null>{
 const r=await fetch(url,{headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9'},redirect:'manual',signal:AbortSignal.timeout(15000)});
 if([404,410].includes(r.status))return null;
 if(!r.ok||r.url!==url||!r.headers.get('content-type')?.toLowerCase().includes('text/html'))throw new Error('À Punt HTTP '+r.status);
 const reader=r.body?.getReader();if(!reader)throw new Error('À Punt empty response');
 const d=new TextDecoder();let size=0,s='';
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2*1024*1024){await reader.cancel();throw new Error('À Punt HTML too large');}s+=d.decode(value,{stream:true});}
 return s+d.decode();
}
export async function syncApuntSources(db:Database.Database):Promise<void>{
 const remove=()=>db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='apunt'").run(APUNT_TITLE);
 if(!db.prepare("SELECT id FROM titles WHERE id=? AND type='movie' AND original_language='ca' AND year=2023").get(APUNT_TITLE)){remove();return;}
 const checks:Array<[string,(h:string)=>Result]>=[[APUNT_EVIDENCE,apuntOfferVerified],[APUNT_LESSON,apuntLessonVerified],[APUNT_URL,apuntVideoVerified]];
 for(let i=0;i<checks.length;i++){
  const [url,check]=checks[i],h=await get(url);
  if(h===null){if(url===APUNT_LESSON)throw new Error('À Punt language lesson unavailable');remove();return;}
  const result=check(h);
  if(result==='unrecognized')throw new Error('À Punt metadata unrecognized: '+url);
  if(result==='negative'){remove();return;}
  if(i<checks.length-1)await new Promise<void>(r=>setTimeout(r,500));
 }
 dbq.upsertTitleSource(db,{titleId:APUNT_TITLE,provider:'apunt',kind:'free',url:APUNT_URL});
}
