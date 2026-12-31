import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentaryCandidateIds,documentaryVideoVerified,documentaryEpisode} from './catalog/threecat-doc';
import {FILMIN_CANDIDATES,goitaVerification,filminVerification} from './catalog/filmin';
import {RTVE_1321,rtveVerified,rtvePrimaryEpisode,rtveSeriesEpisodeVerified} from './catalog/rtve';
const rows=[{"titleId":"tmdb-movie-1354976","year":2011,"type":"movie","name":"La Rambla: secrets d'un escenari","slug":"la-rambla-secrets-dun-escenari","assetId":3815850,"minDurationSeconds":2900},{"titleId":"tmdb-series-237827","year":2023,"type":"series","name":"La Puntual","slug":"la-puntual","assetId":66476,"minDurationSeconds":4500,"pinnedEpisode":{"id":6238602,"slug":"t1xc1-ens-posem-de-vint-i-un-botons"}}];
const base='https://www.3cat.cat/3cat/', now=new Date('2026-12-31T12:00:00Z');
const page=(url:string,layout:unknown,mappingProgramaSlug?:unknown)=>'<link rel="canonical" href="'+url+'"><script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{layout,mappingProgramaSlug}}})+'</script>';
const asset=(id:number,titol:string,durada:string,extra:Record<string,unknown>={})=>({id,titol,durada,tipologia:'DTY_VIDEO_MM',state:'PUB',directe:false,video:'synthetic-metadata-only',idiomes:[{id:'PU_CATALA',main:true}],...extra});
test('1321-1340 verifies documentary and pins a complete normal La Puntual episode',()=>{
 const [c,s]=rows;assert.ok(documentaryCandidateIds.has(c.titleId));assert.ok(documentaryCandidateIds.has(s.titleId));
 const u=base+c.slug+'/video/'+c.assetId+'/',v=asset(c.assetId,c.name,'00:49:56:14');
 const check=(a:unknown)=>documentaryVideoVerified(page(u,[a]),u,c.assetId,c.name,now,undefined,{minDurationSeconds:c.minDurationSeconds});
 assert.equal(check(v),true);
 assert.equal(check({...v,state:'PUBNC'}),false);assert.equal(check({...v,idiomes:[{id:'PU_CASTELLA'}]}),false);
 const p=base+s.slug+'/',pin=s.pinnedEpisode!;
 const listing=page(p,[{nomPrograma:s.name},{programaId:s.assetId,tipologia:'DTY_VIDEO_MM',nombonic:'some-other-primary-episode',linkId:1234}],{id:s.assetId});
 const ep=documentaryEpisode(listing,p,s.assetId,s.name,pin)!;
 assert.equal(ep.id,pin.id);assert.equal(ep.url,base+pin.slug+'/video/'+pin.id+'/');
 const a=asset(ep.id,'T1xC1 - Ens posem de vint-i-un botons','01:18:40:14',{programa:String(s.assetId)});
 assert.equal(documentaryVideoVerified(page(ep.url,[a]),ep.url,ep.id,undefined,now,s.assetId,s),true);
 assert.equal(documentaryVideoVerified(page(ep.url,[{...a,programa:'1'}]),ep.url,ep.id,undefined,now,s.assetId,s),false);
 assert.equal(documentaryVideoVerified(page(ep.url,[{...a,durada:'00:01:00:00'}]),ep.url,ep.id,undefined,now,s.assetId,s),false);
});
test('RTVE exact Catalan programmes require a full matching episode and canonical URL',()=>{
 const rb='https://www.rtve.es/play/videos/';
 for(const c of RTVE_1321){
 const u=rb+c.path,ep=u+'test-episode/12345/';
 const ld=(o:object)=>'<script type="application/ld+json">'+JSON.stringify(o)+'</script>';
 const h='<link rel="canonical" href="'+u+'"><h1>'+c.name+'</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idprograma="'+c.programmeId+'"></div><a class="goto_media" href="'+ep+'">Mira-ho ara</a>'+ld({'@type':'TVSeries',name:c.name,url:u,inLanguage:'ca'});
 assert.equal(rtveVerified(h,c),true);assert.equal(rtveVerified(h.replace('Catalán','Castellano'),c),false);
 const e=rtvePrimaryEpisode(h,c.path)!;assert.equal(e.assetId,12345);
 const l='<link rel="canonical" href="'+ep+'"><h1>Test episode</h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset="12345" data-setup=\'{ "id":12345,"idAsset":12345,"isLive":false }\'></div>'+ld({'@type':'TVEpisode',name:'Test episode',url:ep,partOfSeries:{'@type':'TVSeries',name:c.name,url:u,inLanguage:'ca'},video:{name:'Test episode',duration:'PT1H',embedUrl:'https://www.rtve.es/drmn/embed/video/12345'}});
 assert.equal(rtveSeriesEpisodeVerified(l,e,c),true);assert.equal(rtveSeriesEpisodeVerified(l.replace('PT1H','PT2M'),e,c),false);
 }
});
test('Filmin Panadella requires exact Goita original Catalan active subscription',()=>{
 const f=FILMIN_CANDIDATES.find(c=>c.tmdbId===1310361)!;assert.ok(f);
 const html=(audio:string)=>'<link rel="canonical" href="https://goitaquefanara.cat/item/'+f.slug+'"><h1>'+f.title+'</h1><span itemprop="datePublished">'+f.year+'</span><a href="https://www.themoviedb.org/movie/'+f.tmdbId+'">TMDb</a><div class="movie-details-prime" itemprop="offers"><meta itemprop="offeredBy" content="Filmin"/><meta itemprop="availability" content="https://schema.org/InStock"/><meta itemprop="url" content="'+f.directUrl+'"/><ul><li class="share"><img alt="Filmin" title="Creació: 1 de gener de 2026 a les 01:00\\nActualització: 31 de desembre de 2026 a les 11:35"></li><li class="streaming"><span class="title">'+audio+'</span><span class="title">Modalitats:</span><span>Subscripció</span><div><div><span>Fins el 31 de desembre de 2031</span></div></div></li><li class="watch"><a href="'+f.directUrl+'">Web</a></li></ul></div>';
 assert.equal(goitaVerification(html('Àudio en català'),f,now.getTime()),'verified');
 assert.equal(goitaVerification(html('Subtítols en català'),f,now.getTime()),'negative');
 assert.equal(filminVerification('<link rel="canonical" href="'+f.directUrl+'"><title>'+f.directTitles[0]+'</title>',f),'verified');
});