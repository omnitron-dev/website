---
sidebar_position: 7
id: "tr/titan/netron/serialization"
slug: "/tr/docs/titan/netron/serialization"
title: "Serileştirme"
description: "İletim biçimi olarak msgpack — türler, özel kodekler ve ne zaman geçersiz kılınacağı."
locale: "tr"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4f10decb33a7ba83"
---

# Serileştirme {#serialization}

Netron, RPC argümanlarını, sonuçlarını ve hatalarını `@omnitron-dev/msgpack` ile kodlar.
Düz değerler MessagePack iletim biçimlerini kullanır. JavaScript türleri ve Netron
servis referansları, her iki eş tarafından üzerinde uzlaşılan uzantı kodlarını kullanır.
Titan ve Netron tarayıcı istemcisi, bu değerler için aynı iletim sözleşmelerini yapılandırır.
[MessagePack ve iletim uyumluluğu](../../utilities/msgpack.md#spec-compliance)

## Serileştiricinin yerel olarak işledikleri {#what-the-serializer-handles-natively}

| Tür                 | İletim biçimi                               |
| ------------------- | ------------------------------------------- |
| `null`              | nil                                         |
| `undefined`         | bir adet sıfır baytı içeren uzantı 0        |
| `boolean`           | true / false                                |
| `number`            | int (8/16/32/64) veya float (32/64)         |
| `string`            | uzunluk ön ekli utf-8                       |
| `Buffer`            | bin (ham baytlar)                           |
| Düz nesneler        | map                                         |
| Diziler             | array                                       |

Bunun dışındaki her şey — `Date`, `BigInt`, `Map`, `Set`, özel sınıflar —
*kayıtlı türler* (aşağıda) aracılığıyla işlenir.

## Titan'ın sunduğu kayıtlı türler {#registered-types-titan-ships}

Kayıtlı ("uzantı") tür, bir `encode`/`decode` geri çağrısıyla eşleştirilmiş
tek baytlık bir koddur. Kodlar tek bayttır (`0..127`) ve kayıt haritası
(`packages/msgpack/src/index.ts` içindeki `registerCommonTypesFor`) aralığı
şu şekilde böler:

- **`119..126`** — standart kütüphane / çalışma zamanı türleri (ortak tür
  kayıtları).
- **`110..118`** — ayrılmış (`TitanError` burada, `110` kodunda, Titan iletim
  katmanı tarafından kaydedilir).
- **`100..109`** — Netron'un kendi proxy/akış bağlantısı.
- **`1..99`** — kendi özel türleriniz için serbesttir.

`registerCommonTypesFor` (`packages/msgpack/src/index.ts`) tarafından
kaydedilen ortak türler:

| Tür      | Kod   | İletim biçimi                                                          |
| -------- | ----- | ---------------------------------------------------------------------- |
| `Long`   | `119` | işaretsiz bayrak + 64-bit tamsayı (`long` paketi)                      |
| `BigInt` | `120` | ondalık dize olarak kodlanmış                                          |
| `RegExp` | `121` | `source` + `flags`                                                     |
| `Set`    | `123` | boyut ön eki + her bir değer                                           |
| `Map`    | `124` | boyut ön eki + her bir `key`, `value`                                  |
| `Date`   | `125` | `UInt64` olarak epoch milisaniyesi (ISO değil)                         |
| `Error`  | `126` | standart hata kimliği + `name` / `stack` / `message` + kendi özel alanları |

(`122` ayrılmıştır ve kullanılmamaktadır.)

Titan iletim katmanı
(`packages/titan/src/netron/packet/serializer.ts`) geri kalanını kaydeder:

| Tür               | Kod   | Notlar                                                                 |
| ----------------- | ----- | ---------------------------------------------------------------------- |
| `TitanError`      | `110` | `name`, `code`, `details` ve kendi alanlarını koruyan yapılandırılmış `TitanError` (kod çözmede temel `TitanError` prototipi) |
| `Definition`      | `109` | Servis tanım üst verisi (dahili)                                       |
| `Reference`       | `108` | Servis referansı (dahili proxy bağlantısı)                             |
| `StreamReference` | `107` | Akış tutamacı (dahili; bkz. [Akış](./streaming.md))                    |

`TitanError` (kod `110`), tipli hataların hat üzerinden bozulmadan
taşınmasını sağlar. Tam olarak işleyicisinin genel `Error` işleyicisinden (`126`)
önce kontrol edilmesi için ortak türlerden **önce**
(`packages/titan/src/netron/packet/serializer.ts`) kaydedilir — `TitanError`,
`Error` sınıfını genişlettiğinden daha özgül olan kodek kazanmalıdır. Kod çözme
sırasında özgün `name`, `code`, `message`, izleme alanları, `cause` zinciri ve
kendi numaralandırılabilir alt sınıf alanlarını (`serviceId`, `requiredPermission`,
`retryAfter`, …) taşıyan temel bir `TitanError` yeniden oluşturulur — alt sınıf
`instanceof` prototipleri hat üzerinden geri yüklenmez; bu nedenle alıcılar
`e.code` (veya `e.name`) üzerinden dallanmalıdır. Yığın izleri (stack trace),
sunucu içi yolların sızdırılmasını önlemek için **varsayılan olarak hat üzerinde
hariç tutulur** (`packages/titan/src/netron/packet/serializer.ts` içinde
`includeStackTraces`, güvenlik ilkesi T#38). Dahili tanılama için
`netron/packet/serializer.ts` içinde dahili `getSerializerErrorOptions()` ve
`setSerializerErrorOptions({ includeStackTraces: true })` yardımcıları bulunur
ve bunlar `v0.4.49` sürümünde `@omnitron-dev/titan/netron` üzerinden yeniden
dışa aktarılmaz.

## Özel türler {#custom-types}

Alıcıda sınıf kimliğini koruyarak kendileri olarak göndermek istediğiniz alan
türleri için paylaşılan `serializer` üzerine bir tür kaydedin.
İmza **konumsaldır**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode`
`0..127` aralığında olmalıdır; aksi halde `register` bir `RangeError` fırlatır.
`100..126` ayrılmış olduğundan (yukarıdaki tablolara bakın) **`1..99`**
kullanıcı bandından bir değer seçin. `encode` geri çağrısı `(value, buf) => void`
biçimindedir ve `decode` geri çağrısı yeniden oluşturulan değeri döndürür. `buf` bir
`SmartBuffer` nesnesidir: alanları `serializer.encode(field, buf)` ile yazın ve
**aynı sırayla** `serializer.decode(buf)` ile geri okuyun (veya yerleşik `Date`
kodeğinin `writeUInt64BE`/`readUInt64BE` ile yaptığı gibi doğrudan arabelleğin
tipli temel yöntemlerini kullanın).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Her iki eş de uzantı kodu ve alanlarının sırası ile kodlaması konusunda
uzlaşmalıdır. Her eş, kodu kendi kurucusuna bağlayabilir. Yalnızca bir taraf
kaydederse veya kodlar farklılık gösterirse alıcı değeri yeniden oluşturamaz.

## Özel kodek ne zaman KULLANILMAMALIDIR {#when-not-to-use-a-custom-codec}

- **JSON biçimli veriler için.** Düz nesneler ve diziler yerel olarak
  serileştirilir. `User` veya `Order` için özel bir kodek, anlamı
  değiştirmeden ek yük getirir.
- **Tek seferlik türler için.** Özel kodekler altyapıdır. Bir türü yalnızca
  tek bir yöntem kullanıyorsa düz bir nesne gönderin ve diğer tarafta yeniden
  oluşturun.
- **Eşler bağımsız olarak güncellendiğinde.** Alıcı, bilinmeyen bir uzantı
  kodunda hata fırlatır. Yeni bir uzantı göndermeden önce okuyucuyu devreye alın.

## Yük sınırları {#payload-limits}

Varsayılan paket üst sınırı **16 MiB**'dir (`netron/packet/index.ts` içinde
`DEFAULT_MAX_PACKET_SIZE`) ve `maxPacketSize` seçeneğiyle (`netron/transport/types.ts`
içinde `maxPacketSize`) taşıma katmanı başına geçersiz kılınabilir. Bu sınır,
msgpack kod çözücü çalışmadan **önce** `decodePacket` içinde kontrol edilir
(aynı dosyadaki `decodePacket`); böylece aşırı büyük bir çerçevenin eşleşen bir
geçici bellek ayırmasını zorlaması ve ana bilgisayarı OOM durumuna sokması
engellenir. Sınır aşıldığında kod çözme, `PAYLOAD_TOO_LARGE` (HTTP 413) kodlu
bir `TitanError` fırlatır. TCP ek olarak gövdeyi okumadan önce *bildirilen*
uzunluk üzerinden reddeder (`TcpTransport`).

Her taşıma katmanının üzerine katmanlanmış kendi gövde/çerçeve sınırı da
vardır: HTTP taşıma katmanı istek gövdelerini sınırlar (varsayılan **10 MB**;
`TransportOptions.maxRequestSize`, `transport/types.ts` içinde `'10mb'`,
`'512kb'` veya `'1024b'` gibi insan tarafından okunabilir bir boyut `string`
değeri olarak tiplenmiştir, ancak `server.ts` çalışma zamanında sayısal bayt
değerlerini de ayrıştırır) ve WebSocket kendi sayısal `maxPayload`
(`websocket/types.ts`) değerine sahiptir. `maxPayloadBytes` seçeneği yoktur.

Daha büyük aktarımlar (dosya yüklemeleri, toplu veriler) için şunları kullanın:

- **Akış yöntemleri** — tek bir büyük dizi yerine parçalar üretin (yield).
- **Bant dışı aktarım** — Netron üzerinden bir URL veya depolama anahtarı
  iletip baytları ayrı bir HTTP yolu üzerinden alın/yükleyin.

## Gidiş-dönüş tür sadakati {#round-trip-type-fidelity}

Ortak kodekler bir `Date` değerini epoch milisaniyesi, bir `BigInt` değerini
ondalık basamaklar ve bir `Map` değerini çift sayısının ardından kodlanmış
anahtarlar ve değerler olarak kodlar. `undefined` değerinin kendi uzantısı vardır.
`undefined` olarak ayarlanan bir alan, kod çözme sonrasında mevcut kalır ve
eksik bir alandan veya `null` değerinden ayırt edilebilir.

Uygulama verileri için düz kayıtlar (plain records) kullanın. Özel bir sınıf,
örneğini yeniden oluşturmak için kayıtlı bir kodek gerektirir. İşlev değerleri
ve döngüsel grafikler sıradan kayıtlar olarak aktarılamaz.

## Performans {#performance}

Temsili istek ve yanıtlar üzerinde kodlama ve kod çözme maliyetlerini ölçün.
Bir yanıt kullanılmayan alanlar taşıyorsa kodlamadan önce sonucu projekte edin.
Taşıma katmanının paket sınırını aşan koleksiyonlar için bir akış döndürün.
[Paket kıyaslamaları](../../utilities/msgpack.md#performance)

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Tüm veritabanı satırlarını göndermek.** Depo (repository) getirme işlemi
  her sütunu içeren bir satır döndürür; istemci bunlardan yalnızca üçüne ihtiyaç
  duyar. Sunucuda daha küçük bir biçime projekte edin.
- **Dize kimliklerini `BigInt` olarak kullanmak.** msgpack `BigInt` kodlaması
  her iki yönde de bir dize dönüşümüdür. Değer bir `Number` içine sığıyorsa
  (`Number.isSafeInteger` sınırları dahilinde) `number` kullanın; 64-bit bir
  veritabanı kimliği ise `string` kullanın.
- **Hataları düz nesne olarak kodlamak.** `TitanError` yapısını, `code` ve
  `name` alanlarını sıyırır. Kodeğin `name`, `code`, `details` ve kendi
  numaralandırılabilir alanlarını koruması için `TitanError` (veya alt
  sınıflarını) fırlatın (alıcı tarafta `e.code` veya `e.name` ile ayrım yapın).
