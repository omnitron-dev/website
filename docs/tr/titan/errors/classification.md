---
sidebar_position: 4
id: "tr/titan/errors/classification"
slug: "/tr/docs/titan/errors/classification"
title: "Hata Sınıflandırması"
description: "Telemetri, yeniden deneme ve uyarı kararları için hataları kategorize edin."
locale: "tr"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Hata Sınıflandırması {#error-classification}

Farklı hata türleri farklı yanıtlar gerektirir. Bir 404 hatası 500 değildir.
Bir zaman aşımı, kimlik doğrulama hatası değildir. Titan, iki farklı yerde
sınıflandırıcı yardımcı fonksiyonlar sağlar.

## `ErrorCode` tabanlı sınıflandırma {#errorcode-driven-classification}

En hızlı sınıflandırma hata kodunun kendisini kullanır. Bilinen bir
`ErrorCode` için:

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

Bu yardımcı fonksiyonlar yalnızca kod üzerinde çalışır — tam hata örneğine
gerek yoktur (yardımcı dışa aktarımlar arasında `toHttpStatus` ve
`ERROR_METADATA` da bulunur). Yalnızca hata koduna sahip olduğunuz ara
yazılımlarda (middleware) ve telemetride kullanışlıdır. `isRetryableError(code)`
fonksiyonunun `408`, `429`, `500`, `502`, `503`, `504`, `507` ve `511`
kodları için (`500 INTERNAL_SERVER_ERROR` dahil) `true` döndürdüğünü
unutmayın.

## `ErrorCategory` numaralandırması {#errorcategory-enum}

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

`ErrorCode` değerinden `ErrorCategory` değerine eşleme uygulamanın
sorumluluğundadır (`getErrorCategory(code)`); enum ise kullanılan terim
kümesidir.

## `isOperationalError(error)` — yeniden deneme kararları için {#isoperationalerrorerror--for-retry-decisions}

Operasyonel hatalar, harici sistemlerden (ağ, disk, veritabanı, üçüncü taraf
API) kaynaklanan hatalardır ve programlama hatalarından farklıdır. Genellikle
yeniden denenebilirler.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Sınıflandırıcı, `code` / `errno` alanlarını (ve özyinelemeli olarak `cause`
zincirini) dışa aktarılan iki kümeye göre inceler:

- `OPERATIONAL_PG_SQLSTATES` — operasyonel kümedeki Postgres `SQLSTATE` kodları
  (bağlantı hatası, zaman aşımı, serileştirme vb.).
- `OPERATIONAL_NET_CODES` — ağ hata kodları (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Sürekli operasyonel hata fırtınalarını tespit etmek için
(`@omnitron-dev/titan/utils` içinden) `createOperationalErrorRecorder({ windowMs?, maxErrors? })`
kullanın; bu fonksiyon, operasyonel kod kümelerini genişletmek yerine
fırtına tırmanışını izleyen bir `() => boolean` kayan pencere (sliding-window)
sayacı döndürür (varsayılan: `60_000` ms başına `25` hata).

## Bir araya getirme {#putting-it-together}

Tipik bir yeniden deneme / telemetri kalıbı:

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

Hazır dayanıklılık araçları için `@omnitron-dev/titan/utils` içindeki `retry()`
ve `CircuitBreaker` yapılarını kullanın — bkz.
[Dayanıklılık](../resilience/overview.md).

## Telemetri bölümleme {#telemetry-partitioning}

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

Artık panolarınız "istemci hatalarını" "sunucu hatalarından" ayrı olarak
gösterebilir — ilki genellikle istemci taraflı hatalardır; ikincisi ise
genellikle sizin tarafınızda bir sorun olduğunu gösterir.

## Uyarı politikası {#alerting-policy}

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

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`instanceof Error` kontrolüne göre yeniden deneme yapmak.** Programlama
  hataları (tekrar başarısız olacaktır) ve doğrulama hataları (değişmeyecektir)
  dahil her şeyi yakalar. Yeniden denemeden önce sınıflandırın.
- **Hata mesajlarını metin (string) eşleştirmesiyle kontrol etmek.** Kırılgandır.
  Mesaj değişirse (i18n, kütüphane güncellemesi vb.) sınıflandırma sessizce
  bozulur. Hata kodlarını kullanın.
- **`500 INTERNAL_ERROR` hatasını körü körüne yeniden denemek.**
  `isRetryableError(500)` `true` döndürdüğü için (yeniden denenebilir küme:
  `408, 429, 500, 502, 503, 504, 507, 511`), idempotent olmayan çağrıları
  yeniden denerken veya 500 hataları geçici altyapı arızaları yerine uygulama
  hatalarını gösterdiğinde, koşul fonksiyonunuzda `ErrorCode.INTERNAL_ERROR`
  kodunu açıkça hariç tutun.

→ [Hatalara Genel Bakış](./overview.md) sayfasına dönün.
