#!/usr/bin/env node
// Linha de comando usada pelas skills do agente. Requer Node.js 18+ e nenhuma dependência.
import { createRequire } from 'node:module';
const IBGE = createRequire(import.meta.url)('../js/ibge.js');

const AJUDA = `Uso: node scripts/ibge.mjs COMANDO [valor] [opções]
  localidades [lugar]              municípios de um estado, ou código e estado de um município
  populacao   [lugar]              estimativas anuais
  censo       [lugar]              população, área e densidade no Censo 2022
  pib         [lugar]              PIB dos últimos 10 anos disponíveis
  inflacao                         IPCA do Brasil
  desemprego  [lugar]              Brasil ou estado
  ranking     populacao|pib|desemprego [--local UF] [--municipios] [--menores] [--limite 10]
  nomes       NOME [--local lugar] frequência no Censo 2010
  noticias    [assunto] [--limite 5]
  tabelas     ASSUNTO [--limite 12] procura entre todas as tabelas do SIDRA
  metadados   ID                   variáveis, períodos, níveis e classificações de uma tabela
  tabela      ID --variavel IDs [--local lugar] [--periodos -6] [--classificacao "ID[categoria]"]
  perguntar   "pergunta em português"
Lugar: Brasil (padrão), "MG", "Minas Gerais", "Campinas", "Santa Maria RS" ou "cidade de São Paulo".`;

const op = {}, livres = [];
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) livres.push(args[i]);
  else if (['--municipios', '--menores'].includes(args[i])) op[args[i].slice(2)] = true;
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
};

if (!comando || !Object.hasOwn(COMANDOS, comando)) {
  console.log(AJUDA);
  process.exitCode = comando ? 1 : 0;
} else {
  try {
    console.log(JSON.stringify(await COMANDOS[comando](), null, 1));
  } catch (e) {
    console.error('Erro: ' + e.message);
    if (e.opcoes) console.error(e.opcoes.map((o) => `- ${o.nivel === 'N6' ? `${o.nome} ${o.uf}` : o.nome} (código ${o.id})`).join('\n'));
    process.exitCode = 1;
  }
}
