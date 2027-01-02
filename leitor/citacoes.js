// Reconhece, no texto corrido, as citações de artigo de lei e de súmula, OJ e tese. Só lê texto, não mexe na página.
// Usado por normas-tudao.js (leitura ao passar o mouse) e pelo teste em Sistema do cronograma/normas-tudao/testar.js.
(function (g) {
  // ---- nomes de norma
  const NOMES = [
    [/(?:C[oó]digo de )?[ÉE]tica do TRT ?-?8|C[oó]digo de [ÉE]tica/, 'ce-trt8'], [/Regimento do TRT ?-?8|RI do TRT ?-?8|Regimento Interno do TRT(?:-| da )?8[ªa]?(?: Regi[aã]o)?/, 'ri-trt8'],
    [/RI do (?:TST|STF|STJ)/, 'x'], [/Regimento(?= ?,)/, 'ri-trt8'], [/EC(?= ?,)/, 'x'], [/C[oó]digo de Defesa do Consumidor|CDC/, 'lei-8078'], [/C[oó]digo de Processo Civil|CPC(?:\/2015| de 2015)?/, 'cpc-2015'],
    [/C[oó]digo Civil|CC(?:\/2002| de 2002)?/, 'cc-2002'], [/C[oó]digo Penal|CP/, 'cp'], [/CTN/, 'ctn'], [/CPP|CTB/, 'x'], [/Consolida[cç][aã]o das Leis do Trabalho|CLT/, 'clt'],
    [/ADCT/, 'adct'], [/Constitui[cç][aã]o Federal|Constitui[cç][aã]o(?! Estadual| de 18| de 19[0-7])|CF(?:\/(?:19)?88| de 1988)?/, 'cf-1988'], [/LINDB/, 'lindb'], [/LBI|Estatuto da Pessoa com Defici[eê]ncia|EPD/, 'lei-13146'],
    [/PIDCP/, 'pidcp'], [/PIDESC/, 'pidesc'], [/CADH|Pacto de (?:San|S[aã]o) Jos[eé](?: da Costa Rica)?/, 'cadh'], [/DUDH/, 'dudh'], [/Estatuto de Roma/, 'roma'], [/CDPD/, 'cdpd'], [/Protocolo de S[aã]o Salvador/, 'prot-ss'], [/LGPD/, 'lei-13709'], [/LAI(?![a-z])/, 'lei-12527']
  ];
  const NUMERADA = /(Lei Complementar|LC|Lei|Decreto-Lei|DL|Decreto|Dec\.|Resolu[cç][aã]o|Res\.|Instru[cç][aã]o Normativa|IN|Ato Conjunto|Conven[cç][aã]o|Conv\.|Emenda Constitucional|EC|MP)(?:\s+(?:do\s+|da\s+)?(CNJ|CSJT|TRT-?8|TST\.CSJT\.CGJT|TST))?(?:\s+n[.º°o]+)?\s+(\d[\d.]*)(?:\/\d{2,4})?(?:\s+(?:do|da)\s+(CNJ|CSJT|TRT-?8|TST|OIT))?/;
  const LEI = new RegExp('(?:' + NUMERADA.source + '|' + NOMES.map(n => '(?<![\\wÀ-ú])(?:' + n[0].source + ')(?![\\wÀ-ú])').join('|') + ')');
  function chaveLei(t) {
    const m = new RegExp('^' + NUMERADA.source).exec(t);
    if (m) {
      const n = m[3].replace(/\D/g, ''), org = (m[2] || m[4] || '').replace('-', '').toLowerCase(), T = m[1];
      if (/^(Lei C|LC)/.test(T)) return 'lc-' + n; if (T === 'Lei') return n === '10406' ? 'cc-2002' : n === '13105' ? 'cpc-2015' : 'lei-' + n;
      if (/^(Decreto-Lei|DL)/.test(T)) return n === '4657' ? 'lindb' : n === '5452' ? 'clt' : 'dl-' + n; if (/^Dec/.test(T)) return 'dec-' + n;
      if (/^Res/.test(T)) return n === '88' ? 'ce-trt8' : 'res-' + org + '-' + n; if (/^(IN|Instr)/.test(T)) return 'in-' + n; if (/^Ato/.test(T)) return 'ato-' + n; if (/^Conv/.test(T)) return 'oit-' + n; if (/^(EC|Emenda)/.test(T) && n === '141') return 'ec-141';
      return 'x';
    }
    for (const [r, k] of NOMES) if (new RegExp('^(?:' + r.source + ')(?![\\wÀ-ú])').test(t)) return k;
    return 'x';
  }
  const DEPOIS = new RegExp('^(?:\\s*,)?\\s*(?:(?:todos|ambos)\\s+)?(?:d[aoe]s?\\s+(?:mesm[ao]\\s+)?)?(' + LEI.source + ')(?![\\wÀ-ú])(?!\\s*,?\\s*(?:\\(|:)?\\s*[Aa]rts?\\.)');
  const ANTES = new RegExp('(' + LEI.source + ')\\s*[,:(]?\\s*$');
  const ROM = /^(?:XL|L?X{0,3})(?:IX|IV|V?I{0,3})(?:-[A-Z])?(?![\wÀ-ú])/;
  const nRom = r => { const v = { I: 1, V: 5, X: 10, L: 50 }; let s = 0; for (let i = 0; i < r.length; i++) { const a = v[r[i]], b = v[r[i + 1]] || 0; s += a < b ? -a : a; } return s; };

  // "Art(s). ..." a partir da posição i (já depois de "Art."): lista de artigos com os trechos citados
  function lista(t, i) {
    const arts = []; let p = i, cur = null, par = '', inc = '', ult = null, plural = false, fim = i;
    const num = () => /^(\d{1,4}(?:\.\d{3})*)(?:\s?[ºo°ª](?![a-zà-ú]))?(?:-([A-Z]{1,2})(?![\wÀ-ú]))?/.exec(t.slice(p));
    const poe = (tipo, id, faixa) => {
      const a = cur; if (!a) return;
      if (faixa && a.subs.length) { a.subs[a.subs.length - 1] = { de: a.subs[a.subs.length - 1].id || a.subs[a.subs.length - 1].de, ate: id }; }
      else { const pai = id.includes('.') ? id.slice(0, id.lastIndexOf('.')) : null; const u = a.subs[a.subs.length - 1]; if (pai && u && u.id === pai) a.subs.pop(); a.subs.push({ id }); }
      ult = tipo;
    };
    let m = /^\s*/.exec(t.slice(p)); p += m[0].length; m = num(); if (!m) return null;
    const novo = m => { cur = { art: m[1].replace('.', '') + (m[2] ? '-' + m[2] : ''), subs: [], ini: p, fim: 0 }; arts.push(cur); par = inc = ''; ult = 'art'; plural = false; p += m[0].length; fim = cur.fim = p; };
    novo(m);
    for (;;) {
      const r = t.slice(p); let s = /^(\s*,\s*(?:e\s+|ou\s+)?|\s+(?:e|ou|a|até|c\/c)\s+|\s+)/.exec(r); if (!s) break;
      const faixa = /^\s+(a|até)\s+$/.test(s[0]), virgE = /,\s*(e|ou)\s/.test(s[0]), so = !s[0].trim(), p0 = p; p += s[0].length;
      let x = t.slice(p), w = /^(?:incisos?|inc\.|al[ií]neas?|itens|item|n[ºo°]\.?)\s+/.exec(x); if (w) { p += w[0].length; x = t.slice(p); }
      if ((m = /^(§§?)\s*(\d+)(?:\s?[ºo°](?![a-zà-ú]))?(?:-([A-Z])(?![\wÀ-ú]))?/.exec(x))) { par = '§' + m[2] + (m[3] ? '-' + m[3] : ''); inc = ''; if (m[1].length > 1) plural = true; poe('§', par, faixa && ult === '§'); }
      else if ((m = /^(?:p\.|par[aá]grafo) [úu]nico/i.exec(x))) { par = 'PU'; inc = ''; poe('§', 'PU'); }
      else if ((m = /^["“']?caput["”']?(?![\wÀ-ú])/i.exec(x))) poe('caput', 'caput');
      else if (!(so && !w) && (m = ROM.exec(x)) && m[0]) { inc = m[0]; poe('inc', (par ? par + '.' : '') + inc, faixa && ult === 'inc'); }
      else if (!so && (m = /^["“']([a-z]{1,2})["”']/.exec(x) || (ult !== 'art' && /^([a-z])(?=\s*(?:[),;.]|$|\s(?:da|do|e|a)\s))/.exec(x))) && !(m[1] === 'e' && /^e\s/.test(x))) poe('ali', [par, inc, m[1]].filter(Boolean).join('.'), faixa && ult === 'ali');
      else if (!so && (m = num())) {
        const n = +m[1].replace('.', ''), np = +par.replace(/\D/g, '');
        if (plural && ult === '§' && !virgE && (n > np || n === np && m[2]) && n < 30) { par = '§' + m[1] + (m[2] ? '-' + m[2] : ''); poe('§', par, faixa); }
        else if (/^\d+(?:\.\d+)?\s*(?:%|dias?|anos?|meses|horas?|vezes|turnos|ministros|ju[ií]zes)/.test(x) || /^\d{1,2}\/\d/.test(x)) { p = p0; break; }
        else { const ant = cur; novo(m); if (faixa && !ant.subs.length) { arts.pop(); ant.ate = cur.art; ant.fim = p; cur = ant; } continue; }
      } else { p = p0; break; }
      p += m[0].length; fim = cur.fim = p;
    }
    return { arts, fim };
  }

  const TRIB = { TST: 'tst', STF: 'stf', STJ: 'stj' };
  function numeros(t, p, romanos) { // "331, IV, e 363", "15, 37, 42 e 43"
    const r = []; let m = /^\s*(?:n[.º°o]+\s*)?(\d{1,4}(?:\.\d{3})?)(?![\d\/])/.exec(t.slice(p)); if (!m) return null;
    const poe = () => { r.push({ n: m[1].replace('.', ''), it: [], ini: p + m[0].length - m[1].length, fim: p + m[0].length }); p += m[0].length; }; poe();
    for (;;) {
      const x = t.slice(p), u = r[r.length - 1];
      if (romanos && (m = /^(?:\s*,\s*(?:e\s+)?|\s+e\s+|\s+a\s+)(?:itens?\s+)?/.exec(x))) {
        const y = x.slice(m[0].length), q = ROM.exec(y);
        if (q && q[0] && (u.it.length || /,/.test(m[0]))) { if (/^\s+a\s/.test(m[0]) && u.it.length) { const de = nRom(u.it[u.it.length - 1]); for (let k = de + 1; k <= nRom(q[0]); k++) u.it.push(ar(k)); } else u.it.push(q[0]); p += m[0].length + q[0].length; u.fim = p; continue; }
      }
      if ((m = /^(?:\s*,\s*(?:e\s+)?|\s+e\s+|\s+a\s+)(\d{1,4}(?:\.\d{3})?)(?![\d\/%]|\s*(?:dias|anos|%|ministros))/.exec(x))) { poe(); continue; }
      return { r, fim: p };
    }
  }
  const ar = n => { const T = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, c] of T) while (n >= v) { s += c; n -= v; } return s; };
  const adiante = (t, p, re) => { const m = re.exec(t.slice(p, p + 90).split(/[;()]|(?<!\bS)\.\s/)[0]); return m; };

  const tribAntes = (t, i) => { const p = t.slice(Math.max(0, i - 90), i); const m = /\b(TST|STF|STJ),\s*$/.exec(p) || /\((TST|STF|STJ),[^();]*$/.exec(p) || /[Ss][úu]mulas? do (TST|STF|STJ)\b.*$/.exec(p); return m ? TRIB[m[1]] : null; };
  const noTitulo = (ctx, re, n) => { for (const l of ctx.juris || []) { const k = l.find(x => re.test(x) && x.endsWith('-' + n)); if (k) return k.slice(0, k.length - n.length); } return null; };
  // ctx: {cadeia: [[{lei, arts:Set}], ...] do título mais próximo ao mais distante, padrao: 'clt' | null, trib: 'tst' | null, tem(lei, art, subs) -> bool}
  function citar(t, ctx) {
    const out = [], re = /(?<![\wÀ-ú])(?:([Aa]rt(?:s\.?|\.|igos?)(?=\s*\d))|(SVs?|[Ss][úu]mulas? [Vv]inculantes?)(?=\s+(?:n[.º°o]+\s*)?\d)|(S\.|[Ss][úu]mulas?)(?=\s*(?:n[.º°o]+\s*)?\d)|(OJs?)(?=\s*(?:n[.º°o]+\s*)?\d)|(Temas?|IRRs?)(?=\s*(?:n[.º°o]+\s*)?\d))/g;
    let m;
    while ((m = re.exec(t))) {
      const ini = m.index, d = ini + m[0].length;
      if (m[1]) {
        const l = lista(t, d); if (!l) continue;
        let lei = null, como = '', fim = l.fim, a = DEPOIS.exec(t.slice(l.fim)); const b0 = ANTES.exec(t.slice(Math.max(0, ini - 70), ini));
        const tem1 = k => l.arts.every(x => ctx.tem(k, x.art));
        if (a && /^\s*,(?!\s*d[aoe]s?\s)/.test(a[0]) && !tem1(chaveLei(a[1]))) a = null; // "Art. 9º, Lei 10.048": são duas citações
        if (a && !(b0 && !tem1(chaveLei(a[1])) && tem1(chaveLei(b0[1])))) { lei = chaveLei(a[1]); como = 'depois'; fim = l.fim + a[0].length; }
        else if (b0) { lei = chaveLei(b0[1]); como = 'antes'; }
        if ((lei === 'x' || lei === 'ec-141') && /^(EC|Emenda)/.test(b0 && b0[1] || '') && /\($/.test(t.slice(0, ini)) && l.arts.every(x => ctx.tem('cf-1988', x.art, x.subs))) lei = 'cf-1988'; // "EC 141/2026 (Art. 7º, § 2º)": o artigo é o da CF
        if (!lei && /^\s+d(?:a|esta|essa)\s+(?:pr[oó]pria\s+)?[Ll]ei(?![\wÀ-ú])(?!\s+(?:Complementar|n?[.º°o]*\s*\d))/.test(t.slice(l.fim))) { const k = (ctx.cadeia || []).flat().find(x => /^lei-/.test(x.lei) && tem1(x.lei)); lei = k ? k.lei : 'x'; como = 'titulo'; }
        out.push({ tipo: 'art', ini, fim, lista: l.fim, arts: l.arts, lei, como });
        if (como === 'depois') { // "art. 769 da CLT e 15 do CPC"
          const e = /^\s*,?\s*e\s+(?=\d)/.exec(t.slice(fim));
          if (e) { const l2 = lista(t, fim + e[0].length), b = l2 && DEPOIS.exec(t.slice(l2.fim)); if (b) { out.push({ tipo: 'art', ini: fim + e[0].length, fim: l2.fim + b[0].length, lista: l2.fim, arts: l2.arts, lei: chaveLei(b[1]), como: 'depois' }); fim = l2.fim + b[0].length; } }
        }
        re.lastIndex = fim; continue;
      }
      const n = numeros(t, d, !m[2] && !m[5]); if (!n) continue;
      const cit = { tipo: 'jur', ini, fim: n.fim, itens: n.r, pre: null }; let a;
      if (m[2]) cit.pre = 'sv-';
      else if (m[3]) {
        a = /^,?\s*(?:d[oa]\s+)?(TST|STF|STJ)(?![\wÀ-ú])/.exec(t.slice(n.fim)); if (a) cit.fim += a[0].length;
        const tit = !a && noTitulo(ctx, /-s-/, n.r[0].n); a = a || adiante(t, n.fim, /\bdo\s+(TST|STF|STJ)(?![\wÀ-ú])/); const tr = a ? TRIB[a[1]] : tribAntes(t, ini) || ctx.trib; if (tr) cit.pre = tr + '-s-'; if (!a) cit.como = 'padrao'; if (tit) { cit.pre = tit; cit.como = 'titulo'; }
      } else if (m[4]) {
        a = /^,?\s*(?:transit[óo]rias?\s+)?(?:d[oa]\s+)?(SB?DI\s?-?\s?(?:1|2|II|I)(?!\d)|SDC)(?:\s+[Tt]ransit[óo]ria)?(?:\s+do TST)?/.exec(t.slice(n.fim)); if (a) cit.fim += a[0].length;
        a = a || adiante(t, n.fim, /\bda\s+(SB?DI\s?-?\s?(?:1|2|II|I)(?!\d)|SDC)/);
        if (a) cit.pre = a[1] === 'SDC' ? 'ojc-' : /(2|II)$/.test(a[1]) ? 'oj2-' : /transit/i.test(a[0]) ? 'ojt-' : 'oj1-';
        else if ((cit.pre = noTitulo(ctx, /^oj/, n.r[0].n))) cit.como = 'titulo';
        else if (n.r.some(x => +x.n > 158)) { cit.pre = 'oj1-'; cit.como = 'padrao'; } // só a SDI-1 passa da OJ 158
      } else {
        const R = /^,?\s*(?:d[eoa]s?\s+)?(RG|repercuss[aã]o geral|IRR|IRDR|rep\.|repetitivos?|recursos repetitivos|IAC)?(?:\s*(?:d[oa]s?\s+)?(STF|TST|STJ))?/, tipo = a => !a ? null : a[2] ? TRIB[a[2]] : /^(RG|reper)/.test(a[1] || '') ? 'stf' : a[1] === 'IRR' ? 'tst' : null;
        a = R.exec(t.slice(n.fim)); let tr = tipo(a); if (tr) cit.fim += a[0].length;
        if (/^IRR/.test(m[5])) tr = tr || 'tst';
        if (!tr) { const k = noTitulo(ctx, /^tema/, n.r[0].n); if (k) { tr = k.split('-')[1]; cit.como = 'titulo'; } }
        if (!tr) { a = adiante(t, n.fim, /\bdo\s+(TST|STF|STJ)(?![\wÀ-ú])/); tr = tribAntes(t, ini) || (a ? TRIB[a[1]] : ctx.trib); if (!a) cit.como = 'padrao'; }
        if (ctx.temJ && cit.como === 'padrao' && !(tr && ctx.temJ('tema-' + tr + '-' + n.r[0].n))) { const q = ['stf', 'stj', 'tst'].filter(x => ctx.temJ('tema-' + x + '-' + n.r[0].n)); if (q.length === 1) tr = q[0]; }
        if (tr) cit.pre = 'tema-' + tr + '-';
      }
      if (cit.pre) out.push(cit);
      re.lastIndex = cit.fim;
    }
    // artigos sem a lei escrita: a citação ligada à seguinte, a lei já dita na frase, o título mais próximo ou o padrão da matéria
    for (let i = out.length - 1; i >= 0; i--) {
      const c = out[i]; if (c.tipo !== 'art' || c.lei) continue;
      const prox = out[i + 1], ant = out[i - 1];
      if (prox && prox.tipo === 'art' && prox.lei && prox.como === 'depois' && /^\s*,?\s*(e|ou|a|c\/c|combinado com o)?\s*$/.test(t.slice(c.fim, prox.ini))) { c.lei = prox.lei; c.como = 'depois'; }
    }
    for (let i = 0; i < out.length; i++) {
      const c = out[i], ant = out[i - 1]; if (c.tipo !== 'art' || c.lei) continue;
      if (ant && ant.tipo === 'art' && ant.lei && ant.como === 'antes' && /^\s*,?\s*(e|ou)?\s*$/.test(t.slice(ant.fim, c.ini))) { c.lei = ant.lei; c.como = 'antes'; continue; }
      const frase = t.slice(0, c.ini).split(/(?<=[a-zà-ú)\d])[.;]\s/).pop(), ls = [...frase.matchAll(new RegExp(LEI.source, 'g'))], tem = l => c.arts.every(a => ctx.tem(l, a.art, a.subs));
      const ult = ls.length && chaveLei(ls[ls.length - 1][0]);
      if (ult && ult !== 'x' && tem(ult)) { c.lei = ult; c.como = 'frase'; continue; }
      for (const nivel of ctx.cadeia || []) {
        if (!nivel.length) continue;
        const cita = nivel.filter(l => c.arts.every(a => l.arts.has(a.art))), ok = nivel.filter(l => tem(l.lei));
        const e = nivel.length === 1 ? nivel[0] : cita.length === 1 ? cita[0] : ok.length === 1 && !cita.length ? ok[0] : null;
        if (e) { c.lei = e.lei; c.como = 'titulo'; } else c.como = 'ambiguo';
        break;
      }
      if (!c.lei && !c.como && ctx.padrao) { c.lei = ctx.padrao; c.como = 'padrao'; }
    }
    return out.filter(c => c.tipo === 'jur' || c.lei && c.lei !== 'x');
  }
  // Leis de um título: as citadas com artigo e as só mencionadas
  function leisDoTitulo(t, ctx) {
    const mapa = new Map(), add = (l, a) => { if (l === 'x') return; if (!mapa.has(l)) mapa.set(l, { lei: l, arts: new Set() }); (a || []).forEach(x => mapa.get(l).arts.add(x.art)); };
    citar(t, ctx).forEach(c => c.tipo === 'art' && add(c.lei, c.arts));
    const par = (t.match(/\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/) || [])[1] || t;
    for (const m of par.matchAll(new RegExp(LEI.source, 'g'))) add(chaveLei(m[0]));
    return [...mapa.values()];
  }
  const jurisDoTitulo = (t, ctx) => citar(t, ctx).filter(c => c.tipo === 'jur').flatMap(c => c.itens.map(n => c.pre + n.n));
  const PADRAO = { 'tudao-dco': 'cf-1988', 'tudao-dpc': 'cpc-2015', 'tudao-dci': 'cc-2002', 'tudao-dt': 'clt', 'tudao-dpt': 'clt', 'tudao-dct': 'lei-7783', 'tudao-pcd': 'lei-13146', 'tudao-revisao-dt-dpt': 'clt' };
  const TRIBP = { 'tudao-dt': 'tst', 'tudao-dpt': 'tst', 'tudao-dct': 'tst', 'tudao-revisao-dt-dpt': 'tst' };
  g.Citacoes = { citar, leisDoTitulo, jurisDoTitulo, nRom, PADRAO, TRIBP };
})(typeof window === 'undefined' ? globalThis : window);
