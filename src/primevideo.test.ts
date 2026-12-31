import Database from 'better-sqlite3';
import * as dbq from './db';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIME_CANDIDATE as c, PRIME_TVOD_CANDIDATE as t, PRIME_EIXAM_CANDIDATE as e, PRIME_SOMNI_CANDIDATE as somni, primeVideoVerified, syncPrimeSources } from './catalog/primevideo';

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

const rentOffer = (verb: string, price: string) => '<button class="tvod-button av-button" aria-label="'+verb+' HD '+price+' \u20ac" type="submit"><div><span data-testid="text-component">'+verb+' HD</span></div><div><span data-testid="text-component">'+price+'&nbsp;\u20ac</span></div></button>';
const tvod = rentOffer('Alquilar','2,99')+rentOffer('Comprar','7,99')+'<span data-testid="entitlement-message">Disponible para alquilar o comprar</span>';
function tvodPage(offer=tvod, details:Record<string,unknown>={}, extra='', candidate:typeof t|typeof e=t) {
 const d = {catalogId:candidate.gti,gti:candidate.gti,title:candidate.title,entityType:'Movie',titleType:'movie',releaseYear:candidate.year,duration:candidate.duration,audioTracks:['Catal\u00e0'],...details};
 const data={init:{path:'/detail/'+candidate.asin,preparations:{body:{atf:{state:{detail:{headerDetail:{[candidate.gti]:d}}}}}}}};
 return '<html><head><link rel="canonical" href="'+candidate.url+'"><script id="dv-web-page-hydration-data">'+JSON.stringify(data)+'</script></head><body><h1>'+candidate.title+'</h1>'+offer+extra+'</body></html>';
}
test('Prime TVOD exact Centaures identity and active EUR rent/buy',()=>{
 assert.equal(primeVideoVerified(tvodPage(),t.url,t),true);
 assert.equal(primeVideoVerified(tvodPage(),t.url),false);
});
test('Prime TVOD rejects incomplete or mislabeled purchase offers',()=>{
 for(const offer of [rentOffer('Alquilar','2,99'),rentOffer('Comprar','7,99'),tvod.replace('2,99&nbsp;\u20ac','2,99&nbsp;$'),tvod.replace('aria-label="Alquilar HD 2,99 \u20ac','aria-label="Alquilar HD 3,99 \u20ac'),tvod.replace('class="tvod-button','disabled class="tvod-button'),tvod.replace('Disponible para alquilar o comprar','Disponible en Prime'),tvod.replace('type="submit"','type="button"')]) assert.equal(primeVideoVerified(tvodPage(offer),t.url,t),false);
});
test('Prime TVOD rejects identity, non-Catalan audio and unavailable page',()=>{
 assert.equal(primeVideoVerified(tvodPage(tvod,{audioTracks:['Espa\u00f1ol'],subtitleTracks:['Catal\u00e0']}),t.url,t),false);
 assert.equal(primeVideoVerified(tvodPage(tvod,{releaseYear:2024}),t.url,t),false);
 assert.equal(primeVideoVerified(tvodPage(tvod,{},'Este v\u00eddeo no est\u00e1 disponible en estos momentos'),t.url,t),false);
 assert.equal(primeVideoVerified(tvodPage(),t.url+'?tr=es',t),false);
});

test('Prime sync retains the TVOD rent kind rather than falsely advertising a subscription',async ctx=>{
 const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());
 dbq.upsertCatalogTitle(db,{tmdbId:1174485,type:'movie',originalTitle:t.title,catalanTitle:t.title,year:t.year,synopsisCa:'Synthetic test',posterUrl:null,backdropUrl:null,genres:[],originalLanguage:'ca',popularity:1,voteAverage:5,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
 ctx.mock.method(globalThis,'fetch',async()=>{const r=new Response(tvodPage());Object.defineProperty(r,'url',{value:t.url});return r;});
 await syncPrimeSources(db);
 const provider=(dbq.getTitle(db,t.titleId)?.providers as dbq.ProviderEntry[])[0];
 assert.equal(provider.kind,'rent'); assert.equal(provider.url,t.url);assert.equal(provider.audio,'ca');
});
test('Prime TVOD Eixam maps the exact independent 2026 Enjambre movie and requires active rent, not subtitle-only or an unrelated offer',()=>{
  const valid=tvodPage(tvod,{},'',e);
  assert.equal(primeVideoVerified(valid,e.url,e),true);
  assert.equal(primeVideoVerified(valid,t.url,t),false);
  assert.equal(primeVideoVerified(tvodPage(tvod,{audioTracks:['Espa\u00f1ol'],subtitleTracks:['Catal\u00e0']},'',e),e.url,e),false);
  assert.equal(primeVideoVerified(tvodPage(tvod,{duration:5996},'',e),e.url,e),false);
  assert.equal(primeVideoVerified(tvodPage(rentOffer('Comprar','11,99'),{},'',e),e.url,e),false);
});

const somniOffer='<a class="dv-signup-button" aria-label="Suscribirse a Prime" href="/-/es/signup?cGTI='+somni.gti+'"><span data-testid="text-component">Periodo de prueba de 30 días gratis</span></a><span data-testid="entitlement-message">Se renueva automáticamente por 4,99&nbsp;€/mes tras el periodo de prueba</span>';
function somniPage(offer=somniOffer,detail:Record<string,unknown>={}){
 const d={catalogId:somni.gti,gti:somni.gti,title:somni.title,entityType:'Movie',titleType:'movie',releaseYear:somni.year,duration:somni.duration,audioTracks:['Català'],...detail};
 const json={init:{path:'/detail/'+somni.asin,preparations:{body:{atf:{state:{detail:{headerDetail:{[somni.gti]:d}}}}}}}};
 return '<html><head><link rel="canonical" href="'+somni.url+'"><script id="dv-web-page-hydration-data">'+JSON.stringify(json)+'</script></head><body>'+offer+'</body></html>';
}
test('El somni requires exact standard Prime membership and Catalan original audio',()=>{
 assert.equal(primeVideoVerified(somniPage(),somni.url,somni),true);
 assert.equal(primeVideoVerified(somniPage(),c.url,c),false);
 for(const offer of [somniOffer.replace('Suscribirse a Prime','Suscribirse a otro canal'),
 somniOffer.replace('/-/es/signup','/-/es/channel/signup'),somniOffer.replace('cGTI='+somni.gti,'cGTI=unrelated'),
 somniOffer.replace('dv-signup-button','generic-button'),somniOffer.replace('<a class','<a aria-hidden="true" class'),
 somniOffer.replace('4,99&nbsp;€','4,99&nbsp;$'),rentOffer('Comprar','9,99'),somniOffer.replace('Suscribirse a Prime','Suscribirse a Filmin')])
    assert.equal(primeVideoVerified(somniPage(offer),somni.url,somni),false);
 assert.equal(primeVideoVerified(somniPage(somniOffer,{audioTracks:['Español'],subtitleTracks:['Català']}),somni.url,somni),false);
 assert.equal(primeVideoVerified(somniPage(somniOffer,{releaseYear:2015}),somni.url,somni),false);
});
