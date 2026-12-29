---
sidebar_position: 4
id: "tr/titan/resilience/timeout"
slug: "/tr/docs/titan/resilience/timeout"
title: "Zaman Aşımı"
description: "Sınırlandırılmış çağrılar — her harici bağımlılığın bir son süresi olmalıdır."
locale: "tr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Zaman Aşımı {#timeout}

Harici bir bağımlılığa yapılan her çağrının bir zaman aşımı olmalıdır. Zaman aşımı olmayan bir çağrı sonsuza kadar asılı kalabilir; bir istek yuvasını, bir bağlantıyı veya bir worker iş parçacığını (thread) meşgul tutabilir.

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

`TimeoutOptions`, `{ timeout: number; errorMessage?: string }` yapısındadır (`utils/resilience.ts` dosyasına bakın). Zaman aşımında `withTimeout`, `name` özelliği `'TimeoutError'` olan bir `Error` ile reddedilir (kontrol etmek için `isTimeoutError(e)` kullanın). Dahili son süre zamanlayıcısı, girdi promise'ı resolve veya reject olduğu anda hemen temizlenir; böylece hızlı çağrılar bekleyen zamanlayıcılar bırakmaz.

Alttaki işlem otomatik olarak iptal **edilmez** — aşağıdaki "İptal" bölümüne bakın.

## `@Timeout` — dekoratör {#timeout--the-decorator}

`@omnitron-dev/titan/decorators`, bir `Timeout` metot yakalayıcısı (interceptor) dışa aktarır:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Metot gövdesini bir zaman aşımı ile sarmalar. `withTimeout` gibi alttaki işlemi iptal etmez.

## İptal {#cancellation}

Alttaki işlemi iptal etmeyen bir zaman aşımı yalnızca sonucu *yok sayar* — işlem çalışmaya ve kaynakları tutmaya devam eder. İşbirlikçi iptal (cooperative cancellation) için bir `AbortSignal` geçirin:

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

Abort desteği olmayan kütüphaneler için işlem arka planda tamamlanana kadar çalışır. Metodunuz yine de zaman aşımı hatasını döndürür.

## Zaman aşımı seçimi {#choosing-a-timeout}

Bir zaman aşımı, beklediğiniz en kötü meşru gecikme süresinden artı bir güvenlik payı kadar uzun olmalıdır:

| İşlem                     | Makul aralık |
| ------------------------- | ------------ |
| Önbellek araması          | 100 ms       |
| Küme içi (in-cluster) RPC | 1–5 s        |
| Harici HTTP API           | 5–30 s       |
| Uzun süren upstream       | 60 s+        |

Çok kısa → meşru yavaş yollarda sahte zaman aşımları.
Çok uzun → bağımlılık askıda kaldığında kaynak tükenmesi.

Önce ölçün; zaman aşımını p99.9 × 2 olarak belirleyin.

## Basamaklı zaman aşımları {#cascading-timeouts}

Bir zincirdeki (servisiniz → A → B → C) zaman aşımı, zincir boyunca *minimum* olandır. İçteki C'nin 30 sn ve servisinizin 10 sn zaman aşımı varsa, kullanıcı 10 sn görür ve siz C'nin arka planda hâlâ çalıştığını görürsünüz.

Desen: son süreleri (deadline) aşağı doğru iletin. İçteki zaman aşımlarını dıştakilerden belirli bir pay kadar daha kısa tutun.

## Zaman aşımlarını tespit etme {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Kaçınılması gerekenler {#anti-patterns}

- **Dışa giden çağrılarda zaman aşımı olmaması.** Dağıtık sistemlerdeki en yaygın üretim hatasıdır.
- **Her yerde aynı zaman aşımını kullanmak.** Önbellek aramasında 30 sn zaman aşımı anlamsızdır; uzun bir yüklemede 5 sn zaman aşımı ise hatalıdır. İşleme göre ayarlayın.
- **Zaman aşımı olup iptal olmaması.** Çatı (framework) döner; işlem çalışmaya devam eder. Kaynaklar birikir. Abort sinyalleri kullanın.
- **`TimeoutError` yakalayıp devam etmek.** Zaman aşımına uğrayan bir işlem arka planda yine de tamamlanabilir. Hatayı yakalamak, her iki yol da çalıştığında yinelenen yan etkilere yol açabilir.

→ [Dayanıklılık Genel Bakış](./overview.md) sayfasına dönün.
