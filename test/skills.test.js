// Confere se cada pergunta vai para a skill, o lugar e o formato certos.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = [[35, 'SP', 'São Paulo'], [33, 'RJ', 'Rio de Janeiro'], [15, 'PA', 'Pará'], [43, 'RS', 'Rio Grande do Sul'], [24, 'RN', 'Rio Grande do Norte'], [31, 'MG', 'Minas Gerais'], [29, 'BA', 'Bahia'], [26, 'PE', 'Pernambuco'], [41, 'PR', 'Paraná']];
const M = [[3550308, 'São Paulo'], [3304557, 'Rio de Janeiro'], [3509502, 'Campinas'], [3548500, 'Santos'], [3543402, 'Ribeirão Preto'], [4316907, 'Santa Maria'], [2411403, 'Santa Maria'], [1501402, 'Belém'], [2910800, 'Feira de Santana'], [2927408, 'Salvador'], [4106902, 'Curitiba']];
globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => (u.includes('estados') ? E.map(([id, sigla, nome]) => ({ id, sigla, nome, regiao: { nome: 'R' } })) : M.map(([id, nome]) => ({ 'municipio-id': id, 'municipio-nome': nome }))) });
globalThis.IBGE = require('../js/ibge.js');
const S = require('../js/skills.js');
const Painel = require('../js/painel.js');
const P = 'ibge-populacao', G = 'ibge-pib', D = 'ibge-desemprego', I = 'ibge-inflacao', C = 'ibge-censo', R = 'ibge-ranking';

// pergunta, skills, lugares, tem painel
const CASOS = [
  ['Qual a população de Campinas?', [P], ['Campinas (SP)'], false],
  ['Qual a população de são paulo em 2017 para agora em 2026', [P], ['São Paulo (estado)', 'São Paulo (SP)'], false],
  ['população da cidade de São Paulo', [P], ['São Paulo (SP)'], false],
  ['população do estado de São Paulo', [P], ['São Paulo (estado)'], false],
  ['Compare Campinas, Santos e Ribeirão Preto em população e PIB', [G, P], ['Campinas (SP)', 'Santos (SP)', 'Ribeirão Preto (SP)'], true],
  ['Compare São Paulo e Campinas em população', [P], ['São Paulo (SP)', 'Campinas (SP)'], false],
  ['Compare o desemprego de São Paulo e da Bahia', [D], ['São Paulo (estado)', 'Bahia'], false],
  ['Compare PIB e população do Paraná e da Bahia', [G, P], ['Paraná', 'Bahia'], true],
  ['O desemprego está caindo no Brasil?', [D], ['Brasil'], true],
  ['Como está a inflação?', [I], ['Brasil'], false],
  ['evolução da inflação', [I], ['Brasil'], true],
  ['Qual o PIB do Pará?', [G], ['Pará'], false],
  ['Qual o PIB para o Brasil?', [G], ['Brasil'], false],
  ['PIB per capita de Curitiba', [G], ['Curitiba (PR)'], false],
  ['Qual a área da Bahia?', [C], ['Bahia'], false],
  ['densidade demográfica de Santos', [C], ['Santos (SP)'], false],
  ['quantos habitantes tem Feira de Santana na Bahia', [P], ['Feira de Santana (BA)'], false],
  ['população de Santa Maria no Rio Grande do Sul', [P], ['Santa Maria (RS)'], false],
  ['população de Santa Maria RN', [P], ['Santa Maria (RN)'], false],
  ['Quais as maiores cidades de Minas Gerais?', [R, P], ['Minas Gerais'], true],
  ['Qual a maior cidade de Minas Gerais?', [R, P], ['Minas Gerais'], false],
  ['Quais os 5 estados com maior PIB?', [R, G], ['Brasil'], true],
  ['mapa do desemprego por estado', [R, D], ['Brasil'], true],
  ['Quantos municípios tem Minas Gerais?', ['ibge-localidades'], ['Minas Gerais'], false],
  ['Quantas pessoas se chamam Helena?', ['ibge-nomes'], [], false],
  ['notícias sobre desemprego', ['ibge-noticias'], [], false],
  ['tabelas sobre café', ['ibge-tabelas'], [], false],
  ['Quanto a Bahia produz de cacau?', ['ibge-agricultura'], ['Bahia'], false],
  ['Qual estado mais produz soja?', ['ibge-agricultura'], [], false],
  ['evolução da produção de café em Minas Gerais', ['ibge-agricultura'], ['Minas Gerais'], true],
  ['Qual o consumo de café?', ['ibge-tabelas'], [], false],
  ['O que o IPCA mede?', [I], [], false],
  ['Faça um panorama de Curitiba', [P, C, G, D], ['Curitiba (PR)'], true],
  ['gráfico da população de Santos', [P], ['Santos (SP)'], true],
  ['bom dia', [], [], false],
];
for (const [q, skills, lugares, painel] of CASOS) {
  test(q, async () => {
    const r = await S.rotear(q, null);
    assert.deepEqual([...r.skills].sort(), [...skills].sort());
    assert.deepEqual(r.lugares.map((l) => l.rotulo), lugares);
    assert.equal(!!r.painel, painel);
    if (r.painel) assert.deepEqual(Painel.validar(r.painel), []);
  });
}
test('pergunta de conceito não consulta o IBGE', async () => assert.equal((await S.rotear('O que é o PIB?')).consultas.length, 0));
test('nome repetido pede escolha', async () => assert.equal((await S.rotear('população de Santa Maria')).ambiguo.length, 2));
test('continuações mantêm o assunto ou o lugar', async () => {
  const a = await S.rotear('Qual a população de Campinas?');
  const b = await S.rotear('E Santos?', a);
  assert.deepEqual([b.skills, b.lugares[0].nome], [[P], 'Santos']);
  const c = await S.rotear('e o PIB?', b);
  assert.deepEqual([c.skills, c.lugares[0].nome], [[G], 'Santos']);
  const d = await S.rotear('mostra em gráfico', c);
  assert.deepEqual([d.skills, d.lugares[0].nome, d.painel.blocos[0].tipo], [[G], 'Santos', 'linhas']);
});
test('assunto novo não herda a skill da conversa anterior', async () => {
  const a = await S.rotear('Como está a inflação?');
  assert.deepEqual((await S.rotear('Quanto a Bahia produz de cacau?', a)).skills, ['ibge-agricultura']);
  assert.deepEqual((await S.rotear('Quantos leitos de hospital tem a Bahia?', a)).skills, ['ibge-tabelas']);
});
test('o plano do Planejador vale mesmo quando a regra não reconhece o assunto', async () => {
  const d = await S.rotear('Como está a carteira assinada na Bahia?', null, { skills: [D] });
  assert.deepEqual([d.skills, d.consultas[0].fn, d.consultas[0].args.lugar.nome], [[D], 'desemprego', 'Bahia']);
  const n = await S.rotear('Existem muitas Helenas?', null, { skills: ['ibge-nomes'], nome: 'Helena' });
  assert.deepEqual([n.consultas[0].fn, n.consultas[0].args.nome], ['nomes', 'Helena']);
  const x = await S.rotear('e lá?', null, { skills: [P], lugares: ['Atlântida'] });
  assert.deepEqual(x.naoAchou, ['Atlântida']);
  assert.equal((await S.rotear('Compare o emprego de Curitiba, Santos e Salvador', null, { skills: [D] })).consultas.length, 3);
});
test('os exemplos da base chegam à skill certa também pela regra', async () => {
  const C = require('../js/conhecimento.js'); const erros = [];
  for (const n of C.NOMES) for (const q of C.SKILLS[n].exemplos) { const r = await S.rotear(q, null); if (!S.concordam(r.skills, [n])) erros.push(`${q} -> ${r.skills}`); }
  console.log('regra sozinha errou:', erros);
  assert.ok(erros.length <= 6, erros.join('\n'));
});
test('só as funções da skill escolhida vão para a IA', () => {
  assert.deepEqual(S.funcoes([P]).map((f) => f.name), ['populacao', 'abrir_skill']);
  assert.ok(S.instrucao([P]).length < S.instrucao([P], true).length);
  assert.ok(S.instrucao([P]).includes('Nunca use números de memória'));
});
