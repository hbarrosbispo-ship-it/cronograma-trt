// Pacotes de acréscimo do Tudão (leitor/docs/acrescimos.json), usados pelo leitor e pelo site do cronograma.
// O Claude publica o conteúdo novo do Tudão como pacote; o primeiro a abrir (site ou Tudão) aplica cada pacote
// uma vez só sobre o texto salvo neste navegador, guardando antes uma cópia, sem apagar nada do que já existe.
// Tudo ou nada: se alguma âncora não for achada (ou for achada duas vezes), o pacote não entra e aparece um aviso.
// Operações: antes (insere html antes do título), fim_secao (no fim da seção do título), inicio_lista (itens no
// começo da primeira lista da seção), inc (soma ao data-inc do título), trocar_secao (substitui o conteúdo da seção,
// só se o texto atual dela ainda for o conferido em op.confere; se o usuário editou o trecho, o pacote não entra).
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
  // Aplica um pacote a um HTML; devolve {html} ou {erro}. Não grava nada.
  function aplicarPacote(html, p) {
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    for (const op of p.ops || []) {
      const h = acharTitulo(tmp, op.ancora || {});
      if (!h || h === 'várias') return { erro: (h ? 'mais de um título começa com' : 'não achei o título') + ' "' + (op.ancora || {}).texto + '"' };
      if (op.tipo === 'inc') { h.dataset.inc = String((parseInt(h.dataset.inc, 10) || 0) + (op.soma || 0)); continue; }
      const t = document.createElement('template'); t.innerHTML = op.html || '';
      if (op.tipo === 'trocar_secao') {
        if (!op.confere || !op.html || marcaSecao(h) !== op.confere) return { erro: 'o trecho "' + op.ancora.texto + '" foi editado depois da minha leitura, então não mexi nele' };
        if (nosDaSecao(h).some(n => n.nodeType === 1 && (n.matches('mark,[style]') || n.querySelector('mark,[style],u,s,font')))) return { erro: 'o trecho "' + op.ancora.texto + '" tem grifos seus, então não mexi nele' };
        nosDaSecao(h).forEach(n => n.remove()); h.after(t.content); continue;
      }
      if (op.tipo === 'antes') h.before(t.content);
      else if (op.tipo === 'fim_secao') fimDaSecao(h).after(t.content);
      else if (op.tipo === 'inicio_lista') {
        let n = h.nextElementSibling, ul = null;
        while (n && !/^H[2-4]$/.test(n.tagName)) { if (n.tagName === 'UL' || n.tagName === 'OL') { ul = n; break; } n = n.nextElementSibling; }
        if (!ul) return { erro: 'não há lista logo abaixo de "' + op.ancora.texto + '"' };
        ul.prepend(t.content);
      } else return { erro: 'operação desconhecida: ' + op.tipo };
    }
    return { html: tmp.innerHTML };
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
    if (!pacs.length) return res;
    const kApl = 'acrescimos-aplicados:' + slug;
    const apl = JSON.parse(await ler(kApl) || '[]');
    const novos = pacs.filter(p => !apl.includes(p.id));
    if (!novos.length) return res;
    let html = htmlAtual === undefined ? await ler('doc:' + slug) : htmlAtual;
    if (!html) return res; // Tudão nunca aberto neste navegador: fica para quando for aberto
    for (const p of novos) {
      const r = aplicarPacote(html, p);
      if (r.erro) { res.falhas.push((p.titulo || p.id) + ': ' + r.erro); continue; }
      await gravar('backup-' + p.id + ':doc:' + slug, html);
      html = r.html; apl.push(p.id); res.feitos.push(p.titulo || p.id);
    }
    if (res.feitos.length) {
      await gravar('doc:' + slug, html);
      await gravar(kApl, JSON.stringify(apl));
      res.html = html;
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
    if (falhas.length) { lin('Não apliquei no Tudão (nada foi alterado):', true); falhas.forEach(f => lin('• ' + f)); }
    a.onclick = () => a.remove(); document.body.appendChild(a);
    if (!falhas.length) setTimeout(() => a.remove(), 15000);
  }

  window.TudaoAcrescimos = { pacotes, aplicarPacote, acharTitulo, marcaSecao, aplicarPendentes, enviarCopia, sincronizarTudo, aviso };
})();
