// LLMLingua-2 no navegador: dá uma nota a cada palavra e mantém as mais importantes.
// Modelo: conversão ONNX de microsoft/llmlingua-2-bert-base-multilingual-cased-meetingbank.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const MODELO = 'clarenceorg/llmlingua-2-onnx', REVISAO = '487fa3b1f6412ec331c5bed27c4b5ea50d604b55';
const $ = (id) => document.getElementById(id);
let pronto;
// Números, código, títulos e palavras que invertem o sentido nunca são removidos.
const FORCAR = /\d|[_`#*]|^(não|nunca|jamais|só|somente|apenas|sem|nem|ou|exceto)[.,:;]?$/i;

function carregar() {
  return (pronto ||= (async () => {
    const H = await import(LIB);
    const tok = await H.AutoTokenizer.from_pretrained(MODELO, { revision: REVISAO });
    const mod = await H.AutoModelForTokenClassification.from_pretrained(MODELO, { revision: REVISAO, dtype: 'q8', device: 'wasm' });
    return { H, tok, mod };
  })().catch((e) => { pronto = null; throw e; }));
}
async function comprimir(texto, taxa) {
  const { H, tok, mod } = await carregar();
  const t0 = performance.now();
  const palavras = texto.split('\n').flatMap((l, i) => [...(i ? [{ w: '\n' }] : []), ...l.split(/\s+/).filter(Boolean).map((w) => ({ w }))]);
  const ids = palavras.map((p) => (p.w === '\n' ? [] : tok.encode(p.w, { add_special_tokens: false }).slice(0, 500)));
  const [cls, sep] = tok.encode('');
  for (let i = 0; i < palavras.length;) {
    const seq = [cls], dono = [-1];
    let j = i;
    while (j < palavras.length && seq.length + ids[j].length < 511) { for (const t of ids[j]) { seq.push(t); dono.push(j); } j++; }
    seq.push(sep); dono.push(-1);
    const T = (a) => new H.Tensor('int64', BigInt64Array.from(a, BigInt), [1, a.length]);
    const { logits } = await mod({ input_ids: T(seq), attention_mask: T(seq.map(() => 1)), token_type_ids: T(seq.map(() => 0)) });
    dono.forEach((d, k) => { if (d >= 0) (palavras[d].p ??= []).push(1 / (1 + Math.exp(logits.data[2 * k] - logits.data[2 * k + 1]))); });
    i = j;
  }
  const notas = palavras.filter((p) => p.p).map((p) => (p.nota = p.p.reduce((a, b) => a + b) / p.p.length)).sort((a, b) => b - a);
  const corte = notas[Math.max(0, Math.floor(notas.length * taxa) - 1)];
  const saida = palavras.filter((p) => p.w === '\n' || p.nota >= corte || FORCAR.test(p.w)).map((p) => p.w).join(' ').replace(/ ?\n ?/g, '\n');
  const n = (s) => tok.encode(s, { add_special_tokens: false }).length;
  return { saida, antes: n(texto), depois: n(saida), ms: performance.now() - t0 };
}
$('x').oninput = () => { $('xv').textContent = $('x').value + '%'; };
$('f').onsubmit = async (e) => {
  e.preventDefault();
  const texto = $('t').value.trim();
  if (!texto) return $('t').focus();
  $('b').disabled = true; $('r').hidden = true; $('s').textContent = pronto ? 'Comprimindo…' : 'Baixando o modelo. Pode levar um minuto…';
  try {
    const r = await comprimir(texto, $('x').value / 100);
    $('g').textContent = `${Math.round((1 - r.depois / r.antes) * 100)}% menos tokens: de ${r.antes} para ${r.depois}. Levou ${(r.ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s.`;
    $('o').textContent = r.saida; $('r').hidden = false; $('s').textContent = '';
  } catch (err) { $('s').textContent = 'Não foi possível carregar o modelo. Verifique a internet e tente de novo. (' + err.message + ')'; }
  $('b').disabled = false;
};
export { comprimir };
