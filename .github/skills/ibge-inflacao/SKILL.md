---
name: ibge-inflacao
description: Consulta o IPCA, a inflação oficial do Brasil, no mês, no ano e em 12 meses. Use para inflação, preços ou custo de vida.
---

# ibge-inflacao

Na raiz do projeto, rode:

```
node scripts/ibge.mjs inflacao
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Sempre diga se a taxa é mensal, do ano ou de 12 meses. Não some taxas mensais.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
