import assert from 'node:assert/strict';
import test from 'node:test';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';
import {RTVE_JAVIER_CERCAS,rtveVerified} from './catalog/rtve';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {syncIb3Sources,JA_URL,JA_IDENTITY,JA_EVIDENCE,jaIdentityVerified,jaOfferVerified,jaProgrammeVerified,jaEpisodeVerified} from './catalog/ib3';
const canonical=(url:string)=>'<link rel="canonical" href="'+url+'">';
const json=(x:unknown)=>'<script type="application/ld+json">'+JSON.stringify(x)+'</script>';
test('Insostenible exact 3Cat full film, active access and Catalan',()=>{
 assert.ok(documentaryCandidateIds.has('tmdb-movie-1418250'));
 const u='https://www.3cat.cat/3cat/insostenible/video/6226593/';
 const v={id:6226593,titol:'Insostenible, rere la brossa',tipologia:'DTY_VIDEO_MM',state:'PUB',video:'placeholder',durada:'00:51:31:06',idiomes:[{id:'PU_CATALA'}],endPubDate:'09/05/2099 23:59:59'};
 const page=(layout:unknown)=>canonical(u)+'<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout}}})+'</script>';
 const verify=(layout:unknown)=>documentaryVideoVerified(page(layout),u,6226593,v.titol,new Date('2026-12-31'),undefined,{minDurationSeconds:3000});
 assert.equal(verify([v]),true);assert.equal(verify([{...v,state:'PUBNC'}]),false);assert.equal(verify([{...v,idiomes:[{id:'PU_CASTELLA'}]}]),false);assert.equal(verify([{...v,id:1}]),false);assert.equal(verify([{...v,endPubDate:'01/01/2020 00:00:00'}]),false);
});
test('Javier Cercas i l’impostor exact RTVE full Catalan film',()=>{
 const c=RTVE_JAVIER_CERCAS,u='https://www.rtve.es/play/videos/'+c.path;
 const v={'@type':'Movie',name:c.name,inLanguage:'ca',datePublished:'2025-05-01',video:{name:c.name,duration:'PT52M51S',embedUrl:'https://www.rtve.es/drmn/embed/video/16563025'}};
 const h=canonical(u)+'<h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd>'+json(v)+'<div data-idasset="16563025" data-setup=\'{"id":16563025,"idAsset":16563025,"isLive":false}\'></div>';
 assert.equal(rtveVerified(h,c),true);assert.equal(rtveVerified(h.replace('Catalán','Castellano'),c),false);assert.equal(rtveVerified(h.replace('PT52M51S','PT2M'),c),false);assert.equal(rtveVerified(h.replace('2025-05-01','2024-05-01'),c),false);
});
test('Ja ho val: exact Catalan identity, active free programme and actual full primary episode',async ctx=>{
 const identity=canonical(JA_IDENTITY)+'<h1>Ja ho val</h1><a href="https://www.themoviedb.org/tv/338054?language=ca">TMDB</a><p>Versió original en català</p>';
 assert.equal(jaIdentityVerified(identity),'verified');assert.equal(jaIdentityVerified(identity.replace('338054','123')),'unrecognized');
 const offer=canonical(JA_EVIDENCE)+'<h1>Ja ho val</h1><a class="plat-btn plat-ib3" href="'+JA_URL+'">IB3<small>VO català - (Gratuït) - (44 vídeos)</small></a>';
 assert.equal(jaOfferVerified(offer),'verified');assert.equal(jaOfferVerified(offer.replace('VO català','VOSC')),'negative');assert.equal(jaOfferVerified(offer.replace('44 vídeos','0 vídeos')),'negative');
 const programme='<meta property="og:url" content="/play/tv/jahoval"><meta property="og:title" content="tot IB3 | Ja ho val"><p>Ja ho val · 2014 · Sèries</p><a aria-label="Veure ara" href="/play/tv/jahoval/e49">Veure ara</a><a class="epiConDesc" href="/play/tv/jahoval/e49">El perruquí Capítol 49 11 min</a>';
 assert.equal(jaProgrammeVerified(programme),'verified');assert.equal(jaProgrammeVerified(programme.replace('Veure ara','Tràiler')),'negative');
 const pub='2015-03-22T22:50:00+0000',v={'@type':'TVEpisode',name:'El perruquí',episodeNumber:49,url:JA_URL+'%2Fe49',partOfTVSeries:{name:'Ja ho val',url:JA_URL},video:{'@type':'VideoObject',name:'Ja ho val | El perruquí | E49',duration:'PT12M',uploadDate:pub,contentUrl:'https://example.invalid/synthetic'},publication:[{'@type':'OnDemandEvent',startDate:pub}]};
 const ep='<meta property="og:title" content="tot IB3 | Ja ho val | El perruquí | E49"><div id="ib3-player"></div><video id="myVideo"></video>'+json(v);
 assert.equal(jaEpisodeVerified(ep),'verified');assert.equal(jaEpisodeVerified(ep.replace('PT12M','PT1M')),'negative');assert.equal(jaEpisodeVerified(ep.replace('id="myVideo"','id="trailer"')),'negative');

 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:338054,type:'series',originalTitle:'Ja ho val',catalanTitle:'Ja ho val',year:2014,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 let status=200;
 const bodies:Record<string,string>={[JA_IDENTITY]:identity,[JA_EVIDENCE]:offer,[JA_URL]:programme,[JA_URL+'/e49']:ep};
 ctx.mock.method(globalThis,'fetch',async(u:string)=>{assert.ok(bodies[u]);const r=new Response(bodies[u],{status:u===JA_URL+'/e49'?status:200,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:u});return r;});
 await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,1);
 db.prepare("UPDATE title_sources SET url='https://totib3.org/play/tv/favaritx' WHERE provider='ib3'").run();assert.equal(dbq.sourceStats(db).ib3,undefined);
 await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,1);
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE provider='ib3'").get();
 status=429;await assert.rejects(syncIb3Sources(db),/HTTP 429/);assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='ib3'").get(),prev);
 status=410;await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,undefined);
});
