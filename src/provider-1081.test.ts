import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,filminVerification} from './catalog/filmin';
import {JE_SUIS_UN_ANGE,caixaSeriesVerified,caixaVideoVerified} from './catalog/caixaforum';

test('3Cat 1081-1100 exact titles and no duplicated or partial editions',()=>{
  for(const id of ['tmdb-series-305770','tmdb-series-246883','tmdb-movie-1677606','tmdb-movie-1490119','tmdb-series-279315']) assert.ok(documentaryCandidateIds.has(id),id);
  for(const id of ['tmdb-movie-1687830','tmdb-movie-164527','tmdb-movie-1605444']) assert.equal(documentaryCandidateIds.has(id),false,id);
  const url='https://www.3cat.cat/3cat/jordi-i-nil-la-conversa-infinita/video/6403546/';
  const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
  const asset={id:6403546,titol:'Jordi i Nil, la conversa infinita',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:57:38:22',idiomes:[{id:'PU_CATALA'}]};
  assert.equal(documentaryVideoVerified(page(url,[asset]),url,6403546,asset.titol,new Date(),undefined,{minDurationSeconds:3300}),true);
  assert.equal(documentaryVideoVerified(page(url,[{...asset,state:'PUBNC'}]),url,6403546,asset.titol),false);
  assert.equal(documentaryVideoVerified(page(url,[{...asset,durada:'00:05:00:00'}]),url,6403546,asset.titol,new Date(),undefined,{minDurationSeconds:3300}),false);
  const programme='https://www.3cat.cat/3cat/jugada-mestra/';
  const ep='https://www.3cat.cat/3cat/jugada-mestra-berto-romero/video/6085951/';
  const p=page(programme,[{nomPrograma:'Jugada mestra'},{programaId:61596,tipologia:'DTY_VIDEO_MM',nombonic:'jugada-mestra-berto-romero',linkId:6085951}],{id:61596});
  assert.deepEqual(documentaryEpisode(p,programme,61596,'Jugada mestra'),{url:ep,id:6085951});
});

test('Filmin direct exact title aliases and identifier candidates',()=>{
  for(const id of [518492,882379]){
    const c=FILMIN_CANDIDATES.find(x=>x.tmdbId===id);
    assert.ok(c);
    const html='<link rel="canonical" href="'+c.directUrl+'"><title>'+c.directTitles[0]+'</title>';
    assert.equal(filminVerification(html,c),'verified');
    assert.notEqual(filminVerification(html.replace(c.directUrl,'https://www.filmin.cat/pelicula/altre'),c),'verified');
  }
});

test('Je suis un ange full documentary collection requires all four exact episode links',()=>{
  const c=JE_SUIS_UN_ANGE;
  const html='<link rel="canonical" href="https://caixaforumplus.org/c/'+c.slug+'"><button class="p-collection__start-watch">Empezar a ver</button><button data-share-action="share_collection" data-share-id="'+c.asset+'" data-share-name="'+c.name+'"></button>'+c.episodes.map(e=>'<a href="/v/'+e.slug+'">Episode</a>').join('');
  assert.equal(caixaSeriesVerified(html,c),true);
  assert.equal(caixaSeriesVerified(html.replace(c.episodes[0].slug,'other'),c),false);
  for(const v of c.episodes){
    const p='<link rel="canonical" href="https://caixaforumplus.org/v/'+v.slug+'"><button class="p-capsule__start-watch">Empezar a ver</button><button data-share-action="share_video" data-share-id="'+v.asset+'" data-share-name="'+v.name+'"></button><div class="p-capsule__audioValues"><div class="p-capsule__audioValue">Español</div><div class="p-capsule__audioValue">Catalán</div><div class="p-capsule__audioValue">Francés</div></div><div class="p-capsule__duration">Duración: '+v.minutes+'min</div><div class="p-capsule__synopsis-content">España, 2024</div>';
    assert.equal(caixaVideoVerified(p,v),true);
    assert.equal(caixaVideoVerified(p.replace('Catalán','Alemán'),v),false);
  }
});