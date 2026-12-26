#!/usr/bin/env node
// Linha de comando usada pelas skills do agente. Requer Node.js 18+ e nenhuma dependência.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const IBGE = createRequire(import.meta.url)('../js/ibge.js');

const AJUDA = `Uso: node scripts/ibge.mjs COMANDO [valor] [opções]
  localidades [lugar]              municípios de um estado, ou código e estado de um município
  populacao   [lugar]              estimativas anuais
  censo       [lugar]              população, área e densidade no Censo 2022
  pib         [lugar]              PIB dos últimos 10 anos disponíveis
  inflacao                         IPCA do Brasil
  desemprego  [lugar]              Brasil ou estado
  agricultura PRODUTO [--local lugar] produção de uma lavoura por ano; com --ranking, estados que mais produzem
  ranking     populacao|pib|desemprego [--local UF] [--municipios] [--menores] [--limite 10]
  nomes       NOME [--local lugar] frequência no Censo 2010
  noticias    [assunto] [--limite 5]
  tabelas     ASSUNTO [--limite 12] procura entre todas as tabelas do SIDRA
  metadados   ID                   variáveis, períodos, níveis e classificações de uma tabela
  tabela      ID --variavel IDs [--local lugar] [--periodos -6] [--classificacao "ID[categoria]"]
  perguntar   "pergunta em português"
  rota        "pergunta"             mostra quais skills servem, sem consultar os dados
  logs        [--limite 10]          últimas consultas: comando, endereço, tempo e tamanho
Opção --completo: devolve todos os campos (o padrão é enxuto, para gastar menos tokens).
Lugar: Brasil (padrão), "MG", "Minas Gerais", "Campinas", "Santa Maria RS" ou "cidade de São Paulo".`;

const op = {}, livres = [];
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) livres.push(args[i]);
  else if (['--municipios', '--menores', '--completo', '--ranking'].includes(args[i])) op[args[i].slice(2)] = true;
  else op[args[i].slice(2)] = args[++i];
}
const [comando, ...resto] = livres;
const valor = resto.join(' ');
const limite = op.limite ? Number(op.limite) : undefined;

const COMANDOS = {
  localidades: () => IBGE.localidades(valor),
  populacao: () => IBGE.populacao(valor),
  censo: () => IBGE.censo(valor),
  pib: () => IBGE.pib(valor),
  inflacao: () => IBGE.inflacao(),
  desemprego: () => IBGE.desemprego(valor),
  agricultura: () => (op.ranking ? IBGE.agriculturaRanking(valor) : IBGE.agricultura(valor, op.local)),
  ranking: () => IBGE.ranking(valor || 'populacao', { local: op.local, municipios: op.municipios, menores: op.menores, limite: limite || 10 }),
  nomes: () => IBGE.nomes(valor, op.local),
  noticias: () => IBGE.noticias(valor, limite),
  tabelas: () => IBGE.tabelas(valor, limite),
  metadados: () => IBGE.metadados(valor),
  tabela: async () => {
    if (!valor || !op.variavel) throw new Error('Informe o ID da tabela e --variavel. Veja as opções com: metadados ID');
    const l = await IBGE.lugar(op.local);
    return IBGE.agregado(Number(valor), op.variavel, op.periodos || '-6', `${l.nivel}[${l.id}]`, op.classificacao);
  },
  perguntar: () => IBGE.perguntar(valor),
  rota: async () => { globalThis.IBGE = IBGE; const x = await createRequire(import.meta.url)('../js/skills.js').rotear(valor); return { skills: x.skills, lugares: x.lugares.map((l) => l.rotulo), painel: !!x.painel, motivo: x.motivo.join('; ') }; },
};

const LOG = join(dirname(fileURLToPath(import.meta.url)), '..', 'logs', 'consultas.jsonl');
const chamadas = [];
IBGE.observar((x) => { if (!x.cache) chamadas.push({ url: x.url, status: x.status, ms: x.ms, erro: x.erro }); });
function registrar(inicio, saida, erro) {
  try { mkdirSync(dirname(LOG), { recursive: true }); appendFileSync(LOG, JSON.stringify({ hora: new Date().toISOString(), comando: args.join(' '), ms: Date.now() - inicio, caracteres: saida.length, erro, chamadas }) + '\n'); } catch { /* o log nunca impede a resposta */ }
}
function verLogs() {
  if (!existsSync(LOG)) return 'Nenhuma consulta registrada ainda.';
  return readFileSync(LOG, 'utf8').trim().split('\n').slice(-(limite || 10)).map((l) => {
    const x = JSON.parse(l);
    return `${x.hora}  ${x.comando}\n  total ${x.ms} ms, resposta com ${x.caracteres} caracteres${x.erro ? `, ERRO: ${x.erro}` : ''}\n` + x.chamadas.map((c) => `  - ${c.ms} ms, status ${c.status}: ${c.url}`).join('\n');
  }).join('\n\n');
}
// Tira o que a IA não usa: campos repetidos, listas longas e formatação.
function enxuto(r) {
  if (op.completo || !r || !r.skill) return r;
  const o = { texto: r.texto, unidade: r.unidade, periodo: r.periodo, total: r.total, nota: r.nota, fonte: r.fonte && `${r.fonte.nome} ${r.fonte.url}` };
  if (r.pontos) o.pontos = Object.fromEntries(r.pontos.map((p) => [p.rotulo, Math.round(p.valor * 100) / 100]));
  if (r.itens) o.itens = r.noticias || r.tabelas ? r.itens : r.itens.slice(0, 60).map((i) => (i.valor === undefined ? `${i.nome}: ${i.id}` : `${i.nome}: ${i.valor}${i.unidade ? ' ' + i.unidade : ''}`));
  return o;
}

if (comando === 'logs') console.log(verLogs());
else if (!comando || !Object.hasOwn(COMANDOS, comando)) {
  console.log(AJUDA);
  process.exitCode = comando ? 1 : 0;
} else {
  const inicio = Date.now();
  try {
    const saida = JSON.stringify(enxuto(await COMANDOS[comando]()));
    console.log(saida);
    registrar(inicio, saida);
  } catch (e) {
    registrar(inicio, '', e.message);
    console.error('Erro: ' + e.message);
    if (e.opcoes) console.error(e.opcoes.map((o) => `- ${o.nivel === 'N6' ? `${o.nome} ${o.uf}` : o.nome} (código ${o.id})`).join('\n'));
    process.exitCode = 1;
  }
}
