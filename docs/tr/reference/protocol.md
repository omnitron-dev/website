---
id: "tr/reference/protocol"
slug: "/tr/docs/reference/protocol"
title: "Protokol ve HTTP temel bileşenleri"
description: "Sunucu ve tarayıcı istemcileri tarafından kullanılan paylaşılan iletişim sözleşmeleri ve HTTP mekanizmaları."
locale: "tr"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Protokol ve HTTP temel bileşenleri {#protocol-and-http-primitives}

İki paket, Titan ve tarayıcı istemcisi tarafından paylaşılan tanımları barındırır.
Çoğu uygulama daha üst düzeydeki
[sunucu](../titan/netron.md) ve [istemci](../frontend/netron/browser.md)
API'lerini kullanır. Bu paketler bir bağdaştırıcı geliştirirken, iletişim
sözleşmesini incelerken veya uyumluluk sorunlarını tanılarken önem kazanır.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Dışa aktarım ailesi | Amaç |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Tanımlayıcı üretimi ve aktarım sınırı |
| `Definition`, `Reference` | Servis tanımları ve uzak referanslar |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Paylaşılan servis tanımı tipleri |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paket oluşturma, işlem kodları ve akış türleri |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | İki uç arasında paylaşılan hata taksonomisi |
| `TitanError`, `AggregateError`, `ErrorPool` | Yapılandırılmış hatalar |
| `createError`, `ensureError`, `isErrorCode` | Hata oluşturma ve tip daraltma |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Çağıranlar ve aktarım katmanları için sınıflandırma |
| `getErrorName`, `getDefaultMessage` | Kararlı adlar ve yedek açıklamalar |

Paketin çalışma zamanı bağımlılığı yoktur. Yalnızca bir sayısal sabitler
kümesinden ibaret değildir: servis tanımları, paket yapıları ve hata
hiyerarşisi de paylaşılır. Geçerli kaynak ağacındaki tam dışa aktarımlar
için [API dizinine](./api-index.mdx) göz atın.

Uyumlu bir paket, kimlik doğrulamayı sağlamaz veya bir iş yükünü
doğrulamaz. Bu sorumlulukları belgelenmiş sınırlarında tutun. Mevcut bir
işlem koduna özel anlamlar atamayın; her iki taraf da herhangi bir
protokol uzantısı üzerinde mutabık kalmalıdır.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Dışa aktarım | Sorumluluk |
| --- | --- |
| `HttpCacheManager` | Paylaşılan HTTP önbellek mekanikleri |
| `RetryManager` | Yeniden deneme ve devre kesici davranışı |
| `QueryBuilder` | Sorgu yapılandırması |
| `ConfigurableProxy` | Bir yürütücü etrafında akıcı istek yapılandırması |
| `IHttpRequestExecutor` | Yapılandırılmış bir isteği yürütmek için bağdaştırıcı sözleşmesi |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Bağdaştırıcılar tarafından paylaşılan istek tipleri |
| `HttpCoreLogger` | Asgari günlükleme sözleşmesi |

Yardımcı tipler arasında `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` ve `QueryOptions` yer alır.
Bu giriş noktası bir `RequestBatcher` dışa aktarmaz.

Bir yürütücü gerçeklemiyorsanız [tarayıcı istemcisinin HTTP arayüzünü](../frontend/netron/browser.md)
tercih edin. Önbellek geçersiz kılma, iptal ve kaynak serbest bırakma
sahipliğini belirleyin. Yan etkili bir isteği yalnızca işlemin
idempotency sözleşmesi buna izin verdiğinde yeniden deneyin.

## Sunucu ve istemciyi bilinçli olarak yükseltin {#upgrade-server-and-client-deliberately}

Uygulama bağımlılıklarını sabitleyin ve kilit dosyasını koruyun.
Hedeflenen sözleşmeye göre derleyin, ardından gerçek bir çağrı ve bir
hata gidiş-dönüşü test edin. Hâlihazırda dağıtılmış istemciler, sunucu
yeniden derlendiğinde yeni bir sözleşme edinmez. Bkz.
[uyumluluk](./compatibility.md) ve
[serileştirme](../titan/netron/serialization.md).
