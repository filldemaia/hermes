import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';

const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});

test('3Cat 921-940 audit admits four exact current Catalan candidates, holds unproven titles',()=>{
 for(const id of ['tmdb-series-244638','tmdb-movie-1356310','tmdb-movie-1473644','tmdb-movie-1715742'])assert.ok(documentaryCandidateIds.has(id),id);
 for(const id of ['tmdb-movie-1027284','tmdb-movie-834912','tmdb-movie-1041049','tmdb-movie-605964','tmdb-movie-1199707','tmdb-series-257125'])assert.equal(documentaryCandidateIds.has(id),false,id);
 const programme=base+'futbol-modest/', ep=base+'la-vila-contra-el-poble/video/6262205/';
 const list=page(programme,[{nomPrograma:'Futbol modest'},{programaId:69036,tipologia:'DTY_VIDEO_MM',nombonic:'la-vila-contra-el-poble',linkId:6262205}],{id:69036});
 assert.deepEqual(documentaryEpisode(list,programme,69036,'Futbol modest'),{url:ep,id:6262205});
 assert.equal(documentaryEpisode(list,programme,69036,'Altres esports'),null);
 const episode=asset(6262205,'T1xC1 - La vila contra el poble','00:32:35:13',{programa:'69036'});
 assert.equal(documentaryVideoVerified(page(ep,[episode]),ep,6262205,undefined,now,69036,{minDurationSeconds:1800}),true);
 assert.equal(documentaryVideoVerified(page(ep,[episode]),ep,6262205,undefined,now,69037,{minDurationSeconds:1800}),false);
 const films=[
  {id:6299890,name:'Gàdor i els taurons',slug:'gador-i-els-taurons',duration:'01:00:39:13',expiry:'17/09/2034 23:59:59',min:3300},
  {id:6263002,name:"Garbo, l'espia que va enganyar Hitler",slug:'17022010',duration:'00:53:13:00',expiry:'',min:3000},
  {id:6409448,name:"Gaudí, l'arquitecte de la natura",slug:'gaudi-larquitecte-de-la-natura',duration:'00:53:26:24',expiry:'31/12/2102 23:59:59',min:3000}
 ];
 for(const f of films){
  const u=base+f.slug+'/video/'+f.id+'/', a=asset(f.id,f.name,f.duration,{dataCaducitat:f.expiry,endPubDate:f.expiry});
  const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,f.id,f.name,now,undefined,{minDurationSeconds:f.min});
  assert.equal(check(a),true);
  for(const bad of [{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,state:'PUBNC'},{...a,titol:f.name+' tràiler'},{...a,durada:'00:01:00:00'},{...a,id:f.id+1}])assert.equal(check(bad),false);
 }
});
