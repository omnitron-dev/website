---
sidebar_position: 4
id: "tr/titan/resilience/timeout"
slug: "/tr/docs/titan/resilience/timeout"
title: "Zaman Aşımı"
description: "Sınırlı çağrılar — her harici bağımlılık bir bitiş süresine ihtiyaç duyar."
locale: "tr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Zaman Aşımı {#timeout}

Bir harici bağımlılığa yapılan her çağrının bir zaman aşımı olmalıdır. Zaman aşımı olmayan bir çağrı sonsuza kadar asılı kalabilir; bir istek yuvasını, bir bağlantıyı veya bir iş parçacığını meşgul tutabilir.

## `withTimeout()` — fonksiyon {#withtimeout--the-function}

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

`TimeoutOptions`, `{ timeout: number; errorMessage?: string }` şeklindedir (bkz. `utils/resilience.ts`). Zaman aşımında `withTimeout`, `name` özelliği `'TimeoutError'` olan bir `Error` ile reddeder (kontrol etmek için `isTimeoutError(e)` kullanın).

Altta yatan işlem otomatik olarak **iptal edilmez** — aşağıdaki "İptal" bölümüne bakın.

## `@Timeout` — dekoratör {#timeout--the-decorator}

`@omnitron-dev/titan/decorators`, bir `Timeout` metot yakalayıcısı (interceptor) dışa aktarır:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Metot gövdesini bir zaman aşımı içine sarar. `withTimeout` gibi, altta yatan işlemi iptal etmez.

## İptal {#cancellation}

Altta yatan işlemi iptal etmeyen bir zaman aşımı yalnızca sonucu *yok sayar* — işlem çalışmaya ve kaynakları tutmaya devam eder. İşbirlikçi iptal (cooperative cancellation) için bir `AbortSignal` geçin:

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

İptal (abort) desteği olmayan kütüphanelerde işlem arka planda tamamlanana kadar çalışır. Metodunuz yine de zaman aşımı hatasını döndürür.

## Zaman aşımı seçimi {#choosing-a-timeout}

Zaman aşımı süresi, beklediğiniz en kötü meşru gecikmeden artı bir güvenlik payından daha uzun olmalıdır:

| İşlem                                      | Makul aralık      |
| ------------------------------------------ | ----------------- |
| Önbellek araması                           | 100 ms            |
| Küme içi RPC                               | 1–5 s             |
| Harici HTTP API                            | 5–30 s            |
| Uzun süren upstream                        | 60 s+             |

Çok kısa → meşru yavaş yollarda gereksiz zaman aşımları.
Çok uzun → bağımlılık asılı kaldığında kaynak tükenmesi.

Önce ölçüm yapın; zaman aşımını p99.9 × 2 olarak belirleyin.

## Basamaklı zaman aşımları {#cascading-timeouts}

Bir zincirdeki (servisiniz → A → B → C) zaman aşımı, zincir boyunca *en kısa* süredir. İçteki C'nin 30 sn ve sizin servisinizin 10 sn zaman aşımı varsa, kullanıcı 10 sn görür ve siz C'nin arka planda hâlâ çalıştığını görürsünüz.

Örüntü: bitiş sürelerini (deadline) aşağı doğru aktarın. İç zaman aşımlarını dıştakilerden belirli bir pay kadar daha kısa tutun.

## Zaman aşımlarını tespit etme {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-pattern'ler {#anti-patterns}

- **Dışa giden çağrılarda zaman aşımı olmaması.** Dağıtık sistemlerdeki en yaygın production hatası.
- **Her yerde aynı zaman aşımı.** Önbellek aramasında 30 sn zaman aşımı anlamsızdır; uzun bir yüklemede 5 sn zaman aşımı ise hatalıdır. Süreyi işleme göre belirleyin.
- **Zaman aşımı var ama iptal yok.** Framework döner; işlem çalışmaya devam eder. Kaynaklar birikir. Abort sinyallerini kullanın.
- **`TimeoutError` yakalayıp devam etmek.** Zaman aşımına uğrayan bir işlem arka planda yine de tamamlanabilir. Hatayı yakalamak, her iki yol da çalıştığında yinelenen yan etkilere yol açabilir.

→ [Dayanıklılık Genel Bakış](./overview.md) sayfasına dönün.
