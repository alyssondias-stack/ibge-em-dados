---
name: ibge-censo
description: Consulta população contada, área em km² e densidade demográfica no Censo 2022. Use para tamanho do território, densidade ou população do Censo.
---

# ibge-censo

Na raiz do projeto, rode:

```
node scripts/ibge.mjs censo "São Paulo SP"
node scripts/ibge.mjs censo "Amazonas"
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Não misture a contagem do Censo 2022 com as estimativas anuais da skill ibge-populacao.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
