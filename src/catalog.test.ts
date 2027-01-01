import { caixaVideoVerified, caixaSeriesVerified } from "./catalog/caixaforum";
import { mubiVerified, syncMubiSources } from "./catalog/mubi";
import { rtveVerified, syncRtveSources, RTVE_PACO_CANDEL } from "./catalog/rtve";
import { appleOffer, appleCatalanAudio } from './catalog/apple';
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import * as dbq from './db';
import { runCatalogSync, syncStatus } from './catalog/sync';
import { sourceSyncStatus, sync3CatSources } from './catalog/sources';
import { netflixVerified, syncNetflixSources } from './catalog/netflix';

const STALE = '2020-01-01T00:00:00.000Z';
const POSTER = 'https://image.tmdb.org/t/p/w500/test.jpg';
const OLD_PROVIDER = JSON.stringify({ link: 'https://www.themoviedb.org/movie/1/watch', flatrate: [{ provider_name: 'Netflix' }] });

function fixture(t: TestContext): Database.Database {
  const db = new Database(':memory:');
  dbq.initSchema(db);
  t.after(() => db.close());
  return db;
}
function add(db: Database.Database, id: number, title: string, type: 'movie' | 'series' = 'movie', language = 'ca', providerData: string | null = null): void {
  dbq.upsertCatalogTitle(db, { tmdbId: id, type, originalTitle: title, catalanTitle: title, year: 2020, synopsisCa: 'Sinopsi', posterUrl: POSTER, backdropUrl: null, genres: ['Drama'], originalLanguage: language, popularity: 1, voteAverage: 5, hasCa: 1, isAnime: 0, providerData, detailsSynced: 1 });
}
function noDiscover(db: Database.Database): void {
  for (const kind of ['movie', 'series']) {
    dbq.setSyncState(db, `originals_${kind}_page`, 'done');
    dbq.setSyncState(db, `originals_${kind}_last_ok`, new Date().toISOString());
  }
}
function withKey(t: TestContext): void {
  const old = process.env.TMDB_API_KEY;
  process.env.TMDB_API_KEY = 'test-fixture';
  t.after(() => { if (old === undefined) delete process.env.TMDB_API_KEY; else process.env.TMDB_API_KEY = old; });
}
function html(items: unknown[]): Response {
  return new Response(`<script type="application/json" id="__NEXT_DATA__">${JSON.stringify({ props: { items } })}</script>`);
}
const item = (titol: string, slug: string, type: 'movie' | 'series' = 'movie') => ({
  titol, id: 1234, idiomes: [{ id: 'PU_CATALA' }],
  ...(type === 'movie' ? { nom_friendly: slug, tipologia: 'DTY_VIDEO_MM' } : { nombonic: slug, tipologia: 'PTVC_PROGRAMA' }),
});
function mocked(t: TestContext, fn: (url: URL) => Response) {
  return t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => fn(new URL(typeof input === 'string' || input instanceof URL ? input : input.url)));
}
const discover = (id: number, title: string, original_language = 'ca') => ({ id, title, original_title: title, original_language, poster_path: '/test.jpg' });
const details = (id: number, title: string, original_language = 'ca') => ({ ...discover(id, title, original_language), genres: [{ id: 18, name: 'Drama' }] });

// ── Exclusions no destructives ────────────────────────────────────────────
test('originals catalans únicament a totes les lectures, sense eliminar dades d’usuari', (t) => {
  const db = fixture(t);
  add(db, 1, 'Producció catalana');
  add(db, 2, 'Obra doblada', 'series', 'ja');
  db.prepare("UPDATE titles SET is_free = 1, file_path = '/tmp/film.mp4' WHERE tmdb_id = 2").run();
  db.prepare("INSERT INTO users (id, display_name) VALUES ('u', 'Usuari')").run();
  db.prepare("INSERT INTO watchlist (user_id,title_id) VALUES ('u','tmdb-series-2')").run();
  dbq.upsertProgress(db, 'u', 'tmdb-series-2', 23, false);
  dbq.upsertTitleSource(db, { titleId: 'tmdb-series-2', provider: '3cat', kind: 'free', url: 'https://www.3cat.cat/3cat/foreign/' });
  assert.deepEqual(dbq.listTitles(db, { page: 1, limit: 20 }).data.map(r => r.tmdb_id), [1]);
  assert.equal(dbq.getTitle(db, 'tmdb-series-2'), null);
  assert.equal(dbq.libraryStats(db).titles, 1);
  assert.equal(dbq.libraryStats(db).free, 0);
  assert.equal(dbq.listGenres(db, 'series', 1).length, 0);
  assert.deepEqual(dbq.getWatchlistIds(db, 'u'), []);
  assert.deepEqual(dbq.getWatchlistTitles(db, 'u'), []);
  assert.deepEqual(dbq.continueWatching(db, 'u'), []);
  assert.equal(dbq.getProgress(db, 'u', 'tmdb-series-2'), null);
  assert.equal(dbq.getTitleContinue(db, 'u', 'tmdb-series-2'), null);
  assert.deepEqual(dbq.sourceStats(db), {});
  assert.equal(dbq.setWatchlist(db, 'u', 'tmdb-series-2', true).saved, false);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM titles').get() as { c: number }).c, 2);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM watchlist').get() as { c: number }).c, 1);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM watch_progress').get() as { c: number }).c, 1);
});

test('descobreix de nou després d’un estat done antic, ignora doblatges i revisa metadades i disponibilitat', async (t) => {
  const db = fixture(t); withKey(t);
  dbq.setSyncState(db, 'originals_movie_page', 'done');
  dbq.setSyncState(db, 'originals_series_page', 'done');
  add(db, 1, 'Film català', 'movie', 'ca', OLD_PROVIDER);
  add(db, 5, 'Filme incorrectament classificat');
  db.prepare('UPDATE titles SET details_checked_at = ?, providers_checked_at = ?').run(STALE, STALE);
  let discovers = 0;
  mocked(t, url => {
    if (url.pathname === '/3/discover/movie') { discovers++; return Response.json({ total_pages: 1, results: [discover(1, 'Film català'), discover(2, 'Foreign film', 'en')] }); }
    if (url.pathname === '/3/discover/tv') { discovers++; return Response.json({ total_pages: 1, results: [discover(3, 'Sèrie catalana')] }); }
    if (url.pathname === '/3/movie/1') return Response.json({ ...details(1, 'Film català renovat'), 'watch/providers': { results: {} } });
    if (url.pathname === '/3/movie/5') return Response.json(details(5, 'Filme incorrectament classificat', 'pt'));
    if (url.pathname === '/3/tv/3') return Response.json({ ...details(3, 'Sèrie catalana'), 'watch/providers': { results: { ES: { link: 'https://www.themoviedb.org/tv/3/watch', rent: [{ provider_name: 'Apple TV Store' }] } } } });
    if (url.pathname.includes('pellicules')) return html([item('Film català renovat', 'film-catala')]);
    if (url.pathname.includes('series')) return html([item('Sèrie catalana', 'serie-catalana', 'series')]);
    assert.fail(`Petició inesperada: ${url.pathname}`);
  });
  await runCatalogSync(db);
  assert.equal(discovers, 2);
  assert.equal(syncStatus(db).lastError, null);
  assert.ok(syncStatus(db).lastOk);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-1')?.original_title, 'Film català renovat');
  assert.equal(dbq.getTitle(db, 'tmdb-movie-1')?.provider_data, null);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-2'), null);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-5'), null);
  assert.equal((db.prepare("SELECT original_language AS language FROM titles WHERE tmdb_id = 5").get() as { language: string }).language, 'pt');
  const providers = dbq.getTitle(db, 'tmdb-series-3')?.providers as dbq.ProviderEntry[];
  assert.equal(providers.length, 1);
  assert.equal(providers[0].source, '3cat');
  assert.ok(providers[0].checked_at);
  assert.equal(providers[0].audio, 'ca');
  assert.equal(providers[0].verified, true);
  await runCatalogSync(db);
  assert.equal(discovers, 2); // evitar rescans duplicats durant 24 hores
  dbq.setSyncState(db, 'originals_movie_last_ok', STALE);
  await runCatalogSync(db);
  assert.equal(discovers, 3); // un catàleg complet torna a fer discover l'endemà
});

test('discover reprèn la pàgina fallida sense congelar altres tipus de catàleg', async (t) => {
  const db = fixture(t); withKey(t);
  const calls: string[] = [];
  let fail = true;
  mocked(t, url => {
    if (url.pathname.startsWith('/3/discover/')) {
      calls.push(`${url.pathname}?page=${url.searchParams.get('page')}`);
      if (url.pathname.endsWith('/movie')) {
        if (url.searchParams.get('page') === '1') return Response.json({ total_pages: 2, results: [discover(1, 'Film català')] });
        if (fail) return new Response('error', { status: 503 });
        return Response.json({ total_pages: 2, results: [discover(2, 'Segon film català')] });
      }
      return Response.json({ total_pages: 1, results: [discover(3, 'Sèrie catalana')] });
    }
    if (url.pathname.startsWith('/3/')) {
      const id = Number(url.pathname.split('/').pop());
      return Response.json({ ...details(id, ['','Film català','Segon film català','Sèrie catalana'][id]), 'watch/providers': { results: {} } });
    }
    return html([item('Film català', 'film-catala'), item('Sèrie catalana', 'serie-catalana', 'series')]);
  });
  await runCatalogSync(db);
  assert.equal(dbq.getSyncState(db, 'originals_movie_page'), '2');
  assert.ok(syncStatus(db).lastError);
  assert.equal(syncStatus(db).lastOk, null);
  assert.equal(dbq.getSyncState(db, 'originals_series_page'), 'done');
  assert.ok(dbq.getTitle(db, 'tmdb-series-3'));
  fail = false;
  await runCatalogSync(db);
  assert.deepEqual(calls, ['/3/discover/movie?page=1', '/3/discover/movie?page=2', '/3/discover/tv?page=1', '/3/discover/movie?page=2']);
  assert.equal(dbq.getSyncState(db, 'originals_movie_page'), 'done');
  assert.ok(syncStatus(db).lastOk);
  assert.equal(syncStatus(db).lastError, null);
});

test('un detall parcial o malformat conserva fonts anteriors; només una resposta autoritzada les retira', async (t) => {
  const db = fixture(t); withKey(t); noDiscover(db);
  add(db, 1, 'Film català', 'movie', 'ca', OLD_PROVIDER);
  db.prepare('UPDATE titles SET details_checked_at = ?, providers_checked_at = ?').run(STALE, STALE);
  let snapshot: unknown;
  mocked(t, url => url.pathname.startsWith('/3/')
    ? Response.json({ ...details(1, 'Film català'), 'watch/providers': snapshot })
    : html([item('Film català', 'film-catala')]));
  await runCatalogSync(db); // append_to_response no ha tornat providers
  assert.equal(dbq.getTitle(db, 'tmdb-movie-1')?.provider_data, OLD_PROVIDER);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-1')?.providers_checked_at, STALE);
  assert.ok(syncStatus(db).lastError);
  assert.equal(dbq.countPendingDetails(db), 1);
  snapshot = { results: { ES: { link: 'https://www.themoviedb.org/movie/1/watch', flatrate: 'malformat' } } };
  await runCatalogSync(db);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-1')?.provider_data, OLD_PROVIDER);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-1')?.providers_checked_at, STALE);
  snapshot = { results: {} };
  await runCatalogSync(db); // mapa sense ES: comprovació vàlida
  assert.equal(dbq.getTitle(db, 'tmdb-movie-1')?.provider_data, null);
  assert.notEqual(dbq.getTitle(db, 'tmdb-movie-1')?.providers_checked_at, STALE);
  assert.equal(dbq.countPendingDetails(db), 0);
  assert.equal(syncStatus(db).lastError, null);
});

test('3Cat substitueix fonts atòmicament, no enllaça doblatges/ambigüitats i conserva còpia en fallades', async (t) => {
  const db = fixture(t);
  add(db, 1, 'Film català');
  add(db, 2, 'Doblada', 'movie', 'en');
  add(db, 3, 'Ambigua');
  add(db, 4, 'Ambigua');
  add(db, 5, 'Sèrie catalana', 'series');
  dbq.upsertTitleSource(db, { titleId: 'tmdb-movie-1', provider: '3cat', kind: 'free', url: 'https://www.3cat.cat/3cat/antic/' });
  dbq.setSyncState(db, 'sources_3cat_last_ok', STALE);
  let broken = true;
  mocked(t, url => url.pathname.includes('pellicules')
    ? broken ? new Response('<html>error</html>') : html([item('Film català', 'nou'), item('Doblada', 'foreign'), item('Ambigua', 'ambigu')])
    : html([item('Sèrie catalana', 'serie', 'series')]));
  await assert.rejects(sync3CatSources(db), /catàleg estructurat/);
  assert.equal(sourceSyncStatus(db).last3CatOk, STALE);
  const oldSource = db.prepare("SELECT url FROM title_sources WHERE title_id = 'tmdb-movie-1'").get();
  assert.deepEqual(oldSource, { url: 'https://www.3cat.cat/3cat/antic/' });
  broken = false;
  db.exec(`CREATE TRIGGER abort_new_source BEFORE INSERT ON title_sources WHEN NEW.url LIKE '%/serie/' BEGIN SELECT RAISE(ABORT, 'prova de rollback'); END;`);
  await assert.rejects(sync3CatSources(db), /rollback/);
  assert.deepEqual(db.prepare("SELECT url FROM title_sources WHERE title_id = 'tmdb-movie-1'").get(), oldSource);
  assert.equal(sourceSyncStatus(db).last3CatOk, STALE);
  db.exec('DROP TRIGGER abort_new_source');
  assert.deepEqual(await sync3CatSources(db), { movies: 3, series: 1, matched: 2 });
  assert.deepEqual(db.prepare('SELECT title_id, url FROM title_sources ORDER BY title_id').all(), [
    { title_id: 'tmdb-movie-1', url: 'https://www.3cat.cat/3cat/nou/video/1234/' },
    { title_id: 'tmdb-series-5', url: 'https://www.3cat.cat/3cat/serie/' },
  ]);
  assert.notEqual(sourceSyncStatus(db).last3CatOk, STALE);
});


test('3Cat grouped programmes and film video IDs require Catalan and reject ambiguous titles', async (t) => {
  const db = fixture(t);
  add(db, 101, 'Original film');
  add(db, 102, 'Original series', 'series');
  add(db, 103, 'Wrong audio');
  add(db, 104, 'Duplicate');
  add(db, 105, 'No poster');
  db.prepare("UPDATE titles SET poster_url = NULL WHERE tmdb_id = 105").run();
  mocked(t, url => url.pathname.includes('pellicules')
    ? html([item('Original film', 'original-film'), { ...item('Wrong audio', 'wrong'), idiomes: [{ id: 'PU_CASTELLA' }] },
      item('Duplicate', 'dup1'), item('Duplicate', 'dup2'), item('No poster', 'no-poster')])
    : html([{ valor: 'O', item: [item('Original series', 'original-series', 'series')] }]));
  const stats = await sync3CatSources(db);
  assert.equal(stats.matched, 3);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-101')?.providers instanceof Array, true);
  assert.equal((dbq.getTitle(db, 'tmdb-movie-101')?.providers as dbq.ProviderEntry[])[0].url, 'https://www.3cat.cat/3cat/original-film/video/1234/');
  assert.equal((dbq.getTitle(db, 'tmdb-series-102')?.providers as dbq.ProviderEntry[])[0].url, 'https://www.3cat.cat/3cat/original-series/');
  assert.equal(dbq.listTitles(db, { direct: true, provider: '3cat', page: 1, limit: 20 }).total, 3);
  assert.equal(dbq.listTitles(db, { q: 'No poster', page: 1, limit: 20 }).total, 1);
  assert.equal(dbq.listTitles(db, { page: 1, limit: 20 }).total, 5);
});


test('search includes missing artwork and folds accents without treating wildcards specially', (t) => {
  const db = fixture(t);
  add(db, 200, 'Merl\u00ed');
  add(db, 201, 'L\u2019altra obra');
  add(db, 202, '100% literal');
  const query = (q: string) => dbq.listTitles(db, { q, page: 1, limit: 20 }).data.map(r => r.tmdb_id);
  assert.deepEqual(query('MERLI'), [200]);
  assert.deepEqual(query("l'altra"), [201]);
  assert.deepEqual(query('%'), [202]);
});


test('a removed TMDb record is deferred, preserves the list, hides old providers and recovers', async (t) => {
  const db = fixture(t); withKey(t); noDiscover(db);
  add(db, 401, 'Previously indexed film', 'movie', 'ca', OLD_PROVIDER);
  db.prepare('UPDATE titles SET details_checked_at = ?, providers_checked_at = ?').run(STALE, STALE);
  db.prepare("INSERT INTO users (id, display_name) VALUES ('u', 'User')").run();
  dbq.setWatchlist(db, 'u', 'tmdb-movie-401', true);
  let removed = true, attempts = 0;
  mocked(t, url => {
    if (url.pathname === '/3/movie/401') {
      attempts++;
      return removed ? new Response('{}', { status: 404 }) : Response.json({ ...details(401, 'Previously indexed film'), 'watch/providers': { results: { ES: { link: 'https://www.themoviedb.org/movie/401/watch', free: [{provider_name:'3Cat'}] } } } });
    }
    return url.pathname.includes('pellicules') ? html([item('Previously indexed film', 'film')]) : html([item('Other series', 'series', 'series')]);
  });
  await runCatalogSync(db);
  assert.equal(syncStatus(db).lastError, null);
  assert.equal(syncStatus(db).missingDetails, 1);
  assert.equal(dbq.countPendingDetails(db), 0);
  assert.deepEqual(dbq.getWatchlistIds(db, 'u'), ['tmdb-movie-401']);
  assert.equal(dbq.getTitle(db, 'tmdb-movie-401')?.provider_data, null);
  assert.equal(dbq.listTitles(db, {provider:'Netflix', page:1, limit:20}).total, 0);
  assert.equal((dbq.getTitle(db, 'tmdb-movie-401')?.providers as dbq.ProviderEntry[])[0].source, '3cat');
  await runCatalogSync(db);
  assert.equal(attempts, 1);
  db.prepare('UPDATE titles SET details_missing_at = ?').run(STALE);
  removed = false;
  await runCatalogSync(db);
  assert.equal(attempts, 2);
  assert.equal(syncStatus(db).missingDetails, 0);
  assert.ok(dbq.getTitle(db, 'tmdb-movie-401')?.provider_data);
  assert.equal(dbq.countPendingDetails(db), 0);
});

test('provider filters and detail expose only fresh exact verified source URLs', t => {
  const db = fixture(t);
  add(db, 701, 'Verified', 'movie', 'ca', OLD_PROVIDER);
  add(db, 702, 'Stale', 'series', 'ca', OLD_PROVIDER);
  add(db, 703, 'Search only', 'movie', 'ca', OLD_PROVIDER);
  add(db, 704, 'Impostor', 'series', 'ca', OLD_PROVIDER);
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-701',provider:'3cat',kind:'free',url:'https://www.3cat.cat/3cat/film/video/4567/'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-series-702',provider:'3cat',kind:'free',url:'https://www.3cat.cat/3cat/serie/'});
  db.prepare("UPDATE title_sources SET updated_at=? WHERE title_id='tmdb-series-702'").run(STALE);
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-703',provider:'3cat',kind:'free',url:'https://www.3cat.cat/cercador/?text=film'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-series-704',provider:'3cat',kind:'free',url:'https://www.3cat.cat.example.org/3cat/serie/'});
  for (const id of ['tmdb-series-702','tmdb-movie-703','tmdb-series-704']) assert.deepEqual(dbq.getTitle(db,id)?.providers,[]);
  assert.equal(dbq.listTitles(db,{provider:'Netflix',page:1,limit:20}).total,0);
  assert.equal(dbq.listTitles(db,{provider:'3cat',page:1,limit:20}).total,1);
  assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:20}).total,1);
  assert.deepEqual(dbq.sourceStats(db),{'3cat':1});
});
test('Netflix requires exact heading and year, original audio, availability, not subtitles', () => {
  const card='<h1>Casa en flames</h1><li>2024</li><div aria-label="Suscr\u00edbete a Netflix o reactiva tu suscripci\u00f3n."></div><h4>Audio</h4><span>Catal\u00e1n [V.O.] y Espa\u00f1ol</span>';
  assert.ok(netflixVerified(card,'Casa en flames',2024));
  assert.equal(netflixVerified(card,'Different',2024),false);
  assert.equal(netflixVerified(card,'Casa en flames',2020),false);
  assert.equal(netflixVerified(card.replace('<h4>Audio','<h4>Subt\u00edtulos'),'Casa en flames',2024),false);
  assert.equal(netflixVerified(card+'Este t\u00edtulo no puede verse en tu pa\u00eds','Casa en flames',2024),false);
  assert.equal(netflixVerified(card.replace('[V.O.]',''),'Casa en flames',2024),true);
  assert.equal(netflixVerified(card.replace('[V.O.]','- Audiodescripci\u00f3n'),'Casa en flames',2024),false);
});
test('Netflix sync removes a verified link as soon as the platform reports unavailable', async t => {
  const db=fixture(t);
  add(db,1218193,'Casa en flames');
  db.prepare("UPDATE titles SET year=2024 WHERE tmdb_id=1218193").run();
  let missing=false;
  mocked(t,url=>{
    const response=new Response('<h1>Casa en flames</h1><li>2024</li><div aria-label="Suscr\u00edbete a Netflix o reactiva tu suscripci\u00f3n."></div><h4>Audio</h4><span>Catal\u00e1n [V.O.]</span>'+ (missing?'no puede verse en tu pa\u00eds':''));
    Object.defineProperty(response,'url',{value:url.href});
    return response;
  });
  await syncNetflixSources(db);
  assert.equal((dbq.getTitle(db,'tmdb-movie-1218193')?.providers as dbq.ProviderEntry[])[0].url,'https://www.netflix.com/es/title/81698637');
  missing=true;
  await syncNetflixSources(db);
  assert.deepEqual(dbq.getTitle(db,'tmdb-movie-1218193')?.providers,[]);
});

test('Apple store requires Spain identity, current offer, and explicit Catalan audio', () => {
  const valid = {trackId:1773439199,trackName:'Alcarr\u00e0s',country:'ESP',releaseDate:'2022-03-19',trackPrice:8.99};
  const check=(r:Record<string,unknown>)=>appleOffer(r,1773439199,'Alcarr\u00e0s',2022);
  assert.equal(check(valid),'buy');
  assert.equal(check({...valid,trackRentalPrice:3.99}),'rent');
  for(const r of [{...valid,country:'USA'},{...valid,trackName:'Other'},{...valid,trackId:1},{...valid,releaseDate:'2023-01-01'},{...valid,trackPrice:0}])assert.equal(check(r),null);
  const card='<dt data-testid="languages-audio">Audio</dt><dd><span>Espa\u00f1ol (Espa\u00f1a) (AAC), Catal\u00e1n (Espa\u00f1a) (AAC, Dolby&nbsp;5.1)</span></dd>';
  assert.ok(appleCatalanAudio(card));
  assert.ok(appleCatalanAudio('<dt data-testid="languages-audio">Audio</dt><dd>Catal\u00e1n (\u2068Dolby&nbsp;5.1\u2069, AAC)</dd>'));
  assert.equal(appleCatalanAudio(card.replace('languages-audio','languages-original')),false);
  assert.equal(appleCatalanAudio(card.replace('languages-audio','languages-subtitles')),false);
  assert.equal(appleCatalanAudio(card.replace('Catal\u00e1n','Franc\u00e9s')),false);
  assert.equal(appleCatalanAudio('<dt data-testid="languages-audio">Audio</dt><dd>Catal\u00e1n - Audiodescripci\u00f3n</dd>'),false);
});
test('Apple provider exposes only exact version-specific regional URLs', t=>{
  const db=fixture(t);
  add(db,804251,'Alcarr\u00e0s');add(db,804252,'Other');
  const url='https://tv.apple.com/es/movie/alcarras/umc.cmc.3g6hebxy1plmpi22c7158fx6p?playableId=tvs.sbd.9001:1773439199';
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-804251',provider:'apple',kind:'buy',url});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-804252',provider:'apple',kind:'buy',url:url.split('?')[0]});
  assert.equal(dbq.listTitles(db,{provider:'apple',page:1,limit:20}).total,1);
  assert.deepEqual(dbq.getTitle(db,'tmdb-movie-804252')?.providers,[]);
  assert.equal((dbq.getTitle(db,'tmdb-movie-804251')?.providers as dbq.ProviderEntry[])[0].url,url);
});

test('RTVE only accepts the actual Catalan technical language and exact full video edition', () => {
  const film={name:'Incerta glòria',type:'movie' as const,assetId:15927472,path:'cinema-en-catala/incerta-gloria-vo/15927472/'};
  const metadata={ '@type':'Movie',name:film.name,inLanguage:'ca',expires:'2032-04-16T22:35:00+02:00',video:{name:film.name,duration:'PT1H50M57S',embedUrl:'https://www.rtve.es/drmn/embed/video/15927472'}};
  const card='<h1><strong>Incerta glòria</strong></h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset=15927472 data-setup=\'{"id":15927472,"idAsset":"15927472","isLive":false}\'></div><script type="application/ld+json">'+JSON.stringify(metadata)+'</script>';
  const now=Date.parse('2026-12-31');
  assert.equal(rtveVerified(card,film,now),true);
  assert.equal(rtveVerified(card.replace('<dt>Idiomes','<dt>Subtítols'),film,now),false);
  assert.equal(rtveVerified(card.replace('Catalán','Castellano'),film,now),false);
  assert.equal(rtveVerified(card.replace('"inLanguage":"ca"','"inLanguage":"es"'),film,now),false);
  assert.equal(rtveVerified(card.replace('PT1H50M57S','PT2M'),film,now),false);
  assert.equal(rtveVerified(card.replace('PT1H50M57S','PT55M3S'),film,now),false);
  assert.equal(rtveVerified(card.replace('PT1H50M57S','PT55M3S'),{...film,minDurationSeconds:3300},now),true);
  assert.equal(rtveVerified(card.replace('PT1H50M57S','PT2M'),{...film,minDurationSeconds:3300},now),false);
  assert.equal(rtveVerified(card.replace('data-idasset=15927472','data-idasset=99'),film,now),false);
  assert.equal(rtveVerified(card.replace('2032-04-16','2025-04-16'),film,now),false);
  assert.equal(rtveVerified(card+'vídeo no está disponible',film,now),false);
  assert.equal(rtveVerified(card,{...film,name:'Different'},now),false);
});

test('RTVE programme requires the programme identity, Catalan language and direct episode action',()=>{
  const series={name:'Bany compartit',type:'series' as const,programmeId:125570,path:'bany-compartit/'};
  const card='<h1>Bany compartit</h1><dt>Idioma</dt><dd>Catalán</dd><div data-idprograma=125570 ></div><a class="goto_media" href="https://www.rtve.es/play/videos/bany-compartit/capitol-1/5380485/"><em>Mira-ho ara</em></a><script type="application/ld+json">{"@type":"TVSeries","name":"Bany compartit","inLanguage":"ca"}</script>';
  assert.equal(rtveVerified(card.replace('<dt>Idioma','<dt>Idiomes'),series),true);
  assert.equal(rtveVerified(card.replace('<dt>Idioma','<dt>Idiomes').replace('Mira-ho ara','Tràiler'),series),false);
  assert.equal(rtveVerified(card.replace('<dt>Idioma','<dt>Idiomes').replace('data-idprograma=125570','data-idprograma=123'),series),false);
});

test('RTVE provider exposes only exact fresh episode or movie links of the correct type', t=>{
  const db=fixture(t);
  add(db,981,'Film');
  add(db,982,'Search');
  add(db,983,'Series','series');
  add(db,984,'Wrong','movie');
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-981',provider:'rtve',kind:'free',url:'https://www.rtve.es/play/videos/cinema-en-catala/film/123/'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-982',provider:'rtve',kind:'free',url:'https://www.rtve.es/play/colecciones/film/123/'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-series-983',provider:'rtve',kind:'free',url:'https://www.rtve.es/play/videos/series/'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-984',provider:'rtve',kind:'free',url:'https://www.rtve.es/play/videos/series/'});
  assert.equal(dbq.listTitles(db,{provider:'rtve',page:1,limit:20}).total,2);
  assert.deepEqual(dbq.sourceStats(db),{rtve:2});
  assert.equal((dbq.getTitle(db,'tmdb-movie-981')?.providers as dbq.ProviderEntry[])[0].name,'RTVE Play');
});

test('RTVE revalidates the exact mapped edition and removes it if the language changes',async t=>{
  const db=fixture(t);
  add(db,436828,'Incerta glòria');
  db.prepare("UPDATE titles SET year=2017 WHERE id='tmdb-movie-436828'").run();
  const url='https://www.rtve.es/play/videos/cinema-en-catala/incerta-gloria-vo/15927472/';
  let language='Catalán';
  mocked(t,u=>{
    assert.equal(u.href,url);
    const card='<h1>Incerta glòria</h1><dt>Idiomes</dt><dd>'+language+'</dd><div data-idasset=15927472 data-setup=\'{"id":15927472,"idAsset":"15927472","isLive":false}\'></div><script type="application/ld+json">{"@type":"Movie","name":"Incerta glòria","inLanguage":"ca","video":{"name":"Incerta glòria","duration":"PT1H50M57S","embedUrl":"https://www.rtve.es/drmn/embed/video/15927472"}}</script>';
    const r=new Response(card);Object.defineProperty(r,'url',{value:url});return r;
  });
  await syncRtveSources(db);
  assert.equal((dbq.getTitle(db,'tmdb-movie-436828')?.providers as dbq.ProviderEntry[])[0].url,url);
  language='Castellano';
  await syncRtveSources(db);
  assert.deepEqual(dbq.getTitle(db,'tmdb-movie-436828')?.providers,[]);
});

test('MUBI verifies current Spain catalogue, precise edition and actual original Catalan audio',()=>{
  const candidate={filmId:165181,slug:'summer-1993-2017',originalTitle:'Estiu 1993',year:2017};
  const edition={film_id:165181,availability:'live',available_at:'2026-09-24T22:00:00Z',availability_ends_at:'2028-03-24T23:00:00Z',expires_at:'2028-03-25T11:00:00Z',offered:[{type:'catalogue'}],playback_languages:{audio_options:['Catalán (Original)','Español (Europa)'],original_audio_language:'Catalán',media_options:{duration:5721}}};
  const card=(c:unknown=edition,country='ES',year=2017)=>'<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{httpContext:{'Client-Country':country},pageProps:{initFilm:{id:165181,slug:candidate.slug,original_title:candidate.originalTitle,year,consumable:c}}}})+'</script>';
  const now=Date.parse('2026-12-31');
  assert.equal(mubiVerified(card(),candidate,now),true);
  assert.equal(mubiVerified(card({...edition,playback_languages:{...edition.playback_languages,audio_options:['Catalán']}}),candidate,now),true);
  assert.equal(mubiVerified(card(edition,'ES',2016),{...candidate,displayYear:2016},now),true);
  assert.equal(mubiVerified(card(null),candidate,now),false);
  assert.equal(mubiVerified(card(edition,'US'),candidate,now),false);
  assert.equal(mubiVerified(card(edition,'ES',2018),candidate,now),false);
  assert.equal(mubiVerified(card({...edition,availability:'upcoming'}),candidate,now),false);
  assert.equal(mubiVerified(card({...edition,availability_ends_at:'2026-12-30'}),candidate,now),false);
  assert.equal(mubiVerified(card({...edition,offered:[]}),candidate,now),false);
  assert.equal(mubiVerified(card({...edition,playback_languages:{...edition.playback_languages,audio_options:['Español'],subtitle_options:['Catalán']}}),candidate,now),false);
  assert.equal(mubiVerified(card({...edition,playback_languages:{...edition.playback_languages,media_options:{duration:120}}}),candidate,now),false);
});

test('MUBI provider accepts exact Spain film URL only',t=>{
  const db=fixture(t);
  add(db,990,'Film');
  add(db,991,'Other region');
  add(db,992,'Search');
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-990',provider:'mubi',kind:'flatrate',url:'https://mubi.com/es/es/films/film'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-991',provider:'mubi',kind:'flatrate',url:'https://mubi.com/es/us/films/film'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-992',provider:'mubi',kind:'flatrate',url:'https://mubi.com/es/es/showing'});
  assert.equal(dbq.listTitles(db,{provider:'mubi',page:1,limit:20}).total,1);
  assert.deepEqual(dbq.sourceStats(db),{mubi:1});
  assert.equal((dbq.getTitle(db,'tmdb-movie-990')?.providers as dbq.ProviderEntry[])[0].name,'MUBI');
});

test('MUBI sync withdraws expired or unavailable titles and ignores a non-original catalogue entry',async t=>{
  const db=fixture(t);
  add(db,438634,'Estiu 1993');
  add(db,575440,'Els dies que vindran','movie','es');
  db.prepare("UPDATE titles SET year=2017 WHERE id='tmdb-movie-438634'").run();
  db.prepare("UPDATE titles SET year=2019 WHERE id='tmdb-movie-575440'").run();
  const url='https://mubi.com/es/es/films/summer-1993-2017';
  let active=true;
  mocked(t,u=>{
    assert.equal(u.href,url);
    const film={id:165181,slug:'summer-1993-2017',original_title:'Estiu 1993',year:2017,consumable:active?{film_id:165181,availability:'live',available_at:'2020-01-01',availability_ends_at:'2099-01-01',expires_at:'2099-01-02',offered:[{type:'catalogue'}],playback_languages:{audio_options:['Catalán (Original)'],original_audio_language:'Catalán',media_options:{duration:5721}}}:null};
    const r=new Response('<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{httpContext:{'Client-Country':'ES'},pageProps:{initFilm:film}}})+'</script>');
    Object.defineProperty(r,'url',{value:url}); return r;
  });
  await syncMubiSources(db);
  assert.equal((dbq.getTitle(db,'tmdb-movie-438634')?.providers as dbq.ProviderEntry[])[0].url,url);
  active=false;
  await syncMubiSources(db);
  assert.deepEqual(dbq.getTitle(db,'tmdb-movie-438634')?.providers,[]);
});

test('CaixaForum+ checks specific title, active playback action, exact duration/year, and audio rather than subtitles',()=>{
  const v={slug:'constel-lacio-portabella',asset:'6364638584112',name:'Constel·lació Portabella',year:2024,minutes:88};
  const page='<link rel="canonical" href="https://caixaforumplus.org/v/constel-lacio-portabella"><button class="p-capsule__start-watch u-button u-button--primary">Empezar a ver</button><button data-share-action="share_video" data-share-id="6364638584112" data-share-name="Constel·lació Portabella">Share</button><div class="p-capsule__duration">Duración: 1h 28min</div><div class="p-capsule__audioValues"><div class="p-capsule__audioValue">Español</div><div class="p-capsule__audioValue">Catalán</div></div><div class="p-capsule__subtitlesValue">Catalán</div><div class="p-capsule__synopsis-content">España, 2024</div>';
  assert.equal(caixaVideoVerified(page,v),true);
  assert.equal(caixaVideoVerified(page.replace('p-capsule__start-watch u-button u-button--primary"','p-capsule__start-watch u-button u-button--primary" disabled="disabled"'),v),false);
  assert.equal(caixaVideoVerified(page.replace('audioValue">Catalán','audioValue">Francés'),v),false);
  assert.equal(caixaVideoVerified(page.replace('6364638584112','12345'),v),false);
  assert.equal(caixaVideoVerified(page.replace('1h 28min','2min'),v),false);
  assert.equal(caixaVideoVerified(page.replace('1h 28min','1h'),{...v,minutes:60}),true);
  assert.equal(caixaVideoVerified(page.replace('1h 28min','1h'),v),false);
  assert.equal(caixaVideoVerified(page.replace('1h 28min','h'),{...v,minutes:60}),false);
  assert.equal(caixaVideoVerified(page.replace('España, 2024','España, 2023'),v),false);
  assert.equal(caixaVideoVerified(page.replace('constel-lacio-portabella','wrong'),v),false);
});

test('CaixaForum+ collection requires the exact show identity and all five episode links',()=>{
  const page='<link rel="canonical" href="https://caixaforumplus.org/c/el-poder-femenino-en-el-cine"><button class="p-collection__start-watch u-button u-button--primary">Empezar a ver</button><button data-share-action="share_collection" data-share-id="251" data-share-name="El poder femenino en el cine">Share</button>'+['sobre-el-amor','sobre-la-creacion','sobre-el-deseo','sobre-el-pecat','sobre-la-transformacion'].map(e=>'<a href="/v/'+e+'">Episode</a>').join('');
  assert.equal(caixaSeriesVerified(page),true);
  assert.equal(caixaSeriesVerified(page.replace('sobre-el-deseo','different')),false);
  assert.equal(caixaSeriesVerified(page.replace('share_collection','share_video')),false);
});

test('CaixaForum+ accepts only correct official title URL types',t=>{
  const db=fixture(t);
  add(db,995,'Film');add(db,996,'Series','series');add(db,997,'Invalid');add(db,998,'Other');
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-995',provider:'caixaforum',kind:'free',url:'https://caixaforumplus.org/v/film'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-series-996',provider:'caixaforum',kind:'free',url:'https://caixaforumplus.org/c/series'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-997',provider:'caixaforum',kind:'free',url:'https://caixaforumplus.org/c/collection'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-998',provider:'caixaforum',kind:'free',url:'https://caixaforumplus.org/d/genre'});
  assert.equal(dbq.listTitles(db,{provider:'caixaforum',page:1,limit:10}).total,2);
  assert.deepEqual(dbq.sourceStats(db),{caixaforum:2});
});

test('availability inventory distinguishes hints, unchecked and verified titles without exposing user data',t=>{
  const db=fixture(t);
  add(db,981,'Verified','movie','ca',OLD_PROVIDER);
  add(db,982,'No hint','movie');
  add(db,983,'Stale offer','movie','ca',OLD_PROVIDER);
  add(db,984,'Unchecked','movie');
  add(db,985,'Foreign','movie','es',OLD_PROVIDER);
  db.prepare("UPDATE titles SET providers_checked_at='2026-01-01' WHERE tmdb_id IN (981,982,983,985)").run();
  db.prepare("UPDATE titles SET providers_checked_at=NULL WHERE tmdb_id=984").run();
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-981',provider:'netflix',kind:'flatrate',url:'https://www.netflix.com/es/title/12345'});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-983',provider:'netflix',kind:'flatrate',url:'https://www.netflix.com/es/title/67890'});
  db.prepare("UPDATE title_sources SET updated_at=datetime('now','-8 days') WHERE title_id='tmdb-movie-983'").run();
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-982',provider:'filmin',kind:'link',url:'https://www.filmin.es/'});
  db.prepare("INSERT INTO users (id,display_name) VALUES ('private-user','PRIVATE TEST')").run();
  db.pragma('query_only=ON');
  const audit=dbq.availabilityAudit(db);
  assert.deepEqual(audit.summary,{titles:4,verifiedTitles:1,verifiedLinks:1,unverifiedTitles:3,titlesWithLeads:2,titlesWithoutHints:1,titlesWithoutProviderCheck:1,cinemaTitles:0,cinemaSessions:0,titlesWithoutAnyLink:3});
  assert.equal(audit.titles.find(x=>x.id==='tmdb-movie-983')?.availability,'not_verified');
  assert.deepEqual(audit.titles.find(x=>x.id==='tmdb-movie-983')?.tmdb_provider_hints,['Netflix']);
  assert.ok(!JSON.stringify(audit).includes('PRIVATE TEST'));
  assert.ok(!JSON.stringify(audit).includes('https://www.filmin.es/'));
});

test('3Cat documentaries require exact canonical, live video identity, Catalan audio and valid expiry',async()=>{
  const {documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
  const film='https://www.3cat.cat/3cat/documental/video/1001/';
  const serie='https://www.3cat.cat/3cat/documentals/';
  const page=(url:string,p:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:p}})+'</script>';
  const v={id:1001,titol:'Documental català',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:45:00:00',idiomes:[{id:'PU_CATALA'}]};
  const movie=(patch:Record<string,unknown>={})=>page(film,{layout:{structure:[{finalProps:{...v,...patch}}]}});
  assert.equal(documentaryVideoVerified(movie(),film,1001,'Documental català'),true);
  assert.equal(documentaryVideoVerified(movie({idiomes:[{id:'PU_CASTELLA'}]}),film,1001,'Documental català'),false);
  assert.equal(documentaryVideoVerified(movie({state:'OFF'}),film,1001),false);
  assert.equal(documentaryVideoVerified(movie({dataCaducitat:'01/01/2020'}),film,1001),false);
  assert.equal(documentaryVideoVerified(movie(),film,1002),false);
  const p={mappingProgramaSlug:{id:200},layout:{structure:[{finalProps:{titol:'Documentals'}},{finalProps:{programaId:200,tipologia:'DTY_VIDEO_MM',nombonic:'documental',linkId:1001}}]}};
  assert.deepEqual(documentaryEpisode(page(serie,p),serie,200,'Documentals'),{url:film,id:1001});
  assert.equal(documentaryEpisode(page(serie,p),serie,201,'Documentals'),null);
  assert.equal(documentaryEpisode(page(serie,p),serie,200,'Wrong'),null);
});

test('3Cat supplemental documentaries coexist with the base catalogue and a provider block does not remove base links',async t=>{
  const db=fixture(t);
  add(db,981,'Base film');
  add(db,1862534,'Infàncies líquides');
  db.prepare('UPDATE titles SET year=2026 WHERE tmdb_id=1862534').run();
  const url='https://www.3cat.cat/3cat/infancies-liquides/video/6440952/';
  let block=false;
  mocked(t,u=>{
    if(u.pathname==='/3cat/tot-cataleg/pellicules/')return html([item('Base film','base-film','movie')]);
    if(u.pathname==='/3cat/tot-cataleg/series/')return html([item('Not in catalogue','other','series')]);
    if(u.href===url){
      if(block)return new Response('blocked',{status:403});
      const v={id:6440952,titol:'Infàncies líquides',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:50:00:00',idiomes:[{id:'PU_CATALA'}]};
      const r=new Response('<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout:{structure:[{finalProps:v}]}}}})+'</script>');
      Object.defineProperty(r,'url',{value:url});
      return r;
    }
    throw Error('unexpected '+u);
  });
  assert.equal((await sync3CatSources(db)).matched,2);
  assert.deepEqual(dbq.sourceStats(db),{'3cat':2});
  block=true;
  assert.equal((await sync3CatSources(db)).matched,1);
  assert.deepEqual(dbq.sourceStats(db),{'3cat':2});
  assert.equal(sourceSyncStatus(db).last3CatError,'3Cat documentals HTTP 403');
});

test('Cinema open data matches only original Catalan films, future VO screenings and exact venues',async t=>{
  const {collectCinemaSessions}=await import('./catalog/cinema');
  const db=fixture(t);
  add(db,101,'Film original');add(db,102,'Film subtitulat','movie','ca');add(db,103,'Film doblat','movie','es');
  add(db,104,'Film original','series');
  const today=dbq.cinemaDay(),d=today.split('-').reverse().join('/');
  const past='01/01/2020';
  const root=(file:string,children:string,generated=today+'T09:00:00')=>'<dataroot xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="'+file+'.xsd" generated="'+generated+'">'+children+'</dataroot>';
  const film=(id:number,name:string,lang:string)=>'<FILM><IDFILM>'+id+'</IDFILM><TITOL>'+name+'</TITOL><ORIGINAL>'+name+'</ORIGINAL><ANY>2020</ANY><IDIOMA_x0020_ORIGINAL>'+lang+'</IDIOMA_x0020_ORIGINAL></FILM>';
  const cinema=(id:number,name:string,city:string,address:string)=>'<CINEMES><CINEID>'+id+'</CINEID><CINENOM>'+name+'</CINENOM><LOCALITAT>'+city+'</LOCALITAT><CINEADRECA>'+address+'</CINEADRECA><COMARCA>Barcelonès</COMARCA></CINEMES>';
  const session=(id:number,title:string,venue:number,name:string,city:string,date:string,version:string)=>'<SESSIONS><IDFILM>'+id+'</IDFILM><CINEID>'+venue+'</CINEID><TITOL>'+title+'</TITOL><CINENOM>'+name+'</CINENOM><LOCALITAT>'+city+'</LOCALITAT><ses_data>'+date+'</ses_data><ORDRESESSIO>'+date.split('/').reverse().join('')+'</ORDRESESSIO><ver>'+version+'</ver></SESSIONS>';
  const f=root('provacin',film(1,'Film original','català')+film(2,'Film subtitulat','anglès')+film(3,'Film doblat','anglès'));
  const c=root('cinemes',cinema(1,'Sala &amp; cinema','Barcelona','Carrer 1')+cinema(2,'Pendent de confirmar','Pendent de confirmar','--'));
  const good=session(1,'Film original',1,'Sala &amp; cinema','Barcelona',d,'VO');
  const XML=root('film_sessions',good+good+session(1,'Film original',1,'Sala &amp; cinema','Barcelona',past,'VO')+session(2,'Film subtitulat',1,'Sala &amp; cinema','Barcelona',d,'VOSC')+session(3,'Film doblat',1,'Sala &amp; cinema','Barcelona',d,'VD')+session(1,'Film original',2,'Pendent de confirmar','Pendent de confirmar',d,'VO'));
  const results=collectCinemaSessions(db,[f,c,XML]);
  assert.equal(results.rows.length,1);
  assert.equal(results.rows[0].titleId,'tmdb-movie-101');
  assert.equal(results.rows[0].venue,'Sala & cinema');
  dbq.replaceCinemaSessions(db,results.rows);
  const links=dbq.getCinemaSessions(db,'tmdb-movie-101');
  assert.equal(links.length,1);assert.equal(links[0].url,'https://www.gencat.cat/llengua/cinema/sessions_film.html?film=1&captacine=1&captadata='+d);
  assert.equal(links[0].version,'VO');assert.equal(dbq.listTitles(db,{cinema:true,page:1,limit:10}).total,1);
  assert.equal(dbq.listTitles(db,{direct:true,page:1,limit:10}).total,0);
  assert.equal(dbq.availabilityAudit(db).summary.titlesWithoutAnyLink,2);
  assert.throws(()=>collectCinemaSessions(db,[f,c,root('film_sessions',good,'2020-01-01T10:00:00')]),/desactualitzada/);
  assert.throws(()=>collectCinemaSessions(db,[f,c,'<!DOCTYPE x [<!ENTITY x SYSTEM "file:///etc/passwd">]>'+XML]),/XML/);
  assert.equal(dbq.getCinemaSessions(db,'tmdb-movie-101').length,1);
  db.prepare("UPDATE cinema_sessions SET checked_at=datetime('now','-49 hours')").run();
  assert.equal(dbq.getCinemaSessions(db,'tmdb-movie-101').length,0);
  assert.equal(dbq.listTitles(db,{cinema:true,page:1,limit:10}).total,0);
  dbq.replaceCinemaSessions(db,results.rows);
  dbq.replaceCinemaSessions(db,collectCinemaSessions(db,[f,c,root('film_sessions','')]).rows);
  assert.equal(dbq.cinemaStats(db).sessions,0);
});

test('Cinema refuses ambiguous near-identical works and identifies the corroborated release edition',async t=>{
  const {collectCinemaSessions}=await import('./catalog/cinema');
  const db=fixture(t);
  add(db,1474225,'Viva');db.prepare("UPDATE titles SET year=2026 WHERE tmdb_id=1474225").run();
  add(db,111,'Viva'); // 2020, not the 2025 production
  const day=dbq.cinemaDay(),d=day.split('-').reverse().join('/');
  const root=(file:string,content:string)=>'<dataroot xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="'+file+'.xsd" generated="'+day+'T08:00:00">'+content+'</dataroot>';
  const film='<FILM><IDFILM>40830</IDFILM><TITOL>Viva</TITOL><ORIGINAL>Viva</ORIGINAL><ANY>2025</ANY><DIRECCIO>Aina Clotet</DIRECCIO><ESTRENA>19/06/2026</ESTRENA><IDIOMA_x0020_ORIGINAL>català (88 %); anglès</IDIOMA_x0020_ORIGINAL></FILM>';
  const venue='<CINEMES><CINEID>1</CINEID><CINENOM>Sala</CINENOM><LOCALITAT>Barcelona</LOCALITAT><CINEADRECA>Carrer</CINEADRECA></CINEMES>';
  const session='<SESSIONS><IDFILM>40830</IDFILM><CINEID>1</CINEID><TITOL>Viva</TITOL><CINENOM>Sala</CINENOM><LOCALITAT>Barcelona</LOCALITAT><ses_data>'+d+'</ses_data><ORDRESESSIO>'+day.replace(/-/g,'')+'</ORDRESESSIO><ver>VO</ver></SESSIONS>';
  assert.equal(collectCinemaSessions(db,[root('provacin',film),root('cinemes',venue),root('film_sessions',session)]).rows[0].titleId,'tmdb-movie-1474225');
  assert.equal(collectCinemaSessions(db,[root('provacin',film.replace('Aina Clotet','Other')),root('cinemes',venue),root('film_sessions',session)]).rows.length,0);
});

test('new provider links require exact official URLs and expire after two days', (t) => {
  const db=fixture(t);
  add(db,1,'Original'); add(db,2,'Series','series'); add(db,3,'Foreign','movie','en');
  const prime='https://www.primevideo.com/-/es/detail/0J34NDB5QDTFXRSDZDZM4SAWZP?tr=es';
  const filmin='https://www.filmin.cat/curt/ca-nostra';
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1',provider:'primevideo',kind:'flatrate',url:prime});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1',provider:'filmin',kind:'flatrate',url:filmin});
  dbq.upsertTitleSource(db,{titleId:'tmdb-series-2',provider:'filmin',kind:'flatrate',url:filmin});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-3',provider:'filmin',kind:'flatrate',url:filmin});
  assert.deepEqual(dbq.sourceStats(db),{filmin:1,primevideo:1});
  db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='primevideo'").run();
  assert.deepEqual(dbq.sourceStats(db),{filmin:1});
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1',provider:'filmin',kind:'flatrate',url:'https://www.filmin.es/peliculas'});
  assert.deepEqual(dbq.sourceStats(db),{});
});
test('catalogue startup does not rescan providers on each redeploy',async()=>{
  const {catalogStartupDelay}=await import('./catalog/sync');
  const now=Date.parse('2026-12-31T12:00:00Z');
  const today=(minutes:number)=>new Date(now-minutes*60_000).toISOString();
  assert.equal(catalogStartupDelay(null,null,now),1500);
  assert.equal(catalogStartupDelay(today(8),today(5),now),23*3600_000+55*60_000);
  assert.equal(catalogStartupDelay(today(5),today(60),now),25*60_000);
  assert.equal(catalogStartupDelay(today(31),null,now),1500);
  assert.equal(catalogStartupDelay(today(1442),today(1441),now),1500);
  assert.equal(catalogStartupDelay('invalid','invalid',now),1500);
});
test('SX3 canonical alias and shorter episodes require individually audited options',async()=>{
  const {documentaryVideoVerified}=await import('./catalog/threecat-doc');
  const url='https://www.3cat.cat/3cat/t1xc1/video/6312359/';
  const canonical='https://www.3cat.cat/tv3/sx3/t1xc1/video/6312359/';
  const video={id:6312359,titol:'Origen de la vida',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:04:22:21',programa:'72076',idiomes:[{id:'PU_CATALA'}]};
  const html=(can=canonical)=>'<link rel="canonical" href="'+can+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout:{structure:[{finalProps:video}]}}}})+'</script>';
  assert.equal(documentaryVideoVerified(html(),url,6312359,undefined,new Date(),72076),false);
  assert.equal(documentaryVideoVerified(html(),url,6312359,undefined,new Date(),72076,{allowSx3Alias:true}),false);
  assert.equal(documentaryVideoVerified(html(),url,6312359,undefined,new Date(),72076,{allowSx3Alias:true,minDurationSeconds:180}),true);
  assert.equal(documentaryVideoVerified(html(canonical.replace('6312359','123')),url,6312359,undefined,new Date(),72076,{allowSx3Alias:true,minDurationSeconds:180}),false);
  assert.equal(documentaryVideoVerified(html(),url,6312359,undefined,new Date(),123,{allowSx3Alias:true,minDurationSeconds:180}),false);
});
test('Movistar exact signed-in-independent offer is shown with Goita evidence and expires', (t)=>{
 const db=fixture(t);
 add(db,1653854,'Cap al cel');
 const url='https://www.movistarplus.es/cine/cap-al-cel/ficha?id=4445910&tipo=E';
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1653854',provider:'movistar',kind:'flatrate',url});
 const p=(dbq.getTitle(db,'tmdb-movie-1653854')?.providers as dbq.ProviderEntry[])[0];
 assert.equal(p.url,url); assert.equal(p.audio,'ca'); assert.equal(p.evidence_url,'https://goitaquefanara.cat/item/WgfDRqIB1MZFvS6qsiPz');
 assert.deepEqual(dbq.sourceStats(db),{movistar:1});
 db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='movistar'").run();
 assert.deepEqual(dbq.sourceStats(db),{});
 dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1653854',provider:'movistar',kind:'flatrate',url:'https://www.movistarplus.es/cine/'});
 assert.deepEqual(dbq.sourceStats(db),{});
});
test('targeted 3Cat batch leaves all earlier sources untouched and fetches only requested candidates',async t=>{
  const {syncDocumentaryCandidates}=await import('./catalog/threecat-doc');
  const db=fixture(t);
  add(db,1862534,'Infancies liquides'); add(db,1304592,'Atrapats per la pantalla'); add(db,1,'Prior');
  db.prepare('UPDATE titles SET year=2026 WHERE tmdb_id=1862534').run();
  db.prepare('UPDATE titles SET year=2024 WHERE tmdb_id=1304592').run();
  dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1',provider:'3cat',kind:'free',url:'https://www.3cat.cat/3cat/prior/'});
  const old=db.prepare("SELECT * FROM title_sources WHERE title_id='tmdb-movie-1'").get();
  const url='https://www.3cat.cat/3cat/atrapats-per-la-pantalla/video/6287423/';
  let requests=0,blocked=false;
  mocked(t,u=>{
    requests++;assert.equal(u.href,url);
    if(blocked)return new Response('blocked',{status:429});
    const v={id:6287423,titol:'Atrapats per la pantalla',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:50:00:00',idiomes:[{id:'PU_CATALA'}]};
    const r=new Response('<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout:{structure:[{finalProps:v}]}}}})+'</script>');
    Object.defineProperty(r,'url',{value:url});return r;
  });
  assert.deepEqual(await syncDocumentaryCandidates(db,['tmdb-movie-1304592']),{verified:['tmdb-movie-1304592'],unverified:[]});
  assert.equal(requests,1);
  assert.deepEqual(db.prepare("SELECT * FROM title_sources WHERE title_id='tmdb-movie-1'").get(),old);
  const added=db.prepare("SELECT * FROM title_sources WHERE title_id='tmdb-movie-1304592'").get();
  blocked=true;
  await assert.rejects(syncDocumentaryCandidates(db,['tmdb-movie-1304592']),/HTTP 429/);
  assert.deepEqual(db.prepare("SELECT * FROM title_sources WHERE title_id='tmdb-movie-1304592'").get(),added);
  await assert.rejects(syncDocumentaryCandidates(db,['tmdb-movie-1']),/Invalid/);
  assert.equal(requests,2);
});
test('3Cat targeted follow-up registers ten individually audited candidates with exact movie and programme identity',async()=>{
  const {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
  for(const id of ['tmdb-series-295487','tmdb-series-74406','tmdb-movie-1602844','tmdb-movie-1403398','tmdb-movie-335293','tmdb-movie-1767951','tmdb-movie-396780','tmdb-movie-1510792','tmdb-movie-1296580','tmdb-series-296615'])
    assert.ok(documentaryCandidateIds.has(id),id);
  const url='https://www.3cat.cat/3cat/el-monoleg-de-lany-edicio-de-lux/video/6377724/';
  const page=(canonical:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+canonical+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
  const fullVideo={id:6377724,titol:'Any 2025: Edició de Lux',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'01:03:00:00',idiomes:[{id:'PU_CATALA'}]};
  assert.equal(documentaryVideoVerified(page(url,[fullVideo]),url,6377724,fullVideo.titol),true);
  assert.equal(documentaryVideoVerified(page(url,[fullVideo]),url,6316935,'Any 2024 - "El 24"'),false);
  const seriesUrl='https://www.3cat.cat/3cat/dopamina/';
  const programme=page(seriesUrl,[{nomPrograma:'Dopamina'},{programaId:68056,tipologia:'DTY_VIDEO_MM',nombonic:'t1xc2-morbo',linkId:6247161}],{id:68056});
  assert.deepEqual(documentaryEpisode(programme,seriesUrl,68056,'Dopamina'),{url:'https://www.3cat.cat/3cat/t1xc2-morbo/video/6247161/',id:6247161});
  assert.equal(documentaryEpisode(programme,seriesUrl,54156,'Dopamina'),null);
});

  test('3Cat 601–640 audit adds only exact full-programme and public film matches',async()=>{
    const {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
    for(const id of ["tmdb-series-335947","tmdb-series-94396","tmdb-series-123863","tmdb-series-261210","tmdb-movie-1560401","tmdb-series-296975","tmdb-movie-1522147","tmdb-series-302393","tmdb-series-259402","tmdb-series-254618","tmdb-series-249994","tmdb-movie-1356256"]) assert.ok(documentaryCandidateIds.has(id),id);
    for(const id of ['tmdb-series-297097','tmdb-series-306322','tmdb-movie-1308446','tmdb-movie-1622564']) assert.equal(documentaryCandidateIds.has(id),false,id);
    const programme='https://www.3cat.cat/3cat/el-doble/';
    const episode='https://www.3cat.cat/3cat/t1xc1-el-doble-capitol-1/video/6435534/';
    const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
    const p=page(programme,[{nomPrograma:'El doble'},{programaId:77056,tipologia:'DTY_VIDEO_MM',nombonic:'t1xc1-el-doble-capitol-1',linkId:6435534}],{id:77056});
    assert.deepEqual(documentaryEpisode(p,programme,77056,'El doble'),{url:episode,id:6435534});
    assert.equal(documentaryEpisode(p,programme,68116,'El forense i Dalí'),null);
    const asset={id:6435534,titol:'T1xC1',durada:'00:39:04:02',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',programa:'77056',idiomes:[{id:'PU_CATALA'}]};
    assert.equal(documentaryVideoVerified(page(episode,[asset]),episode,6435534,undefined,new Date(),77056),true);
    assert.equal(documentaryVideoVerified(page(episode,[{...asset,state:'PUBNC'}]),episode,6435534,undefined,new Date(),77056),false);
    assert.equal(documentaryVideoVerified(page(episode,[asset]),episode,6435534,undefined,new Date(),68116),false);
  });

  test('3Cat 661–720 audit retains individually corroborated full editions and excludes unresolved candidates',async()=>{
    const {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
    for(const id of ["tmdb-movie-1689495","tmdb-movie-1340507","tmdb-movie-230845","tmdb-movie-1319835","tmdb-series-301627","tmdb-series-285929","tmdb-movie-1239705","tmdb-movie-319332","tmdb-series-254649","tmdb-movie-1648761"]) assert.ok(documentaryCandidateIds.has(id),id);
    for(const id of ['tmdb-movie-1646348','tmdb-movie-1484343']) assert.equal(documentaryCandidateIds.has(id),false,id);
    const url='https://www.3cat.cat/3cat/el-temps-i-els-conways/video/6075874/';
    const asset={id:6075874,titol:'El temps i els conways',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'02:21:18:24',idiomes:[{id:'PU_CATALA'}]};
    const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
    assert.equal(documentaryVideoVerified(page(url,[asset]),url,6075874,'El temps i els conways',new Date(),undefined,{minDurationSeconds:8400}),true);
    assert.equal(documentaryVideoVerified(page(url,[asset]),url,6075874,'El temps i els Conway'),false);
    assert.equal(documentaryVideoVerified(page(url,[{...asset,durada:'00:45:00:00'}]),url,6075874,'El temps i els conways',new Date(),undefined,{minDurationSeconds:8400}),false);
    const programme='https://www.3cat.cat/3cat/taper-iaia/';
    const listing=page(programme,[{nomPrograma:'El tàper de la iaia'},{programaId:72536,tipologia:'DTY_VIDEO_MM',nombonic:'t1xc1-un-fricando-molt-bo-de-la-dolors',linkId:6328453}],{id:72536});
    assert.deepEqual(documentaryEpisode(listing,programme,72536,'El tàper de la iaia'),{url:'https://www.3cat.cat/3cat/t1xc1-un-fricando-molt-bo-de-la-dolors/video/6328453/',id:6328453});
    assert.equal(documentaryEpisode(listing,programme,72418,'El taller literari'),null);
  });

  test('3Cat 721-780 audit preserves canonical full titles and short educational episodes without accepting clips',async()=>{
    const {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
    for(const id of ["tmdb-movie-1618855","tmdb-movie-667186","tmdb-movie-588718","tmdb-movie-1246689","tmdb-series-297490","tmdb-series-297484","tmdb-movie-1024523","tmdb-movie-1473630","tmdb-movie-1319579","tmdb-movie-1889648","tmdb-movie-1889649","tmdb-series-338951","tmdb-series-292894"]) assert.ok(documentaryCandidateIds.has(id),id);
    for(const id of ['tmdb-series-303345','tmdb-movie-356637','tmdb-movie-1457428','tmdb-movie-1443122']) assert.equal(documentaryCandidateIds.has(id),false,id);
    const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
    const url='https://www.3cat.cat/3cat/els-assassins-del-capitan-trueno/video/6381286/';
    const asset={id:6381286,titol:'Els assassins del Capitán Trueno',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'00:52:50:12',idiomes:[{id:'PU_CATALA'}]};
    assert.equal(documentaryVideoVerified(page(url,[asset]),url,6381286,asset.titol,new Date(),undefined,{minDurationSeconds:3000}),true);
    assert.equal(documentaryVideoVerified(page(url,[{...asset,state:'PUBNC'}]),url,6381286,asset.titol),false);
    assert.equal(documentaryVideoVerified(page(url,[{...asset,durada:'00:01:06:01'}]),url,6381286,asset.titol),false);
    const programme='https://www.3cat.cat/3cat/secrets-cos/';
    const ep='https://www.3cat.cat/3cat/per-que-fem-pets/video/6342611/';
    const canonical=ep.replace('/3cat/','/tv3/sx3/');
    const p=page(programme,[{nomPrograma:'Els secrets del cos'},{programaId:73596,tipologia:'DTY_VIDEO_MM',nombonic:'per-que-fem-pets',linkId:6342611}],{id:73596});
    assert.deepEqual(documentaryEpisode(p,programme,73596,'Els secrets del cos'),{url:ep,id:6342611});
    const short={...asset,id:6342611,titol:'Per què fem pets?',durada:'00:01:34:02',programa:'73596'};
    assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6342611,undefined,new Date(),73596,{allowSx3Alias:true,minDurationSeconds:30}),true);
    assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6342611,undefined,new Date(),73596,{allowSx3Alias:true}),false);
    assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6342611,undefined,new Date(),77096,{allowSx3Alias:true,minDurationSeconds:30}),false);
  });

  test('3Cat 781-840 audit accepts exact current full works and protects short-expiry and original-language holds',async()=>{
    const {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
    for(const id of ["tmdb-series-289467","tmdb-series-291210","tmdb-series-334199","tmdb-movie-1711015","tmdb-series-271405","tmdb-series-244637","tmdb-movie-1297012","tmdb-movie-1781081","tmdb-series-270876","tmdb-series-270470","tmdb-series-261068"]) assert.ok(documentaryCandidateIds.has(id),id);
    for(const id of ['tmdb-movie-866206','tmdb-movie-1726523','tmdb-series-59133']) assert.equal(documentaryCandidateIds.has(id),false,id);
    const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
    const url='https://www.3cat.cat/3cat/escape-room/video/6227240/';
    const asset={id:6227240,titol:'Escape Room',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'01:29:43:24',idiomes:[{id:'PU_CATALA'}],dataCaducitat:'01/01/2027 23:59:59',endPubDate:'01/01/2027 23:59:59'};
    assert.equal(documentaryVideoVerified(page(url,[asset]),url,6227240,asset.titol,new Date('2026-12-31T12:00Z'),undefined,{minDurationSeconds:5100}),true);
    assert.equal(documentaryVideoVerified(page(url,[asset]),url,6227240,asset.titol,new Date('2027-01-01T12:00Z'),undefined,{minDurationSeconds:5100}),false);
    assert.equal(documentaryVideoVerified(page(url,[{...asset,id:6227241}]),url,6227240,asset.titol,new Date('2026-12-31T12:00Z')),false);
    const programme='https://www.3cat.cat/3cat/escolta-el-teu-cos/';
    const ep='https://www.3cat.cat/3cat/t1xc1-prrrrrrt-per-que-ens-tirem-pets/video/6297196/';
    const canonical=ep.replace('/3cat/','/tv3/sx3/');
    const p=page(programme,[{nomPrograma:'Escolta el teu cos'},{programaId:71076,tipologia:'DTY_VIDEO_MM',nombonic:'t1xc1-prrrrrrt-per-que-ens-tirem-pets',linkId:6297196}],{id:71076});
    assert.deepEqual(documentaryEpisode(p,programme,71076,'Escolta el teu cos'),{url:ep,id:6297196});
    const short={...asset,id:6297196,titol:'T1xC1',durada:'00:09:25:12',programa:'71076',dataCaducitat:'',endPubDate:''};
    assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6297196,undefined,new Date(),71076,{allowSx3Alias:true,minDurationSeconds:420}),true);
    assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6297196,undefined,new Date(),71076),false);
    assert.equal(documentaryVideoVerified(page(canonical,[short]),ep,6297196,undefined,new Date(),73596,{allowSx3Alias:true,minDurationSeconds:420}),false);
  });

  test('3Cat 841-900 audit accepts full programmes and excludes unpublished documentary variants',async()=>{
    const {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
    for(const id of ["tmdb-movie-1356429","tmdb-movie-667187","tmdb-series-261485","tmdb-series-196632","tmdb-series-294153","tmdb-series-215101","tmdb-movie-1521203","tmdb-series-271379","tmdb-movie-1366194","tmdb-series-252290","tmdb-series-297128","tmdb-series-275727"]) assert.ok(documentaryCandidateIds.has(id),id);
    for(const id of ['tmdb-movie-1601004','tmdb-movie-1362909']) assert.equal(documentaryCandidateIds.has(id),false,id);
    const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
    const url='https://www.3cat.cat/3cat/et-faran-un-home/video/6313181/';
    const asset={id:6313181,titol:'Et faran un home',tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'asset',durada:'01:05:20:07',idiomes:[{id:'PU_CATALA'}]};
    assert.equal(documentaryVideoVerified(page(url,[asset]),url,6313181,asset.titol,new Date(),undefined,{minDurationSeconds:3600}),true);
    assert.equal(documentaryVideoVerified(page(url,[{...asset,state:'PUBNC'}]),url,6313181,asset.titol),false);
    assert.equal(documentaryVideoVerified(page(url,[{...asset,titol:'Et faran un home. Morts silenciades'}]),url,6313181,asset.titol),false);
    const programme='https://www.3cat.cat/3cat/euforia-dance-kids/';
    const ep='https://www.3cat.cat/3cat/t1xc1-gala-1/video/6360006/';
    const canonical=ep.replace('/3cat/','/tv3/sx3/');
    const p=page(programme,[{nomPrograma:'Eufòria Dance Kids'},{programaId:74136,tipologia:'DTY_VIDEO_MM',nombonic:'t1xc1-gala-1',linkId:6360006}],{id:74136});
    assert.deepEqual(documentaryEpisode(p,programme,74136,'Eufòria Dance Kids'),{url:ep,id:6360006});
    const gala={...asset,id:6360006,titol:'T1xC1 - Gala 1',durada:'01:17:26:07',programa:'74136'};
    assert.equal(documentaryVideoVerified(page(canonical,[gala]),ep,6360006,undefined,new Date(),74136,{allowSx3Alias:true,minDurationSeconds:3600}),true);
    assert.equal(documentaryVideoVerified(page(canonical,[{...gala,durada:'00:05:30:01'}]),ep,6360006,undefined,new Date(),74136,{allowSx3Alias:true,minDurationSeconds:3600}),false);
    assert.equal(documentaryVideoVerified(page(canonical,[gala]),ep,6360006,undefined,new Date(),63476,{allowSx3Alias:true,minDurationSeconds:3600}),false);
  });

test('reviewed 941–960 3Cat sources require exact programme and full Catalan published asset',async()=>{
 const {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode}=await import('./catalog/threecat-doc');
 for(const id of ["tmdb-series-270864","tmdb-series-335863","tmdb-series-292081","tmdb-movie-1727994","tmdb-series-291186","tmdb-series-314898","tmdb-movie-248541"]) assert.ok(documentaryCandidateIds.has(id),id);
 for(const id of ['tmdb-movie-1093784','tmdb-movie-1296963','tmdb-movie-1756536']) assert.equal(documentaryCandidateIds.has(id),false,id);
 const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>`<link rel="canonical" href="${url}"><script id="__NEXT_DATA__">${JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})}</script>`;
 const url='https://www.3cat.cat/3cat/germanes-de-carol-lopez/video/3892070/';
 const v={id:3892070,titol:'Germanes',tipologia:'DTY_VIDEO_MM',state:'PUB',video:'placeholder',durada:'01:19:59:24',idiomes:[{id:'PU_CATALA'}],endPubDate:'02/05/2111 23:59:59'};
 assert.equal(documentaryVideoVerified(page(url,[v]),url,3892070,'Germanes',new Date(),undefined,{minDurationSeconds:4500}),true);
 assert.equal(documentaryVideoVerified(page(url,[{...v,state:'PUBNC'}]),url,3892070,'Germanes'),false);
 assert.equal(documentaryVideoVerified(page(url,[{...v,durada:'00:03:00:00'}]),url,3892070,'Germanes',new Date(),undefined,{minDurationSeconds:4500}),false);
 const pUrl='https://www.3cat.cat/3cat/gent-eva/';
 const epUrl='https://www.3cat.cat/3cat/t1xc1-tenir-tdah-no-es-un-impediment/video/6340666/';
 const listing=[{nomPrograma:'Gent EVA',programaId:73496,tipologia:'DTY_VIDEO_MM',linkId:6340666,nombonic:'t1xc1-tenir-tdah-no-es-un-impediment'}];
 assert.deepEqual(documentaryEpisode(page(pUrl,listing,{id:73496}),pUrl,73496,'Gent EVA'),{id:6340666,url:epUrl});
 const ep={...v,id:6340666,programa:73496,titol:'T1xC1 - Tenir TDAH no és un impediment',durada:'00:04:32:01'};
 assert.equal(documentaryVideoVerified(page(epUrl,[ep]),epUrl,6340666,undefined,new Date(),73496,{minDurationSeconds:180}),true);
 assert.equal(documentaryVideoVerified(page(epUrl,[ep]),epUrl,6340666,undefined,new Date(),73216,{minDurationSeconds:180}),false);
 assert.equal(documentaryVideoVerified(page(epUrl,[{...ep,idiomes:[{id:'PU_CASTELLA'}]}]),epUrl,6340666,undefined,new Date(),73496,{minDurationSeconds:180}),false);
});

test('RTVE Paco Candel final alias requires pinned legacy canonical, exact title, date, asset, audio and duration',()=>{
  const candidate=RTVE_PACO_CANDEL, canonical='https://www.rtve.es/play/videos/especiales-en-catala/especials-tve-catalunya-paco-candel-laltre-catala/3524244/';
  const meta={'@type':'TVEpisode',name:candidate.name,datePublished:'2016-03-21',video:{name:candidate.name,embedUrl:'https://www.rtve.es/drmn/embed/video/3524244',duration:'PT59M8S'}};
  const page='<link rel="canonical" href="'+canonical+'"><h1>'+candidate.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset=3524244 data-setup=\'{"id":3524244,"idAsset":"3524244","isLive":false}\'></div><script type="application/ld+json">'+JSON.stringify(meta)+'</script>';
  const now=Date.parse('2027-01-01');
  assert.equal(rtveVerified(page,candidate,now),true);
  assert.equal(rtveVerified(page.replace(canonical,'https://www.rtve.es/play/videos/'+candidate.path),candidate,now),false);
  assert.equal(rtveVerified(page,{...candidate,path:'another/3524244/'},now),false);
  assert.equal(rtveVerified(page.replace('Catalán','Castellano'),candidate,now),false);
  assert.equal(rtveVerified(page.replace('2016-03-21','2026-03-21'),candidate,now),false);
  assert.equal(rtveVerified(page.replace('PT59M8S','PT2M'),candidate,now),false);
});
