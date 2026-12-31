import type Database from 'better-sqlite3';
import * as dbq from '../db';

// The creator's own public page explicitly releases this 2019 documentary in
// the open and identifies the separate full Catalan-language edition.
// Do not request the embedded video, player, media URL, or manifest.
export const CREACIO_POSITIVA = {
  titleId:'tmdb-movie-679820',year:2019,
  url:'https://www.creacionpositiva.org/ca/sensibilitzacio-i-incidencia-politica/lesbofobia-documental/',
  iframe:'https://player.vimeo.com/video/335803300?color=ffffff&title=0&byline=0&portrait=0',
} as const;

const decode=(s:string)=>s.replace(/&(?:amp|nbsp|quot|apos|laquo|raquo);/g,m=>({'&amp;':'&','&nbsp;':' ','&quot;':'"','&apos;':"'",'&laquo;':'«','&raquo;':'»'})[m]||m)
 .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n:string)=>{const x=n.startsWith('x')?parseInt(n.slice(1),16):Number(n);return x>0&&x<=0x10ffff?String.fromCodePoint(x):'';});
const norm=(s:string)=>decode(s).normalize('NFC').replace(/\s+/g,' ').trim();
function attrs(tag:string):Record<string,string>{
 const out:Record<string,string>={};
 for(const m of tag.replace(/^<[\w:-]+\s*|\s*\/?>$/g,'').matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g))
  out[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]??'');
 return out;
}
const hidden=(a:Record<string,string>)=>'hidden' in a||'inert' in a||a['aria-hidden']==='true'||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style??'');
const voids=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);

export function creacioPositivaVerified(html:string,responseUrl:string):boolean{
 if(responseUrl!==CREACIO_POSITIVA.url||html.length>2*1024*1024)return false;
 const source=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const canonical=[...source.matchAll(/<link\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(a=>a.rel?.toLowerCase()==='canonical');
 if(canonical.length!==1||canonical[0].href!==CREACIO_POSITIVA.url)return false;
 const stack:{name:string;hidden:boolean}[]=[];
 let text='',heading='',inCatalan=false,catalanSections=0,frames=0,otherFramesInCatalan=0;
 for(const m of source.matchAll(/<\/?[a-z][^>]*>|[^<]+/gi)){
  const token=m[0];
  if(token.startsWith('<')){
   const t=token.match(/^<(\/?)([\w:-]+)/);if(!t)continue;
   const name=t[2].toLowerCase();
   if(t[1]){
    let idx=stack.length-1;while(idx>=0&&stack[idx].name!==name)idx--;
    if(idx!==-1){
     if(name==='h4'&&!stack[idx].hidden){
      inCatalan=norm(heading)==='[EN CATALÀ]';if(inCatalan)catalanSections++;
     }
     stack.splice(idx);
    }
    continue;
   }
   const a=attrs(token),invisible=!!stack.at(-1)?.hidden||hidden(a)||name==='head';
   if(name==='h4'&&!invisible)heading='';
   if(name==='iframe'&&!invisible&&inCatalan){
    if(a.src===CREACIO_POSITIVA.iframe&&'allowfullscreen' in a)frames++;else otherFramesInCatalan++;
    // Exactly the first visible frame associated with this language heading.
    inCatalan=false;
   }
   if(!voids.has(name)&&!token.endsWith('/>'))stack.push({name,hidden:invisible});
  }else if(!stack.at(-1)?.hidden){
   text+=' '+token;if(stack.some(e=>e.name==='h4'))heading+=' '+token;
  }
 }
 const visible=norm(text);
 return catalanSections===1&&frames===1&&otherFramesInCatalan===0
  && /Lesbofobia, Un documental i deu respostes» definitivament en obert en la nostra pàgina web\./i.test(visible)
  && /Any de producció:\s*2019/.test(visible)
  && /Duració:\s*30 min\s+Idioma original:\s*Català, castellano y lengua de signos catalana\./.test(visible)
  && /des de Creación Positiva hem produït aquest documental/.test(visible);
}

export async function syncCreacioPositivaSources(db:Database.Database):Promise<void>{
 const c=CREACIO_POSITIVA,remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='creaciopositiva'");
 if(!db.prepare("SELECT id FROM titles WHERE id=? AND year=? AND type='movie' AND original_language='ca'").get(c.titleId,c.year)){remove.run(c.titleId);return;}
 const res=await fetch(c.url,{headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9'},signal:AbortSignal.timeout(15000),redirect:'manual'});
 if([404,410].includes(res.status)){remove.run(c.titleId);return;}
 if(!res.ok||res.url!==c.url||!res.headers.get('content-type')?.toLowerCase().includes('text/html'))throw Error('Creación Positiva HTTP '+res.status);
 const reader=res.body?.getReader();if(!reader)throw Error('Creación Positiva empty response');
 let html='',size=0;const decoder=new TextDecoder();
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2*1024*1024){await reader.cancel();throw Error('Creación Positiva HTML too large');}html+=decoder.decode(value,{stream:true});}
 html+=decoder.decode();
 if(!creacioPositivaVerified(html,res.url)){remove.run(c.titleId);return;}
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'creaciopositiva',kind:'free',url:c.url});
}
