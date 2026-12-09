'use strict';
const coupons=require('../coupon-parser.js'),payments=require('../payment-parser.js');
const pagination=require('../catalog-pagination.js');
const categories=require('../offer-categories.js');
const BASE='https://despencou.com';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const jsonScript=d=>JSON.stringify(d).replace(/</g,'\\u003c');
const age=(stamp,now)=>{const minutes=Math.max(0,Math.floor((now-new Date(stamp))/60000));return minutes<1?'agora':minutes<60?`há ${minutes} min`:minutes<1440?`há ${Math.floor(minutes/60)} h`:`há ${Math.floor(minutes/1440)} dia(s)`;};
function card(item,map,now){
 const url=map[item.id]||'/oferta/?id='+encodeURIComponent(item.id);
 const photo=/^\/site-images\/tg-\d+\.jpg$/.test(item.image||'')?`<img src="https://midia.despencou.com${item.image}" alt="${esc(item.title)}" loading="lazy">`:'<span>🛍️</span>';
 const payment=payments.label(item);
 return `<article class="p"><div class="img">${photo}${item.discount>0&&item.discount<100?`<span class="off">-${esc(item.discount)}%</span>`:''}<span class="st">${esc(item.store)}</span></div><h3>${esc(item.title)}</h3><div><span class="old">${item.old_price?money(item.old_price):''}</span><div class="pr">${money(item.price)}</div>${payment?`<div class="t">${esc(payment)}</div>`:''}</div><a class="btn offer-link" href="${esc(url)}">Ver oferta</a><div class="offer-card-community" data-community-offer="${esc(item.id)}"><button type="button" disabled aria-label="Curtir oferta">♡</button><a href="${esc(url)}#comentarios" aria-label="Ver comentários da oferta">💬</a></div><span class="t">${age(item.published_at,now)}</span></article>`;
}
const group='<div class="feedcta"><h3>Receba antes de acabar</h3><div>As ofertas mais quentes saem primeiro no grupo.</div><div class="cta"><a class="btn wa" href="https://entrar.despencou.com/zaphome" target="_blank" rel="noopener noreferrer">WhatsApp</a><a class="btn tg" href="https://t.me/despencou" target="_blank" rel="noopener noreferrer">Telegram</a></div></div>';
function blogCards(posts){return posts.map(p=>`<article class="post">${/^\/assets\/blog\/[a-z0-9/-]+\.(?:webp|png|svg)$/.test(p.image||'')?`<a class="blog-thumb" href="${esc(p.url)}" aria-label="${esc(p.title)}"><img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" decoding="async"></a>`:''}<div class="b"><h3><a href="${esc(p.url)}">${esc(p.title)}</a></h3><p class="t">${esc(p.description)}</p></div></article>`).join('');}
function offers(feed){return feed.items.filter(i=>i.kind==='offer'&&/^tg-\d+$/.test(i.id||'')&&typeof i.title==='string'&&coupons.safeRetailer(i.url)&&Number.isFinite(i.price)&&i.price>0&&Number.isFinite(Date.parse(i.published_at))).sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at));}
function categoryChips(all,activeCategory='all'){
 const counts=Object.fromEntries(categories.group(all).map(g=>[g.id,g.items.length]));
 const allChip=`<a class="chip${activeCategory==='all'?' on':''}" href="/" data-category="all">Todas<span class="cat-badge">(${all.length})</span></a>`;
 const items=categories.list.filter(c=>c.indexable||counts[c.id]>0).map(c=>{
  const count=counts[c.id]||0;
  const active=activeCategory===c.id?' on':'';
  if(c.indexable)return `<a class="chip${active}" href="${c.url}" data-category="${esc(c.id)}">${c.icon} ${esc(c.label)}<span class="cat-badge">(${count})</span></a>`;
  return `<button type="button" class="chip${active}" data-category="${esc(c.id)}">${c.icon} ${esc(c.label)}<span class="cat-badge">(${count})</span></button>`;
 }).join('');
 return allChip+items;
}
function groupedCards(initial,all,map,now){
 const totals=Object.fromEntries(categories.group(all).map(g=>[g.id,g.items.length]));
 const groups=categories.group(initial);
 let rendered=0,ctaPlaced=false;
 const sections=groups.map(g=>{
  const cards=g.items.map(item=>{
   let html=card(item,map,now);
   rendered++;
   if(!ctaPlaced&&rendered===4){html+=group;ctaPlaced=true;}
   return html;
  }).join('');
  const total=totals[g.id]||g.items.length;
  const titleHtml=g.indexable?`<a href="${g.url}">${g.icon} ${esc(g.label)}</a>`:`${g.icon} ${esc(g.label)}`;
  const seeAll=g.indexable
   ?`<a class="category-see-all" href="${g.url}">Ver todas →</a>`
   :(total>g.items.length?`<button type="button" class="category-see-all" data-see-category="${esc(g.id)}">Ver todas →</button>`:'');
  return `<section class="category-section" data-category-section="${esc(g.id)}"><div class="category-header"><h2>${titleHtml} <span class="cat-count">${total} oferta${total===1?'':'s'}</span></h2>${seeAll}</div><div class="category-grid">${cards}</div></section>`;
 });
 return sections.join('');
}
function render(template,feed,map,posts,now=new Date(),page=1){
 const all=offers(feed);
 if(!Number.isSafeInteger(page)||page<1||page>pagination.count(all.length))throw Error('Invalid catalog page');
 const offset=(page-1)*pagination.size,initial=all.slice(offset,offset+pagination.size);
 const grouped=page===1&&initial.length>0;
 const cards=grouped?groupedCards(initial,all,map,now):initial.map((item,n)=>card(item,map,now)+(n===3?group:'')).join('');
 const articles=posts.filter(p=>/^\/blog\/[a-z0-9-]+\/$/.test(p.url||''));
 let html=template.replace('<div class="grid" id="g1"></div>',()=>`<div class="grid${grouped?' grouped':''}" id="g1">${cards||'<p class="empty">Nenhuma oferta disponível agora. Acompanhe o grupo para receber as próximas.</p>'}</div>`)
  .replace('<div class="categories" id="category-filters" aria-label="Filtrar por categoria"><button type="button" class="chip on" data-category="all">Todas</button></div>',()=>`<div class="categories" id="category-filters" aria-label="Filtrar por categoria">${categoryChips(all,'all')}</div>`)
  .replace('Carregando ofertas do Telegram…',()=>`Ofertas registradas na última atualização · Preços e estoque podem mudar; confirme na loja.`)
  .replace(/(<div class="blog" id="home-blog">)[\s\S]*?(<\/div>\s*<\/div>\s*<\/main>)/,()=>`<div class="blog" id="home-blog">${blogCards(articles)}</div></div></main>`)
  .replace(/<div class="blog" id="blog-list">[\s\S]*?<\/div><\/section>/,()=>`<div class="blog" id="blog-list">${blogCards(articles)}</div></section>`)
  .replace('Em breve, dicas para escolher produtos e aproveitar descontos.','Dicas para escolher produtos e aproveitar descontos.')
  .replace('href="#blog">Ver blog','href="/blog/">Ver blog')
  .replace('./app.js?v=cupons-relevantes-20261104','./app.js?v=categorias-url-20261209')
  .replace('<nav id="catalog-pagination" class="catalog-pagination" aria-label="Páginas de ofertas"></nav>',()=>`<nav id="catalog-pagination" class="catalog-pagination" aria-label="Páginas de ofertas">${pagination.render(all.length,page)}</nav>`);
 const seed=JSON.stringify({items:initial,page,total:all.length,pageMap:Object.fromEntries(initial.filter(i=>map[i.id]).map(i=>[i.id,map[i.id]]))}).replace(/</g,'\\u003c');
 html=html.replace('<script src="./coupon-parser.js',()=>`<script id="home-initial-data" type="application/json">${seed}</script><script src="./coupon-parser.js`);
 if(page>1){
  html=html.replace(/<title>.*?<\/title>/,()=>`<title>Ofertas — Página ${page} | Despencou</title>`)
   .replace('<link rel="canonical" href="https://despencou.com/">',()=>`<link rel="canonical" href="https://despencou.com${pagination.url(page)}">`)
   .replace('data-sort="category" class="on"','data-sort="category"')
   .replace('data-sort="recent"','data-sort="recent" class="on"')
   .replace(/(src|href)="\.\//g,'$1="/')
   .replace(/href="#(ofertas|blog)"/g,'href="/#$1"');
 }
 return html;
}
function renderCategory(template,feed,map,posts,categoryId,now=new Date()){
 const cat=categories.byId(categoryId);
 if(!cat||!cat.indexable)throw Error('Invalid indexable category: '+categoryId);
 const all=offers(feed);
 const catOffers=all.filter(i=>categories.classify(i)===cat.id);
 const initial=catOffers.slice(0,pagination.size);
 const cards=initial.map((item,n)=>card(item,map,now)+(n===3?group:'')).join('');
 const articles=posts.filter(p=>/^\/blog\/[a-z0-9-]+\/$/.test(p.url||''));
 const schema={
  '@context':'https://schema.org',
  '@graph':[
   {'@type':'CollectionPage',name:`Ofertas de ${cat.label}`,description:cat.description,url:BASE+cat.url,isPartOf:{'@type':'WebSite',name:'Despencou',url:BASE}},
   {'@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Ofertas',item:BASE+'/'},
    {'@type':'ListItem',position:2,name:cat.label,item:BASE+cat.url}
   ]}
  ]
 };
 const seoHead=`<meta name="robots" content="index,follow"><meta property="og:title" content="${esc(cat.seoTitle)} | Despencou"><meta property="og:description" content="${esc(cat.description)}"><meta property="og:url" content="${BASE+cat.url}"><script type="application/ld+json">${jsonScript(schema)}</script>`;
 const heroInner=`<nav class="category-breadcrumb" aria-label="Navegação"><a href="/">Ofertas</a><span>/</span><span>${esc(cat.label)}</span></nav><h1>${cat.icon} Ofertas de ${esc(cat.label)}</h1><p>${esc(cat.intro)}</p><div class="cta"><a class="btn wa big" href="https://entrar.despencou.com/zaphome" target="_blank" rel="noopener">Quero entrar no grupo do WhatsApp</a></div>`;
 let html=template
  .replace(/<title>.*?<\/title>/,()=>`<title>${esc(cat.seoTitle)} | Despencou</title>`)
  .replace(/<meta name="description" content="[^"]*">/,()=>`<meta name="description" content="${esc(cat.description)}">`)
  .replace('<link rel="canonical" href="https://despencou.com/">',()=>`<link rel="canonical" href="${BASE+cat.url}">${seoHead}`)
  .replace(/<div class="hero">\s*<div>[\s\S]*?<\/div>\s*<img class="mascot"/,()=>`<div class="hero"><div>${heroInner}</div><img class="mascot"`)
  .replace('<div class="grid" id="g1"></div>',()=>`<div class="grid" id="g1">${cards||`<p class="empty">Nenhuma oferta ativa em ${esc(cat.label)} no momento. Confira outras categorias ou entre no grupo para receber as próximas.</p>`}</div>`)
  .replace('<div class="categories" id="category-filters" aria-label="Filtrar por categoria"><button type="button" class="chip on" data-category="all">Todas</button></div>',()=>`<div class="categories" id="category-filters" aria-label="Filtrar por categoria">${categoryChips(all,cat.id)}</div>`)
  .replace('Carregando ofertas do Telegram…',()=>`${catOffers.length} oferta(s) recente(s) em ${cat.label} · Preços e estoque podem mudar; confirme na loja.`)
  .replace(/(<div class="blog" id="home-blog">)[\s\S]*?(<\/div>\s*<\/div>\s*<\/main>)/,()=>`<div class="blog" id="home-blog">${blogCards(articles)}</div></div></main>`)
  .replace(/<div class="blog" id="blog-list">[\s\S]*?<\/div><\/section>/,()=>`<div class="blog" id="blog-list">${blogCards(articles)}</div></section>`)
  .replace('Em breve, dicas para escolher produtos e aproveitar descontos.','Dicas para escolher produtos e aproveitar descontos.')
  .replace('href="#blog">Ver blog','href="/blog/">Ver blog')
  .replace('./app.js?v=cupons-relevantes-20261104','./app.js?v=categorias-url-20261209')
  .replace('<button type="button" data-sort="category" class="on">Por categoria</button>','')
  .replace('data-sort="recent"','data-sort="recent" class="on"')
  .replace(/(src|href)="\.\//g,'$1="/')
  .replace(/href="#(ofertas|blog)"/g,'href="/#$1"');
 const seed=JSON.stringify({items:initial,page:1,total:catOffers.length,category:cat.id,pageMap:Object.fromEntries(initial.filter(i=>map[i.id]).map(i=>[i.id,map[i.id]]))}).replace(/</g,'\\u003c');
 html=html.replace('<script src="/coupon-parser.js',()=>`<script id="home-initial-data" type="application/json">${seed}</script><script src="/coupon-parser.js`);
 return html;
}
module.exports={render,renderCategory,offers};
