'use strict';
(function(root){
 const LIST=[
  {
   id:'moda',slug:'moda-e-calcados',url:'/ofertas/moda-e-calcados/',indexable:true,
   label:'Moda e Calçados',icon:'👟',
   seoTitle:'Ofertas de Moda e Calçados – Tênis, Roupas e Acessórios',
   description:'Promoções de tênis, camisetas, roupas, bolsas e acessórios na Shopee, Mercado Livre e Amazon. Ofertas atualizadas todos os dias no Despencou.',
   intro:'Seleção atualizada de promoções de tênis, roupas, relógios, mochilas e acessórios na Shopee, Mercado Livre e Amazon.'
  },
  {
   id:'tecnologia',slug:'tecnologia-e-games',url:'/ofertas/tecnologia-e-games/',indexable:true,
   label:'Tecnologia e Games',icon:'💻',
   seoTitle:'Ofertas de Tecnologia e Games – Celulares, Monitores e Fones',
   description:'Promoções de smartphones, notebooks, monitores, fones bluetooth, smartwatches e games na Shopee, Mercado Livre e Amazon.',
   intro:'Ofertas recentes de celulares, monitores, fones, smartwatches, notebooks e acessórios gamer nas principais lojas.'
  },
  {
   id:'casa',slug:'casa-e-cozinha',url:'/ofertas/casa-e-cozinha/',indexable:true,
   label:'Casa e Cozinha',icon:'🏠',
   seoTitle:'Ofertas de Casa e Cozinha – Eletrodomésticos e Utilidades',
   description:'Promoções de air fryer, panelas, eletrodomésticos, móveis e utilidades domésticas na Shopee, Mercado Livre e Amazon.',
   intro:'Promoções atualizadas de air fryer, panelas, eletrodomésticos, organização e itens para casa e cozinha.'
  },
  {
   id:'beleza',slug:'beleza-e-cuidados',url:'/ofertas/beleza-e-cuidados/',indexable:true,
   label:'Beleza e Cuidados',icon:'✨',
   seoTitle:'Ofertas de Beleza e Cuidados – Perfumes, Cabelos e Skincare',
   description:'Promoções de perfumes, shampoos, protetor solar, hidratantes e cuidados pessoais na Shopee, Mercado Livre e Amazon.',
   intro:'Ofertas de perfumes, produtos capilares, skincare, higiene e cuidados pessoais atualizadas diariamente.'
  },
  {
   id:'suplementos',slug:'suplementos-e-saude',url:'/ofertas/suplementos-e-saude/',indexable:true,
   label:'Suplementos e Saúde',icon:'💪',
   seoTitle:'Ofertas de Suplementos e Saúde – Creatina, Whey e Vitaminas',
   description:'Promoções de creatina, whey protein, vitaminas, ômega 3 e barras de proteína na Shopee, Mercado Livre e Amazon.',
   intro:'Seleção de ofertas de creatina, whey protein, multivitamínicos, ômega 3 e suplementação esportiva.'
  },
  {
   id:'ferramentas',slug:'ferramentas-e-auto',url:'/ofertas/ferramentas-e-auto/',indexable:true,
   label:'Ferramentas e Auto',icon:'🛠️',
   seoTitle:'Ofertas de Ferramentas e Auto – Parafusadeiras e Acessórios',
   description:'Promoções de parafusadeiras, furadeiras, jogos de chaves, lavadoras de alta pressão e itens automotivos.',
   intro:'Ofertas de ferramentas elétricas e manuais, iluminação, pintura e acessórios automotivos.'
  },
  {
   id:'lazer',slug:'lazer-livros-e-mercado',url:'/ofertas/lazer-livros-e-mercado/',indexable:true,
   label:'Lazer, Livros e Mercado',icon:'🎯',
   seoTitle:'Ofertas de Lazer, Livros e Mercado – Bebidas, Pet e Mais',
   description:'Promoções de livros, papelaria, brinquedos, camping, itens pet, bebidas e mercado na Shopee, Mercado Livre e Amazon.',
   intro:'Promoções de livros, brinquedos, camping, mercado, bebidas e produtos para pets.'
  },
  {
   id:'outros',slug:'',url:'',indexable:false,
   label:'Outras Ofertas',icon:'🛍️',
   seoTitle:'Outras Ofertas',
   description:'Outras ofertas recentes no Despencou.',
   intro:'Outras promoções recentes no Despencou.'
  }
 ];
 const BY_ID=Object.fromEntries(LIST.map(c=>[c.id,c]));
 const INDEXABLE=LIST.filter(c=>c.indexable);
 const RULES=[
  ['suplementos',/\b(?:creatinas?|whey|proteinas?|protein|pre treino|bcaa|glutamina|omega 3|vitaminas?|multivitaminicos?|polivitaminicos?|complexo b|colageno|melatonina|magnesio|pasta de amendoim|barras? de proteina|hipercaloricos?|termogenicos?|coqueteleiras?|isotonicos?|eletrolitos?|probioticos?|zinco|biotina|l carnitina|beta alanina|albumina|caseina|suplementos?)\b/],
  ['beleza',/\b(?:perfumes?|colonias?|eau de|edp|edt|body splash|shower gel|o boticario|shampoos?|condicionador(?:es)?|mascaras? capilar|kit capilar|capilar|protetor(?:es)? solar|hidratantes?|serums?|cremes? facial|cremes? corporal|desodorantes?|antitranspirantes?|sabonetes?|maquiagem|batons?|batom|base liquida|rimel|corretivo|escovas? secadora|secador(?:es)? de cabelo|chapinhas?|pranchas?|barbeador(?:es)?|aparador(?:es)?|depilador(?:es)?|escovas? dental|escovas? eletrica|cremes? dental|pastas? de dente|oral b|listerine|fios? dental|enxaguantes?|oleos? corporal|oleos? capilar|gel de limpeza|agua micelar|esfoliantes?|locao|locoes|pomadas? modeladora|ceras? capilar|gloss|blush|po compacto|acetinados?)\b/],
  ['tecnologia',/\b(?:smartphones?|celular(?:es)?|iphones?|moto g\w*|motorola|redmi|poco|galaxy s\d+|galaxy a\d+|galaxy m\d+|galaxy z|galaxy tab|galaxy watch|galaxy buds|apple watch|airpods|ipads?|tablets?|notebooks?|macbooks?|laptops?|monitor(?:es)?|smart tvs?|televisor(?:es)?|televisao|tv \d+|fones?|headsets?|earbuds|caixas? de som|soundbars?|boombox|mouses?|teclados?|smartwatch(?:es)?|watch\d|alexa|echo dot|echo show|fire tv|chromecast|consoles?|ps5|playstation|xbox|nintendo|controles?|dualsense|joysticks?|ssds?|nvme|pendrives?|cartoes? de memoria|cartao de memoria|microsd|roteador(?:es)?|repetidor(?:es)?|carregador(?:es)?|power banks?|cabos? usb|hubs? usb|suportes? tv|webcams?|impressoras?|cameras?|gopro|drones?|kindles?|microfones?|placas? de video|memorias? ram|processador(?:es)?|gabinetes?|coolers?|nobreaks?|estabilizador(?:es)?|adaptador(?:es)?|bluetooth)\b/],
  ['ferramentas',/\b(?:parafusadeiras?|furadeiras?|chaves? boca|chaves? de fenda|jogo de chaves?|alicates?|serras?|trenas?|maletas? de ferramentas|ferramentas?|lavadoras? de alta pressao|tintas? acrilica|compressor(?:es)?|pneus?|oleos? motor|lampadas?|lanternas?|filtros? de linha|protetor(?:es)? de surtos|extensoes? eletrica|multimetros?|esmerilhadeiras?|lixadeiras?|marteletes?|soprador(?:es)?|soldas?|fitas? isolante|silicones?|escadas?|cadeados?|fechaduras?|automotivos?|capacetes?|calibrador(?:es)?)\b/],
  ['casa',/\b(?:air fryer|airfryer|fritadeiras?|fogoes?|fogao|cooktops?|fornos?|geladeiras?|refrigerador(?:es)?|freezers?|micro ondas|microondas|depurador(?:es)?|coifas?|lavadoras?|lava e seca|maquinas? de lavar|aspirador(?:es)?|cafeteiras?|liquidificador(?:es)?|batedeiras?|mixers?|processador(?:es)? de alimentos|sanduicheiras?|torradeiras?|chaleiras?|panelas?|frigideiras?|cacarolas?|faqueiros?|talher(?:es)?|pratos?|copos?|canecas?|garrafas? termica|garrafas?|squeezes?|potes?|lixeiras?|toalhas?|lencois?|lencol|edredons?|edredom|cobertor(?:es)?|travesseiros?|colchoes?|colchao|escrivaninhas?|cadeiras?|mesas?|sofas?|estantes?|armarios?|guarda roupas?|ventilador(?:es)?|ar condicionado|climatizador(?:es)?|umidificador(?:es)?|aquecedor(?:es)?|ferros? de passar|vaporizador(?:es)?|purificador(?:es)?|filtros? de agua|papeis? higienico|papel higienico|sabao|saboes|detergentes?|amaciantes?|desinfetantes?|alvejantes?|esponjas?|vassouras?|mops?|rodos?|varais?|varal|cabides?|organizador(?:es)?|cestos?|tapetes?|cortinas?|almofadas?|luminarias?|abajur(?:es)?|chuveiros?|torneiras?|duchas?)\b/],
  ['moda',/\b(?:tenis|chuteiras?|camisetas?|camisas?|regatas?|bermudas?|shorts?|calcas?|leggings?|cuecas?|calcinhas?|sutias?|meias?|moletons?|moletom|jaquetas?|casacos?|blusas?|vestidos?|saias?|chinelos?|havaianas|sandalias?|botas?|sapatos?|sapatenis|mocassins?|rasteiras?|relogios?|mochilas?|bolsas?|malas?|carteiras?|cintos?|bones?|chapeus?|polos?|conjuntos? fitness|conjuntos? de roupas|top fitness|pijamas?|roupoes?|roupao|oculos de sol|corta vento|sueter(?:es)?|cardigans?|blazers?|jeans|sarja|dry fit|guarda chuvas?)\b/],
  ['lazer',/\b(?:livros?|cadernos?|canetas?|lapis|estojos?|papelaria|pokemon|tcg|boosters?|figurinhas?|panini|brinquedos?|legos?|bonecas?|bonecos?|carrinhos?|jogos? de tabuleiro|baralhos?|uno|bicicletas?|bikes?|halter(?:es)?|anilhas?|cordas? de pular|bolas?|camping|barracas?|varas? de pesca|molinetes?|racoes?|racao|pets?|cachorros?|gatos?|areia higienica|fraldas?|lencos? umedecidos?|mamadeiras?|chupetas?|whiskys?|whiskeys?|vinhos?|cervejas?|vodkas?|gins?|licores?|energeticos?|red bull|cafes?|capsulas?|chocolates?|panettones?|panetones?|biscoitos?|bolachas?|azeites?|arroz|feijao|macarrao|molhos?|ketchup|mostarda|snacks?|doces?|balas?)\b/]
 ];
 function normalize(text){
  return String(text||'').replace(/[\u200B-\u200F\u2060\uFEFF]/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 }
 function classify(item){
  const title=normalize(typeof item==='string'?item:item&&item.title);
  for(const [id,pattern] of RULES){if(pattern.test(title))return id;}
  return 'outros';
 }
 function byId(id){return BY_ID[id]||null;}
 function label(id){return (BY_ID[id]||BY_ID.outros).label;}
 function icon(id){return (BY_ID[id]||BY_ID.outros).icon;}
 function url(id){return (BY_ID[id]&&BY_ID[id].url)||'';}
 function isHighlight(item){
  const text=normalize(typeof item==='string'?item:`${item&&item.description||''} ${item&&item.title||''}`);
  return /\bmenor\s+preco\b/.test(text);
 }
 function group(items){
  const buckets=new Map(LIST.map(c=>[c.id,[]]));
  for(const item of items){
   const id=classify(item);
   buckets.get(id).push(item);
  }
  return LIST.map(c=>({...c,items:buckets.get(c.id)})).filter(c=>c.items.length>0);
 }
 const api={list:LIST,indexable:INDEXABLE,byId,classify,label,icon,url,isHighlight,group,normalize};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DespencouCategories=api;
})(typeof window!=='undefined'?window:globalThis);