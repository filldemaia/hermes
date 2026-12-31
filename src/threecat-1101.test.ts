import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';

const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('3Cat audit 1101-1120 admits the exact theatre assets, not unrelated generic slug works',()=>{
 for(const id of ["tmdb-movie-1308917","tmdb-series-276212","tmdb-series-295771","tmdb-series-256717","tmdb-movie-1405603"])assert.ok(documentaryCandidateIds.has(id),id);
 for(const id of ['tmdb-series-277300','tmdb-movie-450336','tmdb-movie-1564248','tmdb-movie-996969'])assert.equal(documentaryCandidateIds.has(id),false,id);
 const films=[
  {id:6257763,name:'Júnior',duration:'01:42:34:00',expiry:'',min:6000},
  {id:6298053,name:"L'Adversari",duration:'01:48:05:08',expiry:'16/04/2028 23:59:59',min:6300}
 ];
 for(const f of films){
  const u=base+'t1xc1/video/'+f.id+'/', a=asset(f.id,f.name,f.duration,{dataCaducitat:f.expiry,endPubDate:f.expiry});
  const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,f.id,f.name,now,undefined,{minDurationSeconds:f.min});
  assert.equal(check(a),true);
  for(const bad of [{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,state:'DESP'},{...a,titol:f.name+' tràiler'},{...a,durada:'00:01:00:00'},{...a,id:f.id+1}])assert.equal(check(bad),false);
 }
});
test('3Cat audit requires exact programme and full episode, allows individually reviewed SX3 aliases',()=>{
 const series=[
 {id:68277,name:'Kanviem?',slug:'kanviem',ep:6247683,epSlug:'t1xc1-ofegant-el-mar',epName:'T1xC1 - Ofegant el mar',duration:'00:25:43:23',min:1400,alias:false},
 {id:66016,name:'Kóreo',slug:'koreo',ep:6220740,epSlug:'comenca-el-xou-mes-gran-de-covers-de-k-pop-del-mon',epName:'T1xC1 - Gala 1: comença el xou!',duration:'00:46:24:13',min:2600,alias:true},
 {id:53256,name:'Kukurota',slug:'kukurota',ep:5422631,epSlug:'els-peluts',epName:'T1xC1 - Els peluts',duration:'00:24:46:21',min:1350,alias:true}
 ];
 for(const s of series){
  const u=base+s.slug+'/', ep=base+s.epSlug+'/video/'+s.ep+'/', canonical=s.alias?ep.replace('/3cat/','/tv3/sx3/'):ep;
  const listing=page(u,[{nomPrograma:s.name},{programaId:s.id,tipologia:'DTY_VIDEO_MM',nombonic:s.epSlug,linkId:s.ep}],{id:s.id});
  assert.deepEqual(documentaryEpisode(listing,u,s.id,s.name),{url:ep,id:s.ep});
  assert.equal(documentaryEpisode(listing,u,s.id,'Altres obres'),null);
  const a=asset(s.ep,s.epName,s.duration,{programa:String(s.id)});
  const check=(v:unknown)=>documentaryVideoVerified(page(canonical,[v]),ep,s.ep,undefined,now,s.id,{minDurationSeconds:s.min,allowSx3Alias:s.alias});
  assert.equal(check(a),true);
  for(const bad of [{...a,programa:'1'},{...a,idiomes:[]},{...a,durada:'00:00:10:00'},{...a,state:'DESP'}])assert.equal(check(bad),false);
  if(s.alias)assert.equal(documentaryVideoVerified(page(canonical,[a]),ep,s.ep,undefined,now,s.id),false);
 }
});
