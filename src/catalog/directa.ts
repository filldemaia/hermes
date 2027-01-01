import type Database from 'better-sqlite3';
import * as dbq from '../db';

// Only the named 2025 film publicly released by its own producer.
// The iframe URL is an identity marker in HTML, never a request target.
export const DIRECTA = {
 titleId:'tmdb-movie-1622885',year:2025,
 url:'https://directa.cat/la-directa-estrena-el-documental-sobre-la-lluita-de-casa-orsola/',
 evidenceUrl:'https://canodrom.barcelona/ca/esdeveniment-agenda/docs-hedy-lamarr-2026-orsola',
 iframe:'https://www.youtube.com/embed/7aLyf5Qxr8U?feature=oembed',
} as const;
const MAX=2*1024*1024;
const decode=(s:string)=>s.replace(/&(?:amp|nbsp|quot|apos|laquo|raquo);/g,m=>({'&amp;':'&','&nbsp;':' ','&quot;':'"','&apos;':"'",'&laquo;':'«','&raquo;':'»'})[m]||m)
 .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n:string)=>{const x=n.startsWith('x')?parseInt(n.slice(1),16):Number(n);return x>0&&x<=0x10ffff?String.fromCodePoint(x):'';});
const norm=(s:string)=>decode(decode(s)).normalize('NFC').replace(/\s+/g,' ').trim();
function attrs(tag:string):Record<string,string>{
 const out:Record<string,string>=Object.create(null);
 for(const m of tag.replace(/^<[\w:-]+\s*|\s*\/?>$/g,'').matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g))
  out[m[1].toLowerCase()]=norm(m[2]??m[3]??m[4]??'');
 return out;
}
const hidden=(a:Record<string,string>)=>'hidden' in a||'inert' in a||a['aria-hidden']==='true'||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style??'');
const voids=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
function metadata(html:string,responseUrl:string,expectedUrl:string) {
 if(responseUrl!==expectedUrl||html.length>MAX)return null;
 const source=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const canonical=[...source.matchAll(/<link\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(a=>a.rel?.toLowerCase()==='canonical');
 if(canonical.length!==1||canonical[0].href!==expectedUrl)return null;
 const stack:{name:string;hidden:boolean}[]=[];const frames:Record<string,string>[]=[];const headings:string[]=[];
 let text='',heading='';
 for(const m of source.matchAll(/<\/?[a-z][^>]*>|[^<]+/gi)){
  const token=m[0];
  if(token.startsWith('<')){
   const t=token.match(/^<(\/?)([\w:-]+)/);if(!t)continue;
   const name=t[2].toLowerCase();
   if(t[1]){
    let idx=stack.length-1;while(idx>=0&&stack[idx].name!==name)idx--;
    if(idx!==-1){
     if(name==='h1'&&!stack[idx].hidden)headings.push(norm(heading));
     stack.splice(idx);
    }
    continue;
   }
   const a=attrs(token),invisible=!!stack.at(-1)?.hidden||hidden(a)||name==='head';
   if(name==='h1'&&!invisible)heading='';
   if(name==='iframe'&&!invisible)frames.push(a);
   if(!voids.has(name)&&!token.endsWith('/>'))stack.push({name,hidden:invisible});
  }else if(!stack.at(-1)?.hidden){
   text+=' '+token;if(stack.some(e=>e.name==='h1'))heading+=' '+token;
  }
 }
 return {headings,frames,visible:norm(text)};
}
export function directaProducerVerified(html:string,responseUrl:string):boolean{
 const p=metadata(html,responseUrl,DIRECTA.url);if(!p)return false;
 return p.headings.filter(x=>x==="La 'Directa' estrena en obert el documental sobre la lluita de Casa Orsola").length===1
 && p.frames.filter(x=>x.src===DIRECTA.iframe&&x.title==="DocsDirecta | 'Orsola: la casa indesnonable'").length===1
 && /el documental 'Orsola: la casa indesnonable' s’estrena en obert al canal de YouTube de la 'Directa'/.test(p.visible);
}
export function directaEvidenceVerified(html:string,responseUrl:string):boolean{
 const p=metadata(html,responseUrl,DIRECTA.evidenceUrl);if(!p)return false;
 return p.headings.filter(x=>x==='Docs Hedy Lamarr 2026 | Orsola: la casa indesnonable').length===1
 && /Gemma García i Sònia Calvó Carrió, Espanya, 2025, 31 min/.test(p.visible)
 && /Versió original en català i castellà/.test(p.visible);
}
async function fetchPage(url:string):Promise<string|null>{
 const res=await fetch(url,{headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9'},signal:AbortSignal.timeout(15000),redirect:'manual'});
 if([404,410].includes(res.status))return null;
 if(!res.ok||res.url!==url||!res.headers.get('content-type')?.toLowerCase().includes('text/html'))throw Error('La Directa metadata HTTP '+res.status);
 if(Number(res.headers.get('content-length'))>MAX)throw Error('La Directa metadata HTML too large');
 const reader=res.body?.getReader();if(!reader)throw Error('La Directa empty metadata response');
 let html='',size=0;const decoder=new TextDecoder();
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw Error('La Directa metadata HTML too large');}html+=decoder.decode(value,{stream:true});}
 return html+decoder.decode();
}
export async function syncDirectaSources(db:Database.Database):Promise<void>{
 const c=DIRECTA,remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='directa'");
 if(!db.prepare("SELECT id FROM titles WHERE id=? AND year=? AND type='movie' AND original_language='ca'").get(c.titleId,c.year)){remove.run(c.titleId);return;}
 const producer=await fetchPage(c.url);
 if(!producer||!directaProducerVerified(producer,c.url)){remove.run(c.titleId);return;}
 const evidence=await fetchPage(c.evidenceUrl);
 if(!evidence||!directaEvidenceVerified(evidence,c.evidenceUrl)){remove.run(c.titleId);return;}
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'directa',kind:'free',url:c.url});
}

