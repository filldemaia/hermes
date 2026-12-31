import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';
import {caixaVideoVerified} from './catalog/caixaforum';

const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout}}})+'</script>';
test('3Cat 981-1000 exact full documentaries only',()=>{
  for(const id of ['tmdb-movie-1356332','tmdb-movie-530637'])assert.ok(documentaryCandidateIds.has(id));
  for(const id of ['tmdb-movie-814778','tmdb-movie-1740856','tmdb-movie-1548336'])assert.equal(documentaryCandidateIds.has(id),false);
  for(const f of [
    {id:6303077,name:'Grisú, la tragèdia de Fígols',slug:'grisu-la-tragedia-de-figols',duration:'01:02:56:12',min:3600},
    {id:5770892,name:'Hackers 1-O',slug:'hackers-1-o',duration:'00:33:54:11',min:1800}
  ]){
    const u=base+f.slug+'/video/'+f.id+'/', a={id:f.id,titol:f.name,durada:f.duration,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}]};
    const check=(v:unknown)=>documentaryVideoVerified(page(u,[v]),u,f.id,f.name,now,undefined,{minDurationSeconds:f.min});
    assert.equal(check(a),true);
    for(const bad of [{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,state:'DESP'},{...a,titol:f.name+' tràiler'},{...a,durada:'00:01:00:00'},{...a,id:f.id+1}])assert.equal(check(bad),false);
  }
});
test('CaixaForum Habitaré exact identity, Catalan audio, active CTA and 2026 edition',()=>{
  const v={slug:'habitare-els-nostres-noms',asset:'6405862204112',name:'Habitaré els nostres noms',year:2026,minutes:31};
  const page='<link rel="canonical" href="https://caixaforumplus.org/v/habitare-els-nostres-noms"><button class="p-capsule__start-watch u-button">Empezar a ver</button><button data-share-action="share_video" data-share-id="6405862204112" data-share-name="Habitaré els nostres noms">Share</button><div class="p-capsule__duration">Duración: 31min</div><div class="p-capsule__audioValues"><div class="p-capsule__audioValue">Catalán</div><div class="p-capsule__audioValue">Español</div></div><div class="p-capsule__synopsis-content">España, 2026</div>';
  assert.equal(caixaVideoVerified(page,v),true);
  for(const bad of [page.replace('Catalán','Francés'),page.replace('6405862204112','1234'),page.replace('Empezar a ver','Ver tráiler'),page.replace('España, 2026','España, 2025'),page.replace('31min','2min')])assert.equal(caixaVideoVerified(bad,v),false);
});
