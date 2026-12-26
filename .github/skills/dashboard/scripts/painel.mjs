#!/usr/bin/env node
// Gera um dashboard em um único arquivo HTML, a partir de uma especificação JSON.
//   node painel.mjs entrada.json saida.html     gera o painel
//   node painel.mjs entrada.json --validar      só confere a especificação
//   node painel.mjs --csv dados.csv             resume um CSV: colunas, tipos, vazios e extremos
// Requer Node.js 18+ e nenhuma dependência. Copie a pasta da skill inteira para usar em outro projeto.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const aqui = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
globalThis.IBGE = require('./ibge.js');
const Painel = require('./painel.js');
const args = process.argv.slice(2);

function lerCsv(texto) {
  texto = texto.replace(/^\uFEFF/, '');
  const cab = texto.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].sort((a, b) => cab.split(b).length - cab.split(a).length)[0];
  const linhas = [];
  let linha = [], campo = '', aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) { if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo.replace(/\r$/, '')); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return { sep, linhas: linhas.filter((l) => l.some((c) => c !== '')) };
}
// Com vírgula decimal na coluna, o ponto é de milhar. Sem ela, o ponto é decimal (e o resumo avisa se houver dúvida).
function numero(s, br) {
  s = s.trim();
  if (br) return /^-?\d{1,3}(\.\d{3})+(,\d+)?$|^-?\d+(,\d+)?$/.test(s) ? Number(s.replace(/\./g, '').replace(',', '.')) : NaN;
  return /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN;
}

try {
  if (args[0] === '--csv' && args[1]) {
    const { sep, linhas } = lerCsv(readFileSync(args[1], 'utf8'));
    const [cab, ...dados] = linhas;
    const colunas = cab.map((nome, i) => {
      const v = dados.map((l) => l[i] ?? '').filter((x) => x.trim() !== '');
      const br = v.some((x) => /,\d+$/.test(x.trim()));
      const n = v.map((x) => numero(x, br));
      const ehNumero = v.length > 0 && n.every(Number.isFinite);
      const ambiguo = ehNumero && !br && v.some((x) => /^-?\d{1,3}\.\d{3}$/.test(x.trim()));
      const distintos = new Set(v);
      return { nome, tipo: ehNumero ? 'número' : 'texto', formato: ehNumero && br ? 'vírgula decimal' : undefined, atencao: ambiguo ? 'Há valores como 1.234: confirme se o ponto é decimal ou de milhar.' : undefined, vazios: dados.length - v.length, distintos: distintos.size,
        ...(ehNumero ? { minimo: n.reduce((a, b) => Math.min(a, b)), maximo: n.reduce((a, b) => Math.max(a, b)), soma: n.reduce((a, b) => a + b, 0) } : { exemplos: [...distintos].slice(0, 5) }) };
    });
    console.log(JSON.stringify({ separador: sep, linhas: dados.length, linhasIrregulares: dados.filter((l) => l.length !== cab.length).length, colunas }, null, 1));
  } else if (args.length === 2) {
    const spec = JSON.parse(readFileSync(args[0], 'utf8').replace(/^\uFEFF/, ''));
    const erros = Painel.validar(spec);
    if (erros.length) throw new Error('a especificação tem problemas:\n- ' + erros.join('\n- '));
    if (args[1] === '--validar') console.log('Especificação válida.');
    else {
      const pronto = await Painel.resolver(spec);
      const ler = (f) => readFileSync(join(aqui, f), 'utf8');
      const js = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
      const seguro = JSON.stringify(pronto).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
      const titulo = String(pronto.titulo).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      const mapa = pronto.blocos.some((b) => b.tipo === 'mapa');
      const saida = resolve(args[1]);
      mkdirSync(dirname(saida), { recursive: true });
      writeFileSync(saida, `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titulo}</title>
<style>body{margin:0;background:#f2f6f5}main{max-width:1160px;margin:0 auto;padding:clamp(.75rem,3vw,2.5rem)}${ler('painel.css')}</style></head>
<body><main id="painel"></main>
${mapa ? `<script>${js(ler('ibge.js'))}</script>\n` : ''}<script>${js(ler('painel.js'))}</script>
<script>Painel.desenhar(document.getElementById('painel'), ${seguro});</script></body></html>
`);
      console.log(`Painel gerado: ${saida}`);
      console.log(JSON.stringify(pronto, null, 1));
    }
  } else {
    console.log('Uso:\n  node painel.mjs entrada.json saida.html\n  node painel.mjs entrada.json --validar\n  node painel.mjs --csv dados.csv');
    process.exitCode = 1;
  }
} catch (e) {
  console.error('Erro: ' + e.message);
  if (e.opcoes) console.error(e.opcoes.map((o) => `- ${o.nome}${o.nivel === 'N6' ? ' ' + o.uf : ''}`).join('\n'));
  process.exitCode = 1;
}
