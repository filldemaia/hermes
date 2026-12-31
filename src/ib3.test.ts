import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {IB3_TITLE,IB3_URL,IB3_EVIDENCE,IB3_IDENTITY,identityVerified,audioOfferVerified,ib3ProgrammeVerified,ib3EpisodeVerified,syncIb3Sources} from './catalog/ib3';
const now=Date.parse('2026-12-31');
const page=(url:string,rest:string)=>'<head><link rel="canonical" href="'+url+'"></head><h1>En vida teva</h1>'+rest;
const identity=page(IB3_IDENTITY,'Versió original en català <a href="https://www.themoviedb.org/tv/323172?language=ca">TMDB</a><a href="'+IB3_URL+'">Mira-la a IB3</a>');
const offer=page(IB3_EVIDENCE,'<a class="plat-btn plat-ib3" href="'+IB3_URL+'">IB3<small>VO català - (Gratuït) - (2 vídeos)</small></a>');
const programme='<meta property="og:title" content="tot IB3 | En vida teva"><meta property="og:url" content="/play/tv/envidateva"><a href="/play/tv/envidateva/eEVT-02" aria-label="Veure ara">Veure</a>'+['EVT-01','EVT-02'].map(id=>'<a class="tarjeta epiConDesc" href="/play/tv/envidateva/e'+id+'">Capítol '+id+' 49 min</a>').join('');
function ep(id:'EVT-01'|'EVT-02',expiry?:string){
 const date=id==='EVT-01'?'2018-01-22T21:35:00+0000':'2018-01-29T22:40:00+0000';
 const name='En vida teva | En vida teva  | E'+id;
 return '<meta property="og:title" content="tot IB3 | '+name+'"><div id="ib3-player"><video id="myVideo"></video></div><script type="application/ld+json">'+JSON.stringify({'@type':'TVEpisode',name:'En vida teva ',episodeNumber:id,url:IB3_URL+'%2Fe'+id,partOfTVSeries:{name:'En vida teva',url:IB3_URL},publication:[{'@type':'OnDemandEvent',startDate:date,...(expiry?{endDate:expiry}:{})}],video:{'@type':'VideoObject',name,duration:'PT49M',uploadDate:date,contentUrl:'https://example.invalid/synthetic-metadata-only'}})+'</script>';
}
test('IB3 requires exact ID, VO Catalan offer, full two-episode listing and exact episode metadata',()=>{
 assert.equal(identityVerified(identity),'verified');
 assert.equal(identityVerified(identity.replace('323172','999')),'unrecognized');
 assert.equal(identityVerified(identity.replace('Versió original en català','Subtítols català')),'negative');
 assert.equal(audioOfferVerified(offer),'verified');
 for(const x of [offer.replace('VO català','Subtítols català'),offer.replace('2 vídeos','1 vídeo'),offer.replace('plat-ib3','other'),offer.replace('<a class','<a aria-hidden="true" class')])assert.equal(audioOfferVerified(x),'negative');
 assert.equal(ib3ProgrammeVerified(programme),'verified');
 assert.equal(ib3ProgrammeVerified(programme.replace('Veure ara','Tràiler')),'negative');
 assert.equal(ib3ProgrammeVerified(programme.replace('Capítol EVT-01','Capítol EVT-99')),'negative');
 assert.equal(ib3EpisodeVerified(ep('EVT-01'),'EVT-01',now),'verified');
 assert.equal(ib3EpisodeVerified(ep('EVT-02'),'EVT-02',now),'verified');
 assert.equal(ib3EpisodeVerified(ep('EVT-01','2026-01-01'),'EVT-01',now),'negative');
 assert.notEqual(ib3EpisodeVerified(ep('EVT-01').replace('PT49M','PT1M'),'EVT-01',now),'verified');
 assert.notEqual(ib3EpisodeVerified(ep('EVT-01'),'EVT-02',now),'verified');
 assert.notEqual(ib3EpisodeVerified(ep('EVT-01').replace('id="myVideo"','id="trailer"'),'EVT-01',now),'verified');
});
test('IB3 source ages out and is withdrawn when either episode or exact VO offer disappears; 403 does not renew or erase',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:323172,type:'series',originalTitle:'En vida teva',catalanTitle:'En vida teva',year:2018,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 let status=200,rawOffer=offer;
 ctx.mock.method(globalThis,'fetch',async(u:string)=>{const bodies:Record<string,string>={[IB3_IDENTITY]:identity,[IB3_EVIDENCE]:rawOffer,[IB3_URL]:programme,[IB3_URL+'/eEVT-01']:ep('EVT-01'),[IB3_URL+'/eEVT-02']:ep('EVT-02')};assert.ok(bodies[u]);const r=new Response(bodies[u],{status:u===IB3_URL+'/eEVT-02'?status:200,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:u});return r;});
 await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,1);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='ib3'").run();
 assert.equal(dbq.sourceStats(db).ib3,undefined);
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE provider='ib3'").get();
 for(const x of [403,429]){status=x;await assert.rejects(syncIb3Sources(db),new RegExp('HTTP '+x));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='ib3'").get(),prev);}
 status=200;await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,1);
 status=410;await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,undefined);
 status=200;await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,1);
 rawOffer=offer.replace('VO català','Subtítols català');await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,undefined);
 // Exact provider URL is not accepted for a different title.
 dbq.upsertCatalogTitle(db,{tmdbId:987,type:'series',originalTitle:'Synthetic',catalanTitle:'Synthetic',year:2018,synopsisCa:'',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:0,voteAverage:0,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 dbq.upsertTitleSource(db,{titleId:'tmdb-series-987',provider:'ib3',kind:'free',url:IB3_URL});assert.equal(dbq.sourceStats(db).ib3,undefined);
});
