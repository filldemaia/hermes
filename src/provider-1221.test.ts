import {test} from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import {documentaryCandidateIds,documentaryVideoVerified} from './catalog/threecat-doc';
import {RTVE_CLAROR,rtveVerified,rtvePrimaryEpisode,rtveSeriesEpisodeVerified} from './catalog/rtve';
import {CAIXA_CIENCIA,caixaVideoVerified,caixaSeriesVerified} from './catalog/caixaforum';
import {CCCB_CIUTAT,cccbVideoVerified} from './catalog/cccb';
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,rest:string)=>'<link rel="canonical" href="'+url+'">'+rest;
const ld=(o:object)=>'<script type="application/ld+json">'+JSON.stringify(o)+'</script>';
test('Five exact 3Cat films require full original Catalan active assets',()=>{
 for(const id of ['tmdb-movie-1468874','tmdb-movie-1619786','tmdb-movie-1426967','tmdb-movie-1052841','tmdb-movie-1328780'])assert.ok(documentaryCandidateIds.has(id));
 for(const id of ['tmdb-movie-1123680','tmdb-movie-1879984','tmdb-movie-773650'])assert.equal(documentaryCandidateIds.has(id),false);
 const films=[
 [6336106,'La casa negra','la-casa-negra','00:58:15:18',3300],
 [6379791,'La ciutat del mar','la-ciutat-del-mar','00:57:59:00',3300],
 [5663250,'La ciutat dels turistes','la-ciutat-dels-turistes','01:02:30:00',3600],
 [6283548,'La cuina dels homes','la-cuina-dels-homes','01:35:55:24',5500],
 [6215041,'La diva i la vida. Begoña Alberdi','la-diva-i-la-vida-begona-alberdi','01:17:26:10',4500]
 ] as const;
 for(const [id,titol,slug,durada,min] of films){
  const u=base+slug+'/video/'+id+'/',a={id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}]};
  const check=(v:unknown)=>documentaryVideoVerified(page(u,'<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout:[v]}}})+'</script>'),u,id,titol,now,undefined,{minDurationSeconds:min});
  assert.equal(check(a),true);
  for(const bad of [{...a,idiomes:[{id:'PU_CASTELLA'}]},{...a,dataCaducitat:'30/12/2026 23:59:59'},{...a,state:'PUBNC'},{...a,titol:titol+' tràiler'},{...a,durada:'00:01:00:00'},{...a,id:id+1}])assert.equal(check(bad),false);
 }
});
test('RTVE La claror daurada verifies exact series and playable full Catalan episode',()=>{
 const u='https://www.rtve.es/play/videos/'+RTVE_CLAROR.path,name=RTVE_CLAROR.name,epUrl=u+'arxiu-tve-catalunya-claror-daurada-balneari-poc-repos/5723936/',id=5723936,epName='Capítol 1 - Un balneari de poc repòs';
 const v=page(u,'<h1><strong>'+name+'</strong></h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idprograma=133110></div><a class="goto_media" href="'+epUrl+'">Mira-ho ara</a>'+ld({'@type':'TVSeries',name,url:u,inLanguage:'ca'}));
 const ep=rtvePrimaryEpisode(v,RTVE_CLAROR.path)!;
 assert.equal(rtveVerified(v,RTVE_CLAROR,now.getTime()),true);assert.equal(ep.assetId,id);
 const ev=page(epUrl,'<h1>'+epName+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset=5723936 data-setup=\'{"id":5723936,"idAsset":"5723936","isLive":false}\'></div>'+ld({'@type':'TVEpisode',name:epName,url:epUrl,partOfSeries:{'@type':'TVSeries',name,url:u,inLanguage:'ca'},expires:'2255-01-01',datePublished:'1989-01-19',video:{name:epName,duration:'PT25M20S',embedUrl:'https://www.rtve.es/drmn/embed/video/'+id}}));
 assert.equal(rtveSeriesEpisodeVerified(ev,ep,RTVE_CLAROR,now.getTime()),true);
 for(const bad of [ev.replace('Catalán','Castellano'),ev.replace('"inLanguage":"ca"','"inLanguage":"es"'),ev.replace('PT25M20S','PT1M'),ev.replace('2255-01-01','2020-01-01'),ev.replace('"idAsset":"5723936"','"idAsset":"1"')])assert.equal(rtveSeriesEpisodeVerified(bad,ep,RTVE_CLAROR,now.getTime()),false);
});
test('CCCB mixed original Catalan/Castilian requires exact 2022 film and exact iframe metadata',()=>{
 const c=CCCB_CIUTAT,p=page(c.url,'<h1>La ciutat a la vora</h1><p>La ciutat a la vora / Espanya / 2022 / 52\'26" / súper-8 /HD / Versió original català i castellà, VOSE i VOSA</p><select class="js-video-select d-block" name="video-lang-select" id="video-lang-select" aria-hidden="true"><option value="'+c.iframe+'">VO Català, Castellà SUB Català, Anglès</option></select><div class="featured-video-card-video"><div class="video-container" aria-hidden="true"><iframe src="'+c.iframe+'" allowfullscreen></iframe></div></div>');
 assert.equal(cccbVideoVerified(p,c.url,c),true);
 for(const bad of [p.replace('2022','2021'),p.replace('52\'26','12\'26'),p.replace('VO Català, Castellà','VO Castellà'),p.replace('Versió original català i castellà','Versió original castellà'),p.replace('allowfullscreen',''),p.replace(c.iframe,'https://player.vimeo.com/video/1')])assert.equal(cccbVideoVerified(bad,c.url,c),false);
 const db=new Database(':memory:');try{dbq.initSchema(db);for(const n of [1123680,1123681])dbq.upsertCatalogTitle(db,{tmdbId:n,type:'movie',originalTitle:c.title,catalanTitle:c.title,year:c.year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1123681',provider:'cccb',kind:'free',url:c.url});assert.equal(dbq.sourceStats(db).cccb,undefined);
 dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'cccb',kind:'free',url:c.url});assert.equal(dbq.sourceStats(db).cccb,1);
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='cccb'").run();assert.equal(dbq.sourceStats(db).cccb,undefined);
 }finally{db.close();}
});
test('CaixaForum+ exact 2026 MNAC institutional credit, six full Catalan episodes, and 2023 film',()=>{
 const s=CAIXA_CIENCIA,p=page('https://caixaforumplus.org/c/'+s.slug,'<button class="p-collection__start-watch">Empezar a ver</button><button data-share-action="share_collection" data-share-id="'+s.asset+'" data-share-name="La ciència de l&#39;art">Share</button><div class="p-collection__synopsis-content">Museu Nacional d&#39;Art de Catalunya, 2026</div>'+s.episodes.map(e=>'<a href="/v/'+e.slug+'">Episode</a>').join(''));
 assert.equal(caixaSeriesVerified(p,s),true);assert.equal(caixaSeriesVerified(p.replace('2026','2025'),s),false);assert.equal(caixaSeriesVerified(p.replace(s.episodes[5].slug,'other'),s),false);
 for(const v of [...s.episodes,{slug:'la-ciutat-del-mar',asset:'6396663398112',name:'La ciutat del mar',year:2023,minutes:57,creditedYear:undefined}]){
  const credit=v.creditedYear||'España, '+v.year,a=page('https://caixaforumplus.org/v/'+v.slug,'<button class="p-capsule__start-watch">Empezar a ver</button><button data-share-action="share_video" data-share-id="'+v.asset+'" data-share-name="'+v.name+'">Share</button><div class="p-capsule__duration">Duración: '+v.minutes+'min</div><div class="p-capsule__audioValues"><div class="p-capsule__audioValue">Catalán</div></div><div class="p-capsule__synopsis-content">'+credit+'</div>');
  assert.equal(caixaVideoVerified(a,v),true);
  for(const bad of [a.replace(credit,'Other, 2026'),a.replace('Catalán','Español'),a.replace('Empezar a ver','Ver tráiler'),a.replace(v.asset,'1')])assert.equal(caixaVideoVerified(bad,v),false);
 }
});
