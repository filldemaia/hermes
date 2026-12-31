
import assert from 'node:assert/strict';
import test from 'node:test';
import { MOVISTAR_CANDIDATES, movistarVerification, goitaVerification } from './catalog/movistar';
const [c]=MOVISTAR_CANDIDATES;
const now=Date.parse('2026-12-31T12:00:00+01:00');
const row=(url=c.watchUrl,provider='Movistar+',audio='\u00c0udio en catal\u00e0',updated='31 de desembre de 2026 a les 11:12',expires='31 de maig de 2027',stock='InStock')=> `<div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="${provider}" />
<meta itemprop="availability" content="https://schema.org/${stock}" /><meta itemprop="url" content="${url}" />
<ul><li class="share"><img alt="${provider}" title="Creaci\u00f3: 1 de gener de 2026 a les 01:00
Actualitzaci\u00f3: ${updated}"></li><li class="streaming"><span class="title">${audio}</span><span class="title">Modalitats:</span><span>Subscripci\u00f3 (HD)</span><div><span>Fins el ${expires}</span></div></li><li class="watch"><a href="${url}">Web</a></li></ul></div>`;
const wrap=(offer=row())=> `<html><head><link rel="canonical" href="https://goitaquefanara.cat/item/${c.slug}"></head><body><h1>${c.title}</h1><span itemprop="datePublished">${c.year}</span><a href="https://www.themoviedb.org/movie/${c.tmdbId}">TMDb</a>${offer}</body></html>`;
const direct=()=> `<html><head><link rel='canonical' href="${c.directCanonical.replace('&','&amp;')}"><script type="application/ld+json">${JSON.stringify({'@type':'Movie',name:c.title,datePublished:'2026',director:[{name:c.director}]})}</script></head><body><h1>${c.title}</h1><p>Incluido en el <strong>Plan Libre:</strong></p></body></html>`;
test('strict Goita and Movistar metadata validate',()=>{
 assert.equal(goitaVerification(wrap(),c,now),'verified');
 assert.equal(movistarVerification(direct(),c),'verified');
});
test('reject subtitles-only, expiration, age, future update, wrong link, provider, stock and missing watch link',()=>{
 for(const bad of [
 row(c.watchUrl,'Movistar+','Subt\u00edtols en catal\u00e0'),row(c.watchUrl,'Movistar+','\u00c0udio en catal\u00e0','25 de desembre de 2026 a les 11:12'),
 row(c.watchUrl,'Movistar+','\u00c0udio en catal\u00e0','1 de gener de 2027 a les 11:12'),row(c.watchUrl,'Movistar+','\u00c0udio en catal\u00e0','31 de desembre de 2026 a les 11:12','30 de desembre de 2026'),
 row(c.watchUrl,'Other'),row(c.watchUrl+'0'),row(c.watchUrl,'Movistar+','\u00c0udio en catal\u00e0','31 de desembre de 2026 a les 11:12','31 de maig de 2027','OutOfStock'),
 row().replace('<a href="'+c.watchUrl+'"','<a href="https://ver.movistarplus.es/"')
 ])assert.equal(goitaVerification(wrap(bad),c,now),'negative');
});
test('no evidence can be borrowed across offer rows',()=>{
 assert.equal(goitaVerification(wrap(row(c.watchUrl,'Movistar+','Subt\u00edtols en catal\u00e0')+row(c.watchUrl,'Other')),c,now),'negative');
});
test('exact TMDb id, date, canonical, heading, director, and availability',()=>{
 assert.equal(goitaVerification(wrap().replace('1653854','1'),c,now),'unrecognized');
 assert.equal(goitaVerification(wrap().replace('>2026<','>2025<'),c,now),'unrecognized');
 assert.equal(movistarVerification(direct().replace('4445910','4445911'),c),'unrecognized');
 assert.equal(movistarVerification(direct().replace('2026','2025'),c),'unrecognized');
 assert.equal(movistarVerification(direct().replace(c.director,'Other'),c),'unrecognized');
 assert.equal(movistarVerification(direct().replace('Incluido en el','Contrata'),c),'negative');
});
