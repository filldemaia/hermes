import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
test('Filmin Treufocexact series, year, original language and subscription only',()=>{
 const db=new Database(':memory:');dbq.initSchema(db);
 try{
 const fixture={originalTitle:'Treufoc',catalanTitle:'Treufoc',year:2017,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1};
 dbq.upsertCatalogTitle(db,{...fixture,tmdbId:112592,type:'series'});
 dbq.upsertCatalogTitle(db,{...fixture,tmdbId:112593,type:'series'});
 dbq.upsertCatalogTitle(db,{...fixture,tmdbId:112592,type:'movie'});
 const url='https://www.filmin.cat/serie/treufoc';
 for(const id of ['tmdb-series-112592','tmdb-series-112593','tmdb-movie-112592'])dbq.upsertTitleSource(db,{titleId:id,provider:'filmin',kind:'flatrate',url});
 assert.equal((dbq.getTitle(db,'tmdb-series-112592')!.providers as unknown[]).length,1);
 assert.equal((dbq.getTitle(db,'tmdb-series-112593')!.providers as unknown[]).length,0);
 assert.equal((dbq.getTitle(db,'tmdb-movie-112592')!.providers as unknown[]).length,0);
 assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,1);
 dbq.upsertTitleSource(db,{titleId:'tmdb-series-112592',provider:'filmin',kind:'rent',url});
 assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,0);
 dbq.upsertTitleSource(db,{titleId:'tmdb-series-112592',provider:'filmin',kind:'flatrate',url});
 db.prepare('UPDATE titles SET year=2018 WHERE id=?').run('tmdb-series-112592');
 assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,0);
 db.prepare("UPDATE titles SET year=2017,original_language='es' WHERE id=?").run('tmdb-series-112592');
 assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,0);
 }finally{db.close();}
});
