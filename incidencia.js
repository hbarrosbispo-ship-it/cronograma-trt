// Edital › Incidência: mapa de todas as questões dos cadernos (cargo, ano, tribunal, assunto e artigo).
// Dados: questoes-mapa.json, gerado por ../mapa-questoes/gerar_mapa.py a partir da leitura dos cadernos no QConcursos.
(function(){
  const CARGOS = [['AJAJ','Analista, Área Judiciária'],['OJAF','Oficial de Justiça'],['TJAA','Técnico, Área Administrativa'],['AJAA','Analista, Área Administrativa'],['AJAE','Analista, Apoio Especializado'],['TJAE','Técnico, Apoio Especializado e outros'],['JUR','Carreiras jurídicas (juiz, procurador, defensor, promotor)'],['OUT','Outros cargos']];
  const NIVEIS = [['cap','Tópico (caderno)'],['ass','Assunto do QConcursos'],['lei','Lei e capítulo'],['art','Artigo, súmula ou tema']];
  const COLS = [['cargo','Cargo'],['ano','Ano'],['org','Tipo de órgão'],['nada','Sem colunas']];
  const ORG = {TRT:'TRT', TST:'TST e outros da Justiça do Trabalho', TJ:'TJ', TRF:'TRF', TRE:'TRE', MPDP:'MP, Defensoria e Procuradoria', OUT:'Outros órgãos'};
  let D = null, erro = '', aberto = new Set(), limite = 40, busca = '';
  const F = Object.assign({ mat:'*', cargos:[], a1:'', a2:'', org:'*', orgao:'*', res:'*', niv:'cap', col:'cargo', sim:'1' }, (()=>{ try{ return JSON.parse(lsGet('incFiltro','{}')) || {}; }catch(e){ return {}; } })());
  const fold = s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const pct = (n,t)=>t ? (n/t*100).toFixed(1).replace('.',',')+'%' : '-';
  function carregar(){
    fetch('questoes-mapa.json?v=2').then(r=>r.ok ? r.json() : Promise.reject(r.status)).then(j=>{ D = j; renderIncidencia(); }).catch(e=>{ erro = String(e); renderIncidencia(); });
  }
  const temas = q=>F.niv==='cap' ? [q.t] : F.niv==='ass' ? (q.a.length ? q.a : ['(sem assunto no QConcursos)']) : (q[F.niv==='lei' ? 'l' : 'd'].length ? q[F.niv==='lei' ? 'l' : 'd'] : ['(ainda sem compilado)']);
  // "menos" deixa um filtro de fora, para contar as opções dele
  function filtrar(menos){
    return D.q.filter(q=>(menos==='mat' || F.mat==='*' || q.m===F.mat)
      && (menos==='cargos' || !F.cargos.length || q.c.some(c=>F.cargos.includes(c)))
      && (!F.a1 || q.y>=+F.a1) && (!F.a2 || q.y<=+F.a2)
      && (menos==='org' || F.org==='*' || q.o===F.org) && (F.orgao==='*' || q.g===F.orgao)
      && (F.res==='*' || (F.res==='ed' ? q.r==='e' || q.r==='d' : q.r===F.res)));
  }
  const op = (v,ls)=>ls.map(o=>`<option value="${escapeHtml(o[0])}" ${String(v)===String(o[0])?'selected':''}>${escapeHtml(o[1])}</option>`).join('');
  function nomeCargo(c){ return (CARGOS.find(x=>x[0]===c)||[c,c])[1]; }
  function renderIncidencia(){
    const box = document.getElementById('incBox'); if(!box) return;
    if(!D){ box.innerHTML = `<p class="note">${erro ? 'Não consegui carregar o mapa das questões ('+escapeHtml(erro)+').' : 'Carregando o mapa das questões…'}</p>`; if(!erro) carregar(); return; }
    const qs = filtrar(), tot = qs.length, anos = [...new Set(D.q.map(q=>q.y))].sort((a,b)=>b-a);
    const conta = (ls,f)=>{ const m = {}; ls.forEach(q=>[].concat(f(q)).forEach(k=>{ m[k] = (m[k]||0)+1; })); return m; };
    const cM = conta(filtrar('mat'), q=>q.m), cC = conta(filtrar('cargos'), q=>q.c), cO = conta(filtrar('org'), q=>q.o);
    const mats = SUBJECTS.filter(s=>D.q.some(q=>q.m===s));
    const orgaos = [...new Set(D.q.filter(q=>F.org==='*' || q.o===F.org).map(q=>q.g))].sort((a,b)=>a.localeCompare(b,'pt',{numeric:true}));
    // linhas
    const L = {}; qs.forEach(q=>new Set(temas(q)).forEach(t=>{ const k = q.m+'|'+t, r = L[k] = L[k] || {k, m:q.m, t, q:[], c:{}}; r.q.push(q); const cs = F.col==='cargo' ? q.c : F.col==='ano' ? [q.y] : F.col==='org' ? [q.o] : []; cs.forEach(c=>{ r.c[c] = (r.c[c]||0)+1; }); }));
    const b = fold(busca);
    const linhas = Object.values(L).filter(r=>!b || fold(r.t).includes(b) || fold(SUBJECT_NAMES[r.m]).includes(b)).sort((x,y)=>(x.t[0]==='(')-(y.t[0]==='(') || y.q.length-x.q.length || x.t.localeCompare(y.t,'pt',{numeric:true}));
    const cols = F.col==='cargo' ? CARGOS.map(c=>c[0]).filter(c=>qs.some(q=>q.c.includes(c)) && (!F.cargos.length || F.cargos.includes(c))) : F.col==='ano' ? [...new Set(qs.map(q=>q.y))].sort((a,b2)=>b2-a) : F.col==='org' ? Object.keys(ORG).filter(o=>qs.some(q=>q.o===o)) : [];
    const cTot = {}; cols.forEach(c=>{ cTot[c] = qs.filter(q=>F.col==='cargo' ? q.c.includes(c) : F.col==='ano' ? q.y===c : q.o===c).length; });
    const max = Math.max(1, ...linhas.map(r=>r.q.length));
    const cel = (r,c)=>{ const n = r.c[c]||0; if(!n) return '<td class="inc-z">·</td>'; const p = n/cTot[c], a = Math.min(.62, .08+p*3.2); return `<td class="inc-c" style="background:rgba(48,84,150,${a.toFixed(2)});${a>.42?'color:#fff':''}" title="${n} de ${cTot[c]} questões (${pct(n,cTot[c])})">${n}</td>`; };
    const lista = r=>`<tr class="inc-q"><td colspan="${cols.length+4}">${r.q.slice().sort((x,y)=>y.y-x.y).map(q=>`<a href="https://www.qconcursos.com/questoes-de-concursos/questoes${q.u?'/'+q.u:'?q='+q.q}" target="_blank" rel="noopener" title="${escapeHtml(D.p[q.p]||'')}"><b>${q.q}</b> ${q.y} · ${escapeHtml(q.g)} · ${q.c.join(' e ')}${q.r==='e'?' <i class="e">errei</i>':q.r==='d'?' <i class="d">dúvida</i>':''}</a>`).join('')}</td></tr>`;
    const ed = r=>{ const f = r.q.filter(q=>q.r).length, e = r.q.filter(q=>q.r==='e').length, d = r.q.filter(q=>q.r==='d').length; return f ? `<span title="${e} erros e ${d} dúvidas em ${f} resolvidas">${Math.round((e+d)/f*100)}% <small>de ${f}</small></span>` : '<span class="inc-z">-</span>'; };
    const rotCol = c=>F.col==='org' ? ORG[c].split(' ')[0].replace(/,$/,'') : c;
    const vis = linhas.slice(0,limite);
    box.innerHTML = `<div class="inc-aviso">São <b>${D.q.length} questões</b> dos seus cadernos, lidas em ${D.data}. A incidência é a dos cadernos, que você montou por seleção (quase só FCC, provas recentes, questões que o PDF responde). Serve para comparar assuntos, cargos e anos entre si; não é o total que a FCC já cobrou.</div>
      <div class="inc-fil">
        <label>Matéria<select data-inc="mat">${op(F.mat,[['*','Todas as matérias']].concat(mats.map(m=>[m,SUBJECT_NAMES[m]+' ('+(cM[m]||0)+')'])))}</select></label>
        <label>Agrupar por<select data-inc="niv">${op(F.niv,NIVEIS)}</select></label>
        <label>Colunas<select data-inc="col">${op(F.col,COLS)}</select></label>
        <label>De<select data-inc="a1">${op(F.a1,[['','início']].concat(anos.map(a=>[a,a])))}</select></label>
        <label>Até<select data-inc="a2">${op(F.a2,[['','hoje']].concat(anos.map(a=>[a,a])))}</select></label>
        <label>Tipo de órgão<select data-inc="org">${op(F.org,[['*','Todos']].concat(Object.keys(ORG).filter(o=>D.q.some(q=>q.o===o)).map(o=>[o,ORG[o]+' ('+(cO[o]||0)+')'])))}</select></label>
        <label>Órgão<select data-inc="orgao">${op(F.orgao,[['*','Todos']].concat(orgaos.map(o=>[o,o])))}</select></label>
        <label>Meu resultado<select data-inc="res">${op(F.res,[['*','Todos'],['ed','Errei ou tive dúvida'],['e','Só erros'],['d','Só dúvidas'],['c','Só acertos']])}</select></label>
      </div>
      <div class="inc-cg"><span>Cargo:</span><button type="button" data-cg="" class="${F.cargos.length?'':'on'}">Todos</button>${CARGOS.filter(c=>D.q.some(q=>q.c.includes(c[0]))).map(c=>`<button type="button" data-cg="${c[0]}" class="${F.cargos.includes(c[0])?'on':''}" aria-pressed="${F.cargos.includes(c[0])}" title="${c[1]}"><b>${c[0]}</b> ${cC[c[0]]||0}</button>`).join('')}</div>
      <div class="inc-leg">${CARGOS.filter(c=>D.q.some(q=>q.c.includes(c[0]))).map(c=>`<b>${c[0]}</b> ${c[1]}`).join(' · ')}. Questão aplicada em mais de um cargo conta uma vez só, no primeiro desta ordem.</div>
      <div class="inc-topo"><span><b>${tot}</b> questões no filtro · <b>${linhas.length}</b> ${F.niv==='art'?'dispositivos':'assuntos'}</span><input type="search" id="incBusca" placeholder="Buscar assunto" value="${escapeHtml(busca)}" aria-label="Buscar assunto"><button type="button" id="incLimpar">Limpar filtros</button></div>
      <div class="inc-rol"><table class="inc-tab"><thead><tr><th>Assunto</th><th>Questões</th><th>% do filtro</th>${cols.map(c=>`<th class="n" title="${F.col==='cargo'?nomeCargo(c):F.col==='org'?ORG[c]:''}">${rotCol(c)}<small>${cTot[c]}</small></th>`).join('')}<th class="n" title="Erros e dúvidas sobre as questões já resolvidas">Erro ou<br>dúvida</th></tr></thead><tbody>
      ${vis.map(r=>`<tr class="inc-r${aberto.has(r.k)?' ab':''}" data-k="${escapeHtml(r.k)}" tabindex="0" role="button" aria-expanded="${aberto.has(r.k)}"><td><span class="inc-m" style="background:${SUBJ_COLORS[r.m]||'#305496'}">${r.m}</span>${escapeHtml(r.t)}</td><td><div class="inc-b"><span style="width:${r.q.length/max*100}%"></span></div><b>${r.q.length}</b></td><td>${pct(r.q.length,tot)}</td>${cols.map(c=>cel(r,c)).join('')}<td class="n">${ed(r)}</td></tr>${aberto.has(r.k)?lista(r):''}`).join('') || `<tr><td colspan="${cols.length+4}" class="inc-z" style="padding:16px">Nenhuma questão com esses filtros.</td></tr>`}
      </tbody></table></div>
      ${linhas.length>limite ? `<button type="button" class="subtab-btn" id="incMais" style="margin-top:10px">Mostrar mais (${linhas.length-limite})</button>` : ''}
      <p class="note">Clique em um assunto para ver as questões. ${F.niv==='lei'||F.niv==='art' ? 'Lei e artigo vêm dos compilados de revisão: questão de caderno sem compilado aparece em "ainda sem compilado". Uma questão pode citar vários dispositivos, então a soma passa de 100%.' : F.niv==='ass' ? 'Uma questão pode ter mais de um assunto no QConcursos, então a soma pode passar de 100%.' : ''}</p>`;
    const muda = ()=>{ lsSet('incFiltro', JSON.stringify(F)); limite = 40; renderIncidencia(); };
    box.querySelectorAll('[data-inc]').forEach(s=>s.addEventListener('change', ()=>{ F[s.dataset.inc] = s.value; if(s.dataset.inc==='org') F.orgao = '*'; muda(); }));
    box.querySelectorAll('[data-cg]').forEach(x=>x.addEventListener('click', ()=>{ const c = x.dataset.cg; F.cargos = !c ? [] : F.cargos.includes(c) ? F.cargos.filter(y=>y!==c) : F.cargos.concat(c); muda(); }));
    box.querySelectorAll('.inc-r').forEach(tr=>{ const f = ()=>{ const k = tr.dataset.k; aberto.has(k) ? aberto.delete(k) : aberto.add(k); renderIncidencia(); }; tr.addEventListener('click', f); tr.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); f(); } }); });
    const i = box.querySelector('#incBusca'); i.addEventListener('input', ()=>{ busca = i.value; limite = 40; renderIncidencia(); const n = document.getElementById('incBusca'); n.focus(); n.setSelectionRange(busca.length,busca.length); });
    box.querySelector('#incLimpar').addEventListener('click', ()=>{ Object.assign(F,{mat:'*',cargos:[],a1:'',a2:'',org:'*',orgao:'*',res:'*'}); busca = ''; muda(); });
    const m = box.querySelector('#incMais'); if(m) m.addEventListener('click', ()=>{ limite += 60; renderIncidencia(); });
  }
  window.renderIncidencia = renderIncidencia;
})();
