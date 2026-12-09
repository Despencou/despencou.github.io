'use strict';
(function(root){
  const destination='https://www.mercadolivre.com.br/social/kotinhapromo/lists/772cb2ed-b061-4357-aacc-06ec436c641e?matt_tool=32116382&forceInApp=true';
  const shopeeDailyDestination='https://shopee.com.br/m/cupom-de-desconto?mmp_pid=an_18383820308&uls_trackid=56tagngk00jl&utm_campaign=id_4nuHsmrDJHB&utm_content=----&utm_medium=affiliates&utm_source=an_18383820308&utm_term=fpq999xi8yuy';
  function day(value=new Date()){
    const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
    const part=t=>parts.find(p=>p.type===t).value;return part('year')+'-'+part('month')+'-'+part('day');
  }
  function publicationLabel(value,today=day()){
    const published=new Date(value);if(!Number.isFinite(published.getTime()))return '';
    const publishedDay=day(published),hour=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(published);
    return (publishedDay===today?'Publicado hoje':'Publicado em '+publishedDay.split('-').reverse().join('/'))+' às '+hour;
  }
  const imported=i=>i.source==='ml-coupon-page';
  const telegram=i=>i.store==='Mercado Livre'&&i.kind==='coupon'&&!imported(i);
  function discount(i){
    if(i.discount_type==='percent'&&Number.isFinite(i.discount_value))return i.discount_value;
    if(i.discount_type==='reais')return null;
    const m=String(i.title||'').match(/(\d+(?:[.,]\d+)?)\s*%/);return m?Number(m[1].replace(',','.')):null;
  }
  const removed=i=>imported(i)&&discount(i)===50&&/primeira compra|new buyers/i.test((i.category||'')+' '+i.title);
  function seenTime(i){
    const raw=(imported(i)?i.first_seen_at:null)||i.published_at||'';
    const t=Date.parse(raw);return Number.isFinite(t)?t:Infinity;
  }
  function dedupeML(items){
    const winners=new Map(),order=[];
    for(const i of items){
      const code=String(i.code||'').trim().toUpperCase();
      if(!code){order.push(i);continue;}
      const prev=winners.get(code);
      if(!prev){winners.set(code,i);order.push(code);continue;}
      const dt=seenTime(i)-seenTime(prev);
      if(dt<0||(dt===0&&imported(i)&&!imported(prev)))winners.set(code,i);
    }
    return order.map(k=>typeof k==='string'?winners.get(k):k);
  }
  function section(items,tab,today=day()){
    const eligible=dedupeML(items.filter(i=>i.kind==='coupon'&&i.store==='Mercado Livre'&&!removed(i)));
    return eligible.filter(i=>{
      if(imported(i))return tab==='today'?i.valid_from===today:(tab!=='expires'||i.valid_until===today);
      if(tab==='today')return day(i.published_at)===today;
      if(tab==='expires')return i.valid_until===today;
      return true;
    });
  }
  function storeSection(items,store,tab,today=day()){
    if(store==='Mercado Livre')return section(items,tab,today);
    if(!['Shopee','Amazon'].includes(store))return [];
    return items.filter(i=>i.kind==='coupon'&&i.store===store&&((store!=='Shopee'&&tab!=='today')||day(i.published_at)===today));
  }
  function categoryLabel(item){
    const label=String(item.category||String(item.title||'').split('·').slice(1).join('·')).trim();
    if(!label||/^(?:sele[cç][aã]o(?: de)? vendedores|produtos selecionados)$/i.test(label))return 'Produtos Selecionados';
    return label;
  }
  const relevant=item=>categoryLabel(item)!=='Produtos Selecionados';
  function order(items,mode){
    const missing=(value,fallback)=>Number.isFinite(value)?value:fallback;
    return [...items].sort((a,b)=>{
      if(mode==='discount')return (discount(b)??-Infinity)-(discount(a)??-Infinity)||missing(b.max_discount,-Infinity)-missing(a.max_discount,-Infinity);
      if(mode==='relevant'&&relevant(a)!==relevant(b))return Number(relevant(b))-Number(relevant(a));
      if(mode==='maximum')return missing(b.max_discount,-Infinity)-missing(a.max_discount,-Infinity);
      return String(b.valid_from||b.published_at||'').localeCompare(String(a.valid_from||a.published_at||''));
    });
  }
  // The home preview uses the same São Paulo calendar rules as the daily ML tab.
  function homeSection(items,today=day()){return order(section(items,'today',today),'recent');}
  const api={destination,shopeeDailyDestination,homeSection,day,publicationLabel,imported,telegram,removed,section,storeSection,categoryLabel,order};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DespencouMLCoupons=api;
})(typeof window!=='undefined'?window:globalThis);
