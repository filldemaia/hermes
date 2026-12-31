import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {documentaryCandidateIds} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
import {PRIME_VAMPIRA_CANDIDATE as v,primeVideoVerified} from './catalog/primevideo';
test('exact candidates and expired and PUBNC holds',()=>{
 for(const id of ['tmdb-series-238513','tmdb-series-250986','tmdb-movie-1879972'])assert.ok(documentaryCandidateIds.has(id));
 for(const id of ['tmdb-movie-1293551','tmdb-series-88245'])assert.ok(!documentaryCandidateIds.has(id));
 assert.ok(!FILMIN_CANDIDATES.some(c=>c.tmdbId===485348));
});
test('Filmin CA modalities: three subscriptions, exact Verdi rental never flatrate',()=>{
 for(const id of [848489,1189683,598553,1634018]){
  const c=FILMIN_CANDIDATES.find(x=>x.tmdbId===id)!;assert.ok(c);
  const html=(audio:string,modality:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+c.slug+'"><h1>'+c.title+'</h1><span itemprop="datePublished">'+c.year+'</span><a href="https://www.themoviedb.org/movie/'+c.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+c.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>'+modality+'</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+c.directUrl+'">Web</a></li></ul></div>';
  const now=Date.parse('2026-12-31T12:00:00+01:00'),good=c.kind==='rent'?'Lloguer: 4.95 € / 72 H.':'Subscripció',bad=c.kind==='rent'?'Subscripció':'Lloguer: 4.95 € / 72 H.';
  assert.equal(goitaVerification(html('Àudio en català',good),c,now),'verified');
  assert.equal(goitaVerification(html('Subtítols en català',good),c,now),'negative');
  assert.equal(goitaVerification(html('Àudio en català',bad),c,now),'negative');
  const direct='<link rel="canonical" href="'+c.directUrl+'"><title>'+c.directTitles[0]+'</title>';assert.equal(filminVerification(direct,c),'verified');
 }
});
test('Vampira Prime exact standard title-specific membership, not channel',()=>{
 const detail={catalogId:v.gti,gti:v.gti,title:v.title,entityType:'Movie',titleType:'movie',releaseYear:v.year,duration:v.duration,audioTracks:['Català']};
 const data={init:{path:'/detail/'+v.asin,preparations:{body:{atf:{state:{detail:{headerDetail:{[v.gti]:detail}}}}}}}};
 const page='<html><head><link rel="canonical" href="'+v.url+'"><script id="dv-web-page-hydration-data">'+JSON.stringify(data)+'</script></head><body><a class="dv-signup-button" aria-label="Suscribirse a Prime" href="/-/es/signup?cGTI='+v.gti+'" data-testid="text-component">Periodo de prueba de 30 días gratis</a><span data-testid="entitlement-message">Se renueva automáticamente por 4,99 €/mes tras el periodo de prueba</span></body></html>';
 assert.equal(primeVideoVerified(page,v.url,v),true);
 assert.equal(primeVideoVerified(page.replace('Suscribirse a Prime','Suscribirse a un canal'),v.url,v),false);
 assert.equal(primeVideoVerified(page.replace('Català','Castellano'),v.url,v),false);
});
test('DB displays only title-bound Filmin rent and Prime membership, no cross-film or modality drift',()=>{
 const db=new Database(':memory:');dbq.initSchema(db);
 try{
 const seed=(tmdbId:number,year:number)=>dbq.upsertCatalogTitle(db,{tmdbId,type:'movie',originalTitle:'Synthetic',catalanTitle:'Synthetic',year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 seed(1634018,2026);seed(742472,2020);seed(12345,2026);
 const url='https://www.filmin.cat/pelicula/la-vida-es-verdi';
 const put=(titleId:string,provider:string,kind:string,url:string)=>dbq.upsertTitleSource(db,{titleId,provider,kind,url} as dbq.SourceUpsert);
 const providers=(id:string)=>dbq.getTitle(db,id)?.providers as dbq.ProviderEntry[];
 put('tmdb-movie-1634018','filmin','rent',url);
 assert.equal(providers('tmdb-movie-1634018')[0]?.kind,'rent');
 put('tmdb-movie-12345','filmin','rent',url);
 assert.equal(providers('tmdb-movie-12345').length,0);
 put('tmdb-movie-1634018','filmin','flatrate',url);
 assert.equal(providers('tmdb-movie-1634018').length,0);
 put(v.titleId,'primevideo','flatrate',v.url);
 assert.equal(providers(v.titleId)[0]?.kind,'flatrate');
 put('tmdb-movie-12345','primevideo','flatrate',v.url);
 assert.equal(providers('tmdb-movie-12345').length,0);
 }finally{db.close()}
});
