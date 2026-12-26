(function () {
  var $ = function (id) { return document.getElementById(id); }, el = Sessao.el, seg = Sessao.seg, num = Sessao.num, L = Sessao.lista();
  var TIPO = { regra: 'Regra', plano: 'Planejador', agente: 'Busca', skill: 'Agente', ibge: 'IBGE', painel: 'Painel', ia: 'Bela Teste', erro: 'Atenção', fim: 'Fim', rota: 'Direção' };
  if (!L.length) { $('lista').append(el('p', 'load', 'Nenhuma pergunta ainda. Pergunte algo na página inicial e volte aqui.')); return; }
  $('baixar').hidden = false;
  var alvo = location.hash.slice(2);
  L.slice().reverse().forEach(function (r, i) {
    var d = el('details', 'log'); d.id = 'p' + r.n; d.open = alvo ? String(r.n) === alvo : i === 0;
    var s = el('summary'); s.append(el('strong', '', r.pergunta), el('span', '', seg(r.total || 0) + ', ' + num(r.tokens.entrada + r.tokens.saida + r.tokens.raciocinio) + ' tokens, ' + r.tokens.viagens + (r.tokens.viagens === 1 ? ' ida à IA' : ' idas à IA'))); d.append(s);
    var ol = el('ol'); r.etapas.forEach(function (e) { var li = el('li', 'e-' + e.tipo), c = el('div', 'e-cab'); c.append(el('span', 'e-tipo', TIPO[e.tipo] || e.tipo), el('strong', '', e.titulo), el('span', 'e-ms', e.cache ? 'na hora' : !e.ms ? '' : e.ms >= 1000 ? seg(e.ms) : e.ms + ' ms')); li.append(c); if (e.detalhe) li.append(el('p', '', e.detalhe)); ol.append(li); });
    d.append(ol); $('lista').append(d);
  });
  if (alvo && $('p' + alvo)) $('p' + alvo).scrollIntoView({ block: 'start' });
  $('baixar').onclick = function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(L, null, 2)], { type: 'application/json' })); a.download = 'logs-bela-teste.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); };
})();
