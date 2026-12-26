---
name: ibge-tabelas
description: Procura e consulta qualquer tabela do SIDRA, com milhares de temas como agricultura, educação, saúde, indústria e renda. Use quando nenhuma outra skill do IBGE cobre o assunto.
---

# ibge-tabelas

Na raiz do projeto, rode:

```
node scripts/ibge.mjs tabelas "abate de animais"
node scripts/ibge.mjs tabelas "rendimento domiciliar"
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Siga esta ordem:

1. Procure o tema com `tabelas` e escolha a tabela pelo nome e pela pesquisa.
2. Veja o que ela oferece: `node scripts/ibge.mjs metadados ID`. Confira variáveis, unidade, períodos e níveis (N1 Brasil, N3 estado, N6 município).
3. Consulte: `node scripts/ibge.mjs tabela ID --variavel ID --local "Goiás" --periodos -4`. Para filtrar, use `--classificacao "ID[categoria]"`.

Aqui os valores vêm crus: `-` é zero; `..`, `...` e `X` significam sem dado, não aplicável ou sigiloso. Confira a unidade, que pode ser "Mil Reais" ou "Mil pessoas".

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
