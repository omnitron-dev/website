---
sidebar_position: 2
id: "tr/utilities/common"
slug: "/tr/docs/utilities/common"
title: "Ortak Yardımcı Araçlar"
description: "Tür belirteçleri, promise yardımcıları, nesne araçları, veri yapıları."
locale: "tr"
canonicalId: "utilities/common"
canonicalSha256: "ab3fcbe939cd0d70"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Odaklı bir TypeScript yardımcı kütüphanesidir. Çalışma zamanı tür belirteçleri,
promise yaşam döngüsü yardımcıları, sınırlı hata biçimlendirme, ergonomik
nesne araçları ve küçük, yüksek performanslı veri yapıları sunar. Node.js,
Bun ve Deno ortamlarında çalışır.

`packages/common/src/` üzerinden doğrulanmıştır.

## Modüller {#modules}

| Modül | Kapsam |
| ------ | ------- |
| `predicates` | 50'den fazla çalışma zamanı tür belirteci (`isString`, `isPlainObject`, `isPromise`, …) + platform bayrakları |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — `AggregateError` nedenlerini de içeren sınırlı hata biçimlendirme (kimlik bilgisi sansürleme için `@omnitron-dev/titan/diagnostics` kullanın) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Derin / yol tabanlı / belirteç tabanlı özellik çıkarma |
| `entries` | Tür güvenli `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) sınırsız FIFO kuyruğu |
| `timed-map` | TTL Map (otomatik süresi dolan girdiler) |
| `p-limit` | Promise eşzamanlılık sınırlayıcısı (`pLimit`, `limitFunction`) |
| `decimal` | Kayıpsız ondalık aritmetik |

## Tür belirteçleri {#type-predicates}

`boolean` döndüren 50'den fazla çalışma zamanı belirteç yardımcısı (not: `v0.4.48`
sürümünde yalnızca `isBigInt`, `isAsyncGenerator` ve `Array.isArray` TypeScript
`is X` tür koruyucu daraltması tanımlar; geri kalan belirteçler düz `boolean`
döndürür):

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function classify(value: unknown): string {
  if (isString(value))      return `string: ${(value as string).toUpperCase()}`;
  if (isPlainObject(value)) return `keys: ${Object.keys(value as Record<string, unknown>).join(',')}`;
  if (isPromise(value))     return 'promise';
  return 'other';
}
```

Ek olarak platform bayrakları (içe aktarma sırasında bir kez ayarlanır):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise yardımcıları {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

`delay(ms)` işlevini `value` olmadan çağırmak TypeScript'te `Promise<T | undefined>`
döndürür; açık bir `value` geçmek ise katı `Promise<T>` aşırı yüklemesini seçer.

### `defer()` — dışarıdan kontrol edilen promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Bir geri çağırma, uygulamanın başka bir bölümünün beklediği bir promise'i
sonuçlandırdığında `defer<T>()` kullanın. Döndürülen tutamaç anında `promise`,
`resolve` ve `reject` sağlar.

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
ile reddeder. Seçenekler `{ unref?, signal? }` şeklindedir — `signal` dış
kodun işlemi erken iptal etmesine olanak tanır (`Error('Timeout aborted')` ile
reddeder).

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
sınırlamak için `match` (dizeler, RegExp'ler veya hata sınıfları) destekler.
Diğer ayarlar için varsayılanları kullanıp yalnızca `max` değerini belirlemek
amacıyla doğrudan bir sayı geçebilirsiniz. Başarılı bir denemede `report`,
yeniden deneme `try` bloğunun dışında çalışır; böylece işlem tamamlandıktan
sonra bir gözlemci hata fırlatırsa, tamamlanmış geri çağırmayı yeniden
oynatmadan hata doğrudan çağırana iletilir.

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

Aynı nesneyi paylaşan çağrılar geliş sırasıyla çalışır; farklı nesneler
birbirinden bağımsız kalır. Bir önceki işlem reddedilse bile sonraki işlem
çalışır. Bu yapı, Lumen ve Prism tarafından paylaşılan bir Mermaid motoru için
kullanıldığı gibi, tek bir JavaScript çalışma zamanı içindeki değiştirilebilir
kütüphane örneklerini koordine eder. İşlemin içinden aynı nesne için başka bir
özel (exclusive) çağrıyı beklemeyin (`await`): kuyruk yeniden girişli (reentrant)
değildir. Ne işlemler arası kilitleme ne de işlem geri alma (rollback) sağlar.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node tarzı geri çağırmalar ↔ promise'ler arasında köprü kurar.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

// Unlike Node's util.promisify, common's promisify ignores `util.promisify.custom`:
// by default it resolves to the first callback result (`stdout` string).
const execAsync = promisify(exec);
const stdout = await execAsync('git log');

// Pass `{ multiArgs: true }` to receive `[stdout, stderr]`:
const execAll = promisify(exec, { multiArgs: true });
const [out, err] = await execAll('git log');
```

## Nesne araçları {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Belirteç `(key, value, object)` parametrelerini alır. Noktalı yol (dotted-path)
kaldırma işlemi üçüncü argüman olarak `{ path: true }` bayrağını gerektirir;
bu bayrak olmadan bir dize tam anahtar adı olarak ele alınır.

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

Tek yönlü bağlı liste ile desteklenir — dizi yeniden tahsisi (reallocation)
yapılmaz. **Sınırsız** bir kuyruktur: kapasite argümanı veya otomatik tahliye
(eviction) yoktur; tüketirken `shift()` çağırarak boyutunu kontrol edin.

### `TimedMap<K, V>` — otomatik süresi dolan eşlem {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Yapıcı `new TimedMap(timeoutMs = 1000, callback?)` şeklindedir; süre dolduğunda
anahtar varsayılan olarak silinir — özel bir `callback(key)` sağlamanın varsayılan
silme işleminin **yerini aldığını** unutmayın (yine de kaldırılmasını istiyorsanız
geri çağırmanızın içinde `map.delete(key)` çağırın). Ayrıca `has`, `delete`,
`clear`, `size`, `forEach`, `entries` ve `values` üyelerini dışa sunar. Her
girdinin kendi `setTimeout` zamanlayıcısı vardır — paylaşılan bir çöp toplama
taraması veya `.dispose()` yöntemi yoktur. Varsayılanı geçersiz kılmak için
`set()` metoduna anahtar başına `(callback, timeout)` geçebilirsiniz.

### `pLimit(n)` / `limitFunction(fn, opts)` — eşzamanlılık sınırlayıcısı {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Döndürülen `PLimitFunction` ayrıca `activeCount`, `pendingCount`, `concurrency`,
`clearQueue()` ve `map(items, fn)` üyelerini de sunar. `limitFunction(fn, { concurrency })`
tek bir async işlevi doğrudan sarmalar.

### `Decimal` — kayıpsız ondalık aritmetik {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Statik `Decimal.from(value, precision?)` / `Decimal.zero()` ile oluşturun
(yapıcı özeldir). Yöntemler: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`,
`divide(n)` / `divideBy(other)`, `abs`, `negate`, karşılaştırmalar (`equals`,
`gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)` ve
`toString` / `toNumber` / `toBigInt`.

Para / döviz işlemleri içindir. Bu alanlarda `Number` türüne asla güvenmeyin.

#### Bağımsız yardımcılar {#the-standalone-helpers}

Modül ayrıca sabit duyarlıklı matematik işlemleri için 33 adet dize-giriş /
dize-çıkış işlevi dışa aktarır. Eksik bir para yardımcısı listesi insanı
otuz ikincisini elle yazmaya teşvik edeceğinden, örneklenmek yerine tüm yüzey
listelenmiştir. Her biri varsayılan olarak `DEFAULT_PRECISION` (12) değerini alan
sondaki bir `precision` argümanı kabul eder.

| Aritmetik | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | her iki işlenen de dizedir |
| `multiplyDecimal(a, multiplier: number)` | düz bir sayı ile ölçekler |
| `multiplyDecimals(a, b: string)` | iki ondalık dizeyi çarpar |
| `divideDecimal(a, divisor: number)` | düz bir sayıya böler; 0 durumunda hata fırlatır |
| `divideDecimals(a, b: string)` | iki ondalık dizeyi böler |
| `sumDecimals(values: string[])` | bir diziyi toplar |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Tekil/çoğul çiftine dikkat edin.** `multiplyDecimal` bir `number` alır;
`multiplyDecimals` ise ondalık bir `string` alır. Aynı durum `divideDecimal` /
`divideDecimals` için de geçerlidir. Arada tek harf farkı ve farklı bir ikinci
argüman vardır — derleyici yanlışlıkla yapılan bir değişimi yakalar, ancak
`any` yakalamaz.

| Karşılaştırma | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Yuvarlama ve biçimlendirme | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | duyarlılığa göre normalleştirir |
| `parseDecimal(v: string \| number)` | sınırda bir sayı kabul eder |

| Kripto birimleri | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → dize | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → dize | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Doğrulama | |
| --- | --- |
| `isValidDecimal(v)` | yalnızca biçim kontrolü |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` döndürür; `allowZero` varsayılanı true, `allowNegative` varsayılanı false |

**Sonuçlar duyarlılık değerine göre doldurulur (padded)**, kırpılmaz:
`percentOf('100', '2.5')` sonucu `'2.5'` değil, `'2.500000000000'` olur.
Elle yazdığınız bir değişmez değerle `===` kullanarak değil, `compareDecimals`
veya `isZero` ile karşılaştırın.

Birim dönüştürücüler bu durumun istisnasıdır — kendi para birimlerinin
duyarlılığında yanıt verirler; dolayısıyla `satoshisToBtc(100000000n)` sonucu
12 basamak değil, `'1.00000000'` (8 basamak) olur.

Atomik yönde bilerek `bigint` döndürürler: büyük miktarlarda satoshi ve
piconero değerleri `Number.MAX_SAFE_INTEGER` sınırını aşar; bu nedenle burada
`number` kullanmak `Decimal` yapısının önlemek için var olduğu kayıplı tuzağın
aynısı olurdu.

## Yerel işlem kimliği {#native-process-identity}

Yalnızca Node için olan `@omnitron-dev/common/process-identity` giriş noktası,
bir ana makine önyükleme kimliğini yerel işlem başlangıcıyla birleştirir.
Omnitron sahiplik kontrolleri ve Lumen yayın kurtarma işlemleri aynı uygulamayı
kullanır. Tarayıcı uyumlu kök giriş yerel işlem yoklamalarını yüklemez.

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

`readProcessLifetime(pid)` opak bir kimlikle birlikte `alive`, yerel gözlem
PID'nin mevcut olmadığını kanıtladığında `dead`, ikisini de doğrulayamadığında ise
`unknown` döndürür. Karşılaştırmalar `same`, `different` veya `unknown` döndürür.
`unknown` bir gözlemi hiçbir zaman başka bir işlemin kaynaklarını devralma izni
olarak yorumlamayın.

Linux, çekirdek önyükleme UUID'sini ve işlem başlangıç tiklerini kullanır. macOS,
önyükleme oturumu UUID'sini ve UTC yerel işlem başlangıcını kullanır. Eski yerel
saat (local-time) başlangıçları yalnızca değişmiş bir zaman damgasından yola
çıkarak bir işlem değişimini kanıtlayamaz. Bu yoklamalar henüz Windows'u
desteklememektedir. Aynı alt yol ayrıca ana makine önyükleme ve macOS
yardımcılarını da dışa aktarır: `readHostBootIdentity`, `isStableHostBootIdentity`,
`provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity`
ve `formatDarwinProcessLifetime`. İlke, temizlik ve yaşam döngüsü kararlarını
çağıran tarafta tutun.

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

En sık başvuracağınız yardımcı `arrify` olacaktır — "tekli veya çoklu"
argümanları tutarlı bir diziye dönüştürür.

## Yığın genelinde kullanımı {#use-across-the-stack}

- **Titan Netron**, `TimedMap` (belirteç ve ilke önbellekleri), `describeError`
  ve `isAsyncGenerator` kullanır.
- **`@omnitron-dev/msgpack`**, `isBuffer` ve `isPlainObject` kullanır.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`** ve
  **Omnitron**, sınırlı eşzamanlılık için `pLimit` kullanır.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`** ve **Omnitron**,
  sıralı async kritik bölümler için `runExclusive` kullanır.
- **`@omnitron-dev/titan-notifications`**, `defer` ve `delay` kullanır.
- **Omnitron**, işletim sistemi düzeyinde işlem kimliği kontrolleri için
  `@omnitron-dev/common/process-identity` kullanır.

## Ayrıca bakınız {#see-also}

- [eventemitter](./eventemitter.md) — kardeş yardımcı kütüphane, async yayınlama desenleri
- [cuid](./cuid.md) — kimlik (ID) üretimi
- [msgpack](./msgpack.md) — aktarım biçimi (wire format)
