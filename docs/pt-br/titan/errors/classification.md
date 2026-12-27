---
sidebar_position: 4
id: "pt-br/titan/errors/classification"
slug: "/pt-br/docs/titan/errors/classification"
title: "Classificação de Erros"
description: "Categorize erros para decisões de telemetria, retentativa e alertas."
locale: "pt-br"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Classificação de Erros {#error-classification}

Diferentes tipos de falha merecem respostas diferentes. Um 404 não é
um 500. Um timeout não é uma falha de autenticação. O Titan fornece auxiliares
classificadores em dois lugares.

## Classificação orientada por `ErrorCode` {#errorcode-driven-classification}

A classificação mais rápida usa o próprio código de erro. Para um
`ErrorCode` conhecido:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

Esses auxiliares operam apenas sobre o código — não há necessidade da instância completa
do erro. Útil em middleware e telemetria onde você tem apenas o
código.

## Enum `ErrorCategory` {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

O mapeamento de `ErrorCode` para `ErrorCategory` é responsabilidade da
implementação (`getErrorCategory(code)`); o
enum é o vocabulário.

## `isOperationalError(error)` — para decisões de retentativa {#isoperationalerrorerror--for-retry-decisions}

Erros operacionais são aqueles causados por sistemas externos (rede,
disco, banco de dados, API de terceiros) — distintos de bugs de programação.
Eles costumam ser passíveis de retentativa.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

O classificador reconhece:

- Códigos `SQLSTATE` do Postgres no conjunto operacional (falha de
  conexão, timeout, serialização, etc.).
- Códigos de erro de rede (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`,
  `ENETUNREACH`, …).
- Erros específicos do framework com dicas de retentativa.

Você pode estender o conjunto operacional com
`createOperationalErrorRecorder` — veja o código-fonte em
`utils/error-classification.ts`.

## Juntando tudo {#putting-it-together}

Um padrão típico de retentativa / telemetria:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Para resiliência pronta para uso, use `retry()` e `CircuitBreaker` de
`@omnitron-dev/titan/utils/resilience.ts` — veja
[Resiliência](../resilience/overview.md).

## Particionamento de telemetria {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

Agora seus painéis podem exibir "erros de cliente" separadamente de "erros
de servidor" — os primeiros costumam ser bugs do cliente; os últimos costumam
indicar algo errado do seu lado.

## Política de alertas {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Antipadrões {#anti-patterns}

- **Tentar novamente com base em `instanceof Error`.** Captura tudo,
  incluindo bugs de programação (que falharão de novo) e erros de validação
  (que não mudarão). Classifique antes de tentar novamente.
- **Comparação por string em mensagens de erro.** Frágil. Se a mensagem
  mudar (i18n, atualização de biblioteca), a classificação quebra silenciosamente.
  Use códigos.
- **Tratar todo 5xx como transitório.** Um 500 geralmente é um bug, não uma
  falha transitória. Seja específico sobre quais códigos justificam retentativa
  (`isRetryableError(code)` é o padrão seguro).

→ Voltar para [Visão Geral de Erros](./overview.md).
