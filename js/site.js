(function () {
  var $ = function (id) { return document.getElementById(id); };
  var CORES = ['#cbe5dc', '#90c5b4', '#52998a', '#1f7065', '#0b4643'];
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; }
  function svg(tag, at, txt) { var n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in at) n.setAttribute(k, at[k]); if (txt !== undefined) n.textContent = txt; return n; }
  function link(txt, url) { var a = el('a', '', txt); if (/^https:\/\/([a-z0-9-]+\.)*ibge\.gov\.br\//.test(url + '/')) a.href = url; return a; }
  function carregando(box) { box.replaceChildren(el('p', 'load', 'Consultando o IBGE…')); }
  function curto(v, u) {
    if (u === 'R$') return IBGE.formatar(v, u).replace('ões', '.').replace('milh.', 'mi').replace('bilh.', 'bi').replace('trilh.', 'tri');
    if (u === '%') return IBGE.formatar(v, u);
    return v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : v >= 1e4 ? (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil' : IBGE.formatar(v);
  }
  function tabela(linhas) {
    var t = el('table'), b = el('tbody');
    linhas.forEach(function (l) { var r = el('tr'); l.forEach(function (c) { r.append(el('td', '', c)); }); b.append(r); });
    t.append(b); return t;
  }
  function emTabela(linhas) { var d = el('details'), s = el('div', 'scroll'); s.append(tabela(linhas)); d.append(el('summary', '', 'Ver em tabela'), s); return d; }
  function erro(box, e, tentar, escolher) {
    var w = el('div'); w.append(el('p', 'err', e.message));
    var o = el('div', 'opts');
    if (e.opcoes && e.opcoes.length && escolher) e.opcoes.slice(0, 12).forEach(function (l) { var b = el('button', '', l.rotulo); b.type = 'button'; b.onclick = function () { escolher(l); }; o.append(b); });
    else if (/Não foi possível|erro 5/.test(e.message)) { var b = el('button', '', 'Tentar de novo'); b.type = 'button'; b.onclick = tentar; o.append(b); }
    w.append(o); box.replaceChildren(w);
  }

  // Posição no tempo: anos e trimestres sem dado viram espaço, e a linha é interrompida.
  function tempo(p, i) {
    if (/^\d{4}$/.test(p)) return Number(p);
    if (/^\d{6}$/.test(p)) return Number(p.slice(0, 4)) * 12 + Number(p.slice(4));
    return i;
  }
  function desenhar(box, r, alt) {
    var W = Math.max(260, box.clientWidth), H = alt || 200, m = { l: 4, r: 4, t: 26, b: 26 }, p = r.pontos;
    var max = Math.max.apply(null, p.map(function (x) { return x.valor; })), min = r.barras ? 0 : Math.min.apply(null, p.map(function (x) { return x.valor; }));
    if (max === min) { min = min * 0.9; max = max * 1.1 || 1; }
    var folga = r.barras ? 0 : (max - min) * 0.35;
    var y = function (v) { return H - m.b - (v - min + folga) / (max - min + folga) * (H - m.t - m.b); };
    var tri = !r.barras && p.length && p.some(function (x) { return /º tri/.test(x.rotulo); });
    var ts = p.map(function (x, i) { return r.barras ? i : tri ? Number(x.periodo.slice(0, 4)) * 4 + Number(x.periodo.slice(4)) : tempo(x.periodo, i); });
    var bw = (W - m.l - m.r) / p.length;
    var X = function (i) { return r.barras ? m.l + bw * (i + .5) : m.l + 6 + (ts[i] - ts[0]) / ((ts[ts.length - 1] - ts[0]) || 1) * (W - m.l - m.r - 12); };
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, role: 'img', 'aria-label': r.titulo + '. ' + r.texto });
    s.append(svg('line', { x1: 0, x2: W, y1: H - m.b, y2: H - m.b, stroke: '#a9bdb9' }));
    if (r.barras) p.forEach(function (x, i) { var h = Math.max(1, H - m.b - y(x.valor)), w = Math.min(44, bw - 4); s.append(svg('rect', { x: X(i) - w / 2, y: H - m.b - h, width: w, height: h, rx: Math.min(4, h / 2), fill: '#0f766b' })); });
    else {
      var d = ''; p.forEach(function (x, i) { d += (i && ts[i] - ts[i - 1] === 1 ? 'L' : 'M') + X(i).toFixed(1) + ' ' + y(x.valor).toFixed(1); });
      s.append(svg('path', { d: d, fill: 'none', stroke: '#0f766b', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      if (p.length < 16) p.forEach(function (x, i) { s.append(svg('circle', { cx: X(i), cy: y(x.valor), r: 4, fill: '#0f766b' })); });
      var f = p.length - 1; s.append(svg('circle', { cx: X(f), cy: y(p[f].valor), r: 5, fill: '#0f766b', stroke: '#f2f6f5', 'stroke-width': 2 }));
      s.append(svg('text', { x: W - m.r, y: Math.max(14, y(p[f].valor) - 12), 'text-anchor': 'end', class: 'strong' }, curto(p[f].valor, r.unidade)));
      if (p.length > 1 && X(f) - X(0) > 150) s.append(svg('text', { x: m.l, y: p.some(function (x, i) { return X(i) < 75 && x.valor > p[0].valor; }) ? y(p[0].valor) + 20 : Math.max(14, y(p[0].valor) - 12), class: 'strong' }, curto(p[0].valor, r.unidade)));
    }
    if (r.barras) { var k = p.reduce(function (a, x, i) { return x.valor > p[a].valor ? i : a; }, 0); s.append(svg('text', { x: Math.min(W - 30, Math.max(30, X(k))), y: y(p[k].valor) - 8, 'text-anchor': 'middle', class: 'strong' }, curto(p[k].valor, r.unidade))); }
    s.append(svg('text', { x: m.l, y: H - 6 }, p[0].rotulo));
    if (p.length > 1) s.append(svg('text', { x: W - m.r, y: H - 6, 'text-anchor': 'end' }, p[p.length - 1].rotulo));
    var guia = svg('line', { y1: m.t - 8, y2: H - m.b, stroke: '#12302f', 'stroke-dasharray': '3 3', visibility: 'hidden' }), dica = el('div', 'tip'); dica.hidden = true;
    s.append(guia);
    s.onpointermove = function (e) {
      var x = (e.clientX - s.getBoundingClientRect().left), i = 0;
      p.forEach(function (_, j) { if (Math.abs(X(j) - x) < Math.abs(X(i) - x)) i = j; });
      guia.setAttribute('x1', X(i)); guia.setAttribute('x2', X(i)); guia.setAttribute('visibility', 'visible');
      dica.textContent = p[i].rotulo + ': ' + IBGE.formatar(p[i].valor, r.unidade); dica.hidden = false;
      dica.style.left = Math.min(Math.max(0, X(i) - dica.offsetWidth / 2), W - dica.offsetWidth) + 'px';
    };
    s.onpointerleave = function () { guia.setAttribute('visibility', 'hidden'); dica.hidden = true; };
    box.replaceChildren(s, dica);
  }
  var graficos = [];
  function grafico(pai, r, alt) {
    var c = el('div', 'chart'); pai.append(c);
    graficos = graficos.filter(function (g) { return document.contains(g.c); });
    graficos.push({ c: c, r: r, alt: alt }); desenhar(c, r, alt);
  }
  var espera; window.addEventListener('resize', function () { clearTimeout(espera); espera = setTimeout(function () { graficos.forEach(function (g) { if (document.contains(g.c)) desenhar(g.c, g.r, g.alt); }); }, 120); });
  function rodape(pai, r) {
    if (r.nota) pai.append(el('p', 'note', r.nota));
    var s = el('p', 'src', 'Fonte: '); s.append(link(r.fonte.nome, r.fonte.url)); pai.append(s);
  }
  function linhasDe(r) { return r.pontos.slice().reverse().map(function (x) { return [x.rotulo, IBGE.formatar(x.valor, r.unidade)]; }); }

  function lista(r) {
    var ul = el('ul', 'list');
    r.itens.forEach(function (x) {
      var li = el('li'); li.append(link(x.nome, x.url), el('p', '', r.noticias ? x.data + '. ' + x.resumo : 'Tabela ' + x.id + ', ' + x.pesquisa)); ul.append(li);
    });
    return ul;
  }
  function mostrar(box, r, grande) {
    var w = el('div'); box.replaceChildren(w);
    w.append(el('p', grande ? 'big' : '', r.texto));
    if (r.noticias || r.tabelas) w.append(lista(r));
    else if (r.lista) {
      var s = el('div', 'scroll'); s.append(tabela(r.itens.map(function (x, i) { return r.unidade ? [(i + 1) + 'º', x.nome, IBGE.formatar(x.valor, r.unidade === 'habitantes' ? '' : r.unidade)] : [x.nome, String(x.id)]; })));
      w.append(el('h3', '', r.titulo), s);
    } else if (r.pontos) { grafico(w, r, 220); w.append(emTabela(linhasDe(r))); }
    rodape(w, r);
    if (r.local && r.local.id !== 1 && grande) { var b = el('button', 'link', 'Ver todos os dados: ' + r.local.rotulo); b.type = 'button'; b.onclick = function () { escolher(r.local, true); }; w.append(b); }
  }

  // ---------- Pergunta ----------
  var vez = 0;
  function perguntar(q, local) {
    var a = $('answer'), v = ++vez; a.hidden = false; carregando(a);
    IBGE.perguntar(q, local).then(function (r) { if (v === vez) mostrar(a, r, true); }, function (e) {
      if (v === vez) erro(a, e, function () { perguntar(q, local); }, function (l) { perguntar(q, l); });
    });
  }
  $('ask').onsubmit = function (e) { e.preventDefault(); var q = $('q').value.trim(); if (q) perguntar(q); else $('q').focus(); };
  ['Quais as maiores cidades de Minas Gerais?', 'Como está a inflação?', 'Qual o PIB do Paraná?', 'Quantas pessoas se chamam Helena?'].forEach(function (t) {
    var b = el('button', '', t); b.type = 'button'; b.onclick = function () { $('q').value = t; perguntar(t); }; $('examples').append(b);
  });

  // ---------- Lugar ----------
  var atual = IBGE.BRASIL, turno = 0;
  function escolher(l, rolar) {
    atual = l; var t = ++turno, folha = $('sheet');
    $('placename').textContent = l.rotulo; $('tobrazil').hidden = l.nivel === 'N1'; $('place').value = ''; fechar();
    marcar(); folha.replaceChildren();
    [['População', IBGE.populacao], ['Área e densidade', IBGE.censo], ['PIB', IBGE.pib], ['Desemprego', IBGE.desemprego]].forEach(function (c) {
      var sec = el('div', 'ind'), corpo = el('div'); sec.append(el('h3', '', c[0]), corpo); folha.append(sec);
      (function buscar() {
        carregando(corpo);
        c[1](l).then(function (r) {
          if (t !== turno) return;
          corpo.replaceChildren();
          if (r.pontos) {
            var u = r.pontos[r.pontos.length - 1], v = el('p', 'val', IBGE.formatar(u.valor, r.unidade) + ' ');
            v.append(el('small', '', (r.skill === 'desemprego' && r.local.nivel === 'N1' ? 'trimestre até ' : '') + u.rotulo + (r.local !== l && r.local.id !== l.id ? ', ' + r.local.nome : '')));
            corpo.append(v); if (r.pontos.length > 1) grafico(corpo, r, 150); corpo.append(emTabela(linhasDe(r)));
          } else {
            var par = el('div', 'pair'); r.itens.slice(1).forEach(function (x) { var d = el('p', 'val', IBGE.formatar(x.valor, x.unidade)); par.append(d); });
            corpo.append(par);
          }
          rodape(corpo, r);
        }, function (e) { if (t === turno) erro(corpo, e, buscar); });
      })();
    });
    if (rolar) $('placename').scrollIntoView({ block: 'center' });
  }
  $('tobrazil').onclick = function () { escolher(IBGE.BRASIL); $('place').focus({ preventScroll: true }); };

  var ops = [], sel = -1, digitou = 0;
  function fechar() { digitou++; $('options').hidden = true; $('place').setAttribute('aria-expanded', 'false'); $('place').removeAttribute('aria-activedescendant'); sel = -1; }
  function realcar(i) { sel = i; Array.prototype.forEach.call($('options').children, function (o, j) { o.setAttribute('aria-selected', j === i); }); if (i > -1) $('place').setAttribute('aria-activedescendant', 'op' + i); }
  $('place').oninput = function () {
    var v = ++digitou;
    IBGE.sugerir(this.value, 8).then(function (l) {
      if (v !== digitou) return;
      ops = l; sel = -1;
      $('options').replaceChildren.apply($('options'), l.map(function (x, i) {
        var o = el('li', '', x.rotulo + (x.nivel === 'N3' && x.rotulo === x.nome ? ' (estado)' : '')); o.id = 'op' + i; o.setAttribute('role', 'option');
        o.onpointerdown = function (e) { e.preventDefault(); }; o.onclick = function () { escolher(x); }; return o;
      }));
      $('options').hidden = !l.length; $('place').setAttribute('aria-expanded', String(!!l.length));
    }, function () { fechar(); });
  };
  $('place').onkeydown = function (e) {
    if (e.key === 'Escape') return fechar();
    if ($('options').hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); realcar((sel + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length); }
    if (e.key === 'Enter') { e.preventDefault(); escolher(ops[Math.max(0, sel)]); }
  };
  $('place').onblur = fechar;

  // ---------- Mapa ----------
  var formas = {}, dados = {}, unidade, mapaVez = 0, contornoSel = svg('path', { class: 'sel', 'fill-rule': 'evenodd' });
  function marcar() {
    var uf = atual.nivel === 'N3' ? atual.id : atual.nivel === 'N6' ? Math.floor(atual.id / 100000) : 0;
    contornoSel.setAttribute('d', formas[uf] ? formas[uf].getAttribute('d') : '');
  }
  function dica(id) { var x = dados[id]; if (x) $('maptip').textContent = x.nome + ': ' + IBGE.formatar(x.valor, unidade); }
  function mapa(metrica) {
    var v = ++mapaVez;
    document.querySelectorAll('.seg button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.m === metrica); });
    if (!Object.keys(formas).length) carregando($('map'));
    Promise.all([IBGE.malha(), IBGE.ranking(metrica)]).then(function (r) {
      if (v !== mapaVez) return;
      if (!Object.keys(formas).length) contorno(r[0]);
      dados = {}; unidade = r[1].unidade;
      var ord = r[1].itens.slice().sort(function (a, b) { return a.valor - b.valor; });
      ord.forEach(function (x, i) {
        x.faixa = Math.min(4, Math.floor(i * 5 / ord.length));
        if (i && ord[i - 1].valor === x.valor) x.faixa = ord[i - 1].faixa;
        dados[x.id] = x; var p = formas[x.id];
        if (p) { p.setAttribute('fill', CORES[x.faixa]); p.setAttribute('aria-label', x.nome + ': ' + IBGE.formatar(x.valor, unidade)); }
      });
      $('maptip').textContent = 'Toque em um estado para ver os dados dele.';
      $('legend').replaceChildren.apply($('legend'), CORES.map(function (c, k) {
        var g = ord.filter(function (x) { return x.faixa === k; }); if (!g.length) return '';
        var s = el('span'), i = el('i'); i.style.background = c; s.append(i, curto(g[0].valor, unidade) + ' a ' + curto(g[g.length - 1].valor, unidade)); return s;
      }));
      var t = $('maptable'); t.replaceChildren(tabela(r[1].itens.map(function (x, i) { return [(i + 1) + 'º', x.nome, IBGE.formatar(x.valor, unidade === 'habitantes' ? '' : unidade)]; }))); rodape(t, { fonte: r[1].fonte, nota: 'Período: ' + r[1].periodo + '.' });
      marcar();
    }).catch(function (e) { if (v === mapaVez) { formas = {}; erro($('map'), e, function () { mapa(metrica); }); } });
  }
  function contorno(geo) {
    var k = Math.cos(14 * Math.PI / 180), esc = 16, x0 = -74.2, y0 = 5.6;
    var s = svg('svg', { viewBox: '0 0 ' + Math.round(39.8 * k * esc) + ' ' + Math.round(39.8 * esc), 'aria-label': 'Mapa do Brasil por estado', role: 'group' });
    geo.features.forEach(function (f) {
      var id = Number(f.properties.codarea), pol = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      var d = pol.map(function (p) { return p.map(function (a) { return 'M' + a.map(function (c) { return ((c[0] - x0) * k * esc).toFixed(1) + ' ' + ((y0 - c[1]) * esc).toFixed(1); }).join('L') + 'Z'; }).join(''); }).join('');
      var p = svg('path', { d: d, 'fill-rule': 'evenodd', tabindex: 0, role: 'button' }); formas[id] = p;
      p.onpointerenter = p.onfocus = function () { dica(id); };
      p.onclick = function () { dica(id); IBGE.estados().then(function (l) { escolher(l.filter(function (e) { return e.id === id; })[0]); }); };
      p.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onclick(); } };
      s.append(p);
    });
    s.append(contornoSel);
    $('map').replaceChildren(s);
  }
  document.querySelectorAll('.seg button').forEach(function (b) { b.onclick = function () { mapa(b.dataset.m); }; });

  // ---------- Demais blocos ----------
  function bloco(box, buscar, pronto) { (function ir() { carregando(box); buscar().then(pronto, function (e) { erro(box, e, ir); }); })(); }
  function formulario(form, campo, box, buscar) {
    var n = 0;
    $(form).onsubmit = function (e) {
      e.preventDefault(); var v = ++n, q = $(campo).value.trim(), b = $(box);
      bloco(b, function () { return buscar(q); }, function (r) { if (v === n) mostrar(b, r); });
    };
  }
  formulario('f-nomes', 'nome', 'r-nomes', function (q) { return IBGE.nomes(q); });
  formulario('f-tabelas', 'tema', 'r-tabelas', function (q) { return IBGE.tabelas(q); });

  escolher(IBGE.BRASIL); mapa('populacao');
  bloco($('ipca'), IBGE.inflacao, function (r) {
    var b = $('ipca'), par = el('div', 'pair'); b.replaceChildren(par);
    r.itens.forEach(function (x) { var p = el('p', 'val', IBGE.formatar(x.valor, x.unidade) + ' '); p.append(el('small', '', x.nome.toLowerCase())); par.append(p); });
    b.append(el('h3', '', r.titulo + ', até ' + r.pontos[r.pontos.length - 1].rotulo)); grafico(b, r, 240); b.append(emTabela(linhasDe(r))); rodape(b, r);
  });
  bloco($('news'), function () { return IBGE.noticias('', 4); }, function (r) { $('news').replaceChildren(lista(r)); });
})();
