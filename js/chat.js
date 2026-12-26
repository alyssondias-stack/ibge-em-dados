(function () {
  var API = 'https://generativelanguage.googleapis.com/v1beta/models/';
  var MODELOS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.6-flash'], ESPERA = 9000, bom = 0, semNivel = {};
  var MAX_VIAGENS = 6, GUARDA = 'ibge-chat-chave';
  var $ = function (id) { return document.getElementById(id); };
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; }
  function seg(ms) { return (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' s'; }
  function num(n) { return Math.round(n).toLocaleString('pt-BR'); }

  // ---------- Registro: tudo que acontece até a resposta ----------
  var registros = [], atual = null;
  function abrirRegistro(p) { atual = { n: registros.length + 1, pergunta: p, hora: new Date().toISOString(), inicio: performance.now(), etapas: [], tokens: { entrada: 0, saida: 0, raciocinio: 0, viagens: 0 } }; registros.push(atual); return atual; }
  function etapa(reg, tipo, titulo, detalhe, ms, extra) { if (!reg) return; var x = Object.assign({ tipo: tipo, titulo: titulo, detalhe: detalhe || '', ms: Math.round(ms || 0), em: Math.round(performance.now() - reg.inicio) }, extra); reg.etapas.push(x); return x; }
  // A lista de municípios fica na memória e é relida em toda pergunta: só entra no log quando é baixada.
  IBGE.observar(function (x) { if (atual && !atual.fim && !(x.cache && (/\/localidades\//.test(x.url) || atual.etapas.some(function (e) { return e.detalhe === x.url; })))) etapa(atual, 'ibge', x.erro ? 'Consulta ao IBGE falhou' : x.cache ? 'IBGE (já estava na memória)' : 'Consulta ao IBGE', x.url + (x.erro ? '\n' + x.erro : ''), x.ms, { status: x.status, cache: !!x.cache }); });

  // ---------- Buscas ----------
  function valores(pontos, un, tudo) { var p = tudo ? pontos : pontos.slice(-2); return p.map(function (x) { return x.rotulo + '=' + (Math.round(x.valor * 100) / 100); }).join('; ') + (un ? ' (' + un + ')' : ''); }
  // Só o necessário para responder, em uma linha por consulta.
  function enxugar(r, tudo) {
    var t = (r.titulo ? r.titulo + '. ' : '') + r.texto;
    if (r.noticias) t = r.itens.map(function (i) { return i.data + ' | ' + i.nome + ' | ' + i.resumo.slice(0, 220) + ' | ' + i.url; }).join('\n');
    else if (r.tabelas) t = r.itens.map(function (i) { return i.id + ': ' + i.nome + ' (' + i.pesquisa + ')'; }).join('\n');
    else if (r.pontos && r.pontos.length > 1) t += ' Valores: ' + valores(r.pontos, r.unidade, tudo || r.barras);
    else if (r.lista) t += ' Lista: ' + r.itens.slice(0, 12).map(function (i) { return i.nome + (i.valor === undefined ? '' : '=' + (Math.round(i.valor * 100) / 100)); }).join('; ') + (r.unidade ? ' (' + r.unidade + ')' : '') + (r.total > 12 ? '. Total: ' + r.total : '');
    else if (r.itens) t += ' ' + r.itens.map(function (i) { return i.nome + '=' + i.valor + ' ' + (i.unidade || ''); }).join('; ');
    return t + (r.noticias ? '' : ' [' + r.fonte.nome + ']');
  }
  function executar(nome, a, tudo) {
    a = a || {};
    var ir = function (p) { return p.then(function (r) { return enxugar(r, tudo); }); };
    var S = {
      populacao: function () { return ir(IBGE.populacao(a.lugar)); }, censo: function () { return ir(IBGE.censo(a.lugar)); }, pib: function () { return ir(IBGE.pib(a.lugar)); },
      pib_por_habitante: function () { return Painel.medir({ busca: 'pib_por_habitante', lugar: a.lugar }).then(function (x) { return 'PIB por habitante, ' + x.nome + ': ' + valores(x.r.pontos, 'R$', tudo) + ' [' + x.r.fonte.nome + ']'; }); },
      inflacao: function () { return ir(IBGE.inflacao()); }, desemprego: function () { return ir(IBGE.desemprego(a.lugar, { trimestral: a.trimestral })); },
      ranking: function () { return ir(IBGE.ranking(a.medida, { local: a.lugar, municipios: a.municipios, menores: a.menores, limite: Math.min(a.limite || 10, 30) })); },
      agricultura: function () { return ir(IBGE.agricultura(a.produto, a.lugar)); }, agricultura_ranking: function () { return ir(IBGE.agriculturaRanking(a.produto)); },
      localidades: function () { return ir(IBGE.localidades(a.lugar)); }, nomes: function () { return ir(IBGE.nomes(a.nome, a.lugar)); },
      noticias: function () { return ir(IBGE.noticias(a.assunto, 5)); }, buscar_tabelas: function () { return ir(IBGE.tabelas(a.assunto, 12)); },
      detalhes_tabela: function () { return IBGE.metadados(a.id).then(function (m) { return m.id + ': ' + m.nome + '\nPeríodos: ' + m.periodicidade.inicio + ' a ' + m.periodicidade.fim + '\nVariáveis: ' + m.variaveis.slice(0, 25).map(function (v) { return v.id + '=' + v.nome + ' (' + v.unidade + ')'; }).join('; ') + '\nClassificações: ' + m.classificacoes.map(function (c) { return c.id + '=' + c.nome + ' [' + c.categorias.map(function (k) { return k.id + '=' + k.nome; }).join('; ') + ']'; }).join('\n'); }).then(function (t) { return t.slice(0, 7000); }); },
      consultar_tabela: function () { return IBGE.lugar(a.lugar).then(function (l) { return IBGE.agregado(Number(a.id), a.variavel, a.periodos || '-6', l.nivel + '[' + l.id + ']', a.classificacao); }).then(function (r) {
        return r.map(function (v) { return v.variavel + ' (' + v.unidade + '): ' + v.resultados.slice(0, 30).map(function (x) { return x.classificacoes.map(function (c) { return Object.values(c.categoria).join('/'); }).join(', ') + ' ' + x.series.map(function (s) { return s.localidade.nome + ' ' + JSON.stringify(s.serie); }).join(' '); }).join(' | '); }).join('\n').slice(0, 9000) + ' [IBGE, SIDRA, tabela ' + a.id + ']'; }); }
    };
    if (!Object.prototype.hasOwnProperty.call(S, nome)) return Promise.reject(new Error('Busca inexistente.'));
    return Promise.resolve().then(S[nome]);
  }
  function comoErro(e) { return 'ERRO: ' + e.message + (e.opcoes && e.opcoes.length ? ' Opções: ' + e.opcoes.slice(0, 10).map(function (o) { return o.nome + (o.uf && o.nivel === 'N6' ? ' ' + o.uf : ''); }).join(', ') : ''); }

  // ---------- Gemini ----------
  var chave = '', historico = [], rotaAntes = null, cancelar = null;
  try { chave = sessionStorage.getItem(GUARDA) || ''; } catch (e) { /* sem armazenamento: a chave vale até fechar a página */ }
  function pedir(caminho, corpo, sinal) {
    return fetch(API + caminho, { method: 'POST', signal: sinal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave }, body: JSON.stringify(corpo) }).then(function (r) {
      if (r.ok) return r;
      return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error((j.error && j.error.message) || 'Erro ' + r.status); e.status = r.status; e.chave = /API key|API_KEY/i.test(JSON.stringify(j)); throw e; });
    });
  }
  // Recebe a resposta aos poucos, para o texto aparecer assim que começa a ser escrito.
  // Se o modelo não começar a responder no prazo, desiste e passa para o próximo.
  function gerar(modelo, sistema, conteudo, funcoes, sinal, aoTexto) {
    var c = new AbortController(), lento = false, repassa = function () { c.abort(); }, t = modelo === MODELOS[MODELOS.length - 1] ? null : setTimeout(function () { lento = true; c.abort(); }, ESPERA);
    sinal.addEventListener('abort', repassa);
    return receber(modelo, sistema, conteudo, funcoes, c.signal, aoTexto, function () { clearTimeout(t); }).catch(function (e) { if (lento && !sinal.aborted) { e = new Error('Demorou mais de ' + ESPERA / 1000 + ' s para começar.'); e.status = 503; } throw e; }).finally(function () { clearTimeout(t); sinal.removeEventListener('abort', repassa); });
  }
  function receber(modelo, sistema, conteudo, funcoes, sinal, aoTexto, comecou) {
    var corpo = { systemInstruction: { parts: [{ text: sistema }] }, contents: conteudo, tools: [{ functionDeclarations: funcoes }] };
    if (!semNivel[modelo]) corpo.generationConfig = { thinkingConfig: { thinkingLevel: 'low' } };
    return pedir(modelo + ':streamGenerateContent?alt=sse', corpo, sinal).then(function (r) {
      var leitor = r.body.getReader(), dec = new TextDecoder(), resto = '', partes = [], uso = {}, texto = '';
      function linha(l) {
        if (l.indexOf('data:') !== 0) return;
        comecou(); var j = JSON.parse(l.slice(5)); if (j.usageMetadata) uso = j.usageMetadata;
        var c = j.candidates && j.candidates[0] && j.candidates[0].content;
        ((c && c.parts) || []).forEach(function (p) { partes.push(p); if (p.text && !p.thought) { texto += p.text; aoTexto(texto); } });
      }
      function ler() { return leitor.read().then(function (x) { resto += x.done ? dec.decode() + '\n' : dec.decode(x.value, { stream: true }); var L = resto.split(/\r?\n/); resto = L.pop(); L.forEach(linha); return x.done ? { partes: partes, uso: uso, texto: texto } : ler(); }); }
      return ler();
    }).catch(function (e) { if (e.status === 400 && /thinking/i.test(e.message) && !semNivel[modelo]) { semNivel[modelo] = 1; return receber(modelo, sistema, conteudo, funcoes, sinal, aoTexto, comecou); } throw e; });
  }

  function responder(texto, tela, sinal) {
    var reg = abrirRegistro(texto), t0 = performance.now(), rota, dados = '', sistema, primeiro;
    var parar = function () { if (sinal.aborted) throw new DOMException('', 'AbortError'); };
    tela.aviso('Escolhendo a busca certa…');
    return Skills.rotear(texto, rotaAntes).then(function (r) {
      parar(); rota = r; reg.skills = r.skills;
      etapa(reg, 'rota', 'Skills escolhidas: ' + (r.skills.join(', ') || 'nenhuma'), r.motivo.join('; ') + '.' + (r.lugares.length ? '\nLugares: ' + r.lugares.map(function (l) { return l.rotulo; }).join(', ') : ''), performance.now() - t0);
      if (r.ambiguo) return;
      var des = r.consultas.filter(function (c) { return c.fn === 'desemprego'; }).length > 1;
      if (r.consultas.length) tela.aviso('Consultando o IBGE…');
      var painel = r.painel ? Painel.resolver(r.painel).then(function (p) { parar(); reg.painel = r.painel.titulo; var t = performance.now(); tela.painel(p); etapa(reg, 'painel', 'Painel montado', r.painel.titulo + ' (' + p.blocos.map(function (b) { return b.tipo; }).join(', ') + ')', performance.now() - t); }).catch(function (e) { if (e.name === 'AbortError') throw e; etapa(reg, 'erro', 'Painel não montado', e.message); r.painel = null; }) : null;
      return Promise.all([Promise.all(r.consultas.map(function (c) { if (des && c.fn === 'desemprego') c.args.trimestral = true; return executar(c.fn, c.args, r.serie).catch(function (e) { r.falhou = true; etapa(reg, 'erro', 'Busca sem resultado: ' + c.fn, e.message); return comoErro(e); }); })), painel]).then(function (x) { dados = x[0].join('\n'); });
    }).then(function () {
      parar();
      if (rota.ambiguo) return { texto: 'Há ' + rota.ambiguo.length + ' municípios chamados ' + rota.ambiguo[0].nome + '. Qual deles?', opcoes: rota.ambiguo };
      sistema = Skills.instrucao(rota.skills) + '\nHoje: ' + new Date().toLocaleDateString('pt-BR') + '.';
      var fala = texto + (dados ? '\n\nDADOS (IBGE):\n' + dados : '') + (rota.duplo ? '\nO nome é de estado e de cidade: informe os dois valores.' : '') + (rota.painel ? '\nPAINEL NA TELA com esses valores: escreva só a conclusão, em uma frase, sem listar números.' : '');
      var liberadas = rota.skills.slice(), completas = !rota.consultas.length || rota.falhou, msgs = historico.slice(-6).concat({ role: 'user', parts: [{ text: fala }] });
      reg.medir = { pergunta: texto, fala: fala, historico: historico.slice(-6), skills: rota.skills.slice(), completas: completas };
      tela.aviso('Escrevendo a resposta…');
      function funcoes() { return completas && !rota.conceito ? Skills.funcoes(liberadas) : Skills.funcoes([]); }
      function viagem(i) {
        if (i >= MAX_VIAGENS) throw new Error('A pergunta exigiu consultas demais. Divida em partes menores.');
        var t = performance.now(), f = funcoes(), m = bom;
        return gerar(MODELOS[m], sistema, msgs, f, sinal, function (x) { if (!primeiro) primeiro = performance.now() - reg.inicio; tela.texto(x); }).then(function (r) {
          var u = r.uso, k = reg.tokens; k.entrada += u.promptTokenCount || 0; k.saida += u.candidatesTokenCount || 0; k.raciocinio += u.thoughtsTokenCount || 0; k.viagens++;
          var fc = r.partes.filter(function (p) { return p.functionCall; });
          etapa(reg, 'ia', fc.length ? 'IA pediu mais dados' : 'IA respondeu', MODELOS[m] + '\nEntrada: ' + num(u.promptTokenCount || 0) + ' tokens; resposta: ' + num(u.candidatesTokenCount || 0) + '; raciocínio: ' + num(u.thoughtsTokenCount || 0) + '\nFunções enviadas: ' + f.map(function (x) { return x.name; }).join(', '), performance.now() - t);
          if (!fc.length) { if (!r.texto.trim()) { if (rota.painel) return { texto: '' }; throw new Error('A IA não devolveu resposta. Tente escrever a pergunta de outro jeito.'); } return { texto: r.texto }; }
          msgs.push({ role: 'model', parts: r.partes }); // devolvida intacta: carrega a assinatura de raciocínio
          tela.aviso('Buscando mais dados…');
          return Promise.all(fc.map(function (p) {
            var c = p.functionCall, res = c.name === 'abrir_skill' ? Promise.resolve().then(function () { var ns = ((c.args && c.args.nomes) || []).filter(function (n) { return Skills.LISTA[n]; }); ns.forEach(function (n) { if (liberadas.indexOf(n) < 0) liberadas.push(n); if (reg.skills.indexOf(n) < 0) reg.skills.push(n); }); completas = true; rota.conceito = false; etapa(reg, 'rota', 'IA abriu outra skill: ' + ns.join(', '), 'A skill escolhida no início não bastou.'); return 'Liberadas. ' + ns.map(function (n) { return Skills.LISTA[n].curto || Skills.LISTA[n].cuidado; }).join(' '); }) : executar(c.name, c.args, true).catch(comoErro);
            return res.then(function (v) { var fr = { name: c.name, response: { resultado: v } }; if (c.id) fr.id = c.id; return { functionResponse: fr }; });
          })).then(function (ps) { parar(); msgs.push({ role: 'user', parts: ps }); return viagem(i + 1); });
        }).catch(function (e) {
          if ([404, 429, 500, 503].indexOf(e.status) > -1 && m === bom && m + 1 < MODELOS.length && msgs.length === historico.slice(-6).length + 1) { etapa(reg, 'erro', 'Modelo indisponível: ' + MODELOS[m], (e.status === 503 ? e.message : 'Erro ' + e.status + '.') + ' Trocando para ' + MODELOS[m + 1] + '.', performance.now() - t); bom = m + 1; return viagem(i); }
          throw e;
        });
      }
      return viagem(0);
    }).then(function (x) {
      reg.fim = true; reg.total = Math.round(performance.now() - reg.inicio); reg.primeiro = Math.round(primeiro || reg.total); reg.resposta = x.texto;
      etapa(reg, 'fim', 'Resposta pronta', '', 0);
      if (!x.opcoes) { rotaAntes = rota; historico.push({ role: 'user', parts: [{ text: texto }] }, { role: 'model', parts: [{ text: x.texto || 'Painel mostrado.' }] }); }
      return Object.assign(x, { reg: reg });
    }, function (e) { reg.fim = true; reg.total = Math.round(performance.now() - reg.inicio); etapa(reg, 'erro', e.name === 'AbortError' ? 'Interrompida' : 'Falhou', explicar(e)); throw e; });
  }
  function explicar(e) {
    if (e.name === 'AbortError') return 'Resposta interrompida.';
    if (e.chave || e.status === 401 || e.status === 403) return 'O Google recusou a chave. Confira se ela foi copiada inteira e se está ativa no Google AI Studio.';
    if (e.status === 429) return 'O limite de uso da sua chave foi atingido. Espere um pouco e tente de novo, ou veja seu limite no Google AI Studio.';
    if (e.status >= 500) return 'O Gemini está instável agora. Tente de novo em instantes.';
    if (e instanceof TypeError) return 'Não foi possível falar com o Gemini. Verifique a internet e tente de novo.';
    return e.message;
  }

  // ---------- Economia: mede a mesma pergunta no formato antigo, com o contador do Google ----------
  function contar(sistema, contents, funcoes) {
    var m = MODELOS[bom], q = { model: 'models/' + m, systemInstruction: { parts: [{ text: sistema }] }, contents: contents, tools: [{ functionDeclarations: funcoes }] };
    return pedir(m + ':countTokens', { generateContentRequest: q }).then(function (r) { return r.json(); }).then(function (j) { return j.totalTokens || 0; });
  }
  function medir(reg) {
    var d = reg.medir; if (!d || !reg.tokens.viagens) return Promise.resolve();
    var so = d.historico.concat({ role: 'user', parts: [{ text: d.pergunta }] }), com = d.historico.concat({ role: 'user', parts: [{ text: d.fala }] }), dois = !!reg.etapas.filter(function (e) { return e.tipo === 'ibge'; }).length;
    var velho = function (p) { return Promise.all([contar(p, so, Antes.FUNCOES), dois ? contar(p, com, Antes.FUNCOES) : 0]).then(function (x) { return x[0] + x[1]; }); };
    return Promise.all([velho(Antes.PROMPT), velho(Antes.LINGUA), contar(Skills.instrucao(d.skills, true), com, Skills.funcoes(d.completas ? d.skills : [])), contar(Skills.instrucao(d.skills), com, Skills.funcoes(d.completas ? d.skills : []))]).then(function (x) {
      reg.economia = { antes: x[0], lingua: x[1], skill: Math.round(reg.tokens.entrada * x[2] / x[3]), agora: reg.tokens.entrada }; delete reg.medir; pintarEconomia();
    }).catch(function () { reg.economia = { falhou: true }; delete reg.medir; pintarEconomia(); });
  }

  // ---------- Texto da resposta: Markdown simples, sem inserir HTML ----------
  function inline(pai, s) {
    var re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|\*(?!\s)([^*]+?)\*/g, i = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > i) pai.append(s.slice(i, m.index));
      if (m[1]) { var b = el('strong'); inline(b, m[1]); pai.append(b); } else if (m[2]) pai.append(el('code', '', m[2]));
      else if (m[3]) { var a = el('a', '', m[3]); a.href = m[4]; a.target = '_blank'; a.rel = 'noopener noreferrer'; pai.append(a); } else pai.append(el('em', '', m[5]));
      i = re.lastIndex;
    }
    if (i < s.length) pai.append(s.slice(i));
  }
  function markdown(txt) {
    var f = document.createDocumentFragment(), L = txt.replace(/\r/g, '').split('\n'), i = 0;
    while (i < L.length) {
      var l = L[i];
      if (!l.trim()) { i++; continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) {
        var t = el('table'), cel = function (x, tag) { var r = el('tr'); x.trim().replace(/^\||\|$/g, '').split('|').forEach(function (c) { var d = el(tag); inline(d, c.trim()); r.append(d); }); return r; };
        t.append(cel(l, 'th')); i += 2; while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) t.append(cel(L[i++], 'td'));
        var w = el('div', 'rolagem'); w.append(t); f.append(w); continue;
      }
      var li = l.match(/^\s*([-*•]|\d+[.)])\s+(.*)/);
      if (li) { var u = el(/\d/.test(li[1]) ? 'ol' : 'ul'), q; while (i < L.length && (q = L[i].match(/^\s*([-*•]|\d+[.)])\s+(.*)/))) { var x = el('li'); inline(x, q[2]); u.append(x); i++; } f.append(u); continue; }
      var h = l.match(/^#{1,4}\s+(.*)/);
      if (h) { var hh = el('h3'); inline(hh, h[1]); f.append(hh); i++; continue; }
      var p = [l]; i++; while (i < L.length && L[i].trim() && !/^\s*([-*•]|\d+[.)])\s|^#{1,4}\s|^\s*\|/.test(L[i])) p.push(L[i++]);
      var pp = el('p'); inline(pp, p.join(' ')); f.append(pp);
    }
    return f;
  }

  // ---------- Abas ----------
  var ABAS = ['conversa', 'logs', 'economia'];
  function aba(n, foco) {
    ABAS.forEach(function (a) { var on = a === n; $('t-' + a).setAttribute('aria-selected', on); $('t-' + a).tabIndex = on ? 0 : -1; $('p-' + a).hidden = !on; });
    $('f-chat').hidden = n !== 'conversa'; if (n === 'logs') pintarLogs(); if (n === 'economia') pintarEconomia(); if (foco) $('t-' + n).focus();
  }
  ABAS.forEach(function (a, i) { $('t-' + a).onclick = function () { aba(a); }; $('t-' + a).onkeydown = function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); aba(ABAS[(i + d + 3) % 3], true); } }; });

  var TIPO = { rota: 'Direcionamento', ibge: 'IBGE', ia: 'IA', painel: 'Painel', erro: 'Atenção', fim: 'Fim' };
  function pintarLogs(abrir) {
    var b = $('lista-logs'); $('baixar-logs').hidden = !registros.length;
    if (!registros.length) { b.replaceChildren(el('p', 'load', 'Faça uma pergunta na aba Conversa. Cada passo até a resposta aparece aqui.')); return; }
    b.replaceChildren.apply(b, registros.slice().reverse().map(function (r, i) {
      var d = el('details', 'log'); d.open = abrir ? r.n === abrir : i === 0; d.id = 'log-' + r.n;
      var s = el('summary'); s.append(el('strong', '', r.pergunta), el('span', '', r.fim ? seg(r.total) + ' no total, ' + num(r.tokens.entrada + r.tokens.saida + r.tokens.raciocinio) + ' tokens, ' + r.tokens.viagens + (r.tokens.viagens === 1 ? ' ida à IA' : ' idas à IA') : 'em andamento')); d.append(s);
      var ol = el('ol');
      r.etapas.forEach(function (e) {
        var li = el('li', 'e-' + e.tipo), cab = el('div', 'e-cab'); cab.append(el('span', 'e-tipo', TIPO[e.tipo]), el('strong', '', e.titulo), el('span', 'e-ms', e.tipo === 'fim' ? '' : e.cache ? 'na hora' : e.ms >= 1000 ? seg(e.ms) : e.ms + ' ms'));
        li.append(cab); if (e.detalhe) li.append(el('p', '', e.detalhe)); ol.append(li);
      });
      d.append(ol); return d;
    }));
  }
  $('baixar-logs').onclick = function () {
    var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(registros.map(function (r) { var c = Object.assign({}, r); delete c.inicio; delete c.medir; return c; }), null, 2)], { type: 'application/json' }));
    a.download = 'logs-ibge.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };
  function barra(rot, v, max, cls) { var d = el('div', 'eco'), t = el('div', 'eco-t'), b = el('div', 'eco-b ' + (cls || '')); b.style.width = Math.max(1, v / max * 100) + '%'; t.append(el('span', '', rot), el('strong', '', num(v) + ' tokens')); d.append(t, b); return d; }
  function pintarEconomia() {
    var b = $('lista-economia'), L = registros.filter(function (r) { return r.economia && !r.economia.falhou; }); if ($('p-economia').hidden) return;
    if (!L.length) { b.replaceChildren(el('p', 'load', registros.some(function (r) { return r.medir && r.fim; }) ? 'Medindo com o contador do Google…' : registros.some(function (r) { return r.economia; }) ? 'O contador do Google não respondeu desta vez. Os tokens usados estão na aba Logs.' : 'Faça uma pergunta na aba Conversa. A comparação aparece aqui logo depois da resposta.')); return; }
    var soma = function (k) { return L.reduce(function (t, r) { return t + r.economia[k]; }, 0); }, A = soma('antes'), G = soma('agora'), w = el('div');
    w.append(el('p', 'big', (G <= A ? num((1 - G / A) * 100) + '% menos' : num((G / A - 1) * 100) + '% mais') + ' tokens de entrada em ' + L.length + (L.length === 1 ? ' pergunta' : ' perguntas') + ': de ' + num(A) + ' para ' + num(G) + '.'));
    w.append(barra('Como era antes', A, Math.max(A, G), 'velho'), barra('Só com LLMLingua-2', soma('lingua'), Math.max(A, G), 'meio'), barra('Skill certa, sem LLMLingua-2', soma('skill'), Math.max(A, G), 'meio'), barra('Agora: skill certa e LLMLingua-2', G, Math.max(A, G)));
    w.append(el('h3', '', 'Por pergunta'));
    var t = el('table'), h = el('tr'); ['Pergunta', 'Antes', 'Agora', 'Economia', 'Tempo'].forEach(function (x) { h.append(el('th', '', x)); }); t.append(h);
    L.slice().reverse().forEach(function (r) { var tr = el('tr'); [r.pergunta, num(r.economia.antes), num(r.economia.agora), num((1 - r.economia.agora / r.economia.antes) * 100) + '%', seg(r.total)].forEach(function (x) { tr.append(el('td', '', x)); }); t.append(tr); });
    var rl = el('div', 'rolagem'); rl.append(t); w.append(rl); b.replaceChildren(w);
  }

  // ---------- Tela ----------
  function estado() {
    $('config').hidden = !!chave; $('esquecer').hidden = !chave; $('campo').disabled = !chave; $('enviar').disabled = !chave;
    $('campo').placeholder = chave ? 'Pergunte sobre o Brasil' : 'Informe a chave para começar'; $('sugestoes').hidden = !chave || $('conversa').childElementCount > 0;
  }
  function enviar(texto) {
    if (!chave || cancelar || !texto.trim()) return;
    texto = texto.trim(); $('campo').value = ''; ajustar(); $('sugestoes').hidden = true;
    var eu = el('div', 'eu', texto), r = el('div', 'ia'), st = el('p', 'load', 'Pensando…'), px = el('div'), t = el('div', 'texto'); r.append(px, t, st); $('conversa').append(eu, r); eu.scrollIntoView({ block: 'start' });
    cancelar = new AbortController(); $('enviar').textContent = 'Parar'; $('anuncio').textContent = 'A IA está respondendo.';
    var tela = { aviso: function (m) { st.textContent = m; }, painel: function (p) { Painel.desenhar(px, p); }, texto: function (x) { st.hidden = true; t.replaceChildren(markdown(x)); } };
    responder(texto, tela, cancelar.signal).then(function (x) {
      st.remove(); t.replaceChildren(markdown(x.texto)); $('anuncio').textContent = 'Resposta pronta.';
      if (x.opcoes) { var o = el('div', 'opts'); x.opcoes.slice(0, 12).forEach(function (l) { var b = el('button', '', l.rotulo); b.type = 'button'; b.onclick = function () { enviar(texto.replace(/[?.!\s]+$/, '') + ' ' + l.uf + '?'); }; o.append(b); }); r.append(o); return; }
      var pe = el('p', 'rodape-ia', seg(x.reg.total) + ', ' + num(x.reg.tokens.entrada + x.reg.tokens.saida + x.reg.tokens.raciocinio) + ' tokens. '), v = el('button', 'link', 'Ver os passos'); v.type = 'button'; v.onclick = function () { aba('logs'); pintarLogs(x.reg.n); $('log-' + x.reg.n).scrollIntoView({ block: 'start' }); }; pe.append(v); r.append(pe);
      medir(x.reg);
    }).catch(function (e) {
      st.hidden = false; r.append(st); st.className = e.name === 'AbortError' ? 'load' : 'err'; st.textContent = explicar(e); $('anuncio').textContent = st.textContent;
      var o = el('div', 'opts'), b = el('button', '', 'Perguntar de novo'); b.type = 'button'; b.onclick = function () { enviar(texto); }; o.append(b);
      if (e.chave || e.status === 401 || e.status === 403) { var k = el('button', '', 'Trocar a chave'); k.type = 'button'; k.onclick = esquecer; o.append(k); } r.append(o);
    }).then(function () { cancelar = null; $('enviar').textContent = 'Enviar'; });
  }
  function esquecer() { chave = ''; try { sessionStorage.removeItem(GUARDA); } catch (e) { /* nada guardado */ } aba('conversa'); estado(); $('chave').focus(); }
  function ajustar() { var c = $('campo'); c.style.height = 'auto'; c.style.height = Math.min(c.scrollHeight, 180) + 'px'; }
  $('f-chave').onsubmit = function (e) { e.preventDefault(); var v = $('chave').value.trim(); if (!v) return; chave = v; $('chave').value = ''; try { sessionStorage.setItem(GUARDA, v); } catch (x) { /* vale até fechar a página */ } estado(); $('campo').focus(); };
  $('esquecer').onclick = esquecer;
  $('nova').onclick = function () { if (cancelar) cancelar.abort(); historico = []; rotaAntes = null; $('conversa').replaceChildren(); aba('conversa'); estado(); $('campo').focus(); };
  $('f-chat').onsubmit = function (e) { e.preventDefault(); if (cancelar) cancelar.abort(); else enviar($('campo').value); };
  $('campo').oninput = ajustar;
  $('campo').onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!cancelar) enviar(this.value); } };
  ['Qual a população de Campinas?', 'Compare Campinas, Santos e Ribeirão Preto em população e PIB', 'O desemprego está caindo no Brasil?', 'O que o IPCA mede?'].forEach(function (t) { var b = el('button', 'link', t); b.type = 'button'; b.onclick = function () { enviar(t); }; $('sugestoes').append(b); });
  // Deixa a lista de municípios pronta enquanto a pessoa digita a primeira pergunta.
  IBGE.municipios().catch(function () { /* será tentado de novo na pergunta */ });
  estado(); aba('conversa');
})();
