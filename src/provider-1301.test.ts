import test from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
test('exact 3Cat full film catalogue identity and current Catalan asset',()=>{
 for(const c of [{"titleId":"tmdb-movie-1715762","year":2011,"type":"movie","name":"La mirada de l'Anna","slug":"la-mirada-de-lanna","assetId":6331119,"minDurationSeconds":3200},{"titleId":"tmdb-movie-724112","year":2020,"type":"movie","name":"La nova escola","slug":"la-nova-escola-llargmetratge","assetId":6140004,"minDurationSeconds":5000}]){
  assert.ok(documentaryCandidateIds.has(c.titleId));
  const u='https://www.3cat.cat/3cat/'+c.slug+'/video/'+c.assetId+'/';
  const a={id:c.assetId,titol:c.name,state:'PUB',tipologia:'DTY_VIDEO_MM',directe:false,video:'synthetic-metadata-only',durada:'01:25:11:03',idiomes:[{id:'PU_CATALA'}]};
  const check=(v:unknown)=>documentaryVideoVerified('<link rel="canonical" href="'+u+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout:[v]}}})+'</script>',u,c.assetId,c.name,new Date(),undefined,c);
  assert.equal(check(a),true);
  assert.equal(check({...a,state:'PUBNC'}),false);
  assert.equal(check({...a,idiomes:[{id:'PU_CASTELLA'}]}),false);
  assert.equal(check({...a,durada:'00:01:00:00'}),false);
 }
 assert.equal(documentaryCandidateIds.has('tmdb-movie-1277304'),false);
 assert.equal(documentaryCandidateIds.has('tmdb-series-261166'),false);
});
test('four Filmin candidates require current exact TMDb Catalan audio subscription and canonical direct title',()=>{
 for(const id of [597318,765979,1418407,724112]){
  const c=FILMIN_CANDIDATES.find(x=>x.tmdbId===id)!;assert.ok(c);
  const html=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+c.slug+'"><h1>'+c.title+'</h1><span itemprop="datePublished">'+c.year+'</span><a href="https://www.themoviedb.org/movie/'+c.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+c.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+c.directUrl+'">Web</a></li></ul></div>';
  const now=Date.parse('2026-12-31T12:00:00+01:00');
  assert.equal(goitaVerification(html('Àudio en català'),c,now),'verified');
  assert.equal(goitaVerification(html('Subtítols en català'),c,now),'negative');
  assert.equal(goitaVerification(html('Àudio en català').replace('movie/'+id,'movie/1'),c,now),'unrecognized');
  const direct='<link rel="canonical" href="'+c.directUrl+'"><title>'+c.directTitles[0]+'</title>';
  assert.equal(filminVerification(direct,c),'verified');
  assert.equal(filminVerification(direct+'<p>No disponible</p>',c),'negative');
 }
 assert.ok(!FILMIN_CANDIDATES.some(x=>x.tmdbId===1167683));
});
