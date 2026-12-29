---
sidebar_position: 4
id: "tr/titan/resilience/timeout"
slug: "/tr/docs/titan/resilience/timeout"
title: "Zaman Aşımı"
description: "Sınırlandırılmış çağrılar — her harici bağımlılığın bir zaman sınırı olmalıdır."
locale: "tr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Zaman Aşımı {#timeout}

Harici bir bağımlılığa yapılan her çağrının bir zaman aşımı olmalıdır. Zaman aşımı olmayan bir çağrı sonsuza kadar askıda kalabilir; bir istek yuvasını, bir bağlantıyı veya bir çalışan iş parçacığını (worker thread) meşgul tutabilir.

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

`TimeoutOptions`, `{ timeout: number; errorMessage?: string }` şeklindedir (bkz. `utils/resilience.ts`; uyumlu bir zaman aşımı hatasını manuel olarak oluşturmak için `createTimeoutError(message)` kullanın). Zaman aşımı durumunda `withTimeout`, `name` özelliği `'TimeoutError'` olan bir `Error` ile reddedilir (`e instanceof Error && isTimeoutError(e)` ile kontrol edin). Girdi promise'i çözüldüğü veya reddedildiği anda dahili zaman sınırı zamanlayıcısı hemen temizlenir; bu nedenle hızlı çağrılar bekleyen zamanlayıcıları açık bırakmaz.

Temel alınan işlem otomatik olarak iptal **edilmez** — aşağıdaki "İptal" bölümüne bakın.

## `@Timeout` — dekoratör {#timeout--the-decorator}

`@omnitron-dev/titan/decorators`, bir `Timeout` metot yakalayıcısı (interceptor) dışa aktarır (varsayılan `ms: 5_000`; süre dolduğunda `@omnitron-dev/titan/decorators` içindeki `TimeoutError` sınıfını fırlatır):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Metot gövdesini bir zaman aşımı içine sarar. `withTimeout` gibi, temel alınan işlemi iptal etmez.

## İptal {#cancellation}

Temel alınan işlemi iptal etmeyen bir zaman aşımı yalnızca sonucu *yok sayar* — işlem çalışmaya devam ederek kaynakları tutar. İşbirlikçi iptal (cooperative cancellation) için bir `AbortSignal` geçin:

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

İptal desteği olmayan kütüphaneler için işlem arka planda tamamlanana kadar çalışır. Metodunuz yine de zaman aşımı hatasını döndürür.

## Zaman aşımı seçimi {#choosing-a-timeout}

Zaman aşımı süresi, beklediğiniz en kötü meşru gecikmeden pay bırakılarak daha uzun olmalıdır:

| İşlem                                      | Makul aralık      |
| ------------------------------------------ | ----------------- |
| Önbellek araması                           | 100 ms            |
| Küme içi RPC                               | 1–5 sn            |
| Harici HTTP API                            | 5–30 sn           |
| Uzun süren üst akış (upstream)             | 60 sn+            |

Çok kısa → meşru yavaş yollarda sahte zaman aşımları.
Çok uzun → bağımlılık askıda kaldığında kaynak tükenmesi.

Önce ölçüm yapın; p99.9 × 2 değerinde bir zaman aşımı seçin.

## Kademeli zaman aşımları {#cascading-timeouts}

Bir zincirdeki (servisiniz → A → B → C) zaman aşımı, zincir boyunca *en küçük* olanıdır. İçteki C'nin 30 sn ve servisinizin 10 sn zaman aşımı varsa, kullanıcı 10 sn görür ve siz C'nin arka planda hâlâ çalıştığını görürsünüz.

Örüntü: zaman sınırlarını aşağıya iletin. İçteki zaman aşımlarını dıştakilerden biraz pay bırakarak daha kısa tutun.

## Zaman aşımlarını tespit etme {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Giden çağrılarda zaman aşımı olmaması.** Dağıtık sistemlerdeki en yaygın üretim hatasıdır.
- **Her yerde aynı zaman aşımı.** Bir önbellek aramasında 30 sn zaman aşımı anlamsızdır; uzun bir yüklemede 5 sn zaman aşımı ise hatalıdır. İşleme göre belirleyin.
- **Zaman aşımı var ama iptal yok.** Çatı (framework) döner; işlem çalışmaya devam eder. Kaynaklar birikir. İptal sinyallerini kullanın.
- **`TimeoutError` yakalayıp devam etmek.** Zaman aşımına uğramış bir işlem arka planda yine de tamamlanabilir. Hatayı yakalamak, her iki yol da çalıştığında yinelenen yan etkilere yol açabilir.

→ [Dayanıklılık Genel Bakış](./overview.md) sayfasına dönün.
