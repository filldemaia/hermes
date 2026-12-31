import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {RTVE_SEGO_CAFE as cafe, RTVE_VENTILADOR as ventilador, rtveVerified, rtvePrimaryEpisode, rtveSeriesEpisodeVerified, syncRtveSources} from './catalog/rtve';

const base='https://www.rtve.es/play/videos/';
const programme=base+cafe.path;
const episode={url:programme+'havaneres-casal-cientific-cram-muralla-tossa-mar/17142483/',assetId:17142483};
const title='Havaneres, casal científic del CRAM i la muralla de Tossa de Mar';
const now=Date.parse('2026-12-31');
const card=(url:string,name:string,metadata:Record<string,unknown>,extra='')=>'<html><head><link rel="canonical" href="'+url+'"></head><body><h1><strong>'+name+'</strong></h1><dt>Idiomes</dt><dd>Catalán</dd>'+extra+'<script type="application/ld+json">'+JSON.stringify(metadata)+'</script></body></html>';
const asset=(id:number)=>'<div data-idasset='+id+' data-setup=\'{"id":'+id+',"idAsset":"'+id+'","isLive":false}\'></div>';
const series=card(programme,cafe.name,{'@type':'TVSeries',name:cafe.name,url:programme,inLanguage:'ca'},'<div data-idprograma=1001587></div><a class="goto_media" href="'+episode.url+'"><em>Mira-ho ara</em></a>');
const ep=card(episode.url,title,{'@type':'TVEpisode',name:title,url:episode.url,partOfSeries:{'@type':'TVSeries',name:cafe.name,url:programme,inLanguage:'ca'},video:{name:title,duration:'PT2H25M40S',embedUrl:'https://www.rtve.es/drmn/embed/video/17142483'}},asset(17142483));
const film=card(base+ventilador.path,ventilador.name,{'@type':'Movie',name:ventilador.name,inLanguage:'ca',datePublished:'2023-06-25',video:{name:ventilador.name,duration:'PT56M41S',embedUrl:'https://www.rtve.es/drmn/embed/video/6919345'}},asset(6919345));
test('El segon cafè programme and exact active episode must both match',()=>{
 assert.equal(rtveVerified(series,cafe,now),true);
 assert.deepEqual(rtvePrimaryEpisode(series,cafe.path),episode);
 assert.equal(rtveSeriesEpisodeVerified(ep,episode,cafe,now),true);
 for(const x of [series.replace('Mira-ho ara','Tràiler'),series.replace('data-idprograma=1001587','data-idprograma=11'),series.replace('goto_media','unrelated'),series.replace('<a class','<a aria-disabled="true" class'),series.replace('"inLanguage":"ca"','"inLanguage":"es"'),series.replace('href="'+programme+'"','href="'+programme+'wrong/"')])
    assert.equal(rtveVerified(x,cafe,now),false);
 for(const x of [ep.replace('Catalán','Castellano'),ep.replace('<dt>Idiomes','<dt>Subtítols'),ep.replace('PT2H25M40S','PT1M'),ep.replace('"inLanguage":"ca"','"inLanguage":"es"'),ep.replace('"name":"El segon cafè"','"name":"Un altre programa"'),ep.replace('data-idasset=17142483','data-idasset=99'),ep.replace('"isLive":false','"isLive":true'),ep.replace('"@type":"TVEpisode"','"@type":"TVEpisode","expires":"2025-01-01"')])
    assert.equal(rtveSeriesEpisodeVerified(x,episode,cafe,now),false);
});
test('El ventilador requires exact 2023 full movie in Catalan',()=>{
 assert.equal(rtveVerified(film,ventilador,now),true);
 for(const x of [film.replace('2023-06-25','2024-06-25'),film.replace('PT56M41S','PT1M'),film.replace('Catalán','Castellano'),film.replace('"inLanguage":"ca"','"inLanguage":"es"'),film.replace('data-idasset=6919345','data-idasset=99'),film.replace('href="'+base+ventilador.path+'"','href="'+base+'wrong/"')])
    assert.equal(rtveVerified(x,ventilador,now),false);
});
test('RTVE daily series source retains old evidence on episode access barrier, drops unavailable episode',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:307728,type:'series',originalTitle:cafe.name,catalanTitle:cafe.name,year:2025,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 let episodeStatus=200;
 ctx.mock.method(globalThis,'fetch',async(u:string)=>{const response=new Response(u===programme?series:ep,{status:u===programme?200:episodeStatus});Object.defineProperty(response,'url',{value:u});return response;});
 await syncRtveSources(db);assert.equal(dbq.sourceStats(db).rtve,1);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-1 day') WHERE provider='rtve'").run();
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE provider='rtve'").get();
 for(const status of [403,429]){episodeStatus=status;await assert.rejects(syncRtveSources(db),new RegExp('HTTP '+status));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='rtve'").get(),prev);}
 episodeStatus=410;await syncRtveSources(db);assert.equal(dbq.sourceStats(db).rtve,undefined);
});
