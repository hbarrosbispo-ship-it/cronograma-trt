// Respostas captadas pela extensão (e pela página Questões offline), lidas direto do backend.
// Usado pelo cronograma (index.html, incidencia.js) e por todas as páginas do compilado, para que erros, dúvidas e
// acertos apareçam sem esperar uma nova geração do compilado. Regra única, igual à de sincronizar.py:
//   vale a ÚLTIMA resposta de cada questão; dúvida = acertou com 2+ vivas NA HORA da resposta, inclusive
//   sem riscar nenhuma, que é "não sabia" (decisão de 02/01/2027)
//   (nas capturas antigas, sem esse dado, vale como a tesourinha ficou no fim).
(function () {
  if (window.AoVivo) return;
  var URL_ = 'https://script.google.com/macros/s/AKfycbwrbaghAE1EsQzcvOCsTLn-B6lYzT29bXtrA_hPVM5A0qMlxBl_dfJ4P-zFi6VjdXuVqA/exec';
  var CACHE = 'aoVivoV2', pedido = null;
  var p2 = function (n) { return String(n).padStart(2, '0'); };
  // "2027-01-02T15:44" no horário daqui; o compilado guarda a data da última resposta no mesmo formato
  function local(ts) { var d = new Date(ts); return isNaN(d) ? '' : d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function classe(acertou, nAlt, riscadas) {
    if (!acertou) return 'erro';
    var n = !riscadas || riscadas === 'nenhuma' ? 0 : riscadas.split(',').length;
    return nAlt - n >= 2 ? 'duvida' : 'certeza';
  }
  // linhas cruas de ?action=respostas, com o código Q completado nas primeiras capturas, que vieram sem ele
  function linhas() {
    if (pedido) return pedido;
    var ak = ''; try { ak = localStorage.getItem('cronoKey') || ''; } catch (e) {}
    if (!ak) return Promise.resolve([]);
    pedido = fetch(URL_ + '?action=respostas&ak=' + encodeURIComponent(ak)).then(function (r) { return r.json(); }).then(function (j) {
      var ls = (j && j.respostas) || [], cod = {};
      ls.forEach(function (c) { if (/^Q\d+$/.test(c[1])) cod[c[2]] = c[1]; });
      ls.forEach(function (c) { c[1] = cod[c[2]] || c[1]; });
      if (ls.length) try { localStorage.setItem(CACHE, JSON.stringify(mapear(ls))); } catch (e) {}
      return ls;
    }).catch(function (e) { pedido = null; throw e; });
    return pedido;
  }
  // { Q123: [classe, "2027-01-02T15:44"] }
  function mapear(ls) {
    var m = {};
    ls.forEach(function (c) { var t = local(c[0]); if (t && /^Q\d+$/.test(c[1]) && (!m[c[1]] || t >= m[c[1]][1])) m[c[1]] = [classe(c[3] === 'a', c[5], c[7] || c[6]), t]; });
    return m;
  }
  function guardado() { try { return JSON.parse(localStorage.getItem(CACHE)) || null; } catch (e) { return null; } }
  // resultado que vale: o da resposta captada, se for mais novo que o do compilado (data sem hora = o dia inteiro já está nele)
  function vale(mapa, cod, res, data) {
    var v = mapa && mapa[cod], d = data ? (data.length > 10 ? data : data + 'T99') : '';
    return v && v[1] > d ? { r: v[0], t: v[1], novo: true } : { r: res, t: data || '', novo: false };
  }
  window.AoVivo = { linhas: linhas, mapear: mapear, guardado: guardado, vale: vale, classe: classe, local: local, url: URL_,
    // chama f(mapa) já com o que está guardado neste navegador e de novo quando o backend responder
    usar: function (f) { var g = guardado(); if (g) f(g); linhas().then(function (ls) { if (ls.length) f(mapear(ls)); }).catch(function () {}); } };
})();
