import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
const rows=[{"titleId":"tmdb-movie-804767","year":2021,"type":"movie","name":"La Gemma té un pla","slug":"la-gemma-te-un-pla","assetId":6243222,"minDurationSeconds":4300},{"titleId":"tmdb-movie-553998","year":2018,"type":"movie","name":"La gent de l'escala","slug":"la-gent-de-lescala","assetId":5788564,"minDurationSeconds":3300},{"titleId":"tmdb-movie-1388344","year":2012,"type":"movie","name":"La gran aventura de La Canadenca","slug":"la-gran-aventura-de-la-canadenca","assetId":4368090,"minDurationSeconds":3100},{"titleId":"tmdb-series-300560","year":2026,"type":"series","name":"La gran cita","slug":"la-gran-cita","assetId":75716,"minDurationSeconds":2700},{"titleId":"tmdb-series-307345","year":2019,"type":"series","name":"La gran il·lusió","slug":"la-gran-illusio","assetId":58497,"minDurationSeconds":2400},{"titleId":"tmdb-series-297046","year":2022,"type":"series","name":"La gran vetllada","slug":"la-gran-vetllada","assetId":64256,"minDurationSeconds":3300},{"titleId":"tmdb-movie-368308","year":2015,"type":"movie","name":"La Granja del pas","slug":"la-granja-del-pas","assetId":5580881,"minDurationSeconds":4800},{"titleId":"tmdb-movie-1430477","year":2025,"type":"movie","name":"La història desconeguda","slug":"la-historia-desconeguda","assetId":6325159,"minDurationSeconds":3500}];
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('1261-1280 exact candidates require full current Catalan asset',()=>{
 for(const c of rows){
 assert.ok(documentaryCandidateIds.has(c.titleId));
 if(c.type==='movie'){
 let u=base+c.slug+'/video/'+c.assetId+'/',v=asset(c.assetId,c.name,'02:00:00:00');
 const check=(a:unknown)=>documentaryVideoVerified(page(u,[a]),u,c.assetId,c.name,now,undefined,{minDurationSeconds:c.minDurationSeconds});
 assert.equal(check(v),true);
 for(const a of [{...v,state:'PUBNC'},{...v,idiomes:[{id:'PU_CASTELLA'}]},{...v,durada:'00:01:00:00'},{...v,id:1}])assert.equal(check(a),false);
 }else{
 let u=base+c.slug+'/', ep=base+'test-ep/video/1234/';
 let listing=page(u,[{nomPrograma:c.name},{programaId:c.assetId,tipologia:'DTY_VIDEO_MM',nombonic:'test-ep',linkId:1234}],{id:c.assetId});
 assert.deepEqual(documentaryEpisode(listing,u,c.assetId,c.name),{url:ep,id:1234});
 let v=asset(1234,'Test episode','02:00:00:00',{programa:String(c.assetId)});
 assert.equal(documentaryVideoVerified(page(ep,[v]),ep,1234,undefined,now,c.assetId,{minDurationSeconds:c.minDurationSeconds}),true);
 assert.equal(documentaryVideoVerified(page(ep,[{...v,programa:'1'}]),ep,1234,undefined,now,c.assetId,{minDurationSeconds:c.minDurationSeconds}),false);
 }}
 for(const i of ['tmdb-movie-1282779','tmdb-movie-1602914','tmdb-movie-1399227','tmdb-movie-1570216'])assert.equal(documentaryCandidateIds.has(i),false);
});
test('Filmin identitat vent requires exact Goita original Catalan active subscription',()=>{
 const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===1552034)!;assert.ok(f);
 const html=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 15 d’octubre de 2029</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
 assert.equal(goitaVerification(html('Àudio en català'),f,now.getTime()),'verified');
 assert.equal(goitaVerification(html('Subtítols en català'),f,now.getTime()),'negative');
 assert.equal(filminVerification('<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>',f),'verified');
});