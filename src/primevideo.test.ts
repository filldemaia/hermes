import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIME_CANDIDATE as c, primeVideoVerified } from './catalog/primevideo';

function page(options: { detail?: Record<string, unknown>; path?: string; canonical?: string; offer?: string; extra?: string } = {}): string {
  const d = { catalogId:c.gti, gti:c.gti, title:c.title, entityType:'Movie', titleType:'movie', releaseYear:c.year, duration:c.duration,
    audioTracks:['Español (España)', 'Català'], subtitleTracks:['Español (España)'], ...options.detail };
  const data = { init: { path:options.path ?? '/detail/'+c.asin, preparations:{body:{atf:{state:{detail:{headerDetail:{[c.gti]:d}}}}}}} };
  return '<html><head><link rel="canonical" href="'+(options.canonical ?? c.url)+'"><script id="dv-web-page-hydration-data" type="application/json">'+JSON.stringify(data)+
    '</script></head><body><h1>'+c.title+'</h1>'+ (options.offer ?? ('<a href="/gp/video/offers"><span data-automation-id="text-component" data-testid="text-component">Periodo de prueba de 30 días gratis</span></a>'+
    '<span data-automation-id="entitlement-message" data-testid="entitlement-message" class="_36qUej">Se renueva automáticamente por 4,99&nbsp;€/mes tras el periodo de prueba</span>'))+(options.extra ?? '')+'</body></html>';
}
test('Prime Video exact identity, Spanish subscription and Catalan audio', () => assert.equal(primeVideoVerified(page(), c.url),true));
test('Prime Video rejects mismatched storefront and canonical identity', () => {
  assert.equal(primeVideoVerified(page(), c.url.replace('/es/','/en/')),false);
  assert.equal(primeVideoVerified(page({canonical:c.url.replace(c.asin,'OTHER')}),c.url),false);
  assert.equal(primeVideoVerified(page({path:'/detail/OTHER'}),c.url),false);
});
test('Prime Video rejects identity drift', () => {
  for (const detail of [{catalogId:'wrong'}, {gti:'wrong'}, {title:'Wrong title'}, {releaseYear:2014}, {titleType:'series'}, {entityType:'Series'}, {duration:60}])
    assert.equal(primeVideoVerified(page({detail}),c.url),false);
});
test('Prime Video rejects subtitle-only Catalan and malformed hydration', () => {
  assert.equal(primeVideoVerified(page({detail:{audioTracks:['Español'],subtitleTracks:['Català']}}),c.url),false);
  assert.equal(primeVideoVerified(page({detail:{audioTracks:['Català (audiodescripció)']}}),c.url),false);
  assert.equal(primeVideoVerified(page().replace('dv-web-page-hydration-data','unrelated'),c.url),false);
});
test('Prime Video rejects absent, hidden, generic and wrong-currency offers', () => {
  for (const offer of ['', '<a>Periodo de prueba de 30 días gratis</a>', '<a href="/gp/video/offers" data-testid="text-component">Periodo de prueba de 30 días gratis</a>'])
    assert.equal(primeVideoVerified(page({offer}),c.url),false);
  for (const html of [page().replace('<a href','<a aria-hidden="true" href'),page().replace('4,99&nbsp;€','4,99&nbsp;$'),page().replace('/mes','/día')])
    assert.equal(primeVideoVerified(html,c.url),false);
});
test('Prime Video rejects explicit availability barriers', () => {
  for (const extra of ['Este vídeo no está disponible en estos momentos','No está disponible en tu país','Dejará de estar disponible dentro de 4 días','This video is currently unavailable.'])
    assert.equal(primeVideoVerified(page({extra}),c.url),false,extra);
});
