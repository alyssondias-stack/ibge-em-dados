---
name: ibge-localidades
description: Lista os municípios de um estado e informa código do IBGE, estado e região de um município. Use para quantos ou quais municípios existem, onde fica uma cidade ou qual é o código dela.
---

# ibge-localidades

Na raiz do projeto, rode:

```
node scripts/ibge.mjs localidades "Minas Gerais"
node scripts/ibge.mjs localidades "Campinas"
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Informe o total e o código. Para listas longas, mostre só o que foi pedido.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
