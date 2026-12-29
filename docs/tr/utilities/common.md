---
sidebar_position: 2
id: "tr/utilities/common"
slug: "/tr/docs/utilities/common"
title: "Ortak Araçlar"
description: "Tür belirleyiciler, promise yardımcıları, nesne araçları ve veri yapıları."
locale: "tr"
canonicalId: "utilities/common"
canonicalSha256: "a36640d98587398b"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Odaklı bir TypeScript yardımcı kütüphanesi. Çalışma zamanı tür belirleyicileri,
promise yaşam döngüsü yardımcıları, sınırlandırılmış hata biçimlendirme, ergonomik
nesne araçları ve küçük, yüksek performanslı veri yapıları sunar. Node.js,
Bun ve Deno ortamlarında çalışır.

`packages/common/src/` dizinine göre doğrulanmıştır.

## Modüller {#modules}

| Modül | Kapsam |
| ------ | ------- |
| `predicates` | 50'den fazla çalışma zamanı tür belirleyicisi (`isString`, `isPlainObject`, `isPromise`, …) + platform bayrakları |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — `AggregateError` nedenleri dahil sınırlandırılmış hata biçimlendirme (kimlik bilgilerini sansürlemek için `@omnitron-dev/titan/diagnostics` kullanın) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Derin / yol tabanlı / koşul tabanlı özellik çıkarma |
| `entries` | Tipli `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) sınırsız FIFO kuyruğu |
| `timed-map` | TTL Map (otomatik süresi dolan girdiler) |
| `p-limit` | Promise eşzamanlılık sınırlayıcı (`pLimit`, `limitFunction`) |
| `decimal` | Kayıpsız ondalık aritmetik |

## Tür belirleyiciler {#type-predicates}

`boolean` döndüren 50'den fazla çalışma zamanı belirleyici yardımcısı (not: `v0.4.43`
sürümünde yalnızca `isBigInt`, `isAsyncGenerator` ve `Array.isArray` TypeScript
`is X` tür koruyucu daraltması tanımlar; geri kalan belirleyiciler düz `boolean` döndürür):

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

Uygulamanın bir başka bölümünün beklediği bir promise'i tek bir geri çağrı (callback) sonuçlandırdığında `defer<T>()` kullanın. Döndürülen nesne `promise`, `resolve` ve `reject` alanlarını anında sağlar.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Bir promise'i sarmalar; süresi içinde sonuçlanmazsa `Error('Timeout of 5000ms exceeded')`
ile reddeder. Seçenekler `{ unref?, signal? }` şeklindedir —
`signal`, harici kodun işlemi erken iptal etmesini sağlar
(`Error('Timeout aborted')` ile reddeder).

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

Üstel geri çekilme (`backoffBase * backoffExponent^(attempt-1)`),
isteğe bağlı deneme başına `timeout` ve hangi hataların yeniden denemeyi
tetikleyeceğini kısıtlamak için `match` (string, RegExp veya hata sınıfları) destekler.
Geri kalanı için varsayılan değerlerle yalnızca `max` değerini ayarlamak isterseniz
doğrudan bir sayı geçin.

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

Aynı nesneyi paylaşan çağrılar geliş sırasına göre çalışır; farklı nesneler
birbirinden bağımsız kalır. Bir önceki işlem reddedilse bile sıradaki işlem çalıştırılır.
Bu mekanizma, Lumen ve Prism tarafından paylaşılan bir Mermaid motoru için kullanıldığı gibi,
tek bir JavaScript çalışma zamanı içindeki değiştirilebilir (mutable) kütüphane örneklerini
koordine eder. Bir işlemin içinden aynı nesne için başka bir münhasır (exclusive) çağrıyı
`await` etmeyin: kuyruk yeniden girilebilir (reentrant) değildir. Ne süreçler arası kilitleme
ne de işlem geri alma (transaction rollback) sağlar.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node tarzı geri çağrılar ↔ promise'ler arasında köprü kurar.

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

Koşul işlevi `(key, value, object)` parametrelerini alır. Noktalı yol (dotted-path)
üzerinden silme işlemi üçüncü argüman olarak `{ path: true }` bayrağını gerektirir;
bu bayrak olmadan string değer tam bir anahtar adı olarak ele alınır.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Seçenekler `{ enumOnly = true, followProto = false, all = false }` şeklindedir.
Bunlar düz nesneler (kendi/prototip string anahtarları) üzerinde çalışır — `Map`/`Set`
girdileri üzerinde yineleme **yapmazlar**.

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

Tek yönlü bağlı liste (singly-linked list) ile desteklenir — dizi yeniden tahsisi
yapılmaz. **Sınırsız** bir kuyruktur: kapasite argümanı ve otomatik tahliye (eviction)
yoktur; tükettikçe `shift()` çağırarak boyutunu yönetin.

### `TimedMap<K, V>` — otomatik süresi dolan map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Yapıcı metot `new TimedMap(timeoutMs = 1000, callback?)` şeklindedir; süre dolduğunda
anahtar varsayılan olarak silinir — özel bir `callback(key)` sağlamanın varsayılan silme
işleminin **yerine geçtiğini** unutmayın (silinmesini istiyorsanız geri çağrınızın içinde
`map.delete(key)` çağırın). Ayrıca `has`, `delete`, `clear`, `size`, `forEach`, `entries`
ve `values` üyelerini sunar. Her girdinin kendi `setTimeout` zamanlayıcısı vardır —
paylaşılan bir GC taraması ve `.dispose()` metodu yoktur. Varsayılanı geçersiz kılmak için
`set()` çağrısına anahtar başına `(callback, timeout)` geçin.

### `pLimit(n)` / `limitFunction(fn, opts)` — eşzamanlılık sınırlayıcı {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Döndürülen `PLimitFunction` ayrıca `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` ve `map(items, fn)` üyelerini sunar. `limitFunction(fn, { concurrency })`
tek bir asenkron fonksiyonu doğrudan sarmalar.

### `Decimal` — kayıpsız ondalık aritmetik {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Statik `Decimal.from(value, precision?)` / `Decimal.zero()` ile oluşturulur
(yapıcı metot gizlidir). Metotlar: `add`, `subtract`, `multiply(n)` /
`multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`,
karşılaştırmalar (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`),
`round`/`floor`/`ceil(decimalPlaces)` ve `toString` / `toNumber` / `toBigInt`.

Para / döviz işlemleri içindir. Bu tür değerler için asla `Number` türüne güvenmeyin.

#### Bağımsız yardımcılar {#the-standalone-helpers}

Modül ayrıca sabit duyarlıklı matematik işlemleri için string alıp string döndüren
33 fonksiyon dışa aktarır. Bunlar yalnızca bir örneklem değil, tüm yüzeydir; çünkü
eksik bir para yardımcıları listesi, otuz ikincisini elle yazmaya davetiye çıkarır.
Her biri sonunda varsayılan değeri `DEFAULT_PRECISION` (12) olan bir `precision`
argümanı alır.

| Aritmetik | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | her iki işlenen de string türündedir |
| `multiplyDecimal(a, multiplier: number)` | düz bir sayı ile ölçekler |
| `multiplyDecimals(a, b: string)` | iki ondalık string değeri çarpar |
| `divideDecimal(a, divisor: number)` | düz bir sayıya böler; 0 durumunda hata fırlatır |
| `divideDecimals(a, b: string)` | iki ondalık string değeri böler |
| `sumDecimals(values: string[])` | bir dizinin toplamını alır |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Tekil/çoğul çiftlere dikkat edin.** `multiplyDecimal` bir `number` alır;
`multiplyDecimals` ise ondalık bir `string` alır. Aynı durum `divideDecimal` /
`divideDecimals` için de geçerlidir. Aralarında tek bir harf ve farklı bir ikinci
argüman vardır — derleyici bir karışıklığı yakalar, ancak `any` türü yakalamaz.

| Karşılaştırma | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Yuvarlama ve biçimlendirme | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | duyarlılığa göre normalleştirir |
| `parseDecimal(v: string \| number)` | sınır noktasında sayı kabul eder |

| Kripto birimleri | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Doğrulama | |
| --- | --- |
| `isValidDecimal(v)` | yalnızca biçim kontrolü |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` döndürür; `allowZero` varsayılan olarak true, `allowNegative` false değerindedir |

**Sonuçlar kırpılmaz, duyarlılığa göre sıfırla doldurulur**: `percentOf('100', '2.5')`
sonucu `'2.5'` değil `'2.500000000000'` olur. Karşılaştırma için asla elle yazdığınız
bir sabitle `===` kullanmayın; `compareDecimals` veya `isZero` kullanın.

Birim dönüştürücüler bu durumun istisnasıdır — ilgili kripto paranın kendi
duyarlılığında yanıt verirler; dolayısıyla `satoshisToBtc(100000000n)` sonucu
12 değil `'1.00000000'` (8 basamak) olur.

Atomik yönde bilerek `bigint` döndürürler: satoshi ve piconero değerleri büyük
miktarlarda `Number.MAX_SAFE_INTEGER` sınırını aşar; bu nedenle orada `number`
kullanmak, `Decimal` sınıfının önlemek için var olduğu aynı kayıplı tuzağa düşmek olur.

## Yerel süreç kimliği {#native-process-identity}

Yalnızca Node için olan `@omnitron-dev/common/process-identity` giriş noktası,
ana makine önyükleme kimliğini yerel süreç başlangıç zamanı ile birleştirir.
Omnitron sahiplik kontrolleri ve Lumen yayın kurtarma işlemleri aynı uygulamayı
kullanır. Tarayıcı uyumlu kök giriş noktası yerel süreç yoklamalarını (probes) yüklemez.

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

`readProcessLifetime(pid)` işlevi, opak bir kimlikle birlikte `alive`, yerel
gözlem PID'nin mevcut olmadığını kanıtladığında `dead`, ikisini de doğrulayamadığında
ise `unknown` döndürür. Karşılaştırmalar `same`, `different` veya `unknown` döndürür.
Bilinmeyen bir gözlemi hiçbir zaman başka bir sürecin kaynaklarını devralma izni
olarak yorumlamayın.

Linux çekirdek önyükleme UUID'sini ve süreç başlangıç tiklerini kullanır. macOS ise
önyükleme oturumu UUID'sini ve UTC yerel süreç başlangıç zamanını kullanır. Eski
yerel saat (local-time) tabanlı başlangıç zamanları tek başına değişen bir zaman
damgasından süreç değişimini kanıtlayamaz. Bu yoklamalar henüz Windows'u
desteklememektedir. Aynı alt yol şu ana makine önyükleme ve macOS yardımcılarını da
dışa aktarır: `readHostBootIdentity`, `isStableHostBootIdentity`,
`provesDifferentHostBoot`, `isStableDarwinBootIdentity`,
`isLegacyDarwinBootIdentity` ve `formatDarwinProcessLifetime`. Politika, temizlik
ve yaşam döngüsü kararlarını çağıran tarafta tutun.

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

En sık başvuracağınız fonksiyon `arrify` olacaktır — "tek veya çoklu"
argümanları tutarlı bir diziye dönüştürür.

## Yığın genelinde kullanım {#use-across-the-stack}

- Titan'ın yaşam döngüsü kancaları (lifecycle hooks) zarif boşaltma (graceful drain) için `delay` kullanır.
- Netron'un ara yazılımı (middleware) geçici hatalar için `retry` kullanır.
- Omnitron'un arka plan servisi (daemon) belirteç önbelleği için `TimedMap` kullanır.
- `titan-cache` kendi LRU yapısıyla gelir ancak yardımcı yapılar için `TimedMap` kullanır.
- `titan-events` istek/yanıt deseni için `defer` kullanır.

## Ayrıca bkz. {#see-also}

- [eventemitter](./eventemitter.md) — kardeş yardımcı kütüphane, asenkron olay yayılım desenleri
- [cuid](./cuid.md) — kimlik (ID) üretimi
- [msgpack](./msgpack.md) — aktarım (wire) formatı
