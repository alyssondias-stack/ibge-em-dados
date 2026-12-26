---
name: ibge-noticias
description: Busca notícias e divulgações na Agência IBGE Notícias. Use para novidades, anúncios recentes ou o contexto de um indicador.
---

# ibge-noticias

Na raiz do projeto, rode:

```
node scripts/ibge.mjs noticias "desemprego" --limite 5
node scripts/ibge.mjs noticias
```

A resposta é um JSON. `texto` traz o resumo; `pontos` e `itens`, os valores; `nota`, o cuidado de leitura; `fonte`, o link a citar.

## Como interpretar

Cite título, data e link. Resuma com suas palavras.

## Se der erro

- **Vários lugares com o mesmo nome:** o comando lista as opções. Pergunte qual é e repita com a sigla, por exemplo `"Santa Maria RS"`.
- **Falha de conexão ou erro 500:** tente mais uma vez. Se repetir, avise o usuário e não complete com números de memória.
