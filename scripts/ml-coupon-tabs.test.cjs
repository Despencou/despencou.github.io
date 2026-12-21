const {test}=require('node:test'),assert=require('node:assert/strict');
const ml=require('../ml-coupon-tabs.js');
const source={id:'source',kind:'coupon',store:'Mercado Livre',source:'ml-coupon-page',code:'DUPLICADO',title:'20% desconto',discount_type:'percent',discount_value:20,min_purchase:149,max_discount:100,first_seen_at:'2026-10-14T12:00:00Z',published_at:'2026-10-14T12:00:00Z',valid_from:'2026-10-14',valid_until:'2026-10-15'};
const old={...source,id:'old',code:'ANTIGO',first_seen_at:'2026-10-12T12:00:00Z',valid_from:'2026-10-12',valid_until:'2026-10-14',discount_value:30,min_purchase:50,max_discount:300};
const telegram={id:'tg-1',kind:'coupon',store:'Mercado Livre',code:'DUPLICADO',published_at:'2026-10-14T20:00:00Z'};
const telegramFirst={id:'tg-first',kind:'coupon',store:'Mercado Livre',code:'TGPRIMEIRO',published_at:'2026-10-14T11:00:00Z'};
const sourceAfterTg={...source,id:'source-after-tg',code:'TGPRIMEIRO',first_seen_at:'2026-10-14T15:00:00Z',published_at:'2026-10-14T15:00:00Z'};
const yesterday={id:'tg-2',kind:'coupon',store:'Mercado Livre',code:'ONTEMTG',published_at:'2026-10-13T20:00:00Z'};
const first={...source,id:'first',code:'PRIMEIRA50',title:'50% de desconto · Primeira compra',category:'Primeira compra',discount_value:50};
const items=[source,old,telegram,telegramFirst,sourceAfterTg,yesterday,first];
test('Brazilian calendar day is used around midnight',()=>{
 assert.equal(ml.day('2026-10-15T01:00:00Z'),'2026-10-14');assert.equal(ml.day('2026-10-15T04:00:00Z'),'2026-10-15');
});
test('Mercado Livre merges site and Telegram coupons with bidirectional first-seen deduplication and same-day Telegram expiry',()=>{
 assert.deepEqual(ml.section(items,'today','2026-10-14').map(i=>i.id),['source','tg-first']);
 assert.deepEqual(ml.section(items,'expires','2026-10-14').map(i=>i.id),['old']);
 assert.deepEqual(ml.section(items,'all','2026-10-14').map(i=>i.id),['source','old','tg-first']);
 // Next day: tg-first expires at midnight, so site's sourceAfterTg (still valid until 2026-10-15) appears in all/expires
 assert.deepEqual(ml.section(items,'all','2026-10-15').map(i=>i.id),['source','old','source-after-tg']);
});
test('The three sort choices use percentage, relevance and maximum discount separately',()=>{
 const cash={...source,id:'cash',discount_type:'reais',discount_value:500,max_discount:500,min_purchase:1000};
 const unknown={...source,id:'unknown',discount_value:null,title:'Cupom',min_purchase:null,max_discount:null};
 assert.deepEqual(ml.order([source,cash,old,unknown],'discount').map(i=>i.id),['old','source','cash','unknown']);
 const category={...source,id:'category',category:'Tecnologia'};
 const generic={...source,id:'generic',category:'Seleção Vendedores'};
 assert.deepEqual(ml.order([generic,category],'relevant').map(i=>i.id),['category','generic']);
 assert.equal(ml.categoryLabel(generic),'Produtos Selecionados');
 assert.deepEqual(ml.order([source,cash,old,unknown],'maximum').map(i=>i.id),['cash','old','source','unknown']);
 assert.equal(new URL(ml.destination).searchParams.get('matt_tool'),'32116382');assert.equal(new URL(ml.destination).searchParams.get('forceInApp'),'true');
});

test('Home coupons include today imported and deduplicated Telegram ML launches',()=>{
 const shopee={...telegram,id:'shopee-old',store:'Shopee',published_at:'2026-10-13T20:00:00Z'};
 const amazon={...telegram,id:'amazon-today',store:'Amazon'};
 const shopeeToday={...shopee,id:'shopee-today',published_at:telegram.published_at};
 const data=[shopee,old,yesterday,source,telegram,telegramFirst,sourceAfterTg,amazon,shopeeToday,first];
 assert.deepEqual(new Set(ml.homeSection(data,'2026-10-14').map(i=>i.id)),new Set(['source','tg-first']));
 assert.deepEqual(ml.homeSection(data,'2026-10-15'),[]);
 const midnight={id:'midnight',kind:'coupon',store:'Mercado Livre',code:'MEIANOITE',published_at:'2026-10-15T02:59:59Z'};
 assert.deepEqual(ml.homeSection([midnight],'2026-10-14').map(i=>i.id),['midnight']);
 assert.deepEqual(ml.homeSection([midnight],'2026-10-15'),[]);
});
test('Home and Shopee tab share the exact daily-coupons affiliate destination',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
 const url="https://shopee.com.br/m/cupom-de-desconto?mmp_pid=an_18383820308&uls_trackid=56tagngk00jl&utm_campaign=id_4nuHsmrDJHB&utm_content=----&utm_medium=affiliates&utm_source=an_18383820308&utm_term=fpq999xi8yuy";
 assert.equal(ml.shopeeDailyDestination,url);
 assert.ok(html.includes('href="'+url.replaceAll('&','&amp;')+'"'));
 assert.ok(app.includes("link('Conferir cupons do dia',ML.shopeeDailyDestination"));
 assert.ok(app.includes('ML.homeSection(coupons)'));
 assert.ok(app.includes('today!==couponDay'));
 assert.doesNotMatch(app,/coupons\.filter\(i=>!ML\.telegram\(i\)\)\.slice\(0,3\)/);
});

test('Shopee coupons disappear from both tabs at midnight in Sao Paulo; Amazon keeps its existing all tab',()=>{
 const before={kind:'coupon',store:'Shopee',id:'last-minute',published_at:'2026-10-15T02:59:59Z'};
 const after={...before,id:'next-day',published_at:'2026-10-15T03:00:00Z'};
 const invalid={...before,id:'no-date',published_at:'invalid'};
 for(const tab of ['today','all']){
  assert.deepEqual(ml.storeSection([before,after,invalid],'Shopee',tab,'2026-10-14').map(i=>i.id),['last-minute']);
  assert.deepEqual(ml.storeSection([before,after,invalid],'Shopee',tab,'2026-10-15').map(i=>i.id),['next-day']);
 }
 const amazon={...before,store:'Amazon'};
 assert.equal(ml.storeSection([amazon],'Amazon','all','2026-10-15').length,1);
 assert.equal(ml.storeSection([amazon],'Amazon','today','2026-10-15').length,0);
});

test('Telegram ML coupons extract per-coupon and section categories from description',()=>{
 const boasFestas={
  id:'tg-30313-coupon-0',kind:'coupon',store:'Mercado Livre',code:'BOASFESTAS',
  title:'10% OFF a partir de R$10, limitado a R$300',
  description:'CUPOM DO MERCADO LIVRE\n\n🎟️ BOASFESTAS\n-Em produtos de LOJAS OFICIAIS\n10% OFF a partir de R$10, limitado a R$300\n\n⭐️Anúncio | Mercado Livre\n Ative no link para resgatar: https://mercadolivre.com/sec/2ztZo61'
 };
 assert.equal(ml.telegramCategory(boasFestas),'Em produtos de LOJAS OFICIAIS');
 assert.equal(ml.displayTitle(boasFestas),'10% OFF a partir de R$10, limitado a R$300 · Em produtos de LOJAS OFICIAIS');
 assert.equal(ml.categoryLabel(boasFestas),'Em produtos de LOJAS OFICIAIS');

 const multiDesc='CUPOM DO MERCADO LIVRE\n\n🎟️ MELI3E\nR$40 OFF acima de R$399\n\n🎟️ JCMELI\n-Em produtos de AUTO E FERAMENTAS\n15% OFF, limitado a R$40 OFF\n\n🎟️ SEM_CAT\n10% OFF acima de R$99';
 assert.equal(ml.telegramCategory({...boasFestas,code:'MELI3E',title:'R$40 OFF acima de R$399',description:multiDesc}),'');
 assert.equal(ml.telegramCategory({...boasFestas,code:'JCMELI',title:'15% OFF, limitado a R$40 OFF',description:multiDesc}),'Em produtos de AUTO E FERAMENTAS');
 assert.equal(ml.telegramCategory({...boasFestas,code:'SEM_CAT',title:'10% OFF acima de R$99',description:multiDesc}),'');

 const sectionDesc='CUPOM DO MERCADO LIVRE\n\n💻 TECNOLOGIA E CASA\n\n🎟️ PROMOMELI\n8% OFF a partir de R$199\n\n🎟️ OFERTATECHCASA\n10% OFF a partir de R$199';
 assert.equal(ml.telegramCategory({...boasFestas,code:'PROMOMELI',title:'8% OFF a partir de R$199',description:sectionDesc}),'TECNOLOGIA E CASA');
 assert.equal(ml.telegramCategory({...boasFestas,code:'OFERTATECHCASA',title:'10% OFF a partir de R$199',description:sectionDesc}),'TECNOLOGIA E CASA');
});