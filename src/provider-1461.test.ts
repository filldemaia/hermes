import test from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const movie={"titleId":"tmdb-movie-1521186","year":2025,"type":"movie","name":"Lluc, una crònica de la pastisseria","slug":"lluc-una-cronica-de-la-pastisseria","assetId":6356481,"minDurationSeconds":2950}, series=[{"titleId":"tmdb-series-270863","year":2024,"type":"series","name":"Lo repte","slug":"lo-repte","assetId":71636,"minDurationSeconds":1350},{"titleId":"tmdb-series-334597","year":2026,"type":"series","name":"Lo repte olímpic","slug":"lo-repte-olimpic","assetId":76816,"minDurationSeconds":600,"pinnedEpisode":{"id":6421251,"slug":"t1xc8-va-passar-de-quedar-se-fora-a-anar-als-jjoo-en-24-hores-el-cas-de-daniela-terol"}},{"titleId":"tmdb-series-245912","year":2024,"type":"series","name":"Love cost","slug":"love-cost","assetId":69256,"minDurationSeconds":3000}];
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA'}],...extra});
test('Lluc exact original Catalan documentary, reject nonfull or expired videos and foreign original LMN',()=>{
const c=movie;assert.ok(documentaryCandidateIds.has(c.titleId));
const u=base+c.slug+'/video/'+c.assetId+'/', a=asset(c.assetId,c.name,'00:51:02:17');
const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,c.assetId,c.name,now,undefined,c);
assert.equal(check(a),true);
for(const bad of [{...a,state:'PUBNC'},{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,id:c.assetId+1},{...a,durada:'00:01:00:00'}])assert.equal(check(bad),false);
assert.equal(documentaryCandidateIds.has('tmdb-movie-117914'),false);
});
test('Three audited series require exact programme and full available Catalan episode; Olympic uses pinned full chapter',()=>{
const es=[{id:6381080,slug:'t2xc1-un-nou-repte',duration:'00:24:47:15'},{id:6421251,slug:'t1xc8-va-passar-de-quedar-se-fora-a-anar-als-jjoo-en-24-hores-el-cas-de-daniela-terol',duration:'00:11:21:05'},{id:6266073,slug:'dani-obert-a-tot',duration:'00:55:21:17'}];
for(let i=0;i<series.length;i++){const c=series[i],e=es[i],u=base+c.slug+'/',ep=base+e.slug+'/video/'+e.id+'/';
assert.ok(documentaryCandidateIds.has(c.titleId));
const listing=page(u,[{nomPrograma:c.name},{programaId:c.assetId,tipologia:'DTY_VIDEO_MM',nombonic:i===1?'unavailable-primary':e.slug,linkId:i===1?6421548:e.id}],{id:c.assetId});
assert.deepEqual(documentaryEpisode(listing,u,c.assetId,c.name,c.pinnedEpisode),{url:ep,id:e.id});
assert.equal(documentaryEpisode(listing,u,c.assetId+1,c.name,c.pinnedEpisode),null);
const a=asset(e.id,'Synthetic full episode',e.duration,{programa:String(c.assetId)});
const check=(v:unknown)=>documentaryVideoVerified(page(ep,[v]),ep,e.id,undefined,now,c.assetId,c);
assert.equal(check(a),true);assert.equal(check({...a,state:'PUBNC'}),false);assert.equal(check({...a,programa:'99'}),false);assert.equal(check({...a,durada:'00:00:10:00'}),false);
if(i===1){assert.equal(check({...a,id:6421548}),false);assert.equal(documentaryEpisode(page(u,[{nomPrograma:c.name}],{id:c.assetId}),u,c.assetId,c.name,c.pinnedEpisode),null);}
}
});
test('Llobàs requires exact original CA Goita subscription and Filmin canonical; expiry strict',()=>{
const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===1181826)!;assert.ok(f);
const h=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 17 de maig de 2027</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
const t=Date.parse('2026-12-31T12:00:00+01:00');
assert.equal(goitaVerification(h('Àudio en català'),f,t),'verified');
assert.equal(goitaVerification(h('Subtítols en català'),f,t),'negative');
assert.equal(goitaVerification(h('Àudio en català').replace('1181826','1'),f,t),'unrecognized');
assert.equal(goitaVerification(h('Àudio en català').replace('17 de maig de 2027','30 de desembre de 2026'),f,t),'negative');
const direct='<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>';assert.equal(filminVerification(direct,f),'verified');assert.equal(filminVerification(direct+'<p>No disponible</p>',f),'negative');
assert.equal(FILMIN_CANDIDATES.some(c=>c.tmdbId===456946),false);
});
