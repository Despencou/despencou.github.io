const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {build,offerBody}=require('./build-site.cjs');
require('./payment-parser.test.cjs');
require('./ml-coupon-tabs.test.cjs');
require('./coupon-pages.test.cjs');
require('./home-render.test.cjs');
require('./related-offers.test.cjs');
const blog=require('./blog-render.cjs');
test('Blog renderer keeps editorial text escaped and rejects unsafe link protocols',()=>{
 const post={title:'Guia <teste>',author:'Equipe',paragraphs:['<script>alert(1)</script>'],blocks:[{type:'section',title:'Resumo',source:{label:'Fonte',url:'javascript:alert(1)'}}]};
 assert.throws(()=>blog.articleBody(post,'16/10/2026'),/HTTPS/);
 for(const url of ['https://user:pass@example.com','https://example.com/\nfoo','data:text/html,x'])assert.throws(()=>blog.link(url));
 post.blocks=[];
 const html=blog.articleBody(post,'16/10/2026');assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
});
test('Creatine article publishes five products, selected store links and article-specific group links',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'despencou-blog-')),out=path.join(root,'output');
 try{
  await fs.mkdir(path.join(root,'oferta'));await fs.mkdir(path.join(root,'content'));
  await fs.copyFile(path.join(__dirname,'../oferta/index.html'),path.join(root,'oferta/index.html'));
  const articles=JSON.parse(await fs.readFile(path.join(__dirname,'../content/articles.json'),'utf8'));
  const post=articles.find(p=>p.slug==='melhores-creatinas-2026');assert.ok(post);
  await fs.writeFile(path.join(root,'content/articles.json'),JSON.stringify([post]));
  await build(root,out,{items:[]},{items:[]},true);
  const url='/blog/melhores-creatinas-2026/',html=await fs.readFile(path.join(out,url,'index.html'),'utf8');
  const products=post.blocks.find(b=>b.type==='products').items;
  assert.equal(products.length,5);assert.equal((html.match(/class="blog-product"/g)||[]).length,5);
  assert.equal(products.flatMap(p=>p.links).length,12);
  assert.deepEqual(products.filter(p=>p.links.some(l=>l.label==='Mercado Livre')).map(p=>p.name),['Creatina 100% Pura 250 g Growth','Creatina 100% Pura Dark Lab 1 kg','Creatina Soldiers Nutrition em pó 1 kg']);
  for(const p of products){assert.ok(html.includes(p.price_range));for(const l of p.links)assert.ok(html.includes('href="'+l.url+'" target="_blank" rel="sponsored noopener noreferrer"'));}
  assert.equal((html.match(/class="blog-product-photo"/g)||[]).length,5);
  assert.match(html,/class="blog-cover"/);assert.match(html,/fetchpriority="high"/);
  assert.match(html,/capa-preparo-creatina.webp/);assert.match(html,/og:image/);
  const coverAt=html.indexOf('class="blog-cover"'),introAt=html.indexOf('class="blog-lead"'),listAt=html.indexOf('class="blog-section blog-selection"'),useAt=html.indexOf('<h2>Como usar</h2>'),groupAt=html.indexOf('class="blog-group"');
  assert.ok(coverAt<introAt&&introAt<listAt&&listAt<useAt&&useAt<groupAt);
  assert.doesNotMatch(html,/<h2>Para que serve a creatina/);
  assert.ok(products.every(p=>p.badge&&p.grams>0));
  assert.match(html,/class="blog-table"/);assert.match(html,/Cerca de R\$\s0,15 a R\$\s0,24 por dose/);
  assert.match(html,/<h2>Como escolher uma boa creatina<\/h2>/);assert.match(html,/class="blog-section blog-faq"/);assert.match(html,/"@type":"FAQPage"/);assert.match(html,/class="blog-section blog-callout"/);
  assert.match(html,/<title>Melhores creatinas de 2026: comparativo com preço por dose<\/title>/);
  assert.doesNotMatch(html,/Antes de comprar, confira estes detalhes|Participação gratuita\. Preços e disponibilidade podem mudar/);
  assert.match(html,/<small>Participação gratuita<\/small>/);
  assert.match(html,/de outros produtos com cupons para economizar ainda mais/);
  assert.match(html,/content="index,follow"/);assert.match(html,/BlogPosting/);assert.match(html,/"@type":"Organization","name":"Equipe Despencou"/);
  assert.match(html,/href="\/blog\.css\?v=creatina-20261220"/);assert.doesNotMatch(html,/src="\/(oferta|coupon-parser|payment-parser).js/);
  assert.doesNotMatch(html,/zaphome|https:\/\/t.me\/despencou"|Carregando oferta/);
  assert.equal((html.match(/href="https:\/\/entrar.despencou.com\/blogcreatina"/g)||[]).length,3);
  assert.equal((html.match(/href="https:\/\/t.me\/\+YdlsNvv9AbBjZTgx"/g)||[]).length,4);
  assert.match(html,/portal-tracker.js/);assert.ok(html.includes('https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-Consumer/'));
  assert.ok((await fs.readFile(path.join(out,'sitemap.xml'),'utf8')).includes('https://despencou.com'+url));
  assert.ok((await fs.readFile(path.join(out,'blog-posts.json'),'utf8')).includes(url));
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('Static product HTML includes only payment terms present in the post',()=>{
 const item={title:'Produto',price:187.34,store:'Mercado Livre',url:'https://meli.la/a',published_at:'2026-10-14',description:'por 187,34 em 6x sem juros'};
 assert.match(offerBody(item),/Em 6x sem juros/);
 assert.match(offerBody({...item,description:'por 187,34 no Pix'}),/No Pix/);
 assert.doesNotMatch(offerBody({...item,description:'por 187,34'}),/Em 6x|No Pix/);
});
test('Permanent HTML preserves ended offers, safe coupons, and excludes draft blog and test routes',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'despencou-seo-')),out=path.join(root,'output');
 try{
  await fs.mkdir(path.join(root,'oferta'));await fs.mkdir(path.join(root,'content'));
  await fs.copyFile(path.join(__dirname,'../oferta/index.html'),path.join(root,'oferta/index.html'));
  await fs.writeFile(path.join(root,'content/articles.json'),JSON.stringify([{published:false,slug:'rascunho',title:'Draft',paragraphs:['Not ready']} ]));
  const ended={id:'tg-1',kind:'offer',title:'Produto <teste>',price:10,store:'Amazon',url:'https://amzn.to/a',description:'Use o cupom: VALEMAIS',published_at:'2020-01-01T00:00:00+00:00',image:'/site-images/tg-1.jpg'};
  const active={...ended,id:'tg-2',title:'Ativo'},bad={...ended,id:'tg-3',url:'https://amazon.com.br.evil.test/a'};
  const result=await build(root,out,{items:[ended,active,bad]},{items:[active]},false);
  const html=await fs.readFile(path.join(out,'oferta/tg-1/index.html'),'utf8');
  assert.match(html,/Oferta encerrada/);assert.match(html,/VALEMAIS/);assert.match(html,/Preço da publicação/);assert.match(html,/Produto &lt;teste&gt;/);assert.match(html,/content="noindex,follow"/);assert.match(html,/https:\/\/despencou.com\/oferta\/tg-1\//);assert.doesNotMatch(html,/@type":"Offer"|Condições da publicação/);
  const activeHtml=await fs.readFile(path.join(out,'oferta/tg-2/index.html'),'utf8');
  assert.match(activeHtml,/content="index,follow"/);
  assert.equal(result.map['tg-3'],undefined);
  const sitemap=await fs.readFile(path.join(out,'sitemap.xml'),'utf8');assert.doesNotMatch(sitemap,/\/oferta\/tg-1\//);assert.match(sitemap,/\/oferta\/tg-2\//);assert.doesNotMatch(sitemap,/\/teste\/|rascunho|\/blog\//);
  for(const slug of ['', 'mercado-livre/','shopee/','amazon/']){assert.ok(sitemap.includes('https://despencou.com/cupons/'+slug));assert.match(await fs.readFile(path.join(out,'cupons',slug,'index.html'),'utf8'),/content="index,follow"/);}
  assert.match(await fs.readFile(path.join(out,'blog/index.html'),'utf8'),/noindex,follow/);
  assert.match(await fs.readFile(path.join(out,'blog/index.html'),'utf8'),/<a class="on" href="\/blog\/" data-tab="blog" aria-current="page">Blog<\/a>/);
  await fs.writeFile(path.join(root,'content/articles.json'),JSON.stringify([{published:true,slug:'guia-pronto',title:'Guia',description:'Dicas',author:'Despencou',published_at:'2026-10-14',paragraphs:['Artigo revisado.']} ]));
  await build(root,out,{items:[ended]},{items:[]},true);
  assert.match(await fs.readFile(path.join(out,'sitemap.xml'),'utf8'),/\/blog\/guia-pronto\//);
  const articleHtml=await fs.readFile(path.join(out,'blog/guia-pronto/index.html'),'utf8');
  assert.match(articleHtml,/Artigo revisado\.|BlogPosting/);
  assert.match(articleHtml,/<a class="on" href="\/blog\/" data-tab="blog" aria-current="page">Blog<\/a>/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('Product-page instruction and Shopee redemption URL stay distinct from product URL',()=>{
 const item={title:'Produto',price:10,store:'Shopee',published_at:'2026-10-14',url:'https://s.shopee.com.br/produto',description:'Resgate o cupom\nhttps://s.shopee.com.br/cupom\nhttps://s.shopee.com.br/produto'};
 const html=offerBody(item);assert.match(html,/Resgatar cupom/);assert.match(html,/href="https:\/\/s.shopee.com.br\/cupom"/);assert.match(html,/href="https:\/\/s.shopee.com.br\/produto"/);
 const instruction=offerBody({...item,store:'Amazon',url:'https://amzn.to/a',description:'🎟️Resgate o cupom na página do produto (próximo ao preço), desconto na finalização.'});
 assert.match(instruction,/próximo ao preço/);assert.doesNotMatch(instruction,/data-copy-coupon/);
});




test('Coupon guide keeps two checkout screenshots in step four and escapes guide text',async()=>{
 const {articleBody}=require('./blog-render.cjs');
 const articles=JSON.parse(await fs.readFile(path.join(__dirname,'../content/articles.json'),'utf8'));
 const p=articles.find(p=>p.slug==='como-usar-cupons-shopee-mercado-livre');
 const ml=p.blocks.find(b=>b.type==='steps'&&b.title.includes('Mercado Livre'));
 assert.equal(ml.items.length,5);assert.match(ml.items[0].title,/Copie o cupom/);
 assert.equal(ml.items[3].images.length,2);
 const html=articleBody(p,'02/11/2026');assert.match(html,/mercado-livre-pagamento-seta.jpg/);
 assert.equal((html.match(/class="blog-guide-images"/g)||[]).length,6);
 const fake={...p,blocks:[{type:'steps',title:'<script>',items:[{title:'<img>',text:'<script>',images:[]}]}]};
 assert.doesNotMatch(articleBody(fake,'hoje'),/<script>/);
 fake.blocks[0].items[0].images=[{src:'https://example.com/private.png',alt:'x'}];
 assert.throws(()=>articleBody(fake,'hoje'),/Invalid guide image/);
});

test('Guides and store coupons link to the correct sections; related creatine offers use only the current catalog',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'despencou-internal-links-')),out=path.join(root,'out');
 try{
  await fs.mkdir(path.join(root,'oferta'));await fs.mkdir(path.join(root,'content'));
  await fs.copyFile(path.join(__dirname,'../oferta/index.html'),path.join(root,'oferta/index.html'));
  await fs.copyFile(path.join(__dirname,'../content/articles.json'),path.join(root,'content/articles.json'));
  const active={id:'tg-991',kind:'offer',title:'Creatina Dux 300g',price:50,store:'Amazon',url:'https://amzn.to/creatina',published_at:'2026-11-05T12:00:00Z'};
  const ended={...active,id:'tg-992',title:'Creatina encerrada'},other={...active,id:'tg-993',title:'Whey 1kg'};
  await build(root,out,{items:[active,ended,other]},{items:[active,other]},true);
  const read=p=>fs.readFile(path.join(out,p,'index.html'),'utf8');
  const guide=await read('blog/como-usar-cupons-shopee-mercado-livre');
  for(const slug of ['mercado-livre','shopee']){
   assert.ok(guide.includes('id="'+slug+'"'));
   assert.ok(guide.includes('href="/cupons/'+slug+'/#todos-os-cupons"'));
   assert.ok((await read('cupons/'+slug)).includes('href="/blog/como-usar-cupons-shopee-mercado-livre/#'+slug+'"'));
  }
  const creatine=await read('blog/melhores-creatinas-2026');
  assert.match(creatine,/class="blog-section blog-related-offers/);
  assert.ok(creatine.includes('href="/oferta/tg-991/"'));
  assert.ok(!creatine.includes('href="/oferta/tg-992/"'));
  assert.ok(!creatine.includes('href="/oferta/tg-993/"'));
  assert.ok(creatine.includes('entrar.despencou.com/blogcreatina'));
  assert.equal((creatine.match(/class="btn blog-shop"/g)||[]).length,12);
  const post={paragraphs:[],blocks:[{type:'related-offers',topic:'creatina',title:'Recentes'}]};
  assert.doesNotMatch(blog.articleBody(blog.withCatalog(post,[],{}),''),/blog-related-offers/);
  for(const bad of ['//evil.test/','javascript:alert(1)','/oferta/../perfil/','https://evil.test/'])assert.throws(()=>blog.internalLink(bad));
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test('Ended product HTML links to current related products, including later archive rows',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'despencou-related-')),out=path.join(root,'output');
 try{
  await fs.mkdir(path.join(root,'oferta'));await fs.mkdir(path.join(root,'content'));
  await fs.copyFile(path.join(__dirname,'../oferta/index.html'),path.join(root,'oferta/index.html'));
  await fs.writeFile(path.join(root,'content/articles.json'),'[]');
  const original={id:'tg-1',kind:'offer',title:'Creatina Growth 250g',price:40,store:'Amazon',url:'https://amzn.to/a',published_at:'2020-01-01T00:00:00Z'};
  const active={...original,id:'tg-2',title:'Creatina Dux 300g',published_at:'2026-11-05T12:00:00Z'},unrelated={...active,id:'tg-3',title:'Monitor Gamer Samsung 27'};
  await build(root,out,{items:[original,active,unrelated]},{items:[active,unrelated]},true);
  const ended=await fs.readFile(path.join(out,'oferta/tg-1/index.html'),'utf8');
  assert.match(ended,/Alternativas para esta oferta encerrada/);assert.match(ended,/href="#ofertas-relacionadas"/);
  assert.match(ended,/href="\/oferta\/tg-2\/"/);assert.doesNotMatch(ended,/href="\/oferta\/tg-3\/"/);
  assert.match(ended,/content="noindex,follow"/);assert.match(ended,/href="https:\/\/despencou.com\/oferta\/tg-1\/"/);
  const other=await fs.readFile(path.join(out,'oferta/tg-3/index.html'),'utf8');assert.doesNotMatch(other,/class="related-offers"/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});