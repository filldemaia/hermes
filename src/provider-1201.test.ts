import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';
import {RTVE_1201} from './catalog/rtve';
test('1201-1220 exact candidates reject expired title and same-name short',()=>{
 for(const c of [{"titleId":"tmdb-movie-1317593","year":2024,"type":"movie","name":"La banda del pati","slug":"la-banda-del-pati","assetId":6292999,"minDurationSeconds":3900},{"titleId":"tmdb-movie-1728052","year":2015,"type":"movie","name":"La Barceloneta, retrat d'un barri","slug":"barceloneta-retrat-dun-barri","assetId":5532346,"minDurationSeconds":3600},{"titleId":"tmdb-movie-1077588","year":2019,"type":"movie","name":"La Bressola. 40 anys d'immersió a la Catalunya Nord","slug":"la-bressola-40-anys-dimmersio-a-la-catalunya-nord","assetId":5857352,"minDurationSeconds":3700},{"titleId":"tmdb-series-339241","year":2026,"type":"series","name":"La bugaderia","slug":"la-bugaderia","assetId":77116,"minDurationSeconds":2400},{"titleId":"tmdb-series-305278","year":2025,"type":"series","name":"La cabra","slug":"la-cabra","assetId":74816,"minDurationSeconds":1200},{"titleId":"tmdb-movie-1800693","year":2026,"type":"movie","name":"La cadira buida","slug":"la-cadira-buida","assetId":6430672,"minDurationSeconds":2900},{"titleId":"tmdb-movie-835937","year":2021,"type":"movie","name":"La capsa vermella. La guerra infinita d'Antoni Campañà","slug":"la-capsa-vermella-la-guerra-infinita-dantoni-campana","assetId":6103558,"minDurationSeconds":3300}]){
  assert.ok(documentaryCandidateIds.has(c.titleId));
  if(c.type==='series') continue;
  const url='https://www.3cat.cat/3cat/'+c.slug+'/video/'+c.assetId+'/';
  const page=(layout:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout}}})+'</script>';
  const asset={id:c.assetId,titol:c.name,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'01:30:00:00',idiomes:[{id:'PU_CATALA'}]};
  assert.equal(documentaryVideoVerified(page([asset]),url,c.assetId,c.name,new Date(),undefined,{minDurationSeconds:c.minDurationSeconds}),true);
  assert.equal(documentaryVideoVerified(page([{...asset,state:'DESP'}]),url,c.assetId,c.name),false);
  assert.equal(documentaryVideoVerified(page([{...asset,idiomes:[{id:'PU_CASTELLA'}]}]),url,c.assetId,c.name),false);
 }
 for(const id of ['tmdb-movie-847532','tmdb-movie-1658454','tmdb-movie-1614724']) assert.equal(documentaryCandidateIds.has(id),false);
 assert.deepEqual(RTVE_1201.map(c=>c.titleId),['tmdb-movie-1800693','tmdb-movie-1809869']);
 assert.ok(RTVE_1201.every(c=>c.requireCanonical&&c.expectedDateYear===2026&&c.minDurationSeconds!>=2700));
});
