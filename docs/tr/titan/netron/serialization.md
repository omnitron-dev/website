---
sidebar_position: 7
id: "tr/titan/netron/serialization"
slug: "/tr/docs/titan/netron/serialization"
title: "Serileştirme"
description: "İletim biçimi olarak msgpack — türler, özel codec'ler ve ne zaman geçersiz kılınacağı."
locale: "tr"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# Serileştirme {#serialization}

Netron, RPC argümanlarını, sonuçlarını ve hatalarını `@omnitron-dev/msgpack` ile
kodlar. Yalın değerler MessagePack iletim biçimlerini kullanır. JavaScript türleri
ve Netron servis referansları, her iki tarafın üzerinde anlaştığı uzantı kodlarını
kullanır. Titan ve Netron tarayıcı istemcisi bu değerler için aynı iletim
sözleşmelerini yapılandırır.
[MessagePack ve iletim uyumluluğu](../../utilities/msgpack.md#spec-compliance)

## Serileştiricinin yerel olarak işlediği türler {#what-the-serializer-handles-natively}

| Tür                 | İletim biçimi                           |
| ------------------- | --------------------------------------- |
| `null`              | nil                                     |
| `undefined`         | uzantı 0, bir sıfır baytı içerir        |
| `boolean`           | true / false                            |
| `number`            | int (8/16/32/64) veya float (32/64)     |
| `string`            | uzunluk önekli utf-8                    |
| `Buffer`            | bin (ham baytlar)                       |
| Yalın nesneler      | map                                     |
| Diziler             | array                                   |

Bunun dışındaki her şey — `Date`, `BigInt`, `Map`, `Set`, özel sınıflar —
*kayıtlı türler* (aşağıda) aracılığıyla işlenir.

## Titan'ın sunduğu kayıtlı türler {#registered-types-titan-ships}

Kayıtlı ("uzantı") tür, bir `encode`/`decode` geri çağırma işleviyle eşleştirilmiş
tek baytlık bir koddur. Kodlar `0..127` aralığında tek bayttır ve kayıt haritası
(`packages/msgpack/src/index.ts` içindeki `registerCommonTypesFor`) bu aralığı şu
şekilde böler:

- **`119..126`** — standart kütüphane / çalışma zamanı türleri (yaygın tür
  kayıtları).
- **`110..118`** — ayrılmıştır (`TitanError`, Titan iletim katmanı tarafından
  burada `110` koduna kaydedilir).
- **`100..109`** — Netron'un kendi proxy/akış bağlantısı.
- **`1..99`** — kendi özel türleriniz için serbesttir.

`registerCommonTypesFor` (`packages/msgpack/src/index.ts`) tarafından kaydedilen
yaygın türler:

| Tür     | Kod   | İletim biçimi                                                         |
| ------- | ----- | --------------------------------------------------------------------- |
| `Long`  | `119` | işaretsiz bayrak + 64-bit int (`long` paketi)                         |
| `BigInt`| `120` | ondalık dize olarak kodlanır                                          |
| `RegExp`| `121` | `source` + `flags`                                                    |
| `Set`   | `123` | boyut öneki + her bir değer                                           |
| `Map`   | `124` | boyut öneki + her bir `key`, `value`                                  |
| `Date`  | `125` | `UInt64` olarak epoch milisaniyesi (ISO değil)                        |
| `Error` | `126` | std-error kimliği + `name` / `stack` / `message` + kendi özel alanları |

(`122` ayrılmıştır ve kullanılmaz.)

Kalanları Titan iletim katmanı
(`packages/titan/src/netron/packet/serializer.ts`) kaydeder:

| Tür               | Kod   | Notlar                                                     |
| ----------------- | ----- | ---------------------------------------------------------- |
| `TitanError`      | `110` | Sınıfı ve kodu koruyan tam yapılandırılmış hata            |
| `Definition`      | `109` | Servis tanımı meta verisi (dahili)                         |
| `Reference`       | `108` | Servis referansı (dahili proxy bağlantısı)                 |
| `StreamReference` | `107` | Akış tutamacı (dahili; bkz. [Akış](./streaming.md))        |

`TitanError` (`110` kodu), türlendirilmiş hataların iletim hattından bozulmadan
geçmesini sağlayan şeydir. Özellikle genel `Error` işleyicisinden (`126`) önce
denetlenmesi için yaygın türlerden **önce** kaydedilir
(`packages/titan/src/netron/packet/serializer.ts`) — `TitanError`, `Error`
sınıfını genişlettiğinden daha spesifik codec'in kazanması gerekir. Kod çözme
sırasında eşleşen hatayı `code`, `message`, izleme alanları, `cause` zinciri ve
alt sınıfa özgü alanlarla (`serviceId`, `requiredPermission`, `retryAfter`, …)
birlikte yeniden oluşturur. Yığın izleri, sunucunun dahili yollarını sızdırmaktan
kaçınmak için **varsayılan olarak iletimde atlanır** (`packages/titan/src/netron/packet/serializer.ts`
içindeki `includeStackTraces`, güvenlik politikası T#38); geliştirme araçları
`getSerializerErrorOptions()` ile bunları inceleyebilir veya
`setSerializerErrorOptions({ includeStackTraces: true })` aracılığıyla etkinleştirebilir.

## Özel türler {#custom-types}

Alıcıda sınıf kimliğini koruyarak doğrudan kendi türü olarak göndermek
istediğiniz alan türleri için paylaşılan `serializer` üzerine bir tür kaydedin.
İmza **konumsaldır**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` değeri
`0..127` aralığında olmalıdır, aksi halde `register` bir `RangeError` fırlatır;
`100..126` ayrılmış olduğundan (yukarıdaki tablolara bakın) **`1..99`** kullanıcı
bandından bir kod seçin. `encode` geri çağırma işlevi `(value, buf) => void`
şeklindedir ve `decode` geri çağırma işlevi yeniden oluşturulan değeri döndürür.
`buf` bir `SmartBuffer` nesnesidir: alanları `serializer.encode(field, buf)` ile
yazın ve **aynı sırada** `serializer.decode(buf)` ile geri okuyun (veya yerleşik
`Date` codec'inin `writeUInt64BE`/`readUInt64BE` ile yaptığı gibi doğrudan
arabelleğin türlendirilmiş ilkel yöntemlerini kullanın).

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

Her iki taraf da uzantı kodu ile alanlarının sırası ve kodlaması konusunda
mutabık kalmalıdır. Her taraf kodu kendi yapıcısına bağlayabilir. Yalnızca bir
taraf kaydederse veya kodlar farklıysa alıcı değeri yeniden oluşturamaz.

## Özel codec ne zaman kullanılmamalıdır {#when-not-to-use-a-custom-codec}

- **JSON biçimli veriler için.** Yalın nesneler ve diziler yerel olarak
  serileştirilir. `User` veya `Order` için özel bir codec, anlamı değiştirmeden
  ek yük getirir.
- **Tek seferlik türler için.** Özel codec'ler altyapıdır. Bir türü yalnızca
  tek bir yöntem kullanıyorsa yalın bir nesne gönderin ve diğer tarafta yeniden
  oluşturun.
- **Taraflar bağımsız güncellendiğinde.** Alıcı, bilinmeyen bir uzantı kodunda
  hata fırlatır. Yeni bir uzantı göndermeden önce okuyucuyu devreye alın.

## Yük sınırları {#payload-limits}

Varsayılan paket üst sınırı **16 MiB**'dir (`netron/packet/index.ts` içindeki
`DEFAULT_MAX_PACKET_SIZE`) ve `maxPacketSize` seçeneğiyle aktarım başına
geçersiz kılınabilir (`netron/transport/types.ts` içindeki `maxPacketSize`). Bu
sınır, `decodePacket` içinde msgpack kod çözücüsü çalışmadan **önce** denetlenir
(aynı dosyadaki `decodePacket`); böylece aşırı büyük bir çerçeve eşdeğer bir
geçici bellek ayırmasına zorlayıp ana bilgisayarı OOM durumuna düşüremez. Sınır
aşıldığında kod çözme, `PAYLOAD_TOO_LARGE` (HTTP 413) koduna sahip bir
`TitanError` fırlatır. TCP ayrıca gövdeyi okumadan önce *bildirilen* uzunluk
üzerinden reddeder (`TcpTransport`).

Her aktarımın üzerine katmanlanmış kendi gövde/çerçeve sınırı da vardır: HTTP
aktarımı istek gövdelerini sınırlar (varsayılan **10 MB**; herkese açık
`maxRequestSize` seçeneği bayt cinsinden bir `number` veya `'10mb'` gibi okunabilir
bir dize kabul eder — `transport/types.ts`) ve WebSocket'in kendi sayısal
`maxPayload` sınırı vardır (`websocket/types.ts`). `maxPayloadBytes` seçeneği
yoktur.

Daha büyük aktarımlar (dosya yüklemeleri, toplu veriler) için şunları kullanın:

- **Akış yöntemleri** — tek bir büyük dizi yerine parçalar halinde değer üretin.
- **Bant dışı aktarım** — Netron üzerinden bir URL veya depolama anahtarı
  iletin; baytları ayrı bir HTTP yolu üzerinden alın veya yükleyin.

## Gidiş-dönüş tür sadakati {#round-trip-type-fidelity}

Yaygın codec'ler `Date` değerini epoch milisaniyesi olarak, `BigInt` değerini
ondalık basamaklar olarak ve `Map` değerini çift sayısının ardından kodlanmış
anahtarlar ve değerler olarak kodlar. `undefined` kendi uzantısına sahiptir.
`undefined` olarak ayarlanmış bir alan kod çözme sonrasında varlığını korur ve
eksik bir alandan veya `null` değerinden ayırt edilebilir.

Uygulama verileri için yalın kayıtlar kullanın. Özel bir sınıf, örneği yeniden
oluşturmak için kayıtlı bir codec gerektirir. İşlev değerleri ve döngüsel
çizgeler sıradan kayıtlar olarak aktarılamaz.

## Performans {#performance}

Temsili istek ve yanıtlarda kodlama ve kod çözme maliyetlerini ölçün. Bir yanıt
kullanılmayan alanlar taşıyorsa kodlamadan önce sonuç üzerinde projeksiyon
uygulayın. Aktarımın paket sınırını aşan koleksiyonlar için bir akış döndürün.
[Paket karşılaştırmaları](../../utilities/msgpack.md#performance)

## Anti-kalıplar {#anti-patterns}

- **Tüm veritabanı satırlarını göndermek.** Depo sorgusu her sütunu içeren bir
  satır döndürür; istemci bunların yalnızca üçüne ihtiyaç duyar. Sunucuda daha
  küçük bir yapıya projeksiyon uygulayın.
- **Dize kimlikleri `BigInt` olarak göndermek.** msgpack `BigInt` kodlaması
  her iki yönde de dize dönüştürmesidir. Değer bir `Number` içine sığıyorsa
  (`Number.isSafeInteger` sınırları içinde) `number` kullanın; 64-bit veritabanı
  kimliği ise `string` kullanın.
- **Hataları yalın nesneler olarak kodlamak.** Sınıf kimliğini ortadan kaldırır.
  `TitanError` alt sınıflarını kullanın; çerçevenin codec'i bunları korur.
