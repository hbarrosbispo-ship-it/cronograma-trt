// Pacotes de acréscimo do Tudão (leitor/docs/acrescimos.json), usados pelo leitor e pelo site do cronograma.
// O Claude publica o conteúdo novo do Tudão como pacote; o primeiro a abrir (site ou Tudão) aplica cada pacote
// uma vez só sobre o texto salvo neste navegador, guardando antes uma cópia, sem apagar nada do que já existe.
// Tudo ou nada: se alguma âncora não for achada (ou for achada duas vezes), o pacote não entra e aparece um aviso.
// Operações: antes (insere html antes do título), fim_secao (no fim da seção do título), inicio_lista (itens no
// começo da primeira lista da seção), inc (soma ao data-inc do título), trocar_secao (substitui o conteúdo da seção,
// só se o texto atual dela ainda for o conferido em op.confere; se o usuário editou o trecho, o pacote não entra),
// trocar_no (substitui um único bloco da seção, quadro, lista ou parágrafo, achado pelo texto em op.confere) e
// trocar_item (tira um item de uma lista da seção, achado por op.confere, e põe op.html logo depois da lista; sem html, só tira).
// trocar_explicacao troca o texto entre o título e a primeira questão (div.ecq) ou o próximo título; as questões e os cortes ficam.
// trocar_resolucao (sem âncora) troca só a resolução da questão de código op.questao.
// Operação com "flex": true: se o trecho foi editado ou grifado, só ela fica de fora.
// tirar_secao retira o título e todo o conteúdo dele, conferido por op.confere (só a pedido do usuário).
// fundamentos (sem âncora) põe a base legal (span.fund) no fim da resposta de cada troca da banca, achada pelo texto da linha em
// op.itens ([[marcaTexto, fundamento], ...]), e deixa a resposta com inicial maiúscula; só acrescenta, então vale também com grifo.
// fontes (sem âncora) põe a fonte entre parênteses no fim de cada informação (item de lista, parágrafo ou 1ª célula da linha do quadro), antes
// do ponto final, em op.itens ([[marcaTexto, fonte, 1 se troca o parêntese que já fecha o item], ...]); também só acrescenta, então vale com
// grifo, e o item editado fica sem a fonte e entra no aviso, sem travar o pacote.
// A fonte entre parênteses que fecha cada informação fica em letra menor (span.fonte), como o fundamento das trocas (marcarFontes). Isso vale
// sozinho para todo Tudão jurídico, a cada abertura: os pacotes não precisam trazer o span.
// trocar_tudo (sem âncora) troca o documento inteiro, se o texto dele for um dos conferidos em op.confere; op.novo é o seletor que só existe no formato novo.
// limpar_fim (sem âncora) tira as páginas em branco do fim do documento.
// Súmulas, temas e afins ficam sempre abreviados na tela (SV 53, S. 331 do TST, p. único), no texto e no fundamento (span.fund); a forma
// por extenso vai em data-cheio e a conferência aceita as duas. Os pacotes podem continuar trazendo tudo por extenso.
// Pacote com "parcial": true: o trecho que o usuário editou ou grifou fica de fora e os demais entram.
(function () {
  const URL_BACKEND = 'https://script.google.com/macros/s/AKfycbwrbaghAE1EsQzcvOCsTLn-B6lYzT29bXtrA_hPVM5A0qMlxBl_dfJ4P-zFi6VjdXuVqA/exec';
  const BASE = location.pathname.replace(/[^/]*$/, ''); // pasta do site (leitor.html e index.html ficam na raiz)
  const semAc = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const nivel = h => +h.tagName[1];

  function acharTitulo(raiz, a) {
    const alvo = semAc(a.texto), tags = a.tag ? [a.tag.toUpperCase()] : ['H2', 'H3', 'H4'];
    const hs = [...raiz.querySelectorAll('h2,h3,h4')].filter(h => tags.includes(h.tagName) && formas.some(f => semAc(f(h)).startsWith(alvo)));
    return hs.length === 1 ? hs[0] : (hs.length ? 'várias' : null);
  }
  function fimDaSecao(h) {
    let n = h.nextElementSibling, ult = h;
    while (n && !(/^H[2-4]$/.test(n.tagName) && nivel(n) <= nivel(h))) { ult = n; n = n.nextElementSibling; }
    return ult;
  }
  // Conteúdo de uma seção (sem o título) e a impressão digital do texto dela
  function nosDaSecao(h) { const u = fimDaSecao(h), l = []; let n = h; while (n !== u) { n = n.nextSibling; if (!n) break; l.push(n); } return l; }
  function marcaSecao(h) { const t = semAc(nosDaSecao(h).map(n => n.textContent).join('')).replace(/ /g, ''); return t.length + ':' + hash(t); }
  function nosDaExplicacao(h) { const l = []; for (let n = h.nextSibling; n && !(n.nodeType === 1 && (/^H[2-4]$/.test(n.tagName) || n.matches('.ecq'))); n = n.nextSibling) l.push(n); return l; }
  const marcaTexto = t => { t = semAc(t).replace(/ /g, ''); return t.length + ':' + hash(t); };
  // Abreviação do Tudão inteiro: ABREV vale em todo lugar; ABREV_CORPO (termo sem número) só fora dos títulos.
  const ABREV = [
    [/[Ss]úmulas? [Vv]inculantes? (?:n[º°.o]+ )?(\d+)( do STF)?/g, 'SV $1'], [/[Ss]úmulas? (?:n[º°.o]+ )?(\d)/g, 'S. $1'],
    [/(Tema [\d.]+) de repercussão geral do STF/g, '$1 RG do STF'], [/(Tema [\d.]+) de IRR do TST/g, '$1 IRR do TST'], [/(Tema [\d.]+) dos repetitivos do STJ/g, '$1 rep. do STJ'],
    [/Informativo (?:n[º°.o]+ )?(\d)/g, 'Info $1'], [/parágrafo único/g, 'p. único'], [/Regimento Interno/g, 'RI'],
    [/Resolução (?:n[º°.o]+ )?(\d|[A-Z]{2})/g, 'Res. $1'], [/Convenção (?:n[º°.o]+ )?(\d)/g, 'Conv. $1'],
    [/Decreto-Lei (?:n[º°.o]+ )?(\d)/g, 'DL $1'], [/Decreto (?:n[º°.o]+ )?(\d)/g, 'Dec. $1'], [/Lei Complementar (?:n[º°.o]+ )?(\d)/g, 'LC $1'], [/Emenda Constitucional (?:n[º°.o]+ )?(\d)/g, 'EC $1']
  ];
  const ABREV_CORPO = [[/[Ss]úmulas [Vv]inculantes/g, 'SVs'], [/[Ss]úmula [Vv]inculante/g, 'SV'], [/Constituição Federal/g, 'CF'], [/Código de Processo Civil/g, 'CPC'], [/Código Civil/g, 'CC']];
  const troca = (t, regras) => regras.reduce((s, [de, para]) => s.replace(de, para), t);
  const abreviar = t => troca(t, ABREV), abreviarCorpo = t => troca(abreviar(t), ABREV_CORPO);
  const junta = regras => new RegExp(regras.map(r => r[0].source).join('|'), 'g');
  const RE_TIT = junta(ABREV), RE_CORPO = junta([...ABREV, ...ABREV_CORPO]);
  // Cada abreviação do texto vira <span class="ab" data-cheio="forma por extenso">; o grifo em volta continua. As questões (div.ecq) ficam
  // como a banca escreveu, e o Tudão de Português só abrevia o fundamento. Devolve o html novo, ou null se nada mudou.
  function abreviarTudo(html, slug) {
    const tmp = document.createElement('div'); tmp.innerHTML = html; let n = 0;
    for (const f of tmp.querySelectorAll('span.fund')) {
      if (f.children.length) continue; // grifado pelo usuário: fica como está
      const de = f.textContent, para = abreviar(de);
      if (para !== de) { if (!f.dataset.cheio) f.dataset.cheio = de; f.textContent = para; n++; }
    }
    if (slug !== 'tudao-port') {
      const w = document.createTreeWalker(tmp, 4), nos = []; let t; // 4 = só texto
      while ((t = w.nextNode())) if (!t.parentElement.closest('.fund,.ab,.ecq,.lit,nav')) nos.push(t);
      for (const no of nos) {
        const tit = no.parentElement.closest('h1,h2,h3,h4'), re = tit ? RE_TIT : RE_CORPO, txt = no.data, fr = document.createDocumentFragment();
        let i = 0; re.lastIndex = 0;
        for (const m of txt.matchAll(re)) {
          const s = document.createElement('span'); s.className = 'ab'; s.dataset.cheio = m[0]; s.textContent = (tit ? abreviar : abreviarCorpo)(m[0]);
          fr.append(txt.slice(i, m.index), s); i = m.index + m[0].length;
        }
        if (i) { fr.append(txt.slice(i)); no.replaceWith(fr); n++; }
      }
    }
    return n ? tmp.innerHTML : null;
  }
  // Põe em span.fonte o último parêntese de cada informação, se ele for uma fonte (artigo, súmula, tema, doutrina...); o texto não muda.
  const RE_FONTE = /^(?:Arts?\.|SVs? |S\. ?\d|Súmula|Temas? |OJs? |Doutrina|Jurisprudência|ADIs? |ADPF|ADCs? |ADO |AREs? |REs? |REsp|RMS|MS |HC |IAC|IRR|Info|Informativo|Res\.|Resolução|IN |Conv|Opinião|Casos? |Corte|Dec|DL |Lei |LC |EC |CF|CLT|CPC|CC|CDC|CADH|DUDH|PIDCP|PIDESC|STF|STJ|TST|TCU|PN |Precedente|Enunciado)/i;
  const SEM_FONTE = ['tudao-port', 'tudao-inf', 'tudao-rlm'];
  function marcarFontes(html, slug) {
    if (SEM_FONTE.includes(slug)) return null;
    const tmp = document.createElement('div'); tmp.innerHTML = html; let feitos = 0;
    for (const e of tmp.querySelectorAll('li,tr,p')) {
      if (e.closest('ul.trocas,nav,p.obs,.ecq,.lit') || e.tagName === 'P' && e.closest('li,td') || e.querySelector('ul,ol,table,.fonte')) continue;
      const alvo = e.tagName === 'TR' ? e.cells[0] : e; if (!alvo) continue;
      const m = /\(([^()]*(?:\([^()]*\)[^()]*)*)\)(?=\.?\s*$)/.exec(alvo.textContent);
      if (e.tagName === 'P' && !/\.\s*$/.test(alvo.textContent)) continue; // rótulo de grupo, não é informação
      if (!m || !RE_FONTE.test(m[1].trim()) || !alvo.textContent.slice(0, m.index).trim()) continue;
      const w = document.createTreeWalker(alvo, 4), r = document.createRange(), ini = m.index, fim = ini + m[0].length; let t, i = 0, ok = 0; // 4 = só texto
      while ((t = w.nextNode())) {
        if (ini >= i && ini < i + t.length) { r.setStart(t, ini - i); ok++; }
        if (fim > i && fim <= i + t.length) { r.setEnd(t, fim - i); ok++; break; }
        i += t.length;
      }
      if (ok !== 2) continue;
      const s = document.createElement('span'); s.className = 'fonte'; s.append(r.extractContents()); r.insertNode(s); feitos++; // o grifo que passa pela fonte é dividido e continua nela
    }
    return feitos ? tmp.innerHTML : null;
  }
  // Texto com as abreviações de volta à forma por extenso; a que o usuário mudou à mão conta como está escrita.
  function textoCheio(n, sel) {
    if (n.nodeType !== 1 || !n.matches(sel) && !n.querySelector(sel)) return n.textContent;
    const c = n.cloneNode(true);
    [c, ...c.querySelectorAll(sel)].forEach(f => { if (f.matches(sel) && abreviarCorpo(f.dataset.cheio) === f.textContent) f.textContent = f.dataset.cheio; });
    return c.textContent;
  }
  // O pacote pode ter sido conferido com o texto de hoje, só com os fundamentos abreviados ou todo por extenso
  const formas = [n => n.textContent, n => textoCheio(n, '.ab[data-cheio]'), n => textoCheio(n, '[data-cheio]')];
  const bate = (nos, marca) => formas.some(f => marcaTexto(nos.map(f).join('')) === marca);
  // grifo do usuário: marca-texto, sublinhado, riscado ou cor (negrito e tamanho de letra não contam)
  const temGrifo = n => n.nodeType === 1 && [n, ...n.querySelectorAll('*')].some(e => e.matches('mark,u,s,font') || /background|color|underline|line-through/i.test(e.getAttribute('style') || ''));
  // Aplica um pacote a um HTML; devolve {html, pulados} ou {erro}. Não grava nada.
  function aplicarPacote(html, p) {
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const pulados = [];
    for (const op of p.ops || []) {
      const erro = aplicarOp(tmp, op);
      if (erro && erro.aviso) pulados.push(erro.aviso); else if (erro && (p.parcial || op.flex)) pulados.push(erro); else if (erro) return { erro };
    }
    return { html: tmp.innerHTML, pulados };
  }
  // Apaga os n últimos caracteres do texto de um elemento, sem mexer nas marcações do resto
  function cortarFim(el, n) {
    const w = document.createTreeWalker(el, 4), nos = []; let t; // 4 = só texto
    while ((t = w.nextNode())) nos.push(t);
    while (n > 0 && nos.length) {
      t = nos.pop(); const c = Math.min(n, t.length); t.deleteData(t.length - c, c); n -= c;
      while (t !== el && !t.textContent) { const p = t.parentNode; t.remove(); t = p; }
    }
  }
  function aplicarOp(tmp, op) {
    if (op.tipo === 'trocar_tudo') { // documento inteiro em formato novo (folha da véspera): só se o texto for o que eu li e não houver grifo
      if (op.novo && tmp.querySelector(op.novo)) return; // já está no formato novo
      const nos = [...tmp.childNodes];
      if (!op.html || !(op.confere || []).some(c => bate(nos, c))) return 'o documento foi editado depois da minha leitura, então não mexi nele';
      if (nos.some(temGrifo)) return 'o documento tem grifos seus, então não mexi nele';
      tmp.innerHTML = op.html; return;
    }
    if (op.tipo === 'limpar_fim') { // tira parágrafos e quebras de página vazios do fim do documento
      let n; while ((n = tmp.lastChild) && (n.nodeType !== 1 ? !n.textContent.trim() : /^(P|HR|BR)$/.test(n.tagName) && !n.textContent.trim() && !n.querySelector('img,svg'))) n.remove();
      return;
    }
    if (op.tipo === 'trocar_resolucao') { // só o texto de "Ver a resolução" da questão; enunciado, opções e cortes ficam
      const qs = [...tmp.querySelectorAll('div.ecq')].filter(d => { const r = d.querySelector('.ec-ref'); return r && r.textContent.trim().endsWith(op.questao); });
      const c = qs.length === 1 && qs[0].querySelector('.ec-gab-c');
      if (!c || !op.html || marcaTexto(c.textContent) !== op.confere) return 'a resolução da ' + op.questao + ' foi editada depois da minha leitura, então não mexi nela';
      if ([...c.children].some(temGrifo)) return 'a resolução da ' + op.questao + ' tem grifos seus, então não mexi nela';
      c.innerHTML = op.html; return;
    }
    if (op.tipo === 'fundamentos') {
      const base = new Map(op.itens || []), achados = new Set();
      for (const li of tmp.querySelectorAll('ul.trocas>li')) {
        const ok = li.querySelector(':scope>.err+b.ok'); if (!ok) continue;
        const f = li.querySelector('.fund'), semFund = li.cloneNode(true); semFund.querySelectorAll('.fund').forEach(x => x.remove());
        const marca = formas.map(g => marcaTexto(g(semFund))).find(m => base.has(m));
        if (marca) {
          achados.add(marca);
          if (!f) { const s = document.createElement('span'); s.className = 'fund'; s.textContent = base.get(marca); li.append(' ', s); }
        }
        const w = document.createTreeWalker(li, 4); let n; // 4 = só texto
        while ((n = w.nextNode())) if (n.textContent.trim() && !li.querySelector('.err').contains(n) && !ok.contains(n)) { n.textContent = n.textContent.replace(/\S/, c => c.toUpperCase()); break; }
      }
      const falta = base.size - achados.size;
      return falta ? falta + ' troca(s) da banca sem o fundamento, porque o texto foi editado depois da minha leitura' : undefined;
    }
    if (op.tipo === 'fontes') {
      const base = new Map(); // o mesmo texto pode aparecer em mais de um lugar: as fontes saem na ordem do documento
      for (const [m, fonte, troca] of op.itens || []) { if (!base.has(m)) base.set(m, []); base.get(m).push([fonte, troca]); }
      for (const e of tmp.querySelectorAll('li,tr,p')) {
        if (e.closest('ul.trocas,nav,p.obs,.ecq') || e.tagName === 'P' && e.closest('li,td') || e.querySelector('ul,ol,table')) continue;
        const marca = formas.map(g => marcaTexto(g(e))).find(m => base.has(m) && base.get(m).length);
        if (!marca) continue;
        const [fonte, troca] = base.get(marca).shift(), alvo = e.tagName === 'TR' ? e.cells[0] : e;
        const fim = /\s*(\.?)\s*$/.exec(alvo.textContent); cortarFim(alvo, fim[0].length);
        if (troca) { const par = /\s*\([^()]*(?:\([^()]*\)[^()]*)*\)$/.exec(alvo.textContent); if (par) cortarFim(alvo, par[0].length); }
        const s = document.createElement('span'); s.className = 'fonte'; s.textContent = '(' + fonte + ')'; alvo.append(' ', s, fim[1]);
      }
      const falta = [...base.values()].reduce((n, l) => n + l.length, 0);
      return falta ? { aviso: falta + ' item(ns) sem a fonte no fim, porque o texto foi editado depois da minha leitura' } : undefined;
    }
    const h = acharTitulo(tmp, op.ancora || {}), nome = '"' + (op.ancora || {}).texto + '"';
    if (!h || h === 'várias') return (h ? 'mais de um título começa com ' : 'não achei o título ') + nome;
    if (op.tipo === 'inc') { h.dataset.inc = String((parseInt(h.dataset.inc, 10) || 0) + (op.soma || 0)); return; }
    const t = document.createElement('template'); t.innerHTML = op.html || '';
    const editado = 'o trecho ' + nome + ' foi editado depois da minha leitura, então não mexi nele', grifado = 'o trecho ' + nome + ' tem grifos seus, então não mexi nele';
    if (op.tipo === 'tirar_secao') { // retira o título e o conteúdo dele
      if (!op.confere || !bate(nosDaSecao(h), op.confere)) return editado;
      if (nosDaSecao(h).some(temGrifo)) return grifado;
      nosDaSecao(h).forEach(n => n.remove()); h.remove(); return;
    }
    if (op.tipo === 'trocar_secao') {
      if (!op.confere || !op.html || !bate(nosDaSecao(h), op.confere)) return editado;
      if (nosDaSecao(h).some(temGrifo)) return grifado;
      nosDaSecao(h).forEach(n => n.remove()); h.after(t.content);
    } else if (op.tipo === 'trocar_explicacao') {
      const nos = nosDaExplicacao(h);
      if (!op.confere || !op.html || !bate(nos, op.confere)) return editado;
      if (nos.some(temGrifo)) return grifado;
      nos.forEach(n => n.remove()); h.after(t.content);
    } else if (op.tipo === 'trocar_no' || op.tipo === 'trocar_item') {
      let nos = nosDaSecao(h).filter(n => n.nodeType === 1);
      if (op.tipo === 'trocar_item') nos = nos.flatMap(n => [...n.querySelectorAll('li')]);
      nos = nos.filter(n => bate([n], op.confere));
      if (nos.length !== 1) return editado;
      if (temGrifo(nos[0])) return grifado;
      if (op.tipo === 'trocar_no') { nos[0].replaceWith(t.content); return; }
      let l = nos[0].parentNode, fim = l; nos[0].remove();
      while (fim.nextElementSibling && fim.nextElementSibling.matches('p.obs')) fim = fim.nextElementSibling; // várias observações: na ordem
      fim.after(t.content); if (!l.children.length) l.remove();
    } else if (op.tipo === 'antes') h.before(t.content);
    else if (op.tipo === 'fim_secao') fimDaSecao(h).after(t.content);
    else if (op.tipo === 'inicio_lista') {
      let n = h.nextElementSibling, ul = null;
      while (n && !/^H[2-4]$/.test(n.tagName)) { if (n.tagName === 'UL' || n.tagName === 'OL') { ul = n; break; } n = n.nextElementSibling; }
      if (!ul) return 'não há lista logo abaixo de ' + nome;
      ul.prepend(t.content);
    } else return 'operação desconhecida: ' + op.tipo;
  }

  // ---- armazenamento: o mesmo do leitor (IndexedDB 'trt-biblioteca', loja 'docs'; o localStorage, se houver, é o mais novo)
  let bd = null;
  function abre() {
    if (bd) return bd;
    bd = new Promise((ok, erro) => {
      const r = indexedDB.open('trt-biblioteca', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('docs');
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); bd = null; }; ok(r.result); };
      r.onerror = () => erro(r.error); r.onblocked = () => erro(new Error('banco bloqueado'));
    });
    bd.catch(() => { bd = null; });
    return bd;
  }
  async function op(modo, fn) {
    const b = await abre();
    return new Promise((ok, erro) => {
      const tx = b.transaction('docs', modo), req = fn(tx.objectStore('docs'));
      tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => erro(tx.error || new Error('gravação interrompida'));
    });
  }
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  async function ler(k) { const v = ls(k); if (v !== null) return v; const d = await op('readonly', s => s.get(k)); return d === undefined ? null : d; }
  async function gravar(k, v) {
    const antigo = ls(k);
    await op('readwrite', s => s.put(v, k));
    if (antigo !== null && ls(k) === antigo) localStorage.removeItem(k);
  }
  async function listarChaves() { return op('readonly', s => s.getAllKeys()); }

  async function pacotes() {
    try { return await (await fetch(BASE + 'leitor/docs/acrescimos.json', { cache: 'no-cache' })).json(); } catch (e) { return {}; }
  }
  // O leitor marca "aberto:<slug>" a cada 10 s enquanto o Tudão está aberto: o site não mexe nesse Tudão.
  const abertoNoLeitor = slug => { const t = +ls('aberto:' + slug) || 0; return Date.now() - t < 150000; }; // aba em segundo plano: o Chrome atrasa o relógio para 1 vez por minuto

  // Aplica os pacotes pendentes de um Tudão. html = texto atual (o leitor passa o da folha); sem html, lê o salvo.
  // Devolve {feitos, falhas, html} (html = novo texto, já gravado, ou null se nada mudou).
  async function aplicarPendentes(slug, todos, htmlAtual) {
    const pacs = (todos && todos[slug]) || [];
    const res = { feitos: [], falhas: [], html: null };
    const kApl = 'acrescimos-aplicados:' + slug;
    const apl = JSON.parse(await ler(kApl) || '[]');
    const novos = pacs.filter(p => !apl.includes(p.id));
    let html = htmlAtual === undefined ? await ler('doc:' + slug) : htmlAtual;
    if (!html) return res; // Tudão nunca aberto neste navegador: fica para quando for aberto
    for (const p of novos) {
      let r = aplicarPacote(html, p);
      if (r.erro || r.pulados.length) { // Tudão aberto pela primeira vez: o pacote pode ter sido conferido com o texto já abreviado
        const c = abreviarTudo(html, slug), r2 = c && aplicarPacote(c, p);
        if (r2 && !r2.erro && (r.erro || r2.pulados.length < r.pulados.length)) r = r2;
      }
      if (r.erro) { res.falhas.push((p.titulo || p.id) + ': ' + r.erro); continue; }
      await gravar('backup-' + p.id + ':doc:' + slug, html);
      html = r.html; apl.push(p.id); res.feitos.push(p.titulo || p.id);
      [...new Set(r.pulados)].forEach(e => res.falhas.push((p.titulo || p.id) + ': ' + e));
    }
    const ab = abreviarTudo(html, slug), curto = marcarFontes(ab || html, slug) || ab; // depois dos pacotes, para valer também para o que eles trouxeram
    if (res.feitos.length || curto) {
      await gravar('doc:' + slug, curto || html);
      if (res.feitos.length) { await gravar(kApl, JSON.stringify(apl)); try { localStorage.removeItem('pgn:' + slug); } catch (e) {} }   // o total de páginas mudou: vale o do index.html até abrir o Tudão
      res.html = curto || html;
    }
    return res;
  }

  // ---- cópia de cada Tudão no backend (o Claude lê a estrutura com ?action=tudao)
  let backendOk = null;
  async function enviarCopia(slug, html) {
    let ak = ''; try { ak = localStorage.getItem('cronoKey') || ''; } catch (e) {}
    if (!ak || !html) return;
    if (!backendOk) { // o backend antigo trataria o envio como gravação de campo: só envia se ele conhece 'tudao'
      // (só o "sim" fica guardado: logo depois de publicar, o Google às vezes ainda responde com a versão antiga)
      try { const j = await (await fetch(URL_BACKEND + '?action=tudao&slug=' + encodeURIComponent(slug) + '&ak=' + encodeURIComponent(ak))).json(); backendOk = !!(j && ('slug' in j || 'erro' in j) && !('info' in j)); }
      catch (e) { return; }
      if (!backendOk) return;
    }
    const marca = html.length + ':' + hash(html);
    if (ls('enviado:' + slug) === marca) return; // já está lá igual
    try {
      const j = await (await fetch(URL_BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ak, action: 'tudao', slug, html }) })).json();
      if (j && j.ok) try { localStorage.setItem('enviado:' + slug, marca); } catch (e) {}
    } catch (e) { console.warn('cópia do Tudão no backend:', e); }
  }
  function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  // Site do cronograma: aplica os pacotes de todos os Tudões e manda as cópias ao backend.
  async function sincronizarTudo() {
    const todos = await pacotes();
    const slugs = new Set(Object.keys(todos || {}));
    try { (await listarChaves()).forEach(k => { const m = /^doc:(tudao-[a-z0-9-]+)$/.exec(k); if (m) slugs.add(m[1]); }); } catch (e) { return; }
    const feitos = [], falhas = [];
    for (const slug of slugs) {
      if (abertoNoLeitor(slug)) continue;
      try {
        const r = await aplicarPendentes(slug, todos);
        r.feitos.forEach(f => feitos.push(f)); r.falhas.forEach(f => falhas.push(f));
        await enviarCopia(slug, r.html || await ler('doc:' + slug));
      } catch (e) { console.warn('Tudão ' + slug + ':', e); }
    }
    if (feitos.length || falhas.length) aviso(feitos, falhas);
  }

  function aviso(feitos, falhas) {
    const a = document.createElement('div');
    a.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;max-width:min(460px,92vw);background:' + (falhas.length ? '#8a5a00' : '#1b7f3b') + ';color:#fff;padding:12px 16px 12px 14px;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.3);font:14px/1.4 Arial,sans-serif;cursor:pointer';
    a.title = 'Clique para fechar';
    const lin = (t, b) => { const p = document.createElement('div'); p.textContent = t; if (b) p.style.fontWeight = 'bold'; a.appendChild(p); };
    if (feitos.length) { lin('Conteúdo novo no Tudão:', true); feitos.forEach(f => lin('• ' + f)); }
    if (falhas.length) { lin('Trechos do Tudão que deixei como estavam:', true); falhas.forEach(f => lin('• ' + f)); }
    a.onclick = () => a.remove(); document.body.appendChild(a);
    if (!falhas.length) setTimeout(() => a.remove(), 15000);
  }

  window.TudaoAcrescimos = { pacotes, aplicarPacote, abreviarTudo, marcarFontes, acharTitulo, marcaSecao, marcaTexto, aplicarPendentes, enviarCopia, sincronizarTudo, aviso };
})();
