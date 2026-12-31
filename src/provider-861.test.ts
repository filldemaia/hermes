import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {FAV_URL,FAV_IDENTITY,FAV_EVIDENCE,favIdentityVerified,favOfferVerified,favProgrammeVerified,favEpisodeVerified,syncIb3Sources} from './catalog/ib3';
import {MOVISTAR_CANDIDATES,goitaVerification,movistarVerification} from './catalog/movistar';
const now=Date.parse('2026-12-31T12:00:00+01:00');
const page=(url:string,rest:string)=>'<head><link rel="canonical" href="'+url+'"></head><h1>Favàritx</h1>'+rest;
const identity=page(FAV_IDENTITY,'Versió original en català <a href="https://www.themoviedb.org/tv/282772?language=ca">TMDB</a>');
const offer=page(FAV_EVIDENCE,'<a class="plat-btn plat-ib3" href="'+FAV_URL+'">IB3<small>VO català / VOSC - (Gratuït) - (5 vídeos)</small></a>');
const mins=[55,57,58,58,57],dates=['2025-05-19','2025-05-26','2025-06-02','2025-06-09','2025-06-16'];
const programme='<meta property="og:title" content="tot IB3 | Favàritx"><meta property="og:url" content="/play/tv/favaritx"><a href="/play/tv/favaritx/e5" aria-label="Veure ara">Veure</a>'+mins.map((m,i)=>'<a class="tarjeta epiConDesc" href="/play/tv/favaritx/e'+(i+1)+'">Capítol '+(i+1)+' '+m+' min</a>').join('');
function ep(id:number,expiry?:string){
 const date=dates[id-1]+'T23:30:00+0000',name='Favàritx | Favàritx | E'+id;
 return '<meta property="og:title" content="tot IB3 | '+name+'"><div id="ib3-player"><video id="myVideo"></video></div><script type="application/ld+json">'+JSON.stringify({'@type':'TVEpisode',name:'Favàritx',episodeNumber:id,url:FAV_URL+'%2Fe'+id,partOfTVSeries:{name:'Favàritx',url:FAV_URL},publication:[{'@type':'OnDemandEvent',startDate:date,...(expiry?{endDate:expiry}:{})}],video:{'@type':'VideoObject',name,duration:'PT'+mins[id-1]+'M',uploadDate:date,contentUrl:'https://example.invalid/synthetic-metadata-only'}})+'</script>';
}
test('Favàritx requires exact identity, VO offer, five full episodes, and no expiry',()=>{
 assert.equal(favIdentityVerified(identity),'verified');
 assert.equal(favIdentityVerified(identity.replace('282772','1')),'unrecognized');
 assert.equal(favIdentityVerified(identity.replace('Versió original en català','Subtítols català')),'negative');
 assert.equal(favOfferVerified(offer),'verified');
 for(const bad of [offer.replace('VO català','Castellano'),offer.replace('5 vídeos','4 vídeos'),offer.replace('<a class','<a aria-hidden="true" class')])assert.equal(favOfferVerified(bad),'negative');
 assert.equal(favProgrammeVerified(programme),'verified');assert.equal(favProgrammeVerified(programme.replace('Veure ara','Tràiler')),'negative');assert.equal(favProgrammeVerified(programme.replace('Capítol 3','Capítol 9')),'negative');
 for(let i=1;i<=5;i++)assert.equal(favEpisodeVerified(ep(i),i,now),'verified');
 assert.equal(favEpisodeVerified(ep(5,'2026-01-01'),5,now),'negative');
 assert.notEqual(favEpisodeVerified(ep(3).replace('PT58M','PT1M'),3,now),'verified');
 assert.notEqual(favEpisodeVerified(ep(4),5,now),'verified');
 assert.notEqual(favEpisodeVerified(ep(2).replace('id="myVideo"','id="trailer"'),2,now),'verified');
});
test('Favàritx sync removes if an episode is withdrawn, never renews upon access barrier, and binds URL to title/year',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:282772,type:'series',originalTitle:'Favàritx',catalanTitle:'Favàritx',year:2025,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 let status=200;
 ctx.mock.method(globalThis,'fetch',async(u:string)=>{const bodies:Record<string,string>={[FAV_IDENTITY]:identity,[FAV_EVIDENCE]:offer,[FAV_URL]:programme,...Object.fromEntries(mins.map((_,i)=>[FAV_URL+'/e'+(i+1),ep(i+1)]))};assert.ok(bodies[u]);const r=new Response(bodies[u],{status:u===FAV_URL+'/e5'?status:200,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:u});return r;});
 await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,1);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='ib3'").run();assert.equal(dbq.sourceStats(db).ib3,undefined);
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE provider='ib3'").get();
 for(const x of [403,429]){status=x;await assert.rejects(syncIb3Sources(db),new RegExp('HTTP '+x));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='ib3'").get(),prev);}
 status=200;await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,1);
 db.prepare("UPDATE title_sources SET url='https://totib3.org/play/tv/envidateva' WHERE provider='ib3'").run();assert.equal(dbq.sourceStats(db).ib3,undefined);
 status=410;await syncIb3Sources(db);assert.equal(dbq.sourceStats(db).ib3,undefined);
});
test('Estrany riu requires exact original title in Goita and exact Spanish-labelled title in Movistar, same current Catalan offer',()=>{
 const c=MOVISTAR_CANDIDATES.find(c=>c.tmdbId===1025389)!;assert.ok(c);
 const row='<div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Movistar+"><meta itemprop="availability" content="https://schema.org/InStock"><meta itemprop="url" content="'+c.watchUrl+'"><li class="share"><img alt="Movistar+" title="Actualització: 31 de desembre de 2026 a les 11:00"></li><li class="streaming"><span>Àudio en català</span><span>Subscripció (HD)</span><span>Fins el 28 d&#39;abril de 2027</span></li><li class="watch"><a href="'+c.watchUrl+'">Web</a></li></div>';
 const match='<link rel="canonical" href="https://goitaquefanara.cat/item/estrany-riu"><h1>Estrany riu</h1><span itemprop="datePublished">2025</span><a href="https://www.themoviedb.org/movie/1025389">TMDb</a>'+row;
 const direct='<link rel="canonical" href="'+c.directCanonical.replace('&','&amp;')+'"><h1>Extraño río (Estrany riu)</h1><p>Incluido en el <strong>Plan Libre:</strong></p><script type="application/ld+json">'+JSON.stringify({'@type':'Movie',name:c.directTitle,datePublished:'2025',director:[{name:'Jaume Claret Muxart'}]})+'</script>';
 assert.equal(goitaVerification(match,c,now),'verified');assert.equal(movistarVerification(direct,c),'verified');
 assert.equal(goitaVerification(match.replace('Àudio en català','Subtítols en català'),c,now),'negative');
 assert.equal(goitaVerification(match,c,Date.parse('2027-04-29')),'negative');
 assert.equal(goitaVerification(match.replace('Estrany riu','Extraño río (Estrany riu)'),c,now),'unrecognized');
 assert.equal(movistarVerification(direct.split('Extraño río (Estrany riu)').join('Estrany riu'),c),'unrecognized');
 assert.equal(movistarVerification(direct.replace('Incluido en el','Contrata'),c),'negative');
});


import {rtveVerified,rtveSeriesEpisodeVerified} from './catalog/rtve';
test('RTVE Catalan title or programme does not override actual Castellano technical language of the asset',()=>{
 const film={name:'Feminismes 76. Quan ens va canviar la vida',type:'movie' as const,path:'docu2/feminismes-76-quan-ens-va-canviar-vida/17094945/',assetId:17094945,minDurationSeconds:4000,requireCanonical:true,expectedDateYear:2026};
 const base='https://www.rtve.es/play/videos/';
 const body=(name:string,url:string,id:number,metadata:unknown)=>'<link rel="canonical" href="'+url+'"><h1>'+name+'</h1><dt>Idiomes</dt><dd>Castellano</dd><div data-idasset='+id+" data-setup='"+JSON.stringify({id,idAsset:String(id),isLive:false})+"'></div><script type=\"application/ld+json\">"+JSON.stringify(metadata)+'</script>';
 const f=body(film.name,base+film.path,film.assetId,{'@type':'Movie',name:film.name,datePublished:'2026-05-31',inLanguage:'es',video:{name:film.name,duration:'PT1H10M44S',embedUrl:'https://www.rtve.es/drmn/embed/video/17094945'}});
 assert.equal(rtveVerified(f,film,now),false);
 const series={titleId:'tmdb-series-313451',year:2026,type:'series' as const,name:'Fes-me viral',path:'fes-me-viral/',programmeId:1029388,requireCanonical:true,verifyPrimaryEpisode:true,minDurationSeconds:1200};
 const episode={url:base+series.path+'iniciatives-mes-virals/17039406/',assetId:17039406}, name='Les iniciatives més virals';
 const e=body(name,episode.url,episode.assetId,{'@type':'TVEpisode',name,datePublished:'2026-05-03',url:episode.url,partOfSeries:{'@type':'TVSeries',name:series.name,url:base+series.path,inLanguage:'es'},video:{name,duration:'PT27M39S',embedUrl:'https://www.rtve.es/drmn/embed/video/17039406'}});
 assert.equal(rtveSeriesEpisodeVerified(e,episode,series,now),false);
});
