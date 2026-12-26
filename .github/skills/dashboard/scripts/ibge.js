// Buscas na API de dados do IBGE. O mesmo arquivo atende o site e as skills do agente.
var IBGE = (function () {
  var API = 'https://servicodados.ibge.gov.br/api/';
  var TIMEOUT = 45000;
  var cache = {};
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var BRASIL = { nivel: 'N1', id: 1, nome: 'Brasil', rotulo: 'Brasil' };

  function falha(msg, opcoes) { var e = new Error(msg); if (opcoes) e.opcoes = opcoes; return e; }

  // Quem quiser acompanhar as consultas (aba Logs, linha de comando) registra uma função aqui.
  var observador = null, agora = function () { return typeof performance !== 'undefined' ? performance.now() : Date.now(); };
  function avisar(x) { if (observador) try { observador(x); } catch (e) { /* o log nunca pode derrubar a consulta */ } }

  function get(path) {
    if (cache[path]) { avisar({ url: API + path, cache: true, ms: 0 }); return cache[path]; }
    var ini = agora(), status = 0;
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, TIMEOUT);
    var p = fetch(API + path, { signal: ctl.signal }).then(function (r) {
      status = r.status;
      if (!r.ok) throw falha('O IBGE respondeu com erro ' + r.status + '. Confira os parâmetros ou tente de novo em instantes.');
      return r.json();
    }, function () {
      throw falha('Não foi possível falar com o IBGE. Verifique a internet e tente de novo.');
    }).then(function (j) { avisar({ url: API + path, status: status, ms: Math.round(agora() - ini) }); return j; },
      function (e) { avisar({ url: API + path, status: status, ms: Math.round(agora() - ini), erro: e.message }); throw e; })
      .finally(function () { clearTimeout(t); });
    cache[path] = p;
    p.catch(function () { delete cache[path]; });
    return p;
  }

  function norm(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  // "-" é zero; "..", "..." e "X" significam que não há valor publicado.
  function numero(v) {
    if (v === '-') return 0;
    if (v === undefined || v === null || v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function f(n, casas) { return n.toLocaleString('pt-BR', { minimumFractionDigits: casas || 0, maximumFractionDigits: casas || 0 }); }
  function formatar(v, unidade) {
    if (v === null || v === undefined) return 'sem dado';
    if (unidade === 'R$') {
      if (v >= 1e12) return 'R$ ' + f(v / 1e12, 2) + ' trilhões';
      if (v >= 1e9) return 'R$ ' + f(v / 1e9, 1) + ' bilhões';
      return 'R$ ' + f(v / 1e6, 1) + ' milhões';
    }
    if (unidade === '%') return f(v, Math.round(v * 10) / 10 === v ? 1 : 2) + '%';
    if (unidade === 'km²') return f(v, v < 100 ? 2 : 0) + ' km²';
    if (unidade === 'hab./km²') return f(v, 1) + ' hab./km²';
    return f(v, v % 1 ? 2 : 0) + (unidade ? ' ' + unidade : '');
  }
  function rotuloPeriodo(p, tipo) {
    p = String(p);
    if (p.length !== 6) return p;
    var ano = p.slice(0, 4), n = Number(p.slice(4));
    if (tipo === 'trimestre') return n + 'º tri. ' + ano;
    return MESES[n - 1] + '/' + ano;
  }
  function fonte(tabela, nome) { return { nome: 'IBGE, ' + nome, url: 'https://sidra.ibge.gov.br/tabela/' + tabela }; }

  var ART = { AC: 'do', AP: 'do', AM: 'do', BA: 'da', CE: 'do', DF: 'do', ES: 'do', MA: 'do', PA: 'do', PB: 'da', PR: 'do', PI: 'do', RJ: 'do', RN: 'do', RS: 'do', TO: 'do' };
  function de(l) { return (l.nivel === 'N1' ? 'do' : (l.nivel === 'N3' && ART[l.uf]) || 'de') + ' ' + l.rotulo; }

  // ---------- Lugares ----------
  function estados() {
    return get('v1/localidades/estados?orderBy=nome').then(function (l) {
      return l.map(function (e) { return { nivel: 'N3', id: e.id, nome: e.nome, uf: e.sigla, regiao: e.regiao.nome, rotulo: e.nome + (e.sigla === 'SP' || e.sigla === 'RJ' ? ' (estado)' : '') }; });
    });
  }
  // A lista é grande (2 MB) e quase não muda: guarda só código e nome por 30 dias.
  var baixando = null;
  function listaMunicipios() {
    if (baixando) return baixando;
    var G = 'ibge-municipios', tem = null;
    try { tem = JSON.parse(localStorage.getItem(G) || 'null'); } catch (e) { tem = null; }
    if (tem && tem.l.length > 5000 && Date.now() - tem.t < 2592e6) baixando = Promise.resolve(tem.l.map(function (x) { return { 'municipio-id': x[0], 'municipio-nome': x[1] }; }));
    else baixando = get('v1/localidades/municipios?view=nivelado').then(function (l) { try { localStorage.setItem(G, JSON.stringify({ t: Date.now(), l: l.map(function (m) { return [m['municipio-id'], m['municipio-nome']]; }) })); } catch (e) { /* segue sem guardar */ } return l; });
    baixando.catch(function () { baixando = null; });
    return baixando;
  }
  function municipios() {
    return Promise.all([listaMunicipios(), estados()]).then(function (r) {
      var uf = {};
      r[1].forEach(function (e) { uf[e.id] = e; });
      return r[0].map(function (m) {
        var e = uf[Math.floor(m['municipio-id'] / 100000)];
        return { nivel: 'N6', id: m['municipio-id'], nome: m['municipio-nome'], uf: e.uf, estado: e.nome, regiao: e.regiao, rotulo: m['municipio-nome'] + ' (' + e.uf + ')' };
      });
    });
  }

  // Todos os lugares que correspondem ao texto: "Campinas", "Santa Maria RS", "estado de São Paulo".
  function candidatos(texto) {
    var n = norm(texto || '');
    if (!n || n === 'brasil' || n === 'br') return Promise.resolve([BRASIL]);
    return Promise.all([estados(), municipios()]).then(function (r) {
      var E = r[0], M = r[1];
      var soEstado = /^estado d[eoa] /.test(n), soCidade = /^(cidade|municipio) d[eoa] /.test(n);
      n = n.replace(/^(estado|cidade|municipio) d[eoa] /, '');
      var id = Number(n);
      if (id) return E.concat(M).filter(function (x) { return x.id === id; });
      var e = E.filter(function (x) { return !soCidade && (norm(x.nome) === n || x.uf.toLowerCase() === n); });
      if (e.length) return e;
      if (soEstado) return [];
      var m = M.filter(function (x) { return norm(x.nome) === n; });
      if (m.length) return m;
      var partes = n.match(/^(.+) ([a-z]{2})$/);
      return partes ? M.filter(function (x) { return norm(x.nome) === partes[1] && x.uf.toLowerCase() === partes[2]; }) : [];
    });
  }
  function lugar(entrada) {
    if (entrada && entrada.nivel) return Promise.resolve(entrada);
    return candidatos(entrada).then(function (c) {
      if (c.length === 1) return c[0];
      if (c.length > 1) throw falha('Há ' + c.length + ' lugares chamados ' + c[0].nome + '. Escolha um deles.', c);
      return sugerir(entrada, 6).then(function (s) {
        throw falha('Não encontrei "' + entrada + '" entre os estados e municípios.' + (s.length ? ' Você quis dizer um destes?' : ' Confira a grafia.'), s);
      });
    });
  }
  function sugerir(texto, max) {
    var n = norm(texto);
    if (n.length < 2) return Promise.resolve([]);
    return Promise.all([estados(), municipios()]).then(function (r) {
      var todos = [BRASIL].concat(r[0], r[1]).map(function (x) { return [norm(x.nome + (x.nivel === 'N6' ? ' ' + x.uf : '')).indexOf(n), x]; });
      return todos.filter(function (x) { return x[0] === 0; }).concat(todos.filter(function (x) { return x[0] > 0; }))
        .slice(0, max || 8).map(function (x) { return x[1]; });
    });
  }

  // ---------- Consulta genérica às tabelas ----------
  function agregado(tabela, variaveis, periodos, localidades, classificacao) {
    return get('v3/agregados/' + tabela + '/periodos/' + periodos + '/variaveis/' + variaveis + '?localidades=' + localidades + (classificacao ? '&classificacao=' + classificacao : ''));
  }
  function serie(r, i, tipo, fator) {
    var s = r[i || 0] && r[i || 0].resultados[0] && r[i || 0].resultados[0].series[0];
    return Object.keys(s ? s.serie : {}).sort().map(function (p) {
      var v = numero(s.serie[p]);
      return { periodo: p, rotulo: rotuloPeriodo(p, tipo), valor: v === null ? null : v * (fator || 1) };
    }).filter(function (x) { return x.valor !== null; });
  }
  function ultimo(pontos, oque, l) {
    if (!pontos.length) throw falha('O IBGE não publicou ' + oque + ' para ' + l.rotulo + '.');
    return pontos[pontos.length - 1];
  }
  function onde(l) { return l.nivel + '[' + l.id + ']'; }

  // ---------- Uma função para cada skill ----------
  function populacao(entrada) {
    return lugar(entrada).then(function (l) {
      return agregado(6579, 9324, '-12', onde(l)).then(function (r) {
        var p = serie(r), u = ultimo(p, 'estimativa de população', l);
        return { skill: 'populacao', titulo: 'População ' + de(l), local: l, unidade: 'habitantes', pontos: p,
          texto: l.rotulo + ' tem ' + f(u.valor) + ' habitantes, na estimativa de ' + u.rotulo + '.',
          nota: 'Não há estimativa para 2022 (ano do Censo) nem 2023. As de 2024 em diante partem do Censo 2022; compare com as anteriores com cuidado.',
          fonte: fonte(6579, 'Estimativas de População') };
      });
    });
  }
  function censo(entrada) {
    return lugar(entrada).then(function (l) {
      return agregado(4714, '93|6318|614', '-1', onde(l)).then(function (r) {
        var nomes = ['População', 'Área', 'Densidade'], un = ['habitantes', 'km²', 'hab./km²'];
        var itens = r.map(function (x, i) { var p = serie(r, i); return { nome: nomes[i], unidade: un[i], valor: p.length ? p[0].valor : null }; });
        if (itens[2].valor === null) throw falha('O IBGE não publicou área e densidade do Censo 2022 para ' + l.rotulo + '.');
        return { skill: 'censo', titulo: 'Área e densidade ' + de(l), local: l, itens: itens,
          texto: l.rotulo + ' tem ' + formatar(itens[1].valor, 'km²') + ' e ' + formatar(itens[2].valor, 'hab./km²') + ', no Censo 2022.',
          nota: 'A população do Censo 2022 é uma contagem. Ela difere das estimativas anuais.', fonte: fonte(4714, 'Censo Demográfico 2022') };
      });
    });
  }
  function pib(entrada) {
    return lugar(entrada).then(function (l) {
      return agregado(5938, 37, '-10', onde(l)).then(function (r) {
        var p = serie(r, 0, null, 1000), u = ultimo(p, 'PIB', l);
        return { skill: 'pib', titulo: 'PIB ' + de(l), local: l, unidade: 'R$', pontos: p,
          texto: 'O PIB ' + de(l) + ' foi de ' + formatar(u.valor, 'R$') + ' em ' + u.rotulo + '.',
          nota: 'Valores da época, sem descontar a inflação. O PIB dos municípios sai com cerca de dois anos de atraso.',
          fonte: fonte(5938, 'PIB dos Municípios') };
      });
    });
  }
  function inflacao() {
    return agregado(1737, '63|69|2265', '-60', 'N1[all]').then(function (r) {
      var mes = serie(r, 0), ano = serie(r, 1), doze = serie(r, 2), u = ultimo(doze, 'IPCA', BRASIL);
      var m = mes[mes.length - 1], a = ano[ano.length - 1];
      return { skill: 'inflacao', titulo: 'Inflação em 12 meses (IPCA)', local: BRASIL, unidade: '%', pontos: doze,
        itens: [{ nome: 'No mês', valor: m.valor, unidade: '%' }, { nome: 'No ano', valor: a.valor, unidade: '%' }, { nome: 'Em 12 meses', valor: u.valor, unidade: '%' }],
        texto: 'A inflação (IPCA) foi de ' + formatar(m.valor, '%') + ' em ' + m.rotulo + ' e acumula ' + formatar(u.valor, '%') + ' em 12 meses.',
        nota: 'O IPCA apresentado é o do Brasil. Não há índice por município nesta busca.', fonte: fonte(1737, 'IPCA') };
    });
  }
  // op.trimestral: usa a mesma série trimestral no Brasil e nos estados, para comparar.
  function desemprego(entrada, op) {
    return lugar(entrada).then(function (l) {
      var aviso = '';
      var alvo = l.nivel !== 'N6' ? Promise.resolve(l) : lugar(l.uf).then(function (e) {
        aviso = 'Esta busca não traz a taxa por município. O valor é do estado: ' + e.nome + '. ';
        return e;
      });
      return alvo.then(function (a) {
        var br = a.nivel === 'N1' && !(op && op.trimestral);
        return agregado(br ? 6381 : 4099, 4099, br ? '-60' : '-20', onde(a)).then(function (r) {
          var p = serie(r, 0, br ? 'mes' : 'trimestre'), u = ultimo(p, 'taxa de desemprego', a);
          return { skill: 'desemprego', titulo: 'Desemprego: ' + a.rotulo, local: a, unidade: '%', pontos: p,
            texto: 'A taxa de desemprego (' + a.rotulo + ') foi de ' + formatar(u.valor, '%') + (br ? ' no trimestre encerrado em ' : ' no ') + u.rotulo + '.',
            nota: aviso + 'Percentual das pessoas de 14 anos ou mais na força de trabalho que procuram emprego e não encontram.',
            fonte: fonte(br ? 6381 : 4099, 'PNAD Contínua') };
        });
      });
    });
  }
  var METRICAS = {
    populacao: { tabela: 6579, variavel: 9324, unidade: 'habitantes', nome: 'população', fonte: 'Estimativas de População', fator: 1 },
    pib: { tabela: 5938, variavel: 37, unidade: 'R$', nome: 'PIB', fonte: 'PIB dos Municípios', fator: 1000 },
    desemprego: { tabela: 4099, variavel: 4099, unidade: '%', nome: 'desemprego', fonte: 'PNAD Contínua', fator: 1, tipo: 'trimestre' }
  };
  // Compara estados, ou municípios (do país ou de um estado).
  function ranking(metrica, op) {
    op = op || {};
    var m = METRICAS[metrica];
    if (!m) return Promise.reject(falha('Compare por: ' + Object.keys(METRICAS).join(', ') + '.'));
    return lugar(op.local).then(function (l) {
      if (l.nivel === 'N6') return lugar(l.uf);
      return l;
    }).then(function (l) {
      var cidades = op.municipios || l.nivel === 'N3';
      if (cidades && metrica === 'desemprego') throw falha('A comparação de desemprego existe só entre estados.');
      var alvo = !cidades ? 'N3[all]' : l.nivel === 'N3' ? 'N6[N3[' + l.id + ']]' : 'N6[all]';
      return Promise.all([agregado(m.tabela, m.variavel, '-1', alvo), cidades ? municipios() : estados()]).then(function (r) {
        var nomes = {}, periodo;
        r[1].forEach(function (x) { nomes[x.id] = x; });
        var itens = r[0][0].resultados[0].series.map(function (s) {
          periodo = Object.keys(s.serie)[0];
          var v = numero(s.serie[periodo]);
          return { local: nomes[s.localidade.id], nome: (nomes[s.localidade.id] || { rotulo: s.localidade.nome }).rotulo, id: Number(s.localidade.id), valor: v === null ? null : v * m.fator };
        }).filter(function (x) { return x.valor !== null; });
        itens.sort(function (a, b) { return op.menores ? a.valor - b.valor : b.valor - a.valor; });
        var total = itens.length, rot = rotuloPeriodo(periodo, m.tipo);
        if (op.limite) itens = itens.slice(0, op.limite);
        return { skill: 'ranking', lista: true, unidade: m.unidade, itens: itens, total: total, periodo: rot,
          titulo: (op.menores ? 'Menor ' : 'Maior ') + m.nome + ' entre ' + (cidades ? 'municípios' + (l.nivel === 'N3' ? ' (' + l.nome + ')' : ' do Brasil') : 'estados'),
          texto: itens[0].nome + ' tem ' + (op.menores ? 'o menor valor: ' : 'o maior valor: ') + formatar(itens[0].valor, m.unidade) + ' (' + rot + ').',
          nota: 'Comparação entre ' + f(total) + (cidades ? ' municípios.' : ' estados, com o Distrito Federal.'), fonte: fonte(m.tabela, m.fonte) };
      });
    });
  }
  function localidades(entrada) {
    return lugar(entrada).then(function (l) {
      if (l.nivel === 'N6') return { skill: 'localidades', titulo: l.rotulo, local: l, texto: l.nome + ' fica em ' + l.estado + ', região ' + l.regiao + '. Código do IBGE: ' + l.id + '.', fonte: { nome: 'IBGE, Localidades', url: 'https://servicodados.ibge.gov.br/api/docs/localidades' } };
      return Promise.all([municipios(), estados()]).then(function (r) {
        var m = l.nivel === 'N3' ? r[0].filter(function (x) { return x.uf === l.uf; }) : null;
        var lista = m || r[1];
        return { skill: 'localidades', lista: true, titulo: l.nivel === 'N3' ? 'Municípios de ' + l.nome : 'Estados do Brasil', local: l,
          itens: lista.map(function (x) { return { local: x, nome: x.rotulo, id: x.id }; }), total: lista.length,
          texto: l.nivel === 'N3' ? l.nome + ' tem ' + f(m.length) + (l.uf === 'DF' ? ' município no cadastro do IBGE' : ' municípios') + '. Código do IBGE: ' + l.id + '.' : 'O IBGE lista ' + f(r[0].length) + ' municípios em 26 estados e no Distrito Federal.',
          fonte: { nome: 'IBGE, Localidades', url: 'https://servicodados.ibge.gov.br/api/docs/localidades' } };
      });
    });
  }
  function nomes(nome, entrada) {
    var n = norm(nome || '').split(' ')[0];
    if (!n) return Promise.reject(falha('Digite um primeiro nome.'));
    return lugar(entrada).then(function (l) {
      return get('v2/censos/nomes/' + encodeURIComponent(n) + (l.nivel === 'N1' ? '' : '?localidade=' + l.id)).then(function (r) {
        var N = n.charAt(0).toUpperCase() + n.slice(1);
        if (!r.length || !r[0].res.length) throw falha('O IBGE não mostra o nome ' + N + ' (' + l.rotulo + '). Nomes muito raros ficam de fora para proteger as pessoas.');
        var p = r[0].res.map(function (x) {
          var a = x.periodo.match(/\d{4}/g);
          return { periodo: x.periodo, rotulo: a.length === 1 ? 'até 1929' : a[0] + ' a ' + (a[1] - 1), valor: x.frequencia };
        });
        var total = p.reduce(function (t, x) { return t + x.valor; }, 0);
        var pico = p.reduce(function (a, b) { return b.valor > a.valor ? b : a; });
        return { skill: 'nomes', titulo: 'Pessoas chamadas ' + N + ': ' + l.rotulo, local: l, unidade: 'pessoas', barras: true, pontos: p,
          texto: 'O Censo 2010 contou ' + f(total) + ' pessoas com o primeiro nome ' + N + ' (' + l.rotulo + '). A década de nascimento mais comum é ' + pico.rotulo + '.',
          nota: 'Por década de nascimento, no Censo 2010. A busca ignora acentos e considera só o primeiro nome.',
          fonte: { nome: 'IBGE, Nomes no Brasil', url: 'https://servicodados.ibge.gov.br/api/docs/nomes?versao=2' } };
      });
    });
  }
  function limpo(s) { return String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function noticias(busca, qtd) {
    return get('v3/noticias/?qtd=' + (qtd || 5) + (busca ? '&busca=' + encodeURIComponent(busca) : '')).then(function (r) {
      if (!r.items || !r.items.length) throw falha('Nenhuma notícia do IBGE com "' + busca + '".');
      return { skill: 'noticias', noticias: true, titulo: 'Notícias do IBGE' + (busca ? ' sobre ' + busca : ''), texto: f(r.count) + ' publicações encontradas. Estas são as primeiras.',
        itens: r.items.map(function (x) { return { nome: limpo(x.titulo), resumo: limpo(x.introducao), data: x.data_publicacao.slice(0, 10), url: x.link.replace(/^http:/, 'https:') }; }),
        fonte: { nome: 'Agência IBGE Notícias', url: 'https://agenciadenoticias.ibge.gov.br' } };
    });
  }
  function tabelas(busca, max) {
    var termos = norm(busca || '').split(' ').filter(function (t) { return t.length > 2; });
    if (!termos.length) return Promise.reject(falha('Digite um assunto, por exemplo: energia solar.'));
    return get('v3/agregados').then(function (r) {
      var achados = [];
      r.forEach(function (p) {
        p.agregados.forEach(function (a) {
          var t = norm(a.nome + ' ' + p.nome);
          if (termos.every(function (x) { return t.indexOf(x) > -1; })) achados.push({ id: a.id, nome: a.nome, pesquisa: p.nome, url: 'https://sidra.ibge.gov.br/tabela/' + a.id });
        });
      });
      if (!achados.length) throw falha('Nenhuma tabela do IBGE com "' + busca + '". Tente menos palavras ou um termo parecido.');
      return { skill: 'tabelas', tabelas: true, titulo: 'Tabelas sobre ' + busca, total: achados.length, itens: achados.slice(0, max || 12),
        texto: f(achados.length) + (achados.length === 1 ? ' tabela encontrada.' : ' tabelas encontradas.'), fonte: { nome: 'IBGE, SIDRA', url: 'https://sidra.ibge.gov.br' } };
    });
  }
  function metadados(id) {
    return get('v3/agregados/' + Number(id) + '/metadados').then(function (m) {
      return { id: m.id, nome: m.nome, pesquisa: m.pesquisa, periodicidade: m.periodicidade, niveis: m.nivelTerritorial.Administrativo,
        variaveis: m.variaveis.map(function (v) { return { id: v.id, nome: v.nome, unidade: v.unidade }; }),
        classificacoes: m.classificacoes.map(function (c) { return { id: c.id, nome: c.nome, categorias: c.categorias.slice(0, 40).map(function (k) { return { id: k.id, nome: k.nome }; }), totalCategorias: c.categorias.length }; }),
        fonte: m.URL };
    });
  }

  // Produção agrícola: o produto é uma categoria da tabela 5457, não um título.
  function produto(nome) {
    return get('v3/agregados/5457/metadados').then(function (m) {
      var c = m.classificacoes.filter(function (x) { return x.id === 782; })[0], q = ' ' + norm(nome).replace(/s\b/g, '') + ' ';
      var a = c.categorias.filter(function (k) { return k.nome !== 'Total' && q.indexOf(' ' + norm(k.nome.replace(/[(*].*$/, '')).replace(/s\b/g, '') + ' ') > -1; });
      a.sort(function (x, y) { return norm(y.nome.replace(/[(*].*$/, '')).length - norm(x.nome.replace(/[(*].*$/, '')).length || (/Total$/.test(y.nome) ? 1 : 0) - (/Total$/.test(x.nome) ? 1 : 0); });
      if (!a.length) throw falha('Não encontrei "' + nome + '" entre as lavouras do IBGE. Exemplos: soja, milho, café, cacau, laranja.');
      return { id: a[0].id, nome: a[0].nome.replace(/\*/g, '').replace(/ Total$/, ''), frutos: /\*/.test(a[0].nome) };
    });
  }
  function agricultura(nome, entrada) {
    return Promise.all([produto(nome), lugar(entrada)]).then(function (x) {
      var k = x[0], l = x[1], un = k.frutos ? 'mil frutos' : 'toneladas';
      return agregado(5457, '214|215', '-10', onde(l), '782[' + k.id + ']').then(function (r) {
        var p = serie(r), v = serie(r, 1, null, 1000), u = ultimo(p, 'produção de ' + k.nome, l), w = v[v.length - 1];
        return { skill: 'agricultura', titulo: 'Produção de ' + k.nome + ': ' + l.rotulo, local: l, unidade: un, pontos: p,
          texto: l.rotulo + ' produziu ' + formatar(u.valor, un) + ' de ' + k.nome + ' em ' + u.rotulo + (w ? ', com valor de ' + formatar(w.valor, 'R$') : '') + '.',
          nota: 'Produção das lavouras no ano. O valor é nominal, sem descontar a inflação.', fonte: fonte(5457, 'Produção Agrícola Municipal') };
      });
    });
  }
  function agriculturaRanking(nome) {
    return Promise.all([produto(nome), estados()]).then(function (x) {
      var k = x[0], un = k.frutos ? 'mil frutos' : 'toneladas', E = {}; x[1].forEach(function (e) { E[e.id] = e; });
      return agregado(5457, 214, '-1', 'N3[all]', '782[' + k.id + ']').then(function (r) {
        var ano, it = r[0].resultados[0].series.map(function (s) { ano = Object.keys(s.serie)[0]; return { nome: E[s.localidade.id].nome, local: E[s.localidade.id], valor: numero(s.serie[ano]) }; }).filter(function (i) { return i.valor > 0; }).sort(function (a, b) { return b.valor - a.valor; });
        if (!it.length) throw falha('O IBGE não publicou a produção de ' + k.nome + ' por estado.');
        return { skill: 'agricultura', lista: true, titulo: 'Maiores produtores de ' + k.nome, unidade: un, periodo: ano, total: it.length, itens: it, texto: it[0].nome + ' é o maior produtor: ' + formatar(it[0].valor, un) + ' em ' + ano + '.', nota: 'Produção das lavouras no ano.', fonte: fonte(5457, 'Produção Agrícola Municipal') };
      });
    });
  }

  // ---------- Pergunta em português -> skill ----------
  function lugarNaPergunta(pergunta) {
    return Promise.all([estados(), municipios()]).then(function (r) {
      var q = ' ' + norm(pergunta) + ' ', achados = [], livre = q;
      var cidade = / (cidade|municipio) d[eoa] | capital /.test(q);
      r[0].concat(r[1]).map(function (x) { return { x: x, n: ' ' + norm(x.nome) + ' ' }; })
        .filter(function (c) {
          if (q.indexOf(c.n) < 0 || c.n.length < 6) return false;
          return c.n !== ' para ' || /par[áÁ]/i.test(pergunta); // "para" não é "Pará"
        })
        .sort(function (a, b) { return b.n.length - a.n.length || (cidade ? 1 : -1) * (a.x.nivel < b.x.nivel ? 1 : -1); })
        .forEach(function (c) {
          var igual = achados.some(function (a) { return a.n === c.n && a.x.nivel === c.x.nivel; });
          if (igual || livre.indexOf(c.n) > -1) { achados.push(c); if (!igual) livre = livre.replace(c.n, '  '); }
        });
      var sigla = (pergunta.match(/\b[A-Z]{2}\b/g) || []).map(function (s) { return r[0].filter(function (e) { return e.uf === s; })[0]; }).filter(Boolean)[0];
      var est = sigla || achados.filter(function (a) { return a.x.nivel === 'N3'; }).map(function (a) { return a.x; })[0];
      var mun = achados.filter(function (a) { return a.x.nivel === 'N6'; }).map(function (a) { return a.x; });
      // "São Paulo SP": o nome é de cidade e a sigla é do próprio estado.
      if (sigla && !mun.length) mun = r[1].filter(function (m) { return achados.some(function (a) { return norm(m.nome) === norm(a.x.nome); }); });
      if (est) { var no = mun.filter(function (m) { return m.uf === est.uf; }); if (no.length) mun = no; else mun = []; }
      if (mun.length) mun = mun.filter(function (m) { return m.nome === mun[0].nome; });
      if (mun.length > 1) throw falha('Há ' + mun.length + ' municípios chamados ' + mun[0].nome + '. Escolha um deles.', mun);
      return mun[0] || est || null;
    });
  }
  // Todos os lugares citados. "duplo": o nome é de estado e de cidade, e a pergunta não diz qual.
  function lugares(pergunta) {
    return Promise.all([estados(), municipios()]).then(function (r) {
      var E = r[0], M = r[1], q = ' ' + norm(pergunta) + ' ', livre = q, nomes = {}, achados = [], ambiguo = null;
      E.concat(M).forEach(function (x) { var n = norm(x.nome); if (n.length > 3 && q.indexOf(' ' + n + ' ') > -1) (nomes[n] = nomes[n] || []).push(x); });
      Object.keys(nomes).filter(function (n) { return n !== 'para' || /par[áÁ]/i.test(pergunta); }).sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
        var i = livre.indexOf(' ' + n + ' ');
        if (i < 0) return;
        livre = livre.slice(0, i + 1) + n.replace(/./g, '_') + livre.slice(i + 1 + n.length);
        achados.push({ n: n, i: i, op: nomes[n] });
      });
      achados.sort(function (a, b) { return a.i - b.i; });
      var siglas = (pergunta.match(/\b[A-Z]{2}\b/g) || []).filter(function (s) { return E.some(function (e) { return e.uf === s; }); });
      var ufs = siglas.concat(achados.filter(function (a) { return a.op[0].nivel === 'N3'; }).map(function (a) { return a.op[0].uf; }));
      var compara = /\b(compar\w*|versus|vs|diferenca|entre)\b/.test(q), usadas = {}, duplo = false;
      var soCidade = /\b(cidade|cidades|municipio|municipios|capital)\b/.test(q), soEstado = /\bestados?\b/.test(q);
      var temCidade = achados.some(function (a) { return a.op.every(function (x) { return x.nivel === 'N6'; }); }), temEstado = achados.some(function (a) { return a.op.every(function (x) { return x.nivel === 'N3'; }); });
      var lista = [];
      achados.forEach(function (a) {
        var est = a.op.filter(function (x) { return x.nivel === 'N3'; })[0], cid = a.op.filter(function (x) { return x.nivel === 'N6'; });
        if (est && cid.length) {
          var propria = cid.filter(function (c) { return c.uf === est.uf; })[0], depois = livre.slice(a.i + a.n.length + 1).match(/^ ([a-z]{2}) /);
          if (!propria || soEstado) return lista.push(est);
          if (soCidade || (depois && depois[1].toUpperCase() === est.uf) || (temCidade && !temEstado)) { usadas[est.uf] = 1; return lista.push(propria); }
          if (achados.length === 1) { duplo = true; lista.push(est, propria); } else lista.push(est);
          return;
        }
        if (est) return lista.push(est);
        if (cid.length > 1) { var no = cid.filter(function (c) { return ufs.indexOf(c.uf) > -1; }); if (no.length === 1) cid = no; else { ambiguo = ambiguo || cid; return; } }
        usadas[cid[0].uf] = 1; lista.push(cid[0]);
      });
      // "Feira de Santana na Bahia": o estado só localiza a cidade.
      if (!compara) lista = lista.filter(function (x) { return duplo || x.nivel !== 'N3' || !usadas[x.uf]; });
      siglas.forEach(function (s) { if (!usadas[s] && !lista.some(function (x) { return x.uf === s; })) lista.push(E.filter(function (e) { return e.uf === s; })[0]); });
      if (/\bbrasil\b|\bpais\b|\bmedia nacional\b/.test(q) && (compara || !lista.length)) lista.push(BRASIL);
      return { lista: lista, duplo: duplo, ambiguo: ambiguo };
    });
  }
  function intencao(pergunta) {
    var q = norm(pergunta);
    var tem = function (re) { return re.test(q); };
    if (tem(/\bnomes?\b|\bcham(a|am|ad[oa]s?)\b/)) return 'nomes';
    if (tem(/noticia|novidade/)) return 'noticias';
    if (tem(/\btabelas?\b/)) return 'tabelas';
    if (tem(/\b(maior|menor)(es)?\b|\branking\b|\bmais (populos|ric|pobre)|\bmenos populos/)) return 'ranking';
    if (tem(/quant[oa]s (municipio|cidade|estado)|quais (sao )?(os |as )?(municipio|cidade|estado)|\bcodigo\b|\b(onde|estado) fica\b/)) return 'localidades';
    if (tem(/\bpib\b|economia|produto interno|riqueza/)) return 'pib';
    if (tem(/inflacao|\bipca\b|\bprecos?\b|custo de vida/)) return 'inflacao';
    if (tem(/desempreg|desocupa|\bemprego/)) return 'desemprego';
    if (tem(/densidade|\barea\b|tamanho|extensao|territorio|quilometro/)) return 'censo';
    if (tem(/popula|habitante|pessoas|morador|mora(m)?\b|gente/)) return 'populacao';
    return null;
  }
  function perguntar(pergunta, local) {
    var i = intencao(pergunta), q = norm(pergunta);
    if (i === 'inflacao') return inflacao();
    if (i === 'nomes') {
      var m = q.match(/\b(?:cham(?:a|am|ad[oa]s?)|nomes?)\s+(?:(?:de|do|da|se|e)\s+)*([a-z]{2,})/);
      if (!m) return Promise.reject(falha('Qual nome? Escreva, por exemplo: quantas pessoas se chamam Helena?'));
      var resto = pergunta.replace(new RegExp(m[1], 'i'), ' ');
      return (local ? Promise.resolve(local) : lugarNaPergunta(resto)).then(function (l) { return nomes(m[1], l); });
    }
    if (i === 'noticias' || i === 'tabelas') {
      var t = q.replace(/\b(quais|qual|sao|as|os|ha|tem|ultimas?|noticias?|novidades?|tabelas?|sobre|do|da|de|dos|das|o|a|ibge|mostre|busque|com)\b/g, ' ').replace(/\s+/g, ' ').trim();
      return i === 'noticias' ? noticias(t) : tabelas(t);
    }
    return (local ? Promise.resolve(local) : lugarNaPergunta(pergunta)).then(function (l) {
      if (i === 'ranking') {
        var met = /\bpib\b|econom|\bric/.test(q) ? 'pib' : /desemp|desocup/.test(q) ? 'desemprego' : 'populacao';
        return ranking(met, { local: l, municipios: /cidade|municipio/.test(q), menores: /\bmenor|\bmenos/.test(q), limite: 10 });
      }
      if (i) return { localidades: localidades, pib: pib, desemprego: desemprego, censo: censo, populacao: populacao }[i](l);
      if (l) return populacao(l);
      throw falha('Não entendi a pergunta. Pergunte sobre população, área, PIB, desemprego, inflação, nomes, municípios, notícias ou tabelas.');
    });
  }

  function malha() { return get('v4/malhas/paises/BR?formato=application/vnd.geo+json&intrarregiao=UF&qualidade=minima'); }

  return { BRASIL: BRASIL, norm: norm, numero: numero, formatar: formatar, rotuloPeriodo: rotuloPeriodo, estados: estados, municipios: municipios, lugar: lugar, sugerir: sugerir,
    populacao: populacao, censo: censo, pib: pib, inflacao: inflacao, desemprego: desemprego, agricultura: agricultura, agriculturaRanking: agriculturaRanking, ranking: ranking, localidades: localidades, nomes: nomes, noticias: noticias,
    tabelas: tabelas, metadados: metadados, agregado: agregado, lugares: lugares, observar: function (fn) { observador = fn; }, intencao: intencao, perguntar: perguntar, malha: malha };
})();
if (typeof module !== 'undefined') module.exports = IBGE;
