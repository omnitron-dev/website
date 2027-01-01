---
id: "tr/frontend/prism/http"
slug: "/tr/docs/frontend/prism/http"
title: "HTTP istemcisi"
description: "Tiplenmiş REST istekleri, iptal desteği, interceptor'lar ve açık yeniden denemeler."
locale: "tr"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP istemcisi {#http-client}

`@omnitron-dev/prism/http`, sıradan HTTP API'leri için `createHttpClient` fonksiyonunu ve paylaşılan `http` örneğini sunar. Netron RPC istemcisinden ayrıdır. REST uç noktaları ve indirmeler için bunu kullanın; adlandırılmış RPC servisleri için ise [Prism'in Netron bağlamalarını](./index.md#netron-integration--omnitron-devprismnetron) kullanın.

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

Sonuç; `data`, `status`, `statusText`, `headers` (anahtarları küçük harfe normalize edilmiş) ve orijinal `config` alanlarını içeren `HttpResponse<T>` nesnesidir. Generic parametre beklenen yükü (payload) tanımlar; çalışma zamanında JSON doğrulaması yapmaz. Güvenilmeyen yükleri uygulama sınırında doğrulayın.

İstek `data` verisi her zaman `JSON.stringify` ile serileştirilir — `FormData`, `Blob`, `URLSearchParams` ve ham dize (string) gövdeler olduğu gibi geçirilmez (çok parçalı yüklemeler veya ikili istek gövdeleri için yerel `fetch` kullanın). Otomatik `Content-Type: application/json` kontrolü küçük harfli `headers['content-type']` değerini test eder. `responseType` değeri `'json'` olduğunda, okunamayan veya JSON olmayan bir yanıt gövdesi artık HTTP durum kodunu taşıyan bir `HttpError` ile reddedilir (hiçbir zaman sessizce `data: null` döndürmez ve 2xx yanıtını yeniden oynatmaz).

## İstek arayüzü {#request-surface}

| Yöntem | Argümanlar |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL ve isteğe bağlı istek yapılandırması |
| `post`, `put`, `patch` | URL, gövde ve isteğe bağlı istek yapılandırması |
| `request` | Tam bir `HttpRequestConfig` |
| `extend` | Birleştirilmiş yapılandırmayla yeni bir istemci oluşturur |
| `getConfig` | Mevcut istemci yapılandırmasını okur |

`createHttpClient`; `baseUrl`, `headers`, `timeout` (varsayılan `30_000` ms), `retry`, `withCredentials` (varsayılan `false`, `credentials: 'same-origin'` ayarına karşılık gelir) ve başlangıç `requestInterceptors`, `responseInterceptors` ve `errorInterceptors` seçeneklerini kabul eder. İstek bazlı yapılandırma (`HttpRequestConfig`) ise sorgu parametreleri için `params`, `headers`, `responseType` (`json`, `text`, `blob` veya `arraybuffer`), `rawResponse` (yanıt ayrıştırmayı atla) ve `tags` (çağıran üst verisi) alanlarını ekler. `withCredentials: true` ayarı farklı bir kaynağa (cross-origin) istek attığında sunucunun CORS ve CSRF politikasını mutlaka yapılandırın. `extend()` üst istemcinin mevcut interceptor'larının anlık görüntüsünü alır ve `headers` alanını sığ şekilde (shallow-merge) birleştirir (iç içe `retry` seçeneklerini derinlemesine birleştirmez).

## Temizleme sırasında işi iptal etme {#cancel-work-on-disposal}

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

`HttpError`, çalışma zamanı sınıfı değil bir TypeScript arayüzüdür (yakalanan değerleri `err instanceof Error && err.name === 'HttpError'` ile daraltın); isteğe bağlı `status`, `statusText`, `data`, `headers`, `cancelled` ve `timeout` alanlarının yanı sıra istek `config` nesnesini sunar. Hem `signal` hem de `timeout`, yanıt gövdesi okunurken ve yeniden deneme bekleme (backoff) süreleri boyunca etkin kalır. Bir ağ hatasının HTTP durum kodu olmayabilir. Bu özellikleri okumadan önce yakalanan değeri daraltın.

## Interceptor'lar ve yeniden denemeler {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` ve `addErrorInterceptor` kaldırma fonksiyonları döndürür. Uzun ömürlü interceptor'ları bir kez kaydedin; geçici olanları ise sahipleri temizlendiğinde kaldırın. İstek interceptor'ları her yeniden denemede tekrar çalışır; hata interceptor'ları yalnızca tüm yeniden deneme hakları tükendikten sonra çalışır ve her zaman hatayı yeniden fırlatır (kurtarma yanıtı ikame edemezler).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Yeniden deneme yapılandırması `maxRetries` (varsayılan `0`), `retryDelay` (varsayılan üstel geri çekilme `Math.min(1000 * 2 ** attempt, 30_000)` ms) ve `retryCondition(error, attempt)` seçeneklerini kabul eder. Yeniden denemeler etkinleştirildiğinde, varsayılan `retryCondition` ağ hatalarında, `5xx` ve `429` durumlarında **yalnızca güvenli HTTP yöntemlerini (`GET`, `HEAD`, `OPTIONS`)** yeniden dener (iptal edilen veya zaman aşımına uğrayan istekleri, 2xx gövde ayrıştırma hatalarını veya yanıt interceptor hatalarını asla yeniden denemez). Yazma işlemleri (`POST`, `PUT`, `PATCH`, `DELETE`), tekrar oynatmanın güvenli olabilmesi için çağıran tarafından açık bir `retryCondition` ve sunucu tarafında idempotency desteği gerektirir. Varsayılan istek `timeout` değeri `30_000` ms'dir.

İstemci bir React önbelleği değil, aktarım mekanizması sağlar. Netron sunucu durumu için [Netron sorgu hook'larını](../netron/react.md) kullanın veya bir REST API için önbellekleme ve geçersiz kılma (invalidation) sorumluluğunu tüketen uygulamaya bırakın.
