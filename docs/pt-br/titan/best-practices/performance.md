---
sidebar_position: 4
id: "pt-br/titan/best-practices/performance"
slug: "/pt-br/docs/titan/best-practices/performance"
title: "Desempenho"
description: "Onde aplicativos Titan ganham ou perdem latência e vazão."
locale: "pt-br"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Desempenho {#performance}

O custo do framework Titan é pequeno. A maioria dos problemas de desempenho está no seu código ou nas suas dependências. Esta página aborda com o que o framework contribui — e o que fica por sua conta.

## Onde o framework gasta tempo {#where-the-framework-spends-time}

Por chamada Netron, o framework adiciona:

| Etapa                                          | Custo típico |
| ---------------------------------------------- | ------------ |
| Recebimento + decodificação de transporte      | 5–15 µs      |
| Busca de descritor de serviço                  | <1 µs        |
| Validação (schema típico)                      | 1–5 µs       |
| Despacho de método                             | <1 µs        |
| Codificação de resultado + envio de transporte | 5–15 µs      |

Sobrecarga total do framework por chamada: cerca de 15–40 µs.

Para um método que faz uma única consulta ao banco de dados, o banco de dados é o gargalo — a sobrecarga do framework é invisível. Para um método que não faz nada (um health check), a sobrecarga do framework domina. Não otimize a camada errada.

## O que fica por sua conta {#whats-on-you}

### Consultas ao banco de dados {#database-queries}

O problema de desempenho mais comum de todos. Padrões:

- **N+1.** Carregar uma lista e depois fazer uma consulta por item. Use joins ou carregamentos em lote.
- **Índices ausentes.** Consultas lentas em tabelas grandes. Faça o profiling e adicione índices para os caminhos mais acessados.
- **Over-fetching.** SELECT * em uma tabela larga quando você precisa de três colunas. Faça a projeção explicitamente.

O framework não ajuda aqui. `titan-database` expõe o Kysely; escreva consultas eficientes.

### Sobrecarga de validação {#validation-overhead}

Validadores pré-compilados são rápidos (1–5 µs), mas não são gratuitos. Para caminhos muito quentes:

- Mantenha os schemas pequenos.
- Evite refinamentos custosos (`z.string().refine(asyncCheck)`).
- Para chamadas internas confiáveis, ignore `@Validate` (o TypeScript já garante o tipo).

### Logging {#logging}

Cada linha de log custa:

- ~1 µs para formatar (com pino).
- ~5–10 µs para gravar em um transporte.
- Mais se um processador for executado.

Em um loop apertado, 1000 linhas de log / segundo é aceitável; 1 milhão não é. Promova o logging de loops para `trace` (desativado em produção) ou use amostragem.

### Cache {#cache}

O melhor ganho isolado para serviços com alta carga de leitura. `titan-cache` com a camada LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` recebe `ttl` em **segundos** (não milissegundos) e um `keyGenerator` para a chave de cache. Uma taxa de acerto de cache de 95% reduz a carga do seu banco de dados em 20×. Vale o esforço.

## Medição {#measuring}

Você não pode otimizar o que não mede.

### Latência por método {#per-method-latency}

`titan-metrics` emite um histograma `rpc_request_duration_seconds` por método por padrão (rotulado por `method`). Observe p99 / p99.9 — médias escondem o comportamento de cauda.

### Profiling por chamada {#per-call-profiling}

Para um método lento específico, envolva as suboperações em spans filhos para que o contexto de rastreamento se propague para cada uma:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` retorna um `TraceContext` filho; `withTrace` o instala para o trabalho envolvido. A camada de tracing do Titan é apenas de propagação — a medição de tempo e a exportação dos spans vêm de uma camada de telemetria (o módulo relay ou um sink OTel) sobreposta, que é o que mostra onde o tempo é gasto.

### Profiling em nível de processo {#process-level-profiling}

O Node.js tem profiling de CPU integrado:

```bash
node --prof src/main.js
```

Use para encontrar funções quentes em toda a aplicação. Combine com `--prof-process` para uma saída legível por humanos.

Para profiling seguro em produção, use `clinic.js` ou `0x`.

## Escalonamento vertical vs. horizontal {#scaling-vertically-vs-horizontally}

Um único aplicativo Titan consegue lidar confortavelmente com vários milhares de chamadas/segundo em uma máquina modesta. Quando você precisar de mais:

- **Verticalmente.** Máquina maior, mais workers via `titan-pm`.
- **Horizontalmente.** Mais instâncias atrás de um balanceador de carga.

Ambos funcionam bem. O framework é stateless por padrão (singletons mantêm infraestrutura, não estado de requisição); o escalonamento horizontal é o caminho mais fácil.

## Antipadrões {#anti-patterns}

- **Otimização prematura.** Não ajuste o que você não mediu.
- **Fazer cache de tudo.** Adiciona complexidade e bugs de invalidação de cache. Faça cache apenas dos caminhos quentes.
- **Threading dentro do Node.** Use worker threads via `titan-pm` para trabalho verdadeiramente limitado por CPU. Não use `Worker` bruto no código de serviço.
- **Um único estado Singleton gigante.** Um cache de 1 GB em um singleton representa 1 GB de heap. Use cache externo (camada Redis) ou LRU limitado.

## Leia também {#read-also}

- [titan-cache](../modules/cache) — estratégias de cache.
- [titan-pm](../modules/pm) — pools de workers para trabalho de CPU.
- [Resiliência / Timeout](../resilience/timeout.md) — chamadas externas limitadas.

[Boas práticas](/pt-br/docs/titan/best-practices) agrupa os guias sobre estrutura de serviço, erros, observabilidade e desempenho.
