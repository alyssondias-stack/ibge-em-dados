# Especificação do painel

```json
{
  "titulo": "obrigatório",
  "resumo": "uma frase",
  "blocos": [],
  "fontes": [{ "nome": "Pesquisa X, 2026", "url": "https://..." }]
}
```

Todo bloco aceita `titulo` e `nota`. Os blocos ficam um abaixo do outro, e as notas aparecem juntas em "Como ler estes dados". O `titulo` só é opcional em `indicadores` e `texto`.

**Unidades com formato próprio:** `R$`, `%`, `p.p.` e `índice`. Qualquer outro texto aparece depois do número. Informe os números inteiros e sem formatação: `1500000`, não `"1,5 mi"`. Percentual de 12% é `12`, não `0.12`.

## Com dados próprios

```json
{ "tipo": "indicadores", "itens": [{ "rotulo": "Vendas", "valor": 1250000, "unidade": "R$", "detalhe": "novembro de 2026" }] }

{ "tipo": "linhas", "titulo": "Vendas por mês", "unidade": "R$", "indice": false,
  "series": [{ "nome": "Loja A", "pontos": [{ "x": "jan/2026", "y": 1000 }, { "x": "fev/2026", "y": null }] }] }

{ "tipo": "barras", "titulo": "Vendas por loja", "unidade": "R$",
  "categorias": ["Loja A", "Loja B"], "series": [{ "nome": "Vendas", "valores": [1000, 800] }] }

{ "tipo": "barras_empilhadas", "titulo": "Vendas por canal", "unidade": "R$",
  "categorias": ["Loja A", "Loja B"], "series": [{ "nome": "Site", "valores": [600, 300] }, { "nome": "Balcão", "valores": [400, 500] }] }

{ "tipo": "dispersao", "titulo": "Preço e procura", "eixoX": "Preço", "unidadeX": "R$", "eixoY": "Pedidos", "unidadeY": "",
  "pontos": [{ "nome": "Produto 1", "x": 20, "y": 130 }] }

{ "tipo": "mapa", "titulo": "Clientes por estado", "unidade": "clientes", "valores": [{ "uf": "SP", "valor": 320 }] }

{ "tipo": "tabela", "titulo": "Resumo", "colunas": [{ "nome": "Loja" }, { "nome": "Vendas", "unidade": "R$" }], "linhas": [["Loja A", 1000]] }

{ "tipo": "texto", "titulo": "Como ler", "texto": "..." }
```

- `barras` com uma série vem do maior para o menor. Para manter a sua ordem (meses, faixas de idade), use `"ordenar": false`.
- `linhas` com `"indice": true` mostra quanto cada série cresceu desde o primeiro ano, em %.
- `linhas`: escreva os `pontos` em ordem. `null` interrompe a linha. Anos sem dado em nenhuma série também.
- `mapa` precisa de internet para carregar o contorno dos estados.

## Com dados do IBGE

Troque os dados por `consultas`. Unidade, período e fonte são preenchidos sozinhos.

```json
{ "tipo": "linhas", "titulo": "Crescimento da população", "indice": true,
  "consultas": [{ "busca": "populacao", "lugar": "Campinas SP" }, { "busca": "populacao", "lugar": "Santos SP" }] }
```

| `busca` | Medida |
|---|---|
| `populacao` | População estimada |
| `populacao_censo`, `area`, `densidade` | Censo 2022 |
| `pib` | PIB nominal |
| `pib_por_habitante` | PIB dividido pela população do mesmo ano (calculado) |
| `inflacao` | IPCA em 12 meses, só Brasil |
| `desemprego` | Brasil ou estado |
| `ranking` | Com `medida`, `lugar`, `municipios`, `menores` e `limite` |

- `linhas`: `populacao`, `pib`, `inflacao` ou `desemprego`.
- `barras`, `tabela` e `indicadores`: uma consulta por lugar e medida, ou um único `ranking`. `barras` aceita uma unidade só.
- `dispersao`: duas medidas para cada lugar.
- `mapa`: uma consulta com `populacao`, `pib` ou `desemprego`.
- `lugar`: `"MG"`, `"Campinas SP"`, `"cidade de São Paulo"`. Vazio é Brasil.
