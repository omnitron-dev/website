---
sidebar_position: 7
id: "tr/titan/netron/serialization"
slug: "/tr/docs/titan/netron/serialization"
title: "Serileştirme"
description: "İletim biçimi olarak msgpack — türler, özel kodekler ve ne zaman geçersiz kılınacağı."
locale: "tr"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4c0302eaa8e53169"
---

# Serileştirme {#serialization}

Netron; RPC argümanlarını, sonuçlarını ve hatalarını `@omnitron-dev/msgpack`
ile kodlar. Yalın değerler MessagePack iletim biçimlerini kullanır. JavaScript
türleri ve Netron servis referansları, her iki eşin üzerinde uzlaştığı uzantı
kodlarını kullanır. Titan ve Netron tarayıcı istemcisi bu değerler için aynı
iletim sözleşmelerini yapılandırır.
[MessagePack ve iletim uyumluluğu](../../utilities/msgpack.md#spec-compliance)

## Serileştiricinin yerel olarak işlediği türler {#what-the-serializer-handles-natively}

| Tür                 | İletim biçimi                          |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | uzantı 0, bir sıfır baytı içerir |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) veya float (32/64)    |
| `string`            | uzunluk ön ekli utf-8                  |
| `Buffer` | bin (ham baytlar) |
| Yalın nesneler      | map                                    |
| Diziler             | array                                  |

Bunun dışındaki her şey — `Date`, `BigInt`, `Map`, `Set`, özel sınıflar —
*kayıtlı türler* (aşağıda) aracılığıyla işlenir.

## Titan ile gelen kayıtlı türler {#registered-types-titan-ships}

Kayıtlı ("uzantı") tür, bir `encode`/`decode` geri çağırımıyla eşleştirilmiş
tek baytlık bir koddur. Kodlar `0..127` aralığında tek bayttır ve kayıt
haritası (`packages/msgpack/src/index.ts` içindeki `registerCommonTypesFor`)
aralığı şu şekilde bölümler:

- **`119..126`** — standart kütüphane / çalışma zamanı türleri (ortak tür
  kayıtları).
- **`110..118`** — ayrılmış (`TitanError`, Titan iletim katmanı tarafından
  burada `110` koduna kaydedilir).
- **`100..109`** — Netron'un kendi proxy/akış bağlantıları.
- **`1..99`** — kendi özel türleriniz için serbest.

`registerCommonTypesFor` (`packages/msgpack/src/index.ts`) tarafından
kaydedilen ortak türler:

| Tür     | Kod   | İletim biçimi                                                         |
| ------- | ----- | --------------------------------------------------------------------- |
| `Long`  | `119` | işaretsiz bayrak + 64-bit int (`long` paketi)                         |
| `BigInt`| `120` | ondalık dize olarak kodlanır                                          |
| `RegExp`| `121` | `source` + `flags`                                                    |
| `Set`   | `123` | boyut ön eki + her bir değer                                          |
| `Map`   | `124` | boyut ön eki + her bir `key`, `value`                                 |
| `Date`  | `125` | `UInt64` olarak epoch milisaniyesi (ISO değil)                        |
| `Error` | `126` | std-error kimliği + `name` / `stack` / `message` + kendi özel alanları |

(`122` ayrılmıştır ve kullanılmaz.)

Titan iletim katmanı
(`packages/titan/src/netron/packet/serializer.ts`) geri kalanları kaydeder:

| Tür               | Kod   | Notlar                                                      |
| ----------------- | ----- | ----------------------------------------------------------- |
| `TitanError`      | `110` | Sınıf + kodu koruyan tam yapılandırılmış hata               |
| `Definition`      | `109` | Servis tanımı üstverisi (dahili)                            |
| `Reference`       | `108` | Servis referansı (dahili proxy bağlantısı)                  |
| `StreamReference` | `107` | Akış tutamacı (dahili; bkz. [Akış](./streaming.md))         |

`TitanError` (kod `110`), tipli hataların hat üzerinden bozulmadan iletilmesini
sağlar. Tam olarak genel `Error` işleyicisinden (`126`) önce denetlenmesi için
ortak türlerden **önce** kaydedilir (`packages/titan/src/netron/packet/serializer.ts`)
— `TitanError`, `Error` sınıfından türediği için daha özgül olan kodeğin
kazanması gerekir. Çözme sırasında hatayı `code`, `message`, izleme alanları,
`cause` zinciri ve alt sınıfa özgü alanlarıyla (`serviceId`, `requiredPermission`,
`retryAfter`, …) birlikte yeniden oluşturur. Sunucu içi yolların sızmasını
önlemek amacıyla yığın izleri **varsayılan olarak hatta dahil edilmez**
(`packages/titan/src/netron/packet/serializer.ts` içindeki `includeStackTraces`,
güvenlik politikası T#38). Dahili `getSerializerErrorOptions()` ve
`setSerializerErrorOptions({ includeStackTraces: true })` yardımcıları dahili
tanılama amacıyla `netron/packet/serializer.ts` içinde bulunur ve `v0.4.46`
sürümünde `@omnitron-dev/titan/netron` üzerinden yeniden dışa aktarılmaz.

## Özel türler {#custom-types}

Alıcı tarafında sınıf kimliğini koruyarak doğrudan kendi türü olarak
göndermek istediğiniz alan türleri için, paylaşılan `serializer` üzerinde bir
tür kaydedin. İmza **konumsaldır**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode`,
`0..127` aralığında olmalıdır; aksi takdirde `register` bir `RangeError` fırlatır.
`100..126` kodları ayrılmış olduğundan (yukarıdaki tablolara bakın) **`1..99`**
kullanıcı bandından bir kod seçin. `encode` geri çağırımı `(value, buf) => void`
biçimindedir ve `decode` geri çağırımı yeniden oluşturulmuş değeri döndürür.
`buf` bir `SmartBuffer` örneğidir: alanları `serializer.encode(field, buf)` ile
yazın ve **aynı sırada** `serializer.decode(buf)` ile geri okuyun (veya yerleşik
`Date` kodeğinin `writeUInt64BE`/`readUInt64BE` ile yaptığı gibi doğrudan
arabelleğin tipli ilkellerini kullanın).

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

Her iki eş de uzantı kodu ile alanlarının sırası ve kodlaması konusunda
uzlaşmalıdır. Her eş, kodu kendi kurucusuna bağlayabilir. Yalnızca tek taraf
kaydederse veya kodlar farklıysa alıcı değeri yeniden oluşturamaz.

## Özel kodek NE ZAMAN kullanılmamalıdır {#when-not-to-use-a-custom-codec}

- **JSON biçimindeki veriler için.** Yalın nesneler ve diziler yerel olarak
  serileştirilir. `User` veya `Order` için özel bir kodek, anlamı
  değiştirmeden ek yük getirir.
- **Tek seferlik türler için.** Özel kodekler altyapı bileşenidir. Bir türü
  yalnızca tek bir metot kullanıyorsa yalın bir nesne gönderip diğer tarafta
  yeniden oluşturun.
- **Eşler bağımsız güncellendiğinde.** Alıcı, bilinmeyen bir uzantı kodunda
  hata fırlatır. Yeni bir uzantı göndermeden önce okuyucuyu devreye alın.

## Yük sınırları {#payload-limits}

Varsayılan paket üst sınırı **16 MiB**'dir
(`netron/packet/index.ts` içindeki `DEFAULT_MAX_PACKET_SIZE`) ve aktarım başına
`maxPacketSize` seçeneğiyle (`netron/transport/types.ts` içindeki `maxPacketSize`)
geçersiz kılınabilir. Bu sınır `decodePacket` içinde msgpack çözücüsü
çalışmadan **önce** denetlenir (aynı dosyadaki `decodePacket`); böylece aşırı
büyük bir çerçeve, eşleşen bir geçici bellek ayrımını zorlayıp sunucuda OOM'a
yol açamaz. Sınır aşıldığında çözme işlemi `PAYLOAD_TOO_LARGE` (HTTP 413) kodlu
bir `TitanError` fırlatır. TCP ayrıca gövdeyi okumadan önce *bildirilen*
uzunluğa göre reddeder (`TcpTransport`).

Her aktarımın üzerine katmanlanan kendi gövde/çerçeve sınırı da vardır: HTTP
aktarımı istek gövdelerini sınırlar (varsayılan **10 MB**; genel
`maxRequestSize` seçeneği bayt cinsinden bir `number` ya da `'10mb'` gibi insan
tarafından okunabilir bir dize kabul eder — `transport/types.ts`) ve
WebSocket'in kendi sayısal `maxPayload` (`websocket/types.ts`) ayarı vardır.
`maxPayloadBytes` diye bir seçenek yoktur.

Daha büyük aktarımlar (dosya yüklemeleri, toplu veri) için şunları kullanın:

- **Akış (streaming) metotları** — tek bir büyük dizi yerine parçalar halinde
  üretin.
- **Bant dışı aktarım** — Netron üzerinden bir URL veya depolama anahtarı
  geçin; baytları ayrı bir HTTP yoluyla indirin/yükleyin.

## Gidiş-dönüş tür sadakati {#round-trip-type-fidelity}

Ortak kodekler `Date` değerini epoch milisaniyesi olarak, `BigInt` değerini
ondalık basamaklar olarak ve `Map` değerini çift sayısının ardından kodlanmış
anahtarlar ve değerler olarak kodlar. `undefined` değerinin kendi uzantısı
vardır. `undefined` olarak ayarlanmış bir alan çözüldükten sonra da mevcut kalır
ve eksik bir alandan ya da `null` değerinden ayırt edilebilir.

Uygulama verileri için yalın kayıtlar kullanın. Özel bir sınıfın örneğini
yeniden oluşturmak için kayıtlı bir kodek gerekir. Fonksiyon değerleri ve
döngüsel graflar sıradan kayıtlar olarak aktarılamaz.

## Performans {#performance}

Temsili istek ve yanıtlar üzerinde kodlama ve çözme maliyetlerini ölçün. Bir
yanıt kullanılmayan alanlar taşıyorsa kodlamadan önce sonucu projekte edin.
Aktarımın paket sınırını aşan koleksiyonlar için bir akış döndürün.
[Paket kıyaslamaları](../../utilities/msgpack.md#performance)

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Tüm veritabanı satırlarını göndermek.** Depo sorgusu tüm sütunları içeren
  bir satır döndürür; istemcinin ise yalnızca üçüne ihtiyacı vardır. Sunucu
  tarafında daha küçük bir biçime projekte edin.
- **Dize kimlikleri `BigInt` olarak göndermek.** msgpack `BigInt` kodlaması
  her iki yönde de bir dize dönüşümüdür. Değer bir `Number` içine sığıyorsa
  (`Number.isSafeInteger` sınırları dahilinde) `number` kullanın; 64-bit
  veritabanı kimliği ise `string` kullanın.
- **Hataları yalın nesne olarak kodlamak.** Sınıf kimliğini ortadan kaldırır.
  `TitanError` alt sınıflarını kullanın; çatının kodeği bunları korur.
