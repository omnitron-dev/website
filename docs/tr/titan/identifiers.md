---
sidebar_position: 6
id: "tr/titan/identifiers"
slug: "/tr/docs/titan/identifiers"
title: "Tanımlayıcılar"
description: "Hangi ID üretecinin tercih edileceği ve varsayılanın neden zamana göre sıralı olduğu."
locale: "tr"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Tanımlayıcılar {#identifiers}

`@omnitron-dev/titan/utils` sekiz adet ID üreteci sunar. Bunlar sundukları garantiler açısından farklılık gösterir ve bu farklar en çok ID bir veritabanı anahtarına dönüştüğünde önem kazanır.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — kalıcı satırlar için varsayılan {#generateuuidv7--the-default-for-stored-rows}

Bir RFC 9562 UUIDv7: 48 bitlik bir milisaniye zaman damgası, ardından 12 bitlik bir sayaç ve sonra 74 bitlik rastgelelik. Bundan iki özellik doğar ve ikisi de sahip olmaya değerdir.

**String olarak oluşturulma zamanına göre sıralanır.** `01a07bd1-66a7-7c7a-…` — baştaki onaltılık kısım zaman damgasıdır; dolayısıyla sözlükbilimsel sıra kronolojik sıradır. Bunun üzerine anahtarlanmış bir B-tree rastgele sayfalara yazmak yerine tek bir uca ekleme yapar; bu da sıcak bir yaprak sayfası ile dağınık bir indeks arasındaki farktır. Bir UUIDv4 birincil anahtarı bu yerelliği hiçbir karşılık almadan feda eder.

**Bir süreç içinde monotoniktir.** Aynı milisaniyede sayaç artar (ms başına 4096). Sayaç taşmasında zaman damgası tekrarlamak yerine bir ileri alınır — böylece saatten daha hızlı ani yük patlamalarında bile sıralama korunur.

Çıkarım değil, ölçülmüş sonuç: art arda 20 000 çağrı, hiç kopya olmadan zaten sıralı şekilde çıkar.

Rastgelelik `node:crypto` üzerinden gelir ve her ~64 ID'de bir yeniden doldurulan 640 baytlık bir havuzdan çekilir; bu sayede bir yük patlaması altmış dört yerine tek bir sistem çağrısı maliyeti öder.

`generateUuid()` bunun için bir takma addır. Açık adı tercih edin — tek başına `Uuid` çoğu kişiye "v4" gibi gelir, oysa burada asıl mesele sürümdür.

## Diğerleri {#the-rest}

| İşlev                        | Biçim                          | Kullanım Amacı                                           |
| ---------------------------- | ------------------------------ | -------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (bir v7'den)   | tek bir DI çözümlemesi — bu da zamana göre sıralı        |
| `generateConnectionId()`     | `conn_` + 16 hex               | bir aktarım bağlantısı                                   |
| `generateTraceId()`          | 32 hex                         | W3C Trace Context trace-id                               |
| `generateSpanId()`           | 16 hex                         | W3C Trace Context span-id                                |
| `generateLockValue()`        | 32 hex                         | dağıtık bir kilidin koruma (fencing) değeri              |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex           | okunabilir bir etiket gerektiren diğer her şey           |

Trace ve span genişlikleri bir stil tercihi değildir: W3C Trace Context bunları sırasıyla 16 ve 8 bayt olarak sabitler; dolayısıyla başka herhangi bir uzunluktaki değer, başlığı okuyan her tüketici tarafından reddedilir.

`generateLockValue()` kasıtlı olarak zamana göre sıralı değil, rastgeledir. Kilit serbest bırakılırken kilit değeri eşitlik açısından karşılaştırılır — amaç kimsenin onu tahmin edememesi veya yeniden oluşturamamasıdır; sıralı olması ise bunu denemeye davetiye çıkarırdı.

## Seçim {#choosing}

Bir tabloya yazılan her şey için `generateUuidV7()` kullanın. Bellekte veya bir günlük satırında yaşayan ve okuyan bir insanın ne tür bir şey olduğunu görmesinin fayda sağlayacağı öğeler için ön ekli onaltılık bir ID kullanın. Trace ve span yardımcılarını ise yalnızca kendi protokolleri için kullanın.

UUID'den daha kısa, URL uyumlu ID'ler — bir paylaşım bağlantısı, herkese açık bir tanıtıcı — için [`@omnitron-dev/cuid`](../utilities/cuid.md) sayfasına bakın: UUID'nin 36 karakterine karşılık 16 base36 karakterden oluşur ve kaçış gerektirecek ya da çift tıklamada kaybolacak tireler içermez.

Vazgeçtiğiniz şey sıralamadır ve bunun nedenini net ifade etmekte fayda var. Bir cuid gerçekten de base36 bir zaman damgası gömer — ancak baştaki rastgele bir harfin arkasında olduğu için ardışık ID'ler kronolojik olarak sıralanmaz. Ölçülen sonuç: art arda 5 000 tanesi sırasız çıkarken, 20 000 UUIDv7 zaten sıralı çıkar.

Ayrıca *biçimden* de vazgeçersiniz: Postgres'te bir `uuid` sütunu ve bu yapıyı tanıyan tüm araçlar.

Özetle: ID'nin bir insan tarafından okunduğu veya yazıldığı yerlerde cuid, bir anahtar olduğu yerlerde ise `generateUuidV7()`.
