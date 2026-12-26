# Bela Teste: pergunte sobre o Brasil

Consulta aos dados do IBGE de duas formas, com as mesmas buscas por trás:

- **Site:** [Bela Teste](https://alyssondias-stack.github.io/ibge-em-dados/), com mapa de skills, logs e economia de tokens.
- **Agentes para VS Code:** `bela-teste`, `planejador-ibge` e cinco especialistas, com uma skill para cada busca.

Projeto pessoal de estudo, sem vínculo com o IBGE.

## Usar o agente no VS Code

Você precisa do VS Code com GitHub Copilot e do Node.js 18 ou mais novo. Não há nada para instalar e a API não usa chave.

1. Baixe o projeto em **Code > Download ZIP** e extraia.
2. No VS Code, abra a pasta extraída (a que contém `index.html`) e confirme que confia nela.
3. No chat, escolha o agente **bela-teste** e pergunte: "Quais são as 5 maiores cidades de Minas Gerais?"

## Skills

| Skill | Busca |
|---|---|
| `ibge-localidades` | Municípios, estados e códigos |
| `ibge-populacao` | População estimada por ano |
| `ibge-censo` | Área, densidade e contagem do Censo 2022 |
| `ibge-pib` | PIB |
| `ibge-inflacao` | IPCA |
| `ibge-desemprego` | Taxa de desemprego |
| `ibge-agricultura` | Produção de lavouras |
| `ibge-ranking` | Comparação entre lugares |
| `ibge-nomes` | Nomes no Censo 2010 |
| `ibge-noticias` | Notícias do IBGE |
| `ibge-tabelas` | Qualquer tabela do SIDRA |
| `dashboard` | Painel em HTML, com dados do IBGE ou de qualquer outra origem |
| `ibge-logs` | Passo a passo das consultas |
| `economia-tokens` | Skill certa, dados enxutos e LLMLingua-2 |

## Estrutura

- `js/conhecimento.js`: base de conhecimento, agentes e prompt do Planejador. **É a fonte única.**
- `conhecimento/`: a base em texto, gerada por `node scripts/gerar-base.mjs`. `agentes.md` é o que o Planejador lê; cada agente tem o próprio arquivo
- `js/skills.js`: regra que sugere a skill e monta as consultas
- `js/ibge.js`: consultas ao IBGE; `js/painel.js`: painéis
- `js/ia.js`: Gemini e Planejador; `js/bela.js`: conversa da página inicial
- `skills.html`, `logs.html`, `economia.html`: mapa e prova, passos e tokens
- `.github/agents` e `.github/skills`: agentes e skills do VS Code
- `js/antes.js`: formato antigo do chat, só para comparar tokens

## Testes

`node --test`

Ao mudar `js/ibge.js`, `js/painel.js` ou `painel.css`, copie o arquivo para `.github/skills/dashboard/scripts/`. Um teste avisa se as cópias ficarem diferentes.

## Chat com IA

O chat usa o Gemini com a chave de quem está conversando. A chave fica só na aba do navegador e é enviada apenas ao Google. **Nunca coloque uma chave no código:** este repositório é público.

O Planejador lê a lista de agentes e escolhe um. O agente escolhe entre as skills dele. O site consulta o IBGE com ela e entrega os dados prontos à Bela Teste. Os painéis são montados pelo site, sem passar pela IA. Ela pode errar na interpretação.

Sem a chave, a página inicial responde com os dados do IBGE, usando só a regra do site.
