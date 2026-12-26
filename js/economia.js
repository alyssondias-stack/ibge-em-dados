(function () {
  var $ = function (id) { return document.getElementById(id); }, el = Sessao.el, seg = Sessao.seg, num = Sessao.num, todos = Sessao.lista(), L = todos.filter(function (r) { return r.economia && !r.economia.falhou; });
  var modo = $('modo'); try { modo.value = localStorage.getItem('bela-planejador') || 'sempre'; } catch (e) { /* usa o padrão */ }
  modo.onchange = function () { try { localStorage.setItem('bela-planejador', modo.value); $('salvo').textContent = 'Salvo. Vale a partir da próxima pergunta.'; } catch (e) { $('salvo').textContent = 'O navegador não permitiu salvar.'; } };
  if (!L.length) { $('lista').append(el('p', 'load', todos.length ? 'Ainda não há medição. Ela é feita logo depois da resposta e precisa da chave da IA. Recarregue em alguns segundos.' : 'Nenhuma pergunta ainda. Pergunte algo na página inicial, com a chave da IA, e volte aqui.')); return; }
  var soma = function (k) { return L.reduce(function (t, r) { return t + (r.economia[k] || 0); }, 0); }, A = soma('antes'), G = soma('agora'), P = soma('plano'), M = Math.max(A, G), w = $('lista');
  function barra(rot, v, cls) { var d = el('div', 'eco'), t = el('div', 'eco-t'), b = el('div', 'eco-b ' + (cls || '')); b.style.width = Math.max(1, v / M * 100) + '%'; t.append(el('span', '', rot), el('strong', '', num(v) + ' tokens')); d.append(t, b); return d; }
  w.append(el('p', 'big', (G <= A ? num((1 - G / A) * 100) + '% menos' : num((G / A - 1) * 100) + '% mais') + ' tokens de entrada em ' + L.length + (L.length === 1 ? ' pergunta' : ' perguntas') + ': de ' + num(A) + ' para ' + num(G) + '.'));
  w.append(barra('Como era antes', A, 'velho'), barra('Só com LLMLingua-2', soma('lingua'), 'meio'), barra('Skill certa, sem LLMLingua-2', soma('skill'), 'meio'), barra('Agora: skill certa e LLMLingua-2', G), el('p', 'note', 'Do total de agora, ' + num(P) + ' tokens são do Planejador, que lê a base de conhecimento a cada pergunta.'), el('h2', '', 'Por pergunta'));
  var t = el('table'), h = el('tr'); ['Pergunta', 'Antes', 'Agora', 'Economia', 'Tempo'].forEach(function (x) { h.append(el('th', '', x)); }); t.append(h);
  L.slice().reverse().forEach(function (r) { var tr = el('tr'); [r.pergunta, num(r.economia.antes), num(r.economia.agora), num((1 - r.economia.agora / r.economia.antes) * 100) + '%', seg(r.total)].forEach(function (x) { tr.append(el('td', '', x)); }); t.append(tr); });
  var rl = el('div', 'rolagem'); rl.append(t); w.append(rl);
})();
