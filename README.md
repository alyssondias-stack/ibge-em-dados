# Brasil em dados

Consulta aos dados do IBGE de duas formas, com as mesmas buscas por trás:

- **Site:** mapa, indicadores por lugar e perguntas em português.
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
| `ibge-ranking` | Comparação entre lugares |
| `ibge-nomes` | Nomes no Censo 2010 |
| `ibge-noticias` | Notícias do IBGE |
| `ibge-tabelas` | Qualquer tabela do SIDRA |

## Estrutura

- `js/ibge.js`: as buscas, usadas pelo site e pelo agente
- `scripts/ibge.mjs`: linha de comando chamada pelas skills
- `.github/agents` e `.github/skills`: o agente e as skills
- `index.html`, `js/site.js`, `styles.css`: o site

## Testes

`node --test`

No site, a caixa de perguntas reconhece palavras-chave. Ela não usa inteligência artificial; quem usa é o agente do VS Code.
