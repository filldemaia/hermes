import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {DIRECTA as d,directaProducerVerified,directaEvidenceVerified,syncDirectaSources} from './catalog/directa';

const producer='<html><head><link rel="canonical" href="'+d.url+'"></head><body><h1>La &#039;Directa&#039; estrena en obert el documental sobre la lluita de Casa Orsola</h1><p>el documental &#039;Orsola: la casa indesnonable&#039; s’estrena en obert al canal de YouTube de la &#039;Directa&#039;.</p><iframe title="DocsDirecta | &amp;apos;Orsola: la casa indesnonable&amp;apos;" src="'+d.iframe+'"></iframe></body></html>';
const evidence='<html><head><link rel="canonical" href="'+d.evidenceUrl+'"></head><body><h1>Docs Hedy Lamarr 2026 | Orsola: la casa indesnonable</h1><p>Gemma García i Sònia Calvó Carrió, Espanya, 2025, 31 min</p><p>Versió original en català i castellà</p></body></html>';
test('Directa requires exact visible producer open release title and embed identity',()=>{
 assert.equal(directaProducerVerified(producer,d.url),true);
 for(const bad of [producer.replace(d.url,d.url+'?x=1'),producer.replace(d.iframe,d.iframe+'x'),producer.replace('<iframe','<iframe hidden'),producer.replace('s’estrena en obert','disponible amb subscripció'),producer.replace('<h1>','<h1 hidden>'),producer.replace('DocsDirecta','Other channel')])assert.equal(directaProducerVerified(bad,d.url),false);
 assert.equal(directaProducerVerified(producer,d.url+'?x=1'),false);
});
test('Directa requires independent exact 2025 original-language and feature-length evidence',()=>{
 assert.equal(directaEvidenceVerified(evidence,d.evidenceUrl),true);
 for(const bad of [evidence.replace('2025','2024'),evidence.replace('31 min','1 min'),evidence.replace('català i castellà','castellà'),evidence.replace('<p>Versió','<p hidden>Versió'),evidence.replace('Gemma García','Other director'),evidence.replace(d.evidenceUrl,d.evidenceUrl+'?x=1')])assert.equal(directaEvidenceVerified(bad,d.evidenceUrl),false);
});
test('Directa sync fetches only exact two public HTML metadata pages, never iframe; stops on denial and expires',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 const put=(tmdbId:number,year:number)=>dbq.upsertCatalogTitle(db,{tmdbId,type:'movie',originalTitle:'Orsola: la casa indesnonable',catalanTitle:'Orsola: la casa indesnonable',year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 put(1622885,2025);put(1622886,2025);
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1622886',provider:'directa',kind:'free',url:d.url});
 assert.equal(dbq.sourceStats(db).directa,undefined);
 for(const url of [d.iframe,d.url+'?x=1',d.evidenceUrl]){
  dbq.upsertTitleSource(db,{titleId:d.titleId,provider:'directa',kind:'free',url});assert.equal(dbq.sourceStats(db).directa,undefined);
 }
 let status=200,secondStatus=200,html=producer,language=evidence;const calls:string[]=[];
 ctx.mock.method(globalThis,'fetch',async(u:unknown)=>{assert.ok(u===d.url||u===d.evidenceUrl);calls.push(String(u));const first=u===d.url;const r=new Response(first?html:language,{status:first?status:secondStatus,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:u});return r;});
 await syncDirectaSources(db);assert.deepEqual(calls,[d.url,d.evidenceUrl]);
 let provider=(dbq.getTitle(db,d.titleId)?.providers as dbq.ProviderEntry[])[0];
 assert.equal(provider.name,'La Directa');assert.equal(provider.kind,'free');assert.equal(provider.url,d.url);assert.equal(provider.evidence_url,d.evidenceUrl);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-1 day') WHERE title_id=?").run(d.titleId);
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE title_id=?").get(d.titleId);
 for(const code of [401,403,429,503]){status=code;calls.length=0;await assert.rejects(syncDirectaSources(db),new RegExp('HTTP '+code));assert.deepEqual(calls,[d.url]);assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE title_id=?").get(d.titleId),prev);}
 status=200;secondStatus=429;calls.length=0;await assert.rejects(syncDirectaSources(db),/HTTP 429/);assert.deepEqual(calls,[d.url,d.evidenceUrl]);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE title_id=?").run(d.titleId);assert.equal(dbq.sourceStats(db).directa,undefined);
 secondStatus=200;language=evidence.replace('català i castellà','castellà');await syncDirectaSources(db);assert.equal(dbq.sourceStats(db).directa,undefined);
});

