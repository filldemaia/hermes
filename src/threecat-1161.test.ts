import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';

const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('3Cat audit 1161-1180 admits exact films and excludes uncertain edition',()=>{
 for(const id of ["tmdb-series-256859","tmdb-movie-1517061","tmdb-movie-1405599"])assert.ok(documentaryCandidateIds.has(id),id);
 for(const id of ['tmdb-movie-869200','tmdb-movie-1277407','tmdb-series-229181','tmdb-movie-413114'])assert.equal(documentaryCandidateIds.has(id),false,id);
 const films=[
  {id:6051019,name:"L'illa dels Bous",slug:'lilla-dels-bous',duration:'01:04:56:03',min:3600},
  {id:6316547,name:"L'il·lusionista",slug:'lillusionista',duration:'01:41:39:02',min:6000}
 ];
 for(const f of films){
  const u=base+f.slug+'/video/'+f.id+'/', a=asset(f.id,f.name,f.duration);
  const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,f.id,f.name,now,undefined,{minDurationSeconds:f.min});
  assert.equal(check(a),true);
  for(const bad of [{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,state:'DESP'},{...a,titol:f.name+' tràiler'},{...a,durada:'00:01:00:00'},{...a,id:f.id+1}])assert.equal(check(bad),false);
 }
});
test('L’hora de berenar permits one-minute complete short-format episodes and exact reviewed SX3 alias',()=>{
 const name="L'hora de berenar",id=65176,epId=6220308,slug='escola-sant-jordi-de-sant-vicenc-dels-horts-i-la-sinia-de-sant-antoni-de-calonge-capitol-141';
 const u=base+'hora-berenar/', ep=base+slug+'/video/'+epId+'/', canonical=ep.replace('/3cat/','/tv3/sx3/');
 const listing=page(u,[{nomPrograma:name},{programaId:id,tipologia:'DTY_VIDEO_MM',nombonic:slug,linkId:epId}],{id});
 assert.deepEqual(documentaryEpisode(listing,u,id,name),{url:ep,id:epId});
 assert.equal(documentaryEpisode(listing,u,id,'Altres obres'),null);
 const a=asset(epId,'Escola Sant Jordi de Sant Vicenç dels Horts i La Sínia de Sant Antoni de Calonge (capítol 141)','00:02:50:21',{programa:String(id)});
 const check=(v:unknown)=>documentaryVideoVerified(page(canonical,[v]),ep,epId,undefined,now,id,{minDurationSeconds:60,allowSx3Alias:true});
 assert.equal(check(a),true);
 assert.equal(check({...a,durada:'00:01:00:00'}),true);
 for(const bad of [{...a,programa:'1'},{...a,idiomes:[]},{...a,durada:'00:00:10:00'},{...a,state:'DESP'}])assert.equal(check(bad),false);
 assert.equal(documentaryVideoVerified(page(canonical,[a]),ep,epId,undefined,now,id),false);
});
