const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {render}=require('./home-render.cjs');
const template=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const offer={id:'tg-1',kind:'offer',title:'Produto',price:19.9,old_price:29.9,store:'Amazon',url:'https://amzn.to/produto',published_at:'2026-11-05T12:00:00Z',description:'Por R$ 19,90 no Pix',image:'/site-images/tg-1.jpg'};
const post={url:'/blog/artigo-publicado/',title:'Artigo publicado',description:'Guia para comprar.',image:'/assets/blog/creatinas-2026/capa-preparo-creatina.webp'};
test('Home HTML contains 16 permanent offer links and real article cards before JavaScript',()=>{
 const items=Array.from({length:20},(_,i)=>({...offer,id:'tg-'+(i+1)}));
 const map=Object.fromEntries(items.map(i=>[i.id,'/oferta/'+i.id+'/']));
 const html=render(template,{items},map,[post],new Date('2026-11-05T13:00:00Z'));
 const beforeScripts=html.split('<script id="home-initial-data"')[0];
 assert.equal((beforeScripts.match(/class="btn offer-link"/g)||[]).length,16);
 assert.equal((beforeScripts.match(/class="feedcta"/g)||[]).length,1);
 assert.match(beforeScripts,/href="\/oferta\/tg-1\/"/);assert.match(beforeScripts,/No Pix/);
 assert.match(beforeScripts,/href="\/blog\/artigo-publicado\/"/);assert.match(beforeScripts,/href="\/blog\/">Ver blog/);
 assert.doesNotMatch(html,/Em breve|Carregando ofertas do Telegram/);
 const data=JSON.parse(html.match(/<script id="home-initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(data.items.length,16);assert.equal(data.pageMap['tg-1'],'/oferta/tg-1/');
});
test('Initial home data excludes unsafe offers and escapes text and script delimiters',()=>{
 const malicious={...offer,title:'</script><script>alert(1)</script>',description:'<img src=x onerror=alert(1)>'};
 const html=render(template,{items:[malicious,{...offer,id:'bad-id'},{...offer,id:'tg-2',url:'https://evil.test/'}]},{'tg-1':'/oferta/tg-1/'},[post]);
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>alert/);
 assert.equal((html.match(/class="btn offer-link"/g)||[]).length,1);
 const data=html.match(/<script id="home-initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
 assert.doesNotMatch(data,/<img|<script/);assert.equal(JSON.parse(data).items[0].title,malicious.title);
});
test('Empty home shows an honest state and keeps existing navigation and group destinations',()=>{
 const html=render(template,{items:[]},{},[]);
 assert.match(html,/Nenhuma oferta disponível agora/);assert.match(html,/href="\/cupons\/"/);
 assert.match(html,/entrar.despencou.com\/zaphome/);assert.doesNotMatch(html,/Em breve/);
 assert.equal((html.match(/class="btn offer-link"/g)||[]).length,0);
});

test('Catalog pages contain distinct offers, self canonical and crawlable links',()=>{
 const items=Array.from({length:35},(_,i)=>({...offer,id:'tg-'+(i+1)}));
 const map=Object.fromEntries(items.map(i=>[i.id,'/oferta/'+i.id+'/']));
 const html=render(template,{items},map,[post],new Date(),2);
 const data=JSON.parse(html.match(/<script id="home-initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(data.page,2);assert.deepEqual(data.items.map(i=>i.id),items.slice(16,32).map(i=>i.id));
 assert.match(html,/<link rel="canonical" href="https:\/\/despencou.com\/ofertas\/pagina\/2\/">/);
 assert.match(html,/href="\/#catalog-start" rel="prev"/);assert.match(html,/href="\/ofertas\/pagina\/3\/#catalog-start" rel="next"/);
 assert.doesNotMatch(html,/(src|href)="\.\//);
 assert.equal((html.match(/class="btn offer-link"/g)||[]).length,16);
 const last=render(template,{items},map,[],new Date(),3);
 assert.equal((last.match(/class="btn offer-link"/g)||[]).length,3);
 assert.throws(()=>render(template,{items},map,[],new Date(),4),/Invalid catalog page/);
});
test('Pagination counts only complete valid offer rows and skips appended pages for next',()=>{
 const p=require('../catalog-pagination.js');
 assert.equal(p.count(0),1);assert.equal(p.count(16),1);assert.equal(p.count(17),2);assert.equal(p.url(1),'/');
 assert.equal(p.render(16),'');
 assert.match(p.render(100,2,32),/pagina\/4\/#catalog-start" rel="next"/);
 assert.doesNotMatch(p.render(100,7),/rel="next"/);
 assert.match(p.render(1600,50),/pagination-gap/);
});

test('Build emits exactly all catalog pages and includes them in sitemap',async()=>{
 const root=await fs.promises.mkdtemp(require('node:os').tmpdir()+'/catalog-pages-'),out=path.join(root,'out');
 try{
  await fs.promises.mkdir(path.join(root,'oferta'));await fs.promises.mkdir(path.join(root,'content'));
  await fs.promises.copyFile(path.join(__dirname,'../oferta/index.html'),path.join(root,'oferta/index.html'));
  await fs.promises.writeFile(path.join(root,'index.html'),template);await fs.promises.writeFile(path.join(root,'content/articles.json'),'[]');
  const items=Array.from({length:35},(_,i)=>({...offer,id:'tg-'+(i+1)}));
  const {build}=require('./build-site.cjs');await build(root,out,{items},{items},true);
  const sitemap=await fs.promises.readFile(path.join(out,'sitemap.xml'),'utf8');
  assert.match(sitemap,/https:\/\/despencou.com\/ofertas\/pagina\/2\//);
  assert.match(sitemap,/https:\/\/despencou.com\/ofertas\/pagina\/3\//);
  assert.doesNotMatch(sitemap,/ofertas\/pagina\/(?:1|4)\//);
  assert.equal((await fs.promises.readFile(path.join(out,'ofertas/pagina/3/index.html'),'utf8')).match(/class="btn offer-link"/g).length,3);
 }finally{await fs.promises.rm(root,{recursive:true,force:true});}
});
test('Home page renders category filter chips, sort order and highlights detection',()=>{
 const cats=require('../offer-categories.js');
 assert.equal(cats.classify({title:'Tênis Adidas Duramo RC2'}),'moda');
 assert.equal(cats.classify({title:'Co\u2060mbo Sam\u2060sung Gal\u2060axy A57 5G'}),'tecnologia');
 assert.equal(cats.classify({title:'Creatina 100% Pura Growth 250g'}),'suplementos');
 assert.equal(cats.classify({title:'Air Fryer Britânia 6,5L'}),'casa');
 assert.equal(cats.isHighlight({title:'Tênis Nike',description:'MENOR PREÇO NESSE CASUAL DA NIKE\nPor R$ 199'}),true);
 assert.equal(cats.isHighlight({title:'Tênis Nike',description:'Me\u2060nor Pre\u2060co no lançamento'}),true);
 assert.equal(cats.isHighlight({title:'Tênis Nike',description:'Promoção relâmpago por R$ 199'}),false);
 const items=[
  {...offer,id:'tg-10',title:'Tênis Nike Revolution'},
  {...offer,id:'tg-11',title:'Creatina Growth 250g'},
  {...offer,id:'tg-12',title:'Monitor Asus TUF 27'}
 ];
 const map=Object.fromEntries(items.map(i=>[i.id,'/oferta/'+i.id+'/']));
 const html=render(template,{items},map,[post],new Date('2026-11-05T13:00:00Z'),1);
 assert.match(html,/data-sort="recent" class="on">Recentes<\/button><button type="button" data-sort="highlights">Destaques<\/button><button type="button" data-sort="category">Por categoria<\/button><button type="button" data-sort="price">Menor preço<\/button>/);
 assert.match(html,/data-category="moda"/);
 assert.match(html,/href="\/ofertas\/moda-e-calcados\/"/);
 assert.match(html,/href="\/ofertas\/suplementos-e-saude\/"/);
});
test('Build emits indexable static category pages with SEO metadata and includes them in sitemap',async()=>{
 const root=await fs.promises.mkdtemp(require('node:os').tmpdir()+'/category-pages-'),out=path.join(root,'out');
 try{
  await fs.promises.mkdir(path.join(root,'oferta'));await fs.promises.mkdir(path.join(root,'content'));
  await fs.promises.copyFile(path.join(__dirname,'../oferta/index.html'),path.join(root,'oferta/index.html'));
  await fs.promises.writeFile(path.join(root,'index.html'),template);await fs.promises.writeFile(path.join(root,'content/articles.json'),'[]');
  const items=[
   {...offer,id:'tg-10',title:'Tênis Nike Revolution'},
   {...offer,id:'tg-11',title:'Creatina Growth 250g'},
   {...offer,id:'tg-12',title:'Monitor Asus TUF 27'}
  ];
  const {build}=require('./build-site.cjs');await build(root,out,{items},{items},true);
  const sitemap=await fs.promises.readFile(path.join(out,'sitemap.xml'),'utf8');
  for(const slug of ['moda-e-calcados','tecnologia-e-games','casa-e-cozinha','beleza-e-cuidados','suplementos-e-saude','ferramentas-e-auto','lazer-livros-e-mercado']){
   assert.ok(sitemap.includes(`https://despencou.com/ofertas/${slug}/`));
  }
  assert.doesNotMatch(sitemap,/outras-ofertas/);
  const supHtml=await fs.promises.readFile(path.join(out,'ofertas/suplementos-e-saude/index.html'),'utf8');
  assert.match(supHtml,/<link rel="canonical" href="https:\/\/despencou.com\/ofertas\/suplementos-e-saude\/">/);
  assert.match(supHtml,/content="index,follow"/);
  assert.match(supHtml,/CollectionPage/);
  assert.match(supHtml,/BreadcrumbList/);
  assert.match(supHtml,/<h1>.*Ofertas de Suplementos e Saúde<\/h1>/);
  assert.match(supHtml,/href="\/oferta\/tg-11\/"/);
  assert.doesNotMatch(supHtml,/href="\/oferta\/tg-10\/"/);
  assert.doesNotMatch(supHtml,/href="\/oferta\/tg-12\/"/);
  assert.doesNotMatch(supHtml,/(src|href)="\.\//);
  const data=JSON.parse(supHtml.match(/<script id="home-initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.category,'suplementos');
  assert.deepEqual(data.items.map(i=>i.id),['tg-11']);
 }finally{await fs.promises.rm(root,{recursive:true,force:true});}
});
test('Home cards have clickable photo/title, highlight/coupon badges, SSR coupons and CTA after 8th item',()=>{
 const items=Array.from({length:10},(_,i)=>({
  ...offer,
  id:'tg-'+(i+1),
  title:'Produto '+(i+1),
  description:i===0?'MENOR PREÇO NESSE PRODUTO\nUse o cupom: MELI10':'Por R$ 19,90'
 }));
 const map=Object.fromEntries(items.map(i=>[i.id,'/oferta/'+i.id+'/']));
 const html=render(template,{items},map,[post],new Date('2026-11-05T13:00:00Z'),1);
 assert.match(html,/<a class="img" href="\/oferta\/tg-1\/"/);
 assert.match(html,/<a class="offer-title-link" href="\/oferta\/tg-1\/">Produto 1<\/a>/);
 assert.match(html,/🔥 Menor preço histórico/);
 assert.match(html,/🎟️ Cupom: MELI10/);
 assert.match(html,/<div class="cps" id="home-coupons">[\s\S]*home-shopee-daily/);
 assert.match(html,/<a class="logo header-brand" href="\/"/);
 assert.match(html,/<a href="\/blog\/" data-tab="blog">Blog<\/a>/);
 const eighthAt=html.indexOf('Produto 8</a>');
 const ctaAt=html.indexOf('class="feedcta"');
 const ninthAt=html.indexOf('Produto 9</a>');
 assert.ok(eighthAt>0&&ctaAt>eighthAt&&ninthAt>ctaAt);
});