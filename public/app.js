// Hermes — Frontend SPA (vanilla)
// Consumeix exclusivament l'API REST. Tota la UI en català.

const state = {
  section: 'inici',
  search: '',
  type: '',
  genre: '',
  year: '',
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
  return window.matchMedia('(max-width: 720px)').matches;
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
const ICON_HEART_FILL = '<svg class="heart" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
const ICON_HEART_EMPTY = '<svg class="heart" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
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
        <div class="card-title">${escapeHtml(item.original_title)}</div>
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
    if (btn) {
      btn.classList.toggle('saved', data.saved);
      btn.title = data.saved ? 'Treure de la meva llista' : 'Desa a la meva llista';
      btn.setAttribute('aria-pressed', String(data.saved));
      btn.querySelector('.watch-ico').innerHTML = data.saved ? ICON_HEART_FILL : ICON_HEART_EMPTY;
    }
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
  if (state.type) params.set('type', state.type);
  if (state.genre) params.set('genre', state.genre);
  if (state.year) params.set('year', state.year);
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
  const sectionTitle = {
    'inici': 'Inici',
    'cataleg': 'Catàleg',
    '3cat': 'Disponibles a 3Cat',
    'pel·lícules': 'Pel·lícules',
    'sèries': 'Sèries',
    'continuar': 'Continuar veient'
  }[state.section];

  if (state.section === 'inici') { renderWelcome(version); return; }

  content.innerHTML = skeletonGrid(12);

  try {
    if (state.section === 'meva-llista') {
      await renderMyList(version);
      return;
    }
    if (state.section === 'usuari') {
      await renderUserPage(version);
      return;
    }
    if (state.section === 'continuar') {
      await renderContinueWatching(version);
      return;
    }

    // Pel·lícules / sèries sense cerca: fileres agrupades per categoria
    if ((state.section === 'pel·lícules' || state.section === 'sèries') && !state.search) {
      await renderCategoryPage(state.section === 'pel·lícules' ? 'movie' : 'series', sectionTitle, version);
      return;
    }

    let data;
    if (state.section === 'cataleg' && !state.search) {
      // Inici: carreguem més títols per omplir fileres i hero
      data = await api(`/api/titles?${buildQuery({ limit: 120, sort: 'popularity' })}`);
    } else {
      data = await api(`/api/titles?${buildQuery()}`);
    }

    if (version !== viewVersion) return;
    if (state.section === 'cataleg' && !state.search) {
      await renderHome(data.data, version);
    } else {
      // Cerca: graella amb scroll infinit (les pòsters carreguen en entrar a la vista)
      const searchBar = isMobile() || state.section === '3cat' ? `
        <div class="search-inline${state.section === '3cat' ? ' search-direct' : ''}">
          <input type="search" id="inlineSearch" aria-label="Cerca produccions catalanes" value="${escapeHtml(state.search)}" placeholder="Cerca una producció catalana…" enterkeyhint="search" autocomplete="off">
        </div>` : '';
      content.innerHTML = `${searchBar}<h1 class="page-title">${state.search ? 'Resultats de la cerca' : sectionTitle}</h1>`;
      setupInfiniteGrid(content, data, version);
      const inline = $('#inlineSearch');
      if (inline) {
        inline.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const q = inline.value.trim();
          if (q) { state.search = q; state.page = 1; renderLibrary(); }
          else { state.search = ''; setSection(state.section === '3cat' ? '3cat' : 'cataleg'); return; }
        });
      }
    }
  } catch (e) {
    if (version !== viewVersion) return;
    console.error(e);
    content.innerHTML = `<div class="empty">No s'ha pogut carregar el catàleg: ${escapeHtml(e.message)}</div>`;
  }
}

/** Pàgina de secció (Pel·lícules / Sèries) amb fileres per categoria. */
async function renderCategoryPage(type, title, version) {
  const content = $('#content');
  content.innerHTML = `<h1 class="page-title">${escapeHtml(title)}</h1><div id="catRows"><div id="popularRow">${caduceusLoader()}</div><div id="genreRows"></div></div>`;
  const popular = $('#popularRow');
  const genreRows = $('#genreRows');
  const animeQ = showAnimeEnabled() ? '' : '&anime=0';
  const base = `type=${type}&sort=popularity${animeQ}`;
  let added = 0;
  let failed = false;
  async function fillRow(slot, label, query) {
    try {
      const d = await api(`/api/titles?${query}`);
      if (version !== viewVersion) return;
      if (d.data.length) {
        slot.innerHTML = rowSection(label, d.data);
        wireRowArrows(slot);
        added++;
      } else slot.remove();
    } catch { failed = true; slot.remove(); }
  }
  // Populars i gèneres no depenen l'un de l'altre; cada filera apareix tan aviat com arriba.
  const popularTask = fillRow(popular, 'Més populars', `${base}&limit=40`);
  const genreTask = api(`/api/genres?type=${type}`).then(async genres => {
    if (version !== viewVersion) return;
    await Promise.allSettled(genres.map(g => {
      const slot = document.createElement('div');
      genreRows.appendChild(slot);
      return fillRow(slot, g.genre, `${base}&genre=${encodeURIComponent(g.genre)}&limit=36`);
    }));
  }).catch(() => { failed = true; });
  await Promise.allSettled([popularTask, genreTask]);
  if (version === viewVersion && !added) {
    $('#catRows').innerHTML = `<div class="empty">${failed ? 'No s’ha pogut carregar el catàleg. Torna-ho a provar.' : 'No hi ha títols encara.'}</div>`;
  }
}

/** Bloc de filera horitzontal de pòsters (amb fletxes de desplaçament). */
function rowSection(label, items, card = posterCard, browse = false) {
  return `
    <section class="row">
      <div class="row-head">
        <h2 class="row-title">${escapeHtml(label)}</h2>
        <div class="row-side">
          ${browse ? '<a class="row-more" href="/3cat" data-section-link="3cat">Veure totes</a>' : ''}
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
      sentinel.insertAdjacentHTML('beforebegin', `<div class="grid">${d.data.map(posterCard).join('')}</div>`);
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
function groupRows(titles) {
  return [
    { key: 'pel·lícules', label: 'Pel·lícules', list: titles.filter(t => t.type === 'movie') },
    { key: 'sèries', label: 'Sèries', list: titles.filter(t => t.type === 'series') }
  ].filter(r => r.list.length);
}

/** Inici: cerca i descoberta del cinema i les sèries de producció catalana. */
function renderWelcome(version) {
  const content = $('#content');
  content.innerHTML = `
    <section class="welcome welcome-revealed welcome-screen">
      <div class="welcome-inner">
        <span class="welcome-logo"><img class="caduceus-lg" src="/assets/caduceus.svg?v=31" alt="" aria-hidden="true">HERMES<img class="caduceus-lg caduceus-lg-trailing" src="/assets/caduceus.svg?v=31" alt="" aria-hidden="true"></span>
        <h1 class="welcome-heading">Cinema i sèries de producció catalana</h1>
        <p class="welcome-tagline">Descobreix on veure cada títol legalment.</p>
        <div class="search">
          <input type="search" id="searchInput" aria-label="Cerca produccions catalanes" placeholder="Cerca una pel·lícula, una sèrie…" autocomplete="off" enterkeyhint="search">
        </div>
        <button class="btn-reveal" id="revealBtn">Explora el catàleg</button>
      </div>
      <div id="welcomeDiscover" class="welcome-discover" aria-busy="true"><h2 class="row-title">Descobreix produccions catalanes</h2>${caduceusLoader()}</div>
      <footer class="legal-footer">
        <p class="legal-note">
          Hermes no allotja ni distribueix contingut protegit: és un catàleg que enllaça
          la distribució legal de cada títol. Metadades i imatges per cortesia de
          <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDb</a>.
          <a href="https://github.com/filldemaia/hermes" target="_blank" rel="noopener noreferrer">Codi font</a> · Llicència MIT.
        </p>
      </footer>
    </section>
  `;

  // ── Cerca de la benvinguda ──
  // Mòbil: vista a pantalla completa amb la barra a dalt de tot.
  // PC: els resultats surten en un desplegable sota la barra (el logo queda al seu lloc).
  {
    const searchItemHtml = (t) => `
      <button class="search-live-item" data-id="${t.id}">
        ${t.poster_url
          ? `<img src="${escapeHtml(t.poster_url)}" alt="" loading="lazy">`
          : '<span class="sl-ph"></span>'}
        <span class="sl-info">
          <span class="sl-title">${escapeHtml(t.catalan_title || t.original_title)}</span>
          <span class="sl-meta">${t.year ? escapeHtml(t.year) + ' · ' : ''}${t.type === 'movie' ? 'Pel·lícula' : 'Sèrie'}</span>
        </span>
      </button>`;

    const bindSearchItems = (container, onClose) => {
      container.querySelectorAll('.search-live-item').forEach(el => {
        el.onclick = () => { onClose(); renderDetail(el.dataset.id); };
      });
    };

    const searchQueryUrl = (q) =>
      `/api/titles?q=${encodeURIComponent(q)}&sort=popularity${showAnimeEnabled() ? '' : '&anime=0'}`;

    if (isMobile()) {
      content.insertAdjacentHTML('beforeend', `
        <div class="search-live hidden" id="searchLive">
          <div class="search-live-bar">
            <input type="search" id="searchLiveInput" aria-label="Cerca produccions catalanes" placeholder="Cerca una producció catalana…" autocomplete="off" enterkeyhint="search">
            <button class="search-live-close" id="searchLiveClose" aria-label="Tanca la cerca">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div class="search-live-results" id="searchLiveResults" aria-live="polite"></div>
        </div>
      `);

      const liveWrap = $('#searchLive');
      const liveInput = $('#searchLiveInput');
      const resultsEl = $('#searchLiveResults');
      let liveTimer, liveSeq = 0, restoringSearchFocus = false;

      const closeSearchLive = () => {
        clearTimeout(liveTimer); liveSeq++;
        liveWrap.classList.add('hidden');
        resultsEl.innerHTML = '';
        restoringSearchFocus = true;
        $('#searchInput')?.focus({ preventScroll: true });
        restoringSearchFocus = false;
      };

      const runLiveSearch = async () => {
        const q = liveInput.value.trim();
        const seq = ++liveSeq;
        if (!q) { resultsEl.innerHTML = ''; return; }
        try {
          const d = await api(`${searchQueryUrl(q)}&limit=14`);
          if (seq !== liveSeq || version !== viewVersion || liveWrap.classList.contains('hidden')) return;
          resultsEl.innerHTML = d.data.length
            ? d.data.map(searchItemHtml).join('')
            : `<div class="search-live-empty">Cap resultat per «${escapeHtml(q)}»</div>`;
          bindSearchItems(resultsEl, closeSearchLive);
        } catch { /* xarxa: l'usuari seguirà escrivint */ }
      };

      // Tocar la barra de la benvinguda → cerca a pantalla completa
      $('#searchInput').addEventListener('focus', () => {
        if (restoringSearchFocus) return;
        $('#searchInput').blur(); // aquest input és només el gallet
        liveWrap.classList.remove('hidden');
        liveInput.value = $('#searchInput').value;
        liveInput.focus();
      });
      $('#searchInput').addEventListener('click', () => { if (liveWrap.classList.contains('hidden')) { $('#searchInput').blur(); $('#searchInput').focus(); } });
      liveInput.addEventListener('input', () => {
        liveSeq++;
        clearTimeout(liveTimer);
        liveTimer = setTimeout(runLiveSearch, 220);
      });
      liveInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { closeSearchLive(); return; }
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const q = liveInput.value.trim();
        if (q) { closeSearchLive(); state.search = q; setSection('cataleg', { keepSearch: true }); }
      });
      $('#searchLiveClose').addEventListener('click', closeSearchLive);
    } else {
      // PC: desplegable de resultats sota la barra de cerca
      const input = $('#searchInput');
      const wrap = input.closest('.search');
      const drop = document.createElement('div');
      drop.className = 'search-dropdown hidden';
      drop.setAttribute('aria-live', 'polite');
      wrap.appendChild(drop);

      let pcTimer, pcSeq = 0;
      const runPcSearch = async () => {
        const q = input.value.trim();
        const seq = ++pcSeq;
        if (!q) { drop.classList.add('hidden'); drop.innerHTML = ''; return; }
        try {
          const d = await api(`${searchQueryUrl(q)}&limit=8`);
          if (seq !== pcSeq || version !== viewVersion) return;
          drop.innerHTML = d.data.length
            ? d.data.map(searchItemHtml).join('')
            : `<div class="search-live-empty">Cap resultat per «${escapeHtml(q)}»</div>`;
          drop.classList.remove('hidden');
          bindSearchItems(drop, () => drop.classList.add('hidden'));
        } catch { /* xarxa: res */ }
      };

      input.addEventListener('input', () => {
        pcSeq++;
        clearTimeout(pcTimer);
        pcTimer = setTimeout(runPcSearch, 220);
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { clearTimeout(pcTimer); pcSeq++; drop.classList.add('hidden'); return; }
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const q = input.value.trim();
        if (q) { drop.classList.add('hidden'); state.search = q; setSection('cataleg', { keepSearch: true }); }
      });
      wrap.addEventListener('focusout', (e) => {
        if (!wrap.contains(e.relatedTarget)) { clearTimeout(pcTimer); pcSeq++; drop.classList.add('hidden'); }
      });
    }
  }

  $('#revealBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    state.search = '';
    setSection('cataleg');
  });
  const discovery = $('#welcomeDiscover');
  const direct = document.createElement('div');
  discovery.before(direct);
  Promise.allSettled([
    api('/api/titles?direct=1&provider=3cat&limit=12'),
    api(`/api/titles?sort=popularity&limit=36${showAnimeEnabled() ? '' : '&anime=0'}`)
  ]).then(([available, popular]) => {
    if (version !== viewVersion) return;
    const directItems = available.status === 'fulfilled' ? available.value.data : [];
    if (directItems.length) {
      direct.className = 'welcome-discover';
      direct.innerHTML = rowSection('Disponibles a 3Cat', directItems, posterCard, true);
      wireRowArrows(direct);
    }
    const seen = new Set(directItems.map(t => t.id));
    if (popular.status === 'fulfilled') {
      const other = popular.value.data.filter(t => !seen.has(t.id)).slice(0, 12);
      if (other.length) { discovery.innerHTML = rowSection('Descobreix produccions catalanes', other); wireRowArrows(discovery); }
      else if (directItems.length) discovery.remove();
      else discovery.innerHTML = '<div class="empty">El cat\u00e0leg encara no t\u00e9 t\u00edtols.</div>';
    } else if (directItems.length) discovery.remove();
    else discovery.innerHTML = '<div class="empty">No s\'ha pogut carregar la selecci\u00f3. Pots utilitzar la cerca o explorar el cat\u00e0leg.</div>';
  }).finally(() => discovery.removeAttribute('aria-busy'));
}

/** Render de la pàgina d'Inici: continuar veient + hero destacat + fileres de contingut. */
async function renderHome(titles, version) {
  const content = $('#content');
  const featured = titles.find(t => t.backdrop_url && (t.synopsis_ca || t.synopsis_fallback))
    || titles.find(t => t.backdrop_url)
    || titles.find(t => t.poster_url && (t.synopsis_ca || t.synopsis_fallback))
    || titles.find(t => t.poster_url)
    || titles[0];

  const heroBg = featured && (featured.backdrop_url || featured.poster_url)
    ? `background-image:url('${escapeHtml(featured.backdrop_url || featured.poster_url)}')`
    : '';

  const hero = featured ? `
    <section class="hero">
      <div class="hero-bg" style="${heroBg}"></div>
      <div class="hero-content">
        <span class="hero-badge">${featured.type && TYPE_LABELS[featured.type] ? escapeHtml(TYPE_LABELS[featured.type]) : 'Destacat'}</span>
        <h1 class="hero-title">${escapeHtml(featured.catalan_title || featured.original_title)}</h1>
        <div class="hero-meta">
          ${featured.year ? `<span>${escapeHtml(featured.year)}</span><span class="dot"></span>` : ''}
          ${featured.genres && featured.genres.length ? `<span>${escapeHtml((featured.genres.slice(0, 3).map(g => GENRE_LABELS[g] || g)).join(' · '))}</span>` : ''}
        </div>
        <p class="hero-synopsis">${escapeHtml((featured.synopsis_ca || featured.synopsis_fallback || '').slice(0, 220))}${(featured.synopsis_ca || featured.synopsis_fallback || '').length > 220 ? '…' : ''}</p>
        <div class="hero-actions">
          <button class="btn-play" id="heroDetails" data-id="${escapeHtml(featured.id)}">On veure-ho ${ICON_CHEV_R}</button>
          ${featured.playable ? `<button class="btn-arrow" id="heroPlay" data-id="${escapeHtml(featured.id)}">${ICON_PLAY_SMALL} Reprodueix</button>` : ''}
        </div>
      </div>
    </section>
  ` : '';

  const rows = groupRows(titles).map(row => `
    <section class="row" data-group="${escapeHtml(row.key)}">
      <div class="row-head">
        <h2 class="row-title">${escapeHtml(row.label)}</h2>
        <div class="row-side">
          <span class="row-arrows">
            <button class="row-arrow" data-dir="-1" aria-label="Enrere">${ICON_CHEV_L}</button>
            <button class="row-arrow" data-dir="1" aria-label="Endavant">${ICON_CHEV_R}</button>
          </span>
        </div>
      </div>
      <div class="hscroll">${row.list.map(posterCard).join('')}</div>
    </section>
  `).join('');

  content.innerHTML = `
    ${hero}
    <div class="hero-rows">
      <div id="homeDirect"></div>
      ${hero ? '' : '<h1 class="page-title">Catàleg</h1>'}
      ${rows || '<div class="empty">No hi ha títols encara.</div>'}
    </div>
    <div id="homeContinue"></div>
    <div id="homeWatch"></div>
    <div id="homeNew"></div>
  `;

  $('#heroPlay')?.addEventListener('click', async (e) => {
    const id = e.currentTarget.dataset.id;
    const title = withPlayableEpisode(await api(`/api/titles/${encodeURIComponent(id)}`));
    if (version !== viewVersion) return;
    const playTarget = (title.episodes?.find(ep => !ep.progress || ep.progress.completed !== true) || title.episodes?.[0]);
    if (playTarget) openPlayer(playTarget.id, title);
    else toast(PLAY_UNAVAILABLE_TIP, 'error');
  });
  $('#heroDetails')?.addEventListener('click', (e) => renderDetail(e.currentTarget.dataset.id));

  // Fletxes de filera: mou el scroll horitzontal
  wireRowArrows(content);

  // Les fileres personals i les novetats no bloquegen el catàleg principal.
  function appendRow(slot, label, request, card = posterCard, browse = false) {
    request.then(items => {
      if (version !== viewVersion || !items.length) return;
      slot.innerHTML = rowSection(label, items, card, browse);
      wireRowArrows(slot);
    }).catch(() => {});
  }
  appendRow($('#homeDirect'), 'Disponibles a 3Cat', api('/api/titles?direct=1&provider=3cat&limit=24').then(d => d.data), posterCard, true);
  if (activeProfileId()) {
    appendRow($('#homeContinue'), 'Continuar veient', api('/api/continue-watching'), continueCard);
    appendRow($('#homeWatch'), 'La meva llista', api('/api/me/watchlist'));
  }
  appendRow($('#homeNew'), 'Nou al catàleg', api(`/api/titles?sort=new&limit=24${showAnimeEnabled() ? '' : '&anime=0'}`).then(d => d.data));

}



async function renderContinueWatching(version = viewVersion) {
  const content = $('#content');
  try {
    const items = await api('/api/continue-watching');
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
  try {
    const saved = await api('/api/me/watchlist');
    if (version !== viewVersion) return;
    if (!saved.length) {
      content.innerHTML = '<h1 class="page-title">La meva llista</h1><div class="empty">Encara no has desat cap títol. Toca el cor d\'un pòster per desar-lo aquí.</div>';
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
      wrap.innerHTML = '<h2 class="row-title" style="margin-top:1.4rem;">La meva llista</h2><div class="empty">Encara no has desat cap títol. Toca el cor d\'un pòster per desar-lo aquí.</div>';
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
  document.body.classList.remove('on-home');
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
    const playTarget = title.episodes?.[0];
    const rating = Number(title.vote_average || 0);
    const ratingHtml = rating > 0
      ? `<span class="meta-pill pill-rating">${ICON_STAR} ${rating.toFixed(1)}</span>`
      : '';

    // Una font pròpia i una disponibilitat indicada a TMDb no tenen la mateixa verificació.
    const validLink = url => { try { return ['https:', 'http:'].includes(new URL(url).protocol); } catch { return false; } };
    const providers = (title.providers || []).filter(p => validLink(p.url));
    const isDirect = p => Boolean(p.source && p.source !== 'tmdb');
    providers.sort((a, b) => Number(isDirect(b)) - Number(isDirect(a)));
    const providerRows = providers.map(p => {
      const name = PROVIDER_LABELS[p.name] || p.name;
      const kind = PROVIDER_KIND_LABELS[p.kind] || p.kind;
      const date = p.checked_at ? new Date(p.checked_at) : null;
      const checked = date && !Number.isNaN(date.getTime()) ? ` · Revisat ${date.toLocaleDateString('ca-ES')}` : ' · Data de revisió desconeguda';
      return `<a class="episode-item provider-item" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
        <span class="episode-num">${escapeHtml(name)}</span>
        <span class="episode-title">${escapeHtml(kind)}<small class="provider-evidence">${isDirect(p) ? 'Font directa' : 'Disponibilitat indicada a Espanya'}${escapeHtml(checked)}</small></span>
        <span class="episode-progress">Obre ${ICON_CHEV_R}</span>
      </a>`;
    }).join('');
    const searchLinks = (title.search_links || []).filter(l => validLink(l.url)).map(l => `
      <a class="episode-item provider-item" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">
        <span class="episode-num">${escapeHtml(l.name)}</span>
        <span class="episode-title">Disponibilitat no confirmada</span>
        <span class="episode-progress">Cerca ${ICON_CHEV_R}</span>
      </a>`).join('');

    content.innerHTML = `
      <button class="btn-arrow" id="backBtn" style="margin-top:1rem;">${ICON_CHEV_L} Torna</button>
      <div class="detail" style="margin-top:0.6rem;">
        ${title.poster_url ? `<div class="detail-bg" style="background-image:url('${escapeHtml(title.poster_url)}')"></div>` : ''}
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
          ${(title.synopsis_ca || title.synopsis_fallback) ? `<p class="detail-synopsis">${escapeHtml(title.synopsis_ca || title.synopsis_fallback)}</p>` : ''}
          ${(title.genres && title.genres.length) ? `<div class="genres">${title.genres.map(g => `<span class="genre-tag">${escapeHtml(GENRE_LABELS[g] || g)}</span>`).join('')}</div>` : ''}
          <div class="detail-actions">
            ${providers.length || searchLinks ? `<a class="${providers.length || !playTarget ? 'btn-play' : 'btn-arrow'}" href="#providers" id="providersBtn">On veure-ho ${ICON_CHEV_R}</a>` : ''}
            ${playTarget ? `<button class="${providers.length ? 'btn-arrow' : 'btn-play'}" id="playBtn" data-episode="${escapeHtml(playTarget.id)}">${ICON_PLAY_SMALL} Reprodueix</button>` : ''}
            <button class="btn-watch-detail ${state.watch.has(title.id) ? 'saved' : ''}" id="detailWatchBtn" aria-pressed="${state.watch.has(title.id)}" data-watch-detail="${escapeHtml(title.id)}">
              <span class="win-ico">${state.watch.has(title.id) ? ICON_HEART_FILL : ICON_HEART_EMPTY}</span>
              <span class="win-txt">${state.watch.has(title.id) ? 'A la meva llista' : 'Desa a la meva llista'}</span>
            </button>
          </div>
        </div>
      </div>
      <section class="episodes provider-section" id="providers" tabindex="-1">
        <h2>On veure-ho legalment</h2>
        ${title.details_missing_at ? '<p class="provider-explanation">TMDb ja no retorna aquesta fitxa. Conservem les dades anteriors; les fonts directes es comproven per separat.</p>' : ''}
        ${providerRows ? `<p class="provider-explanation">Comprova l’idioma disponible a la plataforma abans de veure el títol.</p><div class="episode-list">${providerRows}</div>` : `<p class="provider-explanation">No tenim cap plataforma confirmada per a aquest títol.</p>`}
        ${!playTarget ? `<p class="provider-explanation">La reproducció integrada només està disponible per a obres amb drets lliures.</p>` : ''}
        ${searchLinks ? `<h3>Altres llocs on cercar</h3><div class="episode-list">${searchLinks}</div>` : ''}
      </section>
    `;

    $('#backBtn').onclick = () => {
    if (history.state && history.state.h && location.pathname !== '/') history.back();
    else setSection('inici');
  };
    $('#playBtn')?.addEventListener('click', (e) => openPlayer(e.currentTarget.dataset.episode, title));
    $('#providersBtn')?.addEventListener('click', e => {
      e.preventDefault();
      $('#providers').focus({ preventScroll: true });
      $('#providers').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    });
    $('#detailWatchBtn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const id = btn.dataset.watchDetail;
      await toggleWatch(id, null);
      if (!btn.isConnected) return;
      const saved = state.watch.has(id);
      btn.classList.toggle('saved', saved);
      btn.setAttribute('aria-pressed', String(saved));
      btn.querySelector('.win-ico').innerHTML = saved ? ICON_HEART_FILL : ICON_HEART_EMPTY;
      btn.querySelector('.win-txt').textContent = saved ? 'A la meva llista' : 'Desa a la meva llista';
    });
  } catch (e) {
    if (version !== viewVersion) return;
    content.innerHTML = `<div class="empty">Error carregant el títol: ${escapeHtml(e.message)}</div>`;
  }
}

/** Reproducció directa des d'una targeta de "Continuar veient". */
async function openPlayerDirect(episodeId) {
  const version = ++viewVersion;
  try {
    const items = await api('/api/continue-watching');
    if (version !== viewVersion) return;
    const item = items.find(x => x.episode_id === episodeId);
    if (item) {
      const title = withPlayableEpisode(await api(`/api/titles/${encodeURIComponent(item.title_id)}`));
      if (version !== viewVersion) return;
      if (title.episodes?.length) {
        openPlayer(episodeId, title);
        return;
      }
    }
  } catch (e) {
    console.error('Error obrint episodi:', e);
  }
  // Episodi no trobat o no reproduïble (per exemple en recarregar una URL directa)
  if (version === viewVersion && location.pathname.startsWith('/reproductor/')) setSection('inici');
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
  const tryPlay = () => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };
  tryPlay();
  if (!video.paused) return;
  const onceReady = () => { tryPlay(); video.removeEventListener('loadedmetadata', onceReady); };
  video.addEventListener('loadedmetadata', onceReady);
  const iv = setInterval(() => {
    if (!video.paused) { clearInterval(iv); return; }
    tryPlay();
  }, 300);
  setTimeout(() => clearInterval(iv), 4000);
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
    if (menuOpen()) { playerControlsShow(true); return; }
    $('#playerStage').classList.add('controls-hidden');
  }, delay || 3000);
}

function playerControlsToggle() {
  const stage = $('#playerStage');
  if (stage.classList.contains('controls-hidden')) playerControlsShow();
  else playerControlsHide();
}

function togglePlay(video) {
  if (!video) return;
  if (video.paused) video.play(); else video.pause();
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
      if (!(p && p.video && p.video.paused)) playerControlsHide();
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
      closePlayerMenus();
      wrap.classList.toggle('open');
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
  state.tracks = tracks;
  try { state.prefs = await api('/api/me/preferences'); } catch (e) { state.prefs = {}; }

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
    const onLoaded = () => { video.currentTime = ep.progress.position_seconds; };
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
  const autoplay = () => { video.play().catch(() => {}); };
  if (video.readyState >= 1) autoplay();
  else video.addEventListener('loadedmetadata', autoplay, { once: true });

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
  clearInterval(video._progressTimer);
  video.pause();
  video.removeAttribute('src');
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
    else navigateTo('/');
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
    const bu = $('#bottomUserLabel');
    if (bu) bu.textContent = name;
    renderUserAvatar($('#bottomAvatar'), { display_name: name, photo });
  } else {
    const bu = $('#bottomUserLabel');
    if (bu) bu.textContent = 'Usuari';
    renderUserAvatar($('#bottomAvatar'), null);
  }
}

// Navegació
const SECTION_ROUTES = {
  'inici': '/',
  'cataleg': '/cataleg',
  '3cat': '/3cat',
  'pel·lícules': '/pelicules',
  'sèries': '/series',
  'continuar': '/continuar',
  'meva-llista': '/meva-llista',
  'usuari': '/usuari'
};
const ROUTE_SECTIONS = Object.fromEntries(Object.entries(SECTION_ROUTES).map(([k, v]) => [v, k]));

function routeForSection(section) { return SECTION_ROUTES[section] || '/'; }

function navigateTo(path, replace) {
  path = path || '/';
  if (location.pathname === path) return;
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
  if (section === 'pel·lícules') { state.type = 'movie'; }
  else if (section === 'sèries') { state.type = 'series'; }
  else { state.type = ''; }
  if (opts.navigate !== false) navigateTo(routeForSection(section));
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
    if (state.section === 'inici') {
      // Des de la benvinguda: salta a la vista de resultats sense netejar la cerca
      state.section = 'cataleg';
      document.body.classList.remove('on-home');
      navigateTo('/cataleg');
    }
    navSearchTimer = setTimeout(() => { if (version === viewVersion) renderLibrary(); }, 140);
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

  // Botó de cerca a la barra inferior (mòbil): porta a la benvinguda i, si ja hi som, enfoca la barra
  $('#bottomSearchBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.section !== 'inici') {
      state.search = '';
      setSection('inici');
    }
    const input = $('#searchInput');
    if (input) {
      input.focus();
      input.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
    }
  });

  // Botó d'usuari a la barra inferior (mòbil): pàgina d'usuari (o accés si no hi ha sessió)
  $('#bottomUserBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    $('#guestDropdown').setAttribute('hidden', '');
    if (activeProfileId()) setSection('usuari');
    else openAuth('login');
  });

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
