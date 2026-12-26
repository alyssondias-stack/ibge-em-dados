// Testa as regras com respostas gravadas do IBGE, sem usar a internet.
const test = require('node:test');
const assert = require('node:assert/strict');
const IBGE = require('../js/ibge.js');

const E = [[35, 'SP', 'São Paulo', 'Sudeste'], [15, 'PA', 'Pará', 'Norte'], [43, 'RS', 'Rio Grande do Sul', 'Sul'], [24, 'RN', 'Rio Grande do Norte', 'Nordeste'], [31, 'MG', 'Minas Gerais', 'Sudeste']];
const M = [[3550308, 'São Paulo'], [3509502, 'Campinas'], [4316907, 'Santa Maria'], [2411403, 'Santa Maria'], [1501402, 'Belém'], [3106200, 'Belo Horizonte'], [2408102, 'Natal']];
const un = (id, serie) => ({ resultados: [{ series: [{ localidade: { id }, serie }] }] });
const chamadas = [];
globalThis.fetch = async (url) => {
  const u = url.replace('https://servicodados.ibge.gov.br/api/', '');
  chamadas.push(u);
  let r;
  if (u.startsWith('v1/localidades/estados')) r = E.map(([id, sigla, nome, reg]) => ({ id, sigla, nome, regiao: { nome: reg } }));
  else if (u.startsWith('v1/localidades/municipios')) r = M.map(([id, nome]) => ({ 'municipio-id': id, 'municipio-nome': nome }));
  else if (u.includes('/6579/') && /N[36]\[(all|N3)/.test(u)) r = [{ resultados: [{ series: (u.includes('N6') ? M : E).map(([id], i) => ({ localidade: { id: String(id), nome: 'x' }, serie: { 2026: i === 1 ? '...' : String(100 + i) } })) }] }];
  else if (u.includes('/6579/')) r = [un('1', { 2021: '213317639', 2024: '...', 2026: '214211951' })];
  else if (u.includes('/5938/')) r = [un('1', { 2023: '10943345439' })];
  else if (u.includes('/1737/')) r = [un('1', { 202611: '0.36' }), un('1', { 202611: '4.47' }), un('1', { 202611: '4.82' })];
  else if (u.includes('/4099/') || u.includes('/6381/')) r = [un('1', u.includes('/6381/') ? { 202610: '5.1' } : { 202603: '5.4' })];
  else if (u.includes('nomes/alysson')) r = [{ res: [{ periodo: '1930[', frequencia: 20 }, { periodo: '[1990,2000[', frequencia: 1924 }] }];
  else if (u.includes('nomes/')) r = [];
  else return { ok: false, status: 500 };
  return { ok: true, json: async () => r };
};

test('valores especiais do IBGE', () => {
  assert.equal(IBGE.numero('-'), 0);
  assert.equal(IBGE.numero('...'), null);
  assert.equal(IBGE.numero('X'), null);
  assert.equal(IBGE.numero('5.3'), 5.3);
});
test('lugares: estado, cidade, sigla e nomes repetidos', async () => {
  assert.equal((await IBGE.lugar('')).id, 1);
  assert.equal((await IBGE.lugar('mg')).id, 31);
  assert.equal((await IBGE.lugar('sao paulo')).nivel, 'N3');
  assert.equal((await IBGE.lugar('cidade de São Paulo')).id, 3550308);
  assert.equal((await IBGE.lugar('São Paulo/SP')).id, 3550308);
  assert.equal((await IBGE.lugar('Santa Maria (RS)')).id, 4316907);
  await assert.rejects(IBGE.lugar('Santa Maria'), (e) => e.opcoes.length === 2);
  await assert.rejects(IBGE.lugar('Atlantida'), /Não encontrei/);
});
test('população ignora anos sem dado', async () => {
  const r = await IBGE.populacao('');
  assert.deepEqual(r.pontos.map((p) => p.periodo), ['2021', '2026']);
  assert.match(r.texto, /214\.211\.951 habitantes/);
});
test('PIB converte de mil reais para reais', async () => {
  const r = await IBGE.pib('');
  assert.equal(r.pontos[0].valor, 10943345439000);
  assert.match(r.texto, /10,94 trilhões/);
});
test('desemprego de município usa o estado e avisa', async () => {
  const r = await IBGE.desemprego('Campinas');
  assert.equal(r.local.uf, 'SP');
  assert.match(r.nota, /valor é do estado/);
  assert.match(r.texto, /3º tri\. 2026/);
});
test('nomes', async () => {
  const r = await IBGE.nomes('Álysson');
  assert.match(r.texto, /1\.944 pessoas/);
  assert.equal(r.pontos[0].rotulo, 'até 1929');
  await assert.rejects(IBGE.nomes('xqzwk'), /Nomes muito raros/);
});
test('ranking ordena e descarta valores ausentes', async () => {
  const r = await IBGE.ranking('populacao', { local: 'SP' });
  assert.ok(chamadas.some((c) => c.includes('N6[N3[35]]')));
  assert.equal(r.total, M.length - 1);
  assert.ok(r.itens[0].valor > r.itens[1].valor);
});
test('perguntas chegam à skill e ao lugar certos', async () => {
  const casos = [
    ['Qual a população de Campinas?', 'populacao', 3509502],
    ['quantos habitantes tem a cidade de São Paulo', 'populacao', 3550308],
    ['População de São Paulo', 'populacao', 35],
    ['população de São Paulo SP', 'populacao', 3550308],
    ['PIB de São Paulo capital', 'pib', 3550308],
    ['PIB do Pará', 'pib', 15],
    ['Qual o PIB para o Brasil?', 'pib', 1],
    ['População de Santa Maria no Rio Grande do Sul', 'populacao', 4316907],
    ['população de Santa Maria RN', 'populacao', 2411403],
    ['desemprego em Minas Gerais', 'desemprego', 31],
    ['Quantos municípios tem Minas Gerais?', 'localidades', 31],
    ['Quantas pessoas se chamam Alysson?', 'nomes', 1],
    ['como está a inflação?', 'inflacao', 1],
  ];
  for (const [q, skill, id] of casos) {
    const r = await IBGE.perguntar(q);
    assert.equal(r.skill, skill, q);
    assert.equal(r.local.id, id, q);
  }
  assert.equal((await IBGE.perguntar('maiores cidades de Minas Gerais')).skill, 'ranking');
  await assert.rejects(IBGE.perguntar('população de Santa Maria'), (e) => e.opcoes.length === 2);
  await assert.rejects(IBGE.perguntar('bom dia'), /Não entendi/);
});
