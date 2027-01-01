---
sidebar_position: 5
id: "tr/utilities/msgpack"
slug: "/tr/docs/utilities/msgpack"
title: "msgpack Paketi"
description: "İkili RPC değerlerini kodlayın, JavaScript türlerini kaydedin ve MessagePack çerçevelerini okuyun."
locale: "tr"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron, RPC argümanlarını ve sonuçlarını kodlamak için bu paketi kullanır. Varsayılan
serileştirici düz verileri işler ve `Date`, `Map`, `Set` ile `BigInt` gibi JavaScript
değerleri için uzantı kodekleri sağlar.

## İletim biçimi seçimi {#why-messagepack-not-json}

Eşlerden biri ikili yükler beklediğinde veya her iki eş uzantı kodeklerini
paylaştığında MessagePack kullanın. JSON; insan tarafından okunabilen yapılandırmalar,
günlükler ve HTTP istemcileri için uygundur. Diller arası bir sınırda tarihlerin,
tam sayıların ve uzantı değerlerinin temsili konusunda diğer uç nokta ile mutabık kalın.

## Hızlı başlangıç {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

Varsayılan serileştirici, bu örnekte kullanılan uzantı türlerini kaydeder.

## Yerleşik yerel türler {#built-in-native-types}

| Tür | Uzantı Kimliği | Notlar |
| --- | -------------- | ------ |
| `Error` (alt sınıflar dahil) | 126 | ad + yığın + ileti + özel kendi alanları |
| `Date` | 125 | uint64 ms epoch |
| `Map<K, V>` | 124 | Anahtarlar kodlanabilir herhangi bir tür olabilir |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Kaynak + bayraklar |
| `BigInt` | 120 | Keyfi duyarlılık (dize olarak kodlanır) |
| `Long` | 119 | `long` kütüphanesi aracılığıyla 64-bit tam sayılar |
| `Buffer` | bin biçimi | Kodlayıcıya ikili girdi. Kod çözücü ayrıca kodlanmış baytları bir `Uint8Array` görünümünden okur. |

İçe aktarma sırasında varsayılan `serializer` üzerine `registerCommonTypesFor()`
tarafından kaydedilir; bu nedenle `encode`/`decode` bunları kutudan çıktığı haliyle işler.

## Özel uzantılar {#custom-extensions}

Kendi türünüzü benzersiz bir kimlikle bir `Serializer` üzerine kaydedin. Kullanıcı
türleri **1–99** aralığını kullanır (100–109 Netron için, 110–118 dahili türler için,
119–126 yukarıdaki yerleşik türler için ayrılmıştır; geçerli aralık 0–127'dir).
`encode` geri çağrısı **sağlanan arabelleğe yazar**; `decode` ise buradan okur:

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

Yalın bir `new Serializer()` boş başlar; yerel türlere de ihtiyacınız varsa
`registerCommonTypesFor` çağrısı yapın. Sınıf yapıcısı yerine özel bir yüklem
(predicate) denetimi gerektiren değerler için `serializer.registerEncoder(id, check, encode)`
ile birlikte `serializer.registerDecoder(id, decode)` kullanın — `encode(obj, buf)`
geri çağrısı bir `SmartBuffer` içine yazıp `void` döndüren `register()` yönteminden
farklı olarak, `registerEncoder` içindeki `encode(obj)` geri çağrısının kodlanmış
yük baytlarını içeren **bir `Buffer` döndürmesi** gerektiğini unutmayın. Alıcının
türü doğru şekilde çözebilmesi için aynı kayda sahip olması gerekir.

## İleti okuma {#safe-decoding--trydecode}

`tryDecode` ilk değeri okur ve `{ value, bytesConsumed }` nesnesini döndürür;
burada `bytesConsumed`, kodlanmış değerin tam bayt uzunluğudur. Eksik girdi veya
kod çözme hatası durumunda `null` döndürür. Tam bir çerçeve için fırlatılan
hataya ihtiyacınız olduğunda `decode` kullanın. Çağıran, çağrılar arasında girdi
arabelleğinin sahibidir ve kalan baytları `subarray(message.bytesConsumed)` ile
dilimleyebilir. Bu örnek, sınırın görünür olması için iki tam ileti kullanır.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

Üst düzey `decode` ve `tryDecode` yardımcıları da bir `SmartBuffer` nesnesinin
geçerli okuma ofsetine uyar. Okuma yaparken `SmartBuffer` imlecini yerinde
ilerletmek istediğinizde `serializer.decode(cursor)` kullanın.

## Performans ölçümü {#performance}

Dağıttığınız yükü ve çalışma zamanını kıyaslama testine tabi tutun. Kısa bir RPC
isteği, büyük bir koleksiyon ve kayıtlı bir uzantı farklı yolları çalıştırır.
Paket, kodlama ve kod çözmeyi ayrı ayrı karşılaştırır. Derlenmiş bir Omni çalışma
kopyasından şu komutu çalıştırın

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Kod çözme ölçümleri önceden kodlanmış girdi kullanır. İki revizyonu
karşılaştırırken Node sürümünü, iş yükünü ve çıktı boyutunu kaydedin.

## Hata gidiş-dönüşleri {#error-round-trips}

`Error` (ve standart alt sınıfları), yerleşik 126 numaralı uzantı türü
işleyicisi tarafından kodlanır — `name`, `message`, `stack` ve tüm özel
**kendi** alanları korunur:

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

Sunucu tarafındaki yığın dizesi korunur — dağıtık hata ayıklama için
kullanışlıdır. Yapıcının küçük bir **yerleşik** hata sınıfları tablosuyla
(`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`,
`URIError`) eşleştirildiğini unutmayın; özel bir `class FooError extends Error`
verilerini ve `.name` özelliğini gidiş-dönüşte korur ancak `FooError` olarak
değil, düz bir `Error` olarak geri çözülür. `Serializer` üzerinde `registerError`
yöntemi yoktur.

## SmartBuffer {#smartbuffer}

`./smart-buffer` alt yolundan dışa aktarılan dahili otomatik büyüyen
arabellek oluşturucu:

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

Türlendirilmiş `writeXxx` / `readXxx` yöntemleri (UInt8/Int8, 16/32-bit BE,
`long` aracılığıyla 64-bit BE, float/double), imleç/arabellek yardımcıları
(`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
`toBuffer()`, `getRemainingBuffer()` ve statik `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()` yapıcılarını sağlar. Otomatik büyür; önceden
boyutlandırma gerekmez.

## API yüzeyi {#api-surface}

| Dışa Aktarım | Kullanım |
| --- | --- |
| `encode(value)` | Paylaşılan varsayılan serileştirici ile tek bir değeri kodlar. |
| `decode(bytes)` | Bir değeri okur veya bir kod çözme hatası fırlatır. |
| `tryDecode(bytes)` | Bir değeri ve tam `bytesConsumed` değerini okur veya `null` döndürür. Bkz. [İleti okuma](#safe-decoding--trydecode). |
| `serializer` | Paylaşılan serileştiriciye ve kayıtlı uzantılarına erişir. |
| `Serializer` | Bu adlandırılmış dışa aktarım ile bağımsız bir kodek kayıt defteri oluşturur. |
| `registerCommonTypesFor(instance)` | Paketin yaygın JavaScript uzantılarını bir örneğe kaydeder. |
| `SmartBuffer` | Bayt dizileri oluşturur veya okur. `@omnitron-dev/msgpack/smart-buffer` alt yolundan içe aktarın. |

## Kullanıldığı yerler {#where-its-used-in-the-stack}

Titan'ın Netron paket serileştiricisi ve Netron tarayıcı istemcisi, eşlerinin
paylaştığı kodeklerle birer `Serializer` yapılandırır. Paket katmanı ayrıca
servis referanslarını ve türlendirilmiş hataları tanımlar. [Netron serileştirmesi](../titan/netron/serialization.md)

## İletim uyumluluğu {#spec-compliance}

Düz nesneler kendi numaralandırılabilir dize anahtarlarını kodlar: 15 çifte
kadar `fixmap`, 16 ile 65.535 arası `map16` ve daha büyük nesneler `map32`
kullanır. Çift yönlü testler `@msgpack/msgpack` ile 65.535, 65.536 ve 70.000
çifti kapsar. [MessagePack eşlem biçimleri](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Bir JavaScript `Map` nesnesi 124 numaralı uzantıyı kullanır ve anahtarlarının
türlerini korur. Başka bir uygulama kullanan eşlerin Omnitron'un uzantı
değerleri için eşleşen kodeklere ihtiyacı vardır.

## Ne zaman MessagePack, ne zaman JSON {#when-to-use-vs-json}

| MessagePack Kullanın | JSON Kullanın |
| -------------------- | ------------- |
| Türlerin gidiş-dönüşte korunması gereken RPC | Tarayıcıda hata ayıklanabilir HTTP API'leri |
| Boyutun önemli olduğu depolama | Yapılandırma dosyaları |
| İkili ağırlıklı yükler | İnsan tarafından okunabilen günlükler |
| Yapıyı koruyan diller arası iletişim | Web standartları (REST, GraphQL) |

Omnitron'un kendisi için: İletim hattı için MessagePack, yapılandırma / insan
incelemesi katmanı için JSON.

## Ayrıca bkz. {#see-also}

- [Netron aktarımları](../frontend/netron/transports.md) — bunu varsayılan iletim biçimi olarak kullanır
- [common](./common.md) — kardeş yardımcı paket
- [eventemitter](./eventemitter.md) — titan-events içinde birlikte kullanılır
