import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';

test('3Cat 1141-1160 exact original Catalan documentaries, reject year-mismatched Estelada',()=>{
  const rows=[{"titleId":"tmdb-movie-1310133","year":2023,"type":"movie","name":"L'espill","slug":"lespill","assetId":6278807,"minDurationSeconds":5100},{"titleId":"tmdb-movie-435248","year":2014,"type":"movie","name":"L'estelada de Verdun","slug":"lestelada-de-verdun","assetId":5232331,"minDurationSeconds":5200},{"titleId":"tmdb-movie-1005855","year":2022,"type":"movie","name":"L'eternitat","slug":"leternitat","assetId":6157014,"minDurationSeconds":4100}];
  for(const c of rows){
    assert.ok(documentaryCandidateIds.has(c.titleId));
    const url='https://www.3cat.cat/3cat/'+c.slug+'/video/'+c.assetId+'/';
    const page=(layout:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout}}})+'</script>';
    const asset={id:c.assetId,titol:c.name,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'01:30:00:00',idiomes:[{id:'PU_CATALA'}]};
    assert.equal(documentaryVideoVerified(page([asset]),url,c.assetId,c.name,new Date(),undefined,{minDurationSeconds:c.minDurationSeconds}),true);
    assert.equal(documentaryVideoVerified(page([{...asset,state:'PUBNC'}]),url,c.assetId,c.name),false);
    assert.equal(documentaryVideoVerified(page([{...asset,idiomes:[{id:'PU_CASTELLA'}]}]),url,c.assetId,c.name),false);
    assert.equal(documentaryVideoVerified(page([{...asset,durada:'00:05:00:00'}]),url,c.assetId,c.name,new Date(),undefined,{minDurationSeconds:c.minDurationSeconds}),false);
  }
  assert.equal(documentaryCandidateIds.has('tmdb-movie-660165'),false);
});
