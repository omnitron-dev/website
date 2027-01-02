---
id: "tr/frontend/prism/http"
slug: "/tr/docs/frontend/prism/http"
title: "HTTP istemcisi"
description: "Tipli REST istekleri, iptal yönetimi, kesiciler ve açık yeniden denemeler."
locale: "tr"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# HTTP istemcisi {#http-client}

`@omnitron-dev/prism/http`, standart HTTP API'leri için `createHttpClient` işlevini ve paylaşılan `http` örneğini sağlar. Netron RPC istemcisinden ayrıdır. REST uç noktaları ve indirmeler için bu paketi; adlandırılmış RPC servisleri için ise [Prism'in Netron bağlamalarını](./index.md#netron-integration--omnitron-devprismnetron) kullanın.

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

Sonuç; `data`, `status`, `statusText`, `headers` (anahtarları küçük harfe normalize edilmiş) ve orijinal `config` alanlarını içeren bir `HttpResponse<T>` nesnesidir. Generic tür beklenen yükü tanımlar; çalışma zamanında JSON doğrulaması yapmaz. Güvenilmeyen verileri uygulama sınırında doğrulayın.

İstek `data` alanı her zaman `JSON.stringify` ile serileştirilir — `FormData`, `Blob`, `URLSearchParams` ve ham metin gövdeleri olduğu gibi aktarılmaz (çok parçalı yüklemeler veya ikili istek gövdeleri için yerleşik `fetch` API'sini kullanın). Otomatik `Content-Type: application/json` kontrolü küçük harfli `headers['content-type']` değerini sınar. `responseType` değeri `'json'` olduğunda, okunamayan veya JSON olmayan bir yanıt gövdesi artık sessizce `data: null` döndürmek ya da 2xx yanıtını yeniden oynatmak yerine, HTTP durum kodunu taşıyan bir `HttpError` ile reddedilir.

## İstek arayüzü {#request-surface}

| Yöntem | Argümanlar |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL ve isteğe bağlı istek yapılandırması |
| `post`, `put`, `patch` | URL, gövde ve isteğe bağlı istek yapılandırması |
| `request` | Eksiksiz bir `HttpRequestConfig` |
| `extend` | Birleştirilmiş yapılandırmayla yeni bir istemci oluşturur |
| `getConfig` | Mevcut istemci yapılandırmasını okur |

`createHttpClient`; `baseUrl`, `headers`, `timeout` (varsayılan `30_000` ms), `retry`, `withCredentials` (varsayılan `false`, `credentials: 'same-origin'` seçeneğine karşılık gelir) ve başlangıç `requestInterceptors`, `responseInterceptors` ile `errorInterceptors` ayarlarını kabul eder. İstek bazlı yapılandırma (`HttpRequestConfig`) ise sorgu parametreleri için `params`, `headers`, `responseType` (`json`, `text`, `blob` veya `arraybuffer`), `rawResponse` (yanıt ayrıştırmayı atlamak için) ve `tags` (çağıran meta verileri) alanlarını ekler. `withCredentials: true` ayarı farklı bir kaynağa istek attığında sunucunun CORS ve CSRF politikalarını mutlaka yapılandırın. `extend()` üst istemcinin mevcut kesicilerinin anlık görüntüsünü alır ve `headers` alanını sığ şekilde birleştirir (iç içe `retry` seçeneklerini derinlemesine birleştirmez).

## Kaynak serbest bırakıldığında işi iptal etme {#cancel-work-on-disposal}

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

`HttpError`, çalışma zamanı sınıfı yerine bir TypeScript arayüzüdür (yakalanan değerleri `err instanceof Error && err.name === 'HttpError'` ile daraltın); isteğe bağlı `status`, `statusText`, `data`, `headers`, `cancelled` ve `timeout` alanlarının yanı sıra isteğin `config` bilgisini sunar. `timeout` her deneme için ayrı uygulanır (`fetch` çağrısını ve yanıt gövdesinin okunmasını kapsar; yeniden deneme bekleme sürelerinden önce temizlenir), `signal` ise hem yanıt gövdesi okunurken hem de yeniden deneme bekleme süreleri boyunca etkin kalır. Bir ağ hatasında HTTP durum kodu bulunmayabilir. Bu özellikleri okumadan önce yakalanan değeri tür açısından daraltın.

## Kesiciler ve yeniden denemeler {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` ve `addErrorInterceptor` yöntemleri kaldırma işlevleri döndürür. Uzun ömürlü kesicileri bir kez tanımlayın; geçici olanları ise sahipleri serbest bırakıldığında kaldırın. İstek kesicileri her yeniden denemede tekrar çalışır; hata kesicileri ise yalnızca yeniden denemeler tükendikten sonra çalışır ve hatayı her zaman yeniden fırlatır (kurtarma amaçlı yedek bir yanıt döndüremezler).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Yeniden deneme yapılandırması `maxRetries` (varsayılan `0`), `retryDelay` (varsayılan üstel geri çekilme `Math.min(1000 * 2 ** attempt, 30_000)` ms) ve `retryCondition(error, attempt)` seçeneklerini kabul eder. Yeniden denemeler etkinleştirildiğinde varsayılan `retryCondition`, ağ hatalarında, `5xx` ve `429` durumlarında **yalnızca güvenli HTTP yöntemlerini (`GET`, `HEAD`, `OPTIONS`)** yeniden dener (iptal edilen veya zaman aşımına uğrayan istekleri, 2xx gövde ayrıştırma hatalarını ya da yanıt kesicisi hatalarını asla yeniden denemez). Yazma işlemlerinin (`POST`, `PUT`, `PATCH`, `DELETE`) güvenli biçimde tekrarlanabilmesi için çağıran tarafından açık bir `retryCondition` tanımlanması ve sunucu tarafında idempotency desteği bulunması gerekir. Varsayılan istek `timeout` süresi `30_000` ms'dir.

İstemci bir React önbelleği değil, aktarım mekanizması sağlar. Netron sunucu durumu için [Netron sorgu kancalarını](../netron/react.md) kullanın veya bir REST API söz konusu olduğunda önbellekleme ile önbellek geçersiz kılma sorumluluğunu tüketen uygulamaya bırakın.
