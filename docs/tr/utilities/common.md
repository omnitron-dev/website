---
sidebar_position: 2
id: "tr/utilities/common"
slug: "/tr/docs/utilities/common"
title: "Ortak Yardımcılar"
description: "Tür belirteçleri, promise yardımcıları, nesne araçları, veri yapıları."
locale: "tr"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Odaklı bir TypeScript yardımcı kütüphanesi. Düzgün tür daraltma sağlayan tür belirteçleri, promise yaşam döngüsü yardımcıları, sınırlı hata biçimlendirme, ergonomik nesne araçları ve küçük, yüksek performanslı veri yapıları sunar. Node.js, Bun ve Deno ortamlarında çalışır.

Doğrulama kaynağı: `packages/common/src/`.

## Modüller {#modules}

| Modül | Yüzey |
| ------ | ------- |
| `predicates` | 50'den fazla tür belirteci (`isString`, `isPlainObject`, `isPromise`, …) + platform bayrakları |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — `AggregateError` nedenleri dâhil sınırlı, kimlik bilgilerini maskeleyen hata biçimlendirme |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Derin / yol tabanlı / koşul (predicate) tabanlı özellik çıkarma |
| `entries` | Tür güvenli `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) sınırsız FIFO kuyruğu |
| `timed-map` | TTL Map (süresi dolan girdileri otomatik siler) |
| `p-limit` | Promise eşzamanlılık sınırlayıcı |
| `decimal` | Kayıpsız ondalık aritmetik |

## Tür belirteçleri {#type-predicates}

Düzgün `is X` dönüş türleriyle tür daraltma sağlayan 50'den fazla belirteç:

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

Bir geri çağrının (callback) başka bir uygulama bileşeni tarafından beklenen bir promise'i sonlandırdığı durumlarda `defer<T>()` kullanın. Döndürülen nesne `promise`, `resolve` ve `reject` alanlarını hemen sağlar.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Bir promise'i sarmalar; zamanında sonuçlanmazsa `Error('Timeout of 5000ms exceeded')` ile reddeder. Seçenekler `{ unref?, signal? }` şeklindedir — `signal`, harici kodun işlemi erken iptal etmesini sağlar (`Error('Timeout aborted')` ile reddeder).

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

Üstel geri çekilme (`backoffBase * backoffExponent^(attempt-1)`), isteğe bağlı deneme başına `timeout` ve yeniden denemeyi hangi hataların tetikleyeceğini kısıtlamak için `match` (string'ler, RegExp'ler veya hata sınıfları) destekler. Geri kalan seçenekler için varsayılanları kullanıp yalnızca `max` değerini belirlemek üzere doğrudan bir sayı geçebilirsiniz.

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

Aynı nesneyi paylaşan çağrılar geliş sırasına göre çalışır; farklı nesneler birbirinden bağımsız kalır. Önceki işlem reddetse bile bir sonraki işlem çalışır. Bu, Lumen ve Prism'in ortak bir Mermaid motoru için kullandığı gibi, tek bir JavaScript çalışma zamanı içindeki değiştirilebilir (mutable) kütüphane örneklerini koordine eder. İşlemin içinden aynı nesne için başka bir `runExclusive` çağrısını `await` etmeyin: kuyruk yeniden girilebilir (reentrant) değildir. Ne süreçler arası kilitleme ne de işlem geri alma (rollback) sağlar.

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

Koşul işlevi (predicate) `(key, value, object)` parametrelerini alır. Noktalı yol (dotted-path) ile kaldırma işlemi üçüncü argüman bayrağı olarak `{ path: true }` gerektirir; bu bayrak olmadan string değer tam anahtar adı olarak değerlendirilir.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Seçenekler `{ enumOnly = true, followProto = false, all = false }` şeklindedir. Bunlar düz nesneler (kendi/prototip string anahtarları) üzerinde çalışır — `Map`/`Set` girdilerini **yinelemezler**.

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

Tek yönlü bağlı liste ile desteklenir — dizi yeniden tahsisi (reallocation) yapılmaz. **Sınırsız** bir kuyruktur: kapasite argümanı ve otomatik tahliye yoktur; tüketirken `shift()` çağırarak boyutunu kontrol altında tutun.

### `TimedMap<K, V>` — kendiliğinden süresi dolan map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Yapıcı `new TimedMap(timeoutMs?, callback?)` şeklindedir; süre dolduğunda anahtar silinir (veya verilmişse `callback(key)` çalıştırılır). Her girdinin kendi `setTimeout` zamanlayıcısı vardır — ortak bir çöp toplama taraması ve `.dispose()` yöntemi yoktur. Varsayılanı geçersiz kılmak için `set()` çağrısına anahtar başına `(callback, timeout)` geçebilirsiniz.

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

Statik `Decimal.from(value, precision?)` / `Decimal.zero()` ile oluşturulur (yapıcı metot gizlidir). Yöntemler: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, karşılaştırmalar (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)` ve `toString` / `toNumber` / `toBigInt`.

Para / para birimi işlemleri içindir. Bu işler için asla `Number` türüne güvenmeyin.

#### Bağımsız yardımcı işlevler {#the-standalone-helpers}

Modül ayrıca sabit duyarlıklı matematik işlemleri için string alıp string döndüren 33 işlev dışa aktarır. Eksik bir para yardımcısı listesi geliştiriciyi el ile otuz ikinci bir işlev yazmaya davet edeceğinden, bu işlevler örneklenmek yerine tüm yüzey olarak listelenmiştir. Her biri varsayılan değeri `DEFAULT_PRECISION` (12) olan bir sonda `precision` argümanı alır.

| Aritmetik | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | her iki işlenen de string'dir |
| `multiplyDecimal(a, multiplier: number)` | düz bir sayı ile ölçekler |
| `multiplyDecimals(a, b: string)` | iki ondalık string'i çarpar |
| `divideDecimal(a, divisor: number)` | düz bir sayıya böler; 0 değerinde hata fırlatır |
| `divideDecimals(a, b: string)` | iki ondalık string'i böler |
| `sumDecimals(values: string[])` | bir diziyi toplar |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Tekil/çoğul çiftine dikkat edin.** `multiplyDecimal` bir `number` alır; `multiplyDecimals` ise ondalık bir `string` alır. Aynı durum `divideDecimal` / `divideDecimals` için de geçerlidir. Aralarında tek harf fark ve farklı bir ikinci argüman vardır — derleyici bir karışıklığı yakalar ancak `any` yakalayamaz.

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
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Doğrulama | |
| --- | --- |
| `isValidDecimal(v)` | yalnızca biçim |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` döndürür; `allowZero` varsayılan olarak true, `allowNegative` false'tur |

**Sonuçlar kırpılmaz, duyarlılığa tamamlanır**: `percentOf('100', '2.5')` sonucu `'2.5'` değil `'2.500000000000'` olur. Karşılaştırmayı asla el ile yazdığınız bir değişmez değerle `===` kullanarak değil, `compareDecimals` veya `isZero` ile yapın.

Birim dönüştürücüler bu kuralın istisnasıdır — kendi para birimlerinin duyarlılığında yanıt verirler; dolayısıyla `satoshisToBtc(100000000n)` sonucu 12 değil `'1.00000000'` (8 basamak) olur.

Atomik yönde bilerek `bigint` döndürürler: büyük tutarlar için satoshi ve piconero değerleri `Number.MAX_SAFE_INTEGER` sınırını aşar; bu nedenle orada `number` kullanmak `Decimal`'in önlemek için var olduğu aynı kayıplı tuzağa düşmek demektir.

## Yerel süreç kimliği {#native-process-identity}

Yalnızca Node ortamına yönelik `@omnitron-dev/common/process-identity` giriş noktası, bir ana makine önyükleme kimliğini yerel süreç doğuş (birth) bilgisiyle birleştirir. Omnitron sahiplik kontrolleri ve Lumen yayın kurtarma işlemleri aynı uygulamayı kullanır. Tarayıcı uyumlu kök giriş noktası yerel süreç yoklamalarını yüklemez.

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

`readProcessLifetime(pid)` işlevi; opak bir kimlikle `alive`, yerel gözlem PID'nin bulunmadığını kanıtladığında `dead` veya her ikisini de doğrulayamadığında `unknown` döndürür. Karşılaştırmalar `same`, `different` veya `unknown` döndürür. Bilinmeyen bir gözlemi asla başka bir sürecin kaynaklarını devralma izni olarak yorumlamayın.

Linux, çekirdek önyükleme UUID'sini ve süreç başlangıç tiklerini kullanır. macOS ise önyükleme oturumu UUID'sini ve UTC yerel süreç doğuş zamanını kullanır. Eski yerel zamanlı (legacy local-time) doğuş bilgileri, tek başına değişen bir zaman damgasından süreç değişimini kanıtlayamaz. Bu yoklamalar henüz Windows'u desteklememektedir. Aynı alt yol ayrıca şu ana makine önyükleme ve macOS yardımcılarını dışa aktarır: `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` ve `formatDarwinProcessLifetime`. İlke, temizlik ve yaşam döngüsü kararlarını çağıran tarafta tutun.

## Temel işlevler {#primitives}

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

En sık başvuracağınız işlev `arrify` olacaktır — "tek veya çoklu" argümanları tutarlı bir dizide birleştirir.

## Yığın genelinde kullanım {#use-across-the-stack}

- Titan'ın yaşam döngüsü kancaları zarif boşaltma (graceful drain) için `delay` kullanır.
- Netron'un ara yazılımı geçici hatalar için `retry` kullanır.
- Omnitron'un arka plan hizmeti belirteç önbelleği için `TimedMap` kullanır.
- `titan-cache` kendi LRU yapısını sunar ancak yardımcı yapılar için `TimedMap` kullanır.
- `titan-events` istek/yanıt deseni için `defer` kullanır.

## Ayrıca bakınız {#see-also}

- [eventemitter](./eventemitter.md) — kardeş yardımcı araç, eşzamansız yayın desenleri
- [cuid](./cuid.md) — kimlik (ID) üretimi
- [msgpack](./msgpack.md) — aktarım (wire) biçimi
