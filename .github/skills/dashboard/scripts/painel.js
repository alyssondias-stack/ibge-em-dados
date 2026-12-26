// Motor de dashboards. Recebe uma especificação (JSON) e desenha indicadores, gráficos, mapa e tabelas.
// Serve para qualquer dado; com IBGE carregado, os blocos também aceitam "consultas" em vez de números.
var Painel = (function () {
  var CORES = ['#00836f', '#dd6326', '#5b50c8', '#c79200', '#c2417f', '#2b8fd0'];
  var RAMPA = ['#cbe5dc', '#90c5b4', '#52998a', '#1f7065', '#0b4643'];
  var TIPOS = ['indicadores', 'linhas', 'barras', 'barras_empilhadas', 'dispersao', 'mapa', 'tabela', 'texto'];
  var BUSCAS = ['populacao', 'area', 'densidade', 'populacao_censo', 'pib', 'pib_por_habitante', 'inflacao', 'desemprego', 'agricultura'];
  var MAX_SERIES = 6, MAX_BLOCOS = 8, MAX_BARRAS = 30;

  // ---------- Formatação ----------
  function n(v, a, b) { return v.toLocaleString('pt-BR', { minimumFractionDigits: a || 0, maximumFractionDigits: b === undefined ? a || 0 : b }); }
  function fmt(v, u) {
    if (u === 'habitantes' && typeof v === 'number') u = '';
    if (v === null || v === undefined || v === '') return 'sem dado';
    if (typeof v !== 'number') return String(v);
    var s = v < 0 ? '−' : '', x = Math.abs(v);
    if (u === 'R$') return s + 'R$ ' + (x >= 1e12 ? n(x / 1e12, 2) + ' tri' : x >= 1e9 ? n(x / 1e9, 1) + ' bi' : x >= 1e6 ? n(x / 1e6, 1) + ' mi' : n(x, x % 1 ? 2 : 0));
    if (u === '%') return s + n(x, 1, 2) + '%';
    if (u === 'p.p.') return s + n(x, 1, 2) + ' p.p.';
    if (u === 'índice') return s + n(x, 1);
    var c = x % 1 ? (x < 100 ? 2 : 1) : 0;
    return s + n(x, 0, c) + (u ? ' ' + u : '');
  }
  function curto(v, u) {
    if (typeof v !== 'number') return fmt(v, u);
    var x = Math.abs(v);
    if (u === 'R$' || u === '%' || u === 'p.p.' || u === 'índice') return fmt(v, u);
    return x >= 1e9 ? n(v / 1e9, 0, 1) + ' bi' : x >= 1e6 ? n(v / 1e6, 0, 1) + ' mi' : x >= 1e4 ? n(v / 1e3, 0, 1) + ' mil' : n(v, 0, x < 100 ? 2 : 0);
  }
  function eixo(v, u) { return curto(v, u).replace(/,0(?=\D|$)/, ''); }

  // ---------- Validação ----------
  function num(v) { return v === null || (typeof v === 'number' && isFinite(v)); }
  function validar(p) {
    var e = [];
    if (!p || typeof p !== 'object') return ['A especificação precisa ser um objeto JSON.'];
    if (!p.titulo) e.push('Falta "titulo".');
    if (!Array.isArray(p.blocos) || !p.blocos.length) return e.concat('Falta "blocos", com pelo menos um bloco.');
    if (p.blocos.length > MAX_BLOCOS) e.push('Use no máximo ' + MAX_BLOCOS + ' blocos.');
    p.blocos.forEach(function (b, i) {
      var o = 'Bloco ' + (i + 1) + ' (' + (b && b.tipo) + '): ';
      if (!b || TIPOS.indexOf(b.tipo) < 0) return e.push(o + 'tipo inválido. Use: ' + TIPOS.join(', ') + '.');
      if (b.tipo !== 'indicadores' && b.tipo !== 'texto' && !b.titulo) e.push(o + 'falta "titulo".');
      if (b.tipo === 'texto') { if (!b.texto) e.push(o + 'falta "texto".'); return; }
      if (b.consultas) {
        if (!Array.isArray(b.consultas) || !b.consultas.length) return e.push(o + '"consultas" precisa ser uma lista.');
        b.consultas.forEach(function (c) { if (!c || (b.tipo === 'mapa' ? ['populacao', 'pib', 'desemprego'] : BUSCAS.concat('ranking')).indexOf(c.busca) < 0) e.push(o + 'busca "' + (c && c.busca) + '" não serve aqui.'); });
        if (b.tipo === 'linhas' && b.consultas.length > MAX_SERIES) e.push(o + 'no máximo ' + MAX_SERIES + ' linhas.');
        if (b.tipo === 'linhas' && b.consultas.some(function (c) { return ['area', 'densidade', 'populacao_censo', 'ranking', 'pib_por_habitante'].indexOf(c.busca) > -1; })) e.push(o + 'linhas exigem buscas com evolução: populacao, pib, inflacao ou desemprego.');
        return;
      }
      if (b.tipo === 'indicadores') {
        if (!Array.isArray(b.itens) || !b.itens.length) e.push(o + 'falta "itens".');
        else b.itens.forEach(function (x) { if (!x.rotulo || x.valor === undefined) e.push(o + 'cada item precisa de "rotulo" e "valor".'); });
      } else if (b.tipo === 'linhas') {
        if (!Array.isArray(b.series) || !b.series.length) return e.push(o + 'falta "series".');
        if (b.series.length > MAX_SERIES) e.push(o + 'no máximo ' + MAX_SERIES + ' linhas. Separe em mais de um gráfico.');
        b.series.forEach(function (s) { if (!s.nome || !Array.isArray(s.pontos) || !s.pontos.length || !s.pontos.every(function (q) { return q.x !== undefined && num(q.y); })) e.push(o + 'cada série precisa de "nome" e "pontos" [{x, y}], com y numérico ou null.'); });
      } else if (b.tipo === 'barras' || b.tipo === 'barras_empilhadas') {
        if (!Array.isArray(b.categorias) || !b.categorias.length || !Array.isArray(b.series) || !b.series.length) return e.push(o + 'faltam "categorias" e "series".');
        if (b.categorias.length > MAX_BARRAS) e.push(o + 'no máximo ' + MAX_BARRAS + ' categorias. Mostre as principais ou use uma tabela.');
        if (b.series.length > MAX_SERIES) e.push(o + 'no máximo ' + MAX_SERIES + ' séries. Junte as menores em "Outros".');
        b.series.forEach(function (s) {
          if (!s.nome || !Array.isArray(s.valores) || s.valores.length !== b.categorias.length || !s.valores.every(num)) e.push(o + 'cada série precisa de "nome" e de um valor numérico (ou null) por categoria.');
          else if (b.tipo === 'barras_empilhadas' && s.valores.some(function (v) { return v < 0; })) e.push(o + 'barras empilhadas não aceitam valor negativo.');
        });
      } else if (b.tipo === 'dispersao') {
        if (!Array.isArray(b.pontos) || !b.pontos.length || !b.pontos.every(function (q) { return q.nome && typeof q.x === 'number' && typeof q.y === 'number'; })) e.push(o + '"pontos" precisa de [{nome, x, y}], com números.');
        if (!b.eixoX || !b.eixoY) e.push(o + 'faltam "eixoX" e "eixoY".');
      } else if (b.tipo === 'mapa') {
        if (!Array.isArray(b.valores) || !b.valores.length || !b.valores.every(function (q) { return /^[A-Z]{2}$/.test(q.uf) && num(q.valor); })) e.push(o + '"valores" precisa de [{uf: "SP", valor}].');
      } else if (b.tipo === 'tabela') {
        if (!Array.isArray(b.colunas) || !Array.isArray(b.linhas) || !b.linhas.length || !b.linhas.every(function (l) { return Array.isArray(l) && l.length === b.colunas.length; })) e.push(o + 'cada linha precisa ter um valor por coluna.');
      }
    });
    return e;
  }

  // ---------- Consultas ao IBGE -> dados ----------
  function uma(c, varias) {
    var I = IBGE;
    if (c.busca === 'inflacao') return I.inflacao().then(function (r) { return { r: r, un: '%', nome: 'IPCA em 12 meses', medida: 'Inflação (12 meses)' }; });
    if (c.busca === 'agricultura') return I.agricultura(c.produto, c.lugar).then(function (r) { return { r: r, un: r.unidade, nome: r.local.rotulo, medida: r.titulo.replace(/: .*$/, '') }; });
    if (c.busca === 'area' || c.busca === 'densidade' || c.busca === 'populacao_censo') return I.censo(c.lugar).then(function (r) {
      var i = { populacao_censo: 0, area: 1, densidade: 2 }[c.busca];
      return { r: Object.assign({}, r, { pontos: [{ periodo: '2022', rotulo: '2022', valor: r.itens[i].valor }] }), un: r.itens[i].unidade, nome: r.local.rotulo, medida: ['População (Censo)', 'Área', 'Densidade'][i] };
    });
    if (c.busca === 'pib_por_habitante') return Promise.all([I.pib(c.lugar), I.populacao(c.lugar)]).then(function (x) {
      var pop = {}; x[1].pontos.forEach(function (q) { pop[q.periodo] = q.valor; });
      var pts = x[0].pontos.filter(function (q) { return pop[q.periodo]; }).map(function (q) { return { periodo: q.periodo, rotulo: q.rotulo, valor: q.valor / pop[q.periodo] }; });
      if (!pts.length) throw new Error('Não há ano com PIB e população publicados para ' + x[0].local.rotulo + '.');
      return { r: Object.assign({}, x[0], { pontos: pts, nota: 'PIB por habitante calculado aqui: PIB dividido pela população estimada do mesmo ano. O último ano com os dois dados é ' + pts[pts.length - 1].rotulo + '. Não representa a renda das pessoas.' }), un: 'R$', nome: x[0].local.rotulo, medida: 'PIB por habitante' };
    });
    var f = { populacao: ['População', 'habitantes'], pib: ['PIB', 'R$'], desemprego: ['Desemprego', '%'] }[c.busca];
    return I[c.busca](c.lugar, { trimestral: varias }).then(function (r) { return { r: r, un: f[1], nome: r.local.rotulo, medida: f[0] }; });
  }
  function ultimo(q) { return q.r.pontos[q.r.pontos.length - 1]; }
  function unicos(l) { return l.filter(function (x, i) { return x && l.indexOf(x) === i; }); }

  function resolverBloco(b, fontes) {
    if (!b.consultas) return Promise.resolve(b);
    var rk = b.tipo === 'mapa' || b.consultas[0].busca === 'ranking' ? b.consultas[0] : null;
    if (rk) {
      var medida = b.tipo === 'mapa' ? rk.busca : rk.medida || 'populacao';
      return IBGE.ranking(medida, b.tipo === 'mapa' ? {} : { local: rk.lugar, municipios: rk.municipios, menores: rk.menores, limite: Math.min(rk.limite || 10, MAX_BARRAS) }).then(function (r) {
        fontes.push(r.fonte);
        var base = { tipo: b.tipo, titulo: b.titulo, largura: b.largura, unidade: r.unidade, nota: [b.nota, 'Período: ' + r.periodo + '.'].filter(Boolean).join(' ') };
        if (b.tipo === 'mapa') return Object.assign(base, { valores: r.itens.map(function (x) { return { uf: x.local.uf, nome: x.local.nome, valor: x.valor }; }) });
        if (b.tipo === 'barras') return Object.assign(base, { ordenar: false, categorias: r.itens.map(function (x) { return x.nome; }), series: [{ nome: r.titulo, valores: r.itens.map(function (x) { return x.valor; }) }] });
        if (b.tipo === 'indicadores') return Object.assign(base, { itens: r.itens.slice(0, 4).map(function (x, i) { return { rotulo: (i + 1) + 'º ' + x.nome, valor: x.valor, unidade: r.unidade, detalhe: r.periodo }; }) });
        return Object.assign(base, { tipo: 'tabela', colunas: [{ nome: 'Lugar' }, { nome: r.titulo, unidade: r.unidade }], linhas: r.itens.map(function (x) { return [x.nome, x.valor]; }) });
      });
    }
    var varias = b.consultas.filter(function (c) { return c.busca === 'desemprego'; }).length > 1;
    return Promise.all(b.consultas.map(function (c) { return uma(c, varias); })).then(function (q) {
      q.forEach(function (x) { fontes.push(x.r.fonte); });
      var un = unicos(q.map(function (x) { return x.un; })), med = unicos(q.map(function (x) { return x.medida; })), lug = unicos(q.map(function (x) { return x.nome; }));
      var nome = function (x) { return med.length === 1 ? x.nome : lug.length === 1 ? x.medida : x.nome === 'IPCA em 12 meses' ? x.nome : x.medida + ': ' + x.nome; };
      var notas = unicos([b.nota].concat(q.map(function (x) { return x.r.nota; }))).join(' ');
      var base = { tipo: b.tipo, titulo: b.titulo, largura: b.largura, unidade: un[0], nota: notas };
      if (b.tipo === 'linhas') {
        if (un.length > 1 && !b.indice) throw new Error('"' + b.titulo + '" mistura unidades (' + un.join(' e ') + '). Separe em dois gráficos ou use "indice": true.');
        var series = q.map(function (x) { return { nome: nome(x), pontos: x.r.pontos.map(function (p) { return { x: p.rotulo, y: p.valor, t: p.periodo }; }) }; });
        return Object.assign(base, { indice: b.indice, series: series });
      }
      if (b.tipo === 'indicadores') return Object.assign(base, { itens: q.map(function (x) { return { rotulo: lug.length === 1 && med.length > 1 ? x.medida : med.length > 1 ? x.medida + ', ' + x.nome : x.nome + (med.length === 1 && q.length === 1 ? ': ' + x.medida : ''), valor: ultimo(x).valor, unidade: x.un, detalhe: (med.length === 1 && q.length > 1 ? x.medida + ', ' : '') + ultimo(x).rotulo }; }) });
      var cel = {}; q.forEach(function (x) { cel[x.nome + '|' + x.medida] = x; });
      var val = function (l, m) { var x = cel[l + '|' + m]; return x ? ultimo(x).valor : null; };
      if (b.tipo === 'barras' || b.tipo === 'barras_empilhadas') {
        if (un.length > 1) throw new Error('"' + b.titulo + '" mistura unidades (' + un.join(' e ') + '). Use um gráfico para cada medida, ou uma tabela.');
        var anos = unicos(q.map(function (x) { return ultimo(x).rotulo; }));
        return Object.assign(base, { categorias: lug, series: med.map(function (m) { return { nome: m, valores: lug.map(function (l) { return val(l, m); }) }; }), nota: ['Período: ' + anos.join(', ') + '.', notas].join(' ') });
      }
      if (b.tipo === 'dispersao') {
        if (med.length !== 2) throw new Error('"' + b.titulo + '" precisa de exatamente duas medidas para cada lugar.');
        var ux = q.filter(function (x) { return x.medida === med[0]; })[0].un, uy = q.filter(function (x) { return x.medida === med[1]; })[0].un;
        return Object.assign(base, { eixoX: med[0], eixoY: med[1], unidadeX: ux, unidadeY: uy, pontos: lug.map(function (l) { return { nome: l, x: val(l, med[0]), y: val(l, med[1]) }; }).filter(function (p) { return p.x !== null && p.y !== null; }) });
      }
      return Object.assign(base, { tipo: 'tabela', colunas: [{ nome: 'Lugar' }].concat(med.map(function (m) { var x = q.filter(function (y) { return y.medida === m; })[0]; return { nome: m + ' (' + ultimo(x).rotulo + ')', unidade: x.un }; })), linhas: lug.map(function (l) { return [l].concat(med.map(function (m) { return val(l, m); })); }) });
    });
  }
  // Troca as consultas por dados reais. Devolve uma especificação pronta para desenhar.
  function resolver(p) {
    var erros = validar(p);
    if (erros.length) return Promise.reject(new Error(erros.join(' ')));
    var fontes = (p.fontes || []).slice();
    return Promise.all(p.blocos.map(function (b) { return resolverBloco(b, fontes); })).then(function (bl) {
      var vistas = {};
      var r = Object.assign({}, p, { blocos: bl, fontes: fontes.filter(function (f) { var k = f.nome; if (vistas[k]) return false; vistas[k] = 1; return true; }) });
      var e = validar(r); if (e.length) throw new Error(e.join(' '));
      return r;
    });
  }

  // ---------- Desenho ----------
  function el(t, c, x) { var k = document.createElement(t); if (c) k.className = c; if (x !== undefined) k.textContent = x; return k; }
  function sv(t, a, x) { var k = document.createElementNS('http://www.w3.org/2000/svg', t); for (var i in a) k.setAttribute(i, a[i]); if (x !== undefined) k.textContent = x; return k; }
  function escala(min, max, k) {
    if (min === max) { max = max ? max + Math.abs(max) * .1 : 1; }
    var bruto = (max - min) / (k || 4), p = Math.pow(10, Math.floor(Math.log10(bruto))), m = bruto / p;
    var passo = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p, a = Math.floor(min / passo + 1e-9) * passo, z = Math.ceil(max / passo - 1e-9) * passo, t = [];
    for (var v = a; v <= z + passo / 2; v += passo) t.push(Number(v.toPrecision(12)));
    return { min: a, max: z, marcas: t };
  }
  function corta(s, max) { s = String(s); return s.length > max ? s.slice(0, max - 1) + '…' : s; }
  function legenda(series) {
    var l = el('div', 'p-leg');
    series.forEach(function (s, i) { var x = el('span'), c = el('i'); c.style.background = CORES[i]; x.append(c, s.nome); l.append(x); });
    return l;
  }
  function dica(box) {
    var d = el('div', 'p-tip'); d.hidden = true; box.append(d);
    return { em: function (x, y, linhas) {
      d.replaceChildren.apply(d, linhas.map(function (l, i) { return el('div', i ? '' : 'p-tip-t', l); })); d.hidden = false;
      d.style.left = Math.max(0, Math.min(box.clientWidth - d.offsetWidth, x + (x > box.clientWidth / 2 ? -d.offsetWidth - 12 : 12))) + 'px'; d.style.top = Math.max(0, y) + 'px';
    }, sai: function () { d.hidden = true; } };
  }
  // Ordena períodos das várias séries em um eixo só.
  function ordemX(series) {
    var m = {}, l = [], num = true;
    series.forEach(function (s) { s.pontos.forEach(function (p) { var k = String(p.x); if (!(k in m)) { m[k] = p.t !== undefined ? String(p.t) : k; l.push(k); if (!/^\d+$/.test(m[k])) num = false; } }); });
    return num ? l.sort(function (a, b) { return Number(m[a]) - Number(m[b]); }) : l;
  }
  // Em séries anuais, um ano sem dado em nenhuma linha ocupa espaço e interrompe a linha.
  function completarAnos(xs) {
    if (xs.length < 3 || !xs.every(function (x) { return /^\d{4}$/.test(x); })) return xs;
    var d = xs.map(Number), passo = Math.min.apply(null, d.slice(1).map(function (v, i) { return v - d[i]; }));
    if (passo !== 1 || d[d.length - 1] - d[0] > 300) return xs;
    var r = []; for (var v = d[0]; v <= d[d.length - 1]; v++) r.push(String(v));
    return r;
  }
  function linhas(box, b) {
    var W = Math.max(280, box.clientWidth), H = 300, xs = ordemX(b.series), un = b.unidade, ini;
    var S = b.series.map(function (s) { var m = {}; s.pontos.forEach(function (p) { m[String(p.x)] = p.y; }); return { nome: s.nome, m: m }; });
    completarAnos(xs).forEach(function (x) { if (xs.indexOf(x) < 0) S.forEach(function (s) { s.m[x] = null; }); }); xs = completarAnos(xs);
    if (b.indice) {
      un = '%';
      ini = xs.filter(function (x) { return S.every(function (s) { return s.m[x]; }); })[0];
      if (ini) { xs = xs.slice(xs.indexOf(ini)); S.forEach(function (s) { var z = s.m[ini]; xs.forEach(function (x) { if (typeof s.m[x] === 'number') s.m[x] = (s.m[x] / z - 1) * 100; }); }); }
      else un = b.unidade;
    }
    var vals = []; S.forEach(function (s) { xs.forEach(function (x) { if (typeof s.m[x] === 'number') vals.push(s.m[x]); }); });
    var e = escala(Math.min.apply(null, vals) - (S.length === 1 && !b.indice ? (Math.max.apply(null, vals) - Math.min.apply(null, vals)) * .12 : 0), Math.max.apply(null, vals));
    var L = 12 + 7.2 * Math.max.apply(null, e.marcas.map(function (v) { return eixo(v, un).length; })), R = 16, T = 26, B = 30;
    var X = function (i) { return xs.length === 1 ? (L + W - R) / 2 : L + i / (xs.length - 1) * (W - L - R); }, Y = function (v) { return T + (e.max - v) / (e.max - e.min) * (H - T - B); };
    var g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, role: 'img', 'aria-label': b.titulo });
    e.marcas.forEach(function (v) { g.append(sv('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'p-grade' }), sv('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, eixo(v, un))); });
    // Trecho sem dado em nenhuma série: faixa cinza com explicação, para a linha não parecer quebrada.
    for (var a = 0; a < xs.length; a++) {
      var z = a; while (z < xs.length && S.every(function (s) { return typeof s.m[xs[z]] !== 'number'; })) z++;
      if (z > a && a > 0 && z < xs.length) {
        g.append(sv('rect', { x: X(a - 1) + 8, y: T, width: Math.max(4, X(z) - X(a - 1) - 16), height: H - T - B, class: 'p-vazio' }));
        if (X(z) - X(a - 1) > 90) g.append(sv('text', { x: (X(a - 1) + X(z)) / 2, y: H - B - 10, 'text-anchor': 'middle' }, 'sem dado'));
      }
      a = Math.max(a, z - 1);
    }
    var larg = 7.2 * Math.max.apply(null, xs.map(function (x) { return x.length; })) + 18, passo = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor((W - L - R) / larg))));
    xs.forEach(function (x, i) { if (i % passo === 0 && (i === 0 || X(i) + larg / 2 < W || i === xs.length - 1)) g.append(sv('text', { x: X(i), y: H - 8, 'text-anchor': i === 0 ? 'start' : i === xs.length - 1 ? 'end' : 'middle' }, x)); });
    S.forEach(function (s, k) {
      var d = '', solto = true, conta = 0;
      xs.forEach(function (x, i) { var v = s.m[x]; if (typeof v !== 'number') { if (v === null) solto = true; return; } d += (solto ? 'M' : 'L') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); solto = false; conta++; });
      g.append(sv('path', { d: d, fill: 'none', stroke: CORES[k], 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      if (conta < 16) xs.forEach(function (x, i) { if (typeof s.m[x] === 'number') g.append(sv('circle', { cx: X(i), cy: Y(s.m[x]), r: 4, fill: CORES[k], class: 'p-anel' })); });
    });
    // Valor escrito no começo e no fim, quando há espaço.
    if (S.length <= 2) S.forEach(function (s, k) {
      var c = xs.map(function (x, i) { return typeof s.m[x] === 'number' ? i : -1; }).filter(function (i) { return i > -1; });
      (b.indice ? [c[c.length - 1]] : c.length > 1 ? [c[0], c[c.length - 1]] : c).forEach(function (i) {
        var y = Y(s.m[xs[i]]), o = S[1 - k], abaixo = S.length === 2 ? typeof o.m[xs[i]] === 'number' && o.m[xs[i]] >= s.m[xs[i]] : i === c[0] && c.length > 1 && c.slice(1).some(function (j) { return X(j) < X(i) + 80 && s.m[xs[j]] > s.m[xs[i]]; });
        g.append(sv('text', { x: X(i), y: abaixo ? Math.min(H - B - 4, y + 24) : Math.max(14, y - 11), 'text-anchor': i === 0 ? 'start' : i === xs.length - 1 ? 'end' : 'middle', class: 'p-forte p-halo' }, curto(s.m[xs[i]], un)));
      });
    });
    var guia = sv('line', { y1: T, y2: H - B, class: 'p-guia', visibility: 'hidden' }); g.append(guia);
    if (S.length > 1) box.append(legenda(S));
    var area = el('div', 'p-area'); area.append(g); box.append(area);
    var t = dica(area);
    g.onpointermove = function (ev) {
      var px = ev.clientX - g.getBoundingClientRect().left, i = Math.max(0, Math.min(xs.length - 1, Math.round((px - L) / ((W - L - R) / Math.max(1, xs.length - 1)))));
      guia.setAttribute('x1', X(i)); guia.setAttribute('x2', X(i)); guia.setAttribute('visibility', 'visible');
      t.em(X(i), 0, [xs[i]].concat(S.map(function (s) { return (S.length > 1 ? s.nome + ': ' : '') + fmt(s.m[xs[i]], un); })));
    };
    g.onpointerleave = function () { guia.setAttribute('visibility', 'hidden'); t.sai(); };
    if (b.indice && ini) box.append(el('p', 'p-nota', 'Quanto cada um cresceu desde ' + ini + ', em %.'));
  }
  function ordemBarras(b) {
    var o = b.categorias.map(function (_, i) { return i; });
    if (b.ordenar === false || b.series.length > 1 && b.ordenar !== true) return o;
    var soma = function (i) { return b.series.reduce(function (t, s) { return t + (s.valores[i] || 0); }, 0); };
    return o.sort(function (a, c) { return soma(c) - soma(a); });
  }
  function barras(box, b, emp) {
    var W = Math.max(280, box.clientWidth), S = b.series, o = ordemBarras(b), m = S.length, topo = W < 520 ? 22 : 0, alt = emp || m === 1 ? 26 : 16, vao = 16 + topo, T = 4 + topo;
    var L = topo ? 1 : Math.min(W * .42, 14 + 7.4 * Math.max.apply(null, b.categorias.map(function (c) { return String(c).length; }))), linha = (emp ? alt : alt * m + 2 * (m - 1)) + vao, H = T + linha * o.length;
    var tot = o.map(function (i) { return S.reduce(function (t, s) { return t + (s.valores[i] || 0); }, 0); }), vals = [0];
    if (emp) vals = vals.concat(tot); else S.forEach(function (s) { s.valores.forEach(function (v) { if (v !== null) vals.push(v); }); });
    var R = 14 + 7.4 * Math.max.apply(null, vals.map(function (v) { return curto(v, b.unidade).length; }));
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), esq = min < 0 ? R - 8 : 0;
    if (!topo) H += 0; else H = T + linha * o.length - topo;
    var X = function (v) { return L + esq + (v - min) / ((max - min) || 1) * (W - L - esq - R); };
    var g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, role: 'img', 'aria-label': b.titulo });
    if (m > 1) box.append(legenda(S));
    var area = el('div', 'p-area'); area.append(g); box.append(area); var t = dica(area);
    o.forEach(function (i, r) {
      var y = T + r * linha, grupo = sv('g'), ac = 0;
      grupo.append(sv('rect', { x: 0, y: y - vao / 2, width: W, height: linha, fill: 'transparent' }), sv('text', topo ? { x: 0, y: y - 7, class: 'p-cat' } : { x: L - 8, y: y + (linha - vao) / 2 + 4, 'text-anchor': 'end', class: 'p-cat' }, corta(b.categorias[i], Math.floor(topo ? W / 7 : (L - 14) / 7))));
      S.forEach(function (s, k) {
        var v = s.valores[i], yy = emp ? y : y + k * (alt + 2);
        if (v === null) { if (!emp) grupo.append(sv('text', { x: X(0) + 6, y: yy + alt / 2 + 4 }, 'sem dado')); return; }
        var a = emp ? X(ac) : X(Math.min(0, v)), w = Math.max(1, (emp ? X(ac + v) : X(Math.max(0, v))) - a - (emp && k < m - 1 ? 2 : 0));
        grupo.append(sv('rect', { x: a, y: yy, width: w, height: alt, rx: emp ? 0 : Math.min(4, w / 2), fill: CORES[k] }));
        if (emp) ac += v; else grupo.append(sv('text', { x: v < 0 ? a - 6 : a + w + 6, y: yy + alt / 2 + 4, 'text-anchor': v < 0 ? 'end' : 'start', class: 'p-forte' }, curto(v, b.unidade)));
      });
      if (emp) grupo.append(sv('text', { x: X(tot[r]) + 6, y: y + alt / 2 + 4, class: 'p-forte' }, curto(tot[r], b.unidade)));
      grupo.onpointermove = function (ev) { var q = area.getBoundingClientRect(); t.em(ev.clientX - q.left, ev.clientY - q.top, [b.categorias[i]].concat(S.map(function (s) { return (m > 1 ? s.nome + ': ' : '') + fmt(s.valores[i], b.unidade) + (emp && tot[r] ? ' (' + n(s.valores[i] / tot[r] * 100, 1) + '%)' : ''); }))); };
      grupo.onpointerleave = t.sai;
      g.append(grupo);
    });
    if (!topo || min < 0) g.append(sv('line', { x1: X(0), x2: X(0), y1: 0, y2: H, class: 'p-base' }));
  }
  function dispersao(box, b) {
    var W = Math.max(280, box.clientWidth), H = 330, xs = b.pontos.map(function (p) { return p.x; }), ys = b.pontos.map(function (p) { return p.y; });
    var ex = escala(Math.min.apply(null, xs), Math.max.apply(null, xs)), ey = escala(Math.min.apply(null, ys), Math.max.apply(null, ys));
    var L = 14 + 7.2 * Math.max.apply(null, ey.marcas.map(function (v) { return eixo(v, b.unidadeY).length; })), R = 26, T = 28, B = 48;
    var X = function (v) { return L + (v - ex.min) / (ex.max - ex.min) * (W - L - R); }, Y = function (v) { return T + (ey.max - v) / (ey.max - ey.min) * (H - T - B); };
    var g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, role: 'img', 'aria-label': b.titulo });
    ey.marcas.forEach(function (v) { g.append(sv('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'p-grade' }), sv('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, eixo(v, b.unidadeY))); });
    ex.marcas.forEach(function (v, i) { if (W > 480 || i % 2 === 0) g.append(sv('text', { x: X(v), y: H - B + 18, 'text-anchor': 'middle' }, eixo(v, b.unidadeX))); });
    g.append(sv('text', { x: 0, y: 14, class: 'p-forte' }, b.eixoY), sv('text', { x: W - R, y: H - 6, 'text-anchor': 'end', class: 'p-forte' }, b.eixoX));
    var area = el('div', 'p-area'); area.append(g); box.append(area); var t = dica(area), postos = [];
    b.pontos.forEach(function (p) {
      var x = X(p.x), y = Y(p.y), c = sv('circle', { cx: x, cy: y, r: 6, fill: CORES[0], class: 'p-anel' }), alvo = sv('circle', { cx: x, cy: y, r: 16, fill: 'transparent' }), w = p.nome.length * 7, dir = x + 10 + w < W;
      var cx = dir ? x + 10 : x - 10 - w, livre = cx > L && postos.every(function (q) { return Math.abs(q.y - y) > 15 || q.x + q.w < cx || q.x > cx + w; }) && b.pontos.every(function (q) { return q === p || Math.abs(Y(q.y) - y) > 10 || X(q.x) < cx - 6 || X(q.x) > cx + w + 6; });
      g.append(c); if (livre) { postos.push({ x: cx, y: y, w: w }); g.append(sv('text', { x: cx, y: y + 4, class: 'p-cat' }, p.nome)); }
      alvo.onpointerenter = function () { t.em(x, y - 20, [p.nome, b.eixoX + ': ' + fmt(p.x, b.unidadeX), b.eixoY + ': ' + fmt(p.y, b.unidadeY)]); }; alvo.onpointerleave = t.sai; g.append(alvo);
    });
  }
  function mapa(box, b) {
    if (typeof IBGE === 'undefined') { box.append(el('p', 'p-nota', 'O mapa precisa do arquivo ibge.js.')); return; }
    var esp = el('p', 'p-nota', 'Carregando o mapa…'); box.append(esp);
    Promise.all([IBGE.malha(), IBGE.estados()]).then(function (r) {
      esp.remove();
      var uf = {}; r[1].forEach(function (e) { uf[e.id] = e; });
      var ord = b.valores.filter(function (x) { return x.valor !== null; }).sort(function (a, c) { return a.valor - c.valor; }), de = {}, K = Math.min(5, ord.length);
      ord.forEach(function (x, i) { x.f = i && ord[i - 1].valor === x.valor ? ord[i - 1].f : Math.min(4, Math.floor(i * K / ord.length) + (5 - K)); de[x.uf] = x; });
      var k = Math.cos(14 * Math.PI / 180), z = 16, area = el('div', 'p-area p-mapa'), g = sv('svg', { viewBox: '0 0 ' + Math.round(39.8 * k * z) + ' ' + Math.round(39.8 * z), role: 'img', 'aria-label': b.titulo });
      area.append(g); box.prepend(area); var t = dica(area);
      r[0].features.forEach(function (f) {
        var e = uf[Number(f.properties.codarea)] || {}, x = de[e.uf], pol = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
        var d = pol.map(function (p) { return p.map(function (a) { return 'M' + a.map(function (c) { return ((c[0] + 74.2) * k * z).toFixed(1) + ' ' + ((5.6 - c[1]) * z).toFixed(1); }).join('L') + 'Z'; }).join(''); }).join('');
        var p = sv('path', { d: d, fill: x ? RAMPA[x.f] : '#e3e6e5', 'fill-rule': 'evenodd', class: 'p-uf' });
        p.onpointermove = function (ev) { var q = area.getBoundingClientRect(); t.em(ev.clientX - q.left, ev.clientY - q.top, [e.nome, x ? fmt(x.valor, b.unidade) : 'sem dado']); }; p.onpointerleave = t.sai; g.append(p);
      });
      var l = el('div', 'p-leg'); RAMPA.forEach(function (c, i) { var q = ord.filter(function (x) { return x.f === i; }); if (!q.length) return; var s = el('span'), a = el('i'); a.style.background = c; s.append(a, curto(q[0].valor, b.unidade) + ' a ' + curto(q[q.length - 1].valor, b.unidade)); l.append(s); });
      area.after(l);
    }).catch(function (e) { esp.textContent = 'O mapa não carregou. ' + e.message; });
  }
  function tabela(colunas, dados) {
    var env = el('div', 'p-rola'), t = el('table'), h = el('tr'), corpo = el('tbody'), sent = {}, linhasT = dados.slice();
    function pinta() {
      corpo.replaceChildren.apply(corpo, linhasT.map(function (l) { var r = el('tr'); l.forEach(function (v, i) { r.append(el('td', typeof v === 'number' ? 'p-num' : '', v === null ? 'sem dado' : typeof v === 'number' ? fmt(v, colunas[i].unidade) : String(v))); }); return r; }));
    }
    colunas.forEach(function (c, i) {
      var num = dados.some(function (l) { return typeof l[i] === 'number'; }), th = el('th', num ? 'p-num' : ''), bt = el('button', '', c.nome); bt.type = 'button';
      bt.onclick = function () {
        sent[i] = sent[i] === 'descending' ? 'ascending' : num || sent[i] ? 'descending' : 'ascending';
        var s = sent[i] === 'ascending' ? 1 : -1;
        linhasT.sort(function (a, b) { if (a[i] === null) return 1; if (b[i] === null) return -1; return s * (typeof a[i] === 'number' ? a[i] - b[i] : String(a[i]).localeCompare(String(b[i]), 'pt-BR')); });
        Array.prototype.forEach.call(h.children, function (x) { x.removeAttribute('aria-sort'); }); th.setAttribute('aria-sort', sent[i]); pinta();
      };
      th.append(bt); h.append(th);
    });
    var cab = el('thead'); cab.append(h); pinta(); t.append(cab, corpo); env.append(t); return env;
  }
  // Os mesmos dados do gráfico em linhas, para a tabela e o CSV.
  function emLinhas(b) {
    if (b.tipo === 'linhas') { var xs = ordemX(b.series); return { c: [{ nome: 'Período' }].concat(b.series.map(function (s) { return { nome: s.nome, unidade: b.unidade }; })), l: xs.map(function (x) { return [x].concat(b.series.map(function (s) { var p = s.pontos.filter(function (q) { return String(q.x) === x; })[0]; return p ? p.y : null; })); }) }; }
    if (b.tipo === 'barras' || b.tipo === 'barras_empilhadas') return { c: [{ nome: 'Item' }].concat(b.series.map(function (s) { return { nome: s.nome, unidade: b.unidade }; })), l: b.categorias.map(function (c, i) { return [c].concat(b.series.map(function (s) { return s.valores[i]; })); }) };
    if (b.tipo === 'dispersao') return { c: [{ nome: 'Item' }, { nome: b.eixoX, unidade: b.unidadeX }, { nome: b.eixoY, unidade: b.unidadeY }], l: b.pontos.map(function (p) { return [p.nome, p.x, p.y]; }) };
    if (b.tipo === 'mapa') return { c: [{ nome: 'Estado' }, { nome: b.titulo, unidade: b.unidade }], l: b.valores.map(function (v) { return [v.nome || v.uf, v.valor]; }) };
    if (b.tipo === 'indicadores') return { c: [{ nome: 'Indicador' }, { nome: 'Valor' }, { nome: 'Unidade' }, { nome: 'Detalhe' }], l: b.itens.map(function (i) { return [i.rotulo, i.valor, i.unidade || '', i.detalhe || '']; }) };
    if (b.tipo === 'tabela') return { c: b.colunas, l: b.linhas };
    return null;
  }
  function csv(p) {
    var q = function (v) { v = v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v); if (/^[=+@\t]|^-(?!\d)/.test(v)) v = "'" + v; return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return '\uFEFF' + p.blocos.map(function (b) { var t = emLinhas(b); return t ? [q(b.titulo || 'Indicadores')].concat([t.c.map(function (c) { return q(c.nome + (c.unidade ? ' (' + c.unidade + ')' : '')); }).join(';')], t.l.map(function (l) { return l.map(q).join(';'); })).join('\r\n') : ''; }).filter(Boolean).join('\r\n\r\n');
  }

  function desenhar(pai, p) {
    var raiz = el('section', 'painel'), grade = el('div', 'p-grade-blocos'), redes = [], notas = [];
    var cab = el('div', 'p-cab'), tit = el('div'); tit.append(el('h2', '', p.titulo)); if (p.resumo) tit.append(el('p', 'p-resumo', p.resumo));
    var bx = el('button', 'p-baixar', 'Baixar CSV'); bx.type = 'button';
    bx.onclick = function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([csv(p)], { type: 'text/csv;charset=utf-8' })); a.download = String(p.titulo).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); };
    cab.append(tit, bx); raiz.append(cab, grade); pai.append(raiz);
    p.blocos.forEach(function (b) {
      var c = el('div', 'p-bloco'); grade.append(c);
      if (b.titulo) c.append(el('h3', '', b.titulo));
      if (b.tipo === 'texto') c.append(el('p', '', b.texto));
      else if (b.tipo === 'indicadores') { var f = el('div', 'p-inds'); b.itens.forEach(function (i) { var d = el('div'); d.append(el('span', 'p-rot', i.rotulo), el('strong', '', fmt(i.valor, i.unidade))); if (i.detalhe) d.append(el('small', '', i.detalhe)); f.append(d); }); c.append(f); }
      else if (b.tipo === 'tabela') c.append(tabela(b.colunas, b.linhas));
      else {
        var graf = el('div', 'p-graf'); c.append(graf);
        var ir = function () { graf.replaceChildren(); ({ linhas: linhas, barras: barras, barras_empilhadas: function (x, y) { barras(x, y, true); }, dispersao: dispersao, mapa: mapa })[b.tipo](graf, b); };
        ir(); if (b.tipo !== 'mapa') redes.push([graf, ir]);
        var d = el('details'), t = emLinhas(b); d.append(el('summary', '', 'Ver em tabela'), tabela(t.c, t.l)); c.append(d);
      }
      if (b.nota && notas.indexOf(b.nota) < 0) notas.push(b.nota);
    });
    if (notas.length) { var obs = el('details', 'p-obs'); obs.append(el('summary', '', 'Como ler estes dados')); notas.forEach(function (x) { obs.append(el('p', 'p-nota', x)); }); raiz.append(obs); }
    if (p.fontes && p.fontes.length) {
      var s = el('p', 'p-nota', 'Fontes: ');
      p.fontes.forEach(function (x, i) { if (i) s.append('; '); if (/^https:\/\//.test(x.url || '')) { var a = el('a', '', x.nome); a.href = x.url; a.rel = 'noopener'; s.append(a); } else s.append(x.nome); });
      raiz.append(s);
    }
    var larg = raiz.clientWidth, esp;
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(function () { if (raiz.clientWidth === larg) return; larg = raiz.clientWidth; clearTimeout(esp); esp = setTimeout(function () { redes.forEach(function (r) { r[1](); }); }, 100); }).observe(raiz);
    return raiz;
  }
  return { TIPOS: TIPOS, medir: uma, BUSCAS: BUSCAS, validar: validar, resolver: resolver, desenhar: desenhar, csv: csv, formatar: fmt };
})();
if (typeof module !== 'undefined') module.exports = Painel;
