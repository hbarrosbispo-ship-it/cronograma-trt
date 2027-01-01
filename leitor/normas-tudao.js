// Tudões: ler o artigo, a súmula, a OJ ou a tese citada ao parar o mouse em cima (no celular, tocando).
// O reconhecimento está em citacoes.js; os textos, em leitor/normas/ (gerados por Sistema do cronograma/normas-tudao/gerar_normas.py).
// O sublinhado é só visual (CSS Highlight API): nada é escrito no Tudão, então não entra no que é salvo nem atrapalha grifo, edição ou pacotes.
(function () {
  const doc = new URLSearchParams(location.search).get('doc') || '';
  if (!/^tudao-/.test(doc) || !window.Citacoes) return;
  const C = window.Citacoes, $id = i => document.getElementById(i), folha = $id('folha'), DIR = 'leitor/normas/';
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lei = t => esc(t).replace(/(\d)[o°](?![\wÀ-ú])/g, '$1º').replace(/\b([Nn])o (?=\d)/g, '$1º '); // o Planalto escreve "§ 1o" e "Lei no 13.467"
  let LE = {}, META = {}, JU = new Set(), porNo = new WeakMap(), arq = {};

  // Norma principal de cada matéria: botão na barra de cima
  const PRINCIPAIS = { 'tudao-dco': ['cf-1988', 'lei-9868', 'lei-9882'], 'tudao-dci': ['cc-2002', 'lindb', 'lei-8009'], 'tudao-dpc': ['cpc-2015', 'lei-9099', 'lei-12016', 'lei-7347'], 'tudao-dpt': ['clt', 'cpc-2015', 'lei-11419', 'lc-75'], 'tudao-dt': ['clt', 'cf-1988', 'lei-8036', 'lei-6019'],
    'tudao-dct': ['clt', 'lei-7783', 'cf-1988'], 'tudao-da': ['cf-1988', 'lei-8112', 'lei-14133', 'lei-9784', 'lei-8429', 'lei-13869', 'lei-12527', 'lei-13709', 'lei-13460', 'lei-13019'], 'tudao-pcd': ['lei-13146', 'lei-10098', 'lei-10048', 'lei-7853'], 'tudao-dh': ['cadh', 'pidcp', 'pidesc', 'roma'], 'tudao-leg': ['lei-11416'] };

  const css = document.createElement('style');
  css.textContent = `
::highlight(cit){text-decoration:underline dotted #7d9cc4 1.3px;text-underline-offset:3px}
#citPop{position:fixed;z-index:890;box-sizing:border-box;width:min(560px,calc(100vw - 20px));max-height:min(60vh,520px);display:flex;flex-direction:column;background:#fff;color:#1f2937;border:1px solid #b9c4d6;border-top:4px solid #305496;border-radius:8px;box-shadow:0 8px 28px rgba(20,35,60,.28);font:15px/1.5 Arial,sans-serif;text-align:left}
#citPop[hidden],#citMenu[hidden]{display:none}
#citPop .cab{display:flex;gap:8px;align-items:center;padding:9px 14px 7px;border-bottom:1px solid #e3e9f2}
#citPop .cab b{flex:1;font-size:16px;color:#1f3864}
#citPop .cab button,#citPop .mais{border:0;background:#eef3fb;color:#1f3864;border-radius:5px;padding:4px 9px;font:14px Arial,sans-serif;cursor:pointer}
#citPop .txt{overflow:auto;padding:8px 14px 10px;overscroll-behavior:contain}
#citPop .txt p{margin:.4em 0}
#citPop .n1{padding-left:14px}#citPop .n2{padding-left:28px}#citPop .n3{padding-left:42px}
#citPop .alvo{background:#fff6d6;box-shadow:-4px 0 0 #e0b93c}
#citPop .pulo{color:#8a94a3}
#citPop .tit{font-weight:bold}
#citPop .av{background:#fdecec;color:#8c1d18;border-radius:5px;padding:5px 9px}
#citPop .nota{color:#5b6472;font-size:13px}
#citPop .pe{padding:7px 14px 9px;border-top:1px solid #e3e9f2;font-size:13.5px}
#citPop .pe a{color:#1d4f91}
#citMenu{position:fixed;z-index:891;background:#fff;border:1px solid #b9c4d6;border-radius:8px;box-shadow:0 8px 24px rgba(20,35,60,.25);padding:6px;max-height:70vh;overflow:auto}
#citMenu a{display:block;padding:8px 14px;color:#1f3864;text-decoration:none;font:15px Arial,sans-serif;border-radius:5px}
#citMenu a:hover,#citMenu a:focus{background:#eef3fb}
@media(max-width:520px){#btnNorma span{display:none}}
@media print{#citPop,#citMenu{display:none!important}::highlight(cit){text-decoration:none}}`;
  document.head.appendChild(css);
  const pop = document.createElement('div'); pop.id = 'citPop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Texto citado');
  document.body.append(pop);

  // ---- o que existe guardado
  const sub = (s, id) => s.has(id) || [...s].some(x => x.startsWith(id + '.') || x.endsWith('.' + id)) || (id[0] === '§' && sub(s, id.slice(1)));
  const tem = (l, a, subs) => !!(LE[l] && LE[l][a] && (subs || []).every(x => x.id ? sub(LE[l][a], x.id) : sub(LE[l][a], x.de) && sub(LE[l][a], x.ate)));

  // ---- acha e sublinha as citações
  const BLOCO = 'p,li,td,th,h1,h2,h3,h4,h5,h6,div,summary,blockquote';
  function marcar() {
    porNo = new WeakMap(); const faixas = [], cad = [null, null, null], jt = [null, null, null];
    const base = { padrao: C.PADRAO[doc] || null, trib: C.TRIBP[doc] || null, tem, temJ: k => JU.has(k) };
    const w = document.createTreeWalker(folha, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('nav,script,style,.inc-anc') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let bl = null, nos = [], n;
    const fecha = () => {
      if (!nos.length) return; const ns = nos; nos = [];
      const t = ns.map(x => x.data).join(''); if (!t.trim()) return;
      const hm = /^H([234])$/.exec(bl.tagName), ctx = { ...base, cadeia: [], juris: [jt[2], jt[1], jt[0]].filter(Boolean) };
      if (hm) {
        const k = +hm[1] - 2; ctx.cadeia = cad.slice(0, k).reverse().filter(Boolean); ctx.juris = jt.slice(0, k).reverse().filter(Boolean);
        for (let i = k; i < 3; i++) cad[i] = jt[i] = null;
        const L = C.leisDoTitulo(t, ctx); cad[k] = L.length ? L : null; jt[k] = C.jurisDoTitulo(t, ctx);
      } else ctx.cadeia = [cad[2], cad[1], cad[0]].filter(Boolean);
      for (const c of C.citar(t, ctx)) {
        const l = c.tipo === 'art' ? c.arts : c.itens;
        l.forEach((a, i) => {
          let alvo;
          if (c.tipo === 'art') { const ok = tem(c.lei, a.art, a.subs); if (!tem(c.lei, a.art) || (!ok && /titulo|padrao|frase/.test(c.como))) return; alvo = { lei: c.lei, art: a.art, subs: a.subs, ate: a.ate, falta: !ok }; }
          else { if (!JU.has(c.pre + a.n)) return; alvo = { jur: c.pre + a.n, it: a.it }; }
          poe(ns, i ? a.ini : c.ini, i === l.length - 1 ? c.fim : a.fim, alvo);
        });
      }
    };
    const poe = (ns, de, ate, alvo) => {
      let p = 0;
      for (const x of ns) {
        const a = Math.max(de - p, 0), b = Math.min(ate - p, x.data.length); p += x.data.length;
        if (a >= b) continue;
        const r = new Range(); r.setStart(x, a); r.setEnd(x, b); faixas.push(r);
        if (!porNo.has(x)) porNo.set(x, []); porNo.get(x).push({ a, b, r, alvo });
      }
    };
    while ((n = w.nextNode())) { const b = n.parentElement.closest(BLOCO) || folha; if (b !== bl) { fecha(); bl = b; } nos.push(n); }
    fecha();
    if (window.CSS && CSS.highlights && window.Highlight) { const h = new Highlight(...faixas); h.priority = -2; CSS.highlights.set('cit', h); }
  }
  let timer = null; const agendar = () => { clearTimeout(timer); timer = setTimeout(marcar, 700); };

  // ---- o que está embaixo do ponteiro
  function noPonto(x, y) {
    let no, pos;
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { no = p.offsetNode; pos = p.offset; } }
    else if (document.caretRangeFromPoint) { const p = document.caretRangeFromPoint(x, y); if (p) { no = p.startContainer; pos = p.startOffset; } }
    const l = no && porNo.get(no); if (!l) return null;
    return l.find(s => pos >= s.a && pos <= s.b && [...s.r.getClientRects()].some(q => x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 2 && y <= q.bottom + 2)) || null;
  }

  // ---- texto
  const ler = k => arq[k] || (arq[k] = fetch(DIR + k + '.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete arq[k]; throw e; }));
  function citados(itens, subs) { // ids citados, com os filhos de cada um
    const s = new Set(), ids = itens.map(i => i[0]);
    const casa = id => { let l = ids.filter(x => x === id || x.startsWith(id + '.')); if (!l.length) l = ids.filter(x => x.endsWith('.' + id)); if (!l.length && id[0] === '§') l = casa(id.slice(1)); return l; };
    for (const u of subs || []) {
      if (u.id) casa(u.id).forEach(x => s.add(x));
      else { const a = ids.indexOf(casa(u.de)[0]), f = casa(u.ate), b = ids.indexOf(f[f.length - 1]); if (a >= 0) for (let i = a; i <= b; i++) s.add(ids[i]); }
    }
    return s;
  }
  function artigo(num, itens, subs, inteiro) {
    const alvo = citados(itens, subs), tam = itens.reduce((s, i) => s + i[2].length, 0), curto = tam <= 1500 || !alvo.size && tam <= 3500;
    const mostra = i => inteiro || curto || i[0] === 'caput' || alvo.has(i[0]) || [...alvo].some(a => a.startsWith(i[0] + '.'));
    let h = '', pulou = false, cortou = false;
    for (const i of itens) {
      if (!inteiro && !curto && !alvo.size && h.length > 2500 || !mostra(i)) { if (!pulou) h += '<p class="pulo">[...]</p>'; pulou = cortou = true; continue; }
      const niv = i[0] === 'caput' ? 0 : Math.min(3, i[0].split('.').length - (/^[§P]/.test(i[0]) ? 1 : 0)); pulou = false;
      h += '<p class="n' + niv + (alvo.has(i[0]) ? ' alvo' : '') + '">' + (i[0] === 'caput' ? '<b>Art. ' + num + '.</b> ' : i[1] ? '<b>' + lei(i[1]) + '</b> ' : '') + lei(i[2]) + '</p>';
    }
    return h + (cortou ? '<p><button class="mais">Ver o artigo inteiro</button></p>' : '');
  }
  const rotArt = a => { const m = /^(\d+)(.*)$/.exec(a), n = +m[1]; return (n < 10 ? n + 'º' : n.toLocaleString('pt-BR')) + m[2]; };
  const ancora = a => '#art' + a.toLowerCase().replace('-', '');
  async function conteudo(alvo, inteiro) {
    if (alvo.jur) {
      const j = (await ler('juris'))[alvo.jur], it = new Set(alvo.it);
      return { tit: j.r, txt: (j.c ? '<p class="av">Cancelada. Ela não vale mais.</p>' : '') + (j.t ? '<p class="tit">' + esc(j.t) + '</p>' : '') + j.x.map(p => { const m = /^([IVX]+)\b\s*[-–.)]/.exec(p); return '<p' + (m && it.has(m[1]) ? ' class="alvo"' : '') + '>' + esc(p) + '</p>'; }).join(''), pe: '' };
    }
    const d = await ler(alvo.lei), M = META[alvo.lei], chaves = Object.keys(d);
    let arts = [alvo.art], corte = 0;
    if (alvo.ate) {
      const v = a => { const m = /^(\d+)(?:-([A-Z]+))?$/.exec(a); return +m[1] * 1000 + (m[2] ? m[2].split('').reduce((s, c) => s * 27 + c.charCodeAt(0) - 64, 0) : 0); };
      arts = chaves.filter(a => v(a) >= v(alvo.art) && v(a) <= v(alvo.ate)).sort((a, b) => v(a) - v(b)); if (arts.length > 15) { corte = arts.length - 15; arts = arts.slice(0, 15); }
    }
    return {
      tit: (alvo.ate ? 'Arts. ' + rotArt(alvo.art) + ' a ' + rotArt(alvo.ate) : 'Art. ' + rotArt(alvo.art)) + ' · ' + M.nome,
      txt: (alvo.falta ? '<p class="nota">O trecho exato citado não foi achado no texto guardado. Veja o artigo.</p>' : '') + arts.map(a => artigo(rotArt(a), d[a], a === alvo.art ? alvo.subs : [], inteiro || arts.length > 1)).join('') + (corte ? '<p class="nota">Há mais ' + corte + ' artigos neste intervalo. Abra a norma para ver todos.</p>' : '') + (M.parcial ? '<p class="nota">Desta norma, só estão guardados os trechos já cobrados.</p>' : ''),
      pe: M.url ? '<a href="' + M.url + ancora(alvo.art) + '" target="_blank" rel="noopener">Abrir ' + esc(M.nome) + ' no Planalto ↗</a>' : ''
    };
  }

  // ---- janela
  let atual = null, fixo = false, tAbre = null, tFecha = null, vez = 0;
  const fechar = () => { clearTimeout(tAbre); clearTimeout(tFecha); tFecha = null; vez++; pop.hidden = true; atual = null; fixo = false; };
  function lugar(x, y, rs) {
    const q = rs.find(q => y >= q.top - 2 && y <= q.bottom + 2) || rs[0], w = pop.offsetWidth, h = pop.offsetHeight, emb = innerHeight - q.bottom - 14, cima = q.top - 14;
    pop.style.left = Math.max(10, Math.min(x - 60, document.documentElement.clientWidth - w - 10)) + 'px';
    pop.style.maxHeight = '';
    if (h <= emb || emb >= cima) { pop.style.top = q.bottom + 5 + 'px'; pop.style.bottom = ''; if (h > emb) pop.style.maxHeight = emb + 'px'; }
    else { pop.style.top = ''; pop.style.bottom = innerHeight - q.top + 5 + 'px'; if (h > cima) pop.style.maxHeight = cima + 'px'; }
  }
  async function abrir(s, x, y, prende) {
    clearTimeout(tAbre); clearTimeout(tFecha); tFecha = null; if (prende) fixo = true;
    if (atual === s && !pop.hidden) return;
    atual = s; const v = ++vez, rs = [...s.r.getClientRects()]; let c;
    try { c = await conteudo(s.alvo); } catch (e) { c = { tit: 'Sem conexão', txt: '<p>Não consegui carregar o texto agora. Tente de novo.</p>', pe: '' }; }
    if (v !== vez) return;
    pop.innerHTML = '<div class="cab"><b>' + esc(c.tit) + '</b><button data-fecha aria-label="Fechar">✕</button></div><div class="txt">' + c.txt + '</div>' + (c.pe ? '<div class="pe">' + c.pe + '</div>' : '');
    pop.hidden = false; lugar(x, y, rs);
    const a = pop.querySelector('.alvo'), t = pop.querySelector('.txt'); if (a && a.offsetTop - t.offsetTop + a.offsetHeight > t.clientHeight) t.scrollTop = a.offsetTop - t.offsetTop - 30;
  }
  const sair = () => { clearTimeout(tAbre); if (!pop.hidden && !fixo && !tFecha) tFecha = setTimeout(fechar, 350); };
  let q = null;
  folha.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || e.buttons) return;
    if (q) { q = e; return; } q = e;
    requestAnimationFrame(() => {
      const e = q; q = null; const s = noPonto(e.clientX, e.clientY);
      if (!s) { abrir.alvo = null; return sair(); }
      if (s === atual && !pop.hidden) { clearTimeout(tFecha); tFecha = null; return; }
      if (fixo || s === abrir.alvo) return;
      clearTimeout(tAbre); abrir.alvo = s; tAbre = setTimeout(() => { abrir.alvo = null; abrir(s, e.clientX, e.clientY); }, 280);
    });
  });
  folha.addEventListener('pointerleave', () => { abrir.alvo = null; sair(); });
  pop.addEventListener('pointerenter', () => { clearTimeout(tFecha); tFecha = null; clearTimeout(tAbre); abrir.alvo = null; });
  pop.addEventListener('pointerleave', sair);
  folha.addEventListener('click', e => {
    const sel = getSelection(); if (sel && !sel.isCollapsed) return; // selecionando para grifar
    const s = noPonto(e.clientX, e.clientY); if (s) { if (fixo && s !== atual) fechar(); abrir(s, e.clientX, e.clientY, true); } else fechar();
  });
  pop.addEventListener('click', async e => {
    if (e.target.closest('[data-fecha]')) return fechar();
    if (e.target.closest('.mais') && atual) { fixo = true; const c = await conteudo(atual.alvo, true); pop.querySelector('.txt').innerHTML = c.txt; const a = pop.querySelector('.alvo'); if (a) a.scrollIntoView({ block: 'nearest' }); }
  });
  folha.addEventListener('keydown', e => { if (!/^(Control|Shift|Alt|Meta)$/.test(e.key)) fechar(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { fechar(); menu.hidden = true; } });
  addEventListener('scroll', e => { if (!pop.hidden && !pop.contains(e.target)) fechar(); }, true);
  document.addEventListener('mousedown', e => { if (!pop.hidden && !e.target.closest('#citPop,#folha')) fechar(); if (!menu.hidden && !e.target.closest('#citMenu,#btnNorma')) menu.hidden = true; });

  // ---- botão da norma da matéria
  const menu = document.createElement('div'); menu.id = 'citMenu'; menu.hidden = true; document.body.append(menu);
  function botao() {
    const l = (PRINCIPAIS[doc] || []).filter(k => META[k] && META[k].url); if (!l.length) return;
    const b = document.createElement('button'); b.id = 'btnNorma'; b.innerHTML = '⚖️ ' + (l.length > 1 ? '<span>Normas </span>▾' : esc(META[l[0]].nome)); b.title = 'Abrir a norma da matéria no Planalto';
    menu.innerHTML = l.map(k => '<a href="' + META[k].url + '" target="_blank" rel="noopener">' + esc(META[k].nome + (ROTULO[k] ? ' (' + ROTULO[k] + ')' : '')) + ' ↗</a>').join('');
    menu.onclick = () => { menu.hidden = true; };
    b.onclick = () => { if (l.length === 1) return open(META[l[0]].url, '_blank', 'noopener'); menu.hidden = !menu.hidden; const r = b.getBoundingClientRect(); menu.style.top = r.bottom + 6 + 'px'; menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + 'px'; };
    $id('btnRib').before(b);
  }
  const ROTULO = { 'lei-9868': 'ADI e ADC', 'lei-9882': 'ADPF', 'lei-8009': 'bem de família', 'lei-9099': 'JEC', 'lei-12016': 'MS', 'lei-7347': 'ACP', 'lei-11419': 'processo eletrônico', 'lc-75': 'MPU', 'lei-8036': 'FGTS', 'lei-6019': 'terceirização', 'lei-7783': 'greve', 'lei-8112': 'servidores', 'lei-14133': 'licitações', 'lei-9784': 'processo administrativo', 'lei-8429': 'improbidade', 'lei-13869': 'abuso de autoridade', 'lei-12527': 'LAI', 'lei-13709': 'LGPD', 'lei-13460': 'usuários', 'lei-13019': 'OSC', 'lei-13146': 'EPD', 'lei-10098': 'acessibilidade', 'lei-10048': 'prioridade', 'lei-11416': 'carreiras do PJU' };

  (async () => {
    let I; try { I = await (await fetch(DIR + 'indice.json', { cache: 'no-cache' })).json(); } catch (e) { console.warn('normas:', e); return; }
    META = I.leis; JU = new Set(I.juris.split(' '));
    for (const k in I.leis) { LE[k] = {}; for (const a in I.leis[k].arts) LE[k][a] = new Set(I.leis[k].arts[a].split(' ')); }
    botao(); marcar();
    new MutationObserver(agendar).observe(folha, { childList: true, subtree: true, characterData: true });
  })();
})();
