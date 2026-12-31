import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';

const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('3Cat audit 1041-1060 admits four exact films and excludes other unsupported titles',()=>{
 for(const id of ["tmdb-series-281472","tmdb-series-295349","tmdb-movie-1269548","tmdb-series-285661","tmdb-series-321648","tmdb-movie-1492450","tmdb-movie-1491432","tmdb-movie-1416739","tmdb-series-270877"])assert.ok(documentaryCandidateIds.has(id),id);
 for(const id of ['tmdb-series-290047','tmdb-movie-1728046','tmdb-movie-822023','tmdb-movie-1435004'])assert.equal(documentaryCandidateIds.has(id),false,id);
 const films=[
  {id:6307692,name:'In memoriam Biel',slug:'in-memoriam-biel',duration:'01:08:28:00',expiry:'15/01/2034 23:59:59',min:3900},
  {id:3385990,name:'Infància en risc',slug:'infancia-en-risc',duration:'01:00:27:12',expiry:'17/02/2111 23:59:59',min:3500},
  {id:6344498,name:'Infància sobreexposada',slug:'infancia-sobreexposada',duration:'00:59:59:05',expiry:'',min:3500},
  {id:6319194,name:'Infiltrats',slug:'infiltrats',duration:'00:58:21:04',expiry:'',min:3300}
 ];
 for(const f of films){
  const u=base+f.slug+'/video/'+f.id+'/', a=asset(f.id,f.name,f.duration,{dataCaducitat:f.expiry,endPubDate:f.expiry});
  const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,f.id,f.name,now,undefined,{minDurationSeconds:f.min});
  assert.equal(check(a),true);
  for(const bad of [{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,state:'DESP'},{...a,titol:f.name+' tràiler'},{...a,durada:'00:01:00:00'},{...a,id:f.id+1}])assert.equal(check(bad),false);
 }
});
test('3Cat audit requires exact programme and full episode, handles reviewed InfoK SX3 canonical only',()=>{
 const series=[
 {id:56796,name:'Il·luminats',slug:'illuminats',ep:6320100,epSlug:'t4xc3-marina-garces',epName:'T4xC6 - Marina Garcés',duration:'00:38:42:04',min:2100,alias:false},
 {id:73916,name:'In College',slug:'in-college',ep:6346134,epSlug:'t1xc1-doxford-a-boston',epName:"T1xC1 - D'Oxford a Boston",duration:'00:27:45:03',min:1500,alias:false},
 {id:65016,name:'Incidents',slug:'incidents',ep:6173545,epSlug:'snegovik-companyia-la-calorica',epName:'T1xC1 - Snegovik - Companyia La Calòrica',duration:'00:42:14:17',min:2400,alias:false},
 {id:77256,name:'Increïble, però fals',slug:'increible-pero-fals',ep:6433449,epSlug:'t1xc1-la-magia',epName:'T1xC1 - La màgia',duration:'00:19:50:00',min:900,alias:false},
 {id:135529974,name:'InfoK',slug:'infok',ep:6443819,epSlug:'lespirit-de-nadal',epName:"L'esperit de Nadal",duration:'00:18:06:11',min:900,alias:true}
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
