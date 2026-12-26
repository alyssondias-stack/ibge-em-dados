// Bela Teste: recebe a pergunta, chama o Planejador, aciona o agente certo e escreve a resposta.
(function () {
  var $ = function (id) { return document.getElementById(id); }, el = Sessao.el, seg = Sessao.seg, num = Sessao.num, MAX_VIAGENS = 6;
  var trocando = false, atual = null, historico = [], rotaAntes = null, cancelar = null;
  function agente(s) { return Conhecimento.SKILLS[s] ? Conhecimento.AGENTES[Conhecimento.SKILLS[s].agente].nome : ''; }
  function agentes(l) { return l.map(agente).filter(function (x, i, t) { return x && t.indexOf(x) === i; }); }
  function etapa(reg, tipo, titulo, detalhe, ms, extra) { var x = Object.assign({ tipo: tipo, titulo: titulo, detalhe: detalhe || '', ms: Math.round(ms || 0) }, extra); reg.etapas.push(x); trilha(reg); return x; }
  // Trilha: mostra ao vivo o que cada etapa registrou no log.
  function trilha(reg) {
    var E = reg ? reg.etapas : [], tem = function (t) { return E.filter(function (e) { return e.tipo === t; }); }, P = {}, falhou = reg && reg.falha;
    var plano = tem('plano')[0], ag = tem('agente')[0], ib = tem('ibge'), novas = ib.filter(function (e) { return !e.cache; }), ia = tem('ia'), fim = reg && reg.fim, tk = reg ? reg.tokens.entrada + reg.tokens.saida + reg.tokens.raciocinio : 0;
    var semPlano = E.some(function (e) { return e.titulo === 'Planejador não respondeu'; });
    P.plano = !reg ? ['', 'escolhe quem busca'] : plano || semPlano ? ['feito', reg.agentes ? (reg.agentes.map(function (a) { return Conhecimento.AGENTES[a].nome.replace('Agente ', ''); }).join(' e ') || 'nenhum agente') : 'usou a regra do site'] : [fim ? '' : 'ativo', 'escolhendo o agente'];
    P.agente = !reg ? ['', 'usa a skill certa'] : ag ? ['feito', reg.skills.join(', ')] : [!fim && (plano || semPlano) ? 'ativo' : '', fim ? 'não foi preciso' : plano ? 'escolhendo a skill' : 'aguardando'];
    P.ibge = !reg ? ['', 'consulta os dados'] : ib.length ? [ag || fim ? 'feito' : 'ativo', novas.length ? novas.length + (novas.length === 1 ? ' consulta' : ' consultas') : 'dados na memória'] : ['', fim || ag ? 'não foi preciso' : 'aguardando'];
    P.resposta = !reg ? ['', 'explica o resultado'] : falhou ? ['falhou', 'não concluída'] : fim ? ['feito', seg(reg.total) + (tk ? ', ' + num(tk) + ' tokens' : '')] : [ag || ia.length ? 'ativo' : '', ag || ia.length ? 'escrevendo' : 'aguardando'];
    Object.keys(P).forEach(function (k) { var li = $('trilha').querySelector('[data-p=' + k + ']'); li.className = P[k][0]; li.lastElementChild.textContent = P[k][1]; });
  }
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

  function consultar(r, reg) {
    var des = r.consultas.filter(function (c) { return c.fn === 'desemprego'; }).length > 1;
    return Promise.all(r.consultas.map(function (c) { if (des && c.fn === 'desemprego') c.args.trimestral = true; return executar(c.fn, c.args, r.serie).catch(function (e) { r.falhou = true; etapa(reg, 'erro', 'Busca sem resultado: ' + c.fn, e.message); return comoErro(e); }); }));
  }

  function responder(texto, tela, sinal) {
    var t0 = performance.now(), reg = Sessao.novo({ pergunta: texto, hora: new Date().toISOString(), etapas: [], skills: [], tokens: { entrada: 0, saida: 0, raciocinio: 0, viagens: 0, plano: 0 } });
    atual = reg; trilha(reg);
    var rota, base, dados = [], primeiro, comIA = IA.temChave(), medir, soDuvida = false;
    try { soDuvida = localStorage.getItem('bela-planejador') === 'duvida'; } catch (e) { /* usa o padrão */ }
    var parar = function () { if (sinal.aborted) throw new DOMException('', 'AbortError'); };
    tela.aviso('O Planejador está escolhendo o agente…');
    return Skills.rotear(texto, rotaAntes).then(function (b) {
      parar(); base = b; reg.regra = b.skills.slice();
      etapa(reg, 'regra', 'Regra do site sugeriu: ' + (b.skills.join(', ') || 'nenhuma skill'), b.motivo.join('; ') + '.', performance.now() - t0);
      // Adianta as consultas enquanto o Planejador pensa. Se ele discordar, elas são descartadas.
      var adiantado = b.ambiguo ? null : consultar(b, reg);
      var certeza = b.skills.length && b.skills.indexOf('ibge-tabelas') < 0 && !b.motivo.some(function (m) { return /continua|mantém/.test(m); });
      if (!comIA || (soDuvida && certeza)) { etapa(reg, 'plano', 'Planejador não foi chamado', comIA ? 'Configuração: usar o Planejador só na dúvida.' : 'Sem a chave da IA, vale a regra do site.'); reg.acordo = null; rota = b; return adiantado; }
      var somar = function (t) { reg.tokens.entrada += t.entrada; reg.tokens.saida += t.saida; reg.tokens.raciocinio += t.raciocinio; reg.tokens.plano += t.entrada; reg.tokens.viagens++; }, ant = rotaAntes && { pergunta: rotaAntes.pergunta };
      return IA.planejar(texto, ant, sinal).then(function (p) {
        parar(); somar(p.tokens); reg.agentes = p.agentes; reg.motivo = p.motivo;
        etapa(reg, 'plano', 'Planejador escolheu: ' + (p.agentes.map(function (a) { return Conhecimento.AGENTES[a].nome; }).join(' e ') || 'nenhum agente'), 'Leu só a lista dos ' + Object.keys(Conhecimento.AGENTES).length + ' agentes, sem abrir as skills.\nMotivo: ' + p.motivo + '\nEntrada: ' + num(p.tokens.entrada) + ' tokens; raciocínio: ' + num(p.tokens.raciocinio) + '; ' + p.modelo, p.ms);
        tela.aviso('O agente está escolhendo a skill…');
        return IA.escolherSkills(p, b.skills, texto, ant, sinal);
      }).then(function (p) {
        parar(); reg.plano = p.skills;
        p.escolhas.forEach(function (x) {
          if (x.tokens) somar(x.tokens); var n = Conhecimento.doAgente(x.agente).length;
          etapa(reg, 'skill', Conhecimento.AGENTES[x.agente].nome + ' escolheu: ' + (x.skills.join(', ') || 'nenhuma skill'), x.como === 'unica' ? 'É a única skill dele. Não gastou tokens.' : x.como === 'regra' ? 'Olhou só as ' + n + ' skills dele e reconheceu o assunto. Não gastou tokens.' : 'Leu só as ' + n + ' skills dele e pediu ajuda da IA.\nMotivo: ' + x.motivo + '\nEntrada: ' + num(x.tokens.entrada) + ' tokens', x.ms);
        });
        reg.acordo = Skills.concordam(p.skills, b.skills);
        if (!reg.acordo) etapa(reg, 'regra', 'Divergência para conferir', 'A regra do site tinha sugerido ' + (b.skills.join(', ') || 'nenhuma skill') + '. Valeu a escolha do Planejador e do agente.');
        if (reg.acordo) { b.conceito = b.conceito || (p.conceito && !b.painel); rota = b; return adiantado; }
        return Skills.rotear(texto, rotaAntes, p).then(function (r) { rota = r; return r.ambiguo ? null : consultar(r, reg); });
      }, function (e) { if (sinal.aborted || e.chave || e.status === 401 || e.status === 403) throw e; reg.acordo = null; etapa(reg, 'erro', 'Planejador não respondeu', (e.name === 'AbortError' ? 'Passou de 6 segundos.' : IA.explicar(e)) + ' Valeu a regra do site.'); rota = b; return adiantado; });
    }).then(function (d) {
      parar(); dados = d || []; rota.pergunta = texto; reg.skills = rota.skills.slice();
      if (rota.ambiguo) return;
      if (rota.skills.length) etapa(reg, 'agente', agentes(rota.skills).join(' e ') + (rota.conceito ? ' orientou a explicação' : ' fez a busca'), 'Skills: ' + rota.skills.join(', ') + (rota.lugares.length ? '\nLugares: ' + rota.lugares.map(function (l) { return l.rotulo; }).join(', ') : ''));
      if (!rota.painel) return;
      var t = performance.now();
      return Painel.resolver(rota.painel).then(function (p) { parar(); reg.painelDados = p; tela.painel(p); etapa(reg, 'painel', 'Painel montado', rota.painel.titulo + ' (' + p.blocos.map(function (x) { return x.tipo; }).join(', ') + ')', performance.now() - t); }).catch(function (e) { if (e.name === 'AbortError') throw e; etapa(reg, 'erro', 'Painel não montado', e.message); rota.painel = null; });
    }).then(function () {
      parar();
      if (rota.ambiguo) return { texto: 'Há ' + rota.ambiguo.length + ' municípios chamados ' + rota.ambiguo[0].nome + '. Qual deles?', opcoes: rota.ambiguo };
      if (!comIA) return { texto: dados.length ? dados.map(function (x) { return x.replace(/ (Valores|Lista):[\s\S]*?(?= \[|$)/, '').replace(/^ERRO: /, '').replace(/ \[(IBGE[^\]]*)\]$/, ' Fonte: $1.').replace(/^(População|PIB|Área|Produção|Desemprego|Inflação|Pessoas|Maior|Menor|Maiores|Municípios|Estados)[^.]*\. /, ''); }).join('\n\n') : 'Para responder a isso eu preciso da IA. Conecte a chave do Gemini abaixo.' };
      var sistema = Skills.instrucao(rota.skills) + '\nHoje: ' + new Date().toLocaleDateString('pt-BR') + '.', D = dados.join('\n');
      var fala = texto + (D ? '\n\nDADOS (IBGE):\n' + D : '') + (rota.duplo ? '\nO nome é de estado e de cidade: informe os dois valores.' : '') + (rota.painel ? '\nPAINEL NA TELA com esses valores: escreva só a conclusão, em uma frase, sem listar números.' : '');
      if (rota.naoAchou && rota.naoAchou.length) fala += '\nLUGAR NÃO ENCONTRADO: ' + rota.naoAchou.join(', ') + '. Avise e diga de que lugar são os dados.';
      var liberadas = rota.skills.slice(), completas = !rota.consultas.length || rota.falhou || rota.incompleto, antes = historico.slice(-6), msgs = antes.concat({ role: 'user', parts: [{ text: fala }] });
      medir = { pergunta: texto, fala: fala, historico: antes, skills: rota.skills.slice(), completas: completas };
      tela.aviso('A Bela Teste está escrevendo…');
      function viagem(i) {
        if (i >= MAX_VIAGENS) throw new Error('A pergunta exigiu consultas demais. Divida em partes menores.');
        var t = performance.now(), f = Skills.funcoes(completas && !rota.conceito ? liberadas : []), m = IA.modelo();
        return IA.gerar(m, sistema, msgs, f, sinal, function (x) { if (!primeiro) primeiro = performance.now() - t0; tela.texto(x); }).then(function (r) {
          var u = r.uso, k = reg.tokens; k.entrada += u.promptTokenCount || 0; k.saida += u.candidatesTokenCount || 0; k.raciocinio += u.thoughtsTokenCount || 0; k.viagens++;
          var fc = r.partes.filter(function (p) { return p.functionCall; });
          etapa(reg, 'ia', fc.length ? 'Bela Teste pediu mais dados' : 'Bela Teste escreveu a resposta', m + '\nEntrada: ' + num(u.promptTokenCount || 0) + ' tokens; resposta: ' + num(u.candidatesTokenCount || 0) + '; raciocínio: ' + num(u.thoughtsTokenCount || 0) + '\nFunções enviadas: ' + f.map(function (x) { return x.name; }).join(', '), performance.now() - t);
          if (!fc.length) { if (!r.texto.trim()) { if (rota.painel) return { texto: '' }; throw new Error('A IA não devolveu resposta. Tente escrever a pergunta de outro jeito.'); } return { texto: r.texto }; }
          msgs.push({ role: 'model', parts: r.partes }); // devolvida intacta: carrega a assinatura de raciocínio
          tela.aviso('Buscando mais dados…');
          return Promise.all(fc.map(function (p) {
            var c = p.functionCall, res = c.name === 'abrir_skill' ? Promise.resolve().then(function () { var ns = ((c.args && c.args.nomes) || []).filter(function (n) { return Skills.LISTA[n]; }); ns.forEach(function (n) { if (liberadas.indexOf(n) < 0) liberadas.push(n); if (reg.skills.indexOf(n) < 0) reg.skills.push(n); }); completas = true; rota.conceito = false; reg.trocou = true; etapa(reg, 'plano', 'Bela Teste abriu outra skill: ' + ns.join(', '), 'A skill escolhida no início não bastou.'); return 'Liberadas. ' + ns.map(function (n) { return Skills.LISTA[n].curto || Skills.LISTA[n].cuidado; }).join(' '); }) : executar(c.name, c.args, true).catch(comoErro);
            return res.then(function (v) { var fr = { name: c.name, response: { resultado: v } }; if (c.id) fr.id = c.id; return { functionResponse: fr }; });
          })).then(function (ps) { parar(); msgs.push({ role: 'user', parts: ps }); return viagem(i + 1); });
        }).catch(function (e) {
          if ([404, 429, 500, 503].indexOf(e.status) > -1 && m === IA.modelo() && msgs.length === antes.length + 1 && IA.proximo()) { etapa(reg, 'erro', 'Modelo indisponível: ' + m, (e.status === 503 ? e.message : 'Erro ' + e.status + '.') + ' Trocando para ' + IA.modelo() + '.', performance.now() - t); return viagem(i); }
          throw e;
        });
      }
      return viagem(0);
    }).then(function (x) {
      reg.fim = true; reg.total = Math.round(performance.now() - t0); reg.primeiro = Math.round(primeiro || reg.total); reg.resposta = x.texto; etapa(reg, 'fim', 'Resposta pronta'); trilha(reg);
      if (x.opcoes) reg.opcoes = x.opcoes; else { rotaAntes = rota; historico.push({ role: 'user', parts: [{ text: texto }] }, { role: 'model', parts: [{ text: x.texto || 'Painel mostrado.' }] }); }
      Sessao.salvar(); if (medir) economizar(reg, medir);
      return reg;
    }, function (e) { reg.fim = true; reg.total = Math.round(performance.now() - t0); reg.falha = IA.explicar(e); etapa(reg, 'erro', e.name === 'AbortError' ? 'Interrompida' : 'Falhou', reg.falha); trilha(reg); Sessao.salvar(); throw e; });
  }
  // Mede a mesma pergunta no formato antigo, com o contador do Google, depois que a resposta já apareceu.
  function economizar(reg, d) {
    var so = d.historico.concat({ role: 'user', parts: [{ text: d.pergunta }] }), com = d.historico.concat({ role: 'user', parts: [{ text: d.fala }] }), dois = d.fala !== d.pergunta, fs = Skills.funcoes(d.completas ? d.skills : []);
    var velho = function (p) { return Promise.all([IA.contar(p, so, Antes.FUNCOES), dois ? IA.contar(p, com, Antes.FUNCOES) : 0]).then(function (x) { return x[0] + x[1]; }); };
    Promise.all([velho(Antes.PROMPT), velho(Antes.LINGUA), IA.contar(Skills.instrucao(d.skills, true), com, fs), IA.contar(Skills.instrucao(d.skills), com, fs)]).then(function (x) {
      var resp = reg.tokens.entrada - reg.tokens.plano; reg.economia = { antes: x[0], lingua: x[1], skill: Math.round(reg.tokens.plano + resp * x[2] / x[3]), agora: reg.tokens.entrada, plano: reg.tokens.plano };
    }).catch(function () { reg.economia = { falhou: true }; }).then(Sessao.salvar);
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

  // ---------- Tela ----------
  function estado() {
    var on = IA.temChave(); $('config').hidden = on && !trocando; $('cancelar-chave').hidden = !(on && trocando); $('trocar').hidden = $('remover').hidden = !on; $('nova').hidden = !Sessao.lista().length;
    $('situacao').textContent = cancelar ? 'trabalhando na resposta' : on ? 'IA conectada' : 'sem chave, só com dados do IBGE'; $('situacao').className = cancelar ? 'ocupada' : on ? 'on' : ''; $('avatar').className = 'avatar' + (cancelar ? ' ocupada' : '');
    $('enviar').className = cancelar ? 'parar' : ''; $('enviar').setAttribute('aria-label', cancelar ? 'Parar resposta' : 'Enviar mensagem');
  }
  function rolar(no) { $('falas').scrollTop = no ? no.offsetTop - 16 : $('falas').scrollHeight; }
  function ajustar() { var q = $('q'); q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 150) + 'px'; }
  function rodape(r, reg) {
    var pe = el('p', 'rodape-ia', (reg.skills.length ? agentes(reg.skills).join(' e ') + ', ' : '') + seg(reg.total) + (reg.tokens.viagens ? ', ' + num(reg.tokens.entrada + reg.tokens.saida + reg.tokens.raciocinio) + ' tokens' : '') + '. ');
    var a = el('a', '', 'Ver os passos'); a.href = 'logs.html#p' + reg.n; pe.append(a); r.append(pe);
    if (!reg.skills.length) return;
    var q = el('p', 'julgar', 'A skill foi a certa? '), sim = el('button', 'link', 'Sim'), nao = el('button', 'link', 'Não');
    [[sim, true], [nao, false]].forEach(function (x) { x[0].type = 'button'; x[0].setAttribute('aria-pressed', reg.certo === x[1]); x[0].onclick = function () { reg.certo = x[1]; Sessao.salvar(); sim.setAttribute('aria-pressed', reg.certo === true); nao.setAttribute('aria-pressed', reg.certo === false); }; });
    q.append(sim, nao); r.append(q);
  }
  function opcoes(r, texto, l) { var o = el('div', 'opts'); l.slice(0, 12).forEach(function (x) { var b = el('button', '', x.rotulo); b.type = 'button'; b.onclick = function () { enviar(texto.replace(/[?.!\s]+$/, '') + ' ' + x.uf + '?'); }; o.append(b); }); r.append(o); }
  function enviar(texto) {
    texto = (texto || '').trim(); if (cancelar || !texto) return;
    $('q').value = ''; ajustar();
    var eu = el('div', 'eu', texto), r = el('div', 'ia'), st = el('p', 'load', 'Pensando…'), px = el('div'), t = el('div', 'texto'); r.append(px, t, st); $('conversa').append(eu, r);
    cancelar = new AbortController(); $('anuncio').textContent = 'A Bela Teste está respondendo.';
    var tela = { aviso: function (m) { st.textContent = m; }, painel: function (p) { Painel.desenhar(px, p); }, texto: function (x) { st.hidden = true; t.replaceChildren(markdown(x)); } };
    var feito = responder(texto, tela, cancelar.signal); estado(); rolar(eu);
    feito.then(function (reg) { st.remove(); t.replaceChildren(markdown(reg.resposta)); $('anuncio').textContent = 'Resposta pronta.'; if (reg.opcoes) opcoes(r, texto, reg.opcoes); else rodape(r, reg); }).catch(function (e) {
      st.hidden = false; r.append(st); st.className = e.name === 'AbortError' ? 'load' : 'err'; st.textContent = IA.explicar(e); $('anuncio').textContent = st.textContent;
      var o = el('div', 'opts'), b = el('button', '', 'Perguntar de novo'); b.type = 'button'; b.onclick = function () { enviar(texto); }; o.append(b);
      if (e.chave || e.status === 401 || e.status === 403) { var k = el('button', '', 'Trocar a chave'); k.type = 'button'; k.onclick = trocar; o.append(k); } r.append(o);
    }).then(function () { cancelar = null; estado(); rolar(eu); });
  }
  // A chave antiga só sai quando a nova for salva ou quando a pessoa pedir para remover.
  function trocar() { trocando = true; estado(); rolar($('config')); $('chave').focus({ preventScroll: true }); }
  // Espaço do chat: na tela larga fica ao lado da página; na estreita, por cima.
  function largo() { return window.matchMedia('(min-width: 1080px)').matches; }
  function mostrar(on, foco) {
    $('chat').hidden = !on; $('abrir').hidden = on; $('abrir').setAttribute('aria-expanded', String(on)); document.body.classList.toggle('com-chat', on);
    try { localStorage.setItem('bela-aberta', on ? '1' : '0'); } catch (e) { /* só lembra se puder */ }
    if (on) { ajustar(); rolar(); } if (foco) (on ? $('q') : $('abrir')).focus({ preventScroll: true });
  }
  $('f-chave').onsubmit = function (e) { e.preventDefault(); var v = $('chave').value.trim(); if (!v) return; IA.definir(v); trocando = false; $('chave').value = ''; estado(); $('q').focus({ preventScroll: true }); };
  $('trocar').onclick = trocar;
  $('cancelar-chave').onclick = function () { trocando = false; $('chave').value = ''; estado(); };
  $('remover').onclick = function () { trocando = false; IA.definir(''); estado(); rolar($('config')); };
  window.addEventListener('chave', estado);
  $('abrir').onclick = function () { mostrar(true, true); };
  $('fechar').onclick = function () { mostrar(false, true); };
  $('ampliar').onclick = function () { var g = document.body.classList.toggle('chat-grande'); this.setAttribute('aria-pressed', g); this.textContent = g ? 'Reduzir' : 'Ampliar'; };
  $('chat').onkeydown = function (e) { if (e.key === 'Escape' && !largo()) mostrar(false, true); };
  $('nova').onclick = function () { if (cancelar) cancelar.abort(); historico = []; rotaAntes = null; Sessao.limpar(); $('conversa').replaceChildren(); cancelar = null; estado(); trilha(null); $('q').focus({ preventScroll: true }); };
  $('ask').onsubmit = function (e) { e.preventDefault(); if (cancelar) cancelar.abort(); else enviar($('q').value); };
  $('q').oninput = ajustar;
  $('q').onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!cancelar) enviar(this.value); } };
  ['Qual a população de Campinas?', 'Compare Campinas, Santos e Ribeirão Preto em população e PIB', 'O desemprego está caindo no Brasil?', 'Quanto a Bahia produz de cacau?'].forEach(function (x) { var b = el('button', '', x); b.type = 'button'; b.onclick = function () { mostrar(true); enviar(x); }; $('examples').append(b); });
  // Ao voltar de outra página, a conversa continua aqui.
  var aberta = largo(); try { if (largo() && localStorage.getItem('bela-aberta') === '0') aberta = false; } catch (e) { /* usa o padrão */ }
  estado(); trilha(Sessao.lista().filter(function (r) { return r.fim; }).pop() || null);
  Sessao.lista().forEach(function (reg) {
    if (!reg.fim) return; var r = el('div', 'ia'); $('conversa').append(el('div', 'eu', reg.pergunta), r);
    if (reg.painelDados) Painel.desenhar(r, reg.painelDados);
    if (reg.falha) { r.append(el('p', 'err', reg.falha)); return; }
    var t = el('div', 'texto'); t.append(markdown(reg.resposta || '')); r.append(t); if (reg.opcoes) opcoes(r, reg.pergunta, reg.opcoes); else rodape(r, reg);
    if (!reg.opcoes) { historico.push({ role: 'user', parts: [{ text: reg.pergunta }] }, { role: 'model', parts: [{ text: reg.resposta || 'Painel mostrado.' }] }); rotaAntes = { pergunta: reg.pergunta, skills: reg.skills, lugares: [], consultas: [] }; }
  });
  if (aberta) mostrar(true); else $('abrir').hidden = false;
  IBGE.municipios().catch(function () { /* será tentado de novo na pergunta */ });
})();
