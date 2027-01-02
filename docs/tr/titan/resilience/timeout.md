---
sidebar_position: 4
id: "tr/titan/resilience/timeout"
slug: "/tr/docs/titan/resilience/timeout"
title: "Zaman aşımı"
description: "Sınırlı çağrılar — her harici bağımlılığın bir son süresi olmalıdır."
locale: "tr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Zaman aşımı {#timeout}

Her harici bağımlılık çağrısının bir zaman aşımı olmalıdır. Zaman aşımı olmayan bir çağrı sonsuza kadar asılı kalabilir; bir istek yuvasını, bir bağlantıyı veya bir iş parçacığını (worker thread) meşgul tutabilir.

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

`TimeoutOptions`, `{ timeout: number; errorMessage?: string }` şeklindedir (bkz. `utils/resilience.ts`; eşleşen bir zaman aşımı hatasını manuel olarak oluşturmak için `createTimeoutError(operation, timeoutMs)` kullanın). Zaman aşımında `withTimeout`, `name` özelliği `'TimeoutError'` olan bir `Error` ile reddedilir (`e instanceof Error && isTimeoutError(e)` ile denetleyin). Dahili son süre zamanlayıcısı, girdi promise'i çözüldüğü veya reddedildiği anda hemen temizlenir; böylece hızlı çağrılar bekleyen zamanlayıcıları açık bırakmaz.

Altta yatan işlem **otomatik olarak iptal edilmez** — aşağıdaki "İptal" bölümüne bakın.

## `@Timeout` — dekoratör {#timeout--the-decorator}

`@omnitron-dev/titan/decorators`, bir `Timeout` metot kesicisi (interceptor) dışa aktarır (varsayılan `ms: 5_000`, süre dolduğunda `@omnitron-dev/titan/decorators` paketinin `TimeoutError` sınıfını fırlatır):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Metot gövdesini bir zaman aşımıyla sarmalar. `withTimeout` gibi, altta yatan işlemi iptal etmez.

## İptal {#cancellation}

Altta yatan işlemi iptal etmeyen bir zaman aşımı yalnızca sonucu *görmezden gelir* — işlem çalışmaya devam ederek kaynakları tutar. İşbirlikçi iptal (cooperative cancellation) için bir `AbortSignal` geçirin:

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

Abort desteği olmayan kütüphanelerde işlem arka planda tamamlanana kadar çalışır. Metodunuz yine de zaman aşımı hatasını döndürür.

## Zaman aşımı seçimi {#choosing-a-timeout}

Bir zaman aşımı, beklediğiniz en kötü meşru gecikmeden artı bir pay kadar uzun olmalıdır:

| İşlem                                      | Makul aralık      |
| ------------------------------------------ | ----------------- |
| Önbellek araması                           | 100 ms            |
| Küme içi RPC                               | 1–5 sn            |
| Harici HTTP API                            | 5–30 sn           |
| Uzun süren yukarı akış (upstream)          | 60 sn+            |

Çok kısa → meşru yavaş yollarda sahte zaman aşımları.
Çok uzun → bağımlılık asılı kaldığında kaynak tükenmesi.

Önce ölçüm yapın; p99.9 × 2 değerinde bir zaman aşımı seçin.

## Zincirleme zaman aşımları {#cascading-timeouts}

Bir zincirdeki zaman aşımı (sizin servisiniz → A → B → C), zincir boyunca olan *en küçük* değerdir. İçteki C'nin zaman aşımı 30 sn ve sizin servisinizin zaman aşımı 10 sn ise, kullanıcı 10 sn görür ve C arka planda çalışmaya devam eder.

Kalıp: son süreleri (deadline) aşağıya aktarın. İçteki zaman aşımlarını dıştakilerden belirli bir pay kadar daha kısa tutun.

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

## Anti-kalıplar {#anti-patterns}

- **Giden çağrılarda zaman aşımı olmaması.** Dağıtık sistemlerde en yaygın üretim hatasıdır.
- **Her yerde aynı zaman aşımını kullanmak.** Bir önbellek aramasında 30 sn zaman aşımı anlamsızdır; uzun bir yüklemede 5 sn zaman aşımı ise hatalıdır. İşleme göre ayarlayın.
- **Zaman aşımı var ama iptal yok.** Çatı dönüş yapar; işlem çalışmaya devam eder. Kaynaklar birikir. Abort sinyalleri kullanın.
- **`TimeoutError` hatasını yakalayıp devam etmek.** Zaman aşımına uğramış bir işlem arka planda yine de tamamlanabilir. Hatayı yakalamak, her iki yol da çalıştığında mükerrer yan etkilere yol açabilir.

→ [Dayanıklılığa Genel Bakış](./overview.md) sayfasına dönün.
