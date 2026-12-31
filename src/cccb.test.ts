import Database from 'better-sqlite3';
import * as dbq from './db';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CCCB_CANDIDATE as c, cccbVideoVerified, syncCccbSources } from './catalog/cccb';

const page='<html><head><link rel="canonical" href="'+c.url+'"></head><body><h1>El bon auguri</h1><p>El bon auguri / Espanya / 2024 / 13’ 40" / Ficció / Català</p><div>Versió original: Català</div><label for="video-lang-select">Idioma</label><select class="js-video-select d-block" name="video-lang-select" id="video-lang-select" aria-hidden="true"><option value="'+c.iframe+'">VO Català SUB Català, Castellà, Anglès</option></select><div class="featured-video-card-video"><div class="video-container" aria-hidden="true"><iframe src="'+c.iframe+'" allowfullscreen></iframe></div></div><iframe hidden src="https://www.googletagmanager.com/ns.html"></iframe></body></html>';
test('CCCB verifies exact full film and Catalan original',()=>assert.equal(cccbVideoVerified(page,c.url),true));
test('CCCB rejects wrong title, year, duration, audio, canonical and iframe',()=>{
 for(const bad of [
 page.replace('<h1>El bon auguri','<h1>Other'),
 page.replace('2024','2025'),
 page.replace('13’ 40','01’ 20'),
 page.replace('Versió original: Català','Versió original: Castellà'),
 page.replace('VO Català SUB','VO Castellà SUB'),
 page.replace('js-video-select d-block','unrelated'),
 page.replace('video-container','unrelated'),
 page.replace('id="video-lang-select"','id="other"'),
 page.replace('name="video-lang-select"','name="other"'),
 page.replace('<iframe src','<iframe aria-hidden="true" src'),
 page.replace('class="video-container"','hidden class="video-container"'),
 page.replace('class="js-video-select','style="display:none" class="js-video-select'),
 page.replace('option value="'+c.iframe,'option value="https://player.vimeo.com/video/123'),
 page.replace(c.url,c.url+'/'),
 page.replace(c.iframe,'https://player.vimeo.com/video/123'),
 page.replace('allowfullscreen',''),
 page.replace('<iframe src','<iframe hidden src'),
 page.replace('<iframe src','<div hidden><iframe src').replace('</iframe>','</iframe></div>'),
 page.replace('</body>','<p>Aquest vídeo no està disponible</p></body>'),
 ])assert.equal(cccbVideoVerified(bad,c.url),false,bad);
 assert.equal(cccbVideoVerified(page,c.url+'/'),false);
});
test('CCCB sync publishes exact official page only and errors do not erase or renew',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:1298458,type:'movie',originalTitle:c.title,catalanTitle:c.title,year:c.year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 let status=200,body=page;
 ctx.mock.method(globalThis,'fetch',async()=>{const r=new Response(body,{status});Object.defineProperty(r,'url',{value:c.url});return r;});
 await syncCccbSources(db);
 const provider=(dbq.getTitle(db,c.titleId)?.providers as dbq.ProviderEntry[])[0];
 assert.equal(provider.name,'CCCB');assert.equal(provider.kind,'free');assert.equal(provider.url,c.url);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-1 day') WHERE provider='cccb'").run();
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE provider='cccb'").get();
 for(const code of [403,429,503]){
 status=code;await assert.rejects(syncCccbSources(db),new RegExp('HTTP '+status));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='cccb'").get(),prev);
 }
 status=200;body=page.replace(c.iframe,'https://player.vimeo.com/video/123');await syncCccbSources(db);assert.equal(dbq.sourceStats(db).cccb,undefined);
});
test('CCCB DB rejects embed, generic page, query and non-free kinds, and expires stale rows',()=>{
 const db=new Database(':memory:');try{dbq.initSchema(db);
 dbq.upsertCatalogTitle(db,{tmdbId:1298458,type:'movie',originalTitle:c.title,catalanTitle:c.title,year:c.year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 for(const url of [c.iframe,'https://www.cccb.org/ca/w/videos/',c.url+'?x=1']){
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'cccb',kind:'free',url});assert.equal(dbq.sourceStats(db).cccb,undefined);
 }
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'cccb',kind:'rent',url:c.url});assert.equal(dbq.sourceStats(db).cccb,undefined);
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'cccb',kind:'free',url:c.url});assert.equal(dbq.sourceStats(db).cccb,1);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='cccb'").run();
 assert.equal(dbq.sourceStats(db).cccb,undefined);
 }finally{db.close();}
});
