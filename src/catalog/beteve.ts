import type Database from 'better-sqlite3';
import * as dbq from '../db';

// The 2017 educational series is distinct from the later fiction adaptation.
// Catalan Films links the exact season and confirms original Catalan;
// Betevé must still expose the season-specific full episode and player asset.
// Only request public HTML metadata; never request the embedded player or media.
export const BETEVE_OMG = {
 titleId:'tmdb-series-295451',year:2017,
 evidenceUrl:'https://catalanfilms.cat/ca/produccions/oh-my-goig',
 url:'https://beteve.cat/oh-my-goig/t1-omg/',
 episodeUrl:'https://beteve.cat/oh-my-goig/oh-my-goig-el-plaer/',
 entry:'0_11nbc9c3',
 embed:'https://cdnapi.kaltura.com/html5/html5lib/v2.101/mwEmbedFrame.php/p2346171/uiconf_id/42600891/entry_id/0_11nbc9c3',
} as const;
const c=BETEVE_OMG;
const decode=(s:string)=>s.replace(/&(?:amp|nbsp|quot|apos);/g,m=>({'&amp;':'&','&nbsp;':' ','&quot;':'"','&apos;':"'"})[m]||m)
 .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n:string)=>{const x=n.startsWith('x')?parseInt(n.slice(1),16):Number(n);return x>0&&x<=0x10ffff?String.fromCodePoint(x):'';});
const clean=(s:string)=>decode(s.replace(/<[^>]*>/g,' ')).normalize('NFC').replace(/\s+/g,' ').trim();
const visible=(s:string)=>s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
const attr=(s:string,k:string)=>decode(s.match(new RegExp('(?:^|\\s)'+k+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'))?.slice(1).find(x=>x!==undefined)??'');
const tags=(h:string,n:string)=>[...h.matchAll(new RegExp('<'+n+'\\b[^>]*>','gi'))].map(m=>m[0]);
const canonical=(h:string,u:string)=>{const a=tags(h,'link').filter(t=>attr(t,'rel')==='canonical');return a.length===1&&attr(a[0],'href')===u;};
const heading=(h:string)=>clean(h.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]??'');
const notAvailable=/vídeo\s+(?:ja\s+)?no\s+(?:està|es troba)\s+disponible|contingut\s+no\s+disponible/i;
export function beteveOriginalVerified(raw:string):boolean{
 const h=visible(raw);if(!canonical(h,c.evidenceUrl)||heading(h)!=='Oh My Goig Aïda Torrent')return false;
 const fields=[...h.matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/gi)].map(m=>[clean(m[1]).replace(/\s*:\s*$/,''),clean(m[2])]);
 const exact=(k:string,v:string)=>fields.filter(row=>row[0]===k).length===1&&fields.some(row=>row[0]===k&&row[1]===v);
 return exact('Any','2017')&&exact('Versió original','Català')&&exact('Durada',"25' x 13")&&tags(h,'a').some(t=>attr(t,'href')===c.url);
}
export function beteveSeasonVerified(raw:string):boolean{
 const h=visible(raw);return canonical(h,c.url)&&heading(h)==='Oh My Goig'&&!notAvailable.test(clean(h))
  &&tags(h,'a').some(t=>attr(t,'href')===c.episodeUrl);
}
export function beteveEpisodeVerified(raw:string):boolean{
 const h=visible(raw);if(!canonical(h,c.episodeUrl)||heading(h)!=='Oh My Goig!: El plaer'||notAvailable.test(clean(h)))return false;
 const players=tags(h,'div').filter(t=>attr(t,'data-kaltura-entry')===c.entry&&attr(t,'id')===c.entry);
 if(players.length!==1||/\b(?:hidden|inert)(?:\s|=|>)/i.test(players[0])||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(attr(players[0],'style')))return false;
 // JSON-LD belongs to the exact full episode, not related clips.
 let matches=0;
 function visit(o:unknown):void{
  if(!o||typeof o!=='object')return;
  if(Array.isArray(o)){for(const x of o)visit(x);return;}
  const j=o as Record<string,unknown>;
  if(j['@type']==='VideoObject'&&j.name==='Oh My Goig!: El plaer'&&j.duration==='PT1704S'
    &&typeof j.uploadDate==='string'&&j.uploadDate.startsWith('2017-02-17T')&&typeof j.embedUrl==='string'){
    try{const u=new URL(j.embedUrl);if(u.origin+u.pathname===c.embed)matches++;}catch{}
  }
  for(const x of Object.values(j))visit(x);
 }
 for(const m of raw.matchAll(/<script\b[^>]*type=['"]application\/ld\+json['"][^>]*>([\s\S]*?)<\/script>/gi)){try{visit(JSON.parse(m[1]));}catch{}}
 return matches===1;
}
export async function syncBeteveSources(db:Database.Database):Promise<void>{
 const remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='beteve'");
 if(!db.prepare("SELECT id FROM titles WHERE id=? AND year=? AND type='series' AND original_language='ca'").get(c.titleId,c.year)){remove.run(c.titleId);return;}
 async function get(url:string):Promise<string|null>{
  const r=await fetch(url,{headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9'},redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(r.status===404||r.status===410)return null;
  if(!r.ok||r.url!==url||!r.headers.get('content-type')?.toLowerCase().includes('text/html'))throw Error('betevé HTTP '+r.status);
  const reader=r.body?.getReader();if(!reader)throw Error('betevé empty response');
  const decoder=new TextDecoder();let size=0,html='';
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2*1024*1024){await reader.cancel();throw Error('betevé HTML too large');}html+=decoder.decode(value,{stream:true});}
  return html+decoder.decode();
 }
 for(const [url,check] of [[c.evidenceUrl,beteveOriginalVerified],[c.url,beteveSeasonVerified],[c.episodeUrl,beteveEpisodeVerified]] as const){
  const html=await get(url);if(!html||!check(html)){remove.run(c.titleId);return;}
  await new Promise<void>(r=>setTimeout(r,1500));
 }
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'beteve',kind:'free',url:c.url});
}

