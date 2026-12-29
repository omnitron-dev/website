---
id: "tr/reference/protocol"
slug: "/tr/docs/reference/protocol"
title: "Protokol ve HTTP temel bileşenleri"
description: "Sunucu ve tarayıcı istemcileri tarafından kullanılan paylaşılan iletim sözleşmeleri ve HTTP altyapısı."
locale: "tr"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Protokol ve HTTP temel bileşenleri {#protocol-and-http-primitives}

İki paket, Titan ile tarayıcı istemcisinin paylaştığı tanımları barındırır.
Çoğu uygulama daha üst düzeydeki
[sunucu](../titan/netron.md) ve [istemci](../frontend/netron/browser.md)
API'lerini kullanır. Bu paketler bir bağdaştırıcı geliştirirken, iletim
sözleşmesini incelerken veya uyumluluk sorunlarını tanılarken önem kazanır.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Dışa aktarım ailesi | Amaç |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser` ve `netron-react` genelinde paylaşılan tek doğruluk kaynağı tipli servis sözleşmeleri |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tanımlayıcı üretimi ve iletim sınırı |
| `Definition`, `Reference` | Servis tanımları ve uzak referanslar |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Paylaşılan servis tanımlama tipleri |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paket oluşturma, işlem kodları ve akış türleri |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Her iki uç tarafından paylaşılan hata taksonomisi, HTTP hata yanıtı çözümleme ve `Retry-After` gecikme yardımcıları |
| `TitanError`, `AggregateError`, `ErrorPool` | Yapılandırılmış hatalar (`TitanError.responseStatus`, ham HTTP taşıma durumunu eşlenen `httpStatus` değerinden ayrı olarak saklar ve RPC iletim zarflarından hariç tutulur) |
| `createError`, `ensureError`, `isErrorCode` | Hata oluşturma ve tip daraltma |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Çağıranlar ve taşıma katmanları için sınıflandırma |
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

Paketin hiçbir çalışma zamanı bağımlılığı yoktur. Yalnızca bir sayısal
sabitler kümesinden ibaret değildir: servis tanımları, paket biçimleri ve
hata hiyerarşisi de paylaşılır. Güncel kaynak ağacındaki tam dışa aktarımlar
için [API dizinine](./api-index.mdx) göz atın.

Uyumlu bir paket kimlik doğrulaması sağlamaz veya iş yükü verisini
doğrulamaz. Bu sorumlulukları belgelenmiş sınırlarında tutun. Mevcut bir
işlem koduna özel anlamlar atamayın; herhangi bir protokol uzantısı üzerinde
her iki uç da mutabık olmalıdır.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Dışa aktarım | Sorumluluk |
| --- | --- |
| `HttpCacheManager` | Paylaşılan HTTP önbellek mekanizması: `clear()` çağrısında döndürülen nesil `scope` değeri, `canContinue` canlılık korumalı `getShared()` ilke eşleşmeli tek uçuş (single-flight) birleştirme, `captureEntry()`, yazma sırasına göre `maxEntries` + `maxSizeBytes` tahliyesi (aşırı büyük tekil girdileri atlayarak) ve devam eden isteklerde geçersiz kılma ayrıştırması |
| `RetryManager` | Yeniden denemeler ve kayan pencereli devre kesici: HTTP `429` yanı sıra `408`, `5xx`, bağlantının sıfırlanması ve zaman aşımları için `idempotent: true` gerektirir (`maxDelay` ve `2_147_483_647` ms sınırına kadar `retryDelayFloorMs` değerini dikkate alır), zamanlayıcı sınırlarını `RangeError` ile doğrular, gözlemci istisnalarını yalıtır ve yarı açık (half-open) yoklamaları sınırlar |
| `QueryBuilder` | Akıcı sorgu yapılandırması: yeniden denemeler veya `.background(interval)` yenilemeleri için seçeneklerin anlık görüntüsünü alır ve `methodInput` değerini klonlar, `.optimistic()` + `.background()` birleşimini reddeder, `.dedupe(intentId)` kapsamını taşıma/önbellek-kapsamı/servis/yöntem/niyet/iyimserlik boyutlarına göre belirler (iyimser yazma işlemlerini hiçbir zaman yalnızca önbellek anahtarına göre tekilleştirmez) ve başarı durumunda `.invalidateOn(tags)` uygular |
| `ConfigurableProxy` | Bir yürütücü etrafında akıcı istek yapılandırması |
| `IHttpRequestExecutor` | Yapılandırılmış bir isteği yürütmek için bağdaştırıcı sözleşmesi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Bağdaştırıcılar tarafından paylaşılan istek tipleri |
| `HttpCoreLogger` | Minimal günlükleme sözleşmesi |

Eşlik eden tipler arasında `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` ve `QueryOptions` yer alır.
Bu giriş noktası bir `RequestBatcher` dışa aktarmaz.

Bir yürütücü geliştirmiyorsanız [tarayıcı istemcisinin HTTP arayüzünü](../frontend/netron/browser.md)
tercih edin. Önbellek geçersiz kılma, iptal ve kaynak serbest bırakma
sahipliğini tanımlayın. Yan etkisi olan bir isteği yalnızca işlemin
eşgüçlülük (idempotency) sözleşmesi izin verdiğinde yeniden deneyin.

## Sunucu ve istemciyi bilinçli yükseltin {#upgrade-server-and-client-deliberately}

Uygulama bağımlılıklarını sabitleyin ve kilit dosyasını koruyun. Hedeflenen
sözleşmeye göre derleme yapın, ardından gerçek bir çağrı ve bir hata
gidiş-dönüşü test edin. Sunucu yeniden derlendiğinde halihazırda dağıtılmış
istemciler yeni bir sözleşme edinmez. Bkz. [uyumluluk](./compatibility.md) ve
[serileştirme](../titan/netron/serialization.md).
