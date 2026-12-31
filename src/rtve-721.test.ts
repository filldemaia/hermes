import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {RTVE_ELS_GIRONA as girona, rtveVerified, syncRtveSources} from './catalog/rtve';

const url='https://www.rtve.es/play/videos/'+girona.path;
const now=Date.parse('2026-12-31');
const asset=16892496;
const metadata={'@type':'Movie',name:'Els Girona',datePublished:'2026-01-18',inLanguage:'ca',video:{name:'Els Girona',duration:'PT53M41S',embedUrl:'https://www.rtve.es/drmn/embed/video/'+asset}};
const valid='<html><head><link rel="canonical" href="'+url+'"></head><body><h1><strong>Els Girona</strong></h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset=16892496 data-setup=\'{"id":16892496,"idAsset":"16892496","isLive":false}\'></div><script type="application/ld+json">'+JSON.stringify(metadata)+'</script></body></html>';

test('Els Girona original 2025 production requires exact 2026 RTVE broadcast and Catalan full movie',()=>{
 assert.equal(girona.year,2025);
 assert.equal(rtveVerified(valid,girona,now),true);
 for(const x of [
   valid.replace('2026-01-18','2025-12-28'),
   valid.replace('PT53M41S','PT2M'),
   valid.replace('Catalán','Castellano'),
   valid.replace('<dt>Idiomes','<dt>Subtítols'),
   valid.replace('"inLanguage":"ca"','"inLanguage":"es"'),
   valid.replace('data-idasset=16892496','data-idasset=999'),
   valid.replace('"idAsset":"16892496"','"idAsset":"999"'),
   valid.replace('"isLive":false','"isLive":true'),
   valid.replace('href="'+url+'"','href="'+url+'other/"'),
   valid.replace('"@type":"Movie"','"@type":"Movie","expires":"2026-01-01"'),
   valid.replace('</body>','<p>El vídeo no està disponible</p></body>')
 ]) assert.equal(rtveVerified(x,girona,now),false);
});

test('Els Girona sync verifies only the original Catalan 2025 catalogue edition and preserves prior source on transient access errors',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:1607260,type:'movie',originalTitle:'Els Girona. La gran burgesia catalana del segle XIX',catalanTitle:'Els Girona. La gran burgesia catalana del segle XIX',year:2025,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 let status=200;
 let html=valid;
 ctx.mock.method(globalThis,'fetch',async(u:string)=>{assert.equal(u,url);const response=new Response(html,{status});Object.defineProperty(response,'url',{value:u});return response;});
 await syncRtveSources(db);assert.equal(dbq.sourceStats(db).rtve,1);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-1 day') WHERE provider='rtve'").run();
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE provider='rtve'").get();
 for(const x of [403,429]){status=x;await assert.rejects(syncRtveSources(db),new RegExp('HTTP '+status));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='rtve'").get(),prev);}
 status=200;html=valid.replace('Catalán','Castellano');await syncRtveSources(db);assert.equal(dbq.sourceStats(db).rtve,undefined);
 html=valid;await syncRtveSources(db);assert.equal(dbq.sourceStats(db).rtve,1);
 db.prepare("UPDATE titles SET year=2026 WHERE id='tmdb-movie-1607260'").run();await syncRtveSources(db);assert.equal(dbq.sourceStats(db).rtve,undefined);
});
