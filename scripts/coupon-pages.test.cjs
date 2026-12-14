const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pages=require('../coupon-pages.js'),renderer=require('./coupon-render.cjs');
const template=fs.readFileSync(path.join(__dirname,'../oferta/index.html'),'utf8');
const now=new Date('2026-11-05T15:00:00Z');
const ml={kind:'coupon',store:'Mercado Livre',id:'ml',source:'ml-coupon-page',title:'15% de desconto · Tecnologia',category:'Tecnologia',code:'TECH15',url:'https://meli.la/cupom',published_at:'2026-11-05T12:00:00Z',valid_from:'2026-11-05',valid_until:'2026-11-05',min_purchase:199,max_discount:50};
const shopee={...ml,id:'shopee',store:'Shopee',source:undefined,code:'72HPOEVB9O',title:'R$ 20 OFF em R$ 100 - 72HPOEVB9O',url:'https://s.shopee.com.br/resgate',valid_from:undefined,valid_until:undefined};
test('Coupon pages preserve store rules, expiration, deduplication and Sao Paulo midnight',()=>{
 const telegramDup={...ml,id:'ml-telegram-dup',source:undefined,published_at:'2026-11-05T15:00:00Z',valid_from:undefined,valid_until:undefined};
 const telegramUnique={...ml,id:'ml-telegram-unique',source:undefined,code:'TGML20',title:'20% OFF em TODO O SITE: TGML20',published_at:'2026-11-05T14:00:00Z',valid_from:undefined,valid_until:undefined};
 const expired={...ml,id:'expired',code:'EXPIRADO',valid_until:'2026-11-04'};
 const first={...ml,id:'first',code:'PRIMEIRA50',discount_type:'percent',discount_value:50,category:'Primeira compra'};
 const unsafe={...ml,id:'unsafe',code:'UNSAFE',url:'javascript:alert(1)'};
 const feed=[ml,shopee,telegramDup,telegramUnique,expired,first,unsafe];
 assert.deepEqual(new Set(pages.select(feed,'Mercado Livre','all','recent','2026-11-05').map(i=>i.id)),new Set(['ml','ml-telegram-unique']));
 assert.equal(pages.select(feed,'Mercado Livre','expires','recent','2026-11-05').length,1);
 assert.equal(pages.select(feed,'Mercado Livre','all','recent','2026-11-06').length,0);
 for(const tab of ['today','all']){
  assert.equal(pages.select(feed,'Shopee',tab,'recent','2026-11-05').length,1);
  assert.equal(pages.select(feed,'Shopee',tab,'recent','2026-11-06').length,0);
 }
 assert.deepEqual(pages.select([{...shopee,published_at:'2026-11-06T02:59:59Z'}],'Shopee','today','recent','2026-11-05').map(i=>i.id),['shopee']);
 assert.equal(pages.select([{...shopee,published_at:'2026-11-06T03:00:00Z'}],'Shopee','today','recent','2026-11-05').length,0);
});
test('Copy and store links keep digit-first codes, affiliate destination and safe escaping',()=>{
 const html=pages.card({...shopee,code:null});
 assert.match(html,/data-coupon-code="72HPOEVB9O"/);assert.match(html,/Copiar e ir pra loja/);assert.match(html,/href="https:\/\/s.shopee.com.br\/resgate"/);assert.match(html,/cupom=72HPOEVB9O/);
 const imported=pages.card(ml);assert.match(imported,/matt_tool=32116382/);assert.match(imported,/Compra mínima:/);assert.match(imported,/>Tecnologia<\/p>/);assert.doesNotMatch(imported,/>15% de desconto ·/);
 assert.match(pages.card({...shopee,title:'<img src=x onerror=alert(1)>',code:'" onclick="x'}),/&lt;img/);
 assert.doesNotMatch(pages.card({...shopee,code:'" onclick="x'}),/data-coupon-code="" onclick/);
});
test('Central and three stores render indexable HTML, self canonical and meaningful fallback',()=>{
 const feed={items:[ml,shopee,{...ml,id:'older',code:'ANTERIOR',valid_from:'2026-11-04'}],updated_at:now.toISOString()};
 for(const store of ['', 'Mercado Livre','Shopee','Amazon']){
  const {html,url}=renderer.render(template,feed,store,now);
  assert.match(html,/content="index,follow"/);assert.ok(html.includes('rel="canonical" href="https://despencou.com'+url+'"'));
  assert.match(html,/<h1>/);assert.match(html,/CollectionPage/);assert.match(html,/href="\/cupons\/mercado-livre\/"/);assert.match(html,/href="\/cupons\/shopee\/"/);assert.match(html,/href="\/cupons\/amazon\/"/);
  assert.match(html,/entrar.despencou.com\/zaphome/);assert.match(html,/portal-tracker.js/);assert.match(html,/offer-profile.js/);
  assert.doesNotMatch(html,/src="\/(?:oferta|offer-community|payment-parser).js/);assert.doesNotMatch(html,/Carregando oferta/);
  const beforeScripts=html.split('<script id="coupon-page-data"')[0];
  if(store==='Mercado Livre'||!store)assert.match(beforeScripts,/TECH15/);
  if(store==='Mercado Livre'){assert.match(beforeScripts,/ANTERIOR/);assert.match(beforeScripts,/id="coupon-panel-all"[^>]* hidden/);}
  if(store==='Shopee'||!store)assert.match(beforeScripts,/72HPOEVB9O/);
  if(store==='Amazon')assert.match(beforeScripts,/Nenhum cupom disponível/);
  if(store==='Shopee'){assert.match(beforeScripts,/50ZpuvznP6/);assert.match(beforeScripts,/3VlGPvA29x/);assert.doesNotMatch(beforeScripts,/data-coupon-tab="expires"/);}
 }
 const malicious={...shopee,title:'</script><script>alert(1)</script>'};
 assert.doesNotMatch(renderer.render(template,{items:[malicious]},'Shopee',now).html,/<script>alert/);
});

test('Shopee and Amazon show publication time in Brasilia and never label yesterday as today',()=>{
 const mlDates=require('../ml-coupon-tabs.js');
 assert.equal(mlDates.publicationLabel('2026-11-05T15:00:00Z','2026-11-05'),'Publicado hoje às 12:00');
 assert.equal(mlDates.publicationLabel('2026-11-06T02:59:00Z','2026-11-05'),'Publicado hoje às 23:59');
 assert.equal(mlDates.publicationLabel('2026-11-05T15:00:00Z','2026-11-06'),'Publicado em 05/11/2026 às 12:00');
 assert.equal(mlDates.publicationLabel('2026-11-06T03:00:00Z','2026-11-06'),'Publicado hoje às 00:00');
 assert.equal(mlDates.publicationLabel('invalid','2026-11-05'),'');
 for(const store of ['Shopee','Amazon']){
  const item={...shopee,store,published_at:'2026-11-05T15:00:00Z'};
  assert.match(pages.card(item,'2026-11-05'),/Publicado hoje às 12:00/);
  assert.match(pages.preview([item],'2026-11-05'),/Publicado hoje às 12:00/);
  const html=renderer.render(template,{items:[item]},store,now).html;
  assert.match(html.split('<script id="coupon-page-data"')[0],/Publicado hoje às 12:00/);
 }
 assert.doesNotMatch(pages.card(ml,'2026-11-05'),/Publicado hoje/);
});

test('Coupon hub shows available coupons beyond today while preserving expiration and Shopee day rules',()=>{
 const olderML={...ml,id:'older-available',code:'AINDAATIVO',valid_from:'2026-11-04',valid_until:'2026-11-10'};
 const expired={...olderML,id:'expired',code:'EXPIRADO',valid_until:'2026-11-04'};
 const future={...olderML,id:'future',code:'FUTURO',valid_from:'2026-11-06'};
 const amazon={...shopee,id:'amazon-old',store:'Amazon',title:'15% em Nivea',url:'https://amzn.to/cupom',code:'AMAZON15',published_at:'2026-11-04T15:00:00Z'};
 const oldShopee={...shopee,id:'shopee-old',code:'SHOPEEANTIGO',published_at:'2026-11-04T15:00:00Z'};
 const html=pages.preview([olderML,expired,future,amazon,oldShopee],'2026-11-05');
 assert.match(html,/Cupons Mercado Livre/);assert.match(html,/Cupons Amazon/);assert.doesNotMatch(html,/Cupons Mercado Livre disponíveis/);
 assert.match(html,/AINDAATIVO/);assert.match(html,/AMAZON15/);assert.match(html,/Publicado em 04\/11\/2026 às 12:00/);
 assert.doesNotMatch(html,/EXPIRADO|FUTURO|SHOPEEANTIGO|de hoje<\/a>/);
 assert.match(html,/href="\/cupons\/mercado-livre\/#todos-os-cupons"/);
 assert.doesNotMatch(pages.card(amazon,'2026-11-05'),/Acaba rápido/);
 assert.doesNotMatch(pages.card(shopee,'2026-11-05'),/Acaba rápido/);
});
test('Coupon pages include store counts, clean headings without store logos or card store name, single combined CTA, and ML relevant default',()=>{
 const genericNewer={...ml,id:'generic-newer',code:'GENERICO',category:'Produtos Selecionados',title:'10% de desconto · Produtos Selecionados',valid_from:'2026-11-05',published_at:'2026-11-05T14:00:00Z'};
 const relevantOlder={...ml,id:'relevant-older',code:'ANTERIOR',category:'Tecnologia',valid_from:'2026-11-04',published_at:'2026-11-04T12:00:00Z'};
 const feed={items:[genericNewer,shopee,relevantOlder],updated_at:now.toISOString()};
 const hub=renderer.render(template,feed,'',now).html;
 assert.match(hub,/Todas<span class="coupon-badge">\(3\)<\/span>/);
 assert.doesNotMatch(hub,/class="store-icon"/);assert.doesNotMatch(hub,/class="coupon-store-label"/);
 assert.doesNotMatch(hub,/id="coupon-page-search"/);
 assert.match(hub,/Ver todos os 2 cupons do Mercado Livre disponíveis/);
 assert.match(hub,/Ver ofertas da Amazon em promoção hoje/);
 assert.match(hub,/href="\/\?loja=Amazon#catalog-start"/);
 assert.doesNotMatch(hub,/data-copy-only=/);
 assert.match(hub,/class="coupon-combined"[^>]*target="_blank"/);
 assert.match(hub,/<a href="\/blog\/" data-tab="blog">Blog<\/a>/);
 const mlPage=renderer.render(template,feed,'Mercado Livre',now).html;
 assert.doesNotMatch(mlPage,/id="coupon-page-search"/);
 assert.match(mlPage,/<select id="coupon-page-sort"><option value="relevant" selected>Mais relevantes<\/option>/);
 assert.match(mlPage,/SAIU HOJE \(1\)/);
 assert.match(mlPage,/ESGOTA HOJE \(2\)/);
 assert.match(mlPage,/TODOS OS CUPONS \(2\)/);
 assert.deepEqual(pages.select(feed.items,'Mercado Livre','all',undefined,'2026-11-05').map(i=>i.id),['relevant-older','generic-newer']);
 assert.doesNotMatch(pages.card(shopee,'2026-11-05'),/<p class="coupon-title">[^<]*72HPOEVB9O<\/p>/);
});