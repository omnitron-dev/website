---
id: "tr/frontend/prism/http"
slug: "/tr/docs/frontend/prism/http"
title: "HTTP istemcisi"
description: "Tipli REST istekleri, iptal yönetimi, kesiciler (interceptors) ve açık yeniden deneme politikaları."
locale: "tr"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# HTTP istemcisi {#http-client}

`@omnitron-dev/prism/http`, standart HTTP API'leri için `createHttpClient` ve paylaşılan `http` örneğini sağlar. Netron RPC istemcisinden ayrıdır. REST uç noktaları ve indirmeler için bu modülü, adlandırılmış RPC servisleri için ise [Prism'in Netron bağlayıcılarını](./index.md#netron-integration--omnitron-devprismnetron) kullanın.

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

Sonuç; `data`, `status`, `statusText`, `headers` ve orijinal `config` alanlarını içeren `HttpResponse<T>` nesnesidir. Generic tip beklenen yükü (payload) tanımlar; çalışma zamanında JSON doğrulaması yapmaz. Güvenilmeyen yükleri uygulama sınırında doğrulayın.

## İstek yüzeyi {#request-surface}

| Yöntem | Argümanlar |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL ve isteğe bağlı istek yapılandırması |
| `post`, `put`, `patch` | URL, gövde (body) ve isteğe bağlı istek yapılandırması |
| `request` | Eksiksiz bir `HttpRequestConfig` |
| `extend` | Birleştirilmiş yapılandırmayla yeni bir istemci oluşturur |
| `getConfig` | Mevcut istemci yapılandırmasını okur |

Sorgu parametreleri için `params`, istek bazlı üstbilgiler için `headers` ve yanıt biçimi olarak `json`, `text`, `blob` veya `arraybuffer` belirtmek için `responseType` kullanın. `withCredentials` çerez kimlik bilgilerini kontrol eder; kimlik bilgileri farklı bir kaynak (origin) üzerinden gönderiliyorsa sunucunun CORS ve CSRF politikasını da buna göre yapılandırın.

## Kapanışta işlemleri iptal etme {#cancel-work-on-disposal}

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

`HttpError`; isteğe bağlı `status`, `data`, `headers`, `cancelled` ve `timeout` alanlarının yanı sıra isteğin `config` bilgisini de sunar. Bir ağ hatasında HTTP durum kodu bulunmayabilir. Bu özellikleri okumadan önce yakalanan hatanın tipini daraltın (type narrowing).

## Kesiciler (interceptors) ve yeniden denemeler {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` ve `addErrorInterceptor` işlevleri birer kaldırma fonksiyonu döndürür. Uzun ömürlü kesicileri bir kez kaydedin; geçici olanları ise sahibi sonlandırıldığında kaldırın.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Yeniden deneme yapılandırması `maxRetries`, `retryDelay` ve `retryCondition(error, attempt)` seçeneklerini kabul eder. Yeniden deneme politikasını işleme göre açıkça belirleyin: bir ödeme veya oluşturma isteğini tekrarlamak yan etkilerin yinelenmesine yol açabilir. Bu tür bir isteği güvenle yeniden deneyebilmek için bir eşgüçlülük (idempotency) anahtarı ve sunucu desteği gerekir.

İstemci bir React önbelleği değil, aktarım mekaniği sağlar. Netron sunucu durumu için [Netron sorgu hook'larını](../netron/react.md) kullanın veya bir REST API için önbellekleme ve geçersiz kılma (invalidation) sorumluluğunu tüketen uygulamaya bırakın.
