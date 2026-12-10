'use strict';
(function(root){
  const ML=typeof module!=='undefined'&&module.exports?require('./ml-coupon-tabs.js'):root.DespencouMLCoupons;
  const coupons=typeof module!=='undefined'&&module.exports?require('./coupon-parser.js'):root.DespencouCoupons;
  const stores=[
    ['Mercado Livre','mercado-livre','/mercadolivre.png'],
    ['Shopee','shopee','/shopee.png'],
    ['Amazon','amazon','/amazon.png']
  ];
  const storeIcons=Object.fromEntries(stores.map(([name,,icon])=>[name,icon]));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
  const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.split('-').reverse().join('/'):'';
  function storeIcon(name,size=18){
    const src=storeIcons[name];
    return src?`<img class="store-icon" src="${src}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`:'';
  }
  function valid(items,today=ML.day()){
    return items.filter(i=>i&&i.kind==='coupon'&&stores.some(([name])=>name===i.store)&&typeof i.title==='string'&&coupons.safeRetailer(i.url)&&Number.isFinite(Date.parse(i.published_at))&&!ML.removed(i)&&(!i.valid_until||i.valid_until>=today)&&(!i.valid_from||i.valid_from<=today));
  }
  function select(items,store,tab='today',order='recent',today=ML.day()){
    const filtered=ML.storeSection(valid(items,today),store,tab,today);
    return ML.order(filtered,store==='Mercado Livre'&&tab==='all'?order:'recent');
  }
  function code(item){return /^[A-Za-z0-9_-]{2,40}$/.test(item.code||'')?item.code:(item.store==='Shopee'?item.title.match(/[-–:]\s*((?=[A-Z0-9_-]*[A-Z])[A-Z0-9][A-Z0-9_-]{3,29})\s*$/)?.[1]||'':'');}
  function cleanTitle(item,coupon){
    if(ML.imported(item))return ML.categoryLabel(item);
    let title=String(item.title||'').trim();
    if(coupon){
      const escaped=coupon.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const stripped=title.replace(new RegExp(`\\s*[-–:]\\s*${escaped}\\s*$`,'i'),'').trim();
      if(stripped)title=stripped;
    }
    return title;
  }
  function matchesQuery(item,query){
    if(!query)return true;
    const q=norm(query).trim();
    if(!q)return true;
    const haystack=norm([item.store,item.title,item.category,code(item),item.min_purchase,item.max_discount].filter(Boolean).join(' '));
    return haystack.includes(q);
  }
  function card(item,today=ML.day()){
    const imported=ML.imported(item),value=item.title.match(/\d+\s*%|R\$\s*[\d.,]+/),coupon=code(item);
    const destination=item.store==='Mercado Livre'?ML.destination:item.url;
    const pills=[];
    if(imported){
      if(Number.isFinite(item.min_purchase)&&item.min_purchase>0)pills.push('Compra mínima: '+money(item.min_purchase));
      if(Number.isFinite(item.max_discount)&&item.max_discount>0)pills.push('Desconto máximo: '+money(item.max_discount));
      if(date(item.valid_until))pills.push('Válido até '+date(item.valid_until));
    }else pills.push(['Mercado Livre','Shopee','Amazon'].includes(item.store)?ML.publicationLabel(item.published_at,today):'Publicado em '+date(ML.day(item.published_at)));
    const offers=coupon?'/?'+new URLSearchParams({cupom:coupons.normalizeCode(coupon),loja:item.store})+'#ofertas':'';
    const termsHtml=pills.length?`<div class="coupon-terms">${pills.map(t=>`<span class="coupon-term">${esc(t)}</span>`).join('')}</div>`:'';
    const codeRow=coupon
      ?`<div class="coupon-code-row"><span class="coupon-value">${esc(coupon)}</span><button type="button" class="coupon-copy-only" data-copy-only="${esc(coupon)}" aria-label="Copiar código ${esc(coupon)}">📋 Copiar</button></div>`
      :`<span class="coupon-value">${esc(imported?'Sem código · confira na loja':'Cupom no link')}</span>`;
    return `<article class="cp"><b>${esc(value?.[0]||'Cupom')}</b><div><strong class="coupon-store-label">${storeIcon(item.store,16)}${esc(item.store)}</strong><p class="coupon-title">${esc(cleanTitle(item,coupon))}</p>${termsHtml}${item.store==='Amazon'?'':`<small>${imported?'Pode esgotar antes da validade. Confira as condições na loja.':'🔥 Acaba rápido'}</small>`}<div class="code">${codeRow}<a class="coupon-combined" href="${esc(destination)}" target="_blank" rel="sponsored noopener noreferrer"${coupon?` data-coupon-code="${esc(coupon)}"`:''}>${coupon?'Copiar e ir pra loja':'Ir pra loja'}</a></div><small class="coupon-copy-status" role="status"></small>${offers?`<a class="coupon-offers-link" href="${esc(offers)}">Ver ofertas com esse cupom →</a>`:''}</div></article>`;
  }
  function dailyHighlight(){return `<a href="${esc(ML.shopeeDailyDestination)}" target="_blank" rel="sponsored noopener noreferrer"><strong>Confira os cupons do dia na Shopee</strong><span>Conferir cupons →</span></a>`;}
  function highlights(){return `<div class="coupon-highlights">${dailyHighlight()}<a href="https://s.shopee.com.br/50ZpuvznP6" target="_blank" rel="sponsored noopener noreferrer"><strong>CUPOM DE TECNOLOGIA</strong><span>Ver cupom de tecnologia →</span></a><a href="https://s.shopee.com.br/3VlGPvA29x" target="_blank" rel="sponsored noopener noreferrer"><strong>OFERTAS RELÂMPAGO NA SHOPEE</strong><span>Ver ofertas relâmpago →</span></a></div>`;}
  function nav(store,items=[],today=ML.day()){
    const counts=Object.fromEntries(stores.map(([name])=>[name,select(items,name,'all','recent',today).length]));
    const total=Object.values(counts).reduce((a,b)=>a+b,0);
    const hasCounts=Array.isArray(items)&&items.length>0;
    const allChip=`<a class="chip${!store?' on':''}" href="/cupons/"${!store?' aria-current="page"':''}>Todas${hasCounts?`<span class="coupon-badge">(${total})</span>`:''}</a>`;
    const storeChips=stores.map(([name,slug])=>`<a class="chip${name===store?' on':''}" href="/cupons/${slug}/"${name===store?' aria-current="page"':''}>${storeIcon(name,16)}${name}${hasCounts?`<span class="coupon-badge">(${counts[name]})</span>`:''}</a>`).join('');
    return `<nav class="coupon-store-links" aria-label="Cupons por loja">${allChip}${storeChips}</nav>`;
  }
  function group(){return '<aside class="coupon-group-callout"><div><strong>Receba os cupons na hora no nosso grupo</strong><p>Entre grátis e acompanhe os novos cupons assim que forem publicados.</p></div><div class="cta"><a class="btn wa" href="https://entrar.despencou.com/zaphome" target="_blank" rel="noopener noreferrer">Entrar no WhatsApp</a><a class="btn tg" href="https://t.me/despencou" target="_blank" rel="noopener noreferrer">Entrar no Telegram</a></div></aside>';}
  function preview(items,today,query=''){
    const q=String(query||'').trim();
    const sections=stores.map(([store,slug])=>{
      const all=select(items,store,'all','recent',today);
      const matched=q?all.filter(i=>matchesQuery(i,q)):all;
      if(q&&!matched.length)return '';
      const shown=q?matched:matched.slice(0,3);
      const countText=all.length?` <span class="coupon-section-count">(${all.length})</span>`:'';
      const emptyCta=all.length===0
        ?`<p class="coupon-empty">Nenhum cupom com código ativo no momento. Muitas ofertas da ${store} aplicam desconto direto na página do produto.</p>`
        :'';
      const footerLink=all.length>0
        ?`<p><a class="coupon-inline" href="/cupons/${slug}/#todos-os-cupons"><span aria-hidden="true">🎟️</span> Ver todos os ${all.length} cupons ${store==='Mercado Livre'?'do':'da'} ${store} disponíveis →</a></p>`
        :`<p><a class="coupon-inline" href="/?loja=${encodeURIComponent(store)}#catalog-start"><span aria-hidden="true">🛍️</span> Ver ofertas da ${store} em promoção hoje →</a></p>`;
      return `<section class="coupon-preview"><h2><a href="/cupons/${slug}/#todos-os-cupons">${storeIcon(store,24)}Cupons ${store} disponíveis${countText}</a></h2>${store==='Shopee'&&!q?`<div class="coupon-highlights">${dailyHighlight()}</div>`:''}<div class="cps">${shown.length?shown.map(item=>card(item,today)).join(''):emptyCta}</div>${q?'':footerLink}</section>`;
    }).filter(Boolean).join('');
    if(q&&!sections)return `<div class="coupon-empty-search"><p class="coupon-empty">Nenhum cupom encontrado para "${esc(q)}".</p><button type="button" class="btn ghost coupon-clear-search">Limpar busca</button></div>`;
    return sections;
  }
  function listing(items,store,tab='today',order='recent',today=ML.day(),query=''){
    const base=select(items,store,tab,order,today);
    const q=String(query||'').trim();
    const shown=q?base.filter(i=>matchesQuery(i,q)):base;
    const empty=q
      ?`<div class="coupon-empty-search"><p class="coupon-empty">Nenhum cupom encontrado para "${esc(q)}" nesta aba.</p><button type="button" class="btn ghost coupon-clear-search">Limpar busca</button></div>`
      :'<p class="coupon-empty">Nenhum cupom disponível nesta aba agora. Acompanhe o grupo para receber os próximos.</p>';
    return {count:shown.length,total:base.length,html:shown.length?shown.map(item=>card(item,today)).join(''):empty};
  }
  function panels(items,store,tab='today',order='recent',today=ML.day(),query=''){
    return (store==='Mercado Livre'?['today','expires','all']:['today','all']).map(t=>`<section id="coupon-panel-${t}" class="cps" aria-label="${t==='today'?'Saiu hoje':t==='expires'?'Esgota hoje':'Todos os cupons'}"${t!==tab?' hidden':''}>${listing(items,store,t,order,today,t===tab?query:'').html}</section>`).join('');
  }
  const api={stores,esc,valid,select,code,card,highlights,nav,group,preview,listing,panels,matchesQuery};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  root.DespencouCouponPages=api;
  const page=document.querySelector('[data-coupon-page]');if(!page)return;
  const requestedTab=()=>location.hash==='#todos-os-cupons'?'all':location.hash==='#esgota-hoje'?'expires':'today';
  let items=[],tab=requestedTab(),order='recent',query='',stamp='',day=ML.day();
  const store=page.dataset.couponPage;
  try{const seed=JSON.parse(document.getElementById('coupon-page-data').textContent);items=seed.items;stamp=seed.updated_at||'';}catch{}
  async function copyToClipboard(text){
    try{await navigator.clipboard.writeText(text);return true;}catch{
      const field=document.createElement('textarea');field.value=text;field.readOnly=true;field.style.cssText='position:fixed;opacity:0';document.body.append(field);field.select();
      let copied=false;try{copied=document.execCommand('copy');}catch{}finally{field.remove();}
      return copied;
    }
  }
  function updateTabCounts(){
    if(!store)return;
    const labels={today:'SAIU HOJE',expires:'ESGOTA HOJE',all:'TODOS OS CUPONS'};
    document.querySelectorAll('[data-coupon-tab]').forEach(b=>{
      const t=b.dataset.couponTab;
      const count=select(items,store,t,'recent',day).length;
      b.textContent=`${labels[t]||t} (${count})`;
      b.setAttribute('aria-pressed',String(t===tab));
    });
  }
  function render(){
    day=ML.day();
    const navEl=page.querySelector('.coupon-store-links');
    if(navEl)navEl.outerHTML=nav(store,items,day);
    if(store){
      const result=listing(items,store,tab,order,day,query);
      document.getElementById('coupon-page-list').innerHTML=panels(items,store,tab,order,day,query);
      document.getElementById('coupon-page-count').textContent=result.count+' cupom(ns)'+(query?` encontrados para "${query}"`:tab==='today'?' · Lançados hoje e publicados hoje no grupo':tab==='expires'?' · Com validade até hoje':'');
      updateTabCounts();
      document.getElementById('coupon-page-order').hidden=store!=='Mercado Livre'||tab!=='all';
      document.getElementById('coupon-sort-note').hidden=store!=='Mercado Livre'||tab!=='all'||order!=='discount';
    }else document.getElementById('coupon-page-preview').innerHTML=preview(items,day,query);
    const update=document.getElementById('coupon-page-updated');
    if(Number.isFinite(Date.parse(stamp))){update.textContent='Dados atualizados em '+new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(stamp))+' (Brasília). Validade sujeita às regras da loja.';}
  }
  async function refresh(){
    try{const r=await fetch('https://midia.despencou.com/site-feed',{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();const feed=await r.json();if(!Array.isArray(feed.items))throw Error();items=valid(feed.items);stamp=feed.updated_at||'';render();document.getElementById('coupon-page-feedback').textContent='';}
    catch{render();document.getElementById('coupon-page-feedback').textContent='Não foi possível atualizar agora. Confira os dados e a validade na loja.';}
  }
  document.querySelectorAll('[data-coupon-tab]').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.couponTab;history.replaceState(null,'',tab==='all'?'#todos-os-cupons':tab==='expires'?'#esgota-hoje':'#saiu-hoje');render();}));
  window.addEventListener('hashchange',()=>{tab=requestedTab();render();});
  document.getElementById('coupon-page-sort')?.addEventListener('change',e=>{order=e.target.value;render();});
  const searchInput=document.getElementById('coupon-page-search');
  searchInput?.addEventListener('input',()=>{query=searchInput.value.trim();render();});
  page.addEventListener('click',async e=>{
    const clearBtn=e.target.closest('.coupon-clear-search');
    if(clearBtn){query='';if(searchInput)searchInput.value='';render();searchInput?.focus();return;}
    const copyOnly=e.target.closest('[data-copy-only]');
    if(copyOnly){
      const couponVal=copyOnly.dataset.copyOnly;
      const cardEl=copyOnly.closest('.cp');
      const statusEl=cardEl?.querySelector('.coupon-copy-status');
      const ok=await copyToClipboard(couponVal);
      if(ok){
        copyOnly.textContent='✓ Copiado!';copyOnly.classList.add('copied');
        if(statusEl)statusEl.textContent=`Código ${couponVal} copiado! Cole no carrinho da loja.`;
        setTimeout(()=>{copyOnly.textContent='📋 Copiar';copyOnly.classList.remove('copied');},2500);
      }else if(statusEl){
        cardEl.querySelector('.coupon-value').style.userSelect='all';
        statusEl.textContent='Selecione e copie o código acima.';
      }
      return;
    }
    const action=e.target.closest('[data-coupon-code]');if(!action||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button>0)return;
    e.preventDefault();if(action.dataset.busy)return;action.dataset.busy='true';
    const couponVal=action.dataset.couponCode;
    const copied=await copyToClipboard(couponVal);
    const cardEl=action.closest('.cp');
    const statusEl=cardEl?.querySelector('.coupon-copy-status');
    if(copied||action.dataset.manual==='true'){
      if(copied){
        const prev=action.textContent;
        action.textContent='✓ Copiado! Abrindo loja…';
        if(statusEl)statusEl.textContent=`Código ${couponVal} copiado!`;
        setTimeout(()=>{action.textContent=prev;delete action.dataset.busy;},2500);
      }else delete action.dataset.busy;
      const opened=window.open(action.href,'_blank','noopener,noreferrer');
      if(!opened)location.assign(action.href);
      return;
    }
    cardEl.querySelector('.coupon-value').style.userSelect='all';
    if(statusEl)statusEl.textContent='Selecione e copie o código acima. Depois, clique para ir à loja.';
    action.textContent='Ir pra loja';action.dataset.manual='true';delete action.dataset.busy;
  });
  setInterval(()=>{if(day!==ML.day())render();},1000);
  setInterval(()=>{if(!document.hidden)refresh();},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();refresh();}});
  render();refresh();
})(typeof window!=='undefined'?window:globalThis);
