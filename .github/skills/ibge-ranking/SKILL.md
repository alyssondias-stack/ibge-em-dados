---
name: ibge-ranking
description: Compara estados ou municípios por população, PIB ou desemprego. Use para maiores, menores, mais populosos, mais ricos ou posição entre lugares.
---

# ibge-ranking

Na raiz do projeto, rode:

```
node scripts/ibge.mjs ranking populacao --local MG --limite 10
node scripts/ibge.mjs ranking pib --municipios --menores
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Use `--municipios` para comparar cidades do país inteiro e `--local UF` para as de um estado. Desemprego compara só estados. PIB alto não significa população rica: não é PIB por pessoa.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
