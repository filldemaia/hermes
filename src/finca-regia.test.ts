import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
test('exact verified Spanish Finca Regia short route is visible only for the correct original',()=>{
 const db=new Database(':memory:');dbq.initSchema(db);
 try{
 for(const tmdbId of [848512,848513])dbq.upsertCatalogTitle(db,{tmdbId,type:'movie',originalTitle:'Finca Regia',catalanTitle:'Finca Regia',year:2020,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 const url='https://www.filmin.es/corto/finca-regia';
 for(const id of ['tmdb-movie-848512','tmdb-movie-848513'])dbq.upsertTitleSource(db,{titleId:id,provider:'filmin',kind:'flatrate',url});
 assert.equal((dbq.getTitle(db,'tmdb-movie-848512')!.providers as any[])[0].url,url);
 assert.equal((dbq.getTitle(db,'tmdb-movie-848513')!.providers as any[]).length,0);
 assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,1);
 for(const bad of ['https://www.filmin.es/corto/other','https://evil.example/corto/finca-regia','https://www.filmin.es/corto/finca-regia?fake=1']){
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-848512',provider:'filmin',kind:'flatrate',url:bad});
 assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,0);
 }
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-848512',provider:'filmin',kind:'rent',url});
 assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,0);
 }finally{db.close();}
});
