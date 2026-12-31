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
// limpar_fim (sem âncora) tira as páginas em branco do fim do documento.
// O fundamento (span.fund) fica sempre abreviado na tela (SV 53, S. 331 do TST, p. único); a forma por extenso vai em data-cheio, e a
// conferência aceita as duas formas. Os pacotes podem continuar trazendo o fundamento por extenso.
// Pacote com "parcial": true: o trecho que o usuário editou ou grifou fica de fora e os demais entram.
(function () {
  const URL_BACKEND = 'https://script.google.com/macros/s/AKfycbwrbaghAE1EsQzcvOCsTLn-B6lYzT29bXtrA_hPVM5A0qMlxBl_dfJ4P-zFi6VjdXuVqA/exec';
  const BASE = location.pathname.replace(/[^/]*$/, ''); // pasta do site (leitor.html e index.html ficam na raiz)
  const semAc = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const nivel = h => +h.tagName[1];

  function acharTitulo(raiz, a) {
    const alvo = semAc(a.texto), tags = a.tag ? [a.tag.toUpperCase()] : ['H2', 'H3', 'H4'];
    const hs = [...raiz.querySelectorAll('h2,h3,h4')].filter(h => tags.includes(h.tagName) && semAc(h.textContent).startsWith(alvo));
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
  // Fundamento das trocas: abreviação e volta à forma por extenso (só para a conferência)
  const ABREV = [
    [/Súmula Vinculante (\d+)( do STF)?/g, 'SV $1'], [/Súmula (?=\d)/g, 'S. '], [/Súmulas (?=\d)/g, 'S. '],
    [/(Tema [\d.]+) de repercussão geral do STF/g, '$1 RG do STF'], [/(Tema [\d.]+) de IRR do TST/g, '$1 IRR do TST'], [/(Tema [\d.]+) dos repetitivos do STJ/g, '$1 rep. do STJ'],
    [/Informativo (?=\d)/g, 'Info '], [/parágrafo único/g, 'p. único'], [/Regimento Interno/g, 'RI'],
    [/Resolução (?=[A-Z\d])/g, 'Res. '], [/Convenção (?=\d)/g, 'Conv. '], [/Decreto (?=\d)/g, 'Dec. ']
  ];
  const abreviar = t => ABREV.reduce((s, [de, para]) => s.replace(de, para), t);
  function abreviarFundamentos(html) { // devolve o html novo, ou null se nada mudou
    if (!html.includes('fund')) return null;
    const tmp = document.createElement('div'); tmp.innerHTML = html; let n = 0;
    for (const f of tmp.querySelectorAll('span.fund')) {
      if (f.children.length) continue; // grifado pelo usuário: fica como está
      const de = f.textContent, para = abreviar(de);
      if (para !== de) { if (!f.dataset.cheio) f.dataset.cheio = de; f.textContent = para; n++; }
    }
    return n ? tmp.innerHTML : null;
  }
  function textoCheio(n) {
    if (n.nodeType !== 1) return n.textContent;
    const c = n.cloneNode(true);
    [c, ...c.querySelectorAll('.fund[data-cheio]')].forEach(f => { if (f.matches('.fund[data-cheio]')) f.textContent = f.dataset.cheio; });
    return c.textContent;
  }
  const bate = (nos, marca) => [n => n.textContent, textoCheio].some(f => marcaTexto(nos.map(f).join('')) === marca);
  // grifo do usuário: marca-texto, sublinhado, riscado ou cor (negrito e tamanho de letra não contam)
  const temGrifo = n => n.nodeType === 1 && [n, ...n.querySelectorAll('*')].some(e => e.matches('mark,u,s,font') || /background|color|underline|line-through/i.test(e.getAttribute('style') || ''));
  // Aplica um pacote a um HTML; devolve {html, pulados} ou {erro}. Não grava nada.
  function aplicarPacote(html, p) {
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const pulados = [];
    for (const op of p.ops || []) {
      const erro = aplicarOp(tmp, op);
      if (erro && (p.parcial || op.flex)) pulados.push(erro); else if (erro) return { erro };
    }
    return { html: tmp.innerHTML, pulados };
  }
  function aplicarOp(tmp, op) {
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
        const f = li.querySelector('.fund'), marca = marcaTexto(li.textContent.slice(0, li.textContent.length - (f ? f.textContent.length : 0)));
        if (base.has(marca)) {
          achados.add(marca);
          if (!f) { const s = document.createElement('span'); s.className = 'fund'; s.textContent = base.get(marca); li.append(' ', s); }
        }
        const w = document.createTreeWalker(li, 4); let n; // 4 = só texto
        while ((n = w.nextNode())) if (n.textContent.trim() && !li.querySelector('.err').contains(n) && !ok.contains(n)) { n.textContent = n.textContent.replace(/\S/, c => c.toUpperCase()); break; }
      }
      const falta = base.size - achados.size;
      return falta ? falta + ' troca(s) da banca sem o fundamento, porque o texto foi editado depois da minha leitura' : undefined;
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
      const r = aplicarPacote(html, p);
      if (r.erro) { res.falhas.push((p.titulo || p.id) + ': ' + r.erro); continue; }
      await gravar('backup-' + p.id + ':doc:' + slug, html);
      html = r.html; apl.push(p.id); res.feitos.push(p.titulo || p.id);
      [...new Set(r.pulados)].forEach(e => res.falhas.push((p.titulo || p.id) + ': ' + e));
    }
    const curto = abreviarFundamentos(html); // depois dos pacotes, para valer também para o que eles trouxeram
    if (res.feitos.length || curto) {
      await gravar('doc:' + slug, curto || html);
      if (res.feitos.length) await gravar(kApl, JSON.stringify(apl));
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

  window.TudaoAcrescimos = { pacotes, aplicarPacote, abreviarFundamentos, acharTitulo, marcaSecao, marcaTexto, aplicarPendentes, enviarCopia, sincronizarTudo, aviso };
})();
