const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const raiz = path.join(__dirname, '..');
const C = require('../js/conhecimento.js');
globalThis.IBGE ??= require('../js/ibge.js');
const S = require('../js/skills.js');
test('toda skill tem agente, instruções no site e pasta no VS Code', () => {
  assert.deepEqual([...C.NOMES].sort(), [...S.NOMES].sort());
  for (const n of C.NOMES) {
    assert.ok(C.AGENTES[C.SKILLS[n].agente], n);
    assert.equal(C.SKILLS[n].exemplos.length, 3, n);
    assert.ok(fs.existsSync(path.join(raiz, '.github/skills', n, 'SKILL.md')), n);
  }
});
test('base e agentes estão atualizados', () => execFileSync('node', [path.join(raiz, 'scripts/gerar-base.mjs'), '--conferir']));
test('o Planejador vê todos os agentes e nenhuma skill', () => {
  const p = C.promptPlanejador();
  Object.keys(C.AGENTES).forEach((a) => assert.ok(p.includes(a)));
  C.NOMES.forEach((n) => assert.ok(!p.includes(n), n));
});
test('cada agente vê só as próprias skills', () => {
  for (const a of Object.keys(C.AGENTES)) for (const n of C.NOMES) assert.equal(C.promptAgente(a).includes('- ' + n + ':'), C.SKILLS[n].agente === a, a + ' ' + n);
});
test('ranking com a medida junto não conta como divergência', () => {
  assert.ok(S.concordam(['ibge-ranking', 'ibge-pib'], ['ibge-ranking']));
  assert.ok(!S.concordam(['ibge-pib'], ['ibge-inflacao']));
});
test('escolher o agente custa menos texto que ler as 11 skills', () => {
  assert.ok(C.promptPlanejador().length < C.promptTodas().length);
  for (const n of C.NOMES) assert.match(C.SKILLS[n].curto, /Use: .+ Não: .+/, n);
});
