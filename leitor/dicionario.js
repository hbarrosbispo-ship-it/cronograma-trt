// Dicionário do Tudão de Português (leitor/docs/dicionario-port.json).
// O termo fica sublinhado com pontinhos e o clique abre a explicação. O sublinhado é só visual (CSS Highlight API):
// nada é escrito no texto do Tudão, então não entra no que é salvo nem atrapalha grifo, edição ou pacotes.
(function () {
  const doc = new URLSearchParams(location.search).get('doc');
  const DIC = { 'tudao-port': 'dicionario-port' }[doc];
  if (!DIC) return;
  const $id = i => document.getElementById(i), folha = $id('folha');
  let D = [], porForma = new Map(), RX = null, achados = [], pilha = [];
  const semAc = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const css = document.createElement('style');
  css.textContent = `
::highlight(dic){text-decoration:underline dotted #2f6fb3 1.5px}
#dicPop,#dicLista{font:15px/1.5 Arial,sans-serif;color:#1f2937;background:#fff;z-index:900;box-sizing:border-box}
#dicPop{position:fixed;width:min(440px,calc(100vw - 20px));max-height:min(70vh,560px);overflow:auto;border:1px solid #b9c4d6;border-top:4px solid #2f6fb3;border-radius:8px;box-shadow:0 8px 28px rgba(20,35,60,.28);padding:12px 16px 14px}
#dicPop[hidden],#dicLista[hidden]{display:none}
.dic-cab{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.dic-cab b{font-size:17px;flex:1}
.dic-cab button{border:0;background:#eef3fb;color:#1f3864;border-radius:5px;padding:4px 9px;font:14px Arial,sans-serif;cursor:pointer}
.dic-v p{margin:.45em 0}
.dic-v .rot{display:block;font-weight:bold;color:#2f5b91;font-size:13px}
.dic-v .ex{border-left:3px solid #c9d7ea;padding:2px 0 2px 10px}
.dic-v .fonte{color:#5b6472;font-size:13px}
.dic-v button.t{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;text-decoration:underline dotted #2f6fb3 1.5px;text-underline-offset:2px}
#dicLista{position:fixed;top:0;right:0;bottom:0;width:min(460px,100vw);border-left:1px solid #b9c4d6;box-shadow:-6px 0 24px rgba(20,35,60,.2);display:flex;flex-direction:column}
#dicLista header{padding:12px 16px;border-bottom:1px solid #d9e0ea}
#dicLista input{width:100%;box-sizing:border-box;padding:8px 10px;font:15px Arial,sans-serif;border:1px solid #9fb0c8;border-radius:6px;margin-top:6px}
#dicItens{overflow:auto;padding:4px 16px 30px;flex:1}
#dicItens h4{margin:16px 0 4px;color:#2f5b91;font-size:14px}
#dicItens details{border-bottom:1px solid #e5eaf1}
#dicItens summary{cursor:pointer;padding:8px 2px;font-weight:bold}
#dicItens .dic-v{padding:0 4px 10px 14px}
@media print{#dicPop,#dicLista{display:none!important}}`;
  document.head.appendChild(css);

  const pop = document.createElement('div'); pop.id = 'dicPop'; pop.hidden = true; pop.setAttribute('role', 'dialog');
  const lista = document.createElement('div'); lista.id = 'dicLista'; lista.hidden = true;
  lista.innerHTML = '<header><div class="dic-cab"><b>Dicionário de Português</b><button data-fecha>Fechar</button></div><input type="search" placeholder="Procurar um termo" aria-label="Procurar um termo"></header><div id="dicItens"></div>';
  document.body.append(pop, lista);

  // Termos de outros verbetes dentro da explicação também abrem com clique (1ª vez que aparecem no verbete)
  function ligar(html, dono, usados) {
    return html.split(/(<[^>]+>)/).map(p => p.startsWith('<') ? p : p.replace(RX, f => {
      const v = porForma.get(f.toLowerCase());
      if (!v || v === dono || usados.has(v)) return f;
      usados.add(v); return '<button class="t" data-termo="' + esc(v.termo) + '">' + f + '</button>';
    })).join('');
  }
  function corpo(v) {
    const u = new Set(), l = t => ligar(t, v, u);
    return '<div class="dic-v"><p><span class="rot">O que é</span>' + l(v.oque) + '</p><p><span class="rot">Como reconhecer</span>' + l(v.reconhecer) + '</p>'
      + '<p><span class="rot">' + (v.exemplos.length > 1 ? 'Exemplos' : 'Exemplo') + '</span></p>'
      + v.exemplos.map(e => '<p class="ex">"' + e.frase + '" <span class="fonte">(' + (e.fonte || 'exemplo criado para explicar') + ')</span><br>' + l(e.nota) + '</p>').join('')
      + (v.confunda ? '<p><span class="rot">Não confunda</span>' + l(v.confunda) + '</p>' : '') + '</div>';
  }
  function abrir(v, x, y) {
    pop.innerHTML = '<div class="dic-cab">' + (pilha.length ? '<button data-volta>← Voltar</button>' : '') + '<b>' + esc(v.termo) + '</b><button data-lista>Ver todos</button><button data-fecha aria-label="Fechar">✕</button></div>' + corpo(v);
    pop._v = v; pop.hidden = false; pop.scrollTop = 0;
    if (x === undefined) { const r = pop.getBoundingClientRect(); y = r.top; pop.style.top = Math.max(8, Math.min(y, innerHeight - pop.offsetHeight - 8)) + 'px'; return; }
    const w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(10, Math.min(x - 40, innerWidth - w - 10)) + 'px';
    pop.style.top = (y + 18 + h < innerHeight ? y + 18 : Math.max(8, y - h - 18 > 0 ? y - h - 18 : innerHeight - h - 8)) + 'px';
  }
  const fechar = () => { pop.hidden = true; pilha = []; };

  function marcar() {
    achados = [];
    const vistos = new Map(); // bloco -> verbetes já sublinhados nele
    const secao = new Map(); let hs = null; // 'Verbo' aparece demais: só uma vez por tópico ou questão
    for (const e of folha.children) { if (/^H[1-4]$/.test(e.tagName) || !hs) hs = e; secao.set(e, hs); }
    const blocoDe = (n, v) => { if (v.termo !== 'Verbo') return n.parentElement.closest('p,li,td,div') || folha; let e = n.parentElement; while (e.parentElement && e.parentElement !== folha) e = e.parentElement; return e.matches('.ecq') ? e : secao.get(e) || folha; };
    const w = document.createTreeWalker(folha, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('nav,h1,h2,h3,h4,.ec-ref,.ec-gab-t') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n;
    while ((n = w.nextNode())) {
      RX.lastIndex = 0; let m;
      while ((m = RX.exec(n.data))) {
        const v = porForma.get(m[0].toLowerCase()), b = blocoDe(n, v);
        if (!vistos.has(b)) vistos.set(b, new Set());
        if (vistos.get(b).has(v)) continue;
        vistos.get(b).add(v);
        const r = new Range(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); achados.push({ r, v });
      }
    }
    if (window.CSS && CSS.highlights && window.Highlight) { const h = new Highlight(...achados.map(a => a.r)); h.priority = -1; CSS.highlights.set('dic', h); }
  }
  let timer = null; const agendar = () => { clearTimeout(timer); timer = setTimeout(marcar, 500); };

  function montarLista(q) {
    const alvo = semAc(q || '').trim(), it = $id('dicItens');
    const l = D.filter(v => !alvo || v.formas.concat(v.termo).some(f => semAc(f).includes(alvo)));
    const gs = [...new Set(D.map(v => v.grupo))];
    it.innerHTML = gs.map(g => { const vs = l.filter(v => v.grupo === g).sort((a, b) => a.termo.localeCompare(b.termo, 'pt')); return vs.length ? '<h4>' + g + '</h4>' + vs.map(v => '<details' + (alvo && l.length === 1 ? ' open' : '') + '><summary>' + esc(v.termo) + '</summary>' + corpo(v) + '</details>').join('') : ''; }).join('') || '<p>Nenhum termo encontrado.</p>';
  }
  function abrirLista() { fechar(); lista.hidden = false; const i = lista.querySelector('input'); i.value = ''; montarLista(''); i.focus(); }

  folha.addEventListener('click', e => {
    const s = getSelection(); if (s && !s.isCollapsed) return; // selecionando para grifar
    const a = achados.find(a => a.r.startContainer.isConnected && [...a.r.getClientRects()].some(q => e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom));
    if (!a) { fechar(); return; }
    pilha = []; abrir(a.v, e.clientX, e.clientY);
  });
  function cliqueInterno(e) {
    const t = e.target.closest('button.t'); if (!t) return false;
    const v = D.find(d => d.termo === t.dataset.termo); if (!v) return false;
    if (pop.contains(t)) { pilha.push(pop._v); abrir(v); } else { pilha = []; abrir(v, e.clientX, e.clientY); }
    return true;
  }
  pop.addEventListener('click', e => {
    if (cliqueInterno(e)) return;
    if (e.target.closest('[data-fecha]')) fechar();
    else if (e.target.closest('[data-volta]')) abrir(pilha.pop());
    else if (e.target.closest('[data-lista]')) abrirLista();
  });
  lista.addEventListener('click', e => { if (cliqueInterno(e)) return; if (e.target.closest('[data-fecha]')) { lista.hidden = true; fechar(); } });
  lista.querySelector('input').addEventListener('input', e => montarLista(e.target.value));
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!pop.hidden) fechar(); else lista.hidden = true; });
  addEventListener('scroll', e => { if (e.target === document && !pop.hidden) fechar(); }, true);
  document.addEventListener('mousedown', e => { if (!pop.hidden && !e.target.closest('#dicPop,#folha,#dicLista')) fechar(); });

  (async () => {
    try { D = await (await fetch('leitor/docs/' + DIC + '.json', { cache: 'no-cache' })).json(); } catch (e) { console.warn('dicionário:', e); return; }
    D.forEach(v => v.formas.forEach(f => porForma.set(f.toLowerCase(), v)));
    const fs = [...porForma.keys()].sort((a, b) => b.length - a.length).map(f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    RX = new RegExp('(?<![\\p{L}\\p{N}-])(?:' + fs.join('|') + ')(?![\\p{L}\\p{N}-])', 'giu');
    const b = document.createElement('button'); b.id = 'btnDic'; b.textContent = '📖 Dicionário'; b.title = 'Lista de todos os termos de gramática'; b.onclick = () => lista.hidden ? abrirLista() : (lista.hidden = true);
    $id('btnRib').before(b);
    new MutationObserver(agendar).observe(folha, { childList: true, subtree: true, characterData: true });
    marcar();
  })();
})();
