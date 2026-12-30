// Real Express/SQLite/browser regression, using synthetic accounts and a temp DB.
// First npm run build. Optional external Playwright via PLAYWRIGHT_MODULE.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openDb, initSchema, upsertCatalogTitle } = require('../dist/db.js');

const temp = mkdtempSync(join(tmpdir(), 'hermes-ui-auth-'));
const dbPath = join(temp, 'fixture.db');
const db = openDb(dbPath);
initSchema(db);
upsertCatalogTitle(db, { tmdbId: 999001, type: 'movie', originalTitle: 'Pel·lícula fictícia', catalanTitle: 'Pel·lícula fictícia', year: 2026, synopsisCa: 'Dades de prova.', posterUrl: 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22200%22%20height=%22300%22%3E%3Crect%20width=%22200%22%20height=%22300%22%20fill=%22%23333%22/%3E%3C/svg%3E', backdropUrl: null, genres: ['Drama'], originalLanguage: 'ca', popularity: 1, voteAverage: 0, hasCa: 1, isAnime: 0, detailsSynced: 1 });
db.close();
const port = 20000 + Math.floor(Math.random() * 30000);
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['dist/index.js'], { cwd: join(__dirname, '..'), env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), DB_PATH: dbPath, TMDB_API_KEY: '', RATE_LIMIT: '1000', REMUX_DIR: join(temp, 'remux') }, stdio: 'ignore' });
let browser;
async function ready() {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(base + '/api/stats')).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('El servidor de proves no respon');
}
(async () => {
  await ready();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const password = 'Prova-local-2026!';
  for (const [name, width, height] of [['mobile320', 320, 640], ['mobile360', 360, 800], ['mobile390', 390, 844], ['mobile412', 412, 915], ['desktop', 1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: name.startsWith('mobile'), hasTouch: name.startsWith('mobile') });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/usuari');
    const providersResponse = page.waitForResponse(r => r.url().endsWith('/api/auth/providers'));
    await page.locator('#userLoginBtn').click();
    await providersResponse;
    assert.equal(await page.locator('#authGoogle').isVisible(), false);
    // Mock only provider availability to test the UI; never navigate to real Google.
    await page.route('**/api/auth/providers', r => r.fulfill({ json: { google: true } }));
    await page.locator('#authSwitch').click();
    await page.locator('#authGoogle').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#authGoogle a').getAttribute('href'), '/api/auth/google/start');
    await page.unroute('**/api/auth/providers');
    await page.locator('#authName').fill('qa_' + name);
    await page.locator('#authPassword').fill(password);
    await page.locator('#authPassword2').fill(password);
    await page.locator('#authSubmit').click();
    await page.locator('#authOverlay').waitFor({ state: 'hidden', timeout: 5000 }).catch(async err => { throw Error(`${err.message}; auth error: ${await page.locator('#authError').textContent()}`); });
    assert.ok((await page.context().cookies()).some(c => c.name === 'hermes_session' && c.httpOnly && c.sameSite === 'Strict'));
    assert.equal(await page.evaluate(() => localStorage.getItem('hermes.activeProfile')), null);
    await page.goto(base + '/cataleg');
    await page.locator('.watch-btn').first().click();
    await page.locator('.watch-btn.saved').first().waitFor();
    await page.goto(base + '/usuari');
    await page.locator('#userListWrap .card').waitFor();
    assert.equal(await page.locator('#userPageName').textContent(), 'qa_' + name);
    assert.equal(await page.locator('#userListWrap .card').count(), 1);
    // Introduïm el canvi immediatament després d'obrir configuració per
    // detectar una resposta tardana que sobreescrigui el formulari.
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${name}: profile overflow`);
    await page.locator('#userGearBtn').click();
    await page.locator('#settingsName').fill('renamed_' + name);
    await page.locator('#settingsCurrentPassword').fill(password);
    await page.locator('#settingsSave').click();
    await page.waitForFunction(n => document.querySelector('#userPageName')?.textContent === n, 'renamed_' + name);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${name}: renamed profile overflow`);
    await page.locator('#settingsLogout').click();
    await page.locator('#userLoginBtn').waitFor();
    assert.ok(!(await page.context().cookies()).some(c => c.name === 'hermes_session'));
    await page.locator('#userLoginBtn').click();
    await page.locator('#authName').fill('renamed_' + name);
    await page.locator('#authPassword').fill(password);
    await page.locator('#authSubmit').click();
    await page.locator('#authOverlay').waitFor({ state: 'hidden', timeout: 5000 }).catch(async err => { throw Error(`${err.message}; auth error: ${await page.locator('#authError').textContent()}`); });
    await page.goto(base + '/usuari');
    await page.locator('#userListWrap .card').waitFor();
    assert.equal(await page.locator('#userPageName').textContent(), 'renamed_' + name);
    assert.deepEqual(errors, []);
    console.log(`${name}: registre, cookie, llista privada, renom, logout i login correctes`);
    await page.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (server.exitCode === null && server.signalCode === null) {
    const exited = require('node:events').once(server, 'exit');
    server.kill();
    await exited;
  }
  rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
