// Balanço automático das tarefas de questões: acertos seguros, acertos com dúvida, minutos e "Concluído".
// Lê as respostas captadas nos últimos dias (?action=capturas), casa com a tarefa pelo número do caderno (e pela lista de
// códigos, quando o link traz uma) e preenche só o que estiver vazio. O que você digita nunca é trocado.
// Só lança sozinho quando todas as questões foram respondidas; antes disso mostra o andamento e o botão "lançar assim".
// auto_<id> guarda o que o site preencheu: {a, d, m, n, t} (t = hora da última resposta usada).
(function(){
  const DIAS = 2, PAUSA = 10*60e3, ATRASO = 10, ADIANTO = 4;   // dias de respostas lidos; intervalo maior que 10 min é pausa; tarefa até 10 dias atrás ou 4 à frente
  let ocupado = false, ultima = 0, parciais = {};
  const num = s=>(/notebook_ids(?:%5B%5D|\[\])=(\d+)/i.exec(s||'')||[])[1] || '';
  const lista = t=>{ const m = /[?&]q=([^&]+)/.exec(t.link||''); return m ? decodeURIComponent(m[1]).split(',').map(x=>x.trim()).filter(Boolean) : null; };
  const diaNum = s=>{ const [d,m,a] = s.split('/').map(Number); return Date.UTC(a,m-1,d)/864e5; };
  const diaTs = t=>{ const d = new Date(t); return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5; };
  const autoDe = id=>{ try{ return JSON.parse(lsGet('auto_'+id,'')) || null; }catch(e){ return null; } };
  const mediana = v=>{ const s = [...v].sort((a,b)=>a-b), i = s.length>>1; return s.length%2 ? s[i] : (s[i-1]+s[i])/2; };
  // Tempo = soma dos intervalos entre respostas. Pausa (mais de 10 min) e a 1ª questão valem a mediana dos intervalos.
  // Conferido em 02/01/2027 com 92 tarefas digitadas: diferença mediana de 1 minuto.
  function minutos(tempos){
    const ts = [...tempos].sort((a,b)=>a-b), g = ts.slice(1).map((t,i)=>t-ts[i]), curtos = g.filter(x=>x<=PAUSA);
    if(!curtos.length) return 0;
    const med = mediana(curtos);
    return Math.max(1, Math.round((g.reduce((s,x)=>s+(x<=PAUSA ? x : med),0)+med)/6e4));
  }
  function conta(caps){
    const r = { a:0, d:0, e:0, n:caps.length, t:Math.max(...caps.map(c=>c.t)), m:minutos(caps.map(c=>c.t)) };
    caps.forEach(c=>{ r[c.k==='erro' ? 'e' : c.k==='duvida' ? 'd' : 'a']++; });
    return r;
  }
  // [{t:tarefa, r:conta, alvo}] para as tarefas que as respostas lidas alcançam
  function casar(capturas, tarefas){
    const cad = {};
    capturas.forEach(c=>{
      const nb = num(c.pagina), t = Date.parse(c.ts); if(!nb || !t || !/^Q\d+$/.test(c.codigo)) return;
      let al = c.alternativas; try{ for(let i=0;i<3 && typeof al==='string';i++) al = JSON.parse(al); }catch(e){ al = []; }
      al = Array.isArray(al) ? al : [];
      const risc = c.riscadas_ini || al.filter(x=>x.d).map(x=>x.l).join(',');
      (cad[nb] = cad[nb] || []).push({ cod:c.codigo, t, k:AoVivo.classe(c.resultado!=='erro', al.length, risc) });
    });
    const qs = tarefas.filter(t=>t.type==='Questões' && cad[num(t.link)]).map(t=>{
      const l = lista(t), nb = num(t.link), au = autoDe(t.id);
      return { t, l, nb, au, dia:diaNum(effectiveDate(t)), pool:cad[nb].filter(c=>!l || l.includes(c.cod)) };
    }).filter(x=>x.pool.length);
    const out = [];
    qs.forEach(x=>{
      const mesmas = qs.filter(y=>y!==x && y.nb===x.nb), usado = Math.max(0, ...mesmas.map(y=>y.au ? y.au.t : 0));
      const m = new Map(); x.pool.filter(c=>c.t>usado).sort((a,b)=>a.t-b.t).forEach(c=>m.set(c.cod,c));
      const caps = [...m.values()]; if(!caps.length) return;
      const feito = diaTs(Math.max(...caps.map(c=>c.t))), dist = y=>Math.abs(y.dia-feito);
      if(x.dia<feito-ATRASO || x.dia>feito+ADIANTO) return;
      // o mesmo caderno em duas datas: as respostas são da tarefa mais próxima do dia em que foram dadas
      if(mesmas.some(y=>!y.au && (dist(y)<dist(x) || (dist(y)===dist(x) && y.dia<x.dia)))) return;
      const qt = Number(effectiveAmount(x.t)) || 0;
      out.push({ t:x.t, r:conta(caps), alvo:x.l ? Math.min(x.l.length, qt||x.l.length) : qt, lista:!!x.l });
    });
    return out;
  }
  const vazio = v=>v==='' || v===undefined || v===null;
  const meu = (id,campo,k)=>{ const v = lsGet(campo+id,''), au = autoDe(id); return vazio(v) || (!!au && String(au[k])===String(v)); };   // vazio ou preenchido pelo site
  const aceita = t=>!!autoDe(t.id) || lsGet('status_'+t.id,'Pendente')!=='Concluído' || (vazio(lsGet('acertosSeguros_'+t.id,'')) && vazio(lsGet('acertosDuvida_'+t.id,'')));
  function lancar(t, r, n){
    const id = t.id, tinha = autoDe(id), A = meu(id,'acertosSeguros_','a') && meu(id,'acertosDuvida_','d');
    const M = r.m && meu(id,'min_','m');
    if(A){ lsSet('acertosSeguros_'+id, r.a); lsSet('acertosDuvida_'+id, r.d); }
    if(M) lsSet('min_'+id, r.m);
    if(n && Number(effectiveAmount(t))!==n) lsSet('qtd_'+id, n);
    if(!tinha && lsGet('status_'+id,'Pendente')!=='Concluído') lsSet('status_'+id, 'Concluído');   // se você voltar para Pendente, fica Pendente
    lsSet('auto_'+id, JSON.stringify({ a:A ? r.a : null, d:A ? r.d : null, m:M ? r.m : null, n:r.n, t:r.t }));
  }
  function digitando(){ const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  function redesenhar(){ if(digitando()) return setTimeout(redesenhar, 4000); renderAll(); updateProgress(); populateTaskSelect(); refreshDesempenhoIfVisible(); }
  const hojeMenos = n=>{ const d = new Date(); d.setHours(0,0,0,0); return new Date(d-n*864e5).toISOString(); };

  async function rodar(){
    if(ocupado || !accessKey() || !tasks.length || Date.now()-ultima<45e3) return;
    ocupado = true; ultima = Date.now();
    try{
      const ak = '&ak='+encodeURIComponent(accessKey());
      const j = await (await fetch(WEBAPP_URL+'?action=capturas&limite=600&desde='+hojeMenos(DIAS)+ak)).json();
      const ach = casar(j.capturas||[], tasks).filter(x=>aceita(x.t)), antes = JSON.stringify(parciais); parciais = {};
      const novos = ach.filter(x=>{
        if(!x.alvo || x.r.n<x.alvo || timerTaskId===x.t.id){ const au = autoDe(x.t.id); if(!au) parciais[x.t.id] = x; return false; }
        const au = autoDe(x.t.id); return !au || au.t!==x.r.t || au.n!==x.r.n || (au.a!==null && (au.a!==x.r.a || au.d!==x.r.d));
      });
      if(novos.length){
        // confere no servidor antes de escrever: você pode ter digitado em outro aparelho com esta página aberta
        const srv = await (await fetch(WEBAPP_URL+'?action=data'+ak)).json();
        if(!srv || srv.erro) return;
        novos.forEach(x=>{
          ['acertosSeguros_','acertosDuvida_','min_','status_','qtd_','auto_'].forEach(c=>{ const k = c+x.t.id; if(!saveDirtyKeys.has(k) && srv[k]!==undefined) STORE[k] = srv[k]; });
          if(aceita(x.t)) lancar(x.t, x.r, !x.lista && x.r.n>x.alvo ? x.r.n : 0);
        });
      }
      if(novos.length || JSON.stringify(parciais)!==antes) redesenhar();
    }catch(e){ console.warn('Balanço automático:', e); }
    finally{ ocupado = false; }
  }

  // texto pequeno sob os acertos: o que o site preencheu, ou o andamento do caderno
  window.autoBalancoHtml = t=>{
    const p = parciais[t.id];
    if(p && timerTaskId===t.id) return `<div class="auto-bal"><span>${p.r.n}/${p.alvo||'?'} respondidas</span>${p.alvo && p.r.n>=p.alvo ? '<br>Salve o tempo no cronômetro para o site lançar os acertos.' : ''}</div>`;   // concluir agora tiraria a tarefa da lista do cronômetro
    if(p) return `<div class="auto-bal"><span title="${p.r.a} com certeza, ${p.r.d} com dúvida, ${p.r.e} erros">${p.r.n}/${p.alvo||'?'} respondidas</span> <button type="button" data-lancar="${t.id}" title="Lançar com as ${p.r.n} respondidas e marcar como concluída">lançar assim</button></div>`;
    const au = autoDe(t.id); if(!au) return '';
    const s = au.a!==null && String(au.a)===lsGet('acertosSeguros_'+t.id,'') && String(au.d)===lsGet('acertosDuvida_'+t.id,''), m = au.m!==null && String(au.m)===lsGet('min_'+t.id,'');
    return s || m ? `<div class="auto-bal" title="Preenchido com as respostas captadas pela extensão. Para corrigir, digite por cima.">${s && m ? 'acertos e minutos automáticos' : s ? 'acertos automáticos' : 'minutos automáticos'}</div>` : '';
  };
  document.addEventListener('click', e=>{
    const b = e.target.closest && e.target.closest('[data-lancar]'); if(!b) return;
    const p = parciais[b.dataset.lancar]; if(!p) return;
    delete parciais[b.dataset.lancar]; lancar(p.t, p.r, p.r.n); redesenhar();
  });
  window.AutoBalanco = { rodar, casar, minutos, conta };
  setTimeout(rodar, 5000);
  document.getElementById('swApply').addEventListener('click', ()=>{ if(!timerTaskId){ ultima = 0; rodar(); } });   // tempo salvo: lança o resto
  setInterval(()=>{ if(!document.hidden) rodar(); }, 3*60e3);
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) rodar(); });
})();
