const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const raiz = path.join(__dirname, '..');
const skill = path.join(raiz, '.github/skills/dashboard');
const pts = (...v) => v.map(([p, valor]) => ({ periodo: p, rotulo: p, valor }));
const loc = (l) => ({ rotulo: l || 'Brasil', nivel: l ? 'N6' : 'N1' });
const fonte = (nome) => ({ nome, url: 'https://sidra.ibge.gov.br' });
const pedidos = [];
globalThis.IBGE = {
  populacao: async (l) => ({ local: loc(l), pontos: pts(['2020', 100], ['2021', 200], ['2024', 250]), fonte: fonte('Pop'), nota: 'n1' }),
  pib: async (l) => ({ local: loc(l), pontos: pts(['2020', 1000], ['2021', 4000], ['2023', 9000]), fonte: fonte('PIB'), nota: 'n2' }),
  censo: async (l) => ({ local: loc(l), itens: [{ valor: 1, unidade: 'habitantes' }, { valor: 2, unidade: 'km²' }, { valor: 3, unidade: 'hab./km²' }], fonte: fonte('Censo') }),
  desemprego: async (l, op) => { pedidos.push(op); return { local: loc(l), pontos: pts(['202603', 5]), fonte: fonte('PNAD') }; },
  ranking: async (m) => ({ titulo: 'Maior', unidade: 'habitantes', periodo: '2026', fonte: fonte('Pop'), itens: [{ nome: 'São Paulo (estado)', local: { uf: 'SP', nome: 'São Paulo' }, valor: 9 }] }),
};
const P = require('../js/painel.js');
const painel = (...blocos) => ({ titulo: 't', blocos });
const c = (busca, lugar) => ({ busca, lugar });

test('a skill leva cópias idênticas dos arquivos do site', () => {
  for (const [a, b] of [['js/ibge.js', 'ibge.js'], ['js/painel.js', 'painel.js'], ['painel.css', 'painel.css']]) {
    assert.equal(fs.readFileSync(path.join(raiz, a), 'utf8'), fs.readFileSync(path.join(skill, 'scripts', b), 'utf8'), `Copie ${a} para a skill`);
  }
});
test('os exemplos são válidos', () => {
  for (const f of fs.readdirSync(path.join(skill, 'exemplos'))) assert.deepEqual(P.validar(JSON.parse(fs.readFileSync(path.join(skill, 'exemplos', f)))), [], f);
});
test('recusa números em texto, tamanhos diferentes e excesso de séries', () => {
  assert.ok(P.validar(painel({ tipo: 'barras', titulo: 'a', categorias: ['x'], series: [{ nome: 's', valores: ['10'] }] })).length);
  assert.ok(P.validar(painel({ tipo: 'barras', titulo: 'a', categorias: ['x', 'y'], series: [{ nome: 's', valores: [1] }] })).length);
  assert.ok(P.validar(painel({ tipo: 'linhas', titulo: 'a', series: Array(7).fill({ nome: 's', pontos: [{ x: 1, y: 1 }] }) })).length);
  assert.ok(P.validar({}).length && P.validar(null).length);
});
test('barras com lugares e uma medida', async () => {
  const r = (await P.resolver(painel({ tipo: 'barras', titulo: 'a', consultas: [c('populacao', 'A'), c('populacao', 'B')] }))).blocos[0];
  assert.deepEqual(r.categorias, ['A', 'B']);
  assert.deepEqual(r.series[0].valores, [250, 250]);
});
test('recusa misturar unidades no mesmo gráfico', async () => {
  await assert.rejects(P.resolver(painel({ tipo: 'barras', titulo: 'a', consultas: [c('populacao', 'A'), c('pib', 'A')] })), /mistura unidades/);
  await assert.rejects(P.resolver(painel({ tipo: 'linhas', titulo: 'a', consultas: [c('populacao', 'A'), c('pib', 'A')] })), /mistura unidades/);
});
test('PIB por habitante usa o mesmo ano nos dois dados', async () => {
  const r = (await P.resolver(painel({ tipo: 'indicadores', consultas: [c('pib_por_habitante', 'A')] }))).blocos[0];
  assert.equal(r.itens[0].valor, 20);
  assert.equal(r.itens[0].detalhe, '2021');
});
test('desemprego comparado usa a mesma série trimestral', async () => {
  await P.resolver(painel({ tipo: 'linhas', titulo: 'a', consultas: [c('desemprego', ''), c('desemprego', 'SP')] }));
  assert.ok(pedidos.every((o) => o.trimestral === true));
});
test('tabela, dispersão, mapa e fontes sem repetição', async () => {
  const r = await P.resolver(painel({ tipo: 'tabela', titulo: 'a', consultas: [c('populacao', 'A'), c('pib', 'A'), c('populacao', 'B'), c('pib', 'B')] },
    { tipo: 'dispersao', titulo: 'b', consultas: [c('populacao', 'A'), c('pib', 'A')] }, { tipo: 'mapa', titulo: 'm', consultas: [c('populacao')] }));
  assert.deepEqual(r.blocos[0].linhas, [['A', 250, 9000], ['B', 250, 9000]]);
  assert.deepEqual(r.blocos[1].pontos, [{ nome: 'A', x: 250, y: 9000 }]);
  assert.equal(r.blocos[2].valores[0].uf, 'SP');
  assert.deepEqual(r.fontes.map((f) => f.nome), ['Pop', 'PIB']);
});
test('CSV usa vírgula decimal e neutraliza fórmulas', () => {
  const t = P.csv(painel({ tipo: 'tabela', titulo: 'a', colunas: [{ nome: 'x' }, { nome: 'y' }], linhas: [['=1+1', -1.5], ['a;b', null]] }));
  assert.match(t, /'=1\+1;-1,5/);
  assert.match(t, /"a;b";/);
});
test('gera HTML com dados próprios sem permitir código no conteúdo', () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'painel-'));
  const e = path.join(dir, 'e.json'), s = path.join(dir, 'sub', 's.html'), g = path.join(skill, 'scripts/painel.mjs');
  fs.writeFileSync(e, JSON.stringify({ titulo: '</title><script>alert(1)</script>', blocos: [{ tipo: 'texto', texto: '</script><img onerror=x>' }] }));
  execFileSync('node', [g, e, s]);
  const h = fs.readFileSync(s, 'utf8');
  assert.ok(!h.includes('<script>alert') && !h.includes('<img onerror'));
  fs.writeFileSync(e, '{"titulo":"x","blocos":[{"tipo":"pizza"}]}');
  assert.equal(spawnSync('node', [g, e, s]).status, 1);
  fs.writeFileSync(e, 'loja;valor\nA;1.234,50\nB;\n');
  const r = JSON.parse(execFileSync('node', [g, '--csv', e]));
  assert.equal(r.colunas[1].soma, 1234.5);
  assert.equal(r.colunas[1].vazios, 1);
});
