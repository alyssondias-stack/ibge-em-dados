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
  $('prompt-agente').textContent = Object.keys(C.AGENTES).filter(function (a) { return C.doAgente(a).length > 1; }).map(C.promptAgente).join('\n\n\n');

  var com = L.filter(function (r) { return r.acordo === true || r.acordo === false; }), ok = com.filter(function (r) { return r.acordo; }).length, jul = L.filter(function (r) { return r.certo === true || r.certo === false; }), bons = jul.filter(function (r) { return r.certo; }).length, div = com.filter(function (r) { return !r.acordo; });
  var v = $('visita');
  if (!L.length) v.append(el('p', 'load', 'Faça perguntas na página inicial. Aqui aparece se o Planejador e a regra do site escolheram a mesma skill, e as que você marcou como certas.'));
  else {
    if (com.length) v.append(el('p', 'big', 'Planejador e regra concordaram em ' + ok + ' de ' + com.length + (com.length === 1 ? ' pergunta.' : ' perguntas.')));
    v.append(el('p', '', jul.length ? 'Você marcou ' + bons + ' de ' + jul.length + ' como certas.' : 'Você ainda não marcou nenhuma resposta como certa ou errada na página inicial.'));
    if (div.length) { v.append(el('h3', '', 'Divergências para conferir')); var u = el('ul', 'list'); div.forEach(function (r) { var li = el('li'); li.append(el('strong', '', r.pergunta), el('p', '', 'Planejador: ' + ((r.plano || []).join(', ') || 'nenhuma') + '. Regra: ' + ((r.regra || []).join(', ') || 'nenhuma') + '. Motivo: ' + (r.motivo || ''))); u.append(li); }); v.append(u); }
  }

  // Compara os dois jeitos de escolher: guarda a última prova de cada uma neste navegador.
  var G = 'bela-prova-2';
  function lidas() { try { return JSON.parse(localStorage.getItem(G) || '{}'); } catch (e) { return {}; } }
  function guardar(R, todas, por) {
    var v = R.filter(function (x) { return x.deu; }), t = lidas(); if (!v.length) return;
    var media = function (k) { return Math.round(v.reduce(function (s, x) { return s + x[k]; }, 0) / v.length); };
    t[(todas ? 'todas' : 'agente') + (por === 3 ? '-33' : '-11')] = { ok: v.filter(function (x) { return x.ok; }).length, n: v.length, ent: media('ent'), ms: media('ms') };
    try { localStorage.setItem(G, JSON.stringify(t)); } catch (e) { /* só não guarda */ } comparar();
  }
  function comparar() {
    var t = lidas(), c = $('comparacao'); c.replaceChildren();
    ['33', '11'].forEach(function (n) {
      var a = t['todas-' + n], b = t['agente-' + n]; if (!a && !b) return;
      var tb = el('table'), h = el('tr'); ['Prova de ' + n + ' perguntas', 'Acertos', 'Tokens de entrada, em média', 'Tempo médio'].forEach(function (x) { h.append(el('th', '', x)); }); tb.append(h);
      [['Antes: Planejador lia as 11 skills', a], ['Agora: escolhe o agente, depois a skill', b]].forEach(function (x) { var tr = el('tr'); (x[1] ? [x[0], x[1].ok + ' de ' + x[1].n, num(x[1].ent), Sessao.seg(x[1].ms)] : [x[0], 'ainda não rodou', '', '']).forEach(function (y) { tr.append(el('td', '', y)); }); tb.append(tr); });
      var rl = el('div', 'rolagem'); rl.append(tb); c.append(rl); if (a && b) c.append(el('p', 'note', 'O jeito novo usou ' + (b.ent <= a.ent ? num((1 - b.ent / a.ent) * 100) + '% menos' : num((b.ent / a.ent - 1) * 100) + '% mais') + ' tokens de entrada para escolher a skill.'));
    });
  }
  comparar();

  // Prova: cada exemplo da base tem uma skill esperada.
  var parar = null;
  $('f-prova').onsubmit = function (e) {
    e.preventDefault();
    if (parar) { parar.abort(); return; }
    if (!IA.temChave()) { $('andamento').textContent = 'Salve a chave da IA no chat da página inicial e volte aqui.'; return; }
    var por = $('quantas').value === 'todas' ? 3 : 1, todas = $('versao').value === 'todas', casos = [], R = [], i = 0; for (var k = 0; k < por; k++) C.NOMES.forEach(function (n) { casos.push([C.SKILLS[n].exemplos[k], n]); });
    parar = new AbortController(); $('rodar').textContent = 'Parar'; $('resultado').replaceChildren();
    // Repete o caminho da conversa: Planejador escolhe o agente, agente escolhe a skill.
    function tentar(q, todas) {
      var t0 = performance.now();
      return (todas ? IA.planejarTodas(q, parar.signal) : Promise.all([IA.planejar(q, null, parar.signal), Skills.rotear(q, null)]).then(function (x) { return IA.escolherSkills(x[0], x[1].skills, q, null, parar.signal); })).then(function (p) {
        var T = [p.tokens].concat(p.escolhas.map(function (e) { return e.tokens; }).filter(Boolean)); p.total = performance.now() - t0;
        p.ent = T.reduce(function (s, t) { return s + t.entrada; }, 0); p.tk = T.reduce(function (s, t) { return s + t.entrada + t.saida + t.raciocinio; }, 0); return p;
      });
    }
    function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function prox(tent) {
      if (parar.signal.aborted || i >= casos.length) return Promise.resolve();
      $('andamento').textContent = 'Pergunta ' + (i + 1) + ' de ' + casos.length + ': ' + casos[i][0];
      return tentar(casos[i][0], todas).then(function (p) { R.push({ q: casos[i][0], certa: casos[i][1], deu: p.skills, motivo: p.motivo, ok: Skills.concordam(p.skills, [casos[i][1]]), tk: p.tk, ent: p.ent, ms: p.total }); i++; mostrar(); return espera(1500).then(function () { return prox(0); }); },
        function (er) { if (parar.signal.aborted) return; if (er.chave || er.status === 401 || er.status === 403) throw er; if (tent < 2) { $('andamento').textContent = er.status === 429 ? 'Limite por minuto do Google. Esperando 20 segundos…' : 'Sem resposta. Tentando de novo…'; return espera(er.status === 429 ? 20000 : 2000).then(function () { return prox(tent + 1); }); } R.push({ q: casos[i][0], certa: casos[i][1], deu: null, motivo: IA.explicar(er), ok: false }); i++; mostrar(); return prox(0); });
    }
    function mostrar() {
      var val = R.filter(function (x) { return x.deu; }), n = val.filter(function (x) { return x.ok; }).length, w = $('resultado'), t = el('table'), h = el('tr'); if (!val.length) return;
      ['Pergunta', 'Skill certa', 'Planejador escolheu', 'Resultado'].forEach(function (x) { h.append(el('th', '', x)); }); t.append(h);
      R.slice().sort(function (a, b) { return a.ok - b.ok; }).forEach(function (x) { var tr = el('tr', x.ok ? '' : 'erro'); [x.q, x.certa, x.deu ? x.deu.join(', ') || 'nenhuma' : 'sem resposta', x.deu ? (x.ok ? 'Acertou' : 'Errou. ' + x.motivo) : x.motivo].forEach(function (y) { tr.append(el('td', '', y)); }); t.append(tr); });
      var rl = el('div', 'rolagem'); rl.append(t); w.replaceChildren(el('p', 'big', 'Acertou ' + n + ' de ' + val.length + ' (' + num(n / val.length * 100) + '%).'), el('p', 'note', 'Tokens usados na prova: ' + num(val.reduce(function (s, x) { return s + x.tk; }, 0)) + '.'), rl);
    }
    prox(0).then(function () { if (!parar.signal.aborted) guardar(R, todas, por); $('andamento').textContent = parar.signal.aborted ? 'Prova interrompida.' : 'Prova concluída.'; }, function (er) { $('andamento').textContent = IA.explicar(er); }).then(function () { parar = null; $('rodar').textContent = 'Rodar a prova'; });
  };
})();
