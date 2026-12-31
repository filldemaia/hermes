import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
import {CREACIO_POSITIVA as cp,creacioPositivaVerified,syncCreacioPositivaSources} from './catalog/creaciopositiva';
const rows=[{"titleId":"tmdb-movie-1321695","year":2023,"type":"movie","name":"Líban: Retrat de l'empoderament","slug":"liban-retrat-de-lempoderament","assetId":6251727,"minDurationSeconds":1650},{"titleId":"tmdb-series-316159","year":2026,"type":"series","name":"Lèxic i semàntica","slug":"lexic-i-semantica","assetId":75556,"minDurationSeconds":240,"allowSx3Alias":true},{"titleId":"tmdb-series-249367","year":2024,"type":"series","name":"Literal","slug":"literal","assetId":69196,"minDurationSeconds":720},{"titleId":"tmdb-series-291177","year":2024,"type":"series","name":"Literatura catalana","slug":"literatura-catalana","assetId":71416,"minDurationSeconds":270,"allowSx3Alias":true},{"titleId":"tmdb-series-291187","year":2024,"type":"series","name":"Literatura universal","slug":"literatura-universal","assetId":71017,"minDurationSeconds":270,"allowSx3Alias":true},{"titleId":"tmdb-series-261483","year":2023,"type":"series","name":"Living Europa","slug":"living-europa","assetId":68236,"minDurationSeconds":1500},{"titleId":"tmdb-series-319913","year":2026,"type":"series","name":"Llengua i societat","slug":"llengua-i-societat","assetId":75657,"minDurationSeconds":240,"allowSx3Alias":true}];
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('1441-1460 verifies only exact current Catalan film and programmes',()=>{
 for(const c of rows){
 assert.ok(documentaryCandidateIds.has(c.titleId));
 if(c.type==='movie'){
 let u=base+c.slug+'/video/'+c.assetId+'/',v=asset(c.assetId,c.name,'00:28:42:14');
 const check=(a:unknown)=>documentaryVideoVerified(page(u,[a]),u,c.assetId,c.name,now,undefined,c);
 assert.equal(check(v),true);
 for(const a of [{...v,state:'PUBNC'},{...v,idiomes:[{id:'PU_CASTELLA'}]},{...v,durada:'00:01:00:00'},{...v,id:1}])assert.equal(check(a),false);
 }else{
 let u=base+c.slug+'/', ep=base+'test-ep/video/1234/';
 let listing=page(u,[{nomPrograma:c.name},{programaId:c.assetId,tipologia:'DTY_VIDEO_MM',nombonic:'test-ep',linkId:1234}],{id:c.assetId});
 assert.deepEqual(documentaryEpisode(listing,u,c.assetId,c.name),{url:ep,id:1234});
 let v=asset(1234,'Test episode','00:30:00:00',{programa:String(c.assetId)});
 const canonical=c.allowSx3Alias?ep.replace('/3cat/','/tv3/sx3/'):ep;
 assert.equal(documentaryVideoVerified(page(canonical,[v]),ep,1234,undefined,now,c.assetId,c),true);
 assert.equal(documentaryVideoVerified(page(canonical,[{...v,programa:'1'}]),ep,1234,undefined,now,c.assetId,c),false);
 assert.equal(documentaryVideoVerified(page(canonical,[{...v,durada:'00:01:00:00'}]),ep,1234,undefined,now,c.assetId,c),false);
 }}
 for(const i of ['tmdb-movie-1892856','tmdb-movie-32545'])assert.equal(documentaryCandidateIds.has(i),false);
});
test('Filmin two films require exact Goita original Catalan active subscription',()=>{
 for(const id of [941010,1363267]){
 const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===id)!;assert.ok(f);
 const html=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
 assert.equal(goitaVerification(html('Àudio en català'),f,now.getTime()),'verified');
 assert.equal(goitaVerification(html('Subtítols en català'),f,now.getTime()),'negative');
 assert.equal(filminVerification('<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>',f),'verified');
 }
});
const creatorPage='<html><head><link rel="canonical" href="'+cp.url+'"></head><body><p>deixant «Lesbofobia, Un documental i deu respostes» definitivament en obert en la nostra pàgina web.</p><p>Any de producció: <strong>2019</strong></p><p>Duració: <strong>30 min</strong><br>Idioma original: <strong>Català, castellano y lengua de signos catalana.</strong></p><p>des de Creación Positiva hem produït aquest documental</p><h4>[EN CATALÀ]</h4><h5>Deu testimoniatges</h5><div><iframe src="'+cp.iframe+'" allowfullscreen></iframe></div><h4>[EN CASTELLANO]</h4><iframe src="https://player.vimeo.com/video/1"></iframe></body></html>';
test('Creator metadata gate exact original title, release, version and public embed',()=>{
 assert.equal(creacioPositivaVerified(creatorPage,cp.url),true);
 for(const bad of [
 creatorPage.replace(cp.url,cp.url+'?x=1'),creatorPage.replace('2019','2020'),creatorPage.replace('30 min','2 min'),
 creatorPage.replace('Català, castellano','castellano'),creatorPage.replace('[EN CATALÀ]','[EN CASTELLANO]'),
 creatorPage.replace('definitivament en obert','disponible prèvia compra'),creatorPage.replace('hem produït','hem vist'),
 creatorPage.replace(cp.iframe,'https://player.vimeo.com/video/1'),creatorPage.replace('<div><iframe','<div hidden><iframe'),
 creatorPage.replace('<h4>[EN CATALÀ]</h4>','<h4 hidden>[EN CATALÀ]</h4>'),creatorPage.replace('allowfullscreen','')
 ])assert.equal(creacioPositivaVerified(bad,cp.url),false);
 assert.equal(creacioPositivaVerified(creatorPage,cp.url+'?x=1'),false);
});
test('Creator source sync permits exact official page only, never fetches iframe, retains prior on 429 then removes absent offer',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 const put=(tmdbId:number,year:number)=>dbq.upsertCatalogTitle(db,{tmdbId,type:'movie',originalTitle:'Lesbofòbia, un documental i deu respostes',catalanTitle:'Lesbofòbia, un documental i deu respostes',year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 put(679820,2019);put(679821,2019);
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-679821',provider:'creaciopositiva',kind:'free',url:cp.url});
 assert.equal(dbq.sourceStats(db).creaciopositiva,undefined);
 for(const url of [cp.iframe,cp.url+'?x=1','https://www.creacionpositiva.org/']){
 dbq.upsertTitleSource(db,{titleId:cp.titleId,provider:'creaciopositiva',kind:'free',url});assert.equal(dbq.sourceStats(db).creaciopositiva,undefined);
 }
 let status=200,body=creatorPage,calls=0;
 ctx.mock.method(globalThis,'fetch',async(u:unknown)=>{assert.equal(u,cp.url);calls++;const r=new Response(body,{status,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:cp.url});return r;});
 await syncCreacioPositivaSources(db);assert.equal(calls,1);
 let provider=(dbq.getTitle(db,cp.titleId)?.providers as dbq.ProviderEntry[])[0];
 assert.equal(provider.name,'Creación Positiva');assert.equal(provider.kind,'free');assert.equal(provider.url,cp.url);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-1 day') WHERE title_id=?").run(cp.titleId);
 const prev=db.prepare("SELECT updated_at FROM title_sources WHERE title_id=?").get(cp.titleId);
 for(const code of [403,429,503]){status=code;await assert.rejects(syncCreacioPositivaSources(db),new RegExp('HTTP '+status));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE title_id=?").get(cp.titleId),prev);}
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE title_id=?").run(cp.titleId);assert.equal(dbq.sourceStats(db).creaciopositiva,undefined);
 status=200;body=creatorPage.replace(cp.iframe,'https://player.vimeo.com/video/1');await syncCreacioPositivaSources(db);assert.equal(dbq.sourceStats(db).creaciopositiva,undefined);
});