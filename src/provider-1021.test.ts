import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';
import {RTVE_I_ARA_QUE,rtveVerified,rtveSeriesEpisodeVerified,rtvePrimaryEpisode} from './catalog/rtve';
import {FILMIN_CANDIDATES,filminVerification} from './catalog/filmin';

test('3Cat 1021-1040 exact original Catalan documentary editions',()=>{
  for(const id of ['tmdb-movie-1887189','tmdb-movie-612859']) assert.ok(documentaryCandidateIds.has(id),id);
  assert.equal(documentaryCandidateIds.has('tmdb-movie-211084'),false);
  for(const [id,title,slug,duration,min] of [
    [6441803,'Hospital de campanya. Una ciutat al cor de Barcelona','hospital-de-campanya-una-ciutat-al-cor-de-barcelona','00:47:13:02',2700],
    [6195616,"Idrissa, crònica d'una mort qualsevol",'idrissa-cronica-duna-mort-qualsevol','01:33:50:00',5400]
  ] as const){
    const url='https://www.3cat.cat/3cat/'+slug+'/video/'+id+'/';
    const page=(layout:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout}}})+'</script>';
    const asset={id,titol:title,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:duration,idiomes:[{id:'PU_CATALA'}]};
    assert.equal(documentaryVideoVerified(page([asset]),url,id,title,new Date(),undefined,{minDurationSeconds:min}),true);
    assert.equal(documentaryVideoVerified(page([{...asset,state:'PUBNC'}]),url,id,title),false);
    assert.equal(documentaryVideoVerified(page([{...asset,durada:'00:05:00:00'}]),url,id,title,new Date(),undefined,{minDurationSeconds:min}),false);
  }
});

test('RTVE I ara què? verifies full Catalan special, not promo or Spanish primary',()=>{
  const c=RTVE_I_ARA_QUE, url='https://www.rtve.es/play/videos/'+c.path, ep=url+'millors-moments-primera-temporada-silvia-abril/17115651/';
  const html='<link rel="canonical" href="'+url+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><section data-idprograma="'+c.programmeId+'"><a class="goto_media" href="'+ep+'">Mira-ho ara</a></section><script type="application/ld+json">'+JSON.stringify({'@type':'TVSeries',name:c.name,url,inLanguage:'ca'})+'</script>';
  const episode=rtvePrimaryEpisode(html,c.path);
  assert.deepEqual(episode,{url:ep,assetId:17115651});
  assert.equal(rtveVerified(html,c),true);
  assert.equal(rtveVerified(html.replace('Catalán','Castellano'),c),false);
  const title='Els millors moments de la primera temporada';
  const meta={'@type':'TVEpisode',name:title,url:ep,partOfSeries:{'@type':'TVSeries',name:c.name,url,inLanguage:'ca'},video:{name:title,duration:'PT45M19S',embedUrl:'https://www.rtve.es/drmn/embed/video/17115651'}};
  const video='<link rel="canonical" href="'+ep+'"><h1>'+title+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset="17115651" data-setup=\''+JSON.stringify({id:17115651,idAsset:'17115651',isLive:false})+'\'></div><script type="application/ld+json">'+JSON.stringify(meta)+'</script>';
  assert.equal(rtveSeriesEpisodeVerified(video,episode!,c),true);
  assert.equal(rtveSeriesEpisodeVerified(video.replace('Catalán','Castellano'),episode!,c),false);
  assert.equal(rtveSeriesEpisodeVerified(video.replace('PT45M19S','PT1M'),episode!,c),false);
});

test('Honor de cavalleria exact Filmin source candidate',()=>{
  const c=FILMIN_CANDIDATES.find(x=>x.tmdbId===85461);
  assert.ok(c);
  assert.equal(c.year,2006);
  assert.equal(c.directUrl,'https://www.filmin.cat/pelicula/honor-de-cavalleria');
  const html='<link rel="canonical" href="'+c.directUrl+'"><title>Honor de cavalleria, veure ara a Filmincat</title>';
  assert.equal(filminVerification(html,c),'verified');
  assert.notEqual(filminVerification(html.replace('honor-de-cavalleria','una-altra-cosa'),c),'verified');
});