import test from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
import {RTVE_TIETA,rtveVerified,rtvePrimaryEpisode,rtveSeriesEpisodeVerified} from './catalog/rtve';
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('new 3Cat sources require exact complete Catalan assets and explicit SX3 alias only',()=>{
 for(const id of ["tmdb-movie-522591","tmdb-series-291183","tmdb-series-303653","tmdb-series-66695","tmdb-series-283502","tmdb-movie-1369460"])assert.ok(documentaryCandidateIds.has(id));
 for(const id of ['tmdb-movie-1306266','tmdb-movie-1494160','tmdb-series-310087'])assert.ok(!documentaryCandidateIds.has(id));
 const films=[{"titleId":"tmdb-movie-522591","year":2017,"type":"movie","name":"Les mans d'Alícia","slug":"les-mans-dalicia","assetId":5698964,"minDurationSeconds":3500},{"titleId":"tmdb-movie-1369460","year":2005,"type":"movie","name":"Pel·lícula: Les Tres Bessones i l'enigma del Quixot","slug":"pellicula-les-tres-bessones-i-lenigma-del-quixot","assetId":5560903,"minDurationSeconds":4200,"allowSx3Alias":true}];
 for(const c of films){
  const u=base+c.slug+'/video/'+c.assetId+'/', canonical=c.allowSx3Alias?u.replace('/3cat/','/tv3/sx3/'):u;
  const a=asset(c.assetId,c.name,'01:14:09:24');
  const check=(v:unknown)=>documentaryVideoVerified(page(canonical,[v]),u,c.assetId,c.name,now,undefined,c);
  assert.equal(check(a),true);assert.equal(check({...a,state:'PUBNC'}),false);assert.equal(check({...a,idiomes:[{id:'PU_CASTELLA'}]}),false);assert.equal(check({...a,durada:'00:01:00:00'}),false);
 }
});
test('two Bessones editions have distinct exact programme and episode gates',()=>{
 const olds={id:120086660,slug:'les-tres-bessones-1995-2003',name:'Les Tres Bessones (1995-2003)',episode:5472091,episodeSlug:'lali-baba-i-els-40-lladres',duration:'00:24:00:20',minimum:1200};
 const fresh={id:77476,slug:'les-tres-bessones',name:'Les Tres Bessones',episode:6442531,episodeSlug:'t1xc1-el-desordre-de-contes',duration:'00:11:26:21',minimum:600};
 for(const c of [olds,fresh]){
  const other=c.id===olds.id?fresh:olds;
  const u=base+c.slug+'/', e=base+c.episodeSlug+'/video/'+c.episode+'/', canon=e.replace('/3cat/','/tv3/sx3/');
  const listing=page(u,[{nomPrograma:c.name},{programaId:c.id,tipologia:'DTY_VIDEO_MM',nombonic:c.episodeSlug,linkId:c.episode}],{id:c.id});
  assert.deepEqual(documentaryEpisode(listing,u,c.id,c.name),{url:e,id:c.episode});
  assert.equal(documentaryEpisode(listing,u,other.id,other.name),null);
  const a=asset(c.episode,'Synthetic episode',c.duration,{programa:String(c.id)}), opt={allowSx3Alias:true,minDurationSeconds:c.minimum};
  assert.equal(documentaryVideoVerified(page(canon,[a]),e,c.episode,undefined,now,c.id,opt),true);
  assert.equal(documentaryVideoVerified(page(canon,[a]),e,c.episode,undefined,now,other.id,opt),false);
  assert.equal(documentaryVideoVerified(page(canon,[a]),e,c.episode,undefined,now,c.id),false);
 }
});
test('short complete educational maths episodes require minimum duration and correct series',()=>{
 const cases=[{id:70016,ep:6277765,slug:'t1xc1-el-calcul-per-aproximacio',duration:'00:04:50:02',min:240,alias:false},{id:74656,ep:6363456,slug:'que-es-multiplicar',duration:'00:06:43:24',min:300,alias:true}];
 for(const c of cases){const u=base+c.slug+'/video/'+c.ep+'/', canonical=c.alias?u.replace('/3cat/','/tv3/sx3/'):u;const a=asset(c.ep,'Synthetic lesson',c.duration,{programa:String(c.id)});const check=(v:unknown)=>documentaryVideoVerified(page(canonical,[v]),u,c.ep,undefined,now,c.id,{minDurationSeconds:c.min,allowSx3Alias:c.alias});assert.equal(check(a),true);assert.equal(check({...a,durada:'00:01:00:00'}),false);}
});
test('Perseides exact Filmin subscription and CA audio',()=>{
 const c=FILMIN_CANDIDATES.find(x=>x.tmdbId===591778)!;assert.ok(c);
 const h=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+c.slug+'"><h1>'+c.title+'</h1><span itemprop="datePublished">'+c.year+'</span><a href="https://www.themoviedb.org/movie/'+c.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+c.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+c.directUrl+'">Web</a></li></ul></div>';
 assert.equal(goitaVerification(h('Àudio en català'),c,now.getTime()),'verified');
 assert.equal(goitaVerification(h('Subtítols en català'),c,now.getTime()),'negative');
 assert.equal(filminVerification('<link rel="canonical" href="'+c.directUrl+'"><title>'+c.directTitles[0]+'</title>',c),'verified');
});
test('RTVE Les nits programme and 1980 complete CA primary episode',()=>{
 const c=RTVE_TIETA,u='https://www.rtve.es/play/videos/'+c.path,e=u+'arxiu-tve-catalunya-les-nits-tieta-rosa-tieta-rosa-fica-aviat-llit/4625733/';
 const series={'@type':'TVSeries',name:c.name,url:u,inLanguage:'ca'};
 const h='<link rel="canonical" href="'+u+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idprograma="'+c.programmeId+'"></div><script type="application/ld+json">'+JSON.stringify(series)+'</script><a class="goto_media" href="'+e+'">Mira-ho ara</a>';
 assert.equal(rtveVerified(h,c),true);const ep=rtvePrimaryEpisode(h,c.path)!;assert.deepEqual(ep,{url:e,assetId:4625733});
 const x={'@type':'TVEpisode',name:'Synthetic episode',url:e,datePublished:'1980-05-07',partOfSeries:series,video:{name:'Synthetic episode',duration:'PT28M29S',embedUrl:'https://www.rtve.es/drmn/embed/video/4625733'}};
 const p='<link rel="canonical" href="'+e+'"><h1>'+x.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><script type="application/ld+json">'+JSON.stringify(x)+'</script><div data-idasset="4625733" data-setup=\'{ "id":4625733,"idAsset":4625733,"isLive":false }\'></div>';
 assert.equal(rtveSeriesEpisodeVerified(p,ep,c),true);assert.equal(rtveSeriesEpisodeVerified(p.replace('Catalán','Castellano'),ep,c),false);
});
