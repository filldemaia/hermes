// Real browser regression with fictional catalogue records and no external media.
const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.join(__dirname,'..','public');
const art='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221200%22 height=%22700%22%3E%3Crect width=%221200%22 height=%22700%22 fill=%22%23344352%22/%3E%3Ccircle cx=%22800%22 cy=%22300%22 r=%22230%22 fill=%22%236a7886%22/%3E%3C/svg%3E';
const titles=Array.from({length:60},(_,i)=>({id:'demo-'+(i+1),type:i%2?'series':'movie',original_title:'Producció catalana de prova '+(i+1),catalan_title:'Producció catalana de prova '+(i+1),year:2026,original_language:'ca',synopsis_ca:'Sinopsi de prova per comprovar la presentació del catàleg.',genres:[i%3?'Drama':'Aventura'],vote_average:7.5,playable:false,runtime:92,backdrop_url:art,poster_url:art,providers:[{name:'Netflix',kind:'flatrate',source:'tmdb',url:'https://www.netflix.com/search?q=prova',checked_at:'2026-12-28T07:00:00Z'},{name:'3Cat',kind:'free',source:'3cat',verified:true,audio:'ca',url:'https://www.3cat.cat/3cat/prova/',checked_at:'2026-12-28T07:00:00Z'}],search_links:[{name:'FilminCAT',url:'https://www.filmin.cat/cerca?text=prova'}]}));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1'); const json=(data,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data))};
 if(u.pathname==='/api/titles'){
  const q=u.searchParams, page=Number(q.get('page')||1), limit=Number(q.get('limit')||24);
  let data=titles.filter(t=>(!q.get('direct')||Number(t.id.slice(5))<=30)&&(!q.get('type')||q.get('type')===t.type)&&(!q.get('genre')||t.genres.includes(q.get('genre')))&&(!q.get('q')||t.original_title.toLowerCase().includes(q.get('q').toLowerCase())));
  if(q.get('sort')==='title')data.sort((a,b)=>a.catalan_title.localeCompare(b.catalan_title));
  return json({data:data.slice((page-1)*limit,page*limit),total:data.length,page,totalPages:Math.max(1,Math.ceil(data.length/limit))});
 }
 if(u.pathname.startsWith('/api/titles/')){const t=titles.find(t=>t.id===u.pathname.split('/')[3]);return json(t||{},t?200:404);}
 if(u.pathname==='/api/genres')return json([{genre:'Drama'},{genre:'Aventura'}]);
 if(u.pathname==='/api/me')return json(null);
 if(u.pathname.startsWith('/api/'))return json([]);
 const file=path.join(root,u.pathname),target=fs.existsSync(file)&&fs.statSync(file).isFile()?file:path.join(root,'index.html');
 res.writeHead(200,{'content-type':mime[path.extname(target)]||'application/octet-stream'});fs.createReadStream(target).pipe(res);
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const [w,h] of [[320,640],[390,844],[768,1024],[844,390],[1440,900]]){
  const page=await browser.newPage({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<=844,reducedMotion:'reduce'}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const check=async label=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),w,label+' overflow');if(process.env.HERMES_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.HERMES_UI_SCREENSHOTS,w+'-'+label+'.png')});};
  await page.goto(base);await page.locator('#homeDirect .card').first().waitFor();await page.locator('.hero-art').waitFor();
  await check('home');assert.equal(await page.locator('h1').count(),1);
  if(w<=850){await page.locator('.hero-kicker').evaluate(el=>{const start=new Touch({identifier:1,target:el,clientX:240,clientY:120});const end=new Touch({identifier:1,target:el,clientX:100,clientY:125});el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[start]}));el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[end]}));});await page.waitForURL('**/pelicules');await page.locator('[data-section="inici"]:visible').first().click();await page.locator('#homeDirect .card').first().waitFor();}
  await page.locator('#homeDirect').getByRole('link',{name:'Veure totes'}).click();await page.waitForURL('**/3cat');await page.locator('.grid .card').first().waitFor();await check('3cat');
  await page.locator('#inlineSearch').fill('prova 30');await page.locator('#inlineSearch').press('Enter');await page.locator('.card[data-id="demo-30"]').waitFor();assert.equal(await page.locator('.grid .card').count(),1);
  await page.locator('.card-link').first().click();await page.locator('#providers').waitFor();await check('detail');assert.ok((await page.locator('.provider-item').first().textContent()).includes('3Cat'));assert.equal(await page.locator('#playBtn').count(),0);assert.equal(await page.locator('.provider-item').count(),1);assert.equal(await page.locator('.provider-item[href*="netflix"]').count(),0);
  assert.equal(await page.locator('#directWatch').getAttribute('href'),'https://www.3cat.cat/3cat/prova/');await page.locator('summary').click();assert.ok(await page.locator('.detail-synopsis').isVisible());
  await page.locator('#backBtn').click();await page.waitForURL('**/3cat?q=*');
  await page.locator('#inlineSearch').waitFor(); assert.equal(await page.locator('#inlineSearch').inputValue(),'prova 30');
  await page.locator('[data-section="pel·lícules"]:visible').click();await page.locator('.grid .card').first().waitFor();await check('movies');
  await page.locator('#genreFilter').selectOption('Aventura');await page.locator('.grid .card').first().waitFor();
  await page.locator('#sortFilter').selectOption('title');await page.locator('.grid .card').first().waitFor();
  await page.locator('[data-section="sèries"]:visible').click();await page.locator('h1').filter({hasText:'Sèries'}).waitFor();await page.locator('.grid .card').first().waitFor();await check('series');
  await page.locator('[data-section="meva-llista"]:visible').click();await page.locator('#listLogin').waitFor();await check('watchlist');await page.locator('#listLogin').click();await page.locator('#authOverlay').waitFor({state:'visible'});await check('auth');await page.keyboard.press('Escape');
  assert.equal(errors.length,0,errors.join(';'));console.log(w+'x'+h+': home, catalogue, filters, details, 3Cat, guest list, auth ok');await page.close();
 }
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
