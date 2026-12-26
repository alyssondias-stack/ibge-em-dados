---
name: economia-tokens
description: Reduz tokens e tempo de resposta escolhendo a skill certa, enxugando dados e comprimindo instruções longas com LLMLingua-2. Use quando pedirem para economizar tokens, acelerar respostas ou comprimir um prompt.
---

# economia-tokens

## Ordem que mais economiza

1. **Chame só a skill certa.** Na dúvida, rode `node scripts/ibge.mjs rota "pergunta"`. Não abra skills "por garantia".
2. **Faça menos viagens.** Peça todas as consultas independentes de uma vez.
3. **Traga menos dados.** A saída padrão já é enxuta. Use `--completo` só se faltar um campo, e `--limite` em listas.
4. **Não repita.** Reaproveite resultados que já estão na conversa.
5. **Comprima instruções longas com LLMLingua-2**, uma vez, antes de usar.

## LLMLingua-2

Ferramenta: página `compressor.html` do site. Ela mostra tokens antes, depois e o tempo.

| Use em | Não use em |
|---|---|
| Instruções longas e fixas | Regras críticas e de segurança |
| Textos de contexto, atas e artigos | Números, tabelas, JSON e código |
| Material reaproveitado muitas vezes | Pergunta curta do usuário |

- Comece mantendo 70%. No teste deste projeto, 50% apagou "de memória" da regra "nunca use números de memória".
- **Leia o resultado frase a frase.** Se o sentido mudou, mantenha o original.
- Não comprima a cada pergunta: rodar o modelo levou 2,9 segundos, mais do que a economia devolve.

## Como relatar

Informe tokens antes e depois, a ferramenta que contou e o que foi mantido inteiro. Contagem de um tokenizador não vale para outro modelo. Nunca estime economia sem medir.
