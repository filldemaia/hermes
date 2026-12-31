import assert from 'node:assert/strict';
import test from 'node:test';
import Database from 'better-sqlite3';
import * as dbq from './db';
import { WIKIMEDIA_CANDIDATE as c, wikimediaVerification, syncWikimediaSources } from './catalog/wikimedia';

// Catalogue synopsis used solely to test the exact reviewed metadata fingerprint.
const synopsis="Un documental que és una novetat a Alacant: El valencià a Alacant, una història amagada. En un format audiovisual, produït pel SEPC i amb la col·laboració d'entitats com el Departament de Filologia Catalana de la Universitat d'Alacant, amb aquest vídeo podem fer un recorregut per la situació de la nostra llengua a Alacant. A través de testimonis de gent major que ha viscut tota una història de repressió i prohibició cap al català, fins als testimonis més joves que amb la seua faena dia a dia fan possible la resistència de la nostra llengua se'ns conta, amb aquest documental, una història amagada. Com el valencià, i amb ell la nostra cultura, han patit la discriminació durant els últims anys i com les noves generacions lluiten per recuperar-lo.";
const description=synopsis.replace('SEPC','SEPC (Sindicat d\'Estudiants dels Països Catalans)')+
  " Direcció, guió i càmera: Nerea Roig Lasheras Maria Rico Serrano Rafa Prats Bernabeu Muntatge: Borumballa Estudios";
const field=(value:string,source='commons-desc-page')=>({value,source});
const fixture=()=>({query:{pages:[{pageid:c.pageId,title:c.fileTitle,ns:6,imageinfo:[{
  sha1:c.sha1,size:c.size,mime:'application/ogg',mediatype:'VIDEO',
  metadata:[{name:'length',value:c.duration}],
  extmetadata:{
    LicenseShortName:field(c.license),LicenseUrl:field(c.licenseUrl),
    UsageTerms:field('Creative Commons Attribution 3.0'),DateTimeOriginal:field('2012-11-07'),
    Artist:field('<a href="https://www.youtube.com/user/cccastellutTV">Centre Cultural Castellut</a>'),
    ImageDescription:field(description),
    Categories:field('Videos in Catalan|Documentary films from the Land of Valencia|Files from external sources with reviewed licenses','commons-categories'),
  },
}]}]}});
test('Commons pins exact file, reviewed license, language, duration, hash and description',()=>{
  assert.equal(wikimediaVerification(fixture()),'verified');
  const changes=[
    (p:any)=>p.pageid=42,(p:any)=>p.title='File:Another.ogv',
    (p:any)=>p.imageinfo[0].sha1='wrong',(p:any)=>p.imageinfo[0].size=10,
    (p:any)=>p.imageinfo[0].metadata[0].value=60,
    (p:any)=>p.imageinfo[0].extmetadata.LicenseShortName.value='CC BY-NC 3.0',
    (p:any)=>p.imageinfo[0].extmetadata.LicenseUrl.value='https://creativecommons.org/licenses/by-nc/3.0',
    (p:any)=>p.imageinfo[0].extmetadata.Categories.value='Videos in Spanish|Documentary films from the Land of Valencia|Files from external sources with reviewed licenses',
    (p:any)=>p.imageinfo[0].extmetadata.Categories.value='Videos in Catalan|Documentary films from the Land of Valencia',
    (p:any)=>p.imageinfo[0].extmetadata.ImageDescription.value='Wrong documentary',
    (p:any)=>p.imageinfo[0].extmetadata.DateTimeOriginal.value='2014-11-07',
    (p:any)=>p.imageinfo[0].extmetadata.Artist.value='Other uploader',
  ];
  for(const change of changes){const f=fixture();change(f.query.pages[0]);assert.equal(wikimediaVerification(f),'negative');}
  assert.equal(wikimediaVerification({error:{code:'maxlag'}}),'unrecognized');
  assert.equal(wikimediaVerification({query:{pages:[{title:c.fileTitle,ns:6,missing:true}]}}),'negative');
});
function add(db:Database.Database,id=1306345,lang='ca',syn=synopsis,year:number|null=null){
  dbq.upsertCatalogTitle(db,{tmdbId:id,type:'movie',originalTitle:c.title,catalanTitle:c.title,year,synopsisCa:syn,posterUrl:null,backdropUrl:null,genres:[],originalLanguage:lang,popularity:1,voteAverage:0,hasCa:1,isAnime:0,providerData:null,detailsSynced:1});
}
test('Commons sync fetches metadata API only, retains unchanged on 403/429/503 and withdraws confirmed absent or changed',async ctx=>{
  const db=new Database(':memory:');dbq.initSchema(db);ctx.after(()=>db.close());add(db);
  let status=200,body:unknown=fixture(),calls=0;
  ctx.mock.method(globalThis,'fetch',async(input:unknown,init:any)=>{
    assert.equal(input,c.api);assert.equal(init.redirect,'manual');assert.equal(init.headers.Accept,'application/json');calls++;
    const r=new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8'}});
    Object.defineProperty(r,'url',{value:c.api});return r;
  });
  await syncWikimediaSources(db);
  const provider=(dbq.getTitle(db,c.titleId)?.providers as dbq.ProviderEntry[])[0];
  assert.equal(provider.name,'Wikimedia Commons');assert.equal(provider.kind,'free');assert.equal(provider.url,c.url);assert.equal(provider.audio,'ca');
  db.prepare("UPDATE title_sources SET updated_at=datetime('now','-1 day') WHERE provider='wikimedia'").run();
  const previous=db.prepare("SELECT updated_at FROM title_sources WHERE provider='wikimedia'").get();
  for(const code of [403,429,503]){
    status=code;await assert.rejects(syncWikimediaSources(db),new RegExp('HTTP '+status));assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='wikimedia'").get(),previous);
  }
  status=200;body={error:{code:'maxlag'}};await assert.rejects(syncWikimediaSources(db),/unrecognized/);assert.deepEqual(db.prepare("SELECT updated_at FROM title_sources WHERE provider='wikimedia'").get(),previous);
  body={query:{pages:[{title:c.fileTitle,ns:6,missing:true}]}};await syncWikimediaSources(db);assert.equal(dbq.sourceStats(db).wikimedia,undefined);
  body=fixture();await syncWikimediaSources(db);status=410;await syncWikimediaSources(db);assert.equal(dbq.sourceStats(db).wikimedia,undefined);
  status=200;await syncWikimediaSources(db);db.prepare("UPDATE titles SET synopsis_ca='Different edition' WHERE id=?").run(c.titleId);const n=calls;await syncWikimediaSources(db);assert.equal(calls,n);assert.equal(dbq.sourceStats(db).wikimedia,undefined);
});
test('Commons source visibility rejects other title IDs, nonmetadata/deep URLs and invalid kinds; stale links expire',()=>{
  const db=new Database(':memory:');try{dbq.initSchema(db);add(db);add(db,1306346);
    for(const url of ['https://upload.wikimedia.org/file.ogv','https://commons.wikimedia.org/wiki/',c.url+'?x=1',c.api]){
      dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'wikimedia',kind:'free',url});assert.equal(dbq.sourceStats(db).wikimedia,undefined);
    }
    dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'wikimedia',kind:'rent',url:c.url});assert.equal(dbq.sourceStats(db).wikimedia,undefined);
    dbq.upsertTitleSource(db,{titleId:'tmdb-movie-1306346',provider:'wikimedia',kind:'free',url:c.url});assert.equal(dbq.sourceStats(db).wikimedia,undefined);
    dbq.upsertTitleSource(db,{titleId:c.titleId,provider:'wikimedia',kind:'free',url:c.url});assert.equal(dbq.sourceStats(db).wikimedia,1);
    db.prepare("UPDATE title_sources SET updated_at=datetime('now','-3 days') WHERE provider='wikimedia'").run();
    assert.equal(dbq.sourceStats(db).wikimedia,undefined);
  }finally{db.close();}
});
