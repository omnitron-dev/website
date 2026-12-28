---
id: "tr/frontend/prism/http"
slug: "/tr/docs/frontend/prism/http"
title: "HTTP istemcisi"
description: "Tipli REST istekleri, iptal, interceptor'lar ve açık yeniden denemeler."
locale: "tr"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP istemcisi {#http-client}

`@omnitron-dev/prism/http`, sıradan HTTP API'leri için `createHttpClient` ve
paylaşılan `http` örneğini sağlar. Netron RPC istemcisinden ayrıdır.
REST uç noktaları ve indirmeler için bunu kullanın; adlandırılmış RPC servisleri
için ise [Prism'in Netron bağlamalarını](./index.md#netron-integration--omnitron-devprismnetron)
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

Sonuç; `data`, `status`, `statusText`, `headers` ve özgün `config`
alanlarını içeren `HttpResponse<T>` türündedir. Generic parametre beklenen
veri yükünü tanımlar; çalışma zamanında JSON doğrulaması yapmaz. Güvenilmeyen
veri yüklerini uygulama sınırında doğrulayın.

## İstek yüzeyi {#request-surface}

| Yöntem | Argümanlar |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL ve isteğe bağlı istek yapılandırması |
| `post`, `put`, `patch` | URL, gövde ve isteğe bağlı istek yapılandırması |
| `request` | Eksiksiz bir `HttpRequestConfig` |
| `extend` | Birleştirilmiş yapılandırmayla başka bir istemci oluşturur |
| `getConfig` | Geçerli istemci yapılandırmasını okur |

Sorgu parametreleri için `params`, istek bazlı üstbilgiler için `headers` ve
`json`, `text`, `blob` veya `arraybuffer` yanıt türleri için `responseType`
kullanın. `withCredentials` çerez kimlik bilgilerini denetler; kimlik
bilgileri farklı bir kökene gönderildiğinde sunucunun CORS ve CSRF
politikasını da yapılandırın.

## Elden çıkarma sırasında işlemi iptal etme {#cancel-work-on-disposal}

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

`HttpError`; isteğe bağlı `status`, `data`, `headers`, `cancelled` ve
`timeout` alanlarının yanı sıra isteğin `config` bilgisini de sunar. Bir ağ
hatasında HTTP durum kodu bulunmayabilir. Bu özellikleri okumadan önce
yakalanan hatanın türünü daraltın.

## Interceptor'lar ve yeniden denemeler {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` ve `addErrorInterceptor`
kaldırma işlevleri döndürür. Uzun ömürlü interceptor'ları bir kez ekleyin;
geçici olanları ise sahipleri elden çıkarıldığında kaldırın.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Yeniden deneme yapılandırması `maxRetries` (varsayılan `0`), `retryDelay`
(varsayılan üstel geri çekilme: `Math.min(1000 * 2 ** attempt, 30_000)` ms) ve
`retryCondition(error, attempt)` (varsayılan olarak ağ hatalarını, `5xx` ve
`429` yanıtlarını yeniden dener; iptal edilen veya zaman aşımına uğrayan istekleri
ise asla yeniden denemez) seçeneklerini kabul eder. Varsayılan istek `timeout`
süresi `30_000` ms'dir. Yeniden deneme politikasını işleme göre açıkça
belirleyin: bir ödeme veya oluşturma isteğini tekrarlamak yan etkiyi
yineleyebilir. Bu tür bir isteğin güvenli biçimde yeniden denenebilmesi için
idempotency anahtarı ve sunucu desteği gerekir.

İstemci yalnızca aktarım mekaniklerini sağlar, bir React önbelleği sunmaz.
Netron sunucu durumu için [Netron sorgu kancalarını](../netron/react.md)
kullanın ya da bir REST API için önbellekleme ve geçersiz kılma yönetimini
tüketici uygulamaya bırakın.
