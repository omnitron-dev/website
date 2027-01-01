---
sidebar_position: 4
id: "tr/titan/errors/classification"
slug: "/tr/docs/titan/errors/classification"
title: "Hata Sınıflandırması"
description: "Telemetri, yeniden deneme ve uyarı kararları için hataları kategorize edin."
locale: "tr"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Hata Sınıflandırması {#error-classification}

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

Bu yardımcılar yalnızca kod üzerinde çalışır — tam hata örneğine gerek yoktur (eşlik eden dışa aktarımlar arasında `toHttpStatus` ve `ERROR_METADATA` bulunur). Yalnızca koda sahip olduğunuz ara katmanlarda (middleware) ve telemetride kullanışlıdır. `isRetryableError(code)` işlevinin `408`, `429`, `500`, `502`, `503`, `504`, `507` ve `511` — `500 INTERNAL_SERVER_ERROR` dahil — için `true` döndürdüğünü unutmayın.

## `ErrorCategory` enum'u {#errorcategory-enum}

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

`ErrorCode` değerinden `ErrorCategory` değerine eşleme yapmak uygulamanın sorumluluğundadır (`getErrorCategory(code)`); enum ise söz dağarcığını sağlar.

## Yeniden deneme kararları için `isOperationalError(error)` {#isoperationalerrorerror--for-retry-decisions}

Operasyonel hatalar, programlama hatalarından farklı olarak harici sistemlerin (ağ, disk, veritabanı, üçüncü taraf API) neden olduğu hatalardır. Genellikle yeniden denenebilirler.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Sınıflandırıcı, `code` / `errno` alanlarını (ve özyinelemeli olarak `cause` alanını) dışa aktarılan iki kümeye göre denetler:

- `OPERATIONAL_PG_SQLSTATES` — Bağlantı ve sunucu kapanma arızaları için Postgres `SQLSTATE` kodları (`08000`–`08007` bağlantı istisnaları, `57P01`–`57P03` yönetici/çökme/bağlanamama kapanmaları ve `53300` çok fazla bağlantı). `40001` (serileştirme hatası) ve `57014` (`query_canceled` / ifade zaman aşımı) kodlarının bu kümede **yer almadığını** unutmayın — yeniden deneme politikanız bunları kapsıyorsa açıkça eşleştirin.
- `OPERATIONAL_NET_CODES` — Ağ hata kodları (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

Sürekli operasyonel hata fırtınalarını tespit etmek için `@omnitron-dev/titan/utils` içinden `createOperationalErrorRecorder({ windowMs?, maxErrors? })` kullanın; bu işlev `() => boolean` kayan pencereli bir sayaç döndürür (varsayılan olarak `60_000` ms başına `25` hata) — operasyonel kod kümelerini genişletmek yerine fırtına tırmanışını izler.

## Hepsini bir araya getirme {#putting-it-together}

Tipik bir yeniden deneme / telemetri deseni:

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

Hazır dayanıklılık (resilience) mekanizmaları için `@omnitron-dev/titan/utils` içindeki `retry()` ve `CircuitBreaker` yapılarını kullanın — bkz. [Dayanıklılık](../resilience/overview.md).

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

Artık panolarınız "istemci hatalarını" "sunucu hatalarından" ayrı olarak gösterebilir — ilki genellikle istemci tarafındaki hatalardır; ikincisi ise genellikle sizin tarafınızda bir sorun olduğunu gösterir.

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

## Anti-desenler {#anti-patterns}

- **`instanceof Error` temelinde yeniden deneme yapmak.** Programlama hataları (yeniden başarısız olacaklardır) ve doğrulama hataları (değişmeyeceklerdir) dahil her şeyi yakalar. Yeniden denemeden önce sınıflandırın.
- **Hata mesajlarını metin olarak eşleştirmek.** Kırılgandır. Mesaj değişirse (i18n, kütüphane yükseltmesi), sınıflandırma sessizce bozulur. Kodları kullanın.
- **`500 INTERNAL_ERROR` hatasını körü körüne yeniden denemek.** `isRetryableError(500)` `true` döndürdüğü için (yeniden denenebilir küme `408, 429, 500, 502, 503, 504, 507, 511` şeklindedir), idempotent olmayan çağrıları yeniden denerken veya 500 hataları geçici altyapı arızaları yerine uygulama hatalarını gösterdiğinde yükleminizde (predicate) `ErrorCode.INTERNAL_ERROR` kodunu açıkça hariç tutun.

→ [Hatalara Genel Bakış](./overview.md) sayfasına dönün.
