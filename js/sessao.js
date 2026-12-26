// Memória da visita: perguntas, passos e tokens. Fica só nesta aba do navegador e nunca inclui a chave.
var Sessao = (function () {
  var G = 'bela-sessao', MAX = 25, L = [];
  try { L = JSON.parse(sessionStorage.getItem(G) || '[]'); } catch (e) { L = []; }
  function salvar() { try { sessionStorage.setItem(G, JSON.stringify(L.slice(-MAX))); } catch (e) { L.slice(0, -5).forEach(function (r) { delete r.painelDados; }); try { sessionStorage.setItem(G, JSON.stringify(L.slice(-MAX))); } catch (x) { /* sem espaço: vale até sair da página */ } } }
  return { lista: function () { return L; }, novo: function (r) { r.n = L.length ? L[L.length - 1].n + 1 : 1; L.push(r); return r; }, salvar: salvar, limpar: function () { L = []; salvar(); },
    seg: function (ms) { return (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' s'; }, num: function (n) { return Math.round(n).toLocaleString('pt-BR'); },
    el: function (t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; } };
})();
