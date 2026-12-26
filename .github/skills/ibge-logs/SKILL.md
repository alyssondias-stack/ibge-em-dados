---
name: ibge-logs
description: Mostra os logs das consultas ao IBGE, com comando, endereço chamado, tempo, tamanho e erro. Use quando pedirem logs, rastreio, de onde veio um número, por que demorou ou por que uma consulta falhou.
---

# ibge-logs

Cada consulta feita por `scripts/ibge.mjs` fica registrada em `logs/consultas.jsonl`, só no computador do usuário.

```
node scripts/ibge.mjs logs --limite 10
```

## Como responder

Mostre o caminho até a resposta, na ordem:

1. **Pergunta e skill:** o que foi pedido e qual skill foi usada. Para ver a escolha, rode `node scripts/ibge.mjs rota "pergunta"`.
2. **Consultas:** endereço chamado, status e tempo de cada uma.
3. **Resultado:** tamanho da resposta e tempo total.
4. **Falhas:** o erro e se houve nova tentativa.

Informe só o que está no log. O log não mostra o raciocínio da IA nem os tokens do Copilot: diga isso se perguntarem. No site, a aba **Logs** do chat mostra também os tokens.

Não apague nem altere o arquivo de logs sem o usuário pedir.
