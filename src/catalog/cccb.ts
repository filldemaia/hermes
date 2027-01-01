import type Database from 'better-sqlite3';
import * as dbq from '../db';

export const CCCB_CANDIDATE = {
  titleId: 'tmdb-movie-1298458',
  title: 'El bon auguri',
  year: 2024,
  url: 'https://www.cccb.org/ca/w/videos/el-bon-auguri',
  iframe: 'https://player.vimeo.com/video/919114981',
} as const;

export const CCCB_CIUTAT = {
  titleId:'tmdb-movie-1123680',title:'La ciutat a la vora',year:2022,
  url:'https://www.cccb.org/ca/w/videos/la-ciutat-a-la-vora',
  iframe:'https://player.vimeo.com/video/687940966',
} as const;
export const CCCB_SOMORROSTRO = {
  titleId:'tmdb-movie-1107012',title:'Somorrostro en tres actes',year:2023,
  url:'https://www.cccb.org/ca/w/videos/somorrostro-en-tres-actes',
  iframe:'https://player.vimeo.com/video/809677860',
} as const;
type Candidate=typeof CCCB_CANDIDATE|typeof CCCB_CIUTAT|typeof CCCB_SOMORROSTRO;
function decode(s: string): string {
  const names: Record<string,string> = {amp:'&',quot:'"',apos:"'",nbsp:' ',agrave:'à',eacute:'é',oacute:'ó',iacute:'í',rsquo:'’',prime:'′',Prime:'″'};
  return s.replace(/&(?:#(\d+)|#x([a-f0-9]+)|([a-z]+));/gi,(whole,dec,hex,named)=>{
    if(dec||hex){ const n=parseInt(dec||hex,dec?10:16); return n>0&&n<=0x10ffff?String.fromCodePoint(n):whole; }
    return names[named] ?? whole;
  });
}
function attrs(tag: string): Record<string,string> {
  const out: Record<string,string> = {};
  for(const m of tag.replace(/^<[\w:-]+\s*|\s*\/?>$/g,'').matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g))
    out[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]??'');
  return out;
}
const hidden=(a:Record<string,string>,allowAria=false)=>'hidden' in a||'inert' in a||(!allowAria&&a['aria-hidden']==='true')||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style??'');
const voids=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const unavailable=/no (?:està|es troba|és) disponible|ja no es pot (?:veure|reproduir)|(?:vídeo|contingut) (?:caducat|retirat|no disponible)|no disponible (?:a|al|en)|no es pot reproduir|video (?:is )?(?:unavailable|not available)|not available in your|ha caducat|ha expirat/i;
function normalize(s:string):string{return decode(s).replace(/\s+/g,' ').trim();}

export function cccbVideoVerified(html:string,responseUrl:string,c:Candidate=CCCB_CANDIDATE):boolean{
  if(responseUrl!==c.url)return false;
  const source=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
  const canonical=[...source.matchAll(/<link\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(a=>a.rel?.toLowerCase()==='canonical');
  if(canonical.length!==1||canonical[0].href!==c.url)return false;
  const stack:{name:string;hidden:boolean;attrs:Record<string,string>}[]=[];
  const h1:string[]=[];
  let content='',heading='',frames=0,optionText='',languageMatches=0;
  for(const m of source.matchAll(/<\/?[a-z][^>]*>|[^<]+/gi)){
    const token=m[0];
    if(token.startsWith('<')){
      const t=token.match(/^<(\/?)([\w:-]+)/);
      if(!t)continue;
      const name=t[2].toLowerCase();
      if(t[1]){
        let idx=stack.length-1;
        while(idx>=0&&stack[idx].name!==name)idx--;
        if(idx!==-1){
          if(name==='h1'&&!stack[idx].hidden)h1.push(normalize(heading));
          if(name==='option'&&!stack[idx].hidden&&stack[idx].attrs.value===c.iframe&&stack.slice(0,idx).some(e=>e.name==='select'&&e.attrs.id==='video-lang-select'&&e.attrs.name==='video-lang-select'&&e.attrs.class?.split(/\s+/).includes('js-video-select'))&&(c===CCCB_SOMORROSTRO?normalize(optionText)==='VO Català, Castellà SUB Castellà, Anglès':c===CCCB_CIUTAT?normalize(optionText)==='VO Català, Castellà SUB Català, Anglès':/^VO Català(?: SUB |$)/.test(normalize(optionText))))languageMatches++;
          stack.splice(idx);
        }
        continue;
      }
      const a=attrs(token);
      // CCCB uses accessibility-only aria-hidden on its enhanced native select
      // and the video-container; neither is visually hidden. Limit the exception
      // to these exact first-party structures, not arbitrary ancestors or assets.
      const classes=a.class?.split(/\s+/)??[];
      const officialControl=name==='select'&&a.id==='video-lang-select'&&a.name==='video-lang-select'&&classes.includes('js-video-select');
      const officialContainer=name==='div'&&classes.includes('video-container')&&stack.some(e=>e.attrs.class?.split(/\s+/).includes('featured-video-card-video'));
      const invisible=!!stack.at(-1)?.hidden||hidden(a,officialControl||officialContainer)||name==='head';
      if(name==='h1'&&!invisible)heading='';
      if(name==='option'&&!invisible)optionText='';
      if(name==='iframe'&&!invisible&&a.src===c.iframe&&'allowfullscreen' in a&&stack.some(e=>e.name==='div'&&e.attrs.class?.split(/\s+/).includes('video-container')))frames++;
      if(!voids.has(name)&&!token.endsWith('/>'))stack.push({name,hidden:invisible,attrs:a});
    }else if(!stack.at(-1)?.hidden){
      content+=' '+token;
      if(stack.some(e=>e.name==='h1'))heading+=' '+token;
      if(stack.some(e=>e.name==='option'))optionText+=' '+token;
    }
  }
  const visible=normalize(content);
  return h1.length===1&&h1[0]===c.title&&frames===1
    && (c===CCCB_SOMORROSTRO?/Somorrostro en tres actes\s*\/\s*Espanya\s*\/\s*2023\s*\/\s*16\s*['’′]\s*\/\s*color[\s\S]{1,120}\/\s*Català i espanyol/.test(visible):c===CCCB_CIUTAT?/La ciutat a la vora\s*\/\s*Espanya\s*\/\s*2022\s*\/\s*52\s*['’′]\s*26\s*["”″]/.test(visible)&&/Versió original català i castellà, VOSE i VOSA/.test(visible):/El bon auguri\s*\/\s*Espanya\s*\/\s*2024\s*\/\s*13\s*['’′]\s*40\s*["”″]/.test(visible)&&/Versió original\s*:\s*Català(?=\W|$)/.test(visible))
    && languageMatches===1
    && !unavailable.test(visible);
}

export async function syncCccbSources(db:Database.Database):Promise<void>{
  for(const c of [CCCB_CANDIDATE,CCCB_CIUTAT,CCCB_SOMORROSTRO] as const){
  const remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='cccb'");
  const exists=db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type='movie' AND year=?");
  if(!exists.get(c.titleId,c.year)){remove.run(c.titleId);continue;}
  const res=await fetch(c.url,{headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9'},signal:AbortSignal.timeout(15000),redirect:'follow'});
  if([404,410].includes(res.status)){remove.run(c.titleId);continue;}
  if(!res.ok)throw Error('CCCB HTTP '+res.status);
  if(!cccbVideoVerified(await res.text(),res.url,c)){remove.run(c.titleId);continue;}
  dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'cccb',kind:'free',url:c.url});
  }
}
