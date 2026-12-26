---
name: ibge-pib
description: Consulta o PIB do Brasil, de um estado ou município nos últimos anos publicados. Use para economia, riqueza ou produto interno bruto de um lugar.
---

# ibge-pib

Na raiz do projeto, rode:

```
node scripts/ibge.mjs pib "Paraná"
node scripts/ibge.mjs pib "Campinas"
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Os valores já vêm em reais e são nominais: aumento entre anos inclui inflação. Informe o ano, porque há cerca de dois anos de atraso.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
