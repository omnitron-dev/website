---
sidebar_position: 4
id: "pt-br/titan/errors/classification"
slug: "/pt-br/docs/titan/errors/classification"
title: "Classificação de Erros"
description: "Categorize erros para decisões de telemetria, novas tentativas e alertas."
locale: "pt-br"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Classificação de Erros {#error-classification}

Diferentes tipos de falha merecem respostas diferentes. Um 404 não é
um 500. Um timeout não é uma falha de autenticação. O Titan fornece auxiliares
de classificação em dois lugares.

## Classificação orientada a `ErrorCode` {#errorcode-driven-classification}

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

Esses auxiliares operam apenas com o código — não há necessidade da instância
completa do erro (as exportações complementares incluem `toHttpStatus` e `ERROR_METADATA`).
Útil em middleware e telemetria onde você tem apenas o código. Observe que
`isRetryableError(code)` retorna `true` para `408`, `429`, `500`, `502`, `503`,
`504`, `507` e `511` — incluindo `500 INTERNAL_SERVER_ERROR`.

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

O mapeamento de `ErrorCode` para `ErrorCategory` é responsabilidade
da implementação (`getErrorCategory(code)`); o enum é o vocabulário.

## `isOperationalError(error)` — para decisões de nova tentativa {#isoperationalerrorerror--for-retry-decisions}

Erros operacionais são aqueles causados por sistemas externos (rede,
disco, banco de dados, API de terceiros) — distintos de bugs de programação.
Eles geralmente permitem nova tentativa.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

O classificador inspeciona `code` / `errno` (e recursivamente `cause`) em relação a
dois conjuntos exportados:

- `OPERATIONAL_PG_SQLSTATES` — códigos `SQLSTATE` do Postgres para falhas de conexão e
  desligamento do servidor (exceções de conexão `08000`–`08007`,
  desligamento por administração/falha/impossibilidade de conexão `57P01`–`57P03` e excesso de
  conexões `53300`). Observe que `40001` (falha de serialização) e `57014`
  (`query_canceled` / timeout de instrução) **não** estão neste conjunto — faça a correspondência
  explícita se sua política de novas tentativas os cobrir.
- `OPERATIONAL_NET_CODES` — códigos de erro de rede (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Para detectar tempestades sustentadas de erros operacionais, use
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (de
`@omnitron-dev/titan/utils`), que retorna um contador de janela deslizante `() => boolean`
(padrão de `25` erros a cada `60_000` ms) — ele rastreia a escalada de tempestades
em vez de estender os conjuntos de códigos operacionais.

## Juntando tudo {#putting-it-together}

Um padrão típico de nova tentativa / telemetria:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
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
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Para resiliência pronta para uso, use `retry()` e `CircuitBreaker` de
`@omnitron-dev/titan/utils` — veja
[Resiliência](../resilience/overview.md).

## Particionamento de telemetria {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Agora seus painéis podem exibir "erros de cliente" separadamente de "erros de
servidor" — os primeiros geralmente são bugs do cliente; os últimos geralmente
indicam algo errado do seu lado.

## Política de alertas {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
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
  incluindo bugs de programação (que vão falhar novamente) e erros de validação
  (que não vão mudar). Classifique antes de tentar novamente.
- **Corresponder mensagens de erro por string.** Frágil. Se a mensagem
  mudar (i18n, atualização de biblioteca), a classificação quebra silenciosamente.
  Use códigos.
- **Tentar novamente às cegas em `500 INTERNAL_ERROR`.** Como `isRetryableError(500)`
  retorna `true` (o conjunto elegível para nova tentativa é `408, 429, 500, 502, 503, 504, 507, 511`),
  exclua explicitamente `ErrorCode.INTERNAL_ERROR` no seu predicado ao tentar novamente
  chamadas não idempotentes ou quando códigos 500 indicarem bugs da aplicação em vez de
  falhas transitórias de infraestrutura.

→ Voltar para [Visão Geral de Erros](./overview.md).
