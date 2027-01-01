import type Database from 'better-sqlite3';

export type MovistarCandidate = {
  titleId: string; tmdbId: number; slug: string; year: number; title: string;
  directUrl: string; directCanonical: string; watchUrl: string; director: string; directTitle?: string;
};

export const MOVISTAR_CANDIDATES: readonly MovistarCandidate[] = [
  { titleId:'tmdb-movie-1653854', tmdbId:1653854, slug:'WgfDRqIB1MZFvS6qsiPz', year:2026,
    title:'Cap al cel', director:'Nicol\u00e1s Sole',
    directUrl:'https://www.movistarplus.es/cine/cap-al-cel/ficha?id=4445910&tipo=E',
    directCanonical:'https://www.movistarplus.es/cine/cap-al-cel/ficha?tipo=E&id=4445910',
    watchUrl:'https://ver.movistarplus.es/ficha?id=4445910' },
  { titleId:'tmdb-movie-1025389', tmdbId:1025389, slug:'estrany-riu', year:2025, title:'Estrany riu', directTitle:'Extraño río (Estrany riu)', director:'Jaume Claret Muxart', directUrl:'https://www.movistarplus.es/cine/extrano-rio-estrany-riu/ficha?id=4141274&tipo=E', directCanonical:'https://www.movistarplus.es/cine/extrano-rio-estrany-riu/ficha?tipo=E&id=4141274', watchUrl:'https://ver.movistarplus.es/ficha?id=4141274' },
  {"titleId":"tmdb-movie-1634140","tmdbId":1634140,"slug":"mala-bestia","year":2026,"title":"Mala bèstia","directTitle":"Mala bestia","director":"Bàrbara Farré","directUrl":"https://www.movistarplus.es/cine/mala-bestia/ficha?id=4050227&tipo=E","directCanonical":"https://www.movistarplus.es/cine/mala-bestia/ficha?tipo=E&id=4050227","watchUrl":"https://ver.movistarplus.es/ficha?id=4050227"},
  {"titleId":"tmdb-movie-1557169","tmdbId":1557169,"slug":"ningu-borda","year":2025,"title":"Ningú borda","directTitle":"Ningú Borda","director":"Júlia Coldwell ","directUrl":"https://www.movistarplus.es/cine/ningu-borda/ficha?id=4445899&tipo=E","directCanonical":"https://www.movistarplus.es/cine/ningu-borda/ficha?tipo=E&id=4445899","watchUrl":"https://ver.movistarplus.es/ficha?id=4445899"},
  {"titleId":"tmdb-movie-1271626","tmdbId":1271626,"year":2024,"slug":"qui-va-matar-cachou","title":"Qui va matar Cachou?","directTitle":"¿Quién mató a Cachou?","director":"David Fontseca","directUrl":"https://www.movistarplus.es/documentales/quien-mato-a-cachou/ficha?id=3404018&tipo=E","directCanonical":"https://www.movistarplus.es/documentales/quien-mato-a-cachou/ficha?tipo=E&id=3404018","watchUrl":"https://ver.movistarplus.es/ficha?id=3404018"},
];
const GOITA = 'https://goitaquefanara.cat/item/';
const normalize = (s: string) => s.normalize('NFC').replace(/\s+/g,' ').trim();
const entities: Record<string,string> = {amp:'&',quot:'"',apos:"'",nbsp:' ',lt:'<',gt:'>',aacute:'á',eacute:'é',iacute:'í',oacute:'ó',uacute:'ú',agrave:'à',egrave:'è',igrave:'ì',ograve:'ò',ugrave:'ù',Agrave:'À',Egrave:'È',ï:'ï',iuml:'ï',uuml:'ü',ccedil:'ç'};
function decode(s: string): string {
  return s.replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n:string)=>{
    const code = n[0].toLowerCase()==='x' ? Number.parseInt(n.slice(1),16) : Number(n);
    return code>0 && code<=0x10ffff ? String.fromCodePoint(code) : '';
  }).replace(/&([a-zA-Z]+);/g,(m,n:string)=>entities[n]??m);
}
const clean = (s: string) => normalize(decode(s.replace(/<[^>]*>/g,'')));
function visibleHtml(s:string):string {
  return s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(?:script|style|template)\b[^>]*>[\s\S]*?<\/(?:script|style|template)\s*>/gi,'');
}
function attrs(tag:string):Record<string,string> {
  const values:Record<string,string> = Object.create(null);
  for (const m of tag.matchAll(/\b([a-zA-Z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) {
    values[m[1].toLowerCase()] = decode(m[2]??m[3]??m[4]??'');
  }
  return values;
}
function tags(html:string,name:string):Record<string,string>[] {
  return [...html.matchAll(new RegExp('<'+name+'\\b[^>]*>','gi'))].map(m=>attrs(m[0]));
}
function canon(html:string):string|null {
  const links=tags(html,'link').filter(a=>a.rel?.toLowerCase()==='canonical');
  return links.length===1 ? links[0].href??null : null;
}
// Extract balanced div containers so unrelated offers cannot lend their metadata to a row.
function offerRows(html:string):string[] {
  const nodes=[...html.matchAll(/<\/?div\b[^>]*>/gi)];
  const rows:string[]=[];
  for(let i=0;i<nodes.length;i++){
    const start=nodes[i];
    if(start[0].startsWith('</')) continue;
    const a=attrs(start[0]);
    if(!a.class?.split(/\s+/).includes('movie-details-prime') || a.itemprop!=='offers') continue;
    let depth=1;
    for(let j=i+1;j<nodes.length;j++){
      depth+=nodes[j][0].startsWith('</')?-1:1;
      if(depth===0){rows.push(html.slice(start.index!,nodes[j].index!+nodes[j][0].length)); i=j; break;}
    }
  }
  return rows;
}
const MONTHS:Record<string,number>={gener:0,febrer:1,març:2,abril:3,maig:4,juny:5,juliol:6,agost:7,setembre:8,octubre:9,novembre:10,desembre:11};
const localParts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
// Madrid local civil times, round trip to rule out impossible dates and DST gaps.
// On an ambiguous fall-back time choose the earlier instant (conservative freshness).
function madridDate(day:number,month:number,year:number,hour=0,minute=0):number|null {
  if(!(day>=1&&day<=31&&month>=0&&month<=11&&year>=2000&&year<=2200&&hour>=0&&hour<24&&minute>=0&&minute<60))return null;
  for(const offset of [2,1]){
    const ms=Date.UTC(year,month,day,hour-offset,minute);
    const p=Object.fromEntries(localParts.formatToParts(ms).map(x=>[x.type,Number(x.value)]));
    if(p.year===year&&p.month===month+1&&p.day===day&&p.hour===hour&&p.minute===minute)return ms;
  }
  return null;
}
function parseDate(value:string,withTime:boolean):number|null{
  const match=normalize(value).match(withTime
    ? /^(\d{1,2}) d(?:e |['’])([a-zàç]+) de (\d{4}) a les (\d{2}):(\d{2})$/i
    : /^(\d{1,2}) d(?:e |['’])([a-zàç]+) de (\d{4})$/i);
  if(!match)return null;
  return madridDate(Number(match[1]),MONTHS[match[2].toLowerCase()],Number(match[3]),Number(match[4]??0),Number(match[5]??0));
}
export type Verification='verified'|'negative'|'unrecognized';

export function goitaVerification(raw:string,c:MovistarCandidate,now=Date.now()):Verification{
  const html=visibleHtml(raw);
  if(canon(html)!==GOITA+c.slug)return 'unrecognized';
  const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const years=[...html.matchAll(/<([a-z][\w-]*)\b([^>]*\bitemprop\s*=\s*['"]datePublished['"][^>]*)>([\s\S]*?)<\/\1>/gi)].map(m=>clean(m[3]));
  const tmdb=tags(html,'a').map(a=>a.href).filter(h=>/^https:\/\/www\.themoviedb\.org\/movie\/\d+$/.test(h??''));
  if(!heading||clean(heading[1])!==c.title||!years.includes(String(c.year))||!tmdb.includes('https://www.themoviedb.org/movie/'+c.tmdbId))return 'unrecognized';
  if(tmdb.some(h=>h!=='https://www.themoviedb.org/movie/'+c.tmdbId))return 'unrecognized';
  const movistarRows=offerRows(html).filter(row=>tags(row,'meta').some(m=>m.itemprop==='offeredBy'&&m.content==='Movistar+'));
  for(const row of movistarRows){
    const metas=tags(row,'meta');
    const exactMeta=(name:string,value:string)=>metas.filter(m=>m.itemprop===name).length===1&&metas.some(m=>m.itemprop===name&&m.content===value);
    if(!exactMeta('offeredBy','Movistar+')||!exactMeta('availability','https://schema.org/InStock')||!exactMeta('url',c.watchUrl))continue;
    const links=[...row.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].filter(m=>attrs(m[0].slice(0,m[0].indexOf('>')+1)).class?.split(/\s+/).includes('watch'));
    if(!links.some(m=>tags(m[1],'a').some(a=>a.href===c.watchUrl)))continue;
    const logos=tags(row,'img').filter(a=>a.alt==='Movistar+');
    const updates=logos.flatMap(a=>[...(a.title??'').matchAll(/Actualització:\s*([^\r\n]+)/g)].map(m=>parseDate(m[1],true)));
    if(updates.length!==1||updates[0]===null||updates[0]>now+5*60_000||now-updates[0]>48*3600_000)continue;
    const stream=[...row.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].filter(m=>attrs(m[0].slice(0,m[0].indexOf('>')+1)).class?.split(/\s+/).includes('streaming'));
    if(stream.length!==1)continue;
    const texts=[...stream[0][1].matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi)].map(m=>clean(m[1]));
    if(!texts.some(t=>t==='Àudio en català'||t==='Àudio i subtítols en català')||!texts.some(t=>/^Subscripci\u00f3(?: \(HD\))?$/.test(t)))continue;
    const expires=texts.filter(t=>t.startsWith('Fins el ')).map(t=>parseDate(t.slice(8),false));
    if(expires.length!==1||expires[0]===null||expires[0]<=now)continue;
    return 'verified';
  }
  return 'negative';
}

export function movistarVerification(raw:string,c:MovistarCandidate):Verification{
  const html=visibleHtml(raw);
  if(canon(html)!==c.directCanonical)return 'unrecognized';
  const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if(!heading||clean(heading[1])!==(c.directTitle??c.title))return 'unrecognized';
  let matched=false;
  for(const script of raw.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
    if(attrs(script[1]).type!=='application/ld+json')continue;
    try{
      const data=JSON.parse(script[2]);
      if(data?.['@type']==='Movie'&&data.name===(c.directTitle??c.title)&&String(data.datePublished)===String(c.year)
         &&Array.isArray(data.director)&&data.director.some((d:{name?:unknown})=>d.name===c.director))matched=true;
    }catch{ /* invalid metadata cannot validate */ }
  }
  if(!matched)return 'unrecognized';
  const paragraphs=[...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>clean(m[1]));
  if(!paragraphs.includes('Incluido en el Plan Libre:'))return 'negative';
  return 'verified';
}
async function fetchHtml(url:string):Promise<{status:number;html:string}>{
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9,es;q=0.8'}});
  if(response.status===404||response.status===410)return {status:response.status,html:''};
  if(!response.ok)throw new Error('HTTP '+response.status);
  if(response.url!==url||!response.headers.get('content-type')?.toLowerCase().includes('text/html'))throw new Error('Unexpected public document');
  const limit=2*1024*1024;
  if(Number(response.headers.get('content-length'))>limit)throw new Error('HTML too large');
  const reader=response.body?.getReader();
  if(!reader)throw new Error('Empty response');
  const decoder=new TextDecoder();
  let bytes=0,html='';
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>limit){await reader.cancel();throw new Error('HTML too large');}
    html+=decoder.decode(value,{stream:true});
  }
  return {status:response.status,html:html+decoder.decode()};
}

export async function syncMovistarSources(db:Database.Database):Promise<void>{
  const find=db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type='movie' AND year=?");
  const remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='movistar'");
  const upsert=db.prepare("INSERT INTO title_sources(title_id,provider,kind,url,created_at,updated_at) VALUES(?,'movistar','flatrate',?,datetime('now'),datetime('now')) ON CONFLICT(title_id,provider) DO UPDATE SET kind=excluded.kind,url=excluded.url,updated_at=datetime('now')");
  const errors:string[]=[];
  for(const c of MOVISTAR_CANDIDATES){
    if(!find.get(c.titleId,c.year)){remove.run(c.titleId);continue;}
    try{
      const goita=await fetchHtml(GOITA+c.slug);
      if(goita.status===404||goita.status===410){remove.run(c.titleId);continue;}
      const g=goitaVerification(goita.html,c);
      if(g==='unrecognized')throw new Error('Goita identity/markup unrecognized');
      if(g==='negative'){remove.run(c.titleId);continue;}
      await new Promise<void>(r=>setTimeout(r,1500));
      const direct=await fetchHtml(c.directUrl);
      if(direct.status===404||direct.status===410){remove.run(c.titleId);continue;}
      const d=movistarVerification(direct.html,c);
      if(d==='unrecognized')throw new Error('Movistar identity/markup unrecognized');
      if(d==='negative')remove.run(c.titleId);
      else upsert.run(c.titleId,c.directUrl);
    }catch(error){
      // Don't renew a previous verification or erase it when a provider denies/rate-limits
      // or changes its markup. Existing global freshness policy controls display.
      errors.push(c.titleId+': '+(error instanceof Error?error.message:String(error)));
      if(/HTTP (403|429)/.test(errors[errors.length-1]))break; // obey access/rate response
    }
    await new Promise<void>(r=>setTimeout(r,1500));
  }
  if(errors.length)throw new Error('Movistar: '+errors.join('; '));
}

