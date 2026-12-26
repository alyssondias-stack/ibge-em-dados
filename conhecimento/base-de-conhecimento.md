# Base de conhecimento da Bela Teste

Visão completa, para pessoas. A IA não lê este arquivo: o Planejador lê `agentes.md` e cada agente lê só o arquivo dele. Arquivo gerado de `js/conhecimento.js`: não edite aqui.

## Agente População (`agente-populacao`)

Pessoas e lugares: quantos são, onde vivem, como se chamam e como o território se divide.

### ibge-populacao

- **O que faz:** População estimada por ano, do Brasil, de estado ou município.
- **Quando usar:** habitantes, moradores, quantas pessoas vivem, crescimento da população
- **Quando não usar:** pessoas com certo nome; área; maiores cidades
- **Precisa de:** lugar
- **Fonte:** Estimativas de População, tabela 6579
- **Cuidado:** São estimativas anuais, não contagem. Não há valor para 2022 e 2023. As estimativas de 2024 em diante partem do Censo 2022, em base diferente das anteriores: a diferença entre um ano até 2021 e um ano a partir de 2024 não mede crescimento nem queda real. Se a pergunta comparar esses períodos, dê os dois valores e avise.
- **Exemplos:** Qual a população de Campinas? / Quantas pessoas moram na Bahia? / A população de Santos cresceu nos últimos anos?

### ibge-censo

- **O que faz:** Área em km², densidade e população contada no Censo 2022.
- **Quando usar:** tamanho do território, área, densidade, contagem do Censo
- **Quando não usar:** população de hoje; nomes
- **Precisa de:** lugar
- **Fonte:** Censo Demográfico 2022, tabela 4714
- **Cuidado:** São dados do Censo 2022. A população contada no Censo é diferente das estimativas anuais: não calcule crescimento misturando as duas.
- **Exemplos:** Qual a área do Amazonas? / Qual a densidade demográfica de Santos? / Quantas pessoas o Censo contou em Curitiba?

### ibge-localidades

- **O que faz:** Municípios de um estado, código do IBGE, estado e região de uma cidade.
- **Quando usar:** quantos ou quais municípios, código, onde fica
- **Quando não usar:** maiores cidades; número de habitantes
- **Precisa de:** lugar
- **Fonte:** API de Localidades
- **Cuidado:** Não liste mais de dez municípios sem o usuário pedir: informe o total.
- **Exemplos:** Quantos municípios tem Minas Gerais? / Qual o código do IBGE de Campinas? / Em que estado fica Sorocaba?

### ibge-nomes

- **O que faz:** Quantas pessoas têm um primeiro nome, por década, no Censo 2010.
- **Quando usar:** quantas pessoas se chamam, nome popular
- **Quando não usar:** população em geral
- **Precisa de:** nome
- **Fonte:** Nomes no Brasil, Censo 2010
- **Cuidado:** O dado é do Censo 2010. Ausência de resultado significa nome raro, não que ninguém o tenha.
- **Exemplos:** Quantas pessoas se chamam Helena? / O nome Alysson é comum? / Em que década nasceram mais Marias?

## Agente Economia (`agente-economia`)

Produção de riqueza, preços e trabalho.

### ibge-pib

- **O que faz:** PIB nominal e PIB por habitante, por ano.
- **Quando usar:** PIB, economia, riqueza produzida, PIB per capita
- **Quando não usar:** inflação; salário; ranking de PIB
- **Precisa de:** lugar
- **Fonte:** PIB dos Municípios, tabela 5938
- **Cuidado:** O PIB é nominal: o aumento entre anos inclui a inflação. O dado mais recente tem cerca de dois anos de atraso, então informe o ano. PIB por habitante é o PIB dividido pela população do mesmo ano e não representa a renda das pessoas.
- **Exemplos:** Qual o PIB do Paraná? / Qual o PIB per capita de Curitiba? / Quanto produz a economia de Recife?

### ibge-inflacao

- **O que faz:** IPCA do Brasil: no mês, no ano e em 12 meses.
- **Quando usar:** inflação, IPCA, preços, custo de vida
- **Quando não usar:** preço de um produto específico; inflação de uma cidade
- **Precisa de:** nada
- **Fonte:** IPCA, tabela 1737
- **Cuidado:** O IPCA é do Brasil, não há valor por cidade nesta busca. Diga sempre se a taxa é do mês, do ano ou de 12 meses. Não some taxas mensais.
- **Exemplos:** Como está a inflação? / Qual o IPCA dos últimos 12 meses? / Os preços subiram este ano?

### ibge-desemprego

- **O que faz:** Taxa de desemprego do Brasil ou de um estado.
- **Quando usar:** desemprego, desocupação, pessoas sem trabalho
- **Quando não usar:** salário; desemprego por município, que não existe aqui
- **Precisa de:** lugar
- **Fonte:** PNAD Contínua, tabelas 6381 e 4099
- **Cuidado:** Não há taxa por município: o valor é do estado, e isso precisa ser dito. A diferença entre duas taxas é em pontos percentuais. No Brasil o período é um trimestre móvel; nos estados, um trimestre do ano.
- **Exemplos:** Qual a taxa de desemprego da Bahia? / O desemprego está caindo no Brasil? / Como está a falta de emprego em São Paulo?

## Agente Campo (`agente-campo`)

Lavouras: quanto se produz, onde e com que valor.

### ibge-agricultura

- **O que faz:** Quantidade e valor produzidos de uma lavoura, e estados que mais produzem.
- **Quando usar:** safra, colheita, produção de soja, café, cacau, milho e outras lavouras
- **Quando não usar:** consumo; exportação; gado, leite e ovos
- **Precisa de:** produto
- **Fonte:** Produção Agrícola Municipal, tabela 5457
- **Cuidado:** São dados da Produção Agrícola Municipal: produção no ano, não consumo nem exportação. O valor é nominal. Informe o ano.
- **Exemplos:** Quanto a Bahia produz de cacau? / Qual estado mais produz soja? / Como foi a safra de milho em Mato Grosso?

## Agente Comparação (`agente-comparacao`)

Ordena estados e municípios: maiores, menores e mapas.

### ibge-ranking

- **O que faz:** Ordena estados ou municípios por população, PIB ou desemprego.
- **Quando usar:** maiores, menores, mais populosos, mais ricos, top 10, mapa por estado
- **Quando não usar:** comparar dois ou três lugares citados; maior produtor de lavoura
- **Precisa de:** medida
- **Fonte:** Tabelas 6579, 5938 e 4099
- **Cuidado:** PIB alto não significa população rica: ele não é por habitante.
- **Exemplos:** Quais as maiores cidades de Minas Gerais? / Quais os 5 estados com maior PIB? / Mapa do desemprego por estado

## Agente Pesquisa (`agente-pesquisa`)

O que as outras skills não cobrem: tabelas do SIDRA e notícias.

### ibge-tabelas

- **O que faz:** Procura e consulta qualquer tabela do SIDRA.
- **Quando usar:** saúde, educação, renda, indústria, pecuária, moradia e todo tema sem skill própria
- **Quando não usar:** tema que outra skill cobre
- **Precisa de:** assunto
- **Fonte:** SIDRA, todas as tabelas
- **Cuidado:** Siga a ordem: buscar_tabelas, detalhes_tabela, consultar_tabela. Produto, sexo e idade costumam ser classificação, não título: procure pelo tema geral. Nos valores, "-" é zero; "..", "..." e "X" são ausência de dado. Confira a unidade, que pode ser mil reais ou mil pessoas.
- **Exemplos:** Qual o rendimento médio dos trabalhadores? / Quantos domicílios têm internet? / Qual o tamanho do rebanho bovino de Goiás?

### ibge-noticias

- **O que faz:** Notícias e divulgações da Agência IBGE.
- **Quando usar:** notícias, novidades, o que o IBGE divulgou
- **Quando não usar:** pedido de um número
- **Precisa de:** assunto
- **Fonte:** Agência IBGE Notícias
- **Cuidado:** Cite título e data, e use somente o link recebido.
- **Exemplos:** Notícias sobre desemprego / O que o IBGE divulgou sobre o PIB? / Últimas novidades do Censo

## Skills de apoio

- **dashboard:** monta painel em HTML quando comparação ou evolução ficam mais claras em gráfico.
- **ibge-logs:** mostra os passos das consultas.
- **economia-tokens:** reduz tokens e comprime instruções com LLMLingua-2.
