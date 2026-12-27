---
sidebar_position: 4
id: "pt-br/titan/resilience/timeout"
slug: "/pt-br/docs/titan/resilience/timeout"
title: "Tempo limite"
description: "Chamadas limitadas — toda dependência externa precisa de um prazo."
locale: "pt-br"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Tempo limite {#timeout}

Toda chamada a uma dependência externa deve ter um tempo limite (timeout). Uma chamada sem ele pode ficar travada para sempre, prendendo um slot de requisição, uma conexão ou uma thread de worker.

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

`TimeoutOptions` é `{ timeout: number; errorMessage?: string }` (veja `utils/resilience.ts`). Ao exceder o tempo limite, `withTimeout` rejeita com um `Error` cujo `name` é `'TimeoutError'` (use `isTimeoutError(e)` para verificar).

A operação subjacente **não** é cancelada automaticamente — veja "Cancelamento" abaixo.

## `@Timeout` — o decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporta um interceptador de método `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Envolve o corpo do método em um timeout. Assim como `withTimeout`, não cancela a operação subjacente.

## Cancelamento {#cancellation}

Um timeout que não cancela a operação subjacente apenas *ignora* o resultado — a operação continua em execução, retendo recursos. Para cancelamento cooperativo, passe um `AbortSignal`:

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

Para bibliotecas sem suporte a aborto, a operação executa até concluir em segundo plano. Seu método retorna o erro de timeout de qualquer maneira.

## Escolhendo um timeout {#choosing-a-timeout}

Um timeout deve ser maior que a pior latência legítima esperada, mais uma margem:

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

O timeout em uma cadeia (seu serviço → A → B → C) é o *mínimo* ao longo da cadeia. Se o serviço interno C tem um timeout de 30 s e o seu serviço tem um timeout de 10 s, o usuário vê 10 s e você vê C ainda executando em segundo plano.

Padrão: propague os prazos (deadlines) para baixo. Torne os timeouts internos mais curtos que os externos, com alguma margem.

## Detectando timeouts {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Antipadrões {#anti-patterns}

- **Sem timeout em chamadas de saída.** O bug de produção mais comum em sistemas distribuídos.
- **O mesmo timeout em todos os lugares.** Um timeout de 30 s em uma consulta de cache não faz sentido; um timeout de 5 s em um upload longo quebra a operação. Ajuste conforme a operação.
- **Timeout sem cancelamento.** O framework retorna; a operação continua rodando. Os recursos se acumulam. Use abort signals.
- **Capturar `TimeoutError` e continuar.** Uma operação que excedeu o tempo limite ainda pode ser concluída em segundo plano. Capturar o erro pode produzir efeitos colaterais duplicados quando ambos os caminhos executam.

→ Voltar para [Visão geral de resiliência](./overview.md).
