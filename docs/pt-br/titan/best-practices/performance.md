---
sidebar_position: 4
id: "pt-br/titan/best-practices/performance"
slug: "/pt-br/docs/titan/best-practices/performance"
title: "Desempenho"
description: "Onde aplicações Titan ganham ou perdem latência e vazão."
locale: "pt-br"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Desempenho {#performance}

O custo do framework Titan é pequeno. A maioria dos problemas de desempenho está
no seu código ou nas suas dependências. Esta página aborda o que o framework
contribui — e o que fica por sua conta.

## Onde o framework gasta tempo {#where-the-framework-spends-time}

Por chamada Netron, o framework adiciona:

| Etapa                                          | Custo típico |
| ---------------------------------------------- | ------------ |
| Recebimento no transporte + decodificação      | 5–15 µs      |
| Busca de descritor de serviço                  | <1 µs        |
| Validação (schema típico)                      | 1–5 µs       |
| Despacho de método                             | <1 µs        |
| Codificação de resultado + envio no transporte | 5–15 µs      |

Sobrecarga total do framework por chamada: cerca de 15–40 µs.

Para um método que faz uma única consulta ao banco de dados, o banco é o
gargalo — a sobrecarga do framework é invisível. Para um método que não faz
nada (um health check), a sobrecarga do framework predomina. Não
otimize a camada errada.

## O que fica por sua conta {#whats-on-you}

### Consultas ao banco de dados {#database-queries}

O problema de desempenho mais comum de todos. Padrões:

- **N+1.** Carregar uma lista e, em seguida, fazer uma consulta por item. Use joins ou
  carregamentos em lote.
- **Índices ausentes.** Consultas lentas em tabelas grandes. Faça o profiling e
  adicione índices para caminhos críticos.
- **Over-fetching.** SELECT * em uma tabela larga quando você precisa de apenas três
  colunas. Faça a projeção explicitamente.

O framework não ajuda aqui. O `titan-database` expõe o Kysely;
escreva consultas eficientes.

### Sobrecarga de validação {#validation-overhead}

Validadores pré-compilados são rápidos (1–5 µs), mas não são gratuitos. Para
caminhos muito críticos:

- Mantenha os schemas pequenos.
- Evite refinamentos custosos (`z.string().refine(asyncCheck)`).
- Para chamadas internas confiáveis, ignore o `@Validate` (o TypeScript já
  garante o tipo).

### Logs {#logging}

Cada linha de log custa:

- ~1 µs para formatar (com pino).
- ~5–10 µs para gravar em um transporte.
- Mais se algum processador for executado.

Em um loop apertado, 1.000 linhas de log/segundo é aceitável; 1 milhão não é.
Mova os logs de loop para `trace` (desativado em produção) ou faça amostragem.

### Cache {#cache}

O maior ganho isolado para serviços com muita leitura. `titan-cache` com a
camada LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` recebe `ttl` em **segundos** (não em milissegundos) e um
`keyGenerator` para a chave do cache. Uma taxa de acerto de cache de 95% reduz
a carga no seu banco de dados em 20×. Vale o esforço.

## Medição {#measuring}

Você não pode otimizar o que não mede.

### Latência por método {#per-method-latency}

Quando um método de serviço é anotado com `@TrackMetrics` de
`@omnitron-dev/titan-metrics`, o `titan-metrics` emite um histograma
`rpc_request_duration_seconds` (rotulado por `method`) junto com
`rpc_requests_total`. Observe o p99 / p99.9 — médias escondem o comportamento de cauda.

### Profiling por chamada {#per-call-profiling}

Para um método lento específico, envolva as suboperações em spans filhos para que o
contexto de trace se propague para cada uma delas:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` retorna um `TraceContext` filho; `withTrace`
o instala para o trabalho envolvido. A camada de tracing do Titan é apenas de
propagação — a temporização e a exportação de spans vêm de uma camada de telemetria
(o módulo relay ou um sink OTel) sobreposta, que é o que
mostra onde o tempo é gasto.

### Profiling em nível de processo {#process-level-profiling}

O Node.js tem profiling de CPU integrado:

```bash
node --prof src/main.js
```

Use para encontrar funções críticas em toda a aplicação. Combine com
`--prof-process` para obter uma saída legível por humanos.

Para profiling seguro em produção, use `clinic.js` ou `0x`.

## Escalonamento vertical vs. horizontal {#scaling-vertically-vs-horizontally}

Uma única aplicação Titan consegue lidar confortavelmente com vários milhares de
chamadas/segundo em uma máquina modesta. Quando você precisar de mais:

- **Verticalmente.** Máquina maior, mais workers via `titan-pm`.
- **Horizontalmente.** Mais instâncias atrás de um balanceador de carga.

Ambos funcionam bem. O framework é stateless por padrão
(singletons mantêm infraestrutura, não estado de requisição); o escalonamento
horizontal é o caminho mais fácil.

## Antipadrões {#anti-patterns}

- **Otimização prematura.** Não ajuste o que você ainda não mediu.
- **Fazer cache de tudo.** Adiciona complexidade e bugs de
  invalidação de cache. Faça cache apenas dos caminhos críticos.
- **Threading dentro do Node.** Use worker threads via `titan-pm` para
  trabalho realmente limitado por CPU. Não use `Worker` diretamente no código de serviço.
- **Um estado Singleton gigante.** Um cache de 1 GB em um singleton representa
  um heap de 1 GB. Use cache externo (camada Redis) ou LRU limitado.

## Leia também {#read-also}

- [titan-cache](../modules/cache) — estratégias de cache.
- [titan-pm](../modules/pm) — pools de workers para trabalho de CPU.
- [Resiliência / Timeout](../resilience/timeout.md) — chamadas
  externas limitadas.

[Boas práticas](/pt-br/docs/titan/best-practices) reúne os guias sobre estrutura de serviços, erros, observabilidade e desempenho.
