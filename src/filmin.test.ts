import assert from 'node:assert/strict';
import test from 'node:test';
import { FILMIN_CANDIDATES, filminVerification, goitaVerification } from './catalog/filmin';
const c=FILMIN_CANDIDATES.find(x=>x.tmdbId===1442211)!;
const b=FILMIN_CANDIDATES.find(x=>x.tmdbId===1323762)!;
const now=Date.parse('2026-12-31T12:00:00+01:00');
const row=(url:string,provider='Filmin',audio='Àudio i subtítols en català',updated='31 de desembre de 2026 a les 11:00',expires='18 de juny de 2028',stock='InStock')=>`
<div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="${provider}"/>
<meta itemprop="availability" content="https://schema.org/${stock}"/><meta itemprop="url" content="${url}"/>
<ul><li class="share"><img alt="${provider}" title="Creació: 1 de gener de 2026 a les 01:00
Actualització: ${updated}"></li><li class="streaming"><span class="title">${audio}</span>
<span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el ${expires}</span></div></div></li>
<li class="watch"><a href="${url}">Web</a></li></ul></div>`;
const wrap=(candidate= c,offers=row('https://www.filmin.cat/pelicula/'+candidate.slug))=>`<html><head><link rel="canonical" href="https://goitaquefanara.cat/item/${candidate.slug}"/></head><body>
<h1 itemprop="name">${candidate.title}</h1><span itemprop="datePublished">${candidate.year}</span>
<a href="https://www.themoviedb.org/movie/${candidate.tmdbId}">TMDb</a>${offers}</body></html>`;
const direct=(candidate=c)=>`<html><head><link rel="canonical" href="${candidate.directUrl}"><title>${candidate.directTitles[0]}</title></head><body><h1>${candidate.title}</h1></body></html>`;
const url='https://www.filmin.cat/pelicula/'+c.slug;
test('exact valid Goita evidence and title page, both candidates',()=>{
 assert.equal(goitaVerification(wrap(),c,now),'verified');
 assert.equal(goitaVerification(wrap(b,row('https://www.filmin.cat/pelicula/'+b.slug,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:19','31 de desembre de 2031')),b,now),'verified');
 assert.equal(filminVerification(direct(c),c),'verified');
 assert.equal(filminVerification(direct(b),b),'verified');
});
test('rejects subtitles only, stale/future/invalid update, expired, wrong provider, wrong URL and out of stock',()=>{
 for(const r of [
 row(url,'Filmin','Subtítols en català'),row(url,'Filmin','Àudio en català','28 de desembre de 2026 a les 11:00'),
 row(url,'Filmin','Àudio en català','1 de gener de 2027 a les 11:00'),
 row(url,'Filmin','Àudio en català','31 de febrer de 2026 a les 11:00'),
 row(url,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00','30 de desembre de 2026'),
 row(url,'Other'),row(url+'-wrong'),row(url,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00','18 de juny de 2028','OutOfStock')
 ])assert.equal(goitaVerification(wrap(c,r),c,now),'negative');
});
test('does not borrow evidence between rows',()=>{
 assert.equal(goitaVerification(wrap(c,row(url,'Filmin','Subtítols en català')+row(url,'Other')),c,now),'negative');
 assert.equal(goitaVerification(wrap(c,row(url).replace('<span>Subscripció</span>','<span>Lloguer</span>')),c,now),'negative');
 assert.equal(goitaVerification(wrap(c,row(url).replace('<a href="'+url+'">','<a href="https://www.filmin.cat/">')),c,now),'negative');
});
test('rejects incorrect Goita identities and direct title/canonical mismatches',()=>{
 for(const html of [wrap().replace('1442211','123'),wrap().replace('>2026<','>2025<'),wrap().replace(c.title,'Un altre film'),wrap().replace('https://goitaquefanara.cat/item/'+c.slug,'https://goitaquefanara.cat/item/other')]){
   assert.equal(goitaVerification(html,c,now),'unrecognized');
 }
 assert.equal(filminVerification(direct().replace(c.directTitles[0],'Un altre film'),c),'unrecognized');
 assert.equal(filminVerification(direct().replace(c.directUrl,'https://www.filmin.cat/'),c),'unrecognized');
 assert.equal(filminVerification(direct().replace('</body>','No se han encontrado resultados</body>'),c),'negative');
});


test('ignores the generic search autocomplete empty-state label, not a title unavailability',()=>{
  assert.equal(filminVerification(direct(b).replace('</body>','<label class="result-label about-search-label js-result-label">No se han encontrado resultados</label></body>'),b),'verified');
  assert.equal(filminVerification(direct(b).replace('</body>','<p>No se han encontrado resultados</p></body>'),b),'negative');
});
test('short-film path is accepted only when the exact Goita offer links to it',()=>{
  const short=FILMIN_CANDIDATES.find(x=>x.tmdbId===1085299)!;
  assert.equal(goitaVerification(wrap(short,row(short.directUrl)),short,now),'verified');
  assert.equal(goitaVerification(wrap(short,row('https://www.filmin.cat/pelicula/ca-nostra')),short,now),'negative');
  assert.equal(filminVerification(direct(short),short),'verified');
});
test('Desgana exact short-film offer',()=>{
 const film=FILMIN_CANDIDATES.find(x=>x.tmdbId===1029800)!;
 assert.equal(goitaVerification(wrap(film,row(film.directUrl)),film,now),'verified');
 assert.equal(goitaVerification(wrap(film,row('https://www.filmin.cat/pelicula/desgana')),film,now),'negative');
 assert.equal(filminVerification(direct(film),film),'verified');
});

test('reviewed film offers El cant dels ocells and El Cas Àngelus have exact identity, URL and fresh Catalan audio',()=>{
  for(const id of [119905,1390681]){
    const film=FILMIN_CANDIDATES.find(x=>x.tmdbId===id)!;
    assert.ok(film);
    assert.equal(goitaVerification(wrap(film,row(film.directUrl)),film,now),'verified');
    assert.equal(filminVerification(direct(film),film),'verified');
    assert.equal(goitaVerification(wrap(film,row(film.directUrl,'Filmin','Subtítols en català')),film,now),'negative');
    assert.equal(filminVerification(direct(film).replace(film.directTitles[0],'Wrong edition'),film),'unrecognized');
  }
});


test('El Testament de la Rosa and El vent és això require exact current Catalan film evidence',()=>{
  const cases=[{id:393413,expires:'1 de setembre de 2029'},{id:522794,expires:'18 de gener de 2027'}];
  for(const entry of cases){
    const film=FILMIN_CANDIDATES.find(x=>x.tmdbId===entry.id)!;
    assert.ok(film);
    const good=row(film.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00',entry.expires);
    assert.equal(goitaVerification(wrap(film,good),film,now),'verified');
    assert.equal(filminVerification(direct(film),film),'verified');
    assert.equal(goitaVerification(wrap(film,row(film.directUrl,'Filmin','Subtítols en català')),film,now),'negative');
    assert.equal(goitaVerification(wrap(film,good.replace(film.directUrl,film.directUrl+'-other')),film,now),'negative');
    assert.equal(goitaVerification(wrap(film,good).replace('>'+film.year+'<','>2000<'),film,now),'unrecognized');
    assert.equal(goitaVerification(wrap(film,row(film.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00','30 de desembre de 2026')),film,now),'negative');
    assert.equal(filminVerification(direct(film).replace('</body>','<p>No s’ha trobat disponible</p></body>').replace(film.directUrl,film.directUrl+'-wrong'),film),'unrecognized');
  }
});


test('reviewed 721–780 Filmin sources require exact identity, dates, path and Catalan audio',()=>{
  const cases=[{"id":1258557,"expires":"31 de desembre de 2031"},{"id":612857,"expires":"13 d'octubre de 2027"},{"id":1216566,"expires":"31 de desembre de 2031"},{"id":1482458,"expires":"30 de novembre de 2028"},{"id":814608,"expires":"14 de gener de 2030"},{"id":110207,"expires":"20 de novembre de 2027"},{"id":294433,"expires":"9 de juny de 2027"},{"id":770120,"expires":"17 d'abril de 2027"}];
  for(const entry of cases){
    const film=FILMIN_CANDIDATES.find(x=>x.tmdbId===entry.id)!;
    assert.ok(film);
    const good=row(film.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00',entry.expires);
    assert.equal(goitaVerification(wrap(film,good),film,now),'verified');
    assert.equal(filminVerification(direct(film),film),'verified');
    assert.equal(goitaVerification(wrap(film,row(film.directUrl,'Filmin','Subtítols en català')),film,now),'negative');
    assert.equal(goitaVerification(wrap(film,good.replace(film.directUrl,film.directUrl+'-other')),film,now),'negative');
    assert.equal(goitaVerification(wrap(film,good).replace('>'+film.year+'<','>2000<'),film,now),'unrecognized');
    assert.equal(filminVerification(direct(film).replace(film.directUrl,film.directUrl+'-other'),film),'unrecognized');
  }
});


test('reviewed 781–840 Filmin offers exact identities, paths, date and Catalan audio',()=>{
 for(const entry of [{"id":1174487,"expiry":"31 de desembre de 2031"},{"id":920392,"expiry":"31 de desembre de 2031"},{"id":1437662,"expiry":"11 de setembre de 2029"},{"id":880524,"expiry":"22 de juny de 2027"}]){
 const film=FILMIN_CANDIDATES.find(x=>x.tmdbId===entry.id)!;
 assert.ok(film);
 const good=row(film.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00',entry.expiry);
 assert.equal(goitaVerification(wrap(film,good),film,now),'verified');
 assert.equal(filminVerification(direct(film),film),'verified');
 assert.equal(goitaVerification(wrap(film,row(film.directUrl,'Filmin','Subtítols en català')),film,now),'negative');
 assert.equal(goitaVerification(wrap(film,good.replace(film.directUrl,film.directUrl+'-wrong')),film,now),'negative');
 assert.equal(goitaVerification(wrap(film,good).replace('>'+film.year+'<','>2000<'),film,now),'unrecognized');
 assert.equal(goitaVerification(wrap(film,row(film.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00','30 de desembre de 2026')),film,now),'negative');
 assert.equal(filminVerification(direct(film).replace(film.directTitles[0],'Wrong edition'),film),'unrecognized');
 }
});


test('reviewed 841–900 Filmin offers exact identities, paths, date and Catalan audio',()=>{
 for(const entry of [{"id":1025389,"expiry":"29 de gener de 2031"},{"id":724102,"expiry":"16 de juliol de 2027"},{"id":848512,"expiry":"31 de desembre de 2031"}]){
 const film=FILMIN_CANDIDATES.find(x=>x.tmdbId===entry.id)!;
 assert.ok(film);
 const offer=film.goitaOfferUrl??film.directUrl;
 const good=row(offer,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00',entry.expiry);
 assert.equal(goitaVerification(wrap(film,good),film,now),'verified');
 assert.equal(filminVerification(direct(film),film),'verified');
 assert.equal(goitaVerification(wrap(film,row(offer,'Filmin','Subtítols en català')),film,now),'negative');
 assert.equal(goitaVerification(wrap(film,good.replace(offer,offer+'-wrong')),film,now),'negative');
 assert.equal(goitaVerification(wrap(film,good).replace('>'+film.year+'<','>2000<'),film,now),'unrecognized');
 assert.equal(goitaVerification(wrap(film,good).replace('/movie/'+film.tmdbId,'/movie/99999'),film,now),'unrecognized');
 assert.equal(goitaVerification(wrap(film,row(offer,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00','30 de desembre de 2026')),film,now),'negative');
 assert.equal(filminVerification(direct(film).replace(film.directTitles[0],'Wrong edition'),film),'unrecognized');
 }
});

test('Germanes 2011 production and January 2012 release exact Filmin offer',()=>{
 const film=FILMIN_CANDIDATES.find(x=>x.tmdbId===248541)!;
 assert.ok(film);
 const good=row(film.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:00','30 de juny de 2027');
 assert.equal(goitaVerification(wrap(film,good),film,now),'verified');
 assert.equal(filminVerification(direct(film),film),'verified');
 assert.equal(goitaVerification(wrap(film,good).replace('/movie/248541','/movie/1110965'),film,now),'unrecognized');
 assert.equal(goitaVerification(wrap(film,row(film.directUrl,'Filmin','Subtítols en català')),film,now),'negative');
 assert.equal(goitaVerification(wrap(film,good).replace('>2012<','>2024<'),film,now),'unrecognized');
});

test('Sicília sense morts is scoped to the exact TV identity, current Catalan subscription and canonical series page',()=>{
 const series=FILMIN_CANDIDATES.find(x=>x.titleId==='tmdb-series-218669')!;
 const offer=row(series.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:02','1 de novembre de 2027');
 const h=wrap(series,offer).replace('/movie/218669','/tv/218669');
 assert.equal(goitaVerification(h,series,now),'verified');
 assert.equal(filminVerification(direct(series),series),'verified');
 assert.equal(goitaVerification(h.replace('/tv/218669','/movie/218669'),series,now),'unrecognized');
 assert.equal(goitaVerification(h.replace('/tv/218669','/tv/12345'),series,now),'unrecognized');
 assert.equal(goitaVerification(h,{...series,titleId:'tmdb-series-12345'},now),'unrecognized');
 assert.equal(goitaVerification(h.replace('Àudio en català','Subtítols en català'),series,now),'negative');
 assert.equal(goitaVerification(h.replace('1 de novembre de 2027','1 de novembre de 2026'),series,now),'negative');
 assert.equal(filminVerification(direct(series).replace(series.directUrl,'https://www.filmin.cat/serie/other'),series),'unrecognized');
});

test('Treufoc exact series identity only with fresh original Catalan subscription',()=>{
 const c=FILMIN_CANDIDATES.find(x=>x.titleId==='tmdb-series-112592')!;
 const h=wrap(c,row(c.directUrl,'Filmin','Àudio en català','31 de desembre de 2026 a les 11:03','20 de desembre de 2027')).replace('/movie/112592','/tv/112592');
 assert.equal(goitaVerification(h,c,now),'verified');
 assert.equal(filminVerification(direct(c),c),'verified');
 assert.equal(goitaVerification(h.replace('/tv/112592','/movie/112592'),c,now),'unrecognized');
 assert.equal(goitaVerification(h,{...c,titleId:'tmdb-series-112593'},now),'unrecognized');
 assert.equal(goitaVerification(h,{...c,year:2018},now),'unrecognized');
 assert.equal(goitaVerification(h.replace('Àudio en català','Subtítols en català'),c,now),'negative');
 assert.equal(filminVerification(direct(c),{...c,directUrl:'https://www.filmin.cat/serie/altre'}),'unrecognized');
});
