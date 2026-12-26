// Mapa das skills e prova de acerto do Planejador.
(function () {
  var $ = function (id) { return document.getElementById(id); }, el = Sessao.el, num = Sessao.num, C = Conhecimento, L = Sessao.lista().filter(function (r) { return r.fim && r.skills.length; });
  Object.keys(C.AGENTES).forEach(function (a) {
    var A = C.AGENTES[a], c = el('section', 'ag'), ul = el('ul'); c.append(el('h3', '', A.nome), el('p', '', A.papel));
    C.NOMES.filter(function (n) { return C.SKILLS[n].agente === a; }).forEach(function (n) {
      var S = C.SKILLS[n], usos = L.filter(function (r) { return r.skills.indexOf(n) > -1; }).length, li = el('li'), d = el('details'), s = el('summary'); s.append(el('strong', '', n), el('span', '', usos ? ' usada ' + usos + (usos === 1 ? ' vez' : ' vezes') + ' nesta visita' : ''));
      d.append(s); [['O que faz', S.faz], ['Quando usar', S.use], ['Quando não usar', S.nao], ['Precisa de', S.precisa], ['Fonte', S.fonte], ['Cuidado', Skills.LISTA[n].cuidado], ['Exemplo', S.exemplos[0]]].forEach(function (x) { var p = el('p'); p.append(el('b', '', x[0] + ': '), x[1]); d.append(p); }); li.append(d); ul.append(li);
    });
    c.append(ul); $('agentes').append(c);
  });
  $('prompt').textContent = C.promptPlanejador();

  var com = L.filter(function (r) { return r.acordo === true || r.acordo === false; }), ok = com.filter(function (r) { return r.acordo; }).length, jul = L.filter(function (r) { return r.certo === true || r.certo === false; }), bons = jul.filter(function (r) { return r.certo; }).length, div = com.filter(function (r) { return !r.acordo; });
  var v = $('visita');
  if (!L.length) v.append(el('p', 'load', 'Faça perguntas na página inicial. Aqui aparece se o Planejador e a regra do site escolheram a mesma skill, e as que você marcou como certas.'));
  else {
    if (com.length) v.append(el('p', 'big', 'Planejador e regra concordaram em ' + ok + ' de ' + com.length + (com.length === 1 ? ' pergunta.' : ' perguntas.')));
    v.append(el('p', '', jul.length ? 'Você marcou ' + bons + ' de ' + jul.length + ' como certas.' : 'Você ainda não marcou nenhuma resposta como certa ou errada na página inicial.'));
    if (div.length) { v.append(el('h3', '', 'Divergências para conferir')); var u = el('ul', 'list'); div.forEach(function (r) { var li = el('li'); li.append(el('strong', '', r.pergunta), el('p', '', 'Planejador: ' + ((r.plano || []).join(', ') || 'nenhuma') + '. Regra: ' + ((r.regra || []).join(', ') || 'nenhuma') + '. Motivo: ' + (r.motivo || ''))); u.append(li); }); v.append(u); }
  }

  // Prova: cada exemplo da base tem uma skill esperada.
  var parar = null;
  $('f-prova').onsubmit = function (e) {
    e.preventDefault();
    if (parar) { parar.abort(); return; }
    if (!IA.temChave()) { $('andamento').textContent = 'Conecte a chave da IA na página inicial, nesta mesma aba, e volte aqui.'; return; }
    var por = $('quantas').value === 'todas' ? 3 : 1, casos = [], R = [], i = 0; for (var k = 0; k < por; k++) C.NOMES.forEach(function (n) { casos.push([C.SKILLS[n].exemplos[k], n]); });
    parar = new AbortController(); $('rodar').textContent = 'Parar'; $('resultado').replaceChildren();
    function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function prox(tent) {
      if (parar.signal.aborted || i >= casos.length) return Promise.resolve();
      $('andamento').textContent = 'Pergunta ' + (i + 1) + ' de ' + casos.length + ': ' + casos[i][0];
      return IA.planejar(casos[i][0], null, parar.signal).then(function (p) { R.push({ q: casos[i][0], certa: casos[i][1], deu: p.skills, motivo: p.motivo, ok: Skills.concordam(p.skills, [casos[i][1]]), tk: p.tokens.entrada + p.tokens.saida + p.tokens.raciocinio }); i++; mostrar(); return espera(1500).then(function () { return prox(0); }); },
        function (er) { if (parar.signal.aborted) return; if (er.chave || er.status === 401 || er.status === 403) throw er; if (tent < 2) { $('andamento').textContent = er.status === 429 ? 'Limite por minuto do Google. Esperando 20 segundos…' : 'Sem resposta. Tentando de novo…'; return espera(er.status === 429 ? 20000 : 2000).then(function () { return prox(tent + 1); }); } R.push({ q: casos[i][0], certa: casos[i][1], deu: null, motivo: IA.explicar(er), ok: false }); i++; mostrar(); return prox(0); });
    }
    function mostrar() {
      var val = R.filter(function (x) { return x.deu; }), n = val.filter(function (x) { return x.ok; }).length, w = $('resultado'), t = el('table'), h = el('tr'); if (!val.length) return;
      ['Pergunta', 'Skill certa', 'Planejador escolheu', 'Resultado'].forEach(function (x) { h.append(el('th', '', x)); }); t.append(h);
      R.slice().sort(function (a, b) { return a.ok - b.ok; }).forEach(function (x) { var tr = el('tr', x.ok ? '' : 'erro'); [x.q, x.certa, x.deu ? x.deu.join(', ') || 'nenhuma' : 'sem resposta', x.deu ? (x.ok ? 'Acertou' : 'Errou. ' + x.motivo) : x.motivo].forEach(function (y) { tr.append(el('td', '', y)); }); t.append(tr); });
      var rl = el('div', 'rolagem'); rl.append(t); w.replaceChildren(el('p', 'big', 'Acertou ' + n + ' de ' + val.length + ' (' + num(n / val.length * 100) + '%).'), el('p', 'note', 'Tokens usados na prova: ' + num(val.reduce(function (s, x) { return s + x.tk; }, 0)) + '.'), rl);
    }
    prox(0).then(function () { $('andamento').textContent = parar.signal.aborted ? 'Prova interrompida.' : 'Prova concluída.'; }, function (er) { $('andamento').textContent = IA.explicar(er); }).then(function () { parar = null; $('rodar').textContent = 'Rodar a prova'; });
  };
})();
