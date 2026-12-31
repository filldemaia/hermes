import assert from 'node:assert/strict';
import test from 'node:test';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {RTVE_1121,rtveVerified,rtveSeriesEpisodeVerified,rtvePrimaryEpisode} from './catalog/rtve';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
test('1121-1140 exact 3Cat full productions and episode identities',()=>{
 for(const id of ['tmdb-movie-1405911','tmdb-series-297543','tmdb-series-256540','tmdb-movie-1403965','tmdb-movie-282999'])assert.ok(documentaryCandidateIds.has(id),id);
 const url='https://www.3cat.cat/3cat/t1xc1-lalegria-que-passa/video/6272631/';
 const v={id:6272631,titol:"L'alegria que passa",tipologia:'DTY_VIDEO_MM',state:'PUB',video:'placeholder',durada:'01:38:26:14',idiomes:[{id:'PU_CATALA'}],endPubDate:'29/03/2029 23:59:59'};
 assert.equal(documentaryVideoVerified(page(url,[v]),url,6272631,v.titol,new Date('2026-12-31'),undefined,{minDurationSeconds:5700}),true);
 assert.equal(documentaryVideoVerified(page(url,[{...v,state:'PUBNC'}]),url,6272631,v.titol),false);
 const pUrl='https://www.3cat.cat/3cat/au-pair/',eUrl='https://www.3cat.cat/3cat/t3xc5-un-dia-de-festes-euforiques/video/6236886/';
 const listing=[{nomPrograma:"L'au pair",programaId:63116,tipologia:'DTY_VIDEO_MM',linkId:6236886,nombonic:'t3xc5-un-dia-de-festes-euforiques'}];
 assert.deepEqual(documentaryEpisode(page(pUrl,listing,{id:63116}),pUrl,63116,"L'au pair"),{id:6236886,url:eUrl});
 const ep={...v,id:6236886,programa:63116,titol:'T3xC5 - Un dia de festes eufòriques',durada:'00:48:40:17'};
 assert.equal(documentaryVideoVerified(page(eUrl,[ep]),eUrl,6236886,undefined,new Date(),63116,{minDurationSeconds:2400}),true);
 assert.equal(documentaryVideoVerified(page(eUrl,[ep]),eUrl,6236886,undefined,new Date(),70416,{minDurationSeconds:2400}),false);
});
test('exact five Filmin candidates each require exact original title, ID, audio, active expiry and direct canonical',()=>{
 for(const id of [1297385,1033478,1320471,447263,282999]){
  const f=FILMIN_CANDIDATES.find(x=>x.tmdbId===id)!;assert.ok(f);
  const html=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+id+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:00"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 30 de juny de 2027</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
  assert.equal(goitaVerification(html('Àudio en català'),f,Date.parse('2026-12-31T12:00:00+01:00')),'verified',String(id));
  assert.equal(goitaVerification(html('Subtítols en català'),f,Date.parse('2026-12-31T12:00:00+01:00')),'negative',String(id));
  assert.equal(filminVerification('<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>',f),'verified',String(id));
 }
});
test('RTVE pinned canonical alias cannot replace exact primary episode identity, programme, language or asset',()=>{
 const base='https://www.rtve.es/play/videos/';
 for(const c of RTVE_1121){
  const u=base+c.path,e={url:u+'episode/123456/',assetId:123456};
  const canon=base+c.episodeCanonicalPath+'episode/123456/';
  const series={'@type':'TVSeries',name:c.name,url:u,inLanguage:'ca'};
  const json=(x:unknown)=>'<script type="application/ld+json">'+JSON.stringify(x)+'</script>';
  const h='<link rel="canonical" href="'+u+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idprograma="'+c.programmeId+'"></div>'+json(series)+'<a class="goto_media" href="'+e.url+'">Mira-ho ara</a>';
  assert.equal(rtveVerified(h,c),true);assert.deepEqual(rtvePrimaryEpisode(h,c.path),e);
  const x={'@type':'TVEpisode',name:'Episodi',url:e.url,partOfSeries:series,video:{name:'Episodi',duration:'PT1H30M',embedUrl:'https://www.rtve.es/drmn/embed/video/123456'}};
  const ep='<link rel="canonical" href="'+canon+'"><h1>Episodi</h1><dt>Idiomes</dt><dd>Catalán</dd>'+json(x)+'<div data-idasset="123456" data-setup=\'{"id":123456,"idAsset":123456,"isLive":false}\'></div>';
  assert.equal(rtveSeriesEpisodeVerified(ep,e,c),true);
  assert.equal(rtveSeriesEpisodeVerified(ep.replace(canon,base+'wrong/episode/123456/'),e,c),false);
  assert.equal(rtveSeriesEpisodeVerified(ep.replace('<dd>Catalán</dd>','<dd>Castellano</dd>'),e,c),false);
  assert.equal(rtveSeriesEpisodeVerified(ep.replace(canon,canon.replace('123456','123457')),e,c),false);
  assert.equal(rtveSeriesEpisodeVerified(ep,e,{...c,episodeCanonicalPath:undefined}),false);
 }
});
