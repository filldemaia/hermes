import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RTVE_TOTI as c,rtveVerified } from './catalog/rtve';
const url='https://www.rtve.es/play/videos/especiales-en-catala/especial-tve-catalunya-toti-soler-duna-manera-silenciosa/2624984/';
const meta={'@type':'TVEpisode',name:c.name,datePublished:'2014-06-23',video:{name:c.name,embedUrl:'https://www.rtve.es/drmn/embed/video/2624984',duration:'PT55M48S'}};
const card='<html><head><link rel="canonical" href="'+url+'"></head><body><h1><strong>Toti Soler: D&#39;una manera silenciosa</strong></h1><dt>Idiomes</dt><dd>Catalán</dd><div data-idasset=2624984 data-setup=\'{"id":2624984,"idAsset":"2624984","isLive":false}\'></div><script type="application/ld+json">'+JSON.stringify(meta)+'</script></body></html>';
test('RTVE accepts exact Toti Soler canonical alias and 2014 broadcast only',()=>{
  assert.equal(rtveVerified(card,c),true);
  for(const bad of [
    card.replace(url,url.replace('especiales','otra')),
    card.replace('Catalán','Castellano'),
    card.replace('2014-06-23','2013-01-01'),
    card.replace('PT55M48S','PT1M'),
    card.replace('https://www.rtve.es/drmn/embed/video/2624984','https://www.rtve.es/drmn/embed/video/1234'),
  ])assert.equal(rtveVerified(bad,c),false,bad);
  assert.equal(rtveVerified(card,{...c,assetId:1234}),false);
  assert.equal(rtveVerified(card,{...c,path:'other/path/2624984/'}),false);
});
