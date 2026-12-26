---
name: ibge-desemprego
description: Consulta a taxa de desemprego da PNAD Contínua no Brasil ou em um estado. Use para desemprego, desocupação ou mercado de trabalho.
---

# ibge-desemprego

Na raiz do projeto, rode:

```
node scripts/ibge.mjs desemprego "Bahia"
node scripts/ibge.mjs desemprego
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

No Brasil o período é um trimestre móvel; nos estados, um trimestre do ano. Não compare um com o outro. Para município, o resultado é do estado: avise.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
