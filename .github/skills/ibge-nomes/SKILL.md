---
name: ibge-nomes
description: Consulta quantas pessoas têm um primeiro nome, por década de nascimento, no Censo 2010. Use para popularidade ou frequência de nomes.
---

# ibge-nomes

Na raiz do projeto, rode:

```
node scripts/ibge.mjs nomes Helena
node scripts/ibge.mjs nomes Maria --local "Ceará"
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Diga que é do Censo 2010. Ausência de resultado significa nome raro, não que ninguém o tenha.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
