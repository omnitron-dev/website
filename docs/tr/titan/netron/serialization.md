---
sidebar_position: 7
id: "tr/titan/netron/serialization"
slug: "/tr/docs/titan/netron/serialization"
title: "Serileştirme"
description: "Ağ aktarım biçimi olarak msgpack — tipler, özel kodekler ve ne zaman geçersiz kılınacağı."
locale: "tr"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# Serileştirme {#serialization}

Netron, RPC argümanlarını, sonuçlarını ve hatalarını `@omnitron-dev/msgpack` ile kodlar.
Düz değerler MessagePack ağ aktarım biçimlerini kullanır. JavaScript tipleri ve Netron servis
referansları, her iki eş (peer) tarafından üzerinde uzlaşılan uzantı kodlarını kullanır. Titan ve Netron
tarayıcı istemcisi, bu değerler için aynı ağ aktarım sözleşmelerini yapılandırır.
[MessagePack ve ağ aktarım uyumluluğu](../../utilities/msgpack.md#spec-compliance)

## Serileştiricinin yerel olarak işlediği tipler {#what-the-serializer-handles-natively}

| Tip                 | Ağ aktarım biçimi                      |
| ------------------- | -------------------------------------- |
| `null`              | nil                                    |
| `undefined`         | tek bir sıfır baytı içeren uzantı 0    |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) veya float (32/64)    |
| `string`            | uzunluk ön ekli utf-8                  |
| `Buffer`            | bin (ham baytlar)                      |
| Düz nesneler        | map                                    |
| Diziler             | array                                  |

Bunların dışındaki her şey — `Date`, `BigInt`, `Map`, `Set`, özel sınıflar —
*kayıtlı tipler* aracılığıyla işlenir (aşağıda).

## Titan'ın sunduğu kayıtlı tipler {#registered-types-titan-ships}

Kayıtlı ("uzantı") tip, bir `encode`/`decode` geri çağırım işleviyle eşleştirilmiş
tek baytlık bir koddur. Kodlar tek baytlıktır (`0..127`) ve
kayıt haritası (`packages/msgpack/src/index.ts` içindeki `registerCommonTypesFor`) bu
aralığı şu şekilde böler:

- **`119..126`** — standart kütüphane / çalışma zamanı tipleri (ortak tip
  kayıtları).
- **`110..118`** — ayrılmıştır (`TitanError`, Titan ağ aktarım katmanı tarafından
  buraya, `110` koduna kaydedilir).
- **`100..109`** — Netron'un kendi proxy/akış bağlantıları.
- **`1..99`** — kendi özel tipleriniz için serbesttir.

`registerCommonTypesFor` (`packages/msgpack/src/index.ts`) tarafından
kaydedilen ortak tipler:

| Tip     | Kod   | Ağ aktarım biçimi                                                |
| ------- | ----- | ---------------------------------------------------------------- |
| `Long`  | `119` | işaretsiz bayrak + 64 bit tam sayı (`long` paketi)               |
| `BigInt`| `120` | ondalık dize olarak kodlanır                                     |
| `RegExp`| `121` | `source` + `flags`                                               |
| `Set`   | `123` | boyut ön eki + her bir değer                                     |
| `Map`   | `124` | boyut ön eki + her bir `key`, `value`                            |
| `Date`  | `125` | `UInt64` olarak epoch milisaniyeleri (ISO değil)                 |
| `Error` | `126` | std-error kimliği + `name` / `stack` / `message` + özel alanlar  |

(`122` ayrılmıştır ve kullanılmamaktadır.)

Titan ağ aktarım katmanı
(`packages/titan/src/netron/packet/serializer.ts`) geri kalanları kaydeder:

| Tip               | Kod   | Notlar                                                      |
| ----------------- | ----- | ----------------------------------------------------------- |
| `TitanError`      | `110` | Sınıfı ve kodu koruyan tam yapılandırılmış hata             |
| `Definition`      | `109` | Servis tanımı meta verisi (dahili)                         |
| `Reference`       | `108` | Servis referansı (dahili proxy bağlantısı)                  |
| `StreamReference` | `107` | Akış tutamacı (dahili; bkz. [Akış](./streaming.md))         |

Tiplendirilmiş hataların ağ üzerinden bozulmadan iletilmesini sağlayan şey `TitanError` (`110` kodu) tipidir.
Özellikle genel `Error` işleyicisinden (`126`) önce kontrol edilmesi için ortak tiplerden
**önce** kaydedilir (`packages/titan/src/netron/packet/serializer.ts`) — `TitanError`, `Error` sınıfından
türediği için daha spesifik olan kodekin öncelik alması gerekir. Kod çözme sırasında eşleşen
hatayı `code`, `message`, izleme alanları, `cause` zinciri ve
alt sınıfa özgü tüm alanlarla (`serviceId`, `requiredPermission`,
`retryAfter`, …) yeniden oluşturur. Yığın izleri, sunucu içi dosya yollarının sızdırılmasını
önlemek için **varsayılan olarak ağ üzerinden gönderilmez**
(`packages/titan/src/netron/packet/serializer.ts` içindeki `includeStackTraces`, güvenlik politikası T#38); geliştirme araçları
`setSerializerErrorOptions({ includeStackTraces: true })` aracılığıyla bunu etkinleştirebilir.

## Özel tipler {#custom-types}

Kendi türleriyle göndermek istediğiniz alan (domain) tipleri için (alıcı tarafta sınıf
kimliğini koruyarak), paylaşılan `serializer` üzerine bir tip kaydedin.
İmza **konumsaldır**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` değeri
`0..127` aralığında olmalıdır, aksi halde `register` bir `RangeError` fırlatır; `100..126` aralığı ayrılmış olduğundan
**`1..99`** kullanıcı bandından bir kod seçin (yukarıdaki tablolara bakın). `encode` geri çağırımı `(value, buf) => void` şeklindedir ve
`decode` geri çağırımı yeniden oluşturulmuş değeri döndürür. `buf`
bir `SmartBuffer` nesnesidir: alanları `serializer.encode(field, buf)` ile yazın ve
**aynı sırayla** `serializer.decode(buf)` ile geri okuyun
(veya yerleşik `Date` kodekinin `writeUInt64BE`/`readUInt64BE` ile yaptığı gibi doğrudan arabelleğin tipli temel yöntemlerini kullanın).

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

Her iki eş de uzantı kodu ile alanlarının sırası ve kodlaması konusunda uzlaşmalıdır. Her eş, kodu kendi kurucusuna bağlayabilir. Yalnızca tek taraf kaydederse
veya kodlar farklı olursa, alıcı değeri yeniden oluşturamaz.

## Özel kodek ne zaman KULLANILMAMALIDIR {#when-not-to-use-a-custom-codec}

- **JSON biçimindeki veriler için.** Düz nesneler ve diziler yerel olarak
  serileştirilir. `User` veya `Order` için özel bir kodek eklemek, anlamsallığı
  değiştirmeden yalnızca ek yük getirir.
- **Tek seferlik tipler için.** Özel kodekler altyapı bileşenleridir. Bir tipi
  yalnızca tek bir metot kullanıyorsa, düz bir nesne gönderip karşı tarafta
  yeniden oluşturun.
- **Eşler birbirinden bağımsız güncellendiğinde.** Alıcı, bilinmeyen bir uzantı
  kodunda hata fırlatır. Yeni bir uzantıyı göndermeden önce okuyucu tarafı ekleyin.

## Yük sınırları {#payload-limits}

Varsayılan paket tavanı **16 MiB**'dir
(`netron/packet/index.ts` içindeki `DEFAULT_MAX_PACKET_SIZE`) ve `maxPacketSize` seçeneğiyle aktarım başına
geçersiz kılınabilir (`netron/transport/types.ts` içindeki `maxPacketSize`). Bu sınır, msgpack kod çözücüsü çalışmadan **önce** `decodePacket` içinde
kontrol edilir (aynı dosyadaki `decodePacket`); böylece aşırı büyük bir çerçeve buna karşılık gelen bir
geçici bellek ayırmaya yol açıp sunucuda bellek yetersizliğine (OOM) neden olamaz. Sınır aşıldığında kod çözme işlemi,
`PAYLOAD_TOO_LARGE` kodlu (HTTP 413) bir `TitanError` fırlatır. TCP ayrıca
gövdeyi okumadan önce *bildirilen* uzunluğa göre reddeder
(`TcpTransport`).

Her aktarım katmanının da bunun üzerine katmanlanmış kendi gövde/çerçeve sınırı vardır:
HTTP aktarımı istek gövdelerini sınırlar (varsayılan **10 MB**; herkese açık
seçenek `'10mb'` gibi okunabilir bir dize olan `maxRequestSize` şeklindedir —
`transport/types.ts`) ve WebSocket kendi sayısal `maxPayload` seçeneğine
sahiptir (`websocket/types.ts`). `maxPayloadBytes` diye bir
seçenek yoktur.

Daha büyük aktarımlar için (dosya yüklemeleri, toplu veriler) şunları kullanın:

- **Akış metotları** — tek bir büyük dizi yerine parçalar üretin.
- **Bant dışı aktarım** — Netron üzerinden bir URL veya depolama anahtarı geçirin;
  baytları ayrı bir HTTP yolu üzerinden çekin/yükleyin.

## Gidiş-dönüş tip sadakati {#round-trip-type-fidelity}

Ortak kodekler bir `Date` değerini epoch milisaniyesi olarak, bir `BigInt` değerini ondalık
basamaklar olarak ve bir `Map` değerini ise çift sayısının ardından gelen kodlanmış anahtarlar ve değerler olarak kodlar.
`undefined` kendi uzantısına sahiptir. `undefined` olarak ayarlanmış bir alan, kod çözme sonrasında varlığını
korur ve eksik bir alandan ya da `null` değerinden ayırt edilebilir.

Uygulama verileri için düz kayıtlar kullanın. Özel bir sınıf, bir örneğini yeniden oluşturmak için kayıtlı
bir kodek gerektirir. İşlev değerleri ve döngüsel graflar
sıradan kayıtlar olarak aktarılamaz.

## Performans {#performance}

Temsili istek ve yanıtlar üzerinde kodlama ve kod çözme maliyetlerini ölçün.
Bir yanıt kullanılmayan alanlar taşıyorsa, sonucu kodlamadan önce projekte edin.
Aktarımın paket sınırını aşan koleksiyonlar için bir akış döndürün.
[Paket kıyaslamaları](../../utilities/msgpack.md#performance)

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Tüm veritabanı satırlarını göndermek.** Repository sorgusu her sütunu içeren
  bir satır döndürür; istemcinin ise bunlardan üçüne ihtiyacı vardır. Sunucu tarafında
  daha küçük bir yapıya projekte edin.
- **Dize kimlikleri `BigInt` olarak göndermek.** msgpack `BigInt` kodlaması
  her iki yönde de dize dönüşümü yapar. Değer bir `Number` içine sığıyorsa
  (`Number.isSafeInteger` sınırları içindeyse) `number` kullanın; 64 bitlik bir veritabanı kimliği ise `string` kullanın.
- **Hataları düz nesneler olarak kodlamak.** Sınıf kimliğini ortadan kaldırır.
  `TitanError` alt sınıflarını kullanın; çerçevenin kodeki bunları korur.
