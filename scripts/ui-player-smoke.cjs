// Generate silent test footage in Chromium; never access external media.
const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), os=require('node:os'), {spawn}=require('node:child_process');
const {openDb,initSchema,upsertCatalogTitle}=require('../dist/db.js');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hermes-player-'));
const dbPath=path.join(temp,'player.db'), videoPath=path.join(temp,'silent.webm');
let browser,server;
(async()=>{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const generated=require('node:child_process').spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15','-t','9','-c:v','libvpx','-an','-y',videoPath],{stdio:'ignore'});
 if(generated.status!==0){
 const creator=await browser.newPage();
 const bytes=await creator.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;const ctx=canvas.getContext('2d');
  const chunks=[];const stream=canvas.captureStream(15);const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'});
  rec.ondataavailable=e=>chunks.push(e.data);const stopped=new Promise(r=>rec.onstop=r);
  let frame=0;const paint=()=>{ctx.fillStyle='#18232f';ctx.fillRect(0,0,320,180);ctx.fillStyle='#a5c9d9';ctx.fillRect(frame++%260,65,60,50);};
  paint();rec.start();const timer=setInterval(paint,50);await new Promise(r=>setTimeout(r,8500));rec.stop();await stopped;clearInterval(timer);stream.getTracks().forEach(t=>t.stop());
  return Array.from(new Uint8Array(await new Blob(chunks,{type:'video/webm'}).arrayBuffer()));
 });
 await creator.close();fs.writeFileSync(videoPath,Buffer.from(bytes));
 }
 const db=openDb(dbPath);initSchema(db);
 upsertCatalogTitle(db,{tmdbId:999090,type:'movie',originalTitle:'Prova de vídeo lliure',catalanTitle:'Prova de vídeo lliure',originalLanguage:'ca',year:2026,posterUrl:null,backdropUrl:null,genres:[],hasCa:1,isAnime:0,detailsSynced:1,popularity:1,voteAverage:0});
 db.prepare('UPDATE titles SET is_free=1,file_path=? WHERE tmdb_id=999090').run(videoPath);db.close();
 const port=24000+Math.floor(Math.random()*20000),base='http://127.0.0.1:'+port;
 server=spawn(process.execPath,['dist/index.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,HOST:'127.0.0.1',PORT:String(port),DB_PATH:dbPath,TMDB_API_KEY:'',RATE_LIMIT:'1000',REMUX_DIR:path.join(temp,'remux')},stdio:'ignore'});
 for(let i=0;i<80;i++){try{if((await fetch(base+'/api/stats')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 for(const [w,h] of [[390,844],[844,390],[1440,900]]){
  const page=await browser.newPage({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<=844,reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // The actual server serves browser-generated silent media. Track metadata is injected solely because local ffprobe may be absent.
  await page.route('**/api/episodes/**/tracks',r=>r.fulfill({json:{audios:[],subtitles:[]}}));
  await page.goto(base+'/reproductor/tmdb-movie-999090');await page.locator('#playerOverlay').waitFor({state:'visible'});
  // Autoplay policy can legitimately pause a new page. Exercise the real play control.
  await page.locator('video').evaluate(v=>new Promise(r=>{if(v.readyState>=2)r();else v.addEventListener('loadeddata',r,{once:true});}));
  if(await page.locator('video').evaluate(v=>v.paused))await page.locator('#btnPlay').click();
  await page.waitForFunction(()=>document.querySelector('video').currentTime>0.3,{},{timeout:15000}).catch(async e=>{console.error(await page.locator('video').evaluate(v=>({readyState:v.readyState,networkState:v.networkState,paused:v.paused,currentTime:v.currentTime,error:v.error?.message})));throw e;});
  if(await page.locator('#playerStage').evaluate(el=>el.classList.contains('controls-hidden')))await page.locator('#playerStage').dispatchEvent('pointermove');
  await page.locator('#btnPlay').click();await page.waitForFunction(()=>document.querySelector('video').paused);
  await page.locator('#btnSpeed').click();await page.locator('[data-speed="1.5"]').click();assert.equal(await page.locator('video').evaluate(v=>v.playbackRate),1.5);
  await page.locator('#btnPlay').click();await page.waitForFunction(()=>!document.querySelector('video').paused);
  await page.locator('#playerStage').dispatchEvent('pointermove');await page.locator('#closePlayer').click();await page.locator('#playerOverlay').waitFor({state:'hidden'});await page.locator('h1').waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),w);assert.equal(errors.length,0,errors.join(';'));
  console.log(w+'x'+h+': actual silent video, direct URL, pause, speed, resume and close ok');await page.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server&&server.exitCode===null){const exited=require('node:events').once(server,'exit');server.kill();await exited;}fs.rmSync(temp,{recursive:true,force:true,maxRetries:10,retryDelay:100});});
