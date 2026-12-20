'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function link(value){
 if(typeof value!=='string'||/[\u0000-\u0020\u007f]/.test(value))throw Error('Invalid blog link');
 let u;try{u=new URL(value);}catch{throw Error('Invalid blog link');}
 if(u.protocol!=='https:'||u.username||u.password)throw Error('Blog links must use HTTPS without credentials');
 return esc(value);
}
function internalLink(value){
 if(typeof value!=='string'||!/^\/(?:cupons\/(?:mercado-livre\/|shopee\/|amazon\/)?(?:#todos-os-cupons)?|oferta\/tg-\d+\/)$/.test(value))throw Error('Invalid internal blog link');
 return esc(value);
}
function withCatalog(post,items,map){
 return {...post,blocks:(post.blocks||[]).map(b=>{
  if(b.type!=='related-offers')return b;
  if(b.topic!=='creatina')throw Error('Unsupported related offers topic');
  const seen=new Set();
  const matches=items.filter(i=>{
   if(!/\bcreatina\b/i.test(String(i.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''))||map[i.id]!=='/oferta/'+i.id+'/'||seen.has(i.id))return false;
   seen.add(i.id);return true;
  }).slice(0,6);
  return {...b,items:matches.map(i=>({title:i.title,price:i.price,store:i.store,url:map[i.id]}))};
 })};
}
function photo(p){
 if(!p.image)return '';
 if(!/^\/assets\/blog\/[a-z0-9/-]+\.webp$/.test(p.image))throw Error('Invalid blog product image');
 return `<figure class="blog-product-photo"><img src="${esc(p.image)}" alt="${esc(p.name)} — embalagem do produto" width="700" height="700" loading="lazy" decoding="async"></figure>`;
}
function cover(c){
 if(!c)return '';
 if(!/^\/assets\/blog\/[a-z0-9/-]+\.webp$/.test(c.src))throw Error('Invalid blog cover image');
 return `<figure class="blog-cover"><img src="${esc(c.src)}" alt="${esc(c.alt)}" width="1440" height="960" fetchpriority="high" decoding="async">${c.caption?`<figcaption>${esc(c.caption)}</figcaption>`:''}</figure>`;
}
function guideImages(images=[]){
 return images.length?`<div class="blog-guide-images">${images.map(p=>{
  if(!/^\/assets\/blog\/[a-z0-9/-]+\.(webp|png|jpg)$/.test(p.src))throw Error('Invalid guide image');
  return `<figure><a href="${esc(p.src)}" target="_blank" rel="noopener" aria-label="Ampliar: ${esc(p.alt)}"><img src="${esc(p.src)}" alt="${esc(p.alt)}" loading="lazy" decoding="async"></a><figcaption>${esc(p.caption||p.alt)}</figcaption></figure>`;
 }).join('')}</div>`:'';
}
const brl=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const DOSE_G=3;
function perDose(p){
 if(!(p.grams>0&&p.price_min>0&&p.price_max>=p.price_min))return null;
 const doses=Math.floor(p.grams/DOSE_G);
 return {doses,min:p.price_min/doses,max:p.price_max/doses};
}
function perDoseText(p){const d=perDose(p);if(!d)return '';return d.min.toFixed(2)===d.max.toFixed(2)?brl(d.min):`${brl(d.min)} a ${brl(d.max)}`;}
function comparison(b,products,hasOffers){
 const rows=products.items.map(p=>{const d=perDose(p);return `<tr><th scope=\"row\">${esc(p.name)}</th><td>${p.grams?esc(p.grams>=1000?(p.grams/1000)+' kg':p.grams+' g'):'—'}</td><td>${d?d.doses:'—'}</td><td>${esc(p.price_range)}</td><td>${esc(perDoseText(p)||'—')}</td><td>${esc(p.links.map(l=>l.label).join(', '))}</td></tr>`;}).join('');
 return `<section class=\"blog-section blog-compare\"><h2>${esc(b.title)}</h2>${b.note?`<p class=\"blog-price-note\">${esc(b.note)}</p>`:''}<div class=\"blog-table-wrap\" tabindex=\"0\" role=\"region\" aria-label=\"${esc(b.title)}\"><table class=\"blog-table\"><thead><tr><th scope=\"col\">Produto</th><th scope=\"col\">Tamanho</th><th scope=\"col\">Doses de ${DOSE_G} g</th><th scope=\"col\">Faixa de preço</th><th scope=\"col\">Custo por dose</th><th scope=\"col\">Onde comprar</th></tr></thead><tbody>${rows}</tbody></table></div>${hasOffers?'<p><a class=\"btn blog-jump\" href=\"#ofertas-creatina-hoje\">Ver ofertas de creatina de hoje ↓</a></p>':''}</section>`;
}
function faqItems(post){return (post.blocks||[]).filter(b=>b.type==='faq').flatMap(b=>b.items||[]);}
function groupLinks(post){return (post.blocks||[]).find(b=>b.type==='group');}
function articleBody(post,date){
 let body=`<article class="blog-article${post.layout==='editorial'?' editorial':''}"><header class="blog-hero"><p class="blog-kicker">${esc(post.category||'Dicas do Despencou')}</p><h1>${esc(post.title)}</h1><p class="page-meta">Por ${esc(post.author)} · ${esc(date)}</p>${cover(post.cover)}${post.paragraphs.map(s=>`<p class="blog-lead">${esc(s)}</p>`).join('')}</header>`;
 for(const [i,b] of (post.blocks||[]).entries()){
  if(b.type==='section')body+=`<section class="blog-section"><h2>${esc(b.title)}</h2>${(b.paragraphs||[]).map(s=>`<p>${esc(s)}</p>`).join('')}${b.bullets?.length?`<ul>${b.bullets.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:''}${b.source?`<p class="blog-source">Fonte: <a href="${link(b.source.url)}" target="_blank" rel="noopener noreferrer">${esc(b.source.label)}</a>.</p>`:''}</section>`;
  else if(b.type==='steps'){
   if(b.id&&!/^[a-z][a-z0-9-]*$/.test(b.id))throw Error('Invalid guide section ID');
   body+=`<section class="blog-section blog-guide"${b.id?` id="${esc(b.id)}"`:''}><h2>${esc(b.title)}</h2>${b.intro?`<p>${esc(b.intro)}</p>`:''}${b.links?.length?`<p class="blog-related-links">${b.links.map(l=>`<a href="${internalLink(l.url)}">${esc(l.label)} →</a>`).join(' · ')}</p>`:''}<ol class="blog-steps">${b.items.map(p=>`<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>${guideImages(p.images)}</li>`).join('')}</ol>${b.source?`<p class="blog-source">Texto adaptado e imagens: <a href="${link(b.source.url)}" target="_blank" rel="noopener noreferrer">${esc(b.source.label)}</a>. Telas ilustrativas; ofertas e condições das imagens não são uma promoção vigente.</p>`:''}</section>`;
  }
  else if(b.type==='comparison'){
   const prod=(post.blocks||[]).find(x=>x.type==='products');
   if(!prod)throw Error('Comparison needs a products block');
   body+=comparison(b,prod,(post.blocks||[]).some(x=>x.type==='related-offers'&&x.items?.length));
  }
  else if(b.type==='faq')body+=`<section class="blog-section blog-faq"><h2>${esc(b.title)}</h2>${b.items.map(q=>`<details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join('')}</section>`;
  else if(b.type==='callout')body+=`<aside class="blog-section blog-callout" role="note"><h2>${esc(b.title)}</h2>${(b.paragraphs||[]).map(t=>`<p>${esc(t)}</p>`).join('')}</aside>`;
  else if(b.type==='products'){
   body+=`<section class="blog-section blog-selection"><h2>${esc(b.title)}</h2>${b.note?`<p class="blog-price-note">${esc(b.note)}</p>`:''}<div class="blog-products">`;
   for(const [n,p] of b.items.entries())body+=`<section class="blog-product" aria-labelledby="product-${i}-${n}"><div class="blog-number" aria-hidden="true">${n+1}</div><div class="blog-product-content"><h3 id="product-${i}-${n}">${esc(p.name)}</h3><div class="blog-product-layout">${photo(p)}<div class="blog-product-details">${p.badge?`<p class=\"blog-badge\">${esc(p.badge)}</p>`:''}${p.description?`<p>${esc(p.description)}</p>`:''}${p.pros?.length||p.cons?.length?`<ul class=\"blog-proscons\">${(p.pros||[]).map(t=>`<li class=\"pro\"><span aria-hidden=\"true\">✓</span> ${esc(t)}</li>`).join('')}${(p.cons||[]).map(t=>`<li class=\"con\"><span aria-hidden=\"true\">–</span> ${esc(t)}</li>`).join('')}</ul>`:''}${p.source&&post.layout!=='editorial'?`<p class="blog-source"><a href="${link(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc(p.source.label)}</a></p>`:''}<p class="blog-price"><span>Preço de referência</span><strong>${esc(p.price_range)}</strong>${perDoseText(p)?`<small>Cerca de ${esc(perDoseText(p))} por dose de ${DOSE_G} g</small>`:''}</p><div class="blog-store-links" aria-label="Onde comprar ${esc(p.name)}">${p.links.map(l=>`<a class="btn blog-shop" href="${link(l.url)}" target="_blank" rel="sponsored noopener noreferrer">${esc(l.label)} <span aria-hidden="true">↗</span></a>`).join('')}</div></div></div></div></section>`;
   body+='</div>';
   if(post.layout==='editorial'&&b.items.some(p=>p.source))body+=`<details class="blog-references"><summary>Fontes das informações dos produtos</summary><ul>${b.items.filter(p=>p.source).map(p=>`<li><a href="${link(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc(p.source.label)}</a></li>`).join('')}</ul></details>`;
   body+='</section>';

  }else if(b.type==='related-offers'){
   if(b.items?.length)body+=`<section class="blog-section blog-related-offers" id="ofertas-creatina-hoje"><h2>${esc(b.title)}</h2><p>Veja as publicações recentes e confira os detalhes de cada oferta.</p><ul>${b.items.map(p=>`<li><a href="${internalLink(p.url)}">${esc(p.title)}</a><span>${esc(p.store)} · ${esc(new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(p.price))} na publicação</span></li>`).join('')}</ul></section>`;
  }else if(b.type==='group')body+=`<aside class="blog-group"><p class="blog-kicker">Ofertas + cupons</p><h2>${esc(b.title)}</h2><p>${esc(b.text)}</p><div class="cta"><a class="btn wa big" href="${link(b.whatsapp)}" target="_blank" rel="noopener noreferrer">Entrar no WhatsApp</a><a class="btn tg big" href="${link(b.telegram)}" target="_blank" rel="noopener noreferrer">Entrar no Telegram</a></div><small>${esc(b.caption||"Participação gratuita")}</small></aside>`;
  else throw Error('Unsupported blog block: '+b.type);
 }
 return body+'<p class="blog-disclosure">Ao comprar pelos links deste artigo, podemos receber uma comissão, sem custo extra para você.</p><a class="blog-back" href="/blog/">← Ver todos os artigos</a></article>';
}
module.exports={articleBody,groupLinks,faqItems,perDose,link,internalLink,withCatalog};
