import assert from 'node:assert/strict';
import test from 'node:test';
import {RTVE_BOSNIA,rtveVerified} from './catalog/rtve';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
test("L'últim salt requires exact 2022 Catalan original film offer and direct Filmin canonical",()=>{
 const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===1014480)!;assert.ok(f);
 const html=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
 const now=Date.parse('2026-12-31T12:00:00+01:00');
 assert.equal(goitaVerification(html('Àudio en català'),f,now),'verified');
 assert.equal(goitaVerification(html('Subtítols en català'),f,now),'negative');
 assert.equal(goitaVerification(html('Àudio en català').replace('1014480','1'),f,now),'unrecognized');
 const direct='<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>';
 assert.equal(filminVerification(direct,f),'verified');assert.equal(filminVerification(direct+'<p>No disponible</p>',f),'negative');
});
test("L'última cinta des de Bòsnia requires full original Catalan RTVE broadcast with exact 2021 edition date",()=>{
 const c=RTVE_BOSNIA,u='https://www.rtve.es/play/videos/'+c.path;
 const v={'@type':'TVEpisode',name:c.name,datePublished:'2021-12-19',video:{name:c.name,duration:'PT55M31S',embedUrl:'https://www.rtve.es/drmn/embed/video/6254359'}};
 const h='<link rel="canonical" href="'+u+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><script type="application/ld+json">'+JSON.stringify(v)+'</script><div data-idasset="6254359" data-setup=\'{"id":6254359,"idAsset":6254359,"isLive":false}\'></div>';
 assert.equal(rtveVerified(h,c),true);assert.equal(rtveVerified(h.replace('Catalán','Castellano'),c),false);assert.equal(rtveVerified(h.replace('PT55M31S','PT2M'),c),false);assert.equal(rtveVerified(h.replace('2021-12-19','2020-12-19'),c),false);
});
