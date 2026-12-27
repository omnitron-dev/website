---
sidebar_position: 2
id: "tr/utilities/common"
slug: "/tr/docs/utilities/common"
title: "Ortak Yardımcılar"
description: "Tür yüklemleri, promise yardımcıları, nesne araçları, veri yapıları."
locale: "tr"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Odaklı bir TypeScript yardımcı kütüphanesi. Doğru tür daraltma (narrowing)
sağlayan tür yüklemleri, promise yaşam döngüsü yardımcıları, ergonomik nesne
araçları ve küçük, yüksek performanslı veri yapıları sunar. Node.js ve Bun
ortamlarında çalışır.

`packages/common/src/` üzerinden doğrulanmıştır.

## Modüller {#modules}

| Modül | Yüzey |
| ------ | ------- |
| `predicates` | 50'den fazla tür yüklemi (`isString`, `isPlainObject`, `isPromise`, …) + platform bayrakları |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `callbackify` |
| `omit` | Derin / yol tabanlı / yüklem tabanlı özellik çıkarma |
| `entries` | Türlendirilmiş `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) sınırsız FIFO kuyruğu |
| `timed-map` | TTL Map (otomatik süresi dolan girdiler) |
| `p-limit` | Promise eşzamanlılık sınırlayıcı |
| `decimal` | Kayıpsız ondalık aritmetik |

## Tür yüklemleri {#type-predicates}

Tür daraltma sağlayan uygun `is X` dönüş türlerine sahip 50'den fazla yüklem:

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function process(value: unknown) {
  if (isString(value))     return value.toUpperCase();   // ← narrowed to string
  if (isPlainObject(value)) return Object.keys(value);   // ← narrowed to object
  if (isPromise(value))    return value.then(handle);    // ← narrowed to Promise
  return value;
}
```

Ayrıca platform bayrakları (içe aktarma sırasında bir kez ayarlanır):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise yardımcıları {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — dışarıdan kontrol edilen promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Uygulamanın bir bölümünün beklediği bir promise'i başka bir geri çağrının
sonuçlandırması gerektiğinde `defer<T>()` kullanın. Tutamaç (handle), `promise`,
`resolve` ve `reject` alanlarını hemen sağlar.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Bir promise'i sarmalar; zamanında sonuçlanmazsa `Error('Timeout of 5000ms exceeded')`
ile reddeder. Seçenekler `{ unref?, signal? }` şeklindedir — `signal`, harici kodun
erken iptal etmesini sağlar (`Error('Timeout aborted')` ile reddeder).

### `retry(callback, opts | max)` {#retrycallback-opts--max}

```typescript
import { retry } from '@omnitron-dev/common';

const data = await retry(
  ({ current }) => fetch(url).then(r => r.json()),   // callback gets { current } attempt no.
  {
    max:             5,           // max attempts
    timeout:         8_000,       // per-attempt timeout (ms), optional
    backoffBase:     500,         // base delay (ms), default 100
    backoffExponent: 2,           // multiplier, default 1.1
    match:           [NetworkError, /ECONN/],  // only retry matching errors
    name:            'fetchJson',
    report:          (msg, opts, err) => log(msg),
  },
);

// Shorthand — just a max attempt count:
await retry(() => doThing(), 3);
```

Üstel geri çekilme (`backoffBase * backoffExponent^(attempt-1)`), isteğe bağlı
deneme başına `timeout` ve hangi hataların yeniden denemeyi tetikleyeceğini
sınırlandırmak için `match` (dizeler, RegExp'ler veya hata sınıfları) içerir.
Diğerleri için varsayılanları kullanarak `max` değerini ayarlamak için yalnızca
bir sayı geçin.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

Nesneler için `Promise.all` — anahtarları korur.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Aynı nesneyi paylaşan çağrılar varış sırasına göre çalışır; farklı nesneler
bağımsız kalır. Önceki işlem reddedilse bile bir sonraki işlem çalışır. Bu yapı,
Lumen ve Prism'in paylaşılan bir Mermaid motoru için kullandığı gibi, tek bir
JavaScript çalışma zamanı içindeki değiştirilebilir kütüphane örneklerini koordine
eder. İşlemin içinden aynı nesne için başka bir özel (exclusive) çağrıyı
beklemeyin (`await`): kuyruk yeniden girilebilir (reentrant) değildir. Süreçler
arası kilitleme veya işlem geri alma (rollback) sağlamaz.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node tarzı geri çağrılar ↔ promise'ler arasında köprü kurar.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Nesne araçları {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Yüklem `(key, value, object)` parametrelerini alır. Noktalı yol (dotted-path)
kaldırma işlemi üçüncü argüman olarak `{ path: true }` bayrağını gerektirir;
bu bayrak olmadan dize tam anahtar adı olarak ele alınır.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Seçenekler `{ enumOnly = true, followProto = false, all = false }` şeklindedir.
Bunlar düz nesneler (kendi/prototip dize anahtarları) üzerinde çalışır — `Map`/`Set`
girdileri üzerinde **yineleme yapmazlar**.

## Veri yapıları {#data-structures}

### `ListBuffer<T>` — O(1) FIFO kuyruğu {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Tek yönlü bağlı liste (singly-linked list) ile desteklenir — dizi yeniden
tahsisatı yapılmaz. **Sınırsız** bir kuyruktur: kapasite argümanı ve otomatik
çıkarma (eviction) yoktur; tükettikçe `shift()` çağırarak boyutunu yönetin.

### `TimedMap<K, V>` — otomatik süresi dolan eşleme {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Yapıcı (constructor) `new TimedMap(timeoutMs?, callback?)` şeklindedir; süre
dolduğunda anahtar silinir (veya sağlanmışsa `callback(key)` çalışır). Her
girdinin kendi `setTimeout` zamanlayıcısı vardır — paylaşılan bir GC taraması ve
`.dispose()` yöntemi yoktur. Varsayılanı geçersiz kılmak için `set()` çağrısına
anahtara özel `(callback, timeout)` geçin.

### `pLimit(n)` — eşzamanlılık sınırlayıcı {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — kayıpsız ondalık aritmetik {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Statik `Decimal.from(value, precision?)` / `Decimal.zero()` ile oluşturun (yapıcı
özeldir / `private`). Yöntemler: `add`, `subtract`, `multiply(n)` /
`multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`,
karşılaştırmalar (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`),
`round`/`floor`/`ceil(decimalPlaces)` ve `toString` / `toNumber` / `toBigInt`.

Para / döviz işlemleri içindir. Bu işlemler için asla `Number` türüne güvenmeyin.

#### Bağımsız yardımcılar {#the-standalone-helpers}

Modül ayrıca sabit hassasiyetli matematik işlemleri için dize alıp dize
döndüren 31 fonksiyon dışa aktarır. Bunlar örneklenmek yerine eksiksiz yüzey
olarak listelenmiştir; çünkü eksik bir para yardımcıları listesi, otuz ikinci
fonksiyonu elle yazmaya davetiye çıkarır. Her biri, varsayılan değeri
`DEFAULT_PRECISION` (12) olan bir sondaki `precision` argümanı alır.

| Aritmetik | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | her iki işlenen de dizedir |
| `multiplyDecimal(a, multiplier: number)` | düz bir sayı ile ölçeklendirir |
| `multiplyDecimals(a, b: string)` | iki ondalık dizeyi çarpar |
| `divideDecimal(a, divisor: number)` | düz bir sayıya böler; 0'da hata fırlatır |
| `divideDecimals(a, b: string)` | iki ondalık dizeyi böler |
| `sumDecimals(values: string[])` | bir diziyi toplar |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Tekil/çoğul çiftine dikkat edin.** `multiplyDecimal` bir `number` alır;
`multiplyDecimals` ise bir ondalık `string` alır. Aynı durum `divideDecimal` /
`divideDecimals` için de geçerlidir. Aralarında tek harf farkı ve farklı bir
ikinci argüman türü vardır — bir karışıklığı derleyici yakalar, ancak `any`
yakalamaz.

| Karşılaştırma | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Yuvarlama ve biçimlendirme | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | hassasiyete göre normalleştirir |
| `parseDecimal(v: string \| number)` | sınırda (boundary) bir sayı kabul eder |

| Kripto birimleri | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → dize | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → dize | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| Doğrulama | |
| --- | --- |
| `isValidDecimal(v)` | yalnızca biçim kontrolü |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` döndürür; `allowZero` varsayılan olarak true, `allowNegative` false |

**Sonuçlar kırpılmaz, hassasiyete tamamlanır:** `percentOf('100', '2.5')`
sonucu `'2.5'` değil `'2.500000000000'` olur. Karşılaştırmaları elle yazdığınız
bir değişmeze karşı `===` ile değil, `compareDecimals` veya `isZero` ile yapın.

Birim dönüştürücüler bunun istisnasıdır — kendi kripto paralarının hassasiyetinde
yanıt verirler; bu nedenle `satoshisToBtc(100000000n)` sonucu 12 değil,
`'1.00000000'` (8 basamak) olur.

Atomik yönde bilerek `bigint` döndürürler: büyük miktarlar için satoshi ve
piconero değerleri `Number.MAX_SAFE_INTEGER` sınırını aşar; bu nedenle orada
`number` kullanmak, `Decimal`'ın önlemek için var olduğu kayıplı tuzağın
aynısıdır.

## Yerel süreç kimliği {#native-process-identity}

Yalnızca Node için olan `@omnitron-dev/common/process-identity` giriş noktası,
konak önyükleme (boot) kimliğini yerel süreç doğum zamanıyla birleştirir.
Omnitron sahiplik denetimleri ve Lumen yayın kurtarma işlemleri aynı uygulamayı
kullanır. Tarayıcı güvenli kök modül, yerel süreç yoklamalarını (probe) yüklemez.

```typescript
import {
  readProcessLifetime,
  compareProcessLifetimes,
} from '@omnitron-dev/common/process-identity';

const before = readProcessLifetime(process.pid);
const after = readProcessLifetime(process.pid);
if (before.state === 'alive' && after.state === 'alive') {
  console.log(compareProcessLifetimes(before.identity, after.identity));
}
```

`readProcessLifetime(pid)` yerel gözlem PID'nin yokluğunu kanıtladığında opak bir
kimlikle `alive` veya `dead`, her ikisini de kesinleştiremediğinde `unknown`
döndürür. Karşılaştırmalar `same`, `different` veya `unknown` döndürür. Bilinmeyen
bir gözlemi asla başka bir sürecin kaynaklarını devralma izni olarak yorumlamayın.

Linux çekirdek önyükleme UUID'sini ve süreç başlangıç tiklerini (tick) kullanır.
macOS önyükleme oturumu UUID'sini ve UTC yerel süreç doğum zamanını kullanır.
Eski yerel saat (local-time) doğumları, tek başına değişen bir zaman damgasından
sürecin değiştirildiğini kanıtlayamaz. Bu yoklamalar henüz Windows'u desteklemez.
İlke, temizlik ve yaşam döngüsü kararlarını çağıran tarafta tutun.

## Temel yardımcılar {#primitives}

```typescript
import { noop, identity, truly, falsely, arrify } from '@omnitron-dev/common';

noop();                                  // returns undefined
identity(x);                              // returns x
truly();                                  // returns true
falsely();                                // returns false
arrify(value);                            // [value] if not array, else value
arrify(null);                             // []
arrify([1, 2]);                          // [1, 2]
```

En sık başvuracağınız yardımcı `arrify` olacaktır — "tekil veya çoklu"
argümanları tutarlı bir diziye birleştirir.

## Yığın genelinde kullanım {#use-across-the-stack}

- Titan'ın yaşam döngüsü kancaları (hook), zarif boşaltma (graceful drain) için `delay` kullanır.
- Netron'un ara yazılımı (middleware), geçici hatalar için `retry` kullanır.
- Omnitron'un arka plan hizmeti (daemon), belirteç önbelleği için `TimedMap` kullanır.
- `titan-cache` kendi LRU yapısını sunar ancak yardımcı yapılar için `TimedMap` kullanır.
- `titan-events` istek/yanıt örüntüsü için `defer` kullanır.

## Ayrıca bakınız {#see-also}

- [eventemitter](./eventemitter.md) — kardeş yardımcı araç, eşzamansız olay yayma örüntüleri
- [cuid](./cuid.md) — kimlik (ID) üretimi
- [msgpack](./msgpack.md) — iletim (wire) biçimi
