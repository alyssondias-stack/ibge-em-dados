# Brasil em dados

Consulta aos dados do IBGE de duas formas, com as mesmas buscas por trás:

- **Site:** [mapa e indicadores](https://alyssondias-stack.github.io/ibge-em-dados/) e [chat com IA](https://alyssondias-stack.github.io/ibge-em-dados/chat.html).
- **Agente para VS Code:** o agente `ibge`, com uma skill para cada tipo de busca.

Projeto pessoal de estudo, sem vínculo com o IBGE.

## Usar o agente no VS Code

Você precisa do VS Code com GitHub Copilot e do Node.js 18 ou mais novo. Não há nada para instalar e a API não usa chave.

1. Baixe o projeto em **Code > Download ZIP** e extraia.
2. No VS Code, abra a pasta extraída (a que contém `index.html`) e confirme que confia nela.
3. No chat, escolha o agente **ibge** e pergunte: "Quais são as 5 maiores cidades de Minas Gerais?"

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

- `js/ibge.js`: as buscas, usadas pelo site e pelo agente
- `scripts/ibge.mjs`: linha de comando chamada pelas skills
- `.github/agents` e `.github/skills`: o agente e as skills
- `index.html`, `js/site.js`, `styles.css`: mapa e indicadores
- `chat.html`, `js/chat.js`: chat com IA, logs e economia de tokens
- `js/skills.js`: escolhe as skills certas para cada pergunta
- `compressor.html`: teste do LLMLingua-2 no navegador
- `js/antes.js`: formato antigo do chat, só para comparar tokens
- `js/painel.js`, `painel.css`: motor dos dashboards, com cópia dentro da skill

## Testes

`node --test`

Ao mudar `js/ibge.js`, `js/painel.js` ou `painel.css`, copie o arquivo para `.github/skills/dashboard/scripts/`. Um teste avisa se as cópias ficarem diferentes.

## Chat com IA

O chat usa o Gemini com a chave de quem está conversando. A chave fica só na aba do navegador e é enviada apenas ao Google. **Nunca coloque uma chave no código:** este repositório é público.

O site escolhe a skill, consulta o IBGE e só então chama a IA, com os dados prontos. Os painéis são montados pelo site, sem passar pela IA. Ela pode errar na interpretação.

A caixa de perguntas da página inicial não usa IA: ela reconhece palavras-chave.
