---
name: ibge-agricultura
description: Consulta quantidade e valor produzidos de uma lavoura, como soja, café, cacau ou milho, no Brasil, em um estado ou município. Use para safra, produção agrícola ou maiores produtores.
---

# ibge-agricultura

Na raiz do projeto, rode:

```
node scripts/ibge.mjs agricultura cacau --local "Bahia"
node scripts/ibge.mjs agricultura soja --ranking
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

É produção no ano, não consumo nem exportação. O valor é nominal. Abacaxi e coco são contados em mil frutos, não em toneladas: não compare com as outras lavouras.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
