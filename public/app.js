// Hermes — Frontend SPA (vanilla)
// Consumeix exclusivament l'API REST. Tota la UI en català.

const state = {
  section: 'inici',
  search: '',
  type: '',
  genre: '',
  year: '',
  sort: 'popularity',
  page: 1,
  limit: 24,
  // Ids dels títols a la llista del compte (watchlist)
  watch: new Set()
};

const $ = (sel) => document.querySelector(sel);
// Un canvi de vista invalida les respostes de xarxa de l'anterior.
let viewVersion = 0;

/** Vista mòbil (barra inferior, sense topbar): mateix tall que el CSS. */
function isMobile() {
  return window.matchMedia('(max-width: 850px)').matches;
}

const GENRE_LABELS = {
  'Acció': 'Acció', 'Aventura': 'Aventura', 'Animació': 'Animació', 'Comèdia': 'Comèdia',
  'Crim': 'Crim', 'Documental': 'Documental', 'Drama': 'Drama', 'Familiar': 'Familiar',
  'Fantasia': 'Fantasia', 'Història': 'Història', 'Terror': 'Terror', 'Música': 'Música',
  'Misteri': 'Misteri', 'Romàntic': 'Romàntic', 'Ciència-ficció': 'Ciència-ficció',
  'Ciència-ficció i Fantasia': 'Ciència-ficció i fantasia', 'Ciència-ficció i fantasia': 'Ciència-ficció i fantasia', 'Pel·lícula de televisió': 'Pel·lícula de televisió',
  'Thriller': 'Thriller', 'Bélic': 'Bélic', 'Western': 'Western',
  'Acció i Aventura': 'Acció i Aventura', 'Infantil': 'Infantil', 'Notícies': 'Notícies',
  'Reality': 'Reality', 'Telenovel·la': 'Telenovel·la', 'Tertúlia': 'Tertúlia', 'Guerra i política': 'Guerra i política'
};

const TYPE_LABELS = {
  'movie': 'Pel·lícula',
  'series': 'Sèrie'
};

/** Missatge per als títols que encara no podem reproduir (drets no inclosos). */
const PLAY_UNAVAILABLE_TIP = 'No podem reproduir aquest contingut: no en tenim els drets. A «On veure-ho» trobaràs les plataformes on veure\'l legalment.';

/** Injecta un "episodi" sintètic quan el títol és reproduïble (contingut lliure amb fitxer). */
function withPlayableEpisode(title) {
  if (title.playable && (!title.episodes || !title.episodes.length)) {
    title.episodes = [{
      id: title.id,
      title_id: title.id,
      season_number: 0,
      episode_number: 0,
      episode_title: 'Vídeo',
      subtitle_path: null,
      progress: title.progress || null
    }];
  }
  return title;
}

/** Noms amigables dels proveïdors de streaming. */
const PROVIDER_LABELS = {
  'Amazon Prime Video': 'Prime Video',
  'Amazon Video': 'Prime Video',
  'Apple TV Store': 'Apple TV',
  'Apple TV+': 'Apple TV+',
  'Google Play Movies': 'Google Play',
  'YouTube Movies': 'YouTube',
  'Movistar Plus': 'Movistar+',
  'HBO Max': 'Max',
  'Netflix': 'Netflix',
  'Disney Plus': 'Disney+',
  'Filmin': 'FilminCAT',
  '3Cat': '3Cat'
};

const PROVIDER_KIND_LABELS = {
  'flatrate': 'Subscripció',
  'free': 'Gratuït',
  'rent': 'Lloguer',
  'buy': 'Compra'
};

function api(path) {
  return fetch(path, { headers: requestHeaders() }).then(r => {
    if (!r.ok) throw new Error(`Error HTTP ${r.status}`);
    return r.json();
  });
}

// La sessió real viu en una cookie HttpOnly gestionada pel servidor. L'ID
// només identifica la sessió visual en memòria; mai s'envia com a credencial.
let activeAccount = null;
function requestHeaders(extra = {}) {
  return { 'X-Hermes-Request': '1', ...extra };
}

function toast(msg, type) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.remove('hidden', 'toast-success', 'toast-error');
  if (type === 'success') el.classList.add('toast-success');
  else if (type === 'error') el.classList.add('toast-error');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2500);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

/* ── Icones SVG compartides (en lloc d'emojis) ── */
const ICON_HEART_FILL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3h12a2 2 0 0 1 2 2v17l-8-5.5L4 22V5a2 2 0 0 1 2-2z"/></svg>';
const ICON_HEART_EMPTY = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v18l-7-5-7 5V4a1 1 0 0 1 1-1z"/></svg>';
const ICON_PLAY_SMALL = '<span class="play-tri-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7,4 20,12 7,20"/></svg></span>';
const ICON_POSTER_PLACEHOLDER = '<svg class="poster-ph" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L7 20"/></svg>';
const ICON_CHEV_L = '<svg class="chev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15,18 9,12 15,6"/></svg>';
const ICON_CHEV_R = '<svg class="chev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9,18 15,12 9,6"/></svg>';
const ICON_STAR = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>';

/* Esquelets de càrrega (shimmer) */
function skeletonGrid(n) {
  return caduceusLoader(n);
}

function skeletonDetail() {
  return caduceusLoader();
}

/** Indicador de càrrega: un caduceu gran al mig que passa de negre a platejat (<1 s per sentit). */
function caduceusLoader() {
  return `<div class="loader-wrap"><img class="caduceus-loader" src="/assets/caduceus.svg?v=31" alt="" aria-hidden="true"></div>`;
}

/** Targeta de "Continuar veient": porta als episodis en progrés. */
function continueCard(item) {
  const pct = item.duration_seconds && item.duration_seconds > 0
    ? Math.min(100, Math.round((item.position_seconds / item.duration_seconds) * 100))
    : 0;
  const poster = item.poster_url
    ? `<img class="card-poster" src="${escapeHtml(item.poster_url)}" alt="" loading="lazy">`
    : `<div class="card-poster placeholder">${ICON_POSTER_PLACEHOLDER}</div>`;
  return `
    <a class="card continue-card" data-episode="${escapeHtml(item.episode_id)}" href="/reproductor/${encodeURIComponent(item.episode_id)}">
      <div class="card-poster-wrap">
        ${poster}
        <span class="continue-progress">${pct}%</span>
      </div>
      <div class="card-body">
        <div class="card-title">${escapeHtml(item.catalan_title || item.original_title)}</div>
        <div class="card-meta">${item.type === 'movie' ? 'Pel·lícula' : 'Sèrie'}</div>
      </div>
    </a>
  `;
}

function posterCard(t) {
  const poster = t.poster_url
    ? `<img class="card-poster" src="${escapeHtml(t.poster_url)}" alt="" loading="lazy">`
    : `<div class="card-poster placeholder">${ICON_POSTER_PLACEHOLDER}</div>`;
  const saved = state.watch.has(t.id);
  const badges = [];
  if (t.is_anime) badges.push('<span class="card-badge badge-anime">Anime</span>');
  if (t.playable) badges.push('<span class="card-badge badge-free">Lliure</span>');
  return `
    <div class="card" data-id="${escapeHtml(t.id)}">
      <button type="button" class="watch-btn ${saved ? 'saved' : ''}" data-watch="${escapeHtml(t.id)}" aria-label="La meva llista: ${escapeHtml(t.catalan_title || t.original_title)}" aria-pressed="${saved}" title="${saved ? 'Treure de la meva llista' : 'Desa a la meva llista'}">
        <span class="watch-ico">${saved ? ICON_HEART_FILL : ICON_HEART_EMPTY}</span>
      </button>
      <a class="card-link" href="/detall/${encodeURIComponent(t.id)}">${poster}
      ${badges.length ? `<div class="card-badges">${badges.join('')}</div>` : ''}
      <div class="card-body">
        <div class="card-title">${escapeHtml(t.catalan_title || t.original_title)}</div>
        <div class="card-meta">${escapeHtml(t.year || '')}</div>
      </div></a>
    </div>
  `;
}

/** Carrega els ids de la llista del compte actual. */
function loadWatchlist() {
  const user = activeProfileId();
  return api('/api/me/watchlist/ids')
    .then(ids => { if (activeProfileId() === user) state.watch = new Set(ids); })
    .catch(() => {});
}

/** Alterna un títol a la llista del compte. */
async function toggleWatch(titleId, btn) {
  if (!activeProfileId()) { openAuth('login'); return; }
  const isSaved = state.watch.has(titleId);
  const method = isSaved ? 'DELETE' : 'POST';
  try {
    const r = await fetch(`/api/me/watchlist/${titleId}`, { method, headers: { ...requestHeaders() } });
    if (r.status === 401) { clearLocalAccount(); openAuth('login'); return; }
    if (!r.ok) throw new Error(r.status);
    const data = await r.json();
    if (data.saved) state.watch.add(titleId); else state.watch.delete(titleId);
    if (btn && btn.isConnected) {
      btn.classList.toggle('saved', data.saved);
      btn.title = data.saved ? 'Treure de la meva llista' : 'Desa a la meva llista';
      btn.setAttribute('aria-pressed', String(data.saved));
      btn.querySelector('.watch-ico').innerHTML = data.saved ? ICON_HEART_FILL : ICON_HEART_EMPTY;
    }
    if (!data.saved && state.section === 'meva-llista') void renderLibrary();
    toast(data.saved ? 'Afegit a la meva llista' : 'Tret de la meva llista', 'success');
  } catch (e) {
    console.error('Error watchlist:', e);
    toast('Error actualitzant la llista', 'error');
  }
}

function buildQuery(extra = {}) {
  const params = new URLSearchParams();
  if (state.search) params.set('q', state.search);
  if (state.section === '3cat') { params.set('direct', '1'); params.set('provider', '3cat'); }
  if (state.section === 'cinema') params.set('cinema','1');
  if (state.type) params.set('type', state.type);
  if (state.genre) params.set('genre', state.genre);
  if (state.year) params.set('year', state.year);
  params.set('sort', state.sort);
  if (!showAnimeEnabled()) params.set('anime', '0');
  params.set('page', state.page);
  params.set('limit', state.limit);
  Object.entries(extra).forEach(([k, v]) => { if (v) params.set(k, v); });
  return params.toString();
}

/* ── Preferència: mostrar animes (toggle del compte) ── */
const ANIME_PREF_KEY = 'hermes.showAnime';
function showAnimeEnabled() {
  return localStorage.getItem(ANIME_PREF_KEY) !== '0';
}
function setShowAnime(on) {
  localStorage.setItem(ANIME_PREF_KEY, on ? '1' : '0');
  updateAnimeToggleUI();
  // Si hi ha sessió, persistim també al compte
  if (activeProfileId()) {
    fetch('/api/me/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...requestHeaders() },
      body: JSON.stringify({ show_anime: on })
    }).catch(() => {});
  }
  state.page = 1;
  renderLibrary();
}
function updateAnimeToggleUI() {
  const el = $('#settingsAnimeState');
  if (el) el.textContent = showAnimeEnabled() ? 'Activat' : 'Desactivat';
}

/** Sincronitza la preferència local amb la del compte en iniciar sessió. */
async function loadAnimePrefFromServer() {
  const user = activeProfileId();
  if (!user) return;
  try {
    const prefs = await api('/api/me/preferences');
    if (activeProfileId() === user && prefs && typeof prefs.show_anime === 'boolean') {
      localStorage.setItem(ANIME_PREF_KEY, prefs.show_anime ? '1' : '0');
      updateAnimeToggleUI();
    }
  } catch { /* sense sessió vàlida */ }
}

async function renderLibrary() {
  const version = ++viewVersion;
  const content = $('#content');
  document.body.classList.toggle('browse-view', !['inici','usuari','meva-llista','continuar'].includes(state.section));
  content.innerHTML = caduceusLoader();
  try {
    if (state.section === 'inici') return await renderWelcome(version);
    if (state.section === 'meva-llista') return await renderMyList(version);
    if (state.section === 'usuari') return await renderUserPage(version);
    if (state.section === 'continuar') return await renderContinueWatching(version);
    const labels = {'cataleg':'Explora','3cat':'Disponibles a 3Cat','cinema':'Al cinema','pel·lícules':'Pel·lícules','sèries':'Sèries'};
    const label = labels[state.section] || 'Explora';
    const [page, genres] = await Promise.all([
      api(`/api/titles?${buildQuery()}`),
      api(`/api/genres?type=${encodeURIComponent(state.type)}&min=1`).catch(() => [])
    ]);
    if (version !== viewVersion) return;
    content.innerHTML = `<section class="browse-head"><h1 class="page-title">${escapeHtml(label)}</h1>
      <form class="browse-search" id="browseForm"><label for="inlineSearch" class="sr-only">Cerca produccions catalanes</label><input id="inlineSearch" type="search" value="${escapeHtml(state.search)}" placeholder="Cerca un títol" autocomplete="off" enterkeyhint="search"><button class="btn" type="submit">Cerca</button></form>
      <div class="browse-filters"><label><span>Gènere</span><select id="genreFilter"><option value="">Tots</option>${genres.map(g => `<option value="${escapeHtml(g.genre)}"${state.genre === g.genre ? ' selected' : ''}>${escapeHtml(g.genre)}</option>`).join('')}</select></label>
      <label><span>Ordena</span><select id="sortFilter">${[['popularity','Popularitat'],['year','Any (recent)'],['title','Títol (A–Z)'],['rating','Valoració'],['new','Noves incorporacions']].map(([value,label])=>`<option value="${value}"${state.sort===value?' selected':''}>${label}</option>`).join('')}</select></label>
      ${state.section==='cataleg'||state.section==='3cat'?`<label><span>Tipus</span><select id="typeFilter"><option value="">Tots</option><option value="movie"${state.type==='movie'?' selected':''}>Pel·lícules</option><option value="series"${state.type==='series'?' selected':''}>Sèries</option></select></label>`:''}</div></section>`;
    setupInfiniteGrid(content, page, version);
    const applyFilters = () => {
      state.search = $('#inlineSearch').value.trim();
      state.genre = $('#genreFilter').value;
      state.sort = $('#sortFilter').value;
      if ($('#typeFilter')) state.type = $('#typeFilter').value;
      state.page = 1;
      history.replaceState(history.state,'',browseRoute());
      renderLibrary();
    };
    $('#browseForm').addEventListener('submit', e => {e.preventDefault(); applyFilters();});
    content.querySelectorAll('.browse-filters select').forEach(el => el.addEventListener('change', applyFilters));
    if (state.focusSearch) { state.focusSearch=false; $('#inlineSearch').focus(); }
  } catch {
    if (version !== viewVersion) return;
    content.innerHTML='<div class="empty">No s’ha pogut carregar el catàleg.<br><button class="btn" id="retryBrowse">Torna-ho a provar</button></div>';
    $('#retryBrowse').onclick = renderLibrary;
  }
}

/** Bloc de filera horitzontal de pòsters (amb fletxes de desplaçament). */
function rowSection(label, items, card = posterCard, browse = false) {
  return `
    <section class="row">
      <div class="row-head">
        <h2 class="row-title">${escapeHtml(label)}</h2>
        <div class="row-side">
          ${browse ? '<a class="row-more" href="'+(browse==='cinema'?'/cinema':'/3cat')+'" data-section-link="'+(browse==='cinema'?'cinema':'3cat')+'">Veure totes</a>' : ''}
          <span class="row-arrows">
            <button class="row-arrow" data-dir="-1" aria-label="Enrere">${ICON_CHEV_L}</button>
            <button class="row-arrow" data-dir="1" aria-label="Endavant">${ICON_CHEV_R}</button>
          </span>
        </div>
      </div>
      <div class="hscroll">${items.map(card).join('')}</div>
    </section>
  `;
}

/** Activa les fletxes de totes les fileres del contenidor. */
function wireRowArrows(root) {
  root.querySelectorAll('[data-section-link]').forEach(link => link.addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); setSection(link.dataset.sectionLink);
  }));
  root.querySelectorAll('.row-arrow').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const scroller = btn.closest('.row').querySelector('.hscroll');
      if (!scroller) return;
      const dir = Number(btn.dataset.dir);
      const step = Math.max(220, scroller.clientWidth * 0.8);
      scroller.scrollBy({ left: dir * step, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
  });
}

/** Graella amb scroll infinit: afegeix pàgines quan l'usuari s'apropa al final. */
function setupInfiniteGrid(content, firstPage, version) {
  if (!firstPage.data.length) {
    content.insertAdjacentHTML('beforeend', '<div class="empty">No hi ha títols amb aquests filtres.</div>');
    return;
  }
  state.page = firstPage.page;
  content.insertAdjacentHTML('beforeend', `<div class="grid">${firstPage.data.map(posterCard).join('')}</div>`);
  if (firstPage.totalPages <= 1) return;

  const sentinel = document.createElement('div');
  sentinel.className = 'grid-sentinel';
  sentinel.innerHTML = '<div class="loading">Carregant més títols…</div>';
  content.appendChild(sentinel);

  async function loadNext() {
    if (version !== viewVersion) { observer.disconnect(); return; }
    if (sentinel.dataset.busy || sentinel.dataset.done) return;
    sentinel.dataset.busy = '1';
    sentinel.innerHTML = '<div class="loading">Carregant m\u00e9s t\u00edtols...</div>';
    try {
      const next = Number(state.page) + 1;
      const d = await api(`/api/titles?${buildQuery({ page: next })}`);
      if (version !== viewVersion) { observer.disconnect(); return; }
      state.page = next;
      const grid=content.querySelector('.grid');
      const ids=new Set([...grid.querySelectorAll('[data-id]')].map(el=>el.dataset.id));
      grid.insertAdjacentHTML('beforeend', d.data.filter(t=>!ids.has(t.id)).map(posterCard).join(''));
      if (next >= d.totalPages || !d.data.length) {
        sentinel.dataset.done = '1';
        observer.disconnect();
        sentinel.remove();
      }
    } catch {
      if (version !== viewVersion) { observer.disconnect(); return; }
      observer.disconnect();
      sentinel.innerHTML = '<button type="button" class="btn-arrow">Torna-ho a provar</button>';
      sentinel.querySelector('button').addEventListener('click', async () => {
        await loadNext();
        if (version === viewVersion && sentinel.isConnected && !sentinel.querySelector('button')) observer.observe(sentinel);
      }, { once: true });
    } finally {
      delete sentinel.dataset.busy;
    }
  }
  const observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) void loadNext();
  }, { rootMargin: '900px 0px' });
  observer.observe(sentinel);
}

/** Agrupa els títols en fileres (per tipus) per a la vista Inici. */
async function renderWelcome(version) {
  const content = $('#content');
  content.innerHTML = `<div id="homeFeature">${caduceusLoader()}</div><div class="home-shelves">
    <div id="homeContinue"></div><div id="homeWatch"></div><div id="homeCinema"></div><div id="homeDirect"></div>
    <div id="welcomeDiscover"></div><div id="homeNew"></div></div>
    <footer class="legal-footer"><p>Hermes · Cinema i sèries de producció catalana.</p><p>Enllaços a plataformes legals. Metadades i imatges: <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDb</a> · <a href="https://github.com/filldemaia/hermes" target="_blank" rel="noopener noreferrer">Codi font</a></p></footer>`;
  const request = (query) => api('/api/titles?' + query + (showAnimeEnabled()?'':'&anime=0')).then(d=>d.data);
  const jobs = await Promise.allSettled([
    request('direct=1&provider=3cat&limit=18'),
    request('sort=popularity&limit=48'),
    request('sort=new&limit=36'),
    activeProfileId()?api('/api/continue-watching'):Promise.resolve([]),
    activeProfileId()?api('/api/me/watchlist'):Promise.resolve([]),
    request('cinema=1&type=movie&limit=18')
  ]);
  if (version !== viewVersion) return;
  const [direct,popular,newItems,continued,saved,cinema] = jobs.map(r=>r.status==='fulfilled'&&Array.isArray(r.value)?r.value:[]);
  const feature = direct.find(t=>t.backdrop_url) || direct[0] || popular.find(t=>t.backdrop_url) || popular[0];
  const directIds = new Set(direct.map(t=>t.id));
  const hero = $('#homeFeature');
  if (feature) {
    hero.innerHTML = `<section class="hero ${feature.backdrop_url?'has-art':'no-art'}">
      ${feature.backdrop_url?`<img class="hero-art" src="${escapeHtml(feature.backdrop_url)}" alt="" fetchpriority="high">`:''}
      <div class="hero-content"><p class="hero-kicker">Cinema i sèries de producció catalana</p>
      <h1 class="hero-title">${escapeHtml(feature.catalan_title||feature.original_title)}</h1>
      <p class="hero-meta">${escapeHtml(TYPE_LABELS[feature.type]||'Obra')}${feature.year?' · '+escapeHtml(feature.year):''}${directIds.has(feature.id)?' · Disponible a 3Cat':''}</p>
      ${feature.synopsis_ca?`<p class="hero-synopsis">${escapeHtml(feature.synopsis_ca)}</p>`:''}
      <div class="hero-actions"><button class="btn-play" id="heroDetails">On veure-ho ${ICON_CHEV_R}</button><button class="btn-arrow" id="revealBtn">Explora</button></div></div></section>`;
    $('#heroDetails').onclick = ()=>renderDetail(feature.id);
  } else {
    hero.innerHTML=`<section class="hero no-art"><div class="hero-content"><p class="hero-kicker">HERMES</p><h1 class="hero-title">Cinema i sèries de producció catalana</h1><p class="hero-synopsis">Descobreix on veure cada títol legalment.</p><button class="btn-play" id="revealBtn">Explora el catàleg</button></div></section>`;
  }
  $('#revealBtn').onclick=()=>setSection('cataleg');
  const seen = new Set([...direct.map(t=>t.id),...(feature?[feature.id]:[])]);
  function shelf(id,label,items,card=posterCard,browse=false,dedupe=true) {
    const selection = dedupe?items.filter(t=>!seen.has(t.id)).slice(0,12):items.slice(0,12);
    if(dedupe) selection.forEach(t=>seen.add(t.id));
    if(selection.length){const slot=$(id);slot.innerHTML=rowSection(label,selection,card,browse);wireRowArrows(slot);}
  }
  shelf('#homeContinue','Continua mirant',continued.filter(t=>t.playable),continueCard,false,false);
  shelf('#homeWatch','La meva llista',saved,posterCard,false,false);
  shelf('#homeCinema','Al cinema',cinema,posterCard,'cinema',false);
  const directOthers=direct.filter(t=>t.id!==feature?.id);
  shelf('#homeDirect','Disponibles a 3Cat',directOthers,posterCard,true,false);
  if(direct.length && !directOthers.length){const slot=$('#homeDirect');slot.innerHTML='<a class="row-more" href="/3cat" data-section-link="3cat">Veure totes les obres disponibles a 3Cat</a>';wireRowArrows(slot);}
  shelf('#welcomeDiscover','Descobreix',popular);
  shelf('#homeNew','Noves incorporacions',newItems);
  if (!direct.length && !popular.length && jobs.slice(0,2).some(r=>r.status==='rejected')){
    $('#welcomeDiscover').innerHTML='<div class="empty">No s’ha pogut carregar la selecció. <button class="btn" id="retryHome">Torna-ho a provar</button></div>';
    $('#retryHome').onclick=renderLibrary;
  }
}

async function renderContinueWatching(version = viewVersion) {
  const content = $('#content');
  try {
    const items = (await api('/api/continue-watching')).filter(t=>t.playable);
    if (version !== viewVersion) return;
    if (!items.length) {
      content.innerHTML = '<h1 class="page-title">Continuar veient</h1><div class="empty">Encara no tens episodis en progrés.</div>';
      return;
    }
    content.innerHTML = '<h1 class="page-title">Continuar veient</h1>';
    const list = document.createElement('div');
    list.className = 'episode-list';
    list.innerHTML = items.map(it => `
      <a class="episode-item" href="/reproductor/${encodeURIComponent(it.episode_id)}" data-episode="${escapeHtml(it.episode_id)}" data-titleid="${escapeHtml(it.title_id)}">
        <span class="episode-num">${it.type === 'movie' ? 'Pel·lícula' : 'Sèrie'}</span>
        <span class="episode-title"><strong>${escapeHtml(it.catalan_title || it.original_title)}</strong></span>
        <span class="episode-progress">${formatSeconds(it.position_seconds)}</span>
      </a>
    `).join('');
    content.appendChild(list);
    list.querySelectorAll('.episode-item[data-episode]').forEach(el => {
      el.onclick = async (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const title = withPlayableEpisode(await api(`/api/titles/${el.dataset.titleid}`));
        if (title.episodes?.length) openPlayer(el.dataset.episode, title);
        else toast('Aquest contingut encara no és reproduïble', 'error');
      };
    });
  } catch (e) {
    if (version === viewVersion) content.innerHTML = `<div class="empty">Error: ${escapeHtml(e.message)}</div>`;
  }
}

function formatSeconds(sec) {
  sec = Math.floor(sec || 0);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}min ${s}s`;
  return `${s}s`;
}

async function renderMyList(version = viewVersion) {
  const content = $('#content');
  if (!activeProfileId()) { content.innerHTML = '<h1 class="page-title">La meva llista</h1><div class="empty">Inicia sessió per desar les teves produccions preferides.<br><button id="listLogin" class="btn">Inicia sessió</button></div>'; $('#listLogin').onclick=()=>openAuth('login'); return; }
  try {
    const saved = await api('/api/me/watchlist');
    if (version !== viewVersion) return;
    if (!saved.length) {
      content.innerHTML = '<h1 class="page-title">La meva llista</h1><div class="empty">Encara no has desat cap títol. Toca la icona de desar d\'un pòster per desar-lo aquí.</div>';
      return;
    }
    content.innerHTML = `
      <h1 class="page-title">La meva llista</h1>
      <div class="grid">${saved.map(posterCard).join('')}</div>
    `;
  } catch (e) {
    if (version === viewVersion) content.innerHTML = `<div class="empty">Error carregant la llista: ${escapeHtml(e.message)}</div>`;
  }
}

/** Pàgina d'usuari: perfil + la seva llista + accés a la configuració. */
async function renderUserPage(version = viewVersion) {
  const content = $('#content');
  const uid = activeProfileId();

  if (!uid) {
    content.innerHTML = `
      <div class="user-page">
        <div class="user-head">
          <span class="user-avatar">?</span>
          <div class="user-head-info">
            <h1 class="user-name">Benvingut a Hermes</h1>
            <p class="user-sub">Crea un compte per guardar la teva llista, el progrés i les preferències.</p>
            <div class="user-actions">
              <button class="btn btn-play" id="userLoginBtn">Inicia sessió o registra't</button>
            </div>
          </div>
        </div>
      </div>`;
    $('#userLoginBtn').onclick = () => openAuth('login');
    return;
  }

  content.innerHTML = `
    <div class="user-page">
      <div class="user-head">
        <span class="user-avatar" id="userPageAvatar">?</span>
        <div class="user-head-info">
          <h1 class="user-name" id="userPageName">…</h1>
          <p class="user-sub">La teva llista i la teva configuració</p>
        </div>
        <button class="user-gear" id="userGearBtn" title="Configuració" aria-label="Configuració">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>
        </button>
      </div>
      <div id="userListWrap">${skeletonGrid(8)}</div>
    </div>`;

  const watchTask = api('/api/me/watchlist').then(saved => ({ saved }), error => ({ error }));
  $('#userGearBtn').onclick = () => openSettings();
  try {
    const me = await api('/api/me');
    if (version !== viewVersion || activeProfileId() !== uid || state.section !== 'usuari') return;
    if (!me) { clearLocalAccount(); renderUserPage(version); return; }
    applyMeToUI(me);
    $('#userPageName').textContent = me.display_name;
    renderUserAvatar($('#userPageAvatar'), me);
  } catch { /* sessió caducada: seguim amb el cache local */ }

  try {
    const { saved, error } = await watchTask;
    if (version !== viewVersion || activeProfileId() !== uid || state.section !== 'usuari') return;
    if (error) throw error;
    const wrap = $('#userListWrap');
    if (!saved.length) {
      wrap.innerHTML = '<h2 class="row-title" style="margin-top:1.4rem;">La meva llista</h2><div class="empty">Encara no has desat cap títol. Toca la icona de desar d\'un pòster per desar-lo aquí.</div>';
    } else {
      wrap.innerHTML = `<h2 class="row-title" style="margin-top:1.4rem;">La meva llista</h2><div class="grid">${saved.map(posterCard).join('')}</div>`;
    }
  } catch (e) {
    if (version === viewVersion && $('#userListWrap') && activeProfileId() === uid) $('#userListWrap').innerHTML = `<div class="empty">Error carregant la llista: ${escapeHtml(e.message)}</div>`;
  }
}

/** Pinta un avatar (foto o inicial) en un contenidor. */
function renderUserAvatar(el, me) {
  if (!el) return;
  if (me && me.photo) {
    el.innerHTML = `<img src="${escapeHtml(me.photo)}" alt="">`;
    el.classList.add('has-photo');
  } else {
    const name = (me && me.display_name) || '?';
    el.textContent = profileInitial(name);
    el.classList.remove('has-photo');
  }
}

/** Aplica nom/foto de l'usuari a la navbar (PC) i a la barra inferior (mòbil). */
function applyMeToUI(me) {
  if (!me) { clearLocalAccount(); return; }
  activeAccount = me;
  updateAuthUI();
}

/* ── Modal de configuració del compte ── */

let settingsMe = null;
let settingsRequest = 0;

function applySettingsIdentity(me) {
  const googleOnly = me.google_account === true && !me.has_password;
  $('#settingsName').readOnly = googleOnly;
  $('#settingsGoogleHint').hidden = !googleOnly;
  for (const id of ['settingsCurrentPasswordField', 'settingsNewPasswordField', 'settingsConfirmField', 'settingsSave']) {
    $('#' + id).hidden = googleOnly;
  }
}

function openSettings() {
  const overlay = $('#settingsOverlay');
  const version = ++settingsRequest;
  const snapshot = activeAccount;
  if (!snapshot) return;
  settingsMe = snapshot;
  applySettingsIdentity(snapshot);
  // Pinta el compte que ja ha verificat el servidor de seguida. Una resposta
  // posterior no ha de sobreescriure el que l'usuari acaba d'escriure.
  $('#settingsName').value = snapshot.display_name;
  $('#settingsError').textContent = '';
  $('#settingsPassword').value = '';
  $('#settingsPassword2').value = '';
  $('#settingsCurrentPassword').value = '';
  $('#settingsNameHint').textContent = '';
  $('#settingsPasswordHint').textContent = '';
  $('#settingsConfirmHint').textContent = '';
  $('#photoRemove').hidden = !snapshot.photo;
  renderUserAvatar($('#settingsAvatar'), snapshot);
  $('#settingsAnimeState').textContent = showAnimeEnabled() ? 'Activat' : 'Desactivat';
  overlay.classList.remove('hidden');
  void (async () => {
    try {
      const me = await api('/api/me');
      if (version !== settingsRequest || overlay.classList.contains('hidden') || activeProfileId() !== snapshot.id) return;
      if (!me) { clearLocalAccount(); closeSettings(); renderLibrary(); return; }
      if ($('#settingsName').value === snapshot.display_name) $('#settingsName').value = me.display_name;
      settingsMe = me;
      applySettingsIdentity(me);
      $('#photoRemove').hidden = !me.photo;
      renderUserAvatar($('#settingsAvatar'), me);
    } catch {
      if (version === settingsRequest) $('#settingsError').textContent = 'No s’ha pogut actualitzar el compte. Torna-ho a provar.';
    }
  })();
}
function closeSettings() {
  settingsRequest++;
  $('#settingsPassword').value = '';
  $('#settingsPassword2').value = '';
  $('#settingsCurrentPassword').value = '';
  $('#settingsOverlay').classList.add('hidden');
}

function settingsValidate() {
  const name = $('#settingsName').value.trim();
  if (name !== settingsMe?.display_name && !USERNAME_RE.test(name)) return 'El nom ha de tenir 3-20 caràcters: lletres, números, punt, guió o guió baix';
  const p1 = $('#settingsPassword').value;
  const p2 = $('#settingsPassword2').value;
  if (p1 && (p1.length < 8 || p1.length > 128)) return 'La contrasenya ha de tenir entre 8 i 128 caràcters';
  if ((p1 || name !== settingsMe?.display_name) && !$('#settingsCurrentPassword').value) return 'Introdueix la contrasenya actual per confirmar el canvi';
  if (p1 && p1 !== p2) return 'Les contrasenyes no coincideixen';
  return null;
}

async function saveSettings() {
  const err = settingsValidate();
  if (err) { $('#settingsError').textContent = err; return; }
  $('#settingsError').textContent = '';
  const btn = $('#settingsSave');
  btn.disabled = true;
  try {
    const body = { displayName: $('#settingsName').value.trim() };
    const pwd = $('#settingsPassword').value;
    if (pwd) body.password = pwd;
    if ($('#settingsCurrentPassword').value) body.currentPassword = $('#settingsCurrentPassword').value;
    const me = await fetch('/api/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...requestHeaders() },
      body: JSON.stringify(body)
    }).then(r => r.json());
    if (me.error) throw new Error(me.error);
    settingsMe = me;
    applyMeToUI(me);
    if (state.section === 'usuari') renderLibrary();
    $('#settingsPassword').value = '';
    $('#settingsPassword2').value = '';
    $('#settingsCurrentPassword').value = '';
    toast('Canvis desats', 'success');
  } catch (e) {
    $('#settingsError').textContent = e.message || 'No s\'han pogut desar els canvis';
  } finally {
    btn.disabled = false;
  }
}

/** Redimensiona la imatge triada a 160×160 i la converteix en data URL. */
function readPhotoFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        // retall quadrat centrat
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function initSettingsModal() {
  $('#settingsClose').onclick = closeSettings;
  $('#settingsOverlay').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSettings(); });
  $('#settingsSave').addEventListener('click', saveSettings);
  $('#settingsAnimeToggle').addEventListener('click', () => {
    setShowAnime(!showAnimeEnabled());
    $('#settingsAnimeState').textContent = showAnimeEnabled() ? 'Activat' : 'Desactivat';
  });
  $('#settingsLogout').addEventListener('click', () => { closeSettings(); logout(); });
  $('#settingsEye').addEventListener('click', () => {
    const input = $('#settingsPassword');
    input.type = input.type === 'password' ? 'text' : 'password';
  });
  $('#settingsName').addEventListener('input', () => {
    const name = $('#settingsName').value.trim();
    const hint = $('#settingsNameHint');
    if (name && !USERNAME_RE.test(name)) {
      hint.textContent = '3-20 caràcters: lletres, números, punt, guió o guió baix';
      hint.classList.add('auth-hint-error');
    } else {
      hint.textContent = '';
      hint.classList.remove('auth-hint-error');
    }
  });
  const syncHints = () => {
    const p1 = $('#settingsPassword').value;
    const p2 = $('#settingsPassword2').value;
    const h1 = $('#settingsPasswordHint');
    const h2 = $('#settingsConfirmHint');
    if (p1 && p1.length < 8) {
      h1.textContent = 'Mínim 8 caràcters';
      h1.classList.add('auth-hint-error');
    } else { h1.textContent = ''; h1.classList.remove('auth-hint-error'); }
    if (p2 && p1 && p1 !== p2) {
      h2.textContent = 'No coincideixen';
      h2.classList.add('auth-hint-error');
    } else { h2.textContent = ''; h2.classList.remove('auth-hint-error'); }
  };
  $('#settingsPassword').addEventListener('input', syncHints);
  $('#settingsPassword2').addEventListener('input', syncHints);

  $('#photoInput').addEventListener('change', async () => {
    const file = $('#photoInput').files && $('#photoInput').files[0];
    if (!file) return;
    try {
      const dataUrl = await readPhotoFile(file);
      const r = await fetch('/api/me/avatar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...requestHeaders() },
        body: JSON.stringify({ photo: dataUrl })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Error');
      settingsMe = d.photo !== undefined ? { ...settingsMe, photo: d.photo } : settingsMe;
      renderUserAvatar($('#settingsAvatar'), settingsMe);
      applyMeToUI(settingsMe);
      if (state.section === 'usuari') renderLibrary();
      $('#photoRemove').hidden = false;
      toast('Foto actualitzada', 'success');
    } catch (e) {
      toast(e.message || 'No s\'ha pogut pujar la foto', 'error');
    } finally {
      $('#photoInput').value = '';
    }
  });

  $('#photoRemove').addEventListener('click', async () => {
    try {
      const r = await fetch('/api/me/avatar', { method: 'DELETE', headers: requestHeaders() });
      if (!r.ok) throw new Error('Error');
      settingsMe = { ...settingsMe, photo: null };
      renderUserAvatar($('#settingsAvatar'), settingsMe);
      applyMeToUI(settingsMe);
      if (state.section === 'usuari') renderLibrary();
      $('#photoRemove').hidden = true;
      toast('Foto eliminada', 'success');
    } catch (e) {
      toast('No s\'ha pogut eliminar la foto', 'error');
    }
  });
}

async function renderDetail(id, opts) {
  opts = opts || {};
  const version = ++viewVersion;
  if (opts.navigate !== false) navigateTo(`/detall/${encodeURIComponent(id)}`);
  document.body.classList.remove('on-home','browse-view');
  window.scrollTo({ top: 0, behavior: 'instant' });
  const content = $('#content');
  content.innerHTML = skeletonDetail();
  try {
    const title = withPlayableEpisode(await api(`/api/titles/${encodeURIComponent(id)}`));
    if (version !== viewVersion) return;
    const typeLabel = TYPE_LABELS[title.type] || title.type;
    const poster = title.poster_url
      ? `<img class="detail-poster" src="${escapeHtml(title.poster_url)}" alt="">`
      : `<div class="detail-poster placeholder" style="aspect-ratio:2/3;background:#1f1f33;display:flex;align-items:center;justify-content:center;"><div style="width:28%;color:#4a4a6a;">${ICON_POSTER_PLACEHOLDER.replace('<svg class="poster-ph" width="40" height="40"', '<svg class="poster-ph" width="100%" height="auto"')}</div></div>`;
    const playTarget = title.episodes?.find(ep => !ep.progress?.completed) || title.episodes?.[0];
    const rating = Number(title.vote_average || 0);
    const ratingHtml = rating > 0
      ? `<span class="meta-pill pill-rating">${ICON_STAR} ${rating.toFixed(1)}</span>`
      : '';

    // Only verified direct URLs with Catalan audio are shown.
    const validLink = p => { try { return new URL(p.url).protocol === 'https:' && p.verified === true && p.audio === 'ca'; } catch { return false; } };
    const providers = (title.providers || []).filter(validLink);
    const directProvider = providers[0];
    const cinema = (title.cinema_sessions || []).filter(p=>{
      try {const u=new URL(p.url);return p.verified===true&&p.audio==='ca'&&p.version==='VO'&&u.origin==='https://www.gencat.cat'&&u.pathname==='/llengua/cinema/sessions_film.html'&&/^\d+$/.test(u.searchParams.get('film')||'')&&/^\d+$/.test(u.searchParams.get('captacine')||'')&&/^\d{2}\/\d{2}\/\d{4}$/.test(u.searchParams.get('captadata')||'');}catch{return false;}
    });
    const cinemaRows=cinema.map(p=>{
      const date=new Date(p.date+'T12:00:00');
      return `<a class="episode-item cinema-item" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
        <span class="episode-title"><strong>${escapeHtml(p.venue)}</strong><small class="provider-evidence">${escapeHtml(p.city)} · ${escapeHtml(date.toLocaleDateString('ca-ES',{day:'numeric',month:'long',year:'numeric'}))} · VO en català</small>${p.address?`<small class="provider-evidence">${escapeHtml(p.address)}</small>`:''}</span>
        <span class="episode-progress">Sessió ${ICON_CHEV_R}</span>
      </a>`;
    }).join('');
    const cinemaCheck=cinema.length?cinema[0].source_updated.slice(0,10).split('-').reverse().join('/'):'';

    const providerRows = providers.map(p => {
      const name = PROVIDER_LABELS[p.name] || p.name;
      const kind = PROVIDER_KIND_LABELS[p.kind] || p.kind;
      const date = p.checked_at ? new Date(p.checked_at) : null;
      const checked = date && !Number.isNaN(date.getTime()) ? ` · Revisat ${date.toLocaleDateString('ca-ES')}` : '';
      return `<a class="episode-item provider-item" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
        <span class="episode-num">${escapeHtml(name)}</span>
        <span class="episode-title">${escapeHtml(kind)}<small class="provider-evidence">${['filmin','movistar'].includes(p.source)?'Àudio català confirmat per Goita què fan ara':p.source==='ib3'?'Versió original catalana contrastada amb desdelsofà.cat':p.source==='apunt'?'Versió original valenciana contrastada amb desdelsofà.cat i Apunts de Llengua':p.source==='wikimedia'?'Versió catalana catalogada · Llicència CC BY 3.0':p.source==='beteve'?'Versió original catalana contrastada amb Catalan Films':p.source==='directa'?'Versió original en català i castellà publicada en obert per la productora':p.source==='creaciopositiva'?'Versió catalana publicada en obert per la productora':'Àudio català confirmat per la plataforma'}${escapeHtml(checked)}</small></span>
        <span class="episode-progress">Obre ${ICON_CHEV_R}</span>
      </a>`;
    }).join('');
    const goitaEvidence=providers.find(p=>['filmin','movistar'].includes(p.source)&&typeof p.evidence_url==='string'&&/^https:\/\/goitaquefanara\.cat\/item\/[A-Za-z0-9-]+$/.test(p.evidence_url));

    content.innerHTML = `
      <div class="detail ${title.backdrop_url?'has-art':'no-art'}">
        <button class="detail-back" id="backBtn" aria-label="Torna">${ICON_CHEV_L}</button>
        ${title.backdrop_url ? `<div class="detail-bg"><img src="${escapeHtml(title.backdrop_url)}" alt=""></div>` : ''}
        ${poster}
        <div class="detail-info">
          <h1>${escapeHtml(title.catalan_title || title.original_title)}</h1>
          <div class="detail-meta">
            <span class="meta-pill">${escapeHtml(typeLabel)}</span>
            ${title.is_anime ? '<span class="meta-pill pill-anime">Anime</span>' : ''}
            ${title.year ? `<span class="meta-pill">${escapeHtml(title.year)}</span>` : ''}
            ${title.runtime ? `<span class="meta-pill">${title.runtime} min</span>` : ''}
            ${ratingHtml}
            ${title.original_title !== (title.catalan_title || title.original_title) ? `<span>${escapeHtml(title.original_title)}</span>` : ''}
          </div>
          ${(title.synopsis_ca || title.synopsis_fallback) ? `<details class="detail-description"><summary>Més informació</summary><p class="detail-synopsis">${escapeHtml(title.synopsis_ca || title.synopsis_fallback)}</p></details>` : ''}
          ${(title.genres && title.genres.length) ? `<div class="genres">${title.genres.map(g => `<span class="genre-tag">${escapeHtml(GENRE_LABELS[g] || g)}</span>`).join('')}</div>` : ''}
          <div class="detail-actions">
            ${directProvider ? `<a class="btn-play" id="directWatch" href="${escapeHtml(directProvider.url)}" target="_blank" rel="noopener noreferrer">Veure a ${escapeHtml(PROVIDER_LABELS[directProvider.name]||directProvider.name)} ${ICON_CHEV_R}</a>` : ''}
            ${!directProvider&&cinema.length?`<a class="btn-play" href="#cinema-sessions">Veure sessions ${ICON_CHEV_R}</a>`:''}
            ${playTarget ? `<button class="${providers.length || cinema.length ? 'btn-arrow' : 'btn-play'}" id="playBtn" data-episode="${escapeHtml(playTarget.id)}">${ICON_PLAY_SMALL} Reprodueix</button>` : ''}
            <button class="btn-watch-detail ${state.watch.has(title.id) ? 'saved' : ''}" id="detailWatchBtn" aria-label="Desa a la meva llista" aria-pressed="${state.watch.has(title.id)}" data-watch-detail="${escapeHtml(title.id)}">
              <span class="win-ico">${state.watch.has(title.id) ? ICON_HEART_FILL : ICON_HEART_EMPTY}</span>
              <span class="win-txt">${state.watch.has(title.id) ? 'Desat' : 'Desa'}</span>
            </button>
          </div>
        </div>
      </div>
      <section class="episodes provider-section" id="providers" tabindex="-1">
        <h2>On veure-ho legalment</h2>
        ${title.details_missing_at ? '<p class="provider-explanation">TMDb ja no retorna aquesta fitxa. Conservem les dades anteriors; les fonts directes es comproven per separat.</p>' : ''}
        ${providerRows ? `<p class="provider-explanation">Enllaços directes amb disponibilitat i àudio català verificats.</p><div class="episode-list">${providerRows}</div>${goitaEvidence?`<p class="provider-explanation">Font de la pista catalana: <a href="${escapeHtml(goitaEvidence.evidence_url)}" target="_blank" rel="noopener noreferrer">Goita què fan ara</a>.</p>`:''}` : `<p class="provider-explanation">Encara no tenim cap enllaç de reproducció en línia verificat amb àudio català per a aquest títol.</p>`}
        ${!playTarget && !providers.length && !cinema.length ? `<p class="provider-explanation">La reproducció integrada només està disponible per a obres amb drets lliures.</p>` : ''}
      </section>
      ${cinemaRows?`<section class="episodes provider-section" id="cinema-sessions" tabindex="-1"><h2>Al cinema</h2><p class="provider-explanation">Projeccions programades en versió original. Consulta la sala per confirmar l’horari i possibles canvis.</p><div class="episode-list">${cinemaRows}</div><p class="provider-explanation">Font: <a href="https://analisi.transparenciacatalunya.cat/Cultura-oci/Cinema-en-catal-/y2v3-axzp" target="_blank" rel="noopener noreferrer">Generalitat de Catalunya. Departament de Cultura, Cinema en català</a>. Darrera actualització: ${escapeHtml(cinemaCheck)}.</p></section>`:''}
    `;

    $('#backBtn').onclick = () => {
    if (history.state && history.state.h && location.pathname !== '/') history.back();
    else setSection('inici');
  };
    $('#playBtn')?.addEventListener('click', (e) => openPlayer(e.currentTarget.dataset.episode, title));
    $('#detailWatchBtn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const id = btn.dataset.watchDetail;
      await toggleWatch(id, null);
      if (!btn.isConnected) return;
      const saved = state.watch.has(id);
      btn.classList.toggle('saved', saved);
      btn.setAttribute('aria-pressed', String(saved));
      btn.querySelector('.win-ico').innerHTML = saved ? ICON_HEART_FILL : ICON_HEART_EMPTY;
      btn.querySelector('.win-txt').textContent = saved ? 'Desat' : 'Desa';
    });
  } catch (e) {
    if (version !== viewVersion) return;
    content.innerHTML = '<div class="empty">No s’ha pogut carregar la fitxa.<br><button class="btn" id="retryTitle">Torna-ho a provar</button></div>';
    $('#retryTitle').onclick=()=>renderDetail(id,{navigate:false});
  }
}

/** Reproducció directa des d'una targeta de "Continuar veient". */
async function openPlayerDirect(episodeId) {
  const version = ++viewVersion;
  try {
    const title = withPlayableEpisode(await api(`/api/titles/${encodeURIComponent(episodeId)}`));
    if (version !== viewVersion) return;
    if (title.playable && title.episodes?.some(ep=>ep.id===episodeId)) {openPlayer(episodeId,title);return;}
  } catch {}
  if (version===viewVersion) {
    toast('Aquest contingut no està disponible al reproductor.','error');
    if(location.pathname.startsWith('/reproductor/'))setSection('inici');
  }
}

function stageEnterFullscreen() {
  const stage = $('#playerStage');
  try {
    if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
    else {
      const v = window.__player && window.__player.video;
      if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    }
  } catch (e) { /* no és fatal */ }
}

function stageToggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else stageEnterFullscreen();
}

function retryPlay(video) {
  const player=window.__player;
  if (!player) return;
  const tryPlay=()=>{if(window.__player===player)video.play().catch(()=>playerControlsShow(true));};
  if(video.readyState>=1)tryPlay();else video.addEventListener('loadedmetadata',tryPlay,{once:true});
}

/* ── Comportament global de la UI del reproductor ── */

let _hideTimer = null;
let _seekHintTimer = null;
let _lastPointerDown = { x: 0, y: 0 };

function menuOpen() {
  return ['menuAudio', 'menuSubs', 'menuSpeed', 'menuEpisodes'].some(id => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  });
}

function playerControlsShow(persist) {
  clearTimeout(_hideTimer);
  $('#playerStage').classList.remove('controls-hidden');
  if (!persist) playerControlsScheduleHide();
}

function playerControlsHide() {
  const stage = $('#playerStage');
  if (stage.classList.contains('controls-hidden')) return;
  closePlayerMenus();
  stage.classList.add('controls-hidden');
}

function playerControlsScheduleHide(delay) {
  clearTimeout(_hideTimer);
  _hideTimer = setTimeout(() => {
    const p = window.__player;
    if (!p || !p.video || p.video.paused || p.video.ended) return;
    if (menuOpen() || $('#volumeWrap').classList.contains('open') || $('#playerControls').querySelector(':focus-visible')) { playerControlsShow(true); return; }
    $('#playerStage').classList.add('controls-hidden');
  }, delay ?? 2000);
}

function playerControlsToggle() {
  const stage = $('#playerStage');
  if (stage.classList.contains('controls-hidden')) playerControlsShow();
  else playerControlsHide();
}

function togglePlay(video) {
  if (!video) return;
  if (video.paused) video.play().catch(()=>playerControlsShow(true)); else video.pause();
  playerControlsShow();
}

function showSeekHint(text) {
  const el = $('#seekHint');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  clearTimeout(_seekHintTimer);
  _seekHintTimer = setTimeout(() => el.classList.add('hidden'), 800);
}

function seekRelative(video, delta) {
  if (!video || !isFinite(video.duration)) return;
  video.currentTime = Math.min(video.duration || 0, Math.max(0, (video.currentTime || 0) + delta));
  showSeekHint((delta < 0 ? '↶' : '↷') + ' ' + Math.abs(delta));
}

/* ── Volum (nivell global, recordat) ── */

const VOLUME_KEY = 'hermes_volume';
function loadVolume() {
  const v = parseFloat(localStorage.getItem(VOLUME_KEY));
  return isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
}
function saveVolume(v) {
  try { localStorage.setItem(VOLUME_KEY, String(v)); } catch (e) { /* quota */ }
}
function setVolume(video, state, val) {
  val = Math.min(1, Math.max(0, val));
  state.volume = val;
  video.volume = val;
  if (val > 0 && state.muted) { state.muted = false; video.muted = false; }
  updateVolumeUI();
  saveVolume(val);
}
function toggleMute(video, state) {
  if (state.muted || state.volume <= 0) {
    state.muted = false;
    video.muted = false;
    if (state.volume <= 0) setVolume(video, state, 0.5);
  } else {
    state._prevVolume = state.volume;
    state.muted = true;
    video.muted = true;
  }
  updateVolumeUI();
  saveVolume(state.volume);
}
function updateVolumeUI() {
  const p = window.__player;
  if (!p) return;
  const st = p.state;
  const btn = $('#btnVolume');
  const slider = $('#volumeSlider');
  const shown = st.muted && st._prevVolume != null ? st._prevVolume : st.volume;
  const muted = st.muted || st.volume <= 0;
  let icon = ICON_MUTE;
  if (!muted) icon = shown <= 0.33 ? ICON_VOLUME_LOW : (shown <= 0.67 ? ICON_VOLUME : ICON_VOLUME_HIGH);
  if (btn) btn.innerHTML = icon;
  if (slider) slider.value = Math.round(shown * 100);
  setVolumeFill(Math.round(shown * 100));
}

/* ── Esdeveniments globals del reproductor (es vinculen una sola vegada) ── */

function initPlayerUI() {
  const stage = $('#playerStage');

  // Fullscreen real del navegador: Esc / botó del navegador mantenen la icona al dia
  document.addEventListener('fullscreenchange', () => {
    const btn = $('#btnFullscreen');
    if (btn) btn.innerHTML = document.fullscreenElement === stage ? ICON_FULLSCREEN_EXIT : ICON_FULLSCREEN;
    if (window.__player) playerControlsShow(true);
  });

  // Activitat del ratolí → controls visibles i reinicia el temporitzador d'amagat
  stage.addEventListener('pointermove', () => playerControlsShow());
  stage.addEventListener('pointerdown', () => playerControlsShow());

  // Mentre el ratolí és sobre els controls, no s'amaguen
  $('#playerControls').addEventListener('pointerenter', () => playerControlsShow(true));
  $('#playerControls').addEventListener('pointerleave', () => playerControlsShow());

  // En sortir del stage amb ratolí s'amaguen els controls (només punter fi)
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stage.addEventListener('mouseleave', () => {
      const p = window.__player;
      if (!(p && p.video && p.video.paused)) playerControlsScheduleHide();
    });
  }

  // Clic amb ratolí sobre el vídeo = play/pausa (no interfereix amb el tàctil)
  stage.addEventListener('pointerdown', (e) => { _lastPointerDown = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (e.target.closest('.player-controls, .player-header, .player-menu, .volume-pop')) return;
    const dx = e.clientX - _lastPointerDown.x;
    const dy = e.clientY - _lastPointerDown.y;
    if (Math.hypot(dx, dy) > 10) return; // era un arrossegament
    const p = window.__player;
    if (p && p.video) togglePlay(p.video);
  });

  // Gestos tàctils: 1 toc → mostrar/amagar controls; doble toc → -10s | play/pausa | +10s
  let lastTap = 0, lastTapX = -1, lastTapY = -1, singleTimer = null;
  stage.addEventListener('touchend', (e) => {
    const touch = e.changedTouches && e.changedTouches[0];
    if (!touch) return;
    if (e.target.closest('.player-controls, .player-header, .player-menu, .volume-pop')) return;
    const r = stage.getBoundingClientRect();
    const x = touch.clientX - r.left;
    const y = touch.clientY - r.top;
    const now = Date.now();
    const isDouble = (now - lastTap < 300) && Math.abs(x - lastTapX) < 44 && Math.abs(y - lastTapY) < 44;
    lastTap = now; lastTapX = x; lastTapY = y;
    if (isDouble) {
      clearTimeout(singleTimer);
      const p = window.__player;
      if (!p || !p.video) return;
      const zone = x < r.width * 0.34 ? 'left' : x > r.width * 0.66 ? 'right' : 'center';
      if (zone === 'left') seekRelative(p.video, -10);
      else if (zone === 'right') seekRelative(p.video, 10);
      else togglePlay(p.video);
    } else {
      clearTimeout(singleTimer);
      singleTimer = setTimeout(() => playerControlsToggle(), 300);
    }
  }, { passive: true });

  // Volum: en ratolí el clic fa mute/unmute; en tàctil alterna el popup amb el slider
  const coarse = window.matchMedia('(pointer: coarse), (hover: none)').matches;
  const wrap = $('#volumeWrap');
  $('#btnVolume').onclick = (e) => {
    e.stopPropagation();
    const p = window.__player;
    if (!p) return;
    if (coarse) {
      const wasOpen=wrap.classList.contains('open');
      closePlayerMenus();
      wrap.classList.toggle('open',!wasOpen);
      if (wrap.classList.contains('open')) playerControlsShow(true);
    } else {
      toggleMute(p.video, p.state);
      playerControlsShow();
    }
  };
  $('#volumeSlider').oninput = (e) => {
    const p = window.__player;
    if (!p) return;
    setVolume(p.video, p.state, Number(e.target.value) / 100);
    playerControlsShow(true);
  };

  // Menús contextuals (àudio / subtítols / velocitat / episodis)
  [['btnAudio', 'menuAudio'], ['btnSubs', 'menuSubs'], ['btnSpeed', 'menuSpeed'], ['btnEpisodes', 'menuEpisodes']].forEach(([btnId, menuId]) => {
    const btn = $('#' + btnId);
    const menu = document.getElementById(menuId);
    btn.onclick = (e) => {
      e.stopPropagation();
      const isHidden = menu.classList.contains('hidden');
      closePlayerMenus();
      if (isHidden) menu.classList.remove('hidden');
      playerControlsShow(true);
    };
  });

  // Pantalla completa
  $('#btnFullscreen').onclick = () => { stageToggleFullscreen(); playerControlsShow(true); };

  // Botons ±10 s i play/pausa (usen el reproductor actiu)
  $('#btnPlay').onclick = () => { const p = window.__player; if (p) togglePlay(p.video); };
  $('#btnBack10').onclick = () => { const p = window.__player; if (p) seekRelative(p.video, -10); };
  $('#btnFwd10').onclick = () => { const p = window.__player; if (p) seekRelative(p.video, 10); };
}

async function openPlayer(episodeId, title) {
  const overlay = $('#playerOverlay');
  const video = $('#videoElement');
  const ep = title.episodes.find(x => x.id === episodeId);
  if (!title.playable || !ep) { toast(PLAY_UNAVAILABLE_TIP,'error'); return; }
  const isMovie = title.type === 'movie';
  $('#playerTitle').textContent = `${title.catalan_title || title.original_title}${ep && !isMovie && ep.episode_title ? ' — ' + ep.episode_title : ''}`;

  // Estat intern del reproductor actual
  const state = {
    episodeId,
    title,
    ep,
    isMovie,
    currentAudio: null,   // index de pista
    currentSub: null,     // clave: 'external' | 'embedded-<idx>' | null
    speed: 1,
    muted: false,
    volume: loadVolume(),
    tracks: null,
    prefs: {},
    nextEp: null,
    prevEp: null
  };

  // Ordenar episodis i calcular prev/next (només sèries)
  if (!isMovie && title.episodes && title.episodes.length) {
    const list = [...title.episodes].sort((a, b) =>
      (a.season_number || 0) - (b.season_number || 0) || (a.episode_number || 0) - (b.episode_number || 0));
    const idx = list.findIndex(e => e.id === episodeId);
    state.prevEp = idx > 0 ? list[idx - 1] : null;
    state.nextEp = idx > -1 && idx < list.length - 1 ? list[idx + 1] : null;
  }

  $('#btnAudio').hidden = true; $('#btnSubs').hidden = true;
  const epsBtn = $('#btnEpisodes');
  epsBtn.hidden = isMovie || !title.episodes || title.episodes.length <= 1;
  buildEpisodesMenu(state);

  overlay.classList.remove('hidden');
  closePlayerMenus();

  // Ruta dedicada al reproductor: URL pròpia i botó «enrere» que torna on eres
  const playerPath = `/reproductor/${encodeURIComponent(episodeId)}`;
  if (location.pathname !== playerPath) {
    if (location.pathname.startsWith('/reproductor/')) {
      history.replaceState({ h: (history.state && history.state.h) || '/' }, '', playerPath);
    } else {
      history.pushState({ h: location.pathname + location.search }, '', playerPath);
    }
  }

  // Exposar el reproductor actiu per als atalls de teclat globals
  window.__player = { video, state };

  // Reproducció immediata dins del gest de l'usuari (el reproductor omple el
  // viewport sense entrar en fullscreen real del navegador):
  // si esperem peticions asíncrones, el navegador pot bloquejar l'autoplay.
  setupVideoElement(video, state, ep);
  refreshAudioMenu(state, video);
  refreshSubsMenu(state, video, ep);
  refreshSpeedMenu(state, video);
  retryPlay(video);
  playerControlsShow();

  // Carregar pistes + preferències de l'usuari (en segon pla, un cop ja reprodueix)
  let tracks = null;
  try { tracks = await api(`/api/episodes/${episodeId}/tracks`); } catch (e) { /* ignore */ }
  if (window.__player?.state !== state) return;
  state.tracks = tracks;
  $('#btnAudio').hidden = !(tracks?.audios?.length > 1);
  $('#btnSubs').hidden = !(tracks?.subtitles?.length || ep?.subtitle_path);
  try { state.prefs = await api('/api/me/preferences'); } catch (e) { state.prefs = {}; }

  if (window.__player?.state !== state) return;
  // Pre-generar les pistes d'àudio alternatives en background (canvi instantani)
  if (tracks && tracks.audios && tracks.audios.length > 1) {
    fetch(`/api/episodes/${episodeId}/prefetch`, { method: 'POST', headers: requestHeaders() }).catch(() => {});
  }

  // Aplicar preferències desades (àudio / subs / velocitat) un cop carregades
  let audioChanged = false;
  if (state.prefs.audioIndex != null && tracks && tracks.audios.some(a => a.index === state.prefs.audioIndex) && state.currentAudio !== state.prefs.audioIndex) {
    state.currentAudio = state.prefs.audioIndex;
    audioChanged = true;
  }
  let subChanged = false;
  if (state.prefs.subtitles === 'external' && ep && ep.subtitle_path) {
    if (state.currentSub !== 'external') { state.currentSub = 'external'; subChanged = true; }
  } else if (state.prefs.subtitles && typeof state.prefs.subtitles === 'string' && state.prefs.subtitles.startsWith('embedded-') && tracks) {
    const idx = Number(state.prefs.subtitles.replace('embedded-', ''));
    if (tracks.subtitles.some(s => s.index === idx) && state.currentSub !== state.prefs.subtitles) { state.currentSub = state.prefs.subtitles; subChanged = true; }
  }
  if (state.prefs.speed) state.speed = state.prefs.speed;

  if (audioChanged || subChanged) {
    if (audioChanged) applyAudio(video, state);
    if (subChanged) {
      const track = document.querySelector('#subtitleTrack');
      applySubtitles(track, video, state, ep);
    } else {
      video.load();
    }
    retryPlay(video);
  } else {
    video.playbackRate = state.speed;
  }

  refreshAudioMenu(state, video);
  refreshSubsMenu(state, video, ep);
  refreshSpeedMenu(state, video);
}

/* ── Helpers i controls del reproductor ── */

function formatTime(s) {
  if (!isFinite(s) || s < 0) s = 0;
  s = Math.floor(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function langLabel(lang, fallback) {
  if (!lang) return fallback || 'Sense idioma';
  const map = { cat: 'Català', ca: 'Català', spa: 'Castellà', es: 'Castellà', eng: 'Anglès', en: 'Anglès', jpn: 'Japonès', ja: 'Japonès', fra: 'Francès', fr: 'Francès', deu: 'Alemany', de: 'Alemany', ita: 'Italià', it: 'Italià', por: 'Portuguès', pt: 'Portuguès' };
  return map[lang.toLowerCase()] || lang.toUpperCase();
}

function closePlayerMenus() {
  $('#volumeWrap').classList.remove('open');
  ['menuAudio', 'menuSubs', 'menuSpeed', 'menuEpisodes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

function savePrefs(prefs) {
  if (!activeProfileId()) return;
  fetch('/api/me/preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...requestHeaders() },
    body: JSON.stringify(prefs)
  }).catch(e => console.error('Error desant preferències:', e));
}

function buildEpisodesMenu(state) {
  const menu = $('#menuEpisodes');
  const list = state.title.episodes && state.title.episodes.length ? [...state.title.episodes].sort((a, b) =>
    (a.season_number || 0) - (b.season_number || 0) || (a.episode_number || 0) - (b.episode_number || 0)) : [];
  menu.innerHTML =
    `<div class="menu-caption">Episodis</div>` +
    list.map(e => {
      const active = e.id === state.episodeId;
      const label = e.episode_title || `Episodi ${e.episode_number || e.id.slice(0, 6)}`;
      return `<button class="menu-item${active ? ' active' : ''}" data-ep="${e.id}"><span>${escapeHtml(label)}</span>${active ? '<span class="check"></span>' : ''}</button>`;
    }).join('');
  menu.querySelectorAll('[data-ep]').forEach(btn => {
    btn.onclick = () => {
      const target = btn.dataset.ep;
      const targetTitle = state.title;
      closePlayer();
      // Reactivar el reproductor amb el mateix títol però el nou episodi
      setTimeout(() => openPlayer(target, targetTitle), 60);
    };
  });
}

/* ── Icones SVG del reproductor ── */

const ICON_PLAY = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><polygon points="7,4 20,12 7,20"/></svg>';
const ICON_PAUSE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
const ICON_VOLUME = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11,5 6,9 2,9 2,15 6,15 11,19"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
const ICON_VOLUME_LOW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11,5 6,9 2,9 2,15 6,15 11,19"/><path d="M9.5 9.5a3 3 0 0 1 0 5"/></svg>';
const ICON_VOLUME_HIGH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11,5 6,9 2,9 2,15 6,15 11,19"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a8.5 8.5 0 0 1 0 13"/></svg>';
const ICON_MUTE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11,5 6,9 2,9 2,15 6,15 11,19"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

function setPlayIcon(paused) {
  const btn = $('#btnPlay');
  if (!btn) return;
  btn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
}

function setVolumeIcon(muted) {
  const btn = $('#btnVolume');
  if (!btn) return;
  btn.innerHTML = muted ? ICON_MUTE : ICON_VOLUME;
}

function setProgressFill(pct) {
  const bar = $('#progressBar');
  if (!bar) return;
  bar.style.background = `linear-gradient(to right, var(--amber) ${pct}%, rgba(255,255,255,0.25) ${pct}%)`;
}

function setVolumeFill(pct) {
  const slider = $('#volumeSlider');
  if (!slider) return;
  slider.style.background = `linear-gradient(to right, var(--amber) ${pct}%, rgba(255,255,255,0.28) ${pct}%)`;
}

function setupVideoElement(video, state, ep) {
  // Netejar antics listeners/tracks globals
  $('#playerStage').classList.remove('controls-hidden');
  video.pause();

  // Restablir els controls a l'inici
  setPlayIcon(true);
  $('#ctrlTime').textContent = '0:00 / 0:00';
  $('#progressBar').value = 0;
  setProgressFill(0);
  video.volume = state.volume;
  video.muted = state.muted;
  updateVolumeUI();

  // Configurar la pista d'àudio i el src (remux si cal)
  applyAudio(video, state);

  // Crear el <track> de subtítols (prefixat)
  const oldTrack = document.querySelector('video#videoElement track');
  if (!oldTrack) {
    const t = document.createElement('track');
    t.id = 'subtitleTrack';
    t.kind = 'subtitles';
    video.appendChild(t);
  }

  const track = document.querySelector('#subtitleTrack');
  applySubtitles(track, video, state, ep);

  // Restaurar progrés (només just després d'obrir)
  if (ep && ep.progress && ep.progress.position_seconds > 0 && !ep.progress.completed) {
    const onLoaded = () => { if(window.__player?.state === state) video.currentTime = Math.min(ep.progress.position_seconds, video.duration || ep.progress.position_seconds); };
    video.addEventListener('loadedmetadata', onLoaded, { once: true });
  }

  // Temps / progrés / duració
  video.ontimeupdate = () => {
    $('#ctrlTime').textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
    if (video.duration) {
      const pct = (video.currentTime / video.duration) * 100;
      $('#progressBar').value = pct;
      setProgressFill(pct);
    }
  };
  $('#progressBar').oninput = (e) => {
    if (video.duration) {
      video.currentTime = (e.target.value / 100) * video.duration;
      setProgressFill(e.target.value);
    }
  };

  // Buffering
  const buff = $('#playerBuffering');
  video.onwaiting = () => { if (buff) buff.classList.remove('hidden'); };
  video.onplaying = () => { if (buff) buff.classList.add('hidden'); };
  video.onerror = () => { if (buff) buff.classList.add('hidden'); if(window.__player?.state===state) { playerControlsShow(true); toast('No s’ha pogut reproduir el fitxer.','error'); } };

  video.onplay = () => { setPlayIcon(false); playerControlsShow(); };
  video.onpause = () => { setPlayIcon(true); playerControlsShow(true); };

  // Desar progrés periòdicament
  clearInterval(video._progressTimer);
  video._progressTimer = setInterval(() => {
    if (!video.paused && !video.ended && video.currentTime > 0) {
      const completed = video.duration && (video.duration - video.currentTime) < 5;
      postProgress(state.episodeId, video.currentTime, completed);
    }
  }, 5000);

  // Fi de la reproducció: desa progrés i avança al següent episodi (si n'hi ha)
  video.onended = () => {
    postProgress(state.episodeId, Math.floor(video.duration || 0), true);
    if (state.nextEp && window.__player && window.__player.state === state) {
      setTimeout(() => {
        if (window.__player && window.__player.state === state) openPlayer(state.nextEp.id, state.title);
      }, 1000);
    } else {
      playerControlsShow(true);
    }
  };

  video.playbackRate = state.speed;

  // Autoreproducció en obrir el reproductor


  video.focus();
}

/** Plega un menú i aplica la pista d'àudio sol·licitada (remux a demanda). */
function applyAudio(video, state) {
  const audioIndex = state.currentAudio;
  closePlayerMenus();
  if (audioIndex == null) {
    // Pista per defecte: fitxer original via Nginx
    video.src = `/api/stream/${state.episodeId}`;
    return;
  }
  // Seleccionar pista alternativa amb remux
  video.src = `/api/stream/${state.episodeId}?audio=${audioIndex}`;
}

/** Aplica els subtítols: cap/extern/incrustat. */
function applySubtitles(track, video, state, ep) {
  const key = state.currentSub;
  const position = video.currentTime;

  if (key == null) {
    track.removeAttribute('src');
    if (track.track) track.track.mode = 'disabled';
    return;
  }
  let src;
  if (key === 'external') {
    src = `/api/subtitles/${state.episodeId}`;
  } else {
    const idx = key.replace('embedded-', '');
    src = `/api/episodes/${state.episodeId}/subtitles/embedded/${idx}`;
  }
  // Si ja havíem començat a reproduir, conservem la posició (no reinicia).
  if (position > 0) {
    const onMeta = () => { video.currentTime = position; };
    video.addEventListener('loadedmetadata', onMeta, { once: true });
  }
  track.setAttribute('src', src);
  if (track.track) track.track.mode = 'showing';
  video.load();
}

/* ── Menús (construcció) ── */

function refreshAudioMenu(state, video) {
  const menu = $('#menuAudio');
  const btn = $('#btnAudio');
  const tracks = state.tracks;
  const audios = (tracks && tracks.audios) || [];

  if (audios.length <= 1) {
    btn.hidden = true;
    menu.innerHTML = '';
    return;
  }
  btn.hidden = false;
  btn.classList.toggle('active', state.currentAudio != null);

  const audioIndex = state.currentAudio;
  const defaultIdx = tracks && tracks.defaultAudioIndex;
  const activeKey = audioIndex != null ? audioIndex : defaultIdx;

  menu.innerHTML = `<div class="menu-caption">Pista d'àudio</div>` +
    audios.map(a => {
      const key = a.index;
      const isActive = key === activeKey;
      const label = langLabel(a.lang, `Pista ${a.index + 1}`) + (a.channels ? ` (${a.channels}.${a.channels > 2 ? '1' : '0'})` : '');
      return `<button class="menu-item${isActive ? ' active' : ''}" data-audio="${key}"><span>${escapeHtml(label)}</span>${isActive ? '<span class="check"></span>' : ''}</button>`;
    }).join('');

  menu.querySelectorAll('[data-audio]').forEach(item => {
    item.onclick = () => {
      const idx = Number(item.dataset.audio);
      state.currentAudio = idx;
      savePrefs({ audioIndex: idx, audioLang: (audios.find(a => a.index === idx) || {}).lang || null });
      applyAudio(video, state);
      refreshAudioMenu(state, video);
      playerControlsShow();
    };
  });
}

function refreshSubsMenu(state, video, ep) {
  const menu = $('#menuSubs');
  const btn = $('#btnSubs');
  const tracks = state.tracks;
  const embedded = (tracks && tracks.subtitles) || [];
  const hasExternal = !!(ep && ep.subtitle_path);

  const hasAny = hasExternal || embedded.length > 0;
  if (!hasAny) {
    btn.hidden = true;
    btn.classList.remove('active');
    menu.innerHTML = '';
    return;
  }
  btn.hidden = false;

  const current = state.currentSub;
  btn.classList.toggle('active', current != null);

  let html = `<div class="menu-caption">Subtítols</div>` +
    `<button class="menu-item${current == null ? ' active' : ''}" data-sub="off"><span>Desactivats</span>${current == null ? '<span class="check"></span>' : ''}</button>`;
  if (hasExternal) {
    const isActive = current === 'external';
    html += `<button class="menu-item${isActive ? ' active' : ''}" data-sub="external"><span>Subtítols externs</span>${isActive ? '<span class="check"></span>' : ''}</button>`;
  }
  embedded.forEach(s => {
    const key = `embedded-${s.index}`;
    const isActive = current === key;
    html += `<button class="menu-item${isActive ? ' active' : ''}" data-sub="${key}"><span>${escapeHtml(langLabel(s.lang, 'Incrustat') + (s.lang ? '' : ` ${s.index + 1}`))}</span>${isActive ? '<span class="check"></span>' : ''}</button>`;
  });
  menu.innerHTML = html;

  menu.querySelectorAll('[data-sub]').forEach(item => {
    item.onclick = () => {
      const val = item.dataset.sub;
      state.currentSub = val === 'off' ? null : val;
      savePrefs({ subtitles: state.currentSub });
      const track = document.querySelector('#subtitleTrack');
      applySubtitles(track, video, state, ep);
      refreshSubsMenu(state, video, ep);
      playerControlsShow();
    };
  });
}

function refreshSpeedMenu(state, video) {
  const menu = $('#menuSpeed');
  const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
  const label = $('#speedLabel');
  if (label) label.textContent = `${state.speed}×`;
  menu.innerHTML = `<div class="menu-caption">Velocitat</div>` +
    speeds.map(v => {
      const isActive = v === state.speed;
      return `<button class="menu-item${isActive ? ' active' : ''}" data-speed="${v}"><span>${v}×</span>${isActive ? '<span class="check"></span>' : ''}</button>`;
    }).join('');
  menu.querySelectorAll('[data-speed]').forEach(item => {
    item.onclick = () => {
      const val = Number(item.dataset.speed);
      state.speed = val;
      video.playbackRate = val;
      savePrefs({ speed: val });
      refreshSpeedMenu(state, video);
      playerControlsShow();
    };
  });
}

function postProgress(episodeId, positionSeconds, completed) {
  if (!activeProfileId()) return;
  fetch('/api/progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...requestHeaders() },
    body: JSON.stringify({ episodeId, positionSeconds: Math.floor(positionSeconds), completed: !!completed })
  }).then(r => { if (!r.ok) throw new Error(r.status); }).catch(e => console.error('Error desant progrés:', e));
}

function closePlayer() {
  const video = $('#videoElement');
  const p = window.__player;
  if (p && video.currentTime > 0) postProgress(p.state.episodeId,video.currentTime,video.ended || (Number.isFinite(video.duration) && video.duration-video.currentTime<5));
  clearInterval(video._progressTimer);
  clearTimeout(_hideTimer);
  clearTimeout(_seekHintTimer);
  video.pause();
  video.removeAttribute('src');
  video.onerror = null;
  video.load();
  const stage = $('#playerStage');
  stage.classList.remove('controls-hidden');
  closePlayerMenus();
  const buff = $('#playerBuffering');
  if (buff) buff.classList.add('hidden');
  window.__player = null;
  const wasOpen = !$('#playerOverlay').classList.contains('hidden');
  $('#playerOverlay').classList.add('hidden');
  // Sortir de la pàgina dedicada del reproductor: tornar on era l'usuari
  // (només si el reproductor estava realment obert; si no, som en una navegació/recàrrega)
  if (wasOpen && location.pathname.startsWith('/reproductor/')) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    const backState = history.state && history.state.h;
    if (backState && backState.startsWith('/')) history.back();
    else setSection('inici');
  }
}

// ——— Perfils (RF-13) ———
// ——— Gestió del compte (perfils) ———
function activeProfileId() { return activeAccount?.id || ''; }

function profileInitial(name) { return (name || '?').trim().charAt(0).toUpperCase() || '?'; }

// ── Inici de sessió / registre ──────────────────────────────────────
let authMode = 'login';

const USERNAME_RE = /^[a-zA-Z0-9._-]{3,20}$/;

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === 'signup';
  $('#authTitle').textContent = isSignup ? 'Crea el teu compte' : 'Inicia sessió';
  $('#authSubmit').textContent = isSignup ? 'Registra\'t' : 'Inicia sessió';
  $('#authSwitch').textContent = isSignup ? 'Ja tens compte? Inicia sessió' : 'No tens compte? Registra\'t';
  $('#authPassword').autocomplete = isSignup ? 'new-password' : 'current-password';
  $('#authName').maxLength = isSignup ? 20 : 128;
  $('#confirmField').hidden = !isSignup;
}

function setPasswordVisible(visible) {
  for (const id of ['authPassword', 'authPassword2']) {
    const input = document.getElementById(id);
    if (input) input.type = visible ? 'text' : 'password';
  }
  for (const eye of [$('#passwordEye'), $('#passwordEye2')]) {
    if (eye) {
      eye.classList.toggle('active', visible);
      eye.setAttribute('aria-pressed', visible ? 'true' : 'false');
    }
  }
}

function openAuth(mode) {
  $('#authGoogle').hidden = true;
  void api('/api/auth/providers').then(providers => {
    $('#authGoogle').hidden = providers?.google !== true;
  }).catch(() => { $('#authGoogle').hidden = true; });
  setAuthMode(mode);
  $('#authError').textContent = '';
  $('#authName').value = '';
  $('#authPassword').value = '';
  $('#authPassword2').value = '';
  $('#authConfirmHint').textContent = '';
  setAuthFieldHints();
  setPasswordVisible(false);
  $('#authOverlay').classList.remove('hidden');
  $('#authName').focus();
}
function closeAuth() {
  $('#authPassword').value = '';
  $('#authPassword2').value = '';
  $('#authOverlay').classList.add('hidden');
}

/** Validació del formulari; retorna null si és correcte o el missatge d'error. */
function validateAuthForm() {
  const name = $('#authName').value.trim();
  const password = $('#authPassword').value;
  if (!name) return "Omple el nom d'usuari.";
  if (authMode === 'signup' && !USERNAME_RE.test(name)) return "El nom d'usuari ha de tenir 3-20 caràcters (lletres, números, punt, guió o guió baix).";
  if (!password) return 'Omple la contrasenya.';
  if (authMode === 'signup' && password.length < 8) return 'La contrasenya ha de tenir com a mínim 8 caràcters.';
  if (password.length > (authMode === 'signup' ? 128 : 1024)) return 'La contrasenya és massa llarga.';
  if (authMode === 'signup') {
    const confirm = $('#authPassword2').value;
    if (!confirm) return 'Confirma la contrasenya.';
    if (password !== confirm) return 'Les contrasenyes no coincideixen.';
  }
  return null;
}

function setAuthFieldHints() {
  // Missatges només quan el camp no compleix (res de text per defecte)
  const name = $('#authName').value.trim();
  const nameHint = $('#authNameHint');
  if (authMode === 'signup' && name && !USERNAME_RE.test(name)) {
    nameHint.textContent = "El nom ha de tenir 3-20 caràcters: lletres, números, punt, guió o guió baix";
    nameHint.classList.add('auth-hint-error');
  } else {
    nameHint.textContent = '';
    nameHint.classList.remove('auth-hint-error');
  }

  const p1 = $('#authPassword').value;
  const p1Hint = $('#authPasswordHint');
  if (authMode === 'signup' && p1 && p1.length < 8) {
    p1Hint.textContent = 'La contrasenya ha de tenir com a mínim 8 caràcters';
    p1Hint.classList.add('auth-hint-error');
  } else {
    p1Hint.textContent = '';
    p1Hint.classList.remove('auth-hint-error');
  }

  if (authMode === 'signup') {
    const p2 = $('#authPassword2').value;
    const cHint = $('#authConfirmHint');
    if (p2 && p1 && p1 !== p2) {
      cHint.textContent = 'Les contrasenyes no coincideixen';
      cHint.classList.add('auth-hint-error');
    } else {
      cHint.textContent = '';
      cHint.classList.remove('auth-hint-error');
    }
  }
}
async function setSession(me) {
  state.watch.clear();
  state.prefs = {};
  applyMeToUI(me);
  await Promise.all([loadWatchlist(), loadAnimePrefFromServer()]);
  setSection('inici');
}
function clearLocalAccount() {
  activeAccount = null;
  settingsMe = null;
  state.watch.clear();
  state.prefs = {};
  localStorage.removeItem(ANIME_PREF_KEY);
  updateAuthUI();
}
async function logout() {
  try {
    const r = await fetch('/api/logout', { method: 'POST', headers: requestHeaders() });
    if (!r.ok) throw new Error(r.status);
    clearLocalAccount();
    applyRoute();
  } catch {
    toast('No s’ha pogut tancar la sessió. Torna-ho a provar.', 'error');
  }
}
async function submitAuth() {
  const clientError = validateAuthForm();
  if (clientError) {
    $('#authError').textContent = clientError;
    return;
  }
  const name = $('#authName').value.trim();
  const password = $('#authPassword').value;
  $('#authError').textContent = '';
  const url = authMode === 'signup' ? '/api/profiles' : '/api/login';
  const btn = $('#authSubmit');
  btn.disabled = true;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...requestHeaders() },
      body: JSON.stringify({ displayName: name, password })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `Error ${r.status}`);
    closeAuth();
    await setSession(data);
  } catch (e) {
    $('#authError').textContent = e.message || 'Ha fallat la connexió. Torna-ho a provar.';
  } finally {
    btn.disabled = false;
  }
}
function updateAuthUI() {
  const logged = activeProfileId();
  $('#guestMenu').toggleAttribute('hidden', !!logged);
  $('#accountMenu').toggleAttribute('hidden', !logged);
  const photo = activeAccount?.photo || '';
  if (logged) {
    const name = activeAccount?.display_name || 'Compte';
    renderUserAvatar($('#avatarLetter'), { display_name: name, photo });
    $('#profileName').textContent = name;

  } else {

  }
}

// Navegació
const SECTION_ROUTES = {
  'inici': '/',
  'cataleg': '/cataleg',
  '3cat': '/3cat',
  'cinema': '/cinema',
  'pel·lícules': '/pelicules',
  'sèries': '/series',
  'continuar': '/continuar',
  'meva-llista': '/meva-llista',
  'usuari': '/usuari'
};
const ROUTE_SECTIONS = Object.fromEntries(Object.entries(SECTION_ROUTES).map(([k, v]) => [v, k]));

function routeForSection(section) { return SECTION_ROUTES[section] || '/'; }
function browseRoute() {
  const path = routeForSection(state.section);
  if (!['cataleg','3cat','cinema','pel·lícules','sèries'].includes(state.section)) return path;
  const q = new URLSearchParams();
  if (state.search)q.set('q',state.search);
  if (state.genre)q.set('genre',state.genre);
  if (state.sort!=='popularity')q.set('sort',state.sort);
  if (['cataleg','3cat'].includes(state.section)&&state.type)q.set('type',state.type);
  return path+(q.size?'?'+q:'');
}

function navigateTo(path, replace) {
  path = path || '/';
  if (location.pathname + location.search === path) return;
  const method = replace ? 'replaceState' : 'pushState';
  history[method]({ h: path }, '', path);
}

/** Render de la vista segons la ruta actual. */
function applyRoute() {
  const path = location.pathname || '/';
  if (typeof closePlayer === 'function') closePlayer();
  const player = path.match(/^\/reproductor\/(.+)$/);
  if (player) {
    openPlayerDirect(decodeURIComponent(player[1]));
    return;
  }
  const detail = path.match(/^\/detall\/(.+)$/);
  if (detail) {
    renderDetail(decodeURIComponent(detail[1]), { navigate: false });
    return;
  }
  const section = ROUTE_SECTIONS[path] || 'inici';
  setSection(section, { navigate: false });
}

function setSection(section, opts) {
  opts = opts || {};
  state.section = section;
  state.page = 1;
  state.genre = ''; state.year = ''; state.sort = 'popularity';
  window.scrollTo({top:0,behavior:'instant'});
  document.body.classList.toggle('on-home', section === 'inici');
  document.querySelectorAll('.section-link').forEach(b => {
    const current = b.dataset.section === section;
    b.classList.toggle('active', current);
    if (current) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  // Canviar de secció netega la cerca activa (excepte quan venim de buscar)
  if (!opts.keepSearch) {
    state.search = '';
    const navSearch = $('#navbarSearch');
    if (navSearch) navSearch.value = '';
  }
  if (section === 'pel·lícules' || section === 'cinema') { state.type = 'movie'; }
  else if (section === 'sèries') { state.type = 'series'; }
  else { state.type = ''; }
  if (opts.navigate === false && ['cataleg','3cat','cinema','pel·lícules','sèries'].includes(section)) {
    const q=new URLSearchParams(location.search);
    state.search=q.get('q')||''; state.genre=q.get('genre')||''; state.sort=['popularity','year','new','rating','title'].includes(q.get('sort'))?q.get('sort'):'popularity';
    if(['cataleg','3cat'].includes(section)&&['movie','series'].includes(q.get('type')))state.type=q.get('type');
  }
  if (opts.navigate !== false) navigateTo(browseRoute());
  $('#navbarSearch').value = state.search;
  renderLibrary();
}

/** Manté els diàlegs de compte accessibles per teclat sense canviar l'autenticació. */
function initAccountDialogAccessibility() {
  const dialogs = [$('#authOverlay'), $('#settingsOverlay')];
  const background = [$('.topbar'), $('#app'), $('#bottomNav')];
  let previousFocus = null;
  let current = null;
  const controls = dialog => [...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')]
    .filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0);
  function sync() {
    const next = dialogs.find(dialog => !dialog.classList.contains('hidden'));
    if (next === current || (!next && !current)) return;
    if (next && !current) previousFocus = document.activeElement;
    current = next || null;
    background.forEach(el => { if (el) el.inert = Boolean(current); });
    if (current) { if (!current.contains(document.activeElement)) controls(current)[0]?.focus(); }
    else if (previousFocus?.isConnected) { previousFocus.focus({ preventScroll: true }); previousFocus = null; }
  }
  const observer = new MutationObserver(sync);
  dialogs.forEach(dialog => observer.observe(dialog, { attributes: true, attributeFilter: ['class'] }));
  document.addEventListener('keydown', e => {
    if (!current) return;
    if (e.key === 'Escape') { e.preventDefault(); current === dialogs[0] ? closeAuth() : closeSettings(); return; }
    if (e.key !== 'Tab') return;
    const items = controls(current);
    if (!items.length) return;
    if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0].focus(); }
  });
}

// Inicialització
function initSwipeNavigation() {
  const sections=['inici','pel·lícules','sèries','meva-llista'];
  let start=null;
  const content=$('#content');
  content.addEventListener('touchstart',e=>{
    if(e.touches.length!==1||!isMobile()||e.target.closest('.hscroll,button,input,select,textarea,[role="dialog"]')||location.pathname!==routeForSection(state.section)) {start=null;return;}
    const t=e.touches[0]; start={x:t.clientX,y:t.clientY,time:Date.now()};
  },{passive:true});
  content.addEventListener('touchend',e=>{
    if(!start)return;
    const t=e.changedTouches[0], dx=t.clientX-start.x,dy=t.clientY-start.y,elapsed=Date.now()-start.time;
    start=null;
    if(Math.abs(dx)<75||Math.abs(dx)<Math.abs(dy)*1.6||elapsed>650)return;
    const i=sections.indexOf(state.section),next=i+(dx<0?1:-1);
    if(i>=0&&sections[next])setSection(sections[next]);
  },{passive:true});
  content.addEventListener('touchcancel',()=>{start=null;},{passive:true});
}

function init() {
  // Neteja l'antiga identitat local que permetia suplantar comptes.
  for (const key of ['hermes.activeProfile', 'hermes.activeName', 'hermes.activePhoto']) localStorage.removeItem(key);
  updateAnimeToggleUI();
  document.querySelectorAll('.section-link').forEach(btn => {
    btn.onclick = () => setSection(btn.dataset.section);
  });

  const brandBtn = $('#brandBtn');
  if (brandBtn) brandBtn.onclick = (e) => { e.preventDefault(); setSection('inici'); };

  $('#closePlayer').onclick = closePlayer;
  initPlayerUI();

  // ── Auth: menú de convidat, modal i compte ──
  const guestToggle = () => {
    $('#guestDropdown').toggleAttribute('hidden');
  };
  $('#guestBtn').addEventListener('click', (e) => { e.stopPropagation(); guestToggle(); });
  $('#guestLogin').addEventListener('click', () => { $('#guestDropdown').setAttribute('hidden', ''); openAuth('login'); });
  $('#guestSignup').addEventListener('click', () => { $('#guestDropdown').setAttribute('hidden', ''); openAuth('signup'); });
  $('#authSwitch').addEventListener('click', () => openAuth(authMode === 'signup' ? 'login' : 'signup'));
  $('#authClose').addEventListener('click', closeAuth);
  $('#authOverlay').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeAuth(); });
  $('#authSubmit').addEventListener('click', submitAuth);
  $('#passwordEye').addEventListener('click', () => {
    setPasswordVisible($('#authPassword').type === 'password');
  });
  $('#passwordEye2').addEventListener('click', () => {
    setPasswordVisible($('#authPassword').type === 'password');
  });
  $('#authName').addEventListener('input', setAuthFieldHints);
  $('#authPassword').addEventListener('input', setAuthFieldHints);
  $('#authPassword2').addEventListener('input', setAuthFieldHints);
  $('#authName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#authPassword').focus(); } });
  $('#authPassword2').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitAuth(); } });
  $('#authPassword').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (authMode === 'signup') $('#authPassword2').focus(); else submitAuth(); }
  });

  // ── Cerca de la navbar (barra fixa) ──
  let navSearchTimer;
  $('#navbarSearch').addEventListener('input', () => {
    clearTimeout(navSearchTimer);
    const version = ++viewVersion;
    state.search = $('#navbarSearch').value.trim();
    state.page = 1;
    state.genre = ''; state.type = ''; state.sort = 'popularity';
    if (state.section !== 'cataleg') {
      // Des de la benvinguda: salta a la vista de resultats sense netejar la cerca
      setSection('cataleg', {keepSearch:true});
    }
    navSearchTimer = setTimeout(() => { if (version === viewVersion) {history.replaceState(history.state,'',browseRoute());renderLibrary();} }, 140);
  });

  // Perfil: obre la secció d'usuari (PC i mòbil)
  $('#profileBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    $('#guestDropdown').setAttribute('hidden', '');
    setSection('usuari');
  });
  document.addEventListener('click', () => {
    $('#guestDropdown').setAttribute('hidden', '');
  });
  initSettingsModal();
  initAccountDialogAccessibility();

  $('#bottomSearchBtn').addEventListener('click', () => { state.focusSearch=true; setSection('cataleg'); });
  initSwipeNavigation();

  // Delegació de clics a targetes
  $('#content').addEventListener('click', (e) => {
    // Targetes de "Continuar veient": reproducció directa
    const cont = e.target.closest('.continue-card[data-episode]');
    if (cont) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openPlayerDirect(cont.dataset.episode);
      return;
    }

    const card = e.target.closest('.card[data-id]');

    // Botó de "la meva llista" (no ha d'obrir el detall)
    const watchBtn = e.target.closest('.watch-btn[data-watch]');
    if (watchBtn) {
      e.stopPropagation();
      toggleWatch(watchBtn.dataset.watch, watchBtn);
      return;
    }

    if (card && e.target.closest('.card-link')) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      return renderDetail(card.dataset.id);
    }
  });

  // Router: el botó "endarrere" del navegador navega dins l'app.
  window.addEventListener('popstate', () => applyRoute());

  // Dreceres de teclat del reproductor (estil YouTube/Netflix)
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const p = window.__player;
    if (!p) return;
    const v = p.video, st = p.state;
    const k = e.key;
    if (k === ' ' || k === 'Spacebar' || k === 'k' || k === 'K') {
      e.preventDefault(); togglePlay(v);
    } else if (k === 'ArrowLeft') {
      e.preventDefault(); seekRelative(v, -5);
    } else if (k === 'ArrowRight') {
      e.preventDefault(); seekRelative(v, 5);
    } else if (k === 'j' || k === 'J') {
      e.preventDefault(); seekRelative(v, -10);
    } else if (k === 'l' || k === 'L') {
      e.preventDefault(); seekRelative(v, 10);
    } else if (k === 'ArrowUp') {
      e.preventDefault(); setVolume(v, st, st.volume + 0.1);
    } else if (k === 'ArrowDown') {
      e.preventDefault(); setVolume(v, st, st.volume - 0.1);
    } else if (k === 'm' || k === 'M') {
      e.preventDefault(); toggleMute(v, st);
    } else if (k === 'f' || k === 'F') {
      e.preventDefault(); stageToggleFullscreen();
    } else if (k === 'Escape') {
      if (!document.fullscreenElement) {
        if (menuOpen()) closePlayerMenus();
        else closePlayer();
      }
      // En fullscreen, Esc el navegador ja torna enrere (no interceptem)
    } else if (k === '0' || k === 'Home') {
      e.preventDefault(); v.currentTime = 0; playerControlsShow();
    } else if (k === 'End') {
      e.preventDefault(); v.currentTime = v.duration || 0; playerControlsShow();
    }
  });

  // PWA: registrar el service worker perquè el navegador pugui instal·lar l'app
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .catch((err) => console.warn('Service Worker no registrat:', err));
  }

  updateAuthUI();
  initLibrary();
}

/** Mostra la vista segons la ruta actual de la URL (amb router). */
async function initLibrary() {
  try {
    const me = await api('/api/me');
    if (me) {
      applyMeToUI(me);
      await Promise.all([loadWatchlist(), loadAnimePrefFromServer()]);
    }
  } catch { /* el catàleg no exigeix sessió */ }
  applyRoute();
  const url = new URL(location.href);
  if (url.searchParams.get('auth') === 'google-error') {
    url.searchParams.delete('auth');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    openAuth('login');
    $('#authError').textContent = 'No s’ha pogut iniciar sessió amb Google. Torna-ho a provar.';
  }
}

document.addEventListener('DOMContentLoaded', init);
