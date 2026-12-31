import test from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {RTVE_1341,rtveVerified,rtvePrimaryEpisode,rtveSeriesEpisodeVerified} from './catalog/rtve';
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const movieCandidates=[{"titleId":"tmdb-movie-1715750","year":2019,"type":"movie","name":"La Sagi, una pionera del Barça","slug":"la-sagi-una-pionera-del-barca","assetId":5829196,"minDurationSeconds":3000},{"titleId":"tmdb-movie-1199075","year":2023,"type":"movie","name":"La Simfonia dels Herois","slug":"la-simfonia-dels-herois","assetId":6274776,"minDurationSeconds":3500}];
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA'}],...extra});
test('1341–1360 original Catalan 3Cat films and reject separate concert, nonfull or expired videos',()=>{
for(const c of movieCandidates){
assert.ok(documentaryCandidateIds.has(c.titleId));
const u=base+c.slug+'/video/'+c.assetId+'/', a=asset(c.assetId,c.name,'01:01:00:00');
const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,c.assetId,c.name,now,undefined,c);
assert.equal(check(a),true);
for(const bad of [{...a,state:'PUBNC'},{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,id:c.assetId+1},{...a,durada:'00:01:00:00'}])assert.equal(check(bad),false);
if(c.assetId===6274776)assert.equal(check({...a,id:6275685,titol:'Concert La simfonia dels Herois'}),false);
}
assert.equal(documentaryCandidateIds.has('tmdb-movie-1230278'),false);
});
test('La selva requires programme71276 and a full original CA episode',()=>{
const name='La selva',id=71276,epId=6443151,u=base+'la-selva/',ep=base+'18122026/video/'+epId+'/';
assert.ok(documentaryCandidateIds.has('tmdb-series-270473'));
const listing=page(u,[{nomPrograma:name},{programaId:id,tipologia:'DTY_VIDEO_MM',nombonic:'18122026',linkId:epId}],{id});
assert.deepEqual(documentaryEpisode(listing,u,id,name),{url:ep,id:epId});assert.equal(documentaryEpisode(listing,u,id+1,name),null);
const a=asset(epId,'18/12/2026','01:21:21:00',{programa:String(id)});
const check=(v:unknown)=>documentaryVideoVerified(page(ep,[v]),ep,epId,undefined,now,id,{minDurationSeconds:4500});
assert.equal(check(a),true);assert.equal(check({...a,programa:'99'}),false);assert.equal(check({...a,durada:'00:01:00:00'}),false);
});
test('RTVE archived Setmana Tràgica and Pep Plaza Trampa require exact Catalan primary episode and full duration',()=>{
for(const c of RTVE_1341){
const base='https://www.rtve.es/play/videos/',u=base+c.path,id=c.programmeId!;
const e=c.titleId==='tmdb-series-335854'?{name:'La Setmana Tràgica: capítol 1',assetId:549787,slug:'telegaseta-catalunya-capitol-1',duration:'PT24M13S'}:{name:'Isidre Esteve',assetId:16212907,slug:'isidre-esteve',duration:'PT20M22S'};
const ep=u+e.slug+'/'+e.assetId+'/';
const h=(s:unknown,url:string,name:string,lang='Catalán')=>'<link rel="canonical" href="'+url+'"><h1>'+name+'</h1><dt>Idiomes</dt><dd>'+lang+'</dd><script type="application/ld+json">'+JSON.stringify(s)+'</script>';
const series={'@type':'TVSeries',name:c.name,url:u,inLanguage:'ca'};
const listing=h(series,u,c.name)+'<div data-idprograma="'+id+'"></div><a class="goto_media" href="'+ep+'">Mira-ho ara</a>';
assert.equal(rtveVerified(listing,c),true);assert.equal(rtveVerified(listing.replace('Catalán','Castellano'),c),false);
assert.deepEqual(rtvePrimaryEpisode(listing,c.path),{url:ep,assetId:e.assetId});
const info={'@type':'TVEpisode',name:e.name,url:ep,partOfSeries:series,video:{name:e.name,duration:e.duration,embedUrl:'https://www.rtve.es/drmn/embed/video/'+e.assetId}};
const full=(v:unknown,lang='Catalán')=>h(v,ep,e.name,lang)+'<div data-idasset="'+e.assetId+'" data-setup=\'{ "id":'+e.assetId+', "idAsset":'+e.assetId+', "isLive":false }\'></div>';
const primary={url:ep,assetId:e.assetId};
assert.equal(rtveSeriesEpisodeVerified(full(info),primary,c),true);
assert.equal(rtveSeriesEpisodeVerified(full(info,'Castellano'),primary,c),false);
assert.equal(rtveSeriesEpisodeVerified(full({...info,video:{...info.video,duration:'PT1M'}}),primary,c),false);
assert.equal(rtveSeriesEpisodeVerified(full({...info,partOfSeries:{...series,url:base+'other/'}}),primary,c),false);
}
});
