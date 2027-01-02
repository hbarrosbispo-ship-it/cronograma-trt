// Busca no texto dos capítulos da Biblioteca (02/01/2027).
// A lista (leitor.html sem ?doc) e o capítulo aberto dividem o texto em trechos do MESMO jeito: o link leva o número do trecho achado (?busca=termo&n=N&ini=começo).
// Nada aqui muda o texto do capítulo: o destaque usa a API de realce do navegador, que não entra no que é salvo.
window.BuscaTexto=(()=>{
  const BLOCO='p,li,td,th,h1,h2,h3,h4,h5,h6,blockquote,summary,div';
  const FORA='nav.tud-sum,.inc-badge,.inc-anc,script,style';
  const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
  const limpa=s=>(s||'').replace(/["“”]/g,' ').replace(/\s+/g,' ').trim();
  // trechos = pedaços seguidos de texto do mesmo bloco (parágrafo, item, célula)
  function trechos(raiz){
    const out=[];let pg=0;
    for(const topo of raiz.children){
      if(topo.matches(FORA))continue;
      if(topo.dataset.pg)pg=+topo.dataset.pg;
      const w=document.createTreeWalker(topo,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeType===1&&n.matches(FORA)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
      let at=null;
      for(let n=w.currentNode;n;n=w.nextNode()){
        if(n.nodeType===1){if(n.tagName==='BR'&&at)at.nos.push(null);continue}
        const b=n.parentElement.closest(BLOCO)||topo;
        if(!at||at.el!==b){at={el:b,topo,pg,nos:[]};out.push(at)}
        at.nos.push(n)}}
    return out.map(t=>{t.txt=t.nos.map(n=>n?n.data:' ').join('').normalize('NFC').replace(/\s+/g,' ').trim();return t}).filter(t=>t.txt)}
  const casa=(nt,termo,modo)=>modo==='frase'?nt.includes(termo):termo.split(' ').every(p=>nt.includes(p));
  const alvos=(termo,modo)=>modo==='frase'?[termo]:termo.split(' ');
  // índice de um capítulo: só texto, sem guardar o HTML
  function indexar(html){
    const corpo=new DOMParser().parseFromString(html,'text/html').body;
    return trechos(corpo).map(t=>({txt:t.txt,n:norm(t.txt),pg:t.pg,tit:/^H[1-6]$/.test(t.el.tagName)}))}
  function achar(ix,termo,modo){let k=0;const r=[];for(const t of ix)if(casa(t.n,termo,modo))r.push({t,k:k++});return r}
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  // pedaço do trecho em volta do termo, com o termo marcado
  function amostra(t,termo,modo){
    const txt=t.txt,mesma=t.n.length===txt.length,als=alvos(termo,modo);
    if(!mesma)return esc(txt.slice(0,220))+(txt.length>220?'…':'');
    const p0=Math.min(...als.map(a=>t.n.indexOf(a)));
    let a=Math.max(0,p0-90),b=Math.min(txt.length,p0+termo.length+130);
    if(a)a=txt.indexOf(' ',a)+1||a;if(a>p0)a=p0;
    if(b<txt.length){const e=txt.lastIndexOf(' ',b);if(e>p0+termo.length)b=e}
    const marca=new Uint8Array(txt.length);
    als.forEach(x=>{for(let i=t.n.indexOf(x);i>=0;i=t.n.indexOf(x,i+x.length))marca.fill(1,i,i+x.length)});
    let h='';for(let i=a;i<b;){let j=i;while(j<b&&marca[j]===marca[i])j++;const s=esc(txt.slice(i,j));h+=marca[i]?'<mark>'+s+'</mark>':s;i=j}
    return (a?'… ':'')+h+(b<txt.length?' …':'')}
  // posições do termo dentro do trecho, no documento aberto
  function faixas(t,termo,modo){
    let s='';const mapa=[];
    t.nos.forEach(n=>{
      if(!n){if(s&&!s.endsWith(' ')){s+=' ';mapa.push(null)}return}
      for(let i=0;i<n.data.length;i++){const c=norm(n.data[i]);if(c===' '&&s.endsWith(' '))continue;for(const x of c){s+=x;mapa.push([n,i])}}});
    const out=[];
    alvos(termo,modo).forEach(a=>{for(let i=s.indexOf(a);i>=0;i=s.indexOf(a,i+a.length)){
      const x=mapa[i],y=mapa[i+a.length-1];if(!x||!y)continue;
      const r=document.createRange();r.setStart(x[0],x[1]);r.setEnd(y[0],y[1]+1);out.push(r)}});
    return out}
  // no capítulo aberto: acha o trecho do link
  function localizar(folha,busca,k,ini){
    const termo=norm(limpa(busca));if(!termo)return null;
    const ts=trechos(folha).map(t=>({...t,n:norm(t.txt)}));
    for(const modo of ['frase','palavras']){
      const l=ts.filter(t=>casa(t.n,termo,modo));if(!l.length)continue;
      const bate=t=>!ini||t.n.startsWith(ini);
      const alvo=(l[k]&&bate(l[k])&&l[k])||l.find(bate)||l[k]||l[0];
      return {alvo,faixas:faixas(alvo,termo,modo)}}
    return null}
  return {norm,limpa,indexar,achar,amostra,localizar}
})();
