import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
const rows=[{"titleId":"tmdb-movie-1337634","year":2023,"type":"movie","name":"Laietana, 43. El cau de la bèstia","slug":"laietana-43-el-cau-de-la-bestia","assetId":6258857,"minDurationSeconds":3700},{"titleId":"tmdb-series-212515","year":2022,"type":"series","name":"Lara i Kali","slug":"lara-i-kali","assetId":65198,"minDurationSeconds":1200,"allowSx3Alias":true},{"titleId":"tmdb-series-315361","year":2026,"type":"series","name":"Lectura en veu alta","slug":"lectura-en-veu-alta","assetId":75376,"minDurationSeconds":180,"allowSx3Alias":true}];
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('1381-1400 verifies only exact current Catalan film and programmes',()=>{
 for(const c of rows){
 assert.ok(documentaryCandidateIds.has(c.titleId));
 if(c.type==='movie'){
 let u=base+c.slug+'/video/'+c.assetId+'/',v=asset(c.assetId,c.name,'01:03:22:13');
 const check=(a:unknown)=>documentaryVideoVerified(page(u,[a]),u,c.assetId,c.name,now,undefined,c);
 assert.equal(check(v),true);
 for(const a of [{...v,state:'PUBNC'},{...v,idiomes:[{id:'PU_CASTELLA'}]},{...v,durada:'00:01:00:00'},{...v,id:1}])assert.equal(check(a),false);
 }else{
 let u=base+c.slug+'/', ep=base+'test-ep/video/1234/';
 let listing=page(u,[{nomPrograma:c.name},{programaId:c.assetId,tipologia:'DTY_VIDEO_MM',nombonic:'test-ep',linkId:1234}],{id:c.assetId});
 assert.deepEqual(documentaryEpisode(listing,u,c.assetId,c.name),{url:ep,id:1234});
 let v=asset(1234,'Test episode',c.titleId==='tmdb-series-315361'?'00:03:23:20':'00:23:45:00',{programa:String(c.assetId)});
 const canonical=ep.replace('/3cat/','/tv3/sx3/');
 assert.equal(documentaryVideoVerified(page(canonical,[v]),ep,1234,undefined,now,c.assetId,c),true);
 assert.equal(documentaryVideoVerified(page(canonical,[{...v,programa:'1'}]),ep,1234,undefined,now,c.assetId,c),false);
 assert.equal(documentaryVideoVerified(page(canonical,[{...v,durada:'00:01:00:00'}]),ep,1234,undefined,now,c.assetId,c),false);
 }}
 for(const i of ['tmdb-movie-242598','tmdb-movie-1487973','tmdb-series-297130','tmdb-movie-1745276'])assert.equal(documentaryCandidateIds.has(i),false);
});
test('Filmin Lea requires exact Goita original Catalan active subscription',()=>{
 const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===1435941)!;assert.ok(f);
 const html=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
 assert.equal(goitaVerification(html('Àudio en català'),f,now.getTime()),'verified');
 assert.equal(goitaVerification(html('Subtítols en català'),f,now.getTime()),'negative');
 assert.equal(filminVerification('<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>',f),'verified');
});