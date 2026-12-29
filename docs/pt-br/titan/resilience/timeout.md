---
sidebar_position: 4
id: "pt-br/titan/resilience/timeout"
slug: "/pt-br/docs/titan/resilience/timeout"
title: "Tempo limite"
description: "Chamadas delimitadas — toda dependência externa precisa de um prazo."
locale: "pt-br"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Tempo limite {#timeout}

Toda chamada a uma dependência externa deve ter um tempo limite. Uma chamada
sem limite pode travar indefinidamente, retendo um slot de requisição, uma
conexão ou uma worker thread.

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
(veja `utils/resilience.ts`; use `createTimeoutError(message)` para construir
manualmente um erro de tempo limite correspondente). Quando o tempo expira, `withTimeout`
rejeita com um `Error` cujo `name` é `'TimeoutError'` (verifique com
`e instanceof Error && isTimeoutError(e)`). Seu temporizador interno de prazo é
limpo imediatamente assim que a promise de entrada é resolvida ou rejeitada,
portanto chamadas rápidas não deixam timers pendentes ativos.

A operação subjacente **não** é cancelada automaticamente — veja
"Cancelamento" abaixo.

## `@Timeout` — o decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporta um interceptor de método `Timeout`
(padrão `ms: 5_000`, lançando a classe `TimeoutError` de
`@omnitron-dev/titan/decorators` ao expirar):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Envolve o corpo do método com um tempo limite. Assim como `withTimeout`, não
cancela a operação subjacente.

## Cancelamento {#cancellation}

Um tempo limite que não cancela a operação subjacente apenas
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

Para bibliotecas sem suporte a cancelamento, a operação é executada até
concluir em segundo plano. Seu método retorna o erro de tempo limite
de qualquer forma.

## Escolhendo um tempo limite {#choosing-a-timeout}

Um tempo limite deve ser maior que a pior latência legítima esperada,
mais uma margem de segurança:

| Operação                                   | Faixa razoável    |
| ------------------------------------------ | ----------------- |
| Consulta em cache                          | 100 ms            |
| RPC dentro do cluster                      | 1–5 s             |
| API HTTP externa                           | 5–30 s            |
| Upstream de longa duração                  | 60 s+             |

Curto demais → tempos limite espúrios em caminhos lentos legítimos.
Longo demais → esgotamento de recursos quando a dependência trava.

Meça primeiro; escolha um tempo limite em p99.9 × 2.

## Tempos limite em cascata {#cascading-timeouts}

O tempo limite de uma cadeia (seu serviço → A → B → C) é o *mínimo*
ao longo dela. Se o serviço interno C estiver configurado com 30 s de
tempo limite e o seu serviço com 10 s, o usuário vê 10 s e você vê C
ainda em execução em segundo plano.

Padrão: propague os prazos adiante. Defina tempos limite internos mais
curtos que os externos, com alguma margem.

## Detectando tempos limite {#detecting-timeouts}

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

- **Sem tempo limite em chamadas de saída.** O bug de produção mais comum
  em sistemas distribuídos.
- **Mesmo tempo limite em todo lugar.** Um tempo limite de 30 s em uma
  consulta de cache não faz sentido; um tempo limite de 5 s em um upload
  longo quebra a operação. Ajuste conforme a operação.
- **Tempo limite sem cancelamento.** O framework retorna; a operação
  continua em execução. Os recursos se acumulam. Use sinais de
  cancelamento.
- **Capturar `TimeoutError` e continuar.** Uma operação que expirou ainda
  pode ser concluída em segundo plano. Capturar o erro pode gerar efeitos
  colaterais duplicados quando ambos os fluxos são executados.

→ Voltar para [Visão Geral de Resiliência](./overview.md).
