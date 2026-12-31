import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {RTVE_GLUPS,RTVE_GRAN_TONINO,rtveVerified,rtveSeriesEpisodeVerified,rtvePrimaryEpisode} from './catalog/rtve';

test('3Cat 961-980 validates exact full works and holds unavailable or duplicate editions',()=>{
  for(const id of ['tmdb-movie-1391237','tmdb-series-290996','tmdb-series-291201','tmdb-series-291209']) assert.ok(documentaryCandidateIds.has(id),id);
  for(const id of ['tmdb-movie-1405923','tmdb-series-320142','tmdb-series-288714','tmdb-series-271519']) assert.equal(documentaryCandidateIds.has(id),false,id);
  const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
  const url='https://www.3cat.cat/3cat/gitanos-catalans/video/4299350/';
  const asset={id:4299350,titol:'Gitanos catalans!',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:51:16:00',idiomes:[{id:'PU_CATALA'}]};
  assert.equal(documentaryVideoVerified(page(url,[asset]),url,4299350,asset.titol,new Date(),undefined,{minDurationSeconds:2900}),true);
  assert.equal(documentaryVideoVerified(page(url,[{...asset,state:'PUBNC'}]),url,4299350,asset.titol),false);
  assert.equal(documentaryVideoVerified(page(url,[{...asset,durada:'00:05:00:00'}]),url,4299350,asset.titol,new Date(),undefined,{minDurationSeconds:2900}),false);
  const programme='https://www.3cat.cat/3cat/grans-compositors/';
  const ep='https://www.3cat.cat/3cat/el-viatge-de-tarta-relena/video/6354040/';
  const p=page(programme,[{nomPrograma:'Grans compositors'},{programaId:71796,tipologia:'DTY_VIDEO_MM',nombonic:'el-viatge-de-tarta-relena',linkId:6354040}],{id:71796});
  assert.deepEqual(documentaryEpisode(p,programme,71796,'Grans compositors'),{url:ep,id:6354040});
  const short={...asset,id:6354040,titol:'El viatge de Tarta Relena',durada:'00:04:50:11',programa:'71796'};
  const canonical=ep.replace('/3cat/','/tv3/sx3/');
  assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6354040,undefined,new Date(),71796,{allowSx3Alias:true,minDurationSeconds:180}),true);
  assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6354040,undefined,new Date(),69976,{allowSx3Alias:true,minDurationSeconds:180}),false);
});

test('RTVE Glupss exact 1985 recording, not similarly titled theatre recording',()=>{
  const c=RTVE_GLUPS, url='https://www.rtve.es/play/videos/'+c.path, asset=c.assetId;
  const meta={'@type':'TVEpisode',name:c.name,datePublished:'1985-12-25',video:{name:c.name,duration:'PT1H39M53S',embedUrl:'https://www.rtve.es/drmn/embed/video/'+asset}};
  const html='<link rel="canonical" href="'+url+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset="'+asset+'" data-setup=\''+JSON.stringify({id:asset,idAsset:String(asset),isLive:false})+'\'></div><script type="application/ld+json">'+JSON.stringify(meta)+'</script>';
  assert.equal(rtveVerified(html,c),true);
  for(const variant of [html.replace('1985-12-25','1983-07-28'),html.replace('PT1H39M53S','PT1H23M21S'),html.replace('Catalán','Castellano')]) assert.equal(rtveVerified(variant,c),false);
});

test('RTVE Gran Tonino requires primary full Catalan episode',()=>{
  const c=RTVE_GRAN_TONINO, url='https://www.rtve.es/play/videos/'+c.path, ep=url+'especial-nadal/17372517/';
  const html='<link rel="canonical" href="'+url+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><section data-idprograma="'+c.programmeId+'"><a class="goto_media" href="'+ep+'">Mira-ho ara</a></section><script type="application/ld+json">'+JSON.stringify({'@type':'TVSeries',name:c.name,url,inLanguage:'ca'})+'</script>';
  const episode=rtvePrimaryEpisode(html,c.path);
  assert.deepEqual(episode,{url:ep,assetId:17372517});
  assert.equal(rtveVerified(html,c),true);
  const meta={'@type':'TVEpisode',name:'Especial Nadal',url:ep,partOfSeries:{'@type':'TVSeries',name:c.name,url,inLanguage:'ca'},video:{name:'Especial Nadal',duration:'PT48M',embedUrl:'https://www.rtve.es/drmn/embed/video/17372517'}};
  const video='<link rel="canonical" href="'+ep+'"><h1>Especial Nadal</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset="17372517" data-setup=\''+JSON.stringify({id:17372517,idAsset:'17372517',isLive:false})+'\'></div><script type="application/ld+json">'+JSON.stringify(meta)+'</script>';
  assert.equal(rtveSeriesEpisodeVerified(video,episode!,c),true);
  assert.equal(rtveSeriesEpisodeVerified(video.replace('Catalán','Castellano'),episode!,c),false);
  assert.equal(rtveSeriesEpisodeVerified(video.replace('PT48M','PT1M'),episode!,c),false);
});