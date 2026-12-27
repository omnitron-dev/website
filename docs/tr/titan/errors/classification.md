---
sidebar_position: 4
id: "tr/titan/errors/classification"
slug: "/tr/docs/titan/errors/classification"
title: "Hata Sınıflandırma"
description: "Telemetri, yeniden deneme ve uyarı kararları için hataları kategorize edin."
locale: "tr"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Hata Sınıflandırma {#error-classification}

Farklı hata türleri farklı yanıtlar gerektirir. Bir 404, bir 500 değildir. Bir zaman aşımı, bir kimlik doğrulama hatası değildir. Titan, iki yerde sınıflandırıcı yardımcılar sunar.

## `ErrorCode` tabanlı sınıflandırma {#errorcode-driven-classification}

En hızlı sınıflandırma, hata kodunun kendisini kullanır. Bilinen bir `ErrorCode` için:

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

Bu yardımcılar yalnızca kod üzerinde çalışır — tam hata örneğine gerek yoktur. Yalnızca koda sahip olduğunuz ara yazılımlarda (middleware) ve telemetride kullanışlıdır.

## `ErrorCategory` enum'ı {#errorcategory-enum}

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

`ErrorCode` ile `ErrorCategory` arasındaki eşleme uygulamanın sorumluluğundadır (`getErrorCategory(code)`); enum ise söz dağarcığıdır.

## `isOperationalError(error)` — yeniden deneme kararları için {#isoperationalerrorerror--for-retry-decisions}

Operasyonel hatalar, programlama hatalarından farklı olarak dış sistemlerden (ağ, disk, veritabanı, üçüncü taraf API) kaynaklanan hatalardır. Genellikle yeniden denenebilirler.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Sınıflandırıcı şunları tanır:

- Operasyonel kümedeki Postgres `SQLSTATE` kodları (bağlantı hatası, zaman aşımı, serileştirme vb.).
- Ağ hata kodları (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).
- Yeniden deneme ipuçlarına sahip belirli framework hataları.

Operasyonel kümeyi `createOperationalErrorRecorder` ile genişletebilirsiniz — `utils/error-classification.ts` içindeki kaynağa bakın.

## Tümünü bir araya getirme {#putting-it-together}

Tipik bir yeniden deneme / telemetri kalıbı:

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

Hazır dayanıklılık (resilience) mekanizmaları için `@omnitron-dev/titan/utils/resilience.ts` içinden `retry()` ve `CircuitBreaker` kullanın — bkz. [Dayanıklılık](../resilience/overview.md).

## Telemetri bölümleme {#telemetry-partitioning}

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

Artık panolarınız "istemci hatalarını" "sunucu hatalarından" ayrı gösterebilir — ilki genellikle istemci hatalarından kaynaklanırken; ikincisi genellikle sizin tarafınızda bir sorun olduğunu gösterir.

## Uyarı politikası {#alerting-policy}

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

## Kaçınılması gereken pratikler {#anti-patterns}

- **`instanceof Error` temelinde yeniden deneme yapmak.** Programlama hataları (ki tekrar başarısız olur) ve doğrulama hataları (ki değişmeyecektir) dahil her şeyi yakalar. Yeniden denemeden önce sınıflandırın.
- **Hata mesajlarını metin (string) eşleştirme ile kontrol etmek.** Kırılgandır. Mesaj değişirse (i18n, kütüphane güncellemesi), sınıflandırma sessizce bozulur. Kodları kullanın.
- **Tüm 5xx hatalarını geçici olarak değerlendirmek.** Bir 500 genellikle geçici bir arıza değil, bir yazılım hatasıdır. Hangi kodların yeniden denemeyi gerektirdiği konusunda spesifik olun (`isRetryableError(code)` güvenli varsayılandır).

→ [Hatalara Genel Bakış](./overview.md) sayfasına dönün.
