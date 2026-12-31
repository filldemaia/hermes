import test from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const movieCandidates=[{"titleId":"tmdb-movie-1525173","year":2014,"type":"movie","name":"La Jonquera: 20 anys sense frontera","slug":"la-jonquera-vint-anys-sense-frontera","assetId":5126211,"minDurationSeconds":3200},{"titleId":"tmdb-movie-1872630","year":2026,"type":"movie","name":"La Marató que parla neuro: com s'ha fet el disc","slug":"la-marato-que-parla-neuro-com-sha-fet-el-disc","assetId":6438690,"minDurationSeconds":1500}];
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA'}],...extra});
test('1281–1300 exact original Catalan 3Cat films; reject PUBNC, expired, wrong language/identity and trailers',()=>{
for(const c of movieCandidates){
assert.ok(documentaryCandidateIds.has(c.titleId));
const u=base+c.slug+'/video/'+c.assetId+'/', a=asset(c.assetId,c.name,'00:55:00:00');
const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,c.assetId,c.name,now,undefined,c);
assert.equal(check(a),true);
for(const bad of [{...a,state:'PUBNC'},{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,id:c.assetId+1},{...a,durada:'00:01:00:00'}])assert.equal(check(bad),false);
}
assert.equal(documentaryCandidateIds.has('tmdb-movie-1415542'),false);
});
test('La jugada de Maquiavel requires programme72996 and full original CA episode',()=>{
const name='La jugada de Maquiavel',id=72996,epId=6339477,u=base+'la-jugada-de-maquiavel/',ep=base+'lhangar/video/'+epId+'/';
assert.ok(documentaryCandidateIds.has('tmdb-series-290167'));
const listing=page(u,[{nomPrograma:name},{programaId:id,tipologia:'DTY_VIDEO_MM',nombonic:'lhangar',linkId:epId}],{id});
assert.deepEqual(documentaryEpisode(listing,u,id,name),{url:ep,id:epId});
assert.equal(documentaryEpisode(listing,u,id+1,name),null);
const a=asset(epId,"T1xC1 - L'hangar",'00:58:55:00',{programa:String(id)});
const check=(v:unknown)=>documentaryVideoVerified(page(ep,[v]),ep,epId,undefined,now,id,{minDurationSeconds:3100});
assert.equal(check(a),true);assert.equal(check({...a,programa:'99'}),false);assert.equal(check({...a,durada:'00:01:00:00'}),false);
});
test('La memòria de les papallones exact Goita original Catalan subscription and current Filmin canonical',()=>{
const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===1524906)!;assert.ok(f);
const h=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 3 de desembre de 2029</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
const t=Date.parse('2026-12-31T12:00:00+01:00');
assert.equal(goitaVerification(h('Àudio en català'),f,t),'verified');
assert.equal(goitaVerification(h('Subtítols en català'),f,t),'negative');
assert.equal(goitaVerification(h('Àudio en català').replace('1524906','1'),f,t),'unrecognized');
const direct='<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>';assert.equal(filminVerification(direct,f),'verified');assert.equal(filminVerification(direct+'<p>No disponible</p>',f),'negative');
assert.equal(FILMIN_CANDIDATES.some(c=>c.tmdbId===412392),false);
});
