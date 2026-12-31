import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {RTVE_FITMES,RTVE_FONAMENTALS,rtveVerified,rtveSeriesEpisodeVerified,rtvePrimaryEpisode} from './catalog/rtve';

test('3Cat 901-920 validates exact short education programme and full documentary',()=>{
  const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
  assert.ok(documentaryCandidateIds.has('tmdb-series-301650'));
  assert.ok(documentaryCandidateIds.has('tmdb-movie-1285287'));
  const url='https://www.3cat.cat/3cat/forenses/video/4756911/';
  const asset={id:4756911,titol:'Forenses',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:55:06:04',idiomes:[{id:'PU_CATALA'}]};
  assert.equal(documentaryVideoVerified(page(url,[asset]),url,4756911,'Forenses',new Date(),undefined,{minDurationSeconds:3000}),true);
  assert.equal(documentaryVideoVerified(page(url,[{...asset,id:4761151}]),url,4756911,'Forenses'),false);
  assert.equal(documentaryVideoVerified(page(url,[{...asset,state:'PUBNC'}]),url,4756911,'Forenses'),false);
  const programme='https://www.3cat.cat/3cat/fisica-el-moviment/';
  const ep='https://www.3cat.cat/3cat/t1xc1-canvis-dunitats-de-velocitat/video/6351791/';
  const p=page(programme,[{nomPrograma:'Física. El moviment'},{programaId:72419,tipologia:'DTY_VIDEO_MM',nombonic:'t1xc1-canvis-dunitats-de-velocitat',linkId:6351791}],{id:72419});
  assert.deepEqual(documentaryEpisode(p,programme,72419,'Física. El moviment'),{url:ep,id:6351791});
  const short={...asset,id:6351791,titol:"Canvis d'unitats de velocitat",durada:'00:05:28:21',programa:'72419'};
  assert.equal(documentaryVideoVerified(page(ep,[short]),ep,6351791,undefined,new Date(),72419,{minDurationSeconds:120}),true);
  assert.equal(documentaryVideoVerified(page(ep,[{...short,durada:'00:00:30:00'}]),ep,6351791,undefined,new Date(),72419,{minDurationSeconds:120}),false);
});

test('RTVE 901-920 requires full primary episode and explicit audio for FitMés and Fonamentals',()=>{
  for(const [c,slug,assetId,title] of [
    [RTVE_FITMES,'tabata-hiit-cesc-escola-jordi-cruz',6767974,'Cesc Escolà i Jordi Cruz fan una rutina de TABATA HIIT'],
    [RTVE_FONAMENTALS,'biblioteques',17116473,'Biblioteques']
  ] as const){
    const url='https://www.rtve.es/play/videos/'+c.path, ep=url+slug+'/'+assetId+'/';
    const html='<link rel="canonical" href="'+url+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><section data-idprograma="'+c.programmeId+'"><a class="goto_media" href="'+ep+'">Mira-ho ara</a></section><script type="application/ld+json">'+JSON.stringify({'@type':'TVSeries',name:c.name,url,inLanguage:'ca'})+'</script>';
    const episode=rtvePrimaryEpisode(html,c.path);
    assert.deepEqual(episode,{url:ep,assetId});
    assert.equal(rtveVerified(html,c),true);
    assert.equal(rtveVerified(html.replace('Catalán','Castellano'),c),false);
    const meta={'@type':'TVEpisode',name:title,url:ep,partOfSeries:{'@type':'TVSeries',name:c.name,url,inLanguage:'ca'},video:{name:title,duration:'PT29M17S',embedUrl:'https://www.rtve.es/drmn/embed/video/'+assetId}};
    const video='<link rel="canonical" href="'+ep+'"><h1>'+title+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset="'+assetId+'" data-setup=\''+JSON.stringify({id:assetId,idAsset:String(assetId),isLive:false})+'\'></div><script type="application/ld+json">'+JSON.stringify(meta)+'</script>';
    assert.equal(rtveSeriesEpisodeVerified(video,episode!,c),true);
    assert.equal(rtveSeriesEpisodeVerified(video.replace('Catalán','Castellano'),episode!,c),false);
    assert.equal(rtveSeriesEpisodeVerified(video.replace('PT29M17S','PT1M'),episode!,c),false);
  }
});