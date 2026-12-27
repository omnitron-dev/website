---
sidebar_position: 5
id: "tr/utilities/msgpack"
slug: "/tr/docs/utilities/msgpack"
title: "msgpack Paketi"
description: "İkili RPC değerlerini kodlayın, JavaScript türlerini kaydedin ve MessagePack çerçevelerini okuyun."
locale: "tr"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron, RPC argümanlarını ve sonuçlarını kodlamak için bu paketi kullanır. Varsayılan serileştirici düz verileri işler ve `Date`, `Map`, `Set` ve `BigInt` gibi JavaScript değerleri için uzantı kodekleri sunar.

## İletim formatı seçimi {#why-messagepack-not-json}

Eşlerden biri ikili yük beklediğinde veya her iki eş uzantı kodeklerini paylaştığında MessagePack kullanın. JSON; insan tarafından okunabilir yapılandırmalar, günlükler ve HTTP istemcileri için uygundur. Diller arası bir sınırda, tarihlerin, tam sayıların ve uzantı değerlerinin gösterimi konusunda diğer uç noktayla mutabık kalın.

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

| Tür | Uzantı kimliği | Notlar |
| --- | -------------- | ------ |
| `Error` (alt sınıflar dahil) | 126 | name + stack + message + özel kendi alanları |
| `Date` | 125 | uint64 ms epoch |
| `Map<K, V>` | 124 | Anahtarlar kodlanabilir herhangi bir türde olabilir |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Kaynak + bayraklar |
| `BigInt` | 120 | Keyfi duyarlılık (dize olarak kodlanır) |
| `Long` | 119 | `long` kütüphanesi üzerinden 64 bit tam sayılar |
| `Buffer` | bin formatı | Kodlayıcıya ikili girdi. Kod çözücü ayrıca kodlanmış baytları bir `Uint8Array` görünümünden de okur. |

İçe aktarma sırasında varsayılan `serializer` üzerinde `registerCommonTypesFor()` tarafından kaydedilir; böylece `encode`/`decode` bunları ek bir yapılandırma gerektirmeden işler.

## Özel uzantılar {#custom-extensions}

Kendi türünüzü benzersiz bir kimlikle bir `Serializer` üzerine kaydedin. Kullanıcı türleri **1–99** aralığını kullanır (100–109 Netron için, 110–118 dahili türler için, 119–126 yukarıdaki yerleşik türler için ayrılmıştır; geçerli aralık 0–127'dir). `encode` geri çağrısı **sağlanan arabelleğe yazar**; `decode` ise buradan okur:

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

Yalın bir `new Serializer()` boş başlar; yerel türlere de ihtiyacınız varsa `registerCommonTypesFor` çağrısı yapın. Alıcının da türü doğru şekilde çözebilmesi için aynı kayda sahip olması gerekir.

## Bir mesajı okuma {#safe-decoding--trydecode}

`tryDecode` ilk değeri okur. Eksik girdi veya kod çözme hatası durumunda `null` döndürür. Tam bir çerçeve için hataya ihtiyacınız olduğunda `decode` kullanın. Çağrılar arasında girdi arabelleğinin sahipliği çağırana aittir.

`main` dalında `bytesConsumed`, ilk kodlanmış değerin uzunluğudur. Çağıran, kalan baytları bir sonraki okuması için saklayabilir. Bu örnek, sınırın görülebilmesi için iki tam mesaj kullanır.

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

npm `0.4.12` sürümünde `tryDecode` işlevine her seferinde tek bir tam çerçeve verin. O sürüm, sağlanan arabelleğin uzunluğunu raporlar. `main` dalında ise üst düzey yardımcılar bir `SmartBuffer`'ın mevcut okuma ofsetini de dikkate alır. Okudukça imleci ilerletmek için `serializer.decode(cursor)` kullanın.

## Performans ölçümü {#performance}

Dağıtımını yaptığınız yükü ve çalışma zamanını kıyaslayın. Kısa bir RPC isteği, büyük bir koleksiyon ve kayıtlı bir uzantı farklı kod yollarını çalıştırır. Paket, kodlama ve kod çözmeyi ayrı ayrı karşılaştırır. Derlenmiş bir Omni deposundan şu komutu çalıştırın

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

`main` dalındaki kod çözme ölçümleri önceden kodlanmış girdi kullanır. İki revizyonu karşılaştırırken Node sürümünü, iş yükünü ve çıktı boyutunu kaydedin.

## Hata gidiş-dönüşleri {#error-round-trips}

`Error` (ve standart alt sınıfları) yerleşik 126 numaralı uzantı türü işleyicisi tarafından kodlanır — `name`, `message`, `stack` ve özel tüm **kendi** alanları korunur:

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

Sunucu tarafındaki yığın izi (`stack`) dizesi korunur — dağıtık hata ayıklama için faydalıdır. Kurucunun küçük bir **yerleşik** hata sınıfları tablosuyla (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`) eşleştirildiğini unutmayın; özel bir `class FooError extends Error` sınıfı verisini ve `.name` özelliğini gidiş-dönüşte korur ancak `FooError` olarak değil, düz bir `Error` olarak çözülür. `Serializer` üzerinde bir `registerError` metodu bulunmaz.

## SmartBuffer {#smartbuffer}

`./smart-buffer` alt yolundan dışa aktarılan dahili, otomatik büyüyen arabellek oluşturucu:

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

Tür güvenli `writeXxx` / `readXxx` metotlarını (UInt8/Int8, 16/32-bit BE, `long` üzerinden 64-bit BE, float/double) ayrıca `toBuffer()`, `getRemainingBuffer()` ve statik `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()` kurucularını sağlar. Otomatik olarak büyür; önceden boyutlandırma gerekmez.

## API yüzeyi {#api-surface}

| Dışa Aktarım | Kullanım |
| --- | --- |
| `encode(value)` | Paylaşılan varsayılan serileştirici ile tek bir değeri kodlar. |
| `decode(bytes)` | Bir değeri okur veya bir kod çözme hatası fırlatır. |
| `tryDecode(bytes)` | Bir değeri ve tüketilen uzunluğunu okur ya da `null` döndürür. Sürüme özgü çerçeveleme için [Bir mesajı okuma](#safe-decoding--trydecode) bölümüne bakın. |
| `serializer` | Paylaşılan serileştiriciye ve kayıtlı uzantılarına erişir. |
| `Serializer` | Bu adlandırılmış dışa aktarım ile bağımsız bir kodek kayıt defteri oluşturur. |
| `registerCommonTypesFor(instance)` | Paketin yaygın JavaScript uzantılarını bir örnek üzerine kaydeder. |
| `SmartBuffer` | Bayt dizileri oluşturur veya okur. `@omnitron-dev/msgpack/smart-buffer` alt yolundan içe aktarılır. |

## Kullanıldığı yerler {#where-its-used-in-the-stack}

Titan'ın Netron paket serileştiricisi ve Netron tarayıcı istemcisinin her biri, eşlerinin paylaştığı kodeklerle bir `Serializer` yapılandırır. Paket katmanı ayrıca servis referanslarını ve türlendirilmiş hataları tanımlar. [Netron serileştirmesi](../titan/netron/serialization.md)

## İletim uyumluluğu {#spec-compliance}

Düz nesneler kendi numaralandırılabilir dize anahtarlarını kodlar. `main` dalında 15 çifte kadar `fixmap`, 16 ile 65.535 arası `map16` ve daha büyük nesneler `map32` kullanır. Çift yönlü testler `@msgpack/msgpack` ile 65.535, 65.536 ve 70.000 çifti kapsar. 65.535 çiftin üzerinde bir harita gönderen veya alan her Omnitron eşinin `main` dalındaki düzeltmeye ihtiyacı vardır. [MessagePack harita formatları](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Bir JavaScript `Map` nesnesi 124 numaralı uzantıyı kullanır ve anahtarlarının türlerini korur. Başka bir implementasyon kullanan eşlerin, Omnitron'un uzantı değerleri için eşleşen kodeklere ihtiyacı vardır.

## Ne zaman JSON yerine kullanılmalı {#when-to-use-vs-json}

| MessagePack Kullanın | JSON Kullanın |
| -------------------- | ------------- |
| Türlerin gidiş-dönüşte korunması gereken RPC'ler | Tarayıcıda hata ayıklanabilir HTTP API'leri |
| Boyutun önemli olduğu depolama alanları | Yapılandırma dosyaları |
| İkili veri ağırlıklı yükler | İnsan tarafından okunabilir günlükler |
| Yapıyı koruyan diller arası iletişim | Web standartları (REST, GraphQL) |

Omnitron'un kendisi için: Ağ iletişimi için MessagePack, yapılandırma / insan inceleme katmanı için JSON.

## Ayrıca bakınız {#see-also}

- [Netron aktarımları](../frontend/netron/transports.md) — bunu varsayılan iletim formatı olarak kullanır
- [common](./common.md) — kardeş yardımcı paket
- [eventemitter](./eventemitter.md) — titan-events içinde birlikte kullanılır
