// Regression: all recent provider links, pagination retry and a fresh search.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..', 'public');
const titles = Array.from({ length: 60 }, (_, i) => ({
  id: 'demo-' + (i + 1), type: i % 2 ? 'series' : 'movie', original_language: 'ca',
  catalan_title: 'Demo ' + (i + 1), original_title: 'Demo ' + (i + 1), year: 2020, genres: []
}));
const mime = { '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.webmanifest':'application/manifest+json' };
let failPageTwo = true;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const json = (body, status = 200) => { res.writeHead(status, {'content-type':'application/json'}); res.end(JSON.stringify(body)); };
  if (u.pathname === '/api/titles') {
    const direct = u.searchParams.get('direct') === '1' && u.searchParams.get('provider') === '3cat';
    const page = Number(u.searchParams.get('page') || 1);
    const limit = Number(u.searchParams.get('limit') || 24);
    const q = u.searchParams.get('q') || '';
    if (direct && page === 2 && failPageTwo) { failPageTwo = false; return json({}, 503); }
    const items = titles.filter(t => (!direct || Number(t.id.slice(5)) <= 48) && (!q || t.catalan_title === q));
    return json({ data:items.slice((page-1)*limit, page*limit), total:items.length, page, totalPages:Math.max(1, Math.ceil(items.length/limit)) });
  }
  if (u.pathname.startsWith('/api/')) return json([]);
  const file = path.join(root, u.pathname);
  const target = fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(root, 'index.html');
  res.writeHead(200, {'content-type':mime[path.extname(target)] || 'text/html'});
  fs.createReadStream(target).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, headless:true, args:['--no-sandbox'] });
  try {
    for (const [width, height] of [[390,844],[768,1024],[1440,900]]) {
      failPageTwo = true;
      const page = await browser.newPage({ viewport:{width,height}, isMobile:width < 600, hasTouch:width < 1000 });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('http://127.0.0.1:' + server.address().port);
      await page.locator('#homeDirect').getByRole('link', {name:'Veure totes'}).click();
      await page.waitForURL('**/3cat');
      await page.locator('.grid .card').first().waitFor();
      await page.locator('.grid-sentinel').scrollIntoViewIfNeeded();
      await page.getByRole('button', {name:'Torna-ho a provar'}).click();
      await page.locator('.grid .card[data-id="demo-48"]').waitFor();
      assert.equal(await page.locator('.grid .card').count(), 48);
      const search = page.locator('#inlineSearch');
      await search.fill('Demo 2');
      await search.press('Enter');
      await page.locator('.grid .card[data-id="demo-2"]').waitFor();
      await page.waitForFunction(() => document.querySelectorAll('.grid .card').length === 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.deepEqual(errors, []);
      console.log(width + 'x' + height + ': direct sources, retry, pagination and search verified');
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
})().catch(err => { console.error(err); server.close(); process.exitCode = 1; });
