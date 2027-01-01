---
sidebar_position: 6
id: "tr/titan/identifiers"
slug: "/tr/docs/titan/identifiers"
title: "Tanımlayıcılar"
description: "Hangi kimlik (ID) üreticisini seçmeniz gerektiği ve varsayılanın neden zamana göre sıralı olduğu."
locale: "tr"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Tanımlayıcılar {#identifiers}

`@omnitron-dev/titan/utils` sekiz adet kimlik (ID) üreticisi sunar. Sundukları
garantiler açısından farklılık gösterirler ve bu farklar en çok kimliğin bir
veritabanı anahtarına dönüştüğü yerlerde önem kazanır.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — depolanan satırlar için varsayılan {#generateuuidv7--the-default-for-stored-rows}

RFC 9562 standardında bir UUIDv7: 48 bitlik milisaniye zaman damgası, 4 bitlik
sürüm, 12 bitlik sayaç, 2 bitlik varyant ve 62 bitlik rastgelelik (toplamda 128
bit). Bunun sonucunda iki önemli özellik ortaya çıkar ve ikisi de sahip olmaya
değerdir.

**Dize olarak oluşturulma zamanına göre sıralanır.** `01a07bd1-66a7-7c7a-…` —
baştaki onaltılık (hex) kısım zaman damgasıdır, dolayısıyla sözlüksel (lexical)
sıra kronolojik sırayla aynıdır. Bu değerle anahtarlanan bir B-tree, rastgele
sayfalara yazmak yerine tek bir uca ekleme yapar; bu da sıcak bir yaprak sayfası
(hot leaf page) ile dağınık bir indeks arasındaki farkı oluşturur. UUIDv4
birincil anahtarı, bu yerellik (locality) avantajından boş yere vazgeçer.

**Bir süreç içinde monotoniktir.** Aynı milisaniye içinde sayaç artar (ms başına
4096). Sayaç taştığında zaman damgası yinelenmek yerine bir artırılır — böylece
saatten daha hızlı gelen bir yük patlaması altında bile sıralama korunur.

Çıkarım değil, ölçülmüş veri: Ardışık 20 000 çağrı, yineleme olmadan zaten
sıralanmış olarak çıkar.

Rastgelelik `node:crypto` üzerinden sağlanır ve yaklaşık her 64 kimlikte bir
yeniden doldurulan 640 baytlık bir havuzdan çekilir; böylece bir yük patlaması
altmış dört yerine yalnızca bir sistem çağrısı (syscall) maliyeti öder.

`generateUuid()`, bu işlev için bir takma addır (alias). Açık olan adı tercih
edin — tek başına `Uuid` çoğu kişiye "v4"ü çağrıştırır, oysa burada asıl mesele
sürümdür.

## Diğerleri {#the-rest}

| İşlev                       | Biçim                          | Kullanım amacı                                   |
| --------------------------- | ------------------------------ | ------------------------------------------------ |
| `generateResolutionId()`    | `res_` + 32 hex (v7'den türetilir) | bir DI çözümlemesi — bu da zamana göre sıralıdır |
| `generateConnectionId()`    | `conn_` + 16 hex               | bir aktarım (transport) bağlantısı               |
| `generateTraceId()`         | 32 hex                         | W3C Trace Context trace-id                       |
| `generateSpanId()`          | 16 hex                         | W3C Trace Context span-id                        |
| `generateLockValue()`       | 32 hex                         | dağıtık bir kilidin koruma (fencing) değeri      |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | okunabilir bir etiket isteyen diğer her şey      |

İz (trace) ve aralık (span) genişlikleri bir stil tercihi değildir: W3C Trace
Context bunları 16 ve 8 bayt olarak sabitler; bu nedenle başka uzunluktaki bir
değer, başlığı tüketen her bileşen tarafından reddedilir.

`generateLockValue()` bilinçli olarak zamana göre sıralı değil rastgeledir. Bir
kilit değeri, kilit serbest bırakılırken eşitlik açısından karşılaştırılır —
amaç kimsenin bu değeri tahmin edememesi ya da yeniden oluşturamamasıdır ve
sıralı olması bunu denemeye davetiye çıkaracaktır.

## Seçim {#choosing}

Bir tabloya yazılacak her şey için `generateUuidV7()` kullanın. Bellekte veya
bir günlük (log) satırında yaşayan ve okuyan bir insanın bunun ne tür bir öğe
olduğunu görmekten fayda sağlayacağı durumlar için ön ekli bir onaltılık kimlik
kullanın. İz ve aralık yardımcılarını ise yalnızca kendi protokolleri için
kullanın.

Bir UUID'den daha kısa, URL güvenli kimlikler için — bir paylaşım bağlantısı,
herkese açık bir tanıtıcı — [`@omnitron-dev/cuid`](../utilities/cuid.md)
paketine bakın: Bir UUID'nin 36 karakterine karşılık 16 base36 karakteri sunar
ve kaçış gerektirecek ya da çift tıklamada kaybolacak tireler içermez.

Vazgeçtiğiniz şey sıralamadır ve nedenini tam olarak bilmek önemlidir. Bir cuid
içinde base36 bir zaman damgası *gerçekten* barındırır — ancak bu damga rastgele
bir başlangıç harfinin arkasında yer alır, dolayısıyla ardışık kimlikler
kronolojik olarak sıralanmaz. Ölçülen sonuç: Ardışık 5 000 tanesi sırasız
çıkarken, 20 000 UUIDv7 zaten sıralı olarak çıkar.

Ayrıca *biçimden* de vazgeçmiş olursunuz: Postgres'teki bir `uuid` sütunundan
ve bu yapıyı tanıyan tüm araçlardan.

Özetle: Kimlik bir insan tarafından okunuyor veya yazılıyorsa cuid, bir anahtar
olarak kullanılıyorsa `generateUuidV7()`.
