---
sidebar_position: 4
id: "pt-br/titan/resilience/timeout"
slug: "/pt-br/docs/titan/resilience/timeout"
title: "Tempo limite (Timeout)"
description: "Chamadas com limite de tempo — toda dependência externa precisa de um prazo."
locale: "pt-br"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Tempo limite (Timeout) {#timeout}

Toda chamada a uma dependência externa deve ter um tempo limite. Uma chamada
sem ele pode ficar travada para sempre, prendendo um slot de requisição, uma conexão
ou uma thread de worker.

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
(veja `utils/resilience.ts`). Ao atingir o tempo limite, `withTimeout` rejeita com
um `Error` cujo `name` é `'TimeoutError'` (use `isTimeoutError(e)`
para verificar). Seu temporizador interno de prazo é limpo imediatamente assim que a
promise de entrada resolve ou rejeita, portanto chamadas rápidas não deixam temporizadores pendentes
ativos.

A operação subjacente **não** é cancelada automaticamente — veja
"Cancelamento" abaixo.

## `@Timeout` — o decorador {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporta um interceptador de método `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Envolve o corpo do método em um tempo limite. Assim como `withTimeout`, não
cancela a operação subjacente.

## Cancelamento {#cancellation}

Um tempo limite que não cancela a operação subjacente apenas
*ignora* o resultado — a operação continua rodando, mantendo
recursos ocupados. Para cancelamento cooperativo, passe um `AbortSignal`:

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

Para bibliotecas sem suporte a aborto, a operação executa até
a conclusão em segundo plano. Seu método retorna o erro de tempo limite
de qualquer forma.

## Escolhendo um tempo limite {#choosing-a-timeout}

Um tempo limite deve ser maior do que a pior latência legítima que você
espera, mais uma margem:

| Operação                                   | Faixa razoável    |
| ------------------------------------------ | ----------------- |
| Consulta de cache                          | 100 ms            |
| RPC no cluster                             | 1–5 s             |
| API HTTP externa                           | 5–30 s            |
| Upstream de longa duração                  | 60 s+             |

Curto demais → timeouts espúrios em caminhos lentos legítimos.
Longo demais → exaustão de recursos quando a dependência trava.

Meça primeiro; escolha um tempo limite em p99.9 × 2.

## Timeouts em cascata {#cascading-timeouts}

Um tempo limite em uma cadeia (seu serviço → A → B → C) é o *mínimo*
ao longo da cadeia. Se o C interno tem um tempo limite de 30 s e o seu serviço
tem um tempo limite de 10 s, o usuário vê 10 s e você vê C ainda rodando
em segundo plano.

Padrão: passe prazos adiante. Torne os tempos limite internos menores do que
os externos, com alguma margem.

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

- **Sem tempo limite em chamadas de saída.** O bug de produção mais comum
  em sistemas distribuídos.
- **Mesmo tempo limite em todo lugar.** Um tempo limite de 30 s em uma consulta de cache não faz
  sentido; um tempo limite de 5 s em um upload longo quebra a operação. Ajuste à
  operação.
- **Tempo limite sem cancelamento.** O framework retorna; a
  operação continua rodando. Recursos se acumulam. Use sinais de
  aborto.
- **Capturar `TimeoutError` e continuar.** Uma operação que atingiu o tempo limite
  ainda pode ser concluída em segundo plano. Capturá-lo pode produzir
  efeitos colaterais duplicados quando ambos os caminhos executam.

→ Voltar para a [Visão Geral de Resiliência](./overview.md).
