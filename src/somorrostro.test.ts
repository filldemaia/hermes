import Database from 'better-sqlite3';
import * as dbq from './db';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CCCB_SOMORROSTRO as c, cccbVideoVerified } from './catalog/cccb';

const page='<html><head><link rel="canonical" href="'+c.url+'"></head><body><h1>Somorrostro en tres actes</h1><p>Somorrostro en tres actes / Espanya / 2023 / 16’ / color, súper-8, VHS i digital/HD, estèreo / Català i espanyol</p><select class="js-video-select d-block" name="video-lang-select" id="video-lang-select" aria-hidden="true"><option value="'+c.iframe+'">VO Català, Castellà SUB Castellà, Anglès</option></select><div class="featured-video-card-video"><div class="video-container" aria-hidden="true"><iframe src="'+c.iframe+'" allowfullscreen></iframe></div></div></body></html>';
test('CCCB verifies exact Somorrostro full original bilingual film, not trailer or other language',()=>{
  assert.equal(cccbVideoVerified(page,c.url,c),true);
  for(const bad of [
    page.replace('<h1>Somorrostro','<h1>Tràiler de Somorrostro'),
    page.replace('2023','2022'),page.replace('16’','1’'),
    page.replace('VO Català, Castellà','VO Castellà'),
    page.replace('Català i espanyol','Castellà'),
    page.replace(c.iframe,'https://player.vimeo.com/video/805859586'),
    page.replace(c.url,c.url+'-1'),
    page.replace('</body>','<p>Aquest vídeo no està disponible</p></body>'),
  ])assert.equal(cccbVideoVerified(bad,c.url,c),false,bad);
});
test('CCCB Somorrostro URL is only visible for exact Catalan title and year',()=>{
  const db=new Database(':memory:');try{dbq.initSchema(db);
  for(const [tmdbId,year,language] of [[1107012,2023,'ca'],[999999,2023,'ca']] as const){
    dbq.upsertCatalogTitle(db,{tmdbId,type:'movie',originalTitle:c.title,catalanTitle:c.title,year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:language,popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
    dbq.upsertTitleSource(db,{titleId:'tmdb-movie-'+tmdbId,provider:'cccb',kind:'free',url:c.url});
  }
  assert.equal(dbq.sourceStats(db).cccb,1);
  db.prepare("UPDATE titles SET year=2024 WHERE id=?").run(c.titleId);
  assert.equal(dbq.sourceStats(db).cccb,undefined);
  }finally{db.close()}
});
