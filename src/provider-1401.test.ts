import test from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
import {PRIME_IRRESPONSABLES_CANDIDATE,primeVideoVerified,syncPrimeSources} from './catalog/primevideo';
import Database from 'better-sqlite3';
import * as dbq from './db';
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const movieCandidates=[{"titleId":"tmdb-movie-1516016","year":2024,"type":"movie","name":"Les del criquet","slug":"19032024","assetId":6271600,"minDurationSeconds":3700},{"titleId":"tmdb-movie-1473633","year":2021,"type":"movie","name":"Les llistes de Trias i Peitx. El Schindler català","slug":"les-llistes-de-trias-i-peitx-el-schindler-catala","assetId":6127907,"minDurationSeconds":3000}];
const page=(url:string,layout:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout}}})+'</script>';
const asset=(id:number,titol:string,durada:string)=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA'}]});
test('1401–1420 exact original Catalan 3Cat documentaries, reject PUBNC expired or trailers',()=>{
for(const c of movieCandidates){
assert.ok(documentaryCandidateIds.has(c.titleId));
const u=base+c.slug+'/video/'+c.assetId+'/', a=asset(c.assetId,c.name,'01:05:00:00');
const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,c.assetId,c.name,now,undefined,c);
assert.equal(check(a),true);
for(const bad of [{...a,state:'DESP'},{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,id:c.assetId+1},{...a,durada:'00:01:00:00'}])assert.equal(check(bad),false);
}
assert.equal(documentaryCandidateIds.has('tmdb-movie-266387'),false);
assert.equal(documentaryCandidateIds.has('tmdb-series-271538'),false);
});
test('Three audited Filmin titles require exact Goita original Catalan subscription, canonical and valid expiry',()=>{
for(const id of [465846,1000220,679902]){
const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===id)!;assert.ok(f);
const h=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 5 de gener de 2027</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
const t=Date.parse('2026-12-31T12:00:00+01:00');
assert.equal(goitaVerification(h('Àudio en català'),f,t),'verified');
assert.equal(goitaVerification(h('Subtítols en català'),f,t),'negative');
assert.equal(goitaVerification(h('Àudio en català').replace(String(id),'1'),f,t),'unrecognized');
assert.equal(goitaVerification(h('Àudio en català').replace('5 de gener de 2027','30 de desembre de 2026'),f,t),'negative');
const direct='<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>';assert.equal(filminVerification(direct,f),'verified');assert.equal(filminVerification(direct+'<p>No disponible</p>',f),'negative');
}
assert.equal(FILMIN_CANDIDATES.some(c=>c.tmdbId===1436221),false);
});
const p=PRIME_IRRESPONSABLES_CANDIDATE;
const rentOffer=(verb:string,price:string)=>'<button class="tvod-button av-button" aria-label="'+verb+' HD '+price+' €" type="submit"><div><span data-testid="text-component">'+verb+' HD</span></div><div><span data-testid="text-component">'+price+'&nbsp;€</span></div></button>';
const offers=rentOffer('Alquilar','2,99')+rentOffer('Comprar','7,99')+'<span data-testid="entitlement-message">Disponible para alquilar o comprar</span>';
function primePage(offer=offers,detail:Record<string,unknown>={}){
 const x={catalogId:p.gti,gti:p.gti,title:p.title,entityType:'Movie',titleType:'movie',releaseYear:p.year,duration:p.duration,audioTracks:['Català'],...detail};
 const data={init:{path:'/detail/'+p.asin,preparations:{body:{atf:{state:{detail:{headerDetail:{[p.gti]:x}}}}}}}};
 return '<html><head><link rel="canonical" href="'+p.url+'"><script id="dv-web-page-hydration-data">'+JSON.stringify(data)+'</script></head><body>'+offer+'</body></html>';
}
test('Les irresponsables Prime exact current TVOD, reject other edition, subtitle-only or incomplete offer',()=>{
assert.equal(primeVideoVerified(primePage(),p.url,p),true);
assert.equal(primeVideoVerified(primePage(offers,{audioTracks:['Español'],subtitleTracks:['Català']}),p.url,p),false);
assert.equal(primeVideoVerified(primePage(offers,{releaseYear:2024}),p.url,p),false);
assert.equal(primeVideoVerified(primePage(offers,{duration:p.duration-1}),p.url,p),false);
assert.equal(primeVideoVerified(primePage(rentOffer('Comprar','7,99')),p.url,p),false);
assert.equal(primeVideoVerified(primePage(),p.url+'?tr=es',p),false);
});
test('Les irresponsables stays a rent offer in database sync',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:1396371,type:'movie',originalTitle:p.title,catalanTitle:'Les irresponsables',year:p.year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 ctx.mock.method(globalThis,'fetch',async()=>{const r=new Response(primePage());Object.defineProperty(r,'url',{value:p.url});return r;});
 await syncPrimeSources(db);
 const o=(dbq.getTitle(db,p.titleId)?.providers as dbq.ProviderEntry[])[0];
 assert.equal(o.kind,'rent');assert.equal(o.url,p.url);assert.equal(o.audio,'ca');
});
