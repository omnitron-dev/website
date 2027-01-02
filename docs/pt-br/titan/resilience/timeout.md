---
sidebar_position: 4
id: "pt-br/titan/resilience/timeout"
slug: "/pt-br/docs/titan/resilience/timeout"
title: "Tempo limite"
description: "Chamadas delimitadas — toda dependência externa precisa de um prazo."
locale: "pt-br"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Tempo limite {#timeout}

Toda chamada para uma dependência externa deve ter um prazo limite. Uma chamada
sem esse limite pode travar indefinidamente, prendendo um slot de requisição, uma conexão
ou uma worker thread.

## `withTimeout()` — a função {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` é `{ timeout: number; errorMessage?: string }`
(consulte `utils/resilience.ts`; use `createTimeoutError(operation, timeoutMs)` para
construir manualmente um erro de timeout correspondente). Ao expirar o prazo, `withTimeout` rejeita com
um `Error` cujo `name` é `'TimeoutError'` (verifique com `e instanceof Error && isTimeoutError(e)`).
Seu temporizador interno de prazo é limpo imediatamente assim que a
promise de entrada é resolvida ou rejeitada, para que chamadas rápidas não deixem temporizadores pendentes
ativos.

A operação subjacente **não** é cancelada automaticamente — veja
"Cancelamento" abaixo.

## `@Timeout` — o decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporta um interceptor de método `Timeout`
(padrão `ms: 5_000`, lançando a classe `TimeoutError` de `@omnitron-dev/titan/decorators`
ao expirar):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Envolve o corpo do método em um prazo limite. Assim como `withTimeout`, não
cancela a operação subjacente.

## Cancelamento {#cancellation}

Um timeout que não cancela a operação subjacente apenas
*ignora* o resultado — a operação continua em execução, retendo
recursos. Para cancelamento cooperativo, passe um `AbortSignal`:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

Para bibliotecas sem suporte a cancelamento (abort), a operação executa até
a conclusão em segundo plano. Seu método retorna o erro de timeout
mesmo assim.

## Escolhendo um timeout {#choosing-a-timeout}

O timeout deve ser maior do que a pior latência legítima que você
espera, acrescida de uma margem:

| Operação                                   | Faixa razoável    |
| ------------------------------------------ | ----------------- |
| Consulta em cache                          | 100 ms            |
| RPC no cluster                             | 1–5 s             |
| API HTTP externa                           | 5–30 s            |
| Upstream de longa duração                  | 60 s+             |

Curto demais → timeouts espúrios em caminhos legítimos mais lentos.
Longo demais → esgotamento de recursos quando a dependência trava.

Meça primeiro; escolha um timeout em p99.9 × 2.

## Timeouts em cascata {#cascading-timeouts}

O timeout de uma cadeia (seu serviço → A → B → C) é o *menor* valor
ao longo da cadeia. Se o nó C lá na ponta usa um prazo de 30 s e o seu serviço
opera com 10 s, o usuário aguarda 10 s enquanto C continua rodando
em segundo plano.

Padrão: propague os prazos para baixo. Defina os timeouts internos menores do que
os externos, com alguma margem.

## Detectando timeouts {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antipadrões {#anti-patterns}

- **Sem timeout em chamadas de saída.** O bug de produção mais comum
  em sistemas distribuídos.
- **Mesmo timeout em todo lugar.** Um timeout de 30 s em uma consulta de cache não faz
  sentido; um timeout de 5 s em um upload longo quebra a operação. Ajuste conforme
  a operação.
- **Timeout sem cancelamento.** O framework retorna; a
  operação continua executando. Os recursos se acumulam. Use abort
  signals.
- **Capturar `TimeoutError` e continuar.** Uma operação cujo prazo expirou
  ainda pode ser concluída em segundo plano. Capturar o erro pode gerar
  efeitos colaterais duplicados quando ambos os caminhos executam.

→ Voltar para [Visão geral de resiliência](./overview.md).
