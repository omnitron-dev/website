---
id: "tr/frontend/prism/http"
slug: "/tr/docs/frontend/prism/http"
title: "HTTP istemcisi"
description: "Tiplendirilmiş REST istekleri, iptal yönetimi, yakalayıcılar ve açık yeniden deneme politikaları."
locale: "tr"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTP istemcisi {#http-client}

`@omnitron-dev/prism/http`, standart HTTP API'leri için `createHttpClient` fonksiyonunu ve paylaşılan `http`
örneğini sağlar. Netron RPC istemcisinden ayrıdır.
REST uç noktaları ve indirmeler için bunu kullanın; adlandırılmış RPC servisleri için ise
[Prism'in Netron bağlayıcılarını](./index.md#netron-integration--omnitron-devprismnetron)
kullanın.

## İstek gönderme {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

Sonuç; `data`, `status`, `statusText`, `headers` (küçük harfli anahtarlara normalleştirilmiş) ve orijinal `config` alanlarını içeren `HttpResponse<T>` nesnesidir. Generic tür beklenen yükü (payload) tanımlar; çalışma zamanında JSON doğrulaması yapmaz. Güvenilmeyen yükleri uygulama sınırında doğrulayın.

İstek `data` alanı her zaman `JSON.stringify` ile serileştirilir — `FormData`, `Blob`,
`URLSearchParams` ve ham dize gövdeleri olduğu gibi iletilmez (çok parçalı yüklemeler veya ikili istek gövdeleri için yerel `fetch` kullanın). Otomatik
`Content-Type: application/json` kontrolü küçük harfli `headers['content-type']` başlığını test eder.
`responseType` değeri `'json'` olduğunda, JSON olmayan bir yanıt gövdesi hata fırlatmak yerine sessizce `data: null` ile sonuçlanır.

## İstek arayüzü {#request-surface}

| Metot | Argümanlar |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL ve isteğe bağlı istek yapılandırması |
| `post`, `put`, `patch` | URL, gövde ve isteğe bağlı istek yapılandırması |
| `request` | Tam bir `HttpRequestConfig` |
| `extend` | Birleştirilmiş yapılandırmayla başka bir istemci oluşturur |
| `getConfig` | Mevcut istemci yapılandırmasını okur |

`createHttpClient`; `baseUrl`, `headers`, `timeout` (varsayılan `30_000` ms),
`retry`, `withCredentials` (varsayılan `false`, `credentials: 'same-origin'` ile eşlenir)
ve başlangıç için `requestInterceptors`, `responseInterceptors` ile `errorInterceptors` seçeneklerini kabul eder.
İstek bazlı yapılandırma (`HttpRequestConfig`) ise sorgu parametreleri için `params`,
`headers`, `responseType` (`json`, `text`, `blob` veya `arraybuffer`),
`rawResponse` (yanıt ayrıştırmasını atlar) ve `tags` (çağıran üst verisi) alanlarını ekler. `withCredentials: true` ayarı farklı bir kökene (origin) istek gönderdiğinde sunucunun CORS ve CSRF politikalarını yapılandırın. `extend()` üst istemcinin mevcut yakalayıcılarının anlık görüntüsünü alır ve `headers` alanını sığ şekilde birleştirir (iç içe `retry` seçeneklerini derinlemesine birleştirmez).

## Sonlandırma sırasında işlemi iptal etme {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError`, bir çalışma zamanı sınıfından ziyade bir TypeScript arayüzüdür (yakalanan değerleri
`err instanceof Error && err.name === 'HttpError'` ile daraltın); isteğe bağlı `status`, `statusText`, `data`, `headers`, `cancelled` ve `timeout`
alanlarının yanı sıra istek `config` nesnesini de sunar. Bir ağ hatasının HTTP durum kodu olmayabilir.
Bu özellikleri okumadan önce yakalanan değerin türünü daraltın.

## Yakalayıcılar ve yeniden denemeler {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` ve `addErrorInterceptor`
kaldırma fonksiyonları döndürür. Uzun ömürlü yakalayıcıları bir kez ekleyin; geçici olanları ise sahipleri sonlandırıldığında kaldırın. İstek yakalayıcıları her yeniden deneme girişiminde tekrar çalışır; hata yakalayıcıları yalnızca yeniden denemeler tükendikten sonra çalışır ve hatayı her zaman yeniden fırlatır (kurtarma amaçlı bir yanıtı yerine koyamazlar).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Yeniden deneme yapılandırması `maxRetries` (varsayılan `0`), `retryDelay`
(varsayılan üstel geri çekilme `Math.min(1000 * 2 ** attempt, 30_000)` ms) ve
`retryCondition(error, attempt)` (varsayılan olarak ağ hatalarını, `5xx` ve
`429` yanıtlarını yeniden denerken iptal edilen veya zaman aşımına uğrayan istekleri asla yeniden denemez) seçeneklerini kabul eder. Varsayılan
istek `timeout` süresi `30_000` ms'dir. Yeniden deneme politikasını işlem için açıkça belirleyin: bir ödeme veya oluşturma isteğini tekrarlamak yan etkinin çoğalmasına yol açabilir. Bu tür bir isteğin güvenli şekilde yeniden denenebilmesi için eşgüçlülük (idempotency) anahtarı ve sunucu desteği gerekir.

İstemci bir React önbelleği değil, aktarım mekaniği sağlar. Netron sunucu durumu için
[Netron sorgu kancalarını](../netron/react.md) kullanın veya bir REST API için önbellekleme ve geçersiz kılma sorumluluğunu tüketen uygulamaya bırakın.
