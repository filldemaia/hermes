import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import * as dbq from '../db';

export const WIKIMEDIA_CANDIDATE = {
  titleId:'tmdb-movie-1306345',
  title:'El valencià a Alacant, una història amagada',
  fileTitle:'File:El valencià a Alacant Una història amagada.ogv',
  url:'https://commons.wikimedia.org/wiki/File:El_valenci%C3%A0_a_Alacant_Una_hist%C3%B2ria_amagada.ogv',
  api:'https://commons.wikimedia.org/w/api.php?action=query&titles=File%3AEl_valenci%C3%A0_a_Alacant_Una_hist%C3%B2ria_amagada.ogv&prop=imageinfo&iiprop=timestamp%7Csize%7Csha1%7Cmime%7Cmediatype%7Cmetadata%7Cextmetadata&format=json&formatversion=2',
  pageId:31335108, sha1:'d969f5804c068d2ea37e596d22e76a6914e413ad',
  duration:2922.4, size:83547211, year:2012,
  license:'CC BY 3.0', licenseUrl:'https://creativecommons.org/licenses/by/3.0',
  descriptionHash:'076d2b11a87e05983362eb2a2ce7a86ecc8198de83329c8f0922c7370cf3955e',
  synopsisHash:'9421c1e335c29a9e4534d4c6153a8f808671d6590fb1803988511f75299f83d3',
} as const;

// Only normalized metadata text is digested. No media file is opened or fetched.
function normalize(s:string):string {
  return s.normalize('NFC').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
}
function hash(s:string):string{return createHash('sha256').update(normalize(s)).digest('hex');}
type Obj=Record<string,unknown>;
function object(v:unknown):Obj|null{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Obj:null;}
function textField(o:Obj,name:string,source:string):string|null {
  const x=object(o[name]);
  return x?.source===source && typeof x.value==='string'?x.value:null;
}
export type WikimediaVerification='verified'|'negative'|'unrecognized';

export function wikimediaVerification(raw:unknown):WikimediaVerification{
  const c=WIKIMEDIA_CANDIDATE, root=object(raw),query=object(root?.query);
  if(!root||root.error||!query||!Array.isArray(query.pages)||query.pages.length!==1)return 'unrecognized';
  const page=object(query.pages[0]);
  if(!page)return 'unrecognized';
  if(page.title!==c.fileTitle)return 'negative';
  if(page.missing===true)return 'negative';
  if(page.pageid!==c.pageId||page.ns!==6)return 'negative';
  if(!Array.isArray(page.imageinfo)||page.imageinfo.length!==1)return 'unrecognized';
  const media=object(page.imageinfo[0]);
  if(!media)return 'unrecognized';
  if(media.sha1!==c.sha1||media.size!==c.size||media.mime!=='application/ogg'||media.mediatype!=='VIDEO')return 'negative';
  if(!Array.isArray(media.metadata))return 'unrecognized';
  const duration=media.metadata.map(object).filter(m=>m?.name==='length');
  if(duration.length!==1||duration[0]?.value!==c.duration)return 'negative';
  const ext=object(media.extmetadata);
  if(!ext)return 'unrecognized';
  if(textField(ext,'LicenseShortName','commons-desc-page')!==c.license||
     textField(ext,'LicenseUrl','commons-desc-page')!==c.licenseUrl||
     textField(ext,'UsageTerms','commons-desc-page')!=='Creative Commons Attribution 3.0'||
     textField(ext,'DateTimeOriginal','commons-desc-page')!=='2012-11-07')return 'negative';
  const categories=textField(ext,'Categories','commons-categories')?.split('|');
  if(!categories||!['Videos in Catalan','Documentary films from the Land of Valencia','Files from external sources with reviewed licenses'].every(n=>categories.includes(n)))return 'negative';
  const artist=textField(ext,'Artist','commons-desc-page');
  const description=textField(ext,'ImageDescription','commons-desc-page');
  if(!artist||normalize(artist)!=='Centre Cultural Castellut'||!description||hash(description)!==c.descriptionHash)return 'negative';
  return 'verified';
}

export async function syncWikimediaSources(db:Database.Database):Promise<void>{
  const c=WIKIMEDIA_CANDIDATE;
  const remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='wikimedia'");
  const exists=db.prepare("SELECT synopsis_ca FROM titles WHERE id=? AND tmdb_id=1306345 AND original_language='ca' AND type='movie' AND original_title=? AND (year IS NULL OR year=?)").get(c.titleId,c.title,c.year) as {synopsis_ca:string|null}|undefined;
  if(!exists?.synopsis_ca||hash(exists.synopsis_ca)!==c.synopsisHash){remove.run(c.titleId);return;}
  const res=await fetch(c.api,{headers:{Accept:'application/json','User-Agent':'HermesCatalog/1.0 (metadata verification; filldemaia.cat)'},redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(res.status===404||res.status===410){remove.run(c.titleId);return;}
  if(!res.ok)throw Error('Wikimedia HTTP '+res.status);
  if(res.url!==c.api||!res.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('Unexpected Wikimedia metadata document');
  const limit=1024*1024;
  if(Number(res.headers.get('content-length'))>limit)throw Error('Wikimedia metadata too large');
  const reader=res.body?.getReader();
  if(!reader)throw Error('Empty Wikimedia response');
  const decoder=new TextDecoder();
  let bytes=0,json='';
  while(true){
    const {value,done}=await reader.read();if(done)break;
    bytes+=value.byteLength;
    if(bytes>limit){await reader.cancel();throw Error('Wikimedia metadata too large');}
    json+=decoder.decode(value,{stream:true});
  }
  const status=wikimediaVerification(JSON.parse(json+decoder.decode()));
  if(status==='unrecognized')throw Error('Wikimedia metadata schema unrecognized');
  if(status==='negative'){remove.run(c.titleId);return;}
  dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'wikimedia',kind:'free',url:c.url});
}
