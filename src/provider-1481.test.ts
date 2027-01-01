import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
import {RTVE_MAMARAZZIS,rtveVerified,rtvePrimaryEpisode,rtveSeriesEpisodeVerified} from './catalog/rtve';
import {PRIME_MALA_CANDIDATE as p,primeVideoVerified} from './catalog/primevideo';
import {MOVISTAR_CANDIDATES,goitaVerification as movGoita,movistarVerification} from './catalog/movistar';
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('reviewed current 3Cat full film and distinct Manduka series exact programme',()=>{
 const cs=[{"titleId":"tmdb-movie-1473736","year":2025,"type":"movie","name":"Mãe vol dir mare","slug":"mae-vol-dir-mare","assetId":6339675,"minDurationSeconds":2600},{"titleId":"tmdb-series-295727","year":2019,"type":"series","name":"Manduka","slug":"manduka","assetId":59536,"minDurationSeconds":1500,"allowSx3Alias":true},{"titleId":"tmdb-series-309170","year":2025,"type":"series","name":"Manduka Duo","slug":"manduka-duo","assetId":75116,"minDurationSeconds":1500,"allowSx3Alias":true},{"titleId":"tmdb-series-277935","year":2023,"type":"series","name":"Manduka family","slug":"manduka-family","assetId":67156,"minDurationSeconds":1500,"allowSx3Alias":true},{"titleId":"tmdb-series-283448","year":2025,"type":"series","name":"Manicòmics","slug":"manicomics","assetId":72396,"minDurationSeconds":1800},{"titleId":"tmdb-series-285883","year":2025,"type":"series","name":"Manualitats en un tik tak","slug":"manualitats-en-un-tik-tak","assetId":72476,"minDurationSeconds":480,"allowSx3Alias":true}];
 for(const c of cs)assert.ok(documentaryCandidateIds.has(c.titleId));
 for(const id of ['tmdb-movie-1239410','tmdb-movie-1246922','tmdb-series-310085'])assert.ok(!documentaryCandidateIds.has(id));
 for(const c of cs){
  const u=base+c.slug+(c.type==='movie'?'/video/'+c.assetId+'/':'/'),e=c.type==='movie'?u:base+'synthetic-episode/video/444111/',canonical=c.allowSx3Alias?e.replace('/3cat/','/tv3/sx3/'):e;
  if(c.type==='series'){const listing=page(u,[{nomPrograma:c.name},{programaId:c.assetId,tipologia:'DTY_VIDEO_MM',nombonic:'synthetic-episode',linkId:444111}],{id:c.assetId});assert.deepEqual(documentaryEpisode(listing,u,c.assetId,c.name),{url:e,id:444111});assert.equal(documentaryEpisode(listing,u,c.assetId+1,c.name),null);}
  const id=c.type==='movie'?c.assetId:444111,name=c.type==='movie'?c.name:undefined,prog=c.type==='series'?c.assetId:undefined;
  const a=asset(id,name??'Synthetic episode','01:00:00:00',{programma:String(prog),programa:String(prog)});
  const check=(v:unknown)=>documentaryVideoVerified(page(canonical,[v]),e,id,name,now,prog,c);
  assert.equal(check(a),true);assert.equal(check({...a,state:'PUBNC'}),false);assert.equal(check({...a,idiomes:[{id:'PU_CASTELLA'}]}),false);assert.equal(check({...a,durada:'00:01:00:00'}),false);
  if(prog!==undefined)assert.equal(check({...a,programa:String(prog+1)}),false);
 }
});
test('Filmin M esperaras and Mala exact CA full subscription, not subtitle only',()=>{
 for(const id of [636356,1634140]){
  const c=FILMIN_CANDIDATES.find(x=>x.tmdbId===id)!;assert.ok(c);
  const h=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+c.slug+'"><h1>'+c.title+'</h1><span itemprop="datePublished">'+c.year+'</span><a href="https://www.themoviedb.org/movie/'+c.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+c.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+c.directUrl+'">Web</a></li></ul></div>';
  assert.equal(goitaVerification(h('Àudio en català'),c,now.getTime()),'verified');assert.equal(goitaVerification(h('Subtítols en català'),c,now.getTime()),'negative');
  assert.equal(filminVerification('<link rel="canonical" href="'+c.directUrl+'"><title>'+c.directTitles[0]+'</title>',c),'verified');
 }
});
test('RTVE Mamarazzis exact CA programme and full primary episode',()=>{
 const c=RTVE_MAMARAZZIS,u='https://www.rtve.es/play/videos/'+c.path,e=u+'synthetic-episode/16863830/';
 const series={'@type':'TVSeries',name:c.name,url:u,inLanguage:'ca'};
 const h='<link rel="canonical" href="'+u+'"><h1>Mamarazzis pop &amp; cor</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idprograma="'+c.programmeId+'"></div><script type="application/ld+json">'+JSON.stringify(series)+'</script><a class="goto_media" href="'+e+'">Mira-ho ara</a>';
 assert.equal(rtveVerified(h,c),true);const ep=rtvePrimaryEpisode(h,c.path)!;assert.deepEqual(ep,{url:e,assetId:16863830});
 const x={'@type':'TVEpisode',name:'Synthetic episode',url:e,datePublished:'2025-12-17',partOfSeries:series,video:{name:'Synthetic episode',duration:'PT54M29S',embedUrl:'https://www.rtve.es/drmn/embed/video/16863830'}};
 const a='<link rel="canonical" href="'+e+'"><h1>'+x.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><script type="application/ld+json">'+JSON.stringify(x)+'</script><div data-idasset="16863830" data-setup=\'{ "id":16863830,"idAsset":16863830,"isLive":false }\'></div>';
 assert.equal(rtveSeriesEpisodeVerified(a,ep,c),true);assert.equal(rtveSeriesEpisodeVerified(a.replace('Catalán','Castellano'),ep,c),false);
});
test('Mala Bestia Prime exact paid rental, not subscription or subtitles',()=>{
 const detail={catalogId:p.gti,gti:p.gti,title:p.title,entityType:'Movie',titleType:'movie',releaseYear:p.year,duration:p.duration,audioTracks:['Català']};
 const data={init:{path:'/detail/'+p.asin,preparations:{body:{atf:{state:{detail:{headerDetail:{[p.gti]:detail}}}}}}}};
 const offer=(verb:string,price:string)=>'<button class="tvod-button" aria-label="'+verb+' HD '+price+' €" type="submit"><span data-testid="text-component">'+verb+' HD</span><span data-testid="text-component">'+price+' €</span></button>';
 const h='<html><head><link rel="canonical" href="'+p.url+'"><script id="dv-web-page-hydration-data">'+JSON.stringify(data)+'</script></head><body>'+offer('Alquilar','3,99')+offer('Comprar','11,99')+'<span data-testid="entitlement-message">Disponible para alquilar o comprar</span></body></html>';
 assert.equal(primeVideoVerified(h,p.url,p),true);
 assert.equal(primeVideoVerified(h.replace('Català','Castellano'),p.url,p),false);
 assert.equal(primeVideoVerified(h.replace('Disponible para alquilar o comprar','Disponible en Prime'),p.url,p),false);
});
test('Movistar Mala Bestia exact 2026 CA subscription and Plan Libre',()=>{
 const c=MOVISTAR_CANDIDATES.find(x=>x.tmdbId===1634140)!;assert.ok(c);
 const h='<link rel="canonical" href="https://goitaquefanara.cat/item/'+c.slug+'"><h1>'+c.title+'</h1><span itemprop="datePublished">'+c.year+'</span><a href="https://www.themoviedb.org/movie/'+c.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Movistar+"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+c.watchUrl+'"/><ul><li class="share"><img alt="Movistar+" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">Àudio en català</span><span class="title">Modalitats:</span><span>Subscripció (HD)</span><div><div><span>Fins el 19 de maig de 2027</span></div></div></li><li class="watch"><a href="'+c.watchUrl+'">Web</a></li></ul></div>';
 assert.equal(movGoita(h,c,now.getTime()),'verified');assert.equal(movGoita(h.replace('Àudio en català','Subtítols en català'),c,now.getTime()),'negative');
 const d='<link rel="canonical" href="'+c.directCanonical+'"><h1>'+c.directTitle+'</h1><script type="application/ld+json">'+JSON.stringify({'@type':'Movie',name:c.directTitle,director:[{name:c.director}],datePublished:String(c.year)})+'</script><p>Incluido en el <strong>Plan Libre:</strong></p>';
 assert.equal(movistarVerification(d,c),'verified');assert.equal(movistarVerification(d.replace('Plan Libre','Plan distinto'),c),'negative');
});
test('DB evidence URL remains exact for M esperaras and Mala Bestia',()=>{
 const db=new Database(':memory:');dbq.initSchema(db);
 try{for(const [id,year,provider,kind,url,evidence] of [[1259188,2023,'filmin','flatrate','https://www.filmin.cat/curt/sa-cuina-dels-records','https://goitaquefanara.cat/item/sa-cuina-des-records'],[1776569,2025,'filmin','flatrate','https://www.filmin.cat/pelicula/metode-victor-nubla-dinterpretacio-de-victor-nubla-musica-soroll-i-fantasmes','https://goitaquefanara.cat/item/metode-victor-nubla-d-interpretacio-de-victor-nubla-musica-soroll-i-fantasmes'],[636356,2017,'filmin','flatrate','https://www.filmin.cat/pelicula/mesperaras','https://goitaquefanara.cat/item/m-esperaras'],[1634140,2026,'movistar','flatrate','https://www.movistarplus.es/cine/mala-bestia/ficha?id=4050227&tipo=E','https://goitaquefanara.cat/item/mala-bestia']] as const){
 dbq.upsertCatalogTitle(db,{tmdbId:id,type:'movie',originalTitle:'Synthetic',catalanTitle:'Synthetic',year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});dbq.upsertTitleSource(db,{titleId:'tmdb-movie-'+id,provider,kind,url});
 const r=(dbq.getTitle(db,'tmdb-movie-'+id)?.providers as dbq.ProviderEntry[])[0];assert.equal(r.evidence_url,evidence);
 }}finally{db.close()}
});

test('Movistar documentary URL is restricted to exact Cachou title and edition',()=>{
 const db=new Database(':memory:');dbq.initSchema(db);
 const url='https://www.movistarplus.es/documentales/quien-mato-a-cachou/ficha?id=3404018&tipo=E';
 try{
 for(const [id,year,language] of [[1271626,2024,'ca'],[9999999,2024,'ca'],[9999998,2025,'ca'],[9999997,2024,'es']] as const){
 dbq.upsertCatalogTitle(db,{tmdbId:id,type:'movie',originalTitle:'Synthetic',catalanTitle:'Synthetic',year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:language,popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-'+id,provider:'movistar',kind:'flatrate',url});
 const title=dbq.getTitle(db,'tmdb-movie-'+id); if(language==='es'){assert.equal(title,null);continue;} const providers=title?.providers as dbq.ProviderEntry[];
 assert.equal(providers.length,id===1271626?1:0);
 if(id===1271626)assert.equal(providers[0].evidence_url,'https://goitaquefanara.cat/item/qui-va-matar-cachou');
 }
 db.prepare("UPDATE titles SET year=2025 WHERE id='tmdb-movie-1271626'").run();
 assert.equal((dbq.getTitle(db,'tmdb-movie-1271626')?.providers as dbq.ProviderEntry[]).length,0);
 db.prepare("UPDATE titles SET year=2024 WHERE id='tmdb-movie-1271626'").run();
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1271626',provider:'movistar',kind:'flatrate',url:url.replace('3404018','3404019')});
 assert.equal((dbq.getTitle(db,'tmdb-movie-1271626')?.providers as dbq.ProviderEntry[]).length,0);
 }finally{db.close()}
});
