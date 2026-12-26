# Agente População

Só este agente lê este arquivo. Gerado de `js/conhecimento.js`: não edite aqui.

## ibge-populacao

- **O que faz:** População estimada por ano, do Brasil, de estado ou município.
- **Quando usar:** habitantes, moradores, quantas pessoas vivem, crescimento da população
- **Quando não usar:** pessoas com certo nome; área; maiores cidades
- **Precisa de:** lugar
- **Fonte:** Estimativas de População, tabela 6579

## ibge-censo

- **O que faz:** Área em km², densidade e população contada no Censo 2022.
- **Quando usar:** tamanho do território, área, densidade, contagem do Censo
- **Quando não usar:** população de hoje; nomes
- **Precisa de:** lugar
- **Fonte:** Censo Demográfico 2022, tabela 4714

## ibge-localidades

- **O que faz:** Municípios de um estado, código do IBGE, estado e região de uma cidade.
- **Quando usar:** quantos ou quais municípios, código, onde fica
- **Quando não usar:** maiores cidades; número de habitantes
- **Precisa de:** lugar
- **Fonte:** API de Localidades

## ibge-nomes

- **O que faz:** Quantas pessoas têm um primeiro nome, por década, no Censo 2010.
- **Quando usar:** quantas pessoas se chamam, nome popular
- **Quando não usar:** população em geral
- **Precisa de:** nome
- **Fonte:** Nomes no Brasil, Censo 2010
