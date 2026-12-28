---
sidebar_position: 2
id: "id/utilities/common"
slug: "/id/docs/utilities/common"
title: "Utilitas Umum"
description: "Predikat tipe, helper promise, perkakas objek, struktur data."
locale: "id"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Pustaka utilitas TypeScript yang terfokus. Predikat tipe dengan penyempitan tipe (*narrowing*) yang tepat, helper siklus hidup promise, pemformatan error dengan batas ukuran, perkakas objek yang ergonomis, serta struktur data kecil berperforma tinggi. Berjalan di Node.js, Bun, dan Deno.

Diverifikasi terhadap `packages/common/src/`.

## Modul {#modules}

| Modul | Permukaan API |
| ------ | ------- |
| `predicates` | 50+ predikat tipe (`isString`, `isPlainObject`, `isPromise`, …) + flag platform |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — pemformatan error dengan batas ukuran dan penyamaran kredensial termasuk cause `AggregateError` |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Penghapusan properti secara mendalam / berbasis path / berbasis predikat |
| `entries` | `entries` / `keys` / `values` yang memiliki tipe |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Antrean FIFO tak terbatas O(1) |
| `timed-map` | TTL Map (entri kedaluwarsa otomatis) |
| `p-limit` | Pembatas konkurensi promise |
| `decimal` | Aritmetika desimal tanpa kehilangan presisi |

## Predikat tipe {#type-predicates}

50+ predikat dengan tipe kembalian `is X` yang tepat untuk melakukan penyempitan tipe:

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

Ditambah flag platform (diatur sekali saat impor):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Helper promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — promise yang dikontrol secara eksternal {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Gunakan `defer<T>()` ketika satu callback menyelesaikan promise yang ditunggu oleh bagian lain dari aplikasi. Handle ini langsung menyediakan `promise`, `resolve`, dan `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Membungkus sebuah promise; melakukan reject dengan `Error('Timeout of 5000ms exceeded')`
jika tidak selesai tepat waktu. Opsinya adalah `{ unref?, signal? }` —
`signal` memungkinkan kode eksternal membatalkan lebih awal (melakukan reject dengan
`Error('Timeout aborted')`).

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

Backoff eksponensial (`backoffBase * backoffExponent^(attempt-1)`),
`timeout` opsional per percobaan, dan `match` untuk membatasi error
mana yang memicu percobaan ulang (string, RegExp, atau kelas error). Berikan
angka saja untuk mengatur `max` dengan nilai bawaan untuk sisanya.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` untuk objek — mempertahankan kunci.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Pemanggilan yang berbagi objek yang sama dijalankan sesuai urutan kedatangan; objek yang berbeda tetap
independen. Operasi berikutnya tetap berjalan meskipun operasi sebelumnya melakukan reject. Ini
mengoordinasikan instance pustaka yang bersifat mutable di dalam satu runtime JavaScript, seperti yang digunakan oleh
Lumen dan Prism untuk engine Mermaid bersama. Jangan melakukan `await` pada pemanggilan eksklusif lain
untuk objek yang sama dari dalam operasinya: antrean ini tidak bersifat reentrant. Fungsi ini
tidak menyediakan penguncian antar-proses maupun rollback transaksi.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Menjembatani callback bergaya Node ↔ promise.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Perkakas objek {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Predikat menerima `(key, value, object)`. Penghapusan path bertitik
memerlukan flag argumen ketiga `{ path: true }`; tanpanya, sebuah string
diperlakukan sebagai nama kunci persis.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Opsinya adalah `{ enumOnly = true, followProto = false, all = false }`.
Ini beroperasi pada objek biasa (kunci string milik sendiri/prototipe) — fungsi ini **tidak**
mengiterasi entri `Map`/`Set`.

## Struktur data {#data-structures}

### `ListBuffer<T>` — antrean FIFO O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Didukung oleh singly-linked list — tanpa realokasi array. Ini adalah
antrean **tak terbatas**: tidak ada argumen kapasitas dan tidak ada penggusuran (*eviction*)
otomatis; kendalikan ukurannya dengan memanggil `shift()` saat Anda mengonsumsi item.

### `TimedMap<K, V>` — map yang kedaluwarsa otomatis {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Konstruktornya adalah `new TimedMap(timeoutMs?, callback?)`; saat kedaluwarsa,
kunci akan dihapus (atau `callback(key)` dijalankan jika disediakan). Setiap entri memiliki
`setTimeout` sendiri — tidak ada penyapuan GC bersama dan tidak ada `.dispose()`.
Berikan `(callback, timeout)` per kunci ke `set()` untuk menimpa nilai bawaan.

### `pLimit(n)` — pembatas konkurensi {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — aritmetika desimal tanpa kehilangan presisi {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Buat melalui metode statis `Decimal.from(value, precision?)` /
`Decimal.zero()` (konstruktornya bersifat private). Metode yang tersedia: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, perbandingan (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
serta `toString` / `toNumber` / `toBigInt`.

Untuk uang / mata uang. Jangan pernah mempercayai `Number` untuk hal tersebut.

#### Helper mandiri {#the-standalone-helpers}

Modul ini juga mengekspor 33 fungsi input-string / output-string untuk matematika presisi
tetap. Daftar ini mencakup seluruh permukaan API, dicantumkan lengkap alih-alih hanya contoh, karena
daftar helper uang yang tidak lengkap justru mengundang Anda menulis fungsi ketiga puluh dua
secara manual. Setiap fungsi menerima argumen akhir `precision` dengan nilai bawaan
`DEFAULT_PRECISION` (12).

| Aritmetika | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | kedua operan berupa string |
| `multiplyDecimal(a, multiplier: number)` | skalakan dengan angka biasa |
| `multiplyDecimals(a, b: string)` | kalikan dua string desimal |
| `divideDecimal(a, divisor: number)` | bagi dengan angka biasa; melempar error jika 0 |
| `divideDecimals(a, b: string)` | bagi dua string desimal |
| `sumDecimals(values: string[])` | jumlahkan elemen array |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Perhatikan pasangan tunggal/jamak.** `multiplyDecimal` menerima `number`;
`multiplyDecimals` menerima `string` desimal. Hal yang sama berlaku untuk `divideDecimal` /
`divideDecimals`. Hanya berbeda satu huruf dengan argumen kedua yang berbeda —
compiler akan menangkap jika tertukar, sedangkan `any` tidak.

| Perbandingan | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Pembulatan dan pemformatan | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalisasi ke presisi |
| `parseDecimal(v: string \| number)` | menerima number di batas masukan |

| Satuan kripto | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validasi | |
| --- | --- |
| `isValidDecimal(v)` | format saja |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | mengembalikan `{ valid, error? }`; `allowZero` bawaan true, `allowNegative` bawaan false |

**Hasil diisi nol hingga memenuhi presisi**, tidak dipangkas: `percentOf('100', '2.5')`
menghasilkan `'2.500000000000'`, bukan `'2.5'`. Bandingkan dengan `compareDecimals` atau
`isZero`, jangan pernah menggunakan `===` terhadap literal yang Anda ketik secara manual.

Konverter satuan adalah pengecualian — mereka menjawab dalam presisi koin masing-masing,
sehingga `satoshisToBtc(100000000n)` menghasilkan `'1.00000000'` (8 tempat desimal), bukan 12.

Mereka sengaja mengembalikan `bigint` pada arah atomik: satoshi dan piconero
melampaui `Number.MAX_SAFE_INTEGER` untuk jumlah besar, sehingga `number` di sana menjadi
jebakan kehilangan presisi yang justru ingin dihindari oleh `Decimal`.

## Identitas proses native {#native-process-identity}

Titik masuk khusus Node `@omnitron-dev/common/process-identity` menggabungkan identitas boot
host dengan waktu lahir proses native. Pemeriksaan kepemilikan Omnitron dan pemulihan
publikasi Lumen menggunakan implementasi yang sama. Root yang aman untuk browser tidak
memuat probe proses native.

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

`readProcessLifetime(pid)` mengembalikan `alive` dengan identitas opak, `dead` ketika
observasi native membuktikan PID tidak ada, atau `unknown` ketika tidak dapat memastikan
keduanya. Perbandingan mengembalikan `same`, `different`, atau `unknown`. Jangan pernah menafsirkan
observasi `unknown` sebagai izin untuk mengambil alih sumber daya proses lain.

Linux menggunakan boot UUID kernel dan tick mulai proses. macOS menggunakan boot
session UUID dan waktu lahir proses native UTC. Waktu lahir waktu-lokal lawas tidak dapat membuktikan
penggantian proses hanya dari timestamp yang berubah. Probe ini belum
mendukung Windows. Subpath yang sama juga mengekspor helper host-boot dan macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity`, dan
`formatDarwinProcessLifetime`. Simpan keputusan kebijakan, pembersihan, dan siklus hidup di
sisi pemanggil.

## Primitif {#primitives}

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

`arrify` adalah yang paling sering Anda gunakan — menyatukan
argumen "satu-atau-banyak" menjadi array yang konsisten.

## Penggunaan di seluruh stack {#use-across-the-stack}

- Hook siklus hidup Titan menggunakan `delay` untuk penghentian bertahap (*graceful drain*).
- Middleware Netron menggunakan `retry` untuk error sementara.
- Daemon Omnitron menggunakan `TimedMap` untuk cache token.
- `titan-cache` menyertakan LRU sendiri tetapi menggunakan `TimedMap` untuk
  struktur tambahan.
- `titan-events` menggunakan `defer` untuk pola request/response.

## Lihat juga {#see-also}

- [eventemitter](./eventemitter.md) — utilitas sejenis, pola emisi asinkron
- [cuid](./cuid.md) — pembuatan ID
- [msgpack](./msgpack.md) — format wire
