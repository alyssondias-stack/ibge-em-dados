---
name: ibge-populacao
description: Consulta a população estimada pelo IBGE, por ano, do Brasil, de um estado ou município. Use para número de habitantes, crescimento ou evolução da população.
---

# ibge-populacao

Na raiz do projeto, rode:

```
node scripts/ibge.mjs populacao "Campinas"
node scripts/ibge.mjs populacao "Santa Maria RS"
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Diga que é estimativa e de qual ano. Não há valor para 2022 e 2023, e as estimativas desde 2024 partem do Censo 2022: não apresente a diferença entre 2021 e 2024 como crescimento ou queda real.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
