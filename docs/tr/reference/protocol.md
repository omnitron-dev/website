---
id: "tr/reference/protocol"
slug: "/tr/docs/reference/protocol"
title: "Protokol ve HTTP temel bileşenleri"
description: "Sunucu ve tarayıcı istemcileri tarafından kullanılan paylaşılan iletişim sözleşmeleri ve HTTP altyapısı."
locale: "tr"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Protokol ve HTTP temel bileşenleri {#protocol-and-http-primitives}

İki paket, Titan ve tarayıcı istemcisi tarafından paylaşılan tanımları barındırır.
Çoğu uygulama daha üst düzeydeki
[sunucu](../titan/netron.md) ve [istemci](../frontend/netron/browser.md)
API'lerini kullanır. Bu paketler; bir bağdaştırıcı geliştirirken, iletişim
sözleşmesini incelerken veya uyumluluk sorunlarını tanılarken önem kazanır.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Dışa aktarım ailesi | Amaç |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser` ve `netron-react` genelinde paylaşılan tek doğruluk kaynağı (single-source-of-truth) tipli servis sözleşmeleri |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tanımlayıcı üretimi ve iletişim sınırı |
| `Definition`, `Reference` | Servis tanımları ve uzak referanslar |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Paylaşılan servis tanımlama tipleri |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paket oluşturma, işlem kodları ve akış türleri |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Küçültülmüş derlemelerin yönlendirme adlarını koruması için Titan ve tarayıcı eşleri arasında paylaşılan açık iletişim görev adları |
| `RemoteSubscriptions` | Titan `RemotePeer` ve tarayıcı `WebSocketPeer` tarafından kullanılan bağlantı başına paylaşılan abonelik koordinatörü: eşzamanlı dinleyicileri tek bir uzak `subscribe` çağrısında birleştirir, kabul edilmeden önce gelen `emit` paketlerini onaylar ve sıralı yeniden oynatma için en fazla `1000` bekleyen olayı (`maxQueued`) kuyruğa alır, ret durumunda kuyruktaki olayları atar, yeniden oynatma hatalarını `onReplayError` işleyicisine yönlendirir ve bağlantı kesildiğinde bekleyen işlemleri temizler/reddeder |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Her iki uç tarafından paylaşılan hata taksonomisi, HTTP hata yanıtı çözümlemesi ve `Retry-After` gecikme yardımcıları |
| `TitanError`, `AggregateError`, `ErrorPool` | Yapılandırılmış hatalar (`TitanError.responseStatus`, ham HTTP aktarım durumunu eşlenen `httpStatus` değerinden ayrı tutar ve RPC iletişim zarflarının dışında bırakılır) |
| `createError`, `ensureError`, `isErrorCode` | Hata oluşturma ve tür daraltma |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Çağırıcılar ve aktarımlar için sınıflandırma |
| `getErrorName`, `getDefaultMessage` | Kararlı adlar ve yedek açıklamalar |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

Paketin herhangi bir çalışma zamanı bağımlılığı yoktur. Yalnızca sayısal sabitlerden oluşan
bir kümeden ibaret değildir: servis tanımları, paket biçimleri ve hata hiyerarşisi de
paylaşılır. Mevcut kaynak ağacındaki tam dışa aktarımlar için
[API dizinine](./api-index.mdx) göz atın.

Uyumlu bir paket, kimlik doğrulaması sağlamaz veya bir iş yükünü doğrulamaz.
Bu sorumlulukları belgelenmiş sınırlarında tutun.
Mevcut bir işlem koduna özel anlamlar yüklemeyin; her türlü protokol uzantısı
üzerinde her iki eşin de uzlaşması gerekir.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Dışa aktarım | Sorumluluk |
| --- | --- |
| `HttpCacheManager` | Paylaşılan HTTP önbellek mekanizması: `clear()` çağrısında döndürülen üretim `scope` değeri, `canContinue` canlılık korumasıyla ilke eşleşmeli tek uçuşlu (single-flight) birleştirme sağlayan `getShared()`, `captureEntry()`, yazma sırasına göre `maxEntries` + `maxSizeBytes` çıkarma (tekil aşırı büyük girdileri atlayarak) ve devam eden isteklerin geçersiz kılma ayrıştırması |
| `RetryManager` | Yeniden denemeler ve kayan pencereli devre kesici (circuit breaker): `408`, `5xx`, sıfırlamalar ve zaman aşımlarının yanı sıra HTTP `429` için de `idempotent: true` gerektirir (`maxDelay` ve `2_147_483_647` ms sınırına kadar `retryDelayFloorMs` değerine uyar), zamanlayıcı sınırlarını `RangeError` ile doğrular, gözlemci istisnalarını yalıtır ve yarı açık (half-open) yoklamaları sınırlandırır |
| `QueryBuilder` | Akıcı sorgu yapılandırması: yeniden denemeler veya `.background(interval)` yenilemeleri için seçeneklerin anlık görüntüsünü alır ve `methodInput` değerini klonlar, `.optimistic()` + `.background()` birleşimini reddeder, `.dedupe(intentId)` kapsamını aktarım/önbellek-kapsamı/servis/metot/niyet/iyimserlik bileşenlerine göre belirler (iyimser yazma işlemlerini hiçbir zaman yalnızca önbellek anahtarına göre tekilleştirmez) ve başarı durumunda `.invalidateOn(tags)` uygular |
| `ConfigurableProxy` | Bir yürütücü etrafında akıcı istek yapılandırması |
| `IHttpRequestExecutor` | Yapılandırılmış bir isteği yürütmek için bağdaştırıcı sözleşmesi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Bağdaştırıcılar tarafından paylaşılan istek tipleri |
| `HttpCoreLogger` | Minimal günlükleme sözleşmesi |

Eşlik eden tipler arasında `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` ve `QueryOptions` yer alır.
Bu giriş noktası bir `RequestBatcher` dışa aktarmaz.

Bir yürütücü geliştirmiyorsanız [tarayıcı istemcisinin HTTP arayüzünü](../frontend/netron/browser.md)
tercih edin. Önbellek geçersiz kılma, iptal ve kaynakların serbest bırakılması için sahipliği tanımlayın.
Yan etkili bir isteği yalnızca işlemin eşetkililik (idempotency) sözleşmesi izin verdiğinde yeniden deneyin.

## Sunucuyu ve istemciyi bilinçli olarak yükseltin {#upgrade-server-and-client-deliberately}

Uygulama bağımlılıklarını sabitleyin ve kilit dosyasını koruyun.
Hedeflenen sözleşmeye karşı derleyin, ardından gerçek bir çağrı ve hata gidiş-dönüşünü test edin.
Halihazırda dağıtılmış olan istemciler, sunucu yeniden derlendiğinde yeni bir sözleşme edinmez.
Bkz. [uyumluluk](./compatibility.md) ve
[serileştirme](../titan/netron/serialization.md).
