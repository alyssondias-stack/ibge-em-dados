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


  // O Planejador lê a base de conhecimento e devolve a escolha em JSON.
  var ESQUEMA = { type: 'OBJECT', required: ['agente', 'skills', 'motivo'], properties: {
    agente: { type: 'STRING', enum: Object.keys(Conhecimento.AGENTES).concat('nenhum') }, skills: { type: 'ARRAY', items: { type: 'STRING', enum: Conhecimento.NOMES } }, motivo: { type: 'STRING' },
    lugares: { type: 'ARRAY', items: { type: 'STRING' } }, conceito: { type: 'BOOLEAN' }, produto: { type: 'STRING' }, nome: { type: 'STRING' }, assunto: { type: 'STRING' }, medida: { type: 'STRING', enum: ['populacao', 'pib', 'desemprego'] } } };
  function planejar(pergunta, anterior, sinal, completo) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 6000), ir = function () { c.abort(); }, m = MODELOS[0], t0 = performance.now();
    if (sinal) sinal.addEventListener('abort', ir);
    var corpo = { systemInstruction: { parts: [{ text: Conhecimento.promptPlanejador(completo) }] }, contents: [{ role: 'user', parts: [{ text: (anterior ? 'ANTERIOR: ' + anterior.pergunta + ' (skills: ' + anterior.skills.join(', ') + ')\n' : '') + 'PERGUNTA: ' + pergunta }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: ESQUEMA } };
    if (!semNivel[m]) corpo.generationConfig.thinkingConfig = { thinkingLevel: 'low' };
    return pedir(m + ':generateContent', corpo, c.signal).then(function (r) { return r.json(); }).then(function (j) {
      var p = JSON.parse(((j.candidates[0].content || {}).parts || []).filter(function (x) { return x.text && !x.thought; }).map(function (x) { return x.text; }).join('')), u = j.usageMetadata || {};
      p.skills = (p.skills || []).filter(function (s, i, l) { return Conhecimento.SKILLS[s] && l.indexOf(s) === i; }).slice(0, 4);
      // O agente é sempre o dono da skill, mesmo que a IA escreva outro.
      p.agentes = p.skills.map(function (s) { return Conhecimento.SKILLS[s].agente; }).filter(function (a, i, l) { return l.indexOf(a) === i; });
      p.modelo = m; p.ms = Math.round(performance.now() - t0); p.tokens = { entrada: u.promptTokenCount || 0, saida: u.candidatesTokenCount || 0, raciocinio: u.thoughtsTokenCount || 0 };
      return p;
    }).catch(function (e) { if (e.status === 400 && /thinking/i.test(e.message) && !semNivel[m]) { semNivel[m] = 1; return planejar(pergunta, anterior, sinal, completo); } throw e; })
      .finally(function () { clearTimeout(t); if (sinal) sinal.removeEventListener('abort', ir); });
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
  return { temChave: function () { return !!chave; }, definir: definir, gerar: gerar, planejar: planejar, contar: contar, explicar: explicar,
    modelo: function () { return MODELOS[bom]; }, proximo: function () { if (bom + 1 >= MODELOS.length) return false; bom++; return true; } };
})();
