---
id: "tr/reference/protocol"
slug: "/tr/docs/reference/protocol"
title: "Protokol ve HTTP ilkelleri"
description: "Sunucu ve tarayıcı istemcileri tarafından kullanılan ortak aktarım sözleşmeleri ve HTTP mekanizması."
locale: "tr"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Protokol ve HTTP ilkelleri {#protocol-and-http-primitives}

İki paket, Titan ve tarayıcı istemcisi tarafından paylaşılan tanımları barındırır.
Çoğu uygulama daha üst düzeydeki
[sunucu](../titan/netron.md) ve [istemci](../frontend/netron/browser.md)
API'lerini kullanır. Bu paketler bir bağdaştırıcı geliştirirken, iletişim
sözleşmesini incelerken veya uyumluluk sorunlarını tanılarken önem kazanır.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Dışa aktarım grubu | Amaç |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser` ve `netron-react` genelinde paylaşılan tek doğruluk kaynağına sahip tipli servis sözleşmeleri |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tanımlayıcı üretimi ve aktarım sınırı |
| `Definition`, `Reference` | Servis tanımları ve uzak referanslar |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Ortak servis tanımlama tipleri |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paket oluşturma, işlem kodları ve akış türleri |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Her iki uç tarafından paylaşılan hata taksonomisi ve HTTP hata yanıtı çözümlemesi |
| `TitanError`, `AggregateError`, `ErrorPool` | Yapılandırılmış hatalar |
| `createError`, `ensureError`, `isErrorCode` | Hata oluşturma ve tür daraltma |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Çağırıcılar ve aktarım katmanları için sınıflandırma |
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
oluşan bir kümeden ibaret değildir: servis tanımları, paket yapıları ve hata
hiyerarşisi de paylaşılır. Geçerli kaynak ağacındaki tam dışa aktarımlar
için [API dizinine](./api-index.mdx) göz atın.

Uyumlu bir paket kimlik doğrulaması sağlamaz veya bir iş yükünü
doğrulamaz. Bu sorumlulukları belgelenmiş sınırları içinde tutun.
Mevcut bir işlem koduna özel anlamlar yüklemeyin; her iki uç da
herhangi bir protokol uzantısı üzerinde uzlaşmalıdır.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Dışa aktarım | Sorumluluk |
| --- | --- |
| `HttpCacheManager` | Ortak HTTP önbellek mekanizması |
| `RetryManager` | Yeniden denemeler ve devre kesici (circuit-breaker) davranışı |
| `QueryBuilder` | Sorgu yapılandırması |
| `ConfigurableProxy` | Bir yürütücü etrafında akıcı (fluent) istek yapılandırması |
| `IHttpRequestExecutor` | Yapılandırılmış bir isteği yürütmek için bağdaştırıcı sözleşmesi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Bağdaştırıcılar tarafından paylaşılan istek tipleri |
| `HttpCoreLogger` | Asgari günlükleme sözleşmesi |

Yardımcı tipler arasında `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` ve `QueryOptions` yer alır.
Bu giriş noktası bir `RequestBatcher` dışa aktarmaz.

Bir yürütücü geliştirmiyorsanız [tarayıcı istemcisinin HTTP arayüzünü](../frontend/netron/browser.md)
tercih edin. Önbellek geçersiz kılma, iptal ve kaynak serbest bırakma
sorumluluklarını netleştirin. Yan etkisi olan bir isteği yalnızca işlemin
eşgüçlülük (idempotency) sözleşmesi izin verdiğinde yeniden deneyin.

## Sunucuyu ve istemciyi bilinçli olarak yükseltin {#upgrade-server-and-client-deliberately}

Uygulama bağımlılıklarını sabitleyin ve kilit dosyasını (lockfile) koruyun.
Hedeflenen sözleşmeye göre derleyin, ardından gerçek bir çağrı ve bir hata
gidiş-dönüşü gerçekleştirerek doğrulayın. Sunucu yeniden derlendiğinde,
halihazırda dağıtılmış olan istemciler yeni bir sözleşme edinmez.
Bkz. [uyumluluk](./compatibility.md) ve [serileştirme](../titan/netron/serialization.md).
