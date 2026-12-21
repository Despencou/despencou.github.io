'use strict';
(() => {
  const API = 'https://midia.despencou.com';
  const WPP = 'https://entrar.despencou.com/zaphome';
  const ML=window.DespencouMLCoupons;
  const pagination=window.DespencouPagination;
  const Categories=window.DespencouCategories;
  const PER_CATEGORY=8;
  const HIGHLIGHTS_DAYS_MS=30*24*60*60*1000;
  const params=new URLSearchParams(location.search);
  const requestedCode=params.get('cupom')||'';
  const couponCode=/^[A-Za-z0-9_-]{2,40}$/.test(requestedCode)?DespencouCoupons.normalizeCode(requestedCode):'';
  const offerCouponStore=['Mercado Livre','Shopee','Amazon'].includes(params.get('loja'))?params.get('loja'):'';
  const couponFilter=!!(couponCode&&offerCouponStore);
  let archiveItems=[],archiveLoaded=false,archiveLoading=false,archiveError=false;
  let mlTab='today',mlOrder='recent';
  const shopCouponTabs={Shopee:'today',Amazon:'today'};
  let pageMap={},catalogPage=1,pageCategory='';
  let items = [], store = 'all', category = 'all', couponStore = 'Mercado Livre', order = 'recent', limit = 16, loaded = false;
  try{
    const initial=JSON.parse(document.getElementById('home-initial-data')?.textContent||'null');
    if(initial&&Array.isArray(initial.items)){
      items=initial.items;pageMap=initial.pageMap||{};
      catalogPage=Number.isSafeInteger(initial.page)&&initial.page>0?initial.page:1;
      if(typeof initial.category==='string'&&initial.category){pageCategory=initial.category;category=initial.category;}
    }
  }catch{}
  const $ = s => document.querySelector(s);
  const normalize = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const money = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
  function element(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function safeRetailer(url) {
    return DespencouCoupons.safeRetailer(url);
  }
  function link(label, url, cls='btn') { const a = element('a',cls,label); a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; return a; }
  function age(stamp) {
    const minutes = Math.max(0, Math.floor((Date.now()-new Date(stamp))/60000));
    return minutes < 1 ? 'agora' : minutes < 60 ? `há ${minutes} min` : minutes < 1440 ? `há ${Math.floor(minutes/60)} h` : `há ${Math.floor(minutes/1440)} dia(s)`;
  }
  function offerCard(item) {
    const card=element('article','p');
    const detailsUrl = pageMap[item.id] === '/oferta/'+item.id+'/' ? pageMap[item.id] : '/oferta/?id='+encodeURIComponent(item.id);
    const photo=element('a','img');
    photo.href=detailsUrl;photo.tabIndex=-1;photo.setAttribute('aria-hidden','true');
    if (item.image && /^\/site-images\/tg-\d+\.jpg$/.test(item.image)) {
      const img=element('img');img.src=API+item.image;img.alt=item.title;img.loading='lazy';img.addEventListener('error',()=>{img.remove();photo.prepend(element('span',null,'🛍️'));});photo.append(img);
    } else photo.append(element('span',null,'🛍️'));
    if(item.discount>0&&item.discount<100)photo.append(element('span','off',`-${item.discount}%`));
    photo.append(element('span','st',item.store));
    card.append(photo);
    const parsedCoupon=window.DespencouCoupons?.parse(item);
    const isHighlight=!!(Categories&&Categories.isHighlight(item));
    if(isHighlight||(parsedCoupon&&parsedCoupon.hasCoupon)){
      const badges=element('div','offer-badges');
      if(isHighlight)badges.append(element('span','offer-badge badge-highlight','🔥 Menor preço histórico'));
      if(parsedCoupon&&parsedCoupon.hasCoupon)badges.append(element('span','offer-badge badge-coupon',parsedCoupon.codes.length?'🎟️ Cupom: '+parsedCoupon.codes[0]:'🎟️ Com cupom'));
      card.append(badges);
    }
    const h3=element('h3');
    const titleLink=element('a','offer-title-link',item.title);
    titleLink.href=detailsUrl;
    h3.append(titleLink);
    card.append(h3);
    const prices=element('div');prices.append(element('span','old',item.old_price?money(item.old_price):''),element('div','pr',money(item.price)));card.append(prices);
    const payment=window.DespencouPayments?.label(item);if(payment)prices.append(element('div','t',payment));
    const offerLink = element('a','btn offer-link','Ver oferta');
    offerLink.href = detailsUrl;
    card.append(offerLink);
    if(item.ended)card.append(element('strong','offer-ended-label','Oferta encerrada · preço da publicação'));
    if (/^tg-\d+$/.test(item.id)) {
      const actions = element('div','offer-card-community');
      actions.dataset.communityOffer = item.id;
      const heart = element('button',null,'♡');
      heart.type = 'button';
      heart.disabled = true;
      heart.setAttribute('aria-label','Curtir oferta');
      const comments = element('a',null,'💬');
      comments.href = detailsUrl + '#comentarios';
      comments.setAttribute('aria-label','Ver comentários da oferta');
      const share = element('button','offer-share-btn','↗');
      share.type = 'button';
      share.dataset.shareTitle = item.title;
      share.dataset.sharePrice = money(item.price);
      share.dataset.shareUrl = detailsUrl;
      share.setAttribute('aria-label','Compartilhar oferta');
      actions.append(heart,comments,share);
      card.append(actions);
    }
    card.append(element('span','t',age(item.published_at)));
    return card;
  }
  function groupCard() {
    const c=element('div','feedcta');c.append(element('h3',null,'Receba antes de acabar'),element('div',null,'As ofertas mais quentes saem primeiro no grupo.'));
    const buttons=element('div','cta');buttons.append(link('WhatsApp',WPP,'btn wa'),link('Telegram','https://t.me/despencou','btn tg'));c.append(buttons);return c;
  }
  function resetCatalogPage(){
    catalogPage=1;limit=pagination.size;
    if(/^\/ofertas\/pagina\/\d+\/$/.test(location.pathname)){
      history.replaceState(null,'','/'+location.search+location.hash);document.title='Despencou – Ofertas, cupons e dicas';
      document.querySelector('link[rel=canonical]').href='https://despencou.com/';
    }
  }
  function renderCategoryChips(baseOffers){
    const bar=$('#category-filters');
    if(!bar||!Categories)return;
    const counts=Object.fromEntries(Categories.group(baseOffers).map(g=>[g.id,g.items.length]));
    if(!pageCategory&&category!=='all'&&!counts[category])category='all';
    bar.replaceChildren();
    const makeChip=(id,labelText,count,href)=>{
      const el=element(href?'a':'button','chip'+(category===id?' on':''));
      if(href){el.href=href;if(category===id)el.setAttribute('aria-current','page');}
      else{el.type='button';el.setAttribute('aria-pressed',category===id?'true':'false');}
      el.dataset.category=id;
      el.append(document.createTextNode(labelText));
      if(Number.isFinite(count))el.append(element('span','cat-badge',`(${count})`));
      return el;
    };
    bar.append(makeChip('all','Todas',baseOffers.length,'/'));
    Categories.list.filter(c=>c.indexable||counts[c.id]>0).forEach(c=>{
      bar.append(makeChip(c.id,`${c.icon} ${c.label}`,counts[c.id]||0,c.indexable?c.url:''));
    });
    updateCategoryCarousel();
  }
  function syncCarousel(bar,wrap){
    if(!bar||!wrap)return;
    const maxScroll=Math.max(0,bar.scrollWidth-bar.clientWidth);
    const hasPrev=bar.scrollLeft>4,hasNext=maxScroll-bar.scrollLeft>4;
    wrap.classList.toggle('has-prev',hasPrev);
    wrap.classList.toggle('has-next',hasNext);
    const prev=wrap.querySelector('.cat-prev'),next=wrap.querySelector('.cat-next');
    if(prev)prev.hidden=!hasPrev;
    if(next)next.hidden=!hasNext;
  }
  function updateCategoryCarousel(){const bar=$('#category-filters');syncCarousel(bar,bar?.closest('.categories-wrap'));}
  function updateCouponsCarousel(){const bar=$('#home-coupons');syncCarousel(bar,bar?.closest('.coupons-carousel-wrap'));}
  function bindCarousel(bar,wrap,update){
    if(!bar||!wrap)return;
    const step=()=>Math.max(220,Math.round(bar.clientWidth*0.65));
    wrap.querySelector('.cat-prev')?.addEventListener('click',()=>bar.scrollBy({left:-step(),behavior:'smooth'}));
    wrap.querySelector('.cat-next')?.addEventListener('click',()=>bar.scrollBy({left:step(),behavior:'smooth'}));
    bar.addEventListener('scroll',update,{passive:true});
    bar.addEventListener('wheel',e=>{if(bar.scrollWidth<=bar.clientWidth)return;if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();bar.scrollLeft+=e.deltaY;}},{passive:false});
    addEventListener('resize',update,{passive:true});
    update();
  }
  function highlightsPool() {
    const cutoff=Date.now()-HIGHLIGHTS_DAYS_MS;
    const seen=new Set(),merged=[];
    for(const list of [items,archiveItems]){
      for(const i of list){
        if(!i||i.kind!=='offer'||seen.has(i.id))continue;
        const ts=Date.parse(i.published_at);
        if(!Number.isFinite(ts)||ts<cutoff)continue;
        seen.add(i.id);
        merged.push(i);
      }
    }
    return merged;
  }
  function renderSkeletons(grid,count=4){
    for(let i=0;i<count;i++){
      const c=element('div','p skeleton-card');c.setAttribute('aria-hidden','true');
      c.append(element('div','skel-block skel-img'),element('div','skel-block skel-line'),element('div','skel-block skel-line short'),element('div','skel-block skel-price'),element('div','skel-block skel-btn'));
      grid.append(c);
    }
  }
  function updateFilterToggle(){
    const btn=$('#filter-toggle'),badge=$('#filter-count');
    if(!btn||!badge)return;
    const active=(store!=='all'?1:0)+(!pageCategory&&category!=='all'?1:0);
    badge.textContent=String(active);
    badge.hidden=active===0;
    btn.classList.toggle('has-active',active>0);
  }
  function syncAriaPressed(){
    document.querySelectorAll('[data-store]').forEach(x=>x.setAttribute('aria-pressed',x.classList.contains('on')?'true':'false'));
    document.querySelectorAll('[data-sort]').forEach(x=>x.setAttribute('aria-pressed',x.classList.contains('on')?'true':'false'));
    document.querySelectorAll('[data-coupon-store]').forEach(x=>x.setAttribute('aria-pressed',x.classList.contains('on')?'true':'false'));
  }
  function renderOffers() {
    updateFilterToggle();
    syncAriaPressed();
    const query=normalize($('#product-search').value);
    const isHighlightsView=!couponFilter&&order==='highlights';
    const source=couponFilter?archiveItems:isHighlightsView?highlightsPool():items;
    const storeFiltered=source.filter(i=>i.kind==='offer' && (!couponFilter||DespencouCoupons.matchesCoupon(i,couponCode,offerCouponStore)) && (store==='all'||i.store===store) && normalize(i.title+' '+i.description).includes(query));
    renderCategoryChips(isHighlightsView&&Categories?storeFiltered.filter(i=>Categories.isHighlight(i)):storeFiltered);
    const catFiltered=category==='all'||!Categories?storeFiltered:storeFiltered.filter(i=>Categories.classify(i)===category);
    const filtered=order==='highlights'&&Categories?catFiltered.filter(i=>Categories.isHighlight(i)):catFiltered;
    filtered.sort(order==='price' ? (a,b)=>a.price-b.price : (a,b)=>new Date(b.published_at)-new Date(a.published_at));
    if(loaded&&!couponFilter&&!pageCategory&&catalogPage>pagination.count(filtered.length))resetCatalogPage();
    const grid=$('#g1');grid.replaceChildren();
    const showGrouped=!!(Categories&&!couponFilter&&!pageCategory&&catalogPage===1&&order==='category'&&category==='all'&&!query&&filtered.length);
    grid.classList.toggle('grouped',showGrouped);
    if(showGrouped){
      const groups=Categories.group(filtered);
      let rendered=0,ctaPlaced=false;
      groups.forEach(g=>{
        const section=element('section','category-section');
        section.dataset.categorySection=g.id;
        const header=element('div','category-header');
        const h2=element('h2');
        if(g.indexable){
          const a=element('a',null,`${g.icon} ${g.label}`);
          a.href=g.url;
          h2.append(a,document.createTextNode(' '));
        }else{
          h2.append(document.createTextNode(`${g.icon} ${g.label} `));
        }
        h2.append(element('span','cat-count',`${g.items.length} oferta${g.items.length===1?'':'s'}`));
        header.append(h2);
        if(g.indexable){
          const seeAll=element('a','category-see-all','Ver todas →');
          seeAll.href=g.url;
          header.append(seeAll);
        }else if(g.items.length>PER_CATEGORY){
          const seeAll=element('button','category-see-all','Ver todas →');
          seeAll.type='button';seeAll.dataset.seeCategory=g.id;
          header.append(seeAll);
        }
        const subgrid=element('div','category-grid');
        g.items.slice(0,PER_CATEGORY).forEach(item=>{
          subgrid.append(offerCard(item));
          rendered++;
          if(!ctaPlaced&&rendered===8){subgrid.append(groupCard());ctaPlaced=true;}
        });
        section.append(header,subgrid);
        grid.append(section);
      });
      $('#load-more').hidden=true;
    }else{
      const offset=(catalogPage-1)*pagination.size;
      const visible=filtered.slice(offset,offset+limit);
      const ctaAt=visible.length>=8?7:3;
      visible.forEach((i,n)=>{grid.append(offerCard(i));if(n===ctaAt)grid.append(groupCard());});
      if(!visible.length&&((couponFilter&&!archiveLoaded&&!archiveError)||(isHighlightsView&&archiveLoading&&!archiveLoaded))){
        renderSkeletons(grid,4);
      }
      if((couponFilter?archiveLoaded:isHighlightsView?(archiveLoaded||archiveError):loaded)&&!filtered.length){
        const rawQuery=$('#product-search').value.trim();
        const box=element('div','empty-state');
        box.append(element('p',null,couponFilter?'Nenhuma oferta publicada com esse cupom foi encontrada nesta busca.':order==='highlights'?'Nenhuma oferta marcada como MENOR PREÇO encontrada agora. Confira a aba Recentes ou outra loja.':'Nenhuma oferta encontrada com os filtros atuais.'));
        const actions=element('div','empty-actions');
        if(pageCategory&&rawQuery){
          const globalSearch=element('a','btn ghost empty-action',`Buscar "${rawQuery}" em todas as ofertas`);
          globalSearch.href='/?'+new URLSearchParams({q:rawQuery})+'#catalog-start';
          actions.append(globalSearch);
        }
        const hasFilters=store!=='all'||(!pageCategory&&category!=='all')||order==='highlights'||!!rawQuery;
        if(!couponFilter&&hasFilters){
          const resetBtn=element('button','btn ghost empty-action','Limpar filtros');
          resetBtn.type='button';
          resetBtn.addEventListener('click',()=>{
            store='all';if(!pageCategory)category='all';order='recent';$('#product-search').value='';
            resetCatalogPage();
            document.querySelectorAll('[data-store]').forEach(x=>x.classList.toggle('on',x.dataset.store==='all'));
            document.querySelectorAll('[data-sort]').forEach(x=>x.classList.toggle('on',x.dataset.sort==='recent'));
            renderOffers();
          });
          actions.append(resetBtn);
        }
        if(actions.childElementCount)box.append(actions);
        grid.append(box);
      }
      $('#load-more').hidden=filtered.length<=offset+limit;
    }
    window.loadOfferCardCommunity?.(grid);
    const nav=$('#catalog-pagination');nav.hidden=couponFilter||!!pageCategory||store!=='all'||category!=='all'||(order!=='recent'&&order!=='category')||!!query;
    nav.innerHTML=nav.hidden?'':pagination.render(filtered.length,catalogPage,limit);
    const latestStamp=filtered.length?filtered.reduce((max,i)=>Date.parse(i.published_at)>Date.parse(max)?i.published_at:max,filtered[0].published_at):'';
    if(couponFilter)$('#feed-status').textContent=archiveLoaded?`${filtered.length} oferta(s) publicada(s) com esse cupom · Publicações antigas podem estar encerradas. Confira preço, estoque e validade na loja.`:archiveError?'Não foi possível consultar o histórico. Tente novamente em instantes.':'Buscando ofertas publicadas com esse cupom…';
    else if(isHighlightsView)$('#feed-status').textContent=(!archiveLoaded&&archiveLoading)?'Carregando destaques dos últimos 30 dias…':`${filtered.length} oferta(s) em destaque (menor preço histórico · últimos 30 dias)${category!=='all'&&Categories?' em '+Categories.label(category):''} · Ofertas encerradas mostram o preço da publicação.`;
    else if(loaded)$('#feed-status').textContent=`${filtered.length} oferta(s)${category!=='all'&&Categories?' em '+Categories.label(category):''}${latestStamp?' · Atualizado '+age(latestStamp):''} · Links de afiliado (sem custo extra) · Preços e estoque podem mudar.`;
  }
  function couponCard(item) {
    const card=element('article','cp');
    const value=item.title.match(/\d+\s*%|R\$\s*[\d.,]+/);card.append(element('b',null,value?value[0]:'Cupom'));
    const imported=item.source==='ml-coupon-page';
    const title=imported?ML.categoryLabel(item):(ML.displayTitle?ML.displayTitle(item):item.title);
    const codeText=item.code||(item.store==='Shopee'?item.title.match(/[-–:]\s*((?=[A-Z0-9_-]*[A-Z])[A-Z0-9][A-Z0-9_-]{3,29})\s*$/)?.[1]:null);
    const body=element('div');body.append(element('strong',null,item.store),element('p','coupon-title',title));
    if(imported){
      const terms=[];if(Number.isFinite(item.min_purchase)&&item.min_purchase>0)terms.push('Compra mínima: '+money(item.min_purchase));if(Number.isFinite(item.max_discount)&&item.max_discount>0)terms.push('Desconto máximo: '+money(item.max_discount));
      if(/^\d{4}-\d{2}-\d{2}$/.test(item.valid_until||''))terms.push('Válido até '+item.valid_until.split('-').reverse().join('/'));
      body.append(element('small',null,terms.join(' · ')),element('small',null,'Pode esgotar antes da validade. Confira as condições na loja.'));
    }else body.append(element('small',null,(['Mercado Livre','Shopee','Amazon'].includes(item.store)?ML.publicationLabel(item.published_at):'Publicado '+age(item.published_at))+(item.store==='Amazon'?'':' · 🔥 Acaba rápido')));
    const code=element('div','code');
    const codeValue=element('span',null,codeText||(imported?'Sem código · confira na loja':'Cupom no link'));code.append(codeValue);
    const action=element('button','coupon-combined',codeText?'Copiar e ir pra loja':'Ir pra loja');action.type='button';
    const destination=item.store==='Mercado Livre'?ML.destination:item.url;
    const status=element('small');status.setAttribute('role','status');let manualCopy=false;
    action.addEventListener('click',async()=>{
      action.disabled=true;
      if(codeText&&!manualCopy){
        try{await navigator.clipboard.writeText(codeText);}catch{
          const field=element('textarea');field.value=codeText;field.readOnly=true;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();
          let copied=false;try{copied=document.execCommand('copy');}catch{}finally{field.remove();}
          if(!copied){manualCopy=true;codeValue.style.userSelect='all';status.textContent='Selecione e copie o código acima. Depois, clique para ir à loja.';action.textContent='Ir pra loja';action.disabled=false;return;}
        }
      }
      window.location.assign(destination);
    });
    code.append(action);body.append(code,status);
    if(/^[A-Za-z0-9_-]{2,40}$/.test(codeText||'')){
      const offers=element('a','coupon-offers-link','Ofertas publicadas com esse cupom');
      offers.href='/?'+new URLSearchParams({cupom:DespencouCoupons.normalizeCode(codeText),loja:item.store})+'#ofertas';
      body.append(offers);
    }
    card.append(body);return card;
  }
  function shopeeDailyCard(){
    const card=element('article','cp home-shopee-daily');card.append(element('b',null,'Cupons'));
    const body=element('div');body.append(element('strong',null,'Shopee'),element('p','coupon-title','Confira os cupons do dia na Shopee'),element('small',null,'Resgate os cupons disponíveis diretamente na Shopee.'));
    const action=link('Conferir cupons do dia',ML.shopeeDailyDestination,'coupon-daily-link');action.rel='sponsored noopener noreferrer';
    const code=element('div','code');code.append(action);body.append(code);card.append(body);return card;
  }
  function renderCoupons() {
    const coupons=items.filter(i=>i.kind==='coupon'&&!ML.removed(i));
    const ml=couponStore==='Mercado Livre';
    const shop=couponStore==='Shopee'||couponStore==='Amazon';
    const activeTab=ml?mlTab:(shopCouponTabs[couponStore]||'all');
    $('#shopee-coupon-highlights').hidden=couponStore!=='Shopee';
    $('#ml-coupon-controls').hidden=!ml&&!shop;$('#ml-coupon-order').hidden=!ml||mlTab!=='all';
    document.querySelector('.ml-coupon-tabs').setAttribute('aria-label','Categorias de cupons: '+couponStore);
    document.querySelector('[data-ml-coupon-tab="expires"]').hidden=!ml;
    const filtered=ML.storeSection(coupons,couponStore,activeTab);
    const shown=ml?ML.order(filtered,mlTab==='all'?mlOrder:'recent'):filtered;
    const description=activeTab==='today'?'Lançados hoje e publicados hoje no grupo':activeTab==='expires'?'Com validade até hoje':'';
    $('#ml-coupon-status').textContent=`${shown.length} cupom(ns)${description?' · '+description:''}`;
    $('#ml-sort-note').hidden=!ml||mlTab!=='all'||mlOrder!=='discount';
    document.querySelectorAll('[data-ml-coupon-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.mlCouponTab===activeTab?'true':'false'));
    const home=$('#home-coupons'),todayML=ML.homeSection(coupons);
    home.replaceChildren(shopeeDailyCard(),...todayML.map(couponCard));
    updateCouponsCarousel();
    const target=$('#coupon-list');target.replaceChildren(...shown.map(couponCard));
    if(loaded&&!shown.length)target.append(element('p','empty','Nenhum cupom disponível nesta aba agora.'));
  }
  async function loadFeed() {
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(API+'/site-feed',{signal:controller.signal});if(!response.ok)throw Error('Feed indisponível');const data=await response.json();
      if(!Array.isArray(data.items))throw Error('Dados inválidos');
      items=data.items.filter(i=>safeRetailer(i.url) && ['offer','coupon'].includes(i.kind) && typeof i.title==='string' && !isNaN(new Date(i.published_at)) && (i.kind==='coupon'||(Number.isFinite(i.price)&&i.price>0)));
      loaded=true;renderOffers();renderCoupons();
    }catch{
      if(!couponFilter)$('#feed-status').textContent=(loaded||items.length)?'Não foi possível atualizar agora. Mostrando as ofertas da última publicação do site.':'Não foi possível carregar as ofertas agora. Tente novamente em instantes ou entre no Telegram.';
    }finally{clearTimeout(timeout);}
  }
  function route() {
    const tab=['cupons','blog'].includes(location.hash.slice(1))?location.hash.slice(1):'ofertas';
    $('#home-view').hidden=tab!=='ofertas';$('#coupon-view').hidden=tab!=='cupons';$('#blog-view').hidden=tab!=='blog';
    document.querySelectorAll('[data-tab]').forEach(a=>{a.classList.toggle('on',a.dataset.tab===tab);a.setAttribute('aria-current',a.dataset.tab===tab?'page':'false');});
  }
  document.querySelectorAll('[data-store]').forEach(b=>b.addEventListener('click',()=>{store=b.dataset.store;resetCatalogPage();document.querySelectorAll('[data-store]').forEach(x=>x.classList.toggle('on',x===b));renderOffers();}));
  document.querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{order=b.dataset.sort;if(order==='category')category='all';resetCatalogPage();document.querySelectorAll('[data-sort]').forEach(x=>x.classList.toggle('on',x===b));if(order==='highlights'&&!archiveLoaded&&!archiveLoading)loadCouponOffers(true);renderOffers();}));
  $('#category-filters')?.addEventListener('click',e=>{const b=e.target.closest('button[data-category]');if(!b)return;category=b.dataset.category;resetCatalogPage();renderOffers();});
  bindCarousel($('#category-filters'),$('#category-filters')?.closest('.categories-wrap'),updateCategoryCarousel);
  bindCarousel($('#home-coupons'),$('#home-coupons')?.closest('.coupons-carousel-wrap'),updateCouponsCarousel);
  $('#g1')?.addEventListener('click',async e=>{
    const shareBtn=e.target.closest('.offer-share-btn');
    if(shareBtn){
      const title=shareBtn.dataset.shareTitle||'Oferta no Despencou';
      const price=shareBtn.dataset.sharePrice||'';
      const rawUrl=shareBtn.dataset.shareUrl||'/';
      const fullUrl=new URL(rawUrl,location.origin).href;
      const text=price?`${title} por ${price} no Despencou`:title;
      if(navigator.share){
        try{await navigator.share({title,text,url:fullUrl});return;}catch(err){if(err&&err.name==='AbortError')return;}
      }
      try{
        await navigator.clipboard.writeText(`${text} ${fullUrl}`);
        shareBtn.textContent='✓ Copiado';shareBtn.classList.add('copied');
        setTimeout(()=>{shareBtn.textContent='↗';shareBtn.classList.remove('copied');},2000);
      }catch{
        window.open('https://wa.me/?text='+encodeURIComponent(`${text}\n${fullUrl}`),'_blank','noopener,noreferrer');
      }
      return;
    }
    const b=e.target.closest('[data-see-category]');if(!b)return;category=b.dataset.seeCategory;resetCatalogPage();renderOffers();$('#catalog-start')?.scrollIntoView({behavior:'smooth',block:'start'});
  });
  $('#filter-toggle')?.addEventListener('click',()=>{
    const drawer=$('#filter-drawer'),btn=$('#filter-toggle');
    if(!drawer||!btn)return;
    const collapsed=drawer.dataset.mobileCollapsed!=='false';
    drawer.dataset.mobileCollapsed=collapsed?'false':'true';
    btn.setAttribute('aria-expanded',collapsed?'true':'false');
    if(collapsed)updateCategoryCarousel();
  });
  syncAriaPressed();updateFilterToggle();
  document.querySelectorAll('[data-coupon-store]').forEach(b=>b.addEventListener('click',()=>{couponStore=b.dataset.couponStore;document.querySelectorAll('[data-coupon-store]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b?'true':'false');});renderCoupons();}));
  document.querySelectorAll('[data-ml-coupon-tab]').forEach(b=>b.addEventListener('click',()=>{if(couponStore==='Mercado Livre')mlTab=b.dataset.mlCouponTab;else shopCouponTabs[couponStore]=b.dataset.mlCouponTab;renderCoupons();}));
  $('#ml-coupon-sort').addEventListener('change',e=>{mlOrder=e.target.value;renderCoupons();});
  $('#product-search').addEventListener('input',()=>{resetCatalogPage();renderOffers();});$('#load-more').addEventListener('click',()=>{limit+=pagination.size;renderOffers();});
  async function loadCouponOffers(force=false){
    if(!couponFilter&&!force&&order!=='highlights')return;
    if(archiveLoading)return;
    archiveLoading=true;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(API+'/site-offers',{signal:controller.signal});
      if(!response.ok)throw Error('Archive unavailable');
      const data=await response.json();if(!Array.isArray(data.items))throw Error('Invalid archive');
      archiveItems=data.items.filter(i=>/^tg-\d+$/.test(i.id||'')&&i.kind==='offer'&&typeof i.title==='string'&&safeRetailer(i.url)&&Number.isFinite(i.price)&&i.price>0&&!isNaN(new Date(i.published_at)));
      archiveLoaded=true;archiveError=false;
    }catch{archiveError=true;}finally{archiveLoading=false;clearTimeout(timeout);renderOffers();}
  }
  if(couponFilter){
    $('#g1').replaceChildren();
    const notice=$('#offer-coupon-filter');notice.hidden=false;
    notice.append(element('h2',null,'Ofertas publicadas com o cupom '+couponCode),element('p',null,'Loja: '+offerCouponStore));
    const clear=element('a','btn ghost','Ver todas as ofertas');clear.href='/#ofertas';notice.append(clear);
    document.title='Ofertas com o cupom '+couponCode+' | Despencou';
    let robots=document.querySelector('meta[name="robots"]');if(!robots){robots=document.createElement('meta');robots.name='robots';document.head.append(robots);}robots.content='noindex,follow';
  }
  async function loadPages(){try{pageMap=await(await fetch('/site-page-map.json')).json();if(loaded)renderOffers();}catch{}}
  async function loadBlog(){try{const posts=await(await fetch('/blog-posts.json')).json();if(!Array.isArray(posts)||!posts.length)return;for(const selector of ['#home-blog','#blog-list']){const target=$(selector);if(!target)continue;target.replaceChildren();for(const p of posts){if(!/^\/blog\/[a-z0-9-]+\/$/.test(p.url))continue;const card=element('article','post'),body=element('div','b'),heading=element('h3'),a=element('a',null,p.title);a.href=p.url;heading.append(a);body.append(heading,element('p','t',p.description));if(/^\/assets\/blog\/[a-z0-9/-]+\.(?:webp|png|svg)$/.test(p.image||'')){const photo=element('a','blog-thumb'),img=element('img');photo.href=p.url;photo.setAttribute('aria-label',p.title);img.src=p.image;img.alt=p.title;img.loading='lazy';img.decoding='async';photo.append(img);card.append(photo);}card.append(body);target.append(card);}}}catch{}}
  // Reapply the calendar filter even if a feed update fails or a background tab resumes.
  let couponDay=ML.day();
  function refreshCouponDay(){const today=ML.day();if(today!==couponDay){couponDay=today;renderCoupons();}}
  setInterval(refreshCouponDay,1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCouponDay();});
  window.addEventListener('focus',refreshCouponDay);
  const initialQuery=(params.get('q')||'').trim();
  if(initialQuery&&$('#product-search'))$('#product-search').value=initialQuery;
  if(!couponFilter&&offerCouponStore){
    store=offerCouponStore;
    document.querySelectorAll('[data-store]').forEach(x=>x.classList.toggle('on',x.dataset.store===store));
  }
  window.addEventListener('hashchange',route);route();loadPages();loadBlog();loadFeed();loadCouponOffers();setInterval(()=>{if(!document.hidden){loadFeed();loadCouponOffers();}},60000);
})();