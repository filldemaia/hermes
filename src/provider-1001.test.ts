import assert from 'node:assert/strict';
import test from 'node:test';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
import {RTVE_HISTORIES_CREU,rtveVerified,rtveSeriesEpisodeVerified,rtvePrimaryEpisode} from './catalog/rtve';
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>`<link rel="canonical" href="${url}"><script id="__NEXT_DATA__">${JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})}</script>`;
test('rows 1001–1020 3Cat full film and exact current programme evidence',()=>{
 for(const id of ["tmdb-movie-1892442","tmdb-series-243372","tmdb-series-295697"]) assert.ok(documentaryCandidateIds.has(id),id);
 const url='https://www.3cat.cat/3cat/historia-duna-casa/video/6444130/';
 const v={id:6444130,titol:"Història d'una casa",tipologia:'DTY_VIDEO_MM',state:'PUB',video:'placeholder',durada:'00:38:51:14',idiomes:[{id:'PU_CATALA'}],endPubDate:'24/12/2031 23:59:59'};
 assert.equal(documentaryVideoVerified(page(url,[v]),url,6444130,v.titol,new Date('2026-12-31'),undefined,{minDurationSeconds:2100}),true);
 assert.equal(documentaryVideoVerified(page(url,[{...v,state:'PUBNC'}]),url,6444130,v.titol),false);
 assert.equal(documentaryVideoVerified(page(url,[{...v,durada:'00:03:00:00'}]),url,6444130,v.titol,new Date(),undefined,{minDurationSeconds:2100}),false);
 const pUrl='https://www.3cat.cat/3cat/histories-de-la-primaria/';
 const epUrl='https://www.3cat.cat/3cat/les-distancies/video/6261165/';
 const listing=[{nomPrograma:'Històries de la primària',programaId:68816,tipologia:'DTY_VIDEO_MM',linkId:6261165,nombonic:'les-distancies'}];
 assert.deepEqual(documentaryEpisode(page(pUrl,listing,{id:68816}),pUrl,68816,'Històries de la primària'),{id:6261165,url:epUrl});
 const ep={...v,id:6261165,programa:68816,titol:'T1xC1 - Les distàncies',durada:'00:46:41:00'};
 assert.equal(documentaryVideoVerified(page(epUrl,[ep]),epUrl,6261165,undefined,new Date(),68816,{minDurationSeconds:2400}),true);
 assert.equal(documentaryVideoVerified(page(epUrl,[ep]),epUrl,6261165,undefined,new Date(),64136,{minDurationSeconds:2400}),false);
});
test('Història de la meva mort exact Filmin and Goita film evidence',()=>{
 const f=FILMIN_CANDIDATES.find(x=>x.tmdbId===214251)!;assert.ok(f);
 const html=(audio:string)=>`<link rel="canonical" href="https://goitaquefanara.cat/item/${f.slug}"><h1 itemprop="name">${f.title}</h1><span itemprop="datePublished">2013</span><a href="https://www.themoviedb.org/movie/214251">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="${f.directUrl}"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00
Actualització: 31 de desembre de 2026 a les 11:00"></li><li class="streaming"><span class="title">${audio}</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 22 de setembre de 2027</span></div></div></li><li class="watch"><a href="${f.directUrl}">Web</a></li></ul></div>`;
 const now=Date.parse('2026-12-31T12:00:00+01:00');
 assert.equal(goitaVerification(html('Àudio en català'),f,now),'verified');
 assert.equal(goitaVerification(html('Subtítols en català'),f,now),'negative');
 assert.equal(goitaVerification(html('Àudio en català').replace('214251','1234'),f,now),'unrecognized');
 assert.equal(filminVerification(`<link rel="canonical" href="${f.directUrl}"><title>${f.directTitles[0]}</title><h1>${f.title}</h1>`,f),'verified');
});
test('Històries de cara i creu requires exact RTVE series and a full Catalan primary episode',()=>{
 const c=RTVE_HISTORIES_CREU;const base='https://www.rtve.es/play/videos/';const u=base+c.path;
 const e={url:u+'histories-cara-creu-robert-saladrigas-teatre-condor-reial-recorre-les-altures-del-somni/16021189/',assetId:16021189};
 const series={ '@type':'TVSeries',name:c.name,url:u,inLanguage:'ca'};
 const json=(x:unknown)=>`<script type="application/ld+json">${JSON.stringify(x)}</script>`;
 const h=`<link rel="canonical" href="${u}"><h1>${c.name}</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idprograma="${c.programmeId}"></div>${json(series)}<a class="goto_media" href="${e.url}">Mira-ho ara</a>`;
 assert.equal(rtveVerified(h,c),true);assert.deepEqual(rtvePrimaryEpisode(h,c.path),e);
 const x={ '@type':'TVEpisode',name:'El còndor reial recorre les altures del somni',url:e.url,partOfSeries:series,video:{name:'El còndor reial recorre les altures del somni',duration:'PT33M38S',embedUrl:'https://www.rtve.es/drmn/embed/video/16021189'}};
 const ep=`<link rel="canonical" href="${e.url}"><h1>${x.name}</h1><dt>Idiomes</dt><dd>Catalán</dd>${json(x)}<div data-idasset="16021189" data-setup='{"id":16021189,"idAsset":16021189,"isLive":false}'></div>`;
 assert.equal(rtveSeriesEpisodeVerified(ep,e,c),true);
 assert.equal(rtveSeriesEpisodeVerified(ep.replace('<dd>Catalán</dd>','<dd>Castellano</dd>'),e,c),false);
 assert.equal(rtveSeriesEpisodeVerified(ep.replace('PT33M38S','PT2M'),e,c),false);
});
