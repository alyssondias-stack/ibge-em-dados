---
name: dashboard
description: Decide se uma resposta precisa de dashboard e cria um painel HTML com indicadores, gráficos, mapa e tabelas, a partir do IBGE, de CSV, de API ou de números da conversa. Use para comparar itens, mostrar evolução, dar um panorama ou quando pedirem gráfico, painel ou dashboard.
---

# Dashboard

Gera um arquivo HTML único, que abre com dois cliques, com dicas ao passar o mouse, tabela dos dados, botão de CSV e versão para celular e impressão. Serve para qualquer assunto, não só IBGE.

## 1. Decida se precisa

**O padrão é responder em texto.** Um painel que não acrescenta nada atrapalha.

| Faça painel | Responda em texto |
|---|---|
| Três ou mais itens comparados | Um valor único |
| Dois ou mais itens em várias medidas | Dois números comparados em uma medida |
| Evolução ou tendência no tempo | Definição ou explicação |
| Panorama com várias medidas | Sim ou não |
| Distribuição entre estados | Lista curta, código, notícia |
| O usuário pediu | Dado insuficiente ou não comparável |

Na dúvida, responda em texto e ofereça o painel em uma frase.

## 2. Defina a pergunta

Escreva em uma frase o que o painel precisa responder. Cada bloco deve ajudar nessa resposta; se não ajudar, retire. De um a quatro blocos costuma bastar.

## 3. Prepare os dados

- **IBGE:** use `consultas`. O script busca os números; você não os digita.
- **CSV:** rode primeiro `node .github/skills/dashboard/scripts/painel.mjs --csv arquivo.csv`. Veja tipos, vazios e linhas irregulares antes de calcular.
- **Outra API ou banco:** salve a resposta em arquivo e transforme com código.
- **Números da conversa:** use exatamente os informados.

Regras:

- Calcule somas, médias e variações com código, nunca de cabeça.
- Nunca invente, estime ou complete valor. Ausência é `null`, não zero.
- Compare só o que tem a mesma unidade, o mesmo período e a mesma definição. Se não tiver, separe ou explique na `nota`.
- Média de percentuais exige peso. Não some percentuais de bases diferentes.
- Valores em dinheiro ao longo de anos incluem inflação: diga se são nominais.
- Se houver dados pessoais, agregue antes. Não coloque chave ou senha no arquivo.

## 4. Escolha a forma

| Objetivo | `tipo` |
|---|---|
| Valores de destaque (até 4) | `indicadores` |
| Evolução no tempo | `linhas` |
| Comparar itens em uma medida | `barras` |
| Partes de um total, em vários itens | `barras_empilhadas` |
| Relação entre duas medidas | `dispersao` |
| Todos os estados do Brasil | `mapa` |
| Várias medidas com unidades diferentes | `tabela` |
| Contexto indispensável | `texto` |

- Não há pizza, de propósito: `barras` permite comparar melhor.
- Uma unidade por gráfico, nunca dois eixos. Duas medidas diferentes são dois gráficos.
- Tamanhos muito diferentes: compare crescimento com `"indice": true`, ou valores por habitante.
- Até 6 séries e 30 categorias. Além disso, mostre as principais ou use `tabela`.
- Não repita os mesmos dados em dois blocos.

## 5. Escreva a especificação e gere

Salve em `paineis/NOME.json`. O formato completo está em [references/especificacao.md](references/especificacao.md), e há modelos em `exemplos/`.

```
node .github/skills/dashboard/scripts/painel.mjs paineis/NOME.json paineis/NOME.html
```

O script recusa especificação inconsistente e diz o que corrigir. Corrija a causa; não apague um dado só para passar.

- **`titulo`**: o achado ou o tema exato. "Campinas tem a maior economia das três" diz mais que "Análise".
- **`resumo`**: uma frase com a conclusão.
- **`nota`**: o que muda a leitura, como período, base ou dado ausente.
- **`fontes`**: sempre, com link quando houver.

## 6. Confira antes de entregar

1. O comando imprime os dados finais. Compare pelo menos dois valores com a origem.
2. O título e o resumo são confirmados pelos dados?
3. Unidade, período e fonte aparecem?
4. Se tiver navegador disponível, abra o HTML e veja se algo ficou cortado. Se não tiver, diga que não viu o resultado.

## 7. Entregue

Responda à pergunta em uma a três frases, informe o caminho do HTML e a ressalva principal. Não descreva cada gráfico. Não abra nem publique o painel em outro lugar sem o usuário pedir.

## Usar em outro projeto

Copie a pasta `.github/skills/dashboard` inteira. Ela não depende do resto deste projeto.
