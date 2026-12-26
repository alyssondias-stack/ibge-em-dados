# Mapa de skills

Arquivo gerado de `js/conhecimento.js`: não edite aqui.

```mermaid
flowchart TD
  U[Pessoa] --> B[Bela Teste]
  B --> P[Planejador]
  P -. lê .-> K[(Base de conhecimento)]
  P --> A0[Agente População]
  A0 --> ibge_populacao[ibge-populacao]
  A0 --> ibge_censo[ibge-censo]
  A0 --> ibge_localidades[ibge-localidades]
  A0 --> ibge_nomes[ibge-nomes]
  P --> A1[Agente Economia]
  A1 --> ibge_pib[ibge-pib]
  A1 --> ibge_inflacao[ibge-inflacao]
  A1 --> ibge_desemprego[ibge-desemprego]
  P --> A2[Agente Campo]
  A2 --> ibge_agricultura[ibge-agricultura]
  P --> A3[Agente Comparação]
  A3 --> ibge_ranking[ibge-ranking]
  P --> A4[Agente Pesquisa]
  A4 --> ibge_tabelas[ibge-tabelas]
  A4 --> ibge_noticias[ibge-noticias]
```

| Se a pergunta fala de | Agente | Skill |
|---|---|---|
| habitantes, moradores, quantas pessoas vivem, crescimento da população | Agente População | `ibge-populacao` |
| tamanho do território, área, densidade, contagem do Censo | Agente População | `ibge-censo` |
| quantos ou quais municípios, código, onde fica | Agente População | `ibge-localidades` |
| quantas pessoas se chamam, nome popular | Agente População | `ibge-nomes` |
| PIB, economia, riqueza produzida, PIB per capita | Agente Economia | `ibge-pib` |
| inflação, IPCA, preços, custo de vida | Agente Economia | `ibge-inflacao` |
| desemprego, desocupação, pessoas sem trabalho | Agente Economia | `ibge-desemprego` |
| safra, colheita, produção de soja, café, cacau, milho e outras lavouras | Agente Campo | `ibge-agricultura` |
| maiores, menores, mais populosos, mais ricos, top 10, mapa por estado | Agente Comparação | `ibge-ranking` |
| saúde, educação, renda, indústria, pecuária, moradia e todo tema sem skill própria | Agente Pesquisa | `ibge-tabelas` |
| notícias, novidades, o que o IBGE divulgou | Agente Pesquisa | `ibge-noticias` |
