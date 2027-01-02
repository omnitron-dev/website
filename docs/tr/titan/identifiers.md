---
sidebar_position: 6
id: "tr/titan/identifiers"
slug: "/tr/docs/titan/identifiers"
title: "Tanımlayıcılar"
description: "Hangi ID üreticisini seçmeli ve varsayılanın neden zaman sıralı olduğu."
locale: "tr"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Tanımlayıcılar {#identifiers}

`@omnitron-dev/titan/utils` sekiz adet ID üreticisi sunar. Sundukları garantiler açısından birbirlerinden ayrılırlar ve bu farklar en çok ID'nin bir veritabanı anahtarına dönüştüğü noktalarda önem kazanır.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — saklanan satırlar için varsayılan {#generateuuidv7--the-default-for-stored-rows}

Bir RFC 9562 UUIDv7'dir: 48 bit milisaniye zaman damgası, 4 bit sürüm, 12 bit sayaç, 2 bit varyant ve 62 bit rastgelelik (toplam 128 bit). Bundan iki özellik doğar ve ikisi de sahip olmaya değerdir.

**String olarak oluşturulma zamanına göre sıralanır.** `01a07bd1-66a7-7c7a-…` — baştaki hex kısım zaman damgasıdır, dolayısıyla sözlüksel sıralama kronolojik sıralamayla aynıdır. Bunun üzerine anahtarlanmış bir B-tree, rastgele sayfalara yazmak yerine tek bir tarafa ekleme yapar; bu da sıcak bir yaprak sayfası ile dağınık bir indeks arasındaki farkı yaratır. Bir UUIDv4 birincil anahtarı, bu yerelliği hiçbir karşılığı olmadan feda eder.

**Tek bir süreç içinde monotondur.** Aynı milisaniye içinde sayaç artar (ms başına 4096). Sayaç taşmasında zaman damgası tekrarlamak yerine bir ileri atlar — böylece saatten daha hızlı gelen ani yüklerde bile sıralama korunur.

Çıkarım değil, ölçülmüş sonuçtur: Ardışık 20.000 çağrı, tekrar olmadan ve hâlihazırda sıralı şekilde döner.

Rastgelelik `node:crypto` üzerinden gelir ve her ~64 ID'de bir doldurulan 640 baytlık bir havuzdan çekilir; böylece ani bir istek patlaması altmış dört yerine tek bir sistem çağrısı maliyeti öder.

`generateUuid()` bu fonksiyon için bir takma addır. Açık olan ismi tercih edin — `Uuid` tek başına çoğu kişiye "v4" çağrışımı yapar, oysa burada asıl mesele sürümün kendisidir.

## Diğerleri {#the-rest}

| Fonksiyon                    | Biçim                          | Kullanım Amacı                                   |
| ---------------------------- | ------------------------------ | ------------------------------------------------ |
| `generateResolutionId()`     | `res_` + 32 hex (bir v7'den)   | tek bir DI çözümlemesi — bu da zaman sıralıdır   |
| `generateConnectionId()`     | `conn_` + 16 hex               | bir aktarım bağlantısı                           |
| `generateTraceId()`          | 32 hex                         | W3C Trace Context trace-id                       |
| `generateSpanId()`           | 16 hex                         | W3C Trace Context span-id                        |
| `generateLockValue()`        | 32 hex                         | dağıtık bir kilidin fencing değeri               |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex           | okunabilir bir etiket isteyen diğer her şey      |

İz (trace) ve span uzunlukları bir stil tercihi değildir: W3C Trace Context bunları 16 ve 8 bayt olarak sabitler, dolayısıyla başka uzunluktaki bir değer başlığın her tüketicisi tarafından reddedilir.

`generateLockValue()` bilinçli olarak zaman sıralı değil, rastgeledir. Bir kilit değeri serbest bırakılırken eşitlik açısından karşılaştırılır — asıl amaç kimsenin onu tahmin edememesi veya yeniden oluşturamamasıdır ve sıralı olması bunu denemeye davetiye çıkarır.

## Seçim {#choosing}

Bir tabloya girecek her şey için `generateUuidV7()` kullanın. Bellekte veya bir log satırında yaşayan, okuyan bir insanın ne tür bir şey olduğunu görmekten fayda sağlayacağı öğeler için ön ekli bir hex ID kullanın. Trace ve span yardımcılarını yalnızca kendi protokolleri için kullanın.

UUID'den daha kısa ve URL güvenli ID'ler için — bir paylaşım bağlantısı, herkese açık bir tanıtıcı (handle) — [`@omnitron-dev/cuid`](../utilities/cuid.md) paketine bakın: UUID'nin 36 karakterine karşılık 16 base36 karakterden oluşur, kaçış karakteri gerektirecek veya çift tıklamada kaybolacak tireler içermez.

Feda ettiğiniz şey sıralamadır ve nedenini netleştirmekte fayda var. `cuid()`, `Date.now()` değerini (bir salt, sayaç ve ana bilgisayar parmak iziyle birlikte) SHA3-512'ye besler ve rastgele bir baş harfin ardından bu hash özetinin base36 bir dilimini üretir — ID'nin içine hiçbir zaman damgası alt dizesi gömülmez, dolayısıyla ardışık ID'ler kronolojik olarak sıralanmaz. Ölçülen sonuç: Arka arkaya 5.000 tanesi sırasız çıkarken, 20.000 UUIDv7 hâlihazırda sıralı çıkar.

Ayrıca *biçimi* de feda edersiniz: Postgres'teki bir `uuid` sütununu ve bu biçimi tanıyan tüm araçları.

Özetle: ID bir insan tarafından okunuyor veya yazılıyorsa cuid, bir anahtar olarak kullanılıyorsa `generateUuidV7()`.
