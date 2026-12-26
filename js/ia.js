// Conversa com o Gemini: chave, chamadas, Planejador e contagem de tokens.
var IA = (function () {
  var API = 'https://generativelanguage.googleapis.com/v1beta/models/';
  var MODELOS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.6-flash'], ESPERA = 9000, bom = 0, semNivel = {};
  var GUARDA = 'ibge-chat-chave', chave = '';
  // A chave fica salva neste navegador, para não ser pedida de novo a cada aba.
  function salvar(v) { try { if (v) localStorage.setItem(GUARDA, v); else localStorage.removeItem(GUARDA); sessionStorage.removeItem(GUARDA); return true; } catch (e) { return false; } }
  try { chave = localStorage.getItem(GUARDA) || sessionStorage.getItem(GUARDA) || ''; if (chave) salvar(chave); } catch (e) { /* sem armazenamento: a chave vale até sair da página */ }
  function definir(v) { chave = v; return salvar(v); }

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


  var DETALHES = { motivo: { type: 'STRING' }, lugares: { type: 'ARRAY', items: { type: 'STRING' } }, conceito: { type: 'BOOLEAN' }, produto: { type: 'STRING' }, nome: { type: 'STRING' }, assunto: { type: 'STRING' }, medida: { type: 'STRING', enum: ['populacao', 'pib', 'desemprego'] } };
  function lista(l) { return { type: 'ARRAY', items: { type: 'STRING', enum: l } }; }
  // Chamada curta que devolve uma escolha em JSON. Pede o menor raciocínio que o modelo aceitar.
  var NIVEIS = ['minimal', 'low', null], nivel = 0;
  function escolher(sistema, texto, props, obrig, sinal) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 6000), ir = function () { c.abort(); }, m = MODELOS[0], t0 = performance.now();
    if (sinal) sinal.addEventListener('abort', ir);
    var g = { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: props, required: obrig } }; if (NIVEIS[nivel]) g.thinkingConfig = { thinkingLevel: NIVEIS[nivel] };
    return pedir(m + ':generateContent', { systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: 'user', parts: [{ text: texto }] }], generationConfig: g }, c.signal).then(function (r) { return r.json(); }).then(function (j) {
      var p = JSON.parse(((j.candidates[0].content || {}).parts || []).filter(function (x) { return x.text && !x.thought; }).map(function (x) { return x.text; }).join('')), u = j.usageMetadata || {};
      p.modelo = m; p.ms = Math.round(performance.now() - t0); p.tokens = { entrada: u.promptTokenCount || 0, saida: u.candidatesTokenCount || 0, raciocinio: u.thoughtsTokenCount || 0 };
      return p;
    }).catch(function (e) { if (e.status === 400 && /thinking/i.test(e.message) && nivel < NIVEIS.length - 1) { nivel++; return escolher(sistema, texto, props, obrig, sinal); } throw e; })
      .finally(function () { clearTimeout(t); if (sinal) sinal.removeEventListener('abort', ir); });
  }
  function fala(pergunta, anterior) { return (anterior ? 'ANTERIOR: ' + anterior.pergunta + '\n' : '') + 'PERGUNTA: ' + pergunta; }
  function validas(l, ok) { return (l || []).filter(function (x, i, t) { return ok(x) && t.indexOf(x) === i; }).slice(0, 4); }
  function donos(skills) { return validas(skills.map(function (s) { return Conhecimento.SKILLS[s].agente; }), Boolean); }
  // 1. O Planejador vê só os agentes.
  function planejar(pergunta, anterior, sinal) {
    return escolher(Conhecimento.promptPlanejador(), fala(pergunta, anterior), Object.assign({ agentes: lista(Object.keys(Conhecimento.AGENTES)) }, DETALHES), ['agentes', 'motivo'], sinal).then(function (p) { p.agentes = validas(p.agentes, function (a) { return Conhecimento.AGENTES[a]; }); return p; });
  }
  // 2. O agente vê só as skills dele. Primeiro tenta sem IA; só pergunta à IA se ficar em dúvida.
  function escolherSkills(p, regra, pergunta, anterior, sinal) {
    var fora = regra.indexOf('ibge-ranking') > -1 ? ['ibge-ranking'] : regra;
    return Promise.all(p.agentes.map(function (a) {
      var minhas = Conhecimento.doAgente(a), r = fora.filter(function (s) { return minhas.indexOf(s) > -1; });
      if (r.length) return { agente: a, skills: r, como: 'regra' };
      if (minhas.length === 1) return { agente: a, skills: minhas, como: 'unica' };
      return escolher(Conhecimento.promptAgente(a), fala(pergunta, anterior), { skills: lista(minhas), motivo: { type: 'STRING' } }, ['skills', 'motivo'], sinal).then(function (x) { return { agente: a, skills: validas(x.skills, function (s) { return minhas.indexOf(s) > -1; }), como: 'ia', motivo: x.motivo, tokens: x.tokens, ms: x.ms }; });
    })).then(function (l) { p.escolhas = l; p.skills = l.reduce(function (t, x) { return t.concat(x.skills); }, []); return p; });
  }
  // Formato anterior, só para a prova: lê as 11 skills de uma vez.
  function planejarTodas(pergunta, sinal) {
    return escolher(Conhecimento.promptTodas(), fala(pergunta), Object.assign({ skills: lista(Conhecimento.NOMES) }, DETALHES), ['skills', 'motivo'], sinal).then(function (p) { p.skills = validas(p.skills, function (s) { return Conhecimento.SKILLS[s]; }); p.agentes = donos(p.skills); p.escolhas = []; return p; });
  }
  function contar(sistema, contents, funcoes) {
    var m = MODELOS[bom], q = { model: 'models/' + m, systemInstruction: { parts: [{ text: sistema }] }, contents: contents };
    if (funcoes) q.tools = [{ functionDeclarations: funcoes }];
    return pedir(m + ':countTokens', { generateContentRequest: q }).then(function (r) { return r.json(); }).then(function (j) { return j.totalTokens || 0; });
  }
  function explicar(e) {
    if (e.name === 'AbortError') return 'Resposta interrompida.';
    if (e.chave || e.status === 401 || e.status === 403) return 'O Google recusou a chave. Confira se ela foi copiada inteira e se está ativa no Google AI Studio.';
    if (e.status === 429) return 'O limite de uso da sua chave foi atingido. Espere um pouco e tente de novo, ou veja seu limite no Google AI Studio.';
    if (e.status >= 500) return 'O Gemini está instável agora. Tente de novo em instantes.';
    if (e instanceof TypeError) return 'Não foi possível falar com o Gemini. Verifique a internet e tente de novo.';
    return e.message;
  }

  window.addEventListener('storage', function (e) { if (e.key === GUARDA) { chave = e.newValue || ''; window.dispatchEvent(new Event('chave')); } });
  return { temChave: function () { return !!chave; }, definir: definir, gerar: gerar, planejar: planejar, escolherSkills: escolherSkills, planejarTodas: planejarTodas, contar: contar, explicar: explicar,
    modelo: function () { return MODELOS[bom]; }, proximo: function () { if (bom + 1 >= MODELOS.length) return false; bom++; return true; } };
})();
