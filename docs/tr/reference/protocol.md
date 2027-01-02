---
id: "tr/reference/protocol"
slug: "/tr/docs/reference/protocol"
title: "Protokol ve HTTP temel bileşenleri"
description: "Sunucu ve tarayıcı istemcileri tarafından kullanılan paylaşılan aktarım sözleşmeleri ve HTTP mekanizmaları."
locale: "tr"
canonicalId: "reference/protocol"
canonicalSha256: "07024f9d8348a0de"
---

# Protokol ve HTTP temel bileşenleri {#protocol-and-http-primitives}

İki paket, Titan ve tarayıcı istemcisi tarafından paylaşılan tanımları içerir.
Çoğu uygulama daha üst düzeydeki
[sunucu](../titan/netron.md) ve [istemci](../frontend/netron/browser.md)
API'lerini kullanır. Bu paketler bir bağdaştırıcı geliştirirken, aktarım
sözleşmesini incelerken veya uyumluluk sorunlarını tanılarken önem kazanır.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Dışa aktarma ailesi | Amaç |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser` ve `netron-react` genelinde paylaşılan, tek doğruluk kaynağına sahip tipli servis sözleşmeleri |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tanımlayıcı üretimi ve aktarım sınırı |
| `Definition`, `Reference` | Servis tanımları ve uzak referanslar |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Paylaşılan servis tanımlama tipleri |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paket oluşturma, işlem kodları ve akış türleri |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Küçültülmüş (minified) derlemelerin yönlendirme adlarını koruması için Titan ve tarayıcı eşleri arasında paylaşılan açık aktarım görevi adları |
| `RemoteSubscriptions` | Titan `RemotePeer` ve tarayıcı `WebSocketPeer` tarafından kullanılan bağlantı başına paylaşılan abonelik koordinatörü: eşzamanlı dinleyicileri tek bir uzak `subscribe` çağrısında birleştirir, kabul edilmeden önce gelen `emit` paketlerini onaylar ve sıralı yeniden oynatma için en fazla `1000` bekleyen olayı (`maxQueued`) kuyruğa alır, ret durumunda kuyruktaki olayları atar, yeniden oynatma hatalarını `onReplayError` işleyicisine yönlendirir ve bağlantı kesildiğinde bekleyen işlemleri temizler/reddeder |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Her iki uç tarafından paylaşılan hata sınıflandırması, HTTP hata yanıtı çözümlemesi ve `Retry-After` gecikme yardımcıları |
| `TitanError`, `AggregateError`, `ErrorPool` | Yapılandırılmış hatalar (`TitanError.responseStatus`, RPC aktarım zarflarından hariç tutularak ham HTTP aktarım durumunu eşlenen `httpStatus` değerinden ayrı tutar) |
| `createError`, `ensureError`, `isErrorCode` | Hata oluşturma ve tip daraltma |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Çağıranlar ve aktarım katmanları için sınıflandırma |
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

Paketin çalışma zamanı bağımlılığı yoktur. Yalnızca sayısal sabitlerden
ibaret değildir: servis tanımları, paket biçimleri ve hata hiyerarşisi de
paylaşılır. Mevcut kaynak ağacındaki kesin dışa aktarımlar için
[API dizinine](./api-index.mdx) göz atın.

Uyumlu bir paket kimlik doğrulaması sağlamaz veya iş yükünü doğrulamaz.
Bu sorumlulukları belgelenmiş sınırlarında tutun. Mevcut bir işlem
koduna özel anlamlar yüklemeyin; herhangi bir protokol uzantısı üzerinde
her iki eşin de uzlaşması gerekir.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Dışa aktarım | Sorumluluk |
| --- | --- |
| `HttpCacheManager` | Paylaşılan HTTP önbellek mekanizmaları: `clear()` üzerinde döndürülen nesil `scope` değeri, `canContinue` canlılık korumasıyla politika eşleşmeli tek uçuşlu (single-flight) birleştirme sağlayan `getShared()`, `captureEntry()`, yazma sırasına göre `maxEntries` + `maxSizeBytes` tahliyesi (aşırı büyük tekil girdileri atlayarak) ve işlem sırasındaki (in-flight) geçersiz kılma ayırması |
| `RetryManager` | Yeniden denemeler ve kayan pencereli devre kesici: HTTP `429` yanı sıra `408`, `5xx`, sıfırlamalar ve zaman aşımları için `idempotent: true` gerektirir (`retryDelayFloorMs` değerini `maxDelay` ve `2_147_483_647` ms sınırına kadar dikkate alır), zamanlayıcı sınırlarını `RangeError` ile doğrular, gözlemci istisnalarını yalıtır ve yarı açık (half-open) yoklamaları sınırlar |
| `QueryBuilder` | Akıcı (fluent) sorgu yapılandırması: yeniden denemeler veya `.background(interval)` yenilemeleri için seçeneklerin anlık görüntüsünü alır ve `methodInput` değerini klonlar, `.optimistic()` + `.background()` birleşimini reddeder, `.dedupe(intentId)` kapsamını transport/cache-scope/service/method/intent/optimistic olarak belirler (iyimser yazma işlemlerini asla yalnızca önbellek anahtarına göre tekilleştirmez) ve başarı durumunda `.invalidateOn(tags)` uygular |
| `ConfigurableProxy` | Bir yürütücü etrafında akıcı istek yapılandırması |
| `IHttpRequestExecutor` | Yapılandırılmış bir isteği yürütmek için bağdaştırıcı sözleşmesi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Bağdaştırıcılar tarafından paylaşılan istek tipleri |
| `HttpCoreLogger` | Asgari günlükleme sözleşmesi |

Yardımcı tipler arasında `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` ve `QueryOptions` yer alır
(`QueryOptions.customMiddleware` tip üzerinde tanımlanmış olsa da `v0.4.48`
sürümünde çalışma zamanında uygulanmadığını unutmayın).
Bu giriş noktası bir `RequestBatcher` dışa aktarmaz.

Bir yürütücü uygulamıyorsanız [tarayıcı istemcisinin HTTP arayüzünü](../frontend/netron/browser.md)
tercih edin. Önbellek geçersiz kılma, iptal ve kaynak serbest bırakma
sahipliğini tanımlayın. Yan etkili bir isteği yalnızca işlemin
idempotency (eşetkisizlik) sözleşmesi izin verdiğinde yeniden deneyin.

## Sunucu ve istemciyi bilinçli olarak yükseltin {#upgrade-server-and-client-deliberately}

Uygulama bağımlılıklarını sabitleyin ve kilit dosyasını koruyun.
Hedeflenen sözleşmeye karşı derleme yapın, ardından gerçek bir çağrı ve
bir hata gidiş-dönüşü çalıştırarak test edin. Sunucu yeniden derlendiğinde
halihazırda dağıtılmış olan istemciler yeni bir sözleşme edinmez. Bkz.
[uyumluluk](./compatibility.md) ve
[serileştirme](../titan/netron/serialization.md).
