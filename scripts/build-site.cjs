'use strict';
// Build permanent HTML from the public archive; never reads bot credentials.
const fs=require('node:fs/promises'),path=require('node:path');
const coupons=require('../coupon-parser.js');
const payments=require('../payment-parser.js');
const blog=require('./blog-render.cjs');
const couponPages=require('./coupon-render.cjs');
const home=require('./home-render.cjs');
const pagination=require('../catalog-pagination.js');
const categories=require('../offer-categories.js');
const related=require('./related-offers.cjs');
const BASE='https://despencou.com',API='https://midia.despencou.com';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const date=s=>new Date(s).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const jsonScript=d=>JSON.stringify(d).replace(/</g,'\\u003c');
const arg=(key,def)=>{const n=process.argv.indexOf(key);return n<0?def:process.argv[n+1];};
async function source(file,url){if(file)return JSON.parse(await fs.readFile(file,'utf8'));const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Public feed unavailable: '+r.status);return r.json();}
function offerBody(item,hasRelated=false){
 const age = Date.now() - Date.parse(item.published_at);
 const recent = age >= 0 && age < 24 * 60 * 60 * 1000;
 const coupon=coupons.parse(item),ended=!!item.ended,payment=payments.label(item);
 const photo=/^\/site-images\/tg-\d+\.jpg$/.test(item.image||'')?`<img src="${API+item.image}" alt="${esc(item.title)}">`:'<span>🛍️</span>';
 let box='';
 if(coupon.hasCoupon){box=`<section class="offer-coupons" aria-label="Cupons e instruções"><h2>${ended?'Cupom da publicação (confira a validade)':'Cupom da oferta'}</h2>`;
 for(const code of coupon.codes)box+=`<div class="offer-coupon-code"><strong>${esc(code)}</strong><button type="button" data-copy-coupon="${esc(code)}">Copiar cupom</button></div>`;
 for(const text of coupon.instructions)box+=`<p class="offer-coupon-instruction">${esc(text)}</p>`;
 if(coupon.redeemUrl)box+=`<a class="btn redeem-coupon" href="${esc(coupon.redeemUrl)}" target="_blank" rel="sponsored noopener noreferrer">Resgatar cupom</a>`;
 box+='</section>';}
 return `<article class="offer-detail-card"><h1>${esc(item.title)}</h1>${ended?'<p class="offer-state ended">Oferta encerrada</p>':recent?`<p class="offer-state" data-published-at="${esc(item.published_at)}">Oferta publicada recentemente</p>`:''}${ended&&hasRelated?'<p><a class="offer-recent-link related-jump" href="#ofertas-relacionadas">Ver alternativas recentes ↓</a></p>':''}${ended?'<p class="muted">Esta oferta saiu do catálogo recente. Mantivemos os detalhes como histórico; o preço e o cupom abaixo podem não estar mais disponíveis. Confira a situação atual na loja.</p>':''}<div class="offer-detail-photo">${photo}</div>${box}<a class="btn wa offer-store-button" href="${esc(coupon.productUrl)}" target="_blank" rel="sponsored noopener noreferrer">${ended?'Ver produto na loja':'Ir à loja'}</a><div class="offer-detail-prices"><span class="muted">Preço da publicação</span>${item.old_price?`<span class="old">${money(item.old_price)}</span>`:''}<strong class="offer-detail-price">${money(item.price)}</strong>${payment?`<span class="muted">${esc(payment)}</span>`:''}</div><p class="offer-detail-store">Loja: ${esc(item.store)}</p><p class="muted">Publicado em ${date(item.published_at)}. Preços, estoque e cupons podem mudar. Confira as condições na loja antes de comprar.</p><a class="offer-recent-link" href="/">Ver ofertas recentes</a></article>`;
}
function shell(template,title,description,url,body,extra='',index=true){
 return template.replace(/<title>.*?<\/title>/,`<title>${esc(title)} | Despencou</title>`)
 .replace(/<meta name="description" content="[^"]*">/,`<meta name="description" content="${esc(description)}">`)
 .replace(/<meta name="robots" content="[^"]*">/,`<meta name="robots" content="${index?'index,follow':'noindex,follow'}">`)
 .replace('</head>',`<link rel="canonical" href="${BASE+url}"><meta property="og:title" content="${esc(title)}"><meta property="og:url" content="${BASE+url}">${extra}</head>`)
 .replace(/<div id="offer-detail"[^>]*>[\s\S]*?<\/div><\/main>/,`<div id="offer-detail">${body}</div></main>`)
 .replace('portal-principal-20261014','arquivo-seo-20261014');
}
async function build(root,output,archive,feed,generatedOnly=false){
 if(!Array.isArray(archive.items)||!Array.isArray(feed.items))throw Error('Invalid feed; keep last deployment');
 await fs.mkdir(output,{recursive:true});
 if(!generatedOnly){for(const name of await fs.readdir(root)){
   if(['.git','.github','scripts','content','_site'].includes(name)||path.join(root,name)===output)continue;
   await fs.cp(path.join(root,name),path.join(output,name),{recursive:true});
 }}
 const template=await fs.readFile(path.join(root,'oferta/index.html'),'utf8');
 const links=['/','/sobre/','/faq/','/contato/','/privacidade/','/termos/'];
 const map={};
 for(const i of archive.items){
  if(i.kind==='offer'&&/^tg-\d+$/.test(i.id||'')&&i.title&&Number.isFinite(i.price)&&i.price>0&&coupons.safeRetailer(i.url)&&Number.isFinite(Date.parse(i.published_at)))map[i.id]='/oferta/'+i.id+'/';
 }
 const catalog=related.index(feed.items,map);
 const active=new Set(feed.items.filter(i=>i.kind==='offer').map(i=>i.id));
 async function write(file,text){const dest=path.join(output,file);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,text);}
 for(const original of archive.items){
  if(original.kind!=='offer'||!/^tg-\d+$/.test(original.id)||!original.title||!Number.isFinite(original.price)||original.price<=0||!coupons.safeRetailer(original.url)||isNaN(new Date(original.published_at)))continue;
  const item={...original,ended:!active.has(original.id)},url='/oferta/'+item.id+'/';map[item.id]=url;if(!item.ended)links.push(url);
  const desc=`${item.title} na ${item.store}. Preço registrado: ${money(item.price)}. ${item.ended?'Oferta encerrada; consulte a loja.':'Confira o produto e os cupons da publicação.'}`;
  const schema={'@context':'https://schema.org','@type':'WebPage',name:item.title,url:BASE+url,description:desc,datePublished:item.published_at};
  const suggestions=related.select(item,catalog);
  let html=shell(template,item.title,desc,url,offerBody(item,suggestions.length>0)+related.render(item,suggestions),`<script type="application/ld+json">${jsonScript(schema)}</script>`,!item.ended);
  html=html.replace('<div id="offer-detail">',`<div id="offer-detail" data-offer-id="${item.id}">`);
  await write('oferta/'+item.id+'/index.html',html);
 }
 await write('site-page-map.json',JSON.stringify(map));
 const posts=JSON.parse(await fs.readFile(path.join(root,'content/articles.json'),'utf8'));
 const published=posts.filter(p=>p.published===true&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug||'')&&p.title&&p.description&&p.author&&!isNaN(new Date(p.published_at))&&new Date(p.published_at)<=new Date()&&Array.isArray(p.paragraphs)&&p.paragraphs.length&&p.paragraphs.every(s=>typeof s==='string'&&s.trim()));
 const blogLinks=[];
 for(const p of published){const url='/blog/'+p.slug+'/';links.push(url);blogLinks.push({title:p.title,description:p.description,url,image:p.thumbnail||p.cover?.src||null});
  const body=blog.articleBody(blog.withCatalog(p,home.offers(feed),map),date(p.published_at));
  const schema={'@context':'https://schema.org','@type':'BlogPosting',...(p.cover?{image:[BASE+p.cover.src]}:{}),headline:p.title,description:p.description,datePublished:p.published_at,...(p.updated_at?{dateModified:p.updated_at}:{}),author:{'@type':p.author_type==='Organization'?'Organization':'Person',name:p.author},publisher:{'@type':'Organization',name:'Despencou',url:BASE},mainEntityOfPage:BASE+url};
  let html=shell(template,p.seo_title||p.title,p.description,url,body,`<link rel="stylesheet" href="/blog.css?v=creatina-20261220">${p.cover?`<meta property="og:image" content="${BASE+esc(p.cover.src)}">`:''}<script type="application/ld+json">${jsonScript(schema)}</script>${blog.faqItems(p).length?`<script type="application/ld+json">${jsonScript({'@context':'https://schema.org','@type':'FAQPage',mainEntity:blog.faqItems(p).map(q=>({'@type':'Question',name:q.q,acceptedAnswer:{'@type':'Answer',text:q.a}}))})}</script>`:''}`).replace(/<script src="\/(?:oferta|coupon-parser|payment-parser|offer-community).js[^>]*><\/script>/g,'').replace('<span>Detalhes da oferta</span>','<a href="/blog/">Blog</a>').replace('class="offer-detail-page"','class="offer-detail-page blog-page"').replace('<a href="/blog/" data-tab="blog">','<a class="on" href="/blog/" data-tab="blog" aria-current="page">');
  if(p.seo_title)html=html.replace(/<title>.*?<\/title>/,()=>`<title>${esc(p.seo_title)}</title>`);
  const group=blog.groupLinks(p);
  if(group){html=html.replaceAll('href="https://entrar.despencou.com/zaphome"',()=>`href="${blog.link(group.whatsapp)}"`).replaceAll('href="https://t.me/despencou"',()=>`href="${blog.link(group.telegram)}"`);}
  await write('blog/'+p.slug+'/index.html',html);
 }
 const blogBody=`<section class="institution-page blog-index-page"><h1>Dicas do blog</h1>${published.length?`<div class="blog-index-grid">${blogLinks.map(p=>`<article class="blog-index-card">${/^\/assets\/blog\/[a-z0-9/-]+\.(?:webp|png|jpg|svg)$/.test(p.image||'')?`<a class="blog-index-thumb" href="${p.url}" aria-label="${esc(p.title)}"><img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" decoding="async"></a>`:''}<div class="blog-index-body"><h2><a href="${p.url}">${esc(p.title)}</a></h2><p>${esc(p.description)}</p></div></article>`).join('')}</div>`:'<p>Em breve, dicas para escolher produtos e aproveitar descontos. Os artigos aparecerão aqui quando estiverem prontos.</p>'}</section>`;
 await write('blog/index.html',shell(template,'Dicas do blog','Dicas e guias de produtos do Despencou.','/blog/',blogBody,'<link rel="stylesheet" href="/blog.css?v=blog-index-20261221">',!!published.length).replace(/<script src="\/oferta.js[^>]*><\/script>/,'').replace('<span>Detalhes da oferta</span>','<span>Blog</span>').replace('<a href="/blog/" data-tab="blog">','<a class="on" href="/blog/" data-tab="blog" aria-current="page">'));
 if(published.length)links.push('/blog/');
 await write('blog-posts.json',JSON.stringify(blogLinks));
 try{
  const homeTemplate=await fs.readFile(path.join(root,'index.html'),'utf8');
  await write('index.html',home.render(homeTemplate,feed,map,blogLinks));
  for(let page=2;page<=pagination.count(home.offers(feed).length);page++){
   const url=pagination.url(page);await write(url.slice(1)+'index.html',home.render(homeTemplate,feed,map,blogLinks,new Date(),page));links.push(url);
  }
  for(const cat of categories.indexable){
   await write(cat.url.slice(1)+'index.html',home.renderCategory(homeTemplate,feed,map,blogLinks,cat.id));
   links.push(cat.url);
  }
 }catch(error){if(error.code!=='ENOENT')throw error;}
 for(const store of ['', 'Mercado Livre','Shopee','Amazon']){
  const page=couponPages.render(template,feed,store);
  await write(page.url.slice(1)+'index.html',page.html);links.push(page.url);
 }
 await write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${links.map(url=>`<url><loc>${BASE+url}</loc></url>`).join('')}</urlset>\n`);
 await write('robots.txt','User-agent: *\nAllow: /\n\nSitemap: https://despencou.com/sitemap.xml\n');
 await write('.nojekyll','');
 console.log(`Generated ${Object.keys(map).length} product pages and ${published.length} published articles.`);
 return {map,links};
}
module.exports={build,offerBody};
if(require.main===module)(async()=>{const root=path.resolve(__dirname,'..'),out=path.resolve(arg('--output',path.join(root,'_site')));await build(root,out,await source(arg('--archive',null),API+'/site-offers'),await source(arg('--feed',null),API+'/site-feed'),process.argv.includes('--generated-only'));})().catch(e=>{console.error(e.message);process.exit(1);});