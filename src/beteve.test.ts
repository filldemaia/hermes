import test from 'node:test';
import assert from 'node:assert/strict';
import {BETEVE_OMG as c,beteveOriginalVerified,beteveSeasonVerified,beteveEpisodeVerified} from './catalog/beteve';
const canon=(url:string)=>'<link rel="canonical" href="'+url+'">';
const orig=canon(c.evidenceUrl)+'<h1>Oh My Goig<br><span>Aïda Torrent</span></h1><dt>Any :</dt><dd>2017</dd><dt>Versió original :</dt><dd>Català</dd><dt>Durada :</dt><dd>25&#039; x 13</dd><a href="'+c.url+'">betevé</a>';
const season=canon(c.url)+'<h1>Oh My Goig</h1><a href="'+c.episodeUrl+'">El plaer</a>';
const episode=canon(c.episodeUrl)+'<h1>Oh My Goig!: El plaer</h1><div id="'+c.entry+'" data-kaltura-entry="'+c.entry+'"></div><script type="application/ld+json">'+JSON.stringify({'@type':'VideoObject',name:'Oh My Goig!: El plaer',duration:'PT1704S',uploadDate:'2017-02-17T00:00:00+01:00',embedUrl:c.embed})+'</script>';
test('betevé requires the exact 2017 original Catalan production and its first season link',()=>{assert.equal(beteveOriginalVerified(orig),true);assert.equal(beteveOriginalVerified(orig.replace('Català','Castellà')),false);assert.equal(beteveOriginalVerified(orig.replace('2017','2019')),false);assert.equal(beteveOriginalVerified(orig.replace(c.url,'https://beteve.cat/oh-my-goig/')),false);});
test('betevé requires the scoped first season and exact episode',()=>{assert.equal(beteveSeasonVerified(season),true);assert.equal(beteveSeasonVerified(season.replace(c.episodeUrl,'https://beteve.cat/oh-my-goig/')),false);assert.equal(beteveSeasonVerified(season+'<p>Contingut no disponible</p>'),false);});
test('betevé verifies the actual episode full duration, date and current player asset',()=>{assert.equal(beteveEpisodeVerified(episode),true);assert.equal(beteveEpisodeVerified(episode.replace('PT1704S','PT30S')),false);assert.equal(beteveEpisodeVerified(episode.replace('data-kaltura-entry','data-related-entry')),false);assert.equal(beteveEpisodeVerified(episode.replace('2017-02-17','2018-02-17')),false);assert.equal(beteveEpisodeVerified(episode.replace('https://cdnapi.kaltura.com','https://example.org')),false);assert.equal(beteveEpisodeVerified(episode+'<p>Vídeo no està disponible</p>'),false);});


import Database from 'better-sqlite3';
import * as dbq from './db';
import {syncBeteveSources} from './catalog/beteve';
function add(db:Database.Database,id=295451,year=2017,lang='ca'){
 dbq.upsertCatalogTitle(db,{tmdbId:id,type:'series',originalTitle:'Oh My Goig',catalanTitle:'Oh My Goig',year,synopsisCa:'Sèrie educativa',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:lang,popularity:1,voteAverage:0,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
}
test('betevé binds exact edition, free source, exact first-season URL and two-day freshness',()=>{
 const db=new Database(':memory:');try{dbq.initSchema(db);add(db);add(db,295452);add(db,295453,2019);
 const row=(id:string,url:string,kind:'free'|'rent'='free')=>dbq.upsertTitleSource(db,{titleId:id,provider:'beteve',kind,url});
 row('tmdb-series-295452',c.url);row('tmdb-series-295453',c.url);
 for(const url of [c.episodeUrl,'https://beteve.cat/oh-my-goig/',c.url+'?x=1']){row(c.titleId,url);assert.equal(dbq.sourceStats(db).beteve,undefined);}
 row(c.titleId,c.url,'rent');assert.equal(dbq.sourceStats(db).beteve,undefined);
 row(c.titleId,c.url);assert.equal(dbq.sourceStats(db).beteve,1);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='beteve'").run();assert.equal(dbq.sourceStats(db).beteve,undefined);
 }finally{db.close();}
});
test('betevé sync requests HTML only, does not retry access denials and withdraws a confirmed missing page',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());add(db);
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'beteve',kind:'free',url:c.url});
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-1 day') WHERE provider='beteve'").run();
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE provider='beteve'").get();let status=403,calls=0;
 ctx.mock.method(globalThis,'fetch',async(input:unknown,init:any)=>{assert.equal(input,c.evidenceUrl);assert.equal(init.redirect,'manual');assert.equal(init.headers.Accept,'text/html');calls++;const r=new Response('',{status,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:c.evidenceUrl});return r;});
 for(const code of [401,403,429]){status=code;await assert.rejects(syncBeteveSources(db),new RegExp('HTTP '+status));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='beteve'").get(),prev);}
 assert.equal(calls,3);status=410;await syncBeteveSources(db);assert.equal(dbq.sourceStats(db).beteve,undefined);
});

