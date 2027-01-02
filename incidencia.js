// Desempenho e Estatísticas › Incidência das questões: o que mais cai nos cadernos, por matéria, cargo, ano e tribunal.
// Dados: questoes-mapa.json, gerado por ../mapa-questoes/gerar_mapa.py a partir da leitura dos cadernos no QConcursos.
(function(){
  // Cargos do filtro. Os de menor interesse ficam juntos em "Outros cargos".
  const CARGOS = [['AJAJ','AJAJ','Analista, Área Judiciária'],['OJAF','OJAF','Oficial de Justiça'],['TJAA','TJAA','Técnico, Área Administrativa'],['AJAA','AJAA','Analista, Área Administrativa'],['DEMAIS','Outros cargos','Apoio especializado, juiz, procurador, defensor e outros']];
  const NOME = {AJAJ:'AJAJ', OJAF:'OJAF', TJAA:'TJAA', AJAA:'AJAA', AJAE:'Analista, apoio especializado', TJAE:'Técnico, apoio especializado', JUR:'Juiz, procurador e defensor', OUT:'Outros'};
  const ORG = {TRT:'TRTs', TST:'TST e CSJT', TJ:'Tribunais de Justiça', TRF:'TRFs', TRE:'TREs', MPDP:'MP, Defensoria e Procuradoria', OUT:'Outros órgãos'};
  const VER = [['t','Tópicos'],['l','Leis e capítulos'],['d','Artigos, súmulas e doutrina']];
  const RES = [['*','Resolvidas ou não'],['r','Só as resolvidas'],['ed','Errei ou tive dúvida'],['e','Só as que errei'],['d','Só as com dúvida'],['c','Só as que acertei'],['n','Ainda sem resultado']];
  const FORA = ['GP','PREV'];   // matérias que não aparecem aqui, a pedido (só vieram de simulados)
  const PADRAO = {mat:'*', cargos:[], ano:'', banca:'*', trib:'*', res:'*', ver:'t'};
  const F = Object.assign({}, PADRAO);
  let W = null, D = null, erro = '', pediu = false, lido = false, aberto = null, todasQ = false, limite = 25, busca = '';
  const fold = s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const nq = n=>n+(n===1 ? ' questão' : ' questões');
  const pct = (n,t)=>!t ? '' : n && n/t<.0005 ? '<0,1%' : (n/t*100).toFixed(1).replace('.',',')+'%';
  // porcentagens de uma lista que se divide sem sobreposição: com uma casa e soma de 100%
  const pctLista = vs=>pctSoma(vs,1).map((p,i)=>vs[i] ? (p ? p.toFixed(1).replace('.',',')+'%' : '<0,1%') : '');
  const selo = m=>`<span class="ic" aria-hidden="true">${SUBJ_ICONE[m]||'📘'}</span><span class="sg">${m}</span>`;
  // o recorte escolhido, em palavras: é sobre ele que a porcentagem é calculada
  function recorte(){
    const r = F.cargos.map(c=>CARGOS.find(x=>x[0]===c)[1]);
    const p = []; if(r.length) p.push(r.join(' + ')); if(F.banca!=='*') p.push(F.banca); if(F.ano) p.push(F.ano[0]==='>' ? F.ano.slice(1)+' em diante' : F.ano.slice(1)); if(F.trib!=='*') p.push(F.trib==='@' ? '6 provas inteiras de AJAJ' : F.trib[0]==='#' ? ORG[F.trib.slice(1)] : F.trib); if(F.res!=='*') p.push(RES.find(x=>x[0]===F.res)[1].toLowerCase());
    return p.join(', ');
  }
  const banca = q=>{ const b = String(D.p[q.p]||'').split(' - ')[0].trim(); return /^CESPE/i.test(b) ? 'Cebraspe' : b || 'Outra'; };
  const grupo = q=>['AJAJ','OJAF','TJAA','AJAA'].includes(q.c[0]) ? q.c[0] : 'DEMAIS';
  const conta = (ls,f)=>{ const m = new Map(); ls.forEach(q=>new Set([].concat(f(q))).forEach(k=>m.set(k,(m.get(k)||0)+1))); return [...m].sort((a,b)=>b[1]-a[1] || String(a[0]).localeCompare(String(b[0]),'pt',{numeric:true})); };
  // "13 - Estatuto dos servidores" vira nome + número do capítulo, para o número não parecer posição no ranking
  const semPref = t=>String(t).replace(/^Tópicos: [^›]* › /,'');   // doutrina do compilado: mostra só o tema
  const titulo = t0=>{ const t = semPref(t0), m = /^(\d+(?:\.\d+)?) - (.*)$/.exec(t); return m ? `${escapeHtml(m[2])} <small>cap. ${m[1]}</small>` : escapeHtml(t); };

  // "menos" deixa um filtro de fora, para contar as opções dele
  function filtrar(menos){
    const a = F.ano.slice(1);
    return D.q.filter(q=>(menos==='mat' || F.mat==='*' || q.m===F.mat)
      && (menos==='cargos' || !F.cargos.length || F.cargos.includes(grupo(q)))
      && (!F.ano || (F.ano[0]==='>' ? q.y>=+a : q.y===+a))
      && (menos==='banca' || F.banca==='*' || q.b===F.banca)
      && (F.trib==='*' || (F.trib==='@' ? !!q.s : F.trib[0]==='#' ? q.o===F.trib.slice(1) : q.g===F.trib))
      && (F.res==='*' || (F.res==='ed' ? q.r==='e' || q.r==='d' : F.res==='n' ? !q.r : F.res==='r' ? !!q.r : q.r===F.res)));
  }
  const op = (v,n,sel)=>`<option value="${escapeHtml(v)}" ${v===sel?'selected':''}>${escapeHtml(n)}</option>`;
  function salvar(){ lsSet('incFiltro2', JSON.stringify(F)); }
  function mudar(o){ Object.assign(F,o); aberto = null; limite = 25; salvar(); desenhar(); }

  function filtrosHtml(){
    const anos = [...new Set(D.q.map(q=>q.y))].sort((a,b)=>b-a);
    const cC = new Map(conta(filtrar('cargos'), grupo));
    const bancas = conta(filtrar('banca'), q=>q.b); if(F.banca!=='*' && !bancas.some(b=>b[0]===F.banca)) bancas.push([F.banca,0]);
    const orgs = Object.keys(ORG).filter(o=>D.q.some(q=>q.o===o));
    const nomes = o=>[...new Set(D.q.filter(q=>q.o===o).map(q=>q.g))].sort((a,b)=>a.localeCompare(b,'pt',{numeric:true}));
    const mexeu = F.cargos.length || F.ano || F.banca!=='*' || F.trib!=='*' || F.res!=='*' || F.mat!=='*';
    return `<div class="in-filtros">
      <div class="in-cargos" role="group" aria-label="Cargo"><button type="button" data-cg="" aria-pressed="${!F.cargos.length}">Todos os cargos</button>${CARGOS.map(c=>`<button type="button" data-cg="${c[0]}" title="${c[2]}" aria-pressed="${F.cargos.includes(c[0])}">${c[1]} <span>${cC.get(c[0])||0}</span></button>`).join('')}</div>
      <div class="in-sel">
        <select data-f="banca" aria-label="Banca"><option value="*">Todas as bancas</option>${bancas.map(b=>op(b[0],`${b[0]} (${b[1]})`,F.banca)).join('')}</select>
        <select data-f="ano" aria-label="Ano da prova"><option value="">Todos os anos</option><optgroup label="A partir de">${anos.filter(a=>a>=2016 && a<anos[0]).map(a=>op('>'+a,a+' em diante',F.ano)).join('')}</optgroup><optgroup label="Só um ano">${anos.map(a=>op('='+a,'Só '+a,F.ano)).join('')}</optgroup></select>
        <select data-f="trib" aria-label="Tribunal"><option value="*">Todos os tribunais</option>${op('@','Só as 6 provas inteiras de AJAJ (2024 e 2025)',F.trib)}${orgs.map(o=>`<optgroup label="${ORG[o]}">${op('#'+o,'Todos: '+ORG[o],F.trib)}${nomes(o).map(g=>op(g,g,F.trib)).join('')}</optgroup>`).join('')}</select>
        <select data-f="res" aria-label="Meu resultado">${RES.map(o=>op(o[0],o[1],F.res)).join('')}</select>
        ${mexeu ? '<button type="button" class="in-link" data-limpar>Limpar filtros</button>' : ''}
      </div></div>`;
  }
  function pctMat(){ const ls = conta(filtrar('mat'), q=>q.m), i = ls.findIndex(x=>x[0]===F.mat); return i<0 ? '0%' : pctLista(ls.map(x=>x[1]))[i]; }
  function materiasHtml(){
    const ls = conta(filtrar('mat'), q=>q.m), tot = ls.reduce((s,x)=>s+x[1],0), max = ls.length ? ls[0][1] : 1;
    if(F.mat!=='*' && !ls.some(x=>x[0]===F.mat)) ls.push([F.mat,0]);
    const pc = pctLista(ls.map(x=>x[1]));   // somam 100%
    const b = (m,nome,n,w,p)=>`<button type="button" data-mat="${m}" aria-pressed="${F.mat===m}">${m==='*' ? '' : selo(m)}<span class="nm">${escapeHtml(nome)}</span><b>${n}</b><span class="p">${p}</span><i style="width:${w}%"></i></button>`;
    return `<nav class="in-mats" aria-label="Matéria">${b('*','Todas as matérias',tot,0,tot ? '100%' : '')}${ls.map((x,i)=>b(x[0],SUBJECT_NAMES[x[0]]||x[0],x[1],x[1]/max*100,pc[i])).join('')}</nav>
      <select class="in-matsel" data-f="mat" aria-label="Matéria">${op('*','Todas as matérias ('+tot+')',F.mat)}${ls.map((x,i)=>op(x[0],`${SUBJ_ICONE[x[0]]||'📘'} ${x[0]} · ${SUBJECT_NAMES[x[0]]||x[0]} (${x[1]} · ${pc[i]})`,F.mat)).join('')}</select>`;
  }
  const barras = (ls,nome)=>{ const mx = Math.max(1,...ls.map(x=>x[1])); return `<ul class="in-mini">${ls.map(x=>`<li><span>${escapeHtml(nome ? nome(x[0]) : semPref(x[0]))}</span><i><em style="width:${x[1]/mx*100}%"></em></i><b>${x[1]}</b></li>`).join('')}</ul>`; };
  function detalheHtml(r){
    const qs = r.q.slice().sort((a,b)=>b.y-a.y || a.g.localeCompare(b.g,'pt',{numeric:true}));
    const disp = F.ver==='d' ? [] : conta(qs.filter(q=>q.d.length), q=>q.d), ass = conta(qs.filter(q=>q.a.length), q=>q.a);
    const principal = disp.length ? ['Artigos, súmulas e temas mais cobrados',disp] : F.ver==='d' ? ['Tópicos em que aparece',conta(qs,q=>q.t.replace(/^\d+(\.\d+)? - /,''))] : ['Assuntos mais cobrados',ass];
    const pc = conta(qs,q=>q.c[0]), pa = conta(qs,q=>q.y).sort((a,b)=>b[0]-a[0]).slice(0,8);
    const vis = todasQ ? qs : qs.slice(0,12);
    return `<div class="in-det"><div class="in-3"><section><h4>${principal[0]}</h4>${barras(principal[1].slice(0,8))}${principal[1].length>8 ? `<p>e mais ${principal[1].length-8}</p>` : ''}</section>
      ${pc.length>1 ? `<section><h4>Por cargo</h4>${barras(pc, c=>NOME[c])}</section>` : ''}${pa.length>1 ? `<section><h4>Por ano</h4>${barras(pa)}</section>` : ''}</div>
      <h4>Questões</h4><div class="in-qs">${vis.map(q=>`<a href="https://www.qconcursos.com/questoes-de-concursos/questoes${q.u?'/'+q.u:'?q='+q.q}" target="_blank" rel="noopener" title="${escapeHtml(D.p[q.p]||'')}"><b>${q.q}</b> ${escapeHtml(q.g)}, ${q.y}${q.r==='e'?' <i class="e">errei</i>':q.r==='d'?' <i class="d">dúvida</i>':q.r==='c'?' <i class="c">acertei</i>':''}</a>`).join('')}</div>
      ${qs.length>vis.length ? `<button type="button" class="in-link" data-todasq>Ver as ${qs.length} questões</button>` : ''}</div>`;
  }
  // peso medido nas provas inteiras da FCC de 2022 em diante (mapa-questoes/provas/somar.py), que vale mais que a contagem dos cadernos
  const mil = n=>String(n).replace(/\B(?=(\d{3})+$)/g,'.');
  const virg = n=>Number(n).toFixed(1).replace('.',',');
  const emProvas = (m,t)=>{ const x = W && W.top.find(y=>y[0]===m && y[1]===t); return x ? x[2] : 0; };
  // Editais › Visão geral
  function pesoHtml(){
    const N = W.provas.length, base = new Map(conta(D.q,q=>q.m));
    const ls = W.mat.filter(x=>W.esperado[x[0]]!==undefined).sort((a,b)=>W.esperado[b[0]]-W.esperado[a[0]]);
    const pp = pctLista(ls.map(x=>x[1])), pb = pctLista(ls.map(x=>base.get(x[0])||0));
    return `<div class="geral-sec"><h3>Peso de cada matéria na prova (${N} provas da FCC, 2022 a 2025)</h3><div style="overflow-x:auto">
      <table class="ed-tab peso-tab"><thead><tr><th>Matéria</th><th>Nas provas</th><th>Nos seus cadernos</th><th>Questões esperadas no TRT-8</th></tr></thead><tbody>${ls.map((x,i)=>`<tr><td>${selo(x[0])} ${escapeHtml(SUBJECT_NAMES[x[0]]||x[0])}</td><td>${pp[i]}</td><td>${pb[i]||'0%'}</td><td>${virg(W.esperado[x[0]])}</td></tr>`).join('')}</tbody></table></div>
      <div style="font-size:12px;color:var(--gray);margin-top:8px">Provas de Analista, Área Judiciária, com ${mil(ls.reduce((s,x)=>s+x[1],0))} questões dessas matérias. A do TRT-5 é a de Oficial de Justiça. A última coluna leva a mesma divisão para as 20 gerais e 40 específicas do TRT-8. É uma estimativa, porque o edital não diz quantas questões cada matéria terá. Na nota da objetiva, cada uma das 60 questões vale o mesmo, geral ou específica: os pesos 1 e 2 do edital incidem sobre a nota de cada prova, e a de gerais tem metade das questões.</div></div>`;
  }
  function listaHtml(){
    const qs = filtrar(), tot = qs.length, L = new Map(), b = fold(busca);
    qs.forEach(q=>[].concat(q[F.ver]).forEach(t=>{ const k = F.ver==='t' ? q.m+'|'+t : t; let r = L.get(k); if(!r) L.set(k, r = {k, t, m:q.m, q:[]}); r.q.push(q); }));
    const todas = [...L.values()].sort((x,y)=>y.q.length-x.q.length || x.t.localeCompare(y.t,'pt',{numeric:true}));
    if(F.ver==='t') pctLista(todas.map(r=>r.q.length)).forEach((p,i)=>{ todas[i].p = p; });   // cada questão está em um tópico só
    else todas.forEach(r=>{ r.p = pct(r.q.length,tot); r.ms = conta(r.q, q=>q.m); r.m = r.ms[0][0]; });   // a mesma lei ou súmula pode ser de várias matérias: vale a que tem mais questões
    const ls = todas.filter(r=>!b || fold(r.t).includes(b)), vis = ls.slice(0,limite);
    const semComp = F.ver==='t' ? 0 : qs.filter(q=>!q[F.ver].length).length;
    const linha = r=>{
      const k = x=>r.q.filter(q=>q.r===x).length, c = k('c'), d = k('d'), e = k('e'), f = c+d+e, ab = aberto===r.k;
      return `<li class="${ab?'ab':''}"><button type="button" class="in-lin" data-k="${escapeHtml(r.k)}" aria-expanded="${ab}"><span class="nm">${selo(r.m)}<span>${titulo(r.t)}${F.ver==='t' && emProvas(r.m,r.t) ? `<span class="in-pv">caiu em ${emProvas(r.m,r.t)} de ${W.provas.length} provas</span>` : ''}${r.ms && r.ms.length>1 ? `<span class="in-pv">${r.ms.map(x=>x[0]+' '+x[1]).join(' · ')}</span>` : ''}</span></span>
        <b class="n">${r.q.length}</b><span class="p">${r.p}</span>${f ? resBloco(c,d,e) : '<span class="nr">ainda sem resultado</span>'}</button>${ab ? detalheHtml(r) : ''}</li>`; };
    const sobrepoe = F.ver!=='t' && qs.some(q=>q[F.ver].length>1);
    return `${vis.length ? `<div class="in-cab"><span>${F.ver==='t'?'Tópico':F.ver==='l'?'Lei e capítulo':'Artigo, súmula ou tema de doutrina'}</span><span class="n">Questões e % ${F.mat==='*' ? 'do total' : 'de '+F.mat}${recorte() ? ' em '+escapeHtml(recorte()) : ''}</span><span>Resultado das já resolvidas</span></div><ol class="in-lista">${vis.map(linha).join('')}</ol>` : `<p class="in-vazio">Nenhum resultado${b ? ' para "'+escapeHtml(busca)+'"' : ' com esses filtros'}.</p>`}
      ${ls.length>limite ? `<button type="button" class="in-mais" data-mais>Mostrar mais ${Math.min(25,ls.length-limite)} de ${ls.length-limite}</button>` : ''}
      ${sobrepoe ? `<p class="in-obs">Nesta visão a soma passa de 100%, porque uma questão pode cobrar mais de uma lei ou súmula e conta em cada uma.</p>` : ''}
      ${semComp ? `<p class="in-obs">${nq(semComp)} de interpretação de texto ou de RLM não ${semComp===1?'entra':'entram'} nesta lista, porque não ${semComp===1?'tem':'têm'} artigo nem tema marcado.</p>` : ''}`;
  }
  function desenharLista(){
    const el = document.getElementById('inLista'); el.innerHTML = listaHtml();
    el.querySelectorAll('.in-lin').forEach(x=>x.addEventListener('click', ()=>{ const k = x.dataset.k; aberto = aberto===k ? null : k; todasQ = false; desenharLista(); const n = [...el.querySelectorAll('.in-lin')].find(y=>y.dataset.k===k); if(n) n.focus({preventScroll:true}); }));
    const m = el.querySelector('[data-mais]'); if(m) m.addEventListener('click', ()=>{ limite += 25; desenharLista(); });
    const t = el.querySelector('[data-todasq]'); if(t) t.addEventListener('click', ()=>{ todasQ = true; desenharLista(); });
  }
  function desenhar(){
    const box = document.getElementById('incBox'), tot = filtrar().length;
    box.innerHTML = `${filtrosHtml()}<div class="in-corpo">${materiasHtml()}<div class="in-princ">
      <div class="in-topo"><h3>${F.mat==='*' ? 'Todas as matérias' : selo(F.mat)+escapeHtml(SUBJECT_NAMES[F.mat]||F.mat)} <span class="qt">${nq(tot)}${recorte() ? ' em '+escapeHtml(recorte()) : ''}${F.mat==='*' ? '' : ', '+pctMat()+' do total'}</span></h3>
        <label class="in-ver">Ver por <select data-f="ver">${VER.map(v=>op(v[0],v[1],F.ver)).join('')}</select></label>
        <input type="search" id="incBusca" placeholder="Buscar nesta lista" value="${escapeHtml(busca)}" aria-label="Buscar nesta lista"></div>
      <div id="inLista"></div></div></div>`;
    box.querySelectorAll('[data-f]').forEach(s=>s.addEventListener('change', ()=>mudar({[s.dataset.f]:s.value})));
    box.querySelectorAll('[data-cg]').forEach(x=>x.addEventListener('click', ()=>{ const c = x.dataset.cg; mudar({cargos: !c ? [] : F.cargos.includes(c) ? F.cargos.filter(y=>y!==c) : F.cargos.concat(c)}); }));
    box.querySelectorAll('[data-mat]').forEach(x=>x.addEventListener('click', ()=>mudar({mat:x.dataset.mat})));
    const l = box.querySelector('[data-limpar]'); if(l) l.addEventListener('click', ()=>{ busca = ''; mudar(Object.assign({}, PADRAO, {ver:F.ver})); });
    const i = box.querySelector('#incBusca'); i.addEventListener('input', ()=>{ busca = i.value; aberto = null; limite = 25; desenharLista(); });
    desenharLista();
  }
  function carregar(){
    if(pediu) return; pediu = true;
    const ler = (u)=>fetch(u).then(r=>r.ok ? r.json() : Promise.reject(r.status));
    const pronto = ()=>{ window.renderIncidencia(); window.renderPeso(); };
    ler('provas-peso.json?v=2').then(j=>{ W = j; if(D) pronto(); }).catch(()=>{});
    ler('questoes-mapa.json?v=6').then(j=>{ j.q = j.q.filter(q=>!FORA.includes(q.m)); D = j; D.q.forEach(q=>{ q.b = banca(q); });
      let visto = false;   // respostas captadas depois da geração do mapa
      AoVivo.usar(m=>{ let n = 0; D.q.forEach(q=>{ const v = AoVivo.vale(m, q.q, q.r, q.r ? q.rd : ''); if(v.novo){ const r = v.r[0]; if(q.r!==r) n++; q.r = r; q.rd = v.t; } }); if(n && visto) window.renderIncidencia(); });
      pronto(); visto = true; }).catch(e=>{ erro = String(e); if(!D) window.renderIncidencia(); else console.error(e); });
  }
  window.renderPeso = function(){
    const box = document.getElementById('pesoBox'); if(!box) return;
    if(D && W) box.innerHTML = pesoHtml(); else carregar();
  };
  window.renderIncidencia = function(){
    const box = document.getElementById('incBox'); if(!box) return;
    if(!D){
      box.innerHTML = `<p class="note">${erro ? 'Não consegui carregar as questões. Recarregue a página para tentar de novo.' : 'Carregando as questões…'}</p>`;
      carregar(); return;
    }
    if(!lido){ lido = true; try{ const s = JSON.parse(lsGet('incFiltro2','{}')); Object.keys(PADRAO).forEach(k=>{ if(s && s[k]!==undefined && typeof s[k]===typeof PADRAO[k]) F[k] = s[k]; }); if(FORA.includes(F.mat)) F.mat = '*'; }catch(e){} }
    desenhar();
  };
})();
