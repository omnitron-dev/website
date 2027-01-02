---
sidebar_position: 2
id: "id/utilities/common"
slug: "/id/docs/utilities/common"
title: "Umum"
description: "Predikat tipe, pembantu promise, alat objek, dan struktur data."
locale: "id"
canonicalId: "utilities/common"
canonicalSha256: "eb076101d7a1372f"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Pustaka utilitas TypeScript yang terfokus. Predikat tipe runtime,
pembantu siklus hidup promise, pemformatan error terbatas, alat objek
yang ergonomis, serta struktur data kecil berkinerja tinggi. Bekerja di Node.js,
Bun, dan Deno.

Diverifikasi terhadap `packages/common/src/`.

## Modul {#modules}

| Modul | Cakupan |
| ------ | ------- |
| `predicates` | 50+ predikat tipe runtime (`isString`, `isPlainObject`, `isPromise`, …) + flag platform |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — pemformatan error terbatas termasuk penyebab `AggregateError` (untuk redaksi kredensial, gunakan `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Penghapusan properti secara mendalam / berbasis jalur / berbasis predikat |
| `entries` | `entries` / `keys` / `values` bertipe |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Antrean FIFO tak terbatas O(1) |
| `timed-map` | TTL Map (entri kedaluwarsa otomatis) |
| `p-limit` | Pembatas konkurensi promise (`pLimit`, `limitFunction`) |
| `decimal` | Aritmetika desimal tanpa kehilangan presisi |

## Predikat tipe {#type-predicates}

50+ pembantu predikat runtime yang mengembalikan `boolean` (catatan: hanya `isBigInt`,
`isAsyncGenerator`, dan `Array.isArray` yang mendeklarasikan penyempitan type-guard
TypeScript `is X` di `v0.4.49`; predikat lainnya mengembalikan `boolean` biasa):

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

Ditambah flag platform (ditetapkan sekali saat impor):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Pembantu promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Memanggil `delay(ms)` tanpa `value` akan me-resolve `Promise<T | undefined>` di
TypeScript; meneruskan `value` secara eksplisit memilih overload `Promise<T>` yang ketat.

### `defer()` — promise yang dikontrol secara eksternal {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Gunakan `defer<T>()` saat satu callback menyelesaikan promise yang ditunggu oleh bagian lain aplikasi. Handle ini langsung menyediakan `promise`, `resolve`, dan `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Membungkus sebuah promise; me-reject dengan `Error('Timeout of 5000ms exceeded')`
jika tidak selesai tepat waktu. Opsinya adalah `{ unref?, signal? }` —
`signal` memungkinkan kode eksternal membatalkan lebih awal (me-reject dengan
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
`timeout` opsional per percobaan, dan `match` untuk membatasi error mana
yang memicu percobaan ulang (string, RegExp, atau kelas error). Teruskan angka
tunggal untuk menetapkan `max` dengan nilai default untuk sisanya. Pada percobaan yang berhasil,
`report` dijalankan di luar blok `try` percobaan ulang sehingga observer yang melempar error setelah commit
langsung muncul ke pemanggil tanpa mengulang callback yang telah selesai.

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

Pemanggilan yang berbagi objek yang sama berjalan sesuai urutan kedatangan; objek yang berbeda tetap
independen. Operasi berikutnya tetap berjalan meskipun pendahulunya me-reject. Ini
mengkoordinasikan instans pustaka yang dapat berubah (mutable) di dalam satu runtime JavaScript, seperti yang digunakan oleh
Lumen dan Prism untuk mesin Mermaid bersama. Jangan me-await pemanggilan eksklusif lain
untuk objek yang sama dari dalam operasinya: antrean ini tidak bersifat reentrant. Ini
tidak menyediakan penguncian antar-proses maupun rollback transaksi.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Menjembatani callback gaya Node ↔ promise.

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

## Alat objek {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Predikat menerima `(key, value, object)`. Penghapusan jalur bertitik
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
Fungsi-fungsi ini beroperasi pada objek biasa (kunci string milik sendiri/prototipe) — mereka **tidak**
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
antrean **tak terbatas**: tidak ada argumen kapasitas dan tidak ada pengusiran otomatis;
atur ukurannya dengan memanggil `shift()` saat Anda mengonsumsinya.

### `TimedMap<K, V>` — map dengan kedaluwarsa otomatis {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Konstruktornya adalah `new TimedMap(timeoutMs = 1000, callback?)`; saat kedaluwarsa,
kunci dihapus secara default — perhatikan bahwa menyediakan `callback(key)` kustom
**menggantikan** penghapusan default (panggil `map.delete(key)` di dalam callback Anda jika
Anda tetap menginginkan penghapusan). Juga mengekspos `has`, `delete`, `clear`, `size`,
`forEach`, `entries`, dan `values`. Setiap entri memiliki
`setTimeout` sendiri — tidak ada penyapuan GC bersama dan tidak ada `.dispose()`.
Teruskan `(callback, timeout)` per kunci ke `set()` untuk menimpa nilai default.

### `pLimit(n)` / `limitFunction(fn, opts)` — pembatas konkurensi {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

`PLimitFunction` yang dikembalikan juga mengekspos `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()`, dan `map(items, fn)`. `limitFunction(fn, { concurrency })`
membungkus satu fungsi async secara langsung.

### `Decimal` — aritmetika desimal tanpa kehilangan presisi {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Buat melalui metode statis `Decimal.from(value, precision?)` /
`Decimal.zero()` (konstruktornya bersifat privat). Metode: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, perbandingan (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
serta `toString` / `toNumber` / `toBigInt`.

Untuk uang / mata uang. Jangan pernah memercayai `Number` untuk keperluan tersebut.

#### Pembantu mandiri {#the-standalone-helpers}

Modul ini juga mengekspor 33 fungsi string-masuk / string-keluar untuk matematika
presisi tetap. Ini adalah keseluruhan permukaannya, dicantumkan lengkap alih-alih sekadar sampel, karena
daftar pembantu uang yang tidak lengkap mengundang Anda menulis fungsi ke-32
secara manual. Masing-masing menerima argumen `precision` di akhir dengan nilai default
`DEFAULT_PRECISION` (12).

| Aritmetika | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | kedua operan berupa string |
| `multiplyDecimal(a, multiplier: number)` | skalakan dengan angka biasa |
| `multiplyDecimals(a, b: string)` | kalikan dua string desimal |
| `divideDecimal(a, divisor: number)` | bagi dengan angka biasa; melempar error jika 0 |
| `divideDecimals(a, b: string)` | bagi dua string desimal |
| `sumDecimals(values: string[])` | jumlahkan sebuah array |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Perhatikan pasangan tunggal/jamak.** `multiplyDecimal` menerima `number`;
`multiplyDecimals` menerima `string` desimal. Sama halnya untuk `divideDecimal` /
`divideDecimals`. Hanya berbeda satu huruf dan argumen kedua yang berbeda —
kompilator menangkap kesalahan penukaran, sedangkan `any` tidak.

| Perbandingan | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Pembulatan dan pemformatan | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalisasikan ke presisi |
| `parseDecimal(v: string \| number)` | menerima angka pada batas input |

| Satuan kripto | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validasi | |
| --- | --- |
| `isValidDecimal(v)` | hanya format |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | mengembalikan `{ valid, error? }`; `allowZero` default-nya true, `allowNegative` false |

**Hasil diberi padding sesuai presisi**, bukan dipangkas: `percentOf('100', '2.5')`
adalah `'2.500000000000'`, bukan `'2.5'`. Bandingkan dengan `compareDecimals` atau
`isZero`, jangan pernah dengan `===` terhadap literal yang Anda ketik secara manual.

Konverter satuan adalah pengecualian — mereka menjawab dalam presisi koinnya masing-masing,
sehingga `satoshisToBtc(100000000n)` adalah `'1.00000000'` (8 desimal), bukan 12.

Mereka sengaja mengembalikan `bigint` pada arah atomik: satoshi dan piconero
melebihi `Number.MAX_SAFE_INTEGER` untuk jumlah besar, sehingga `number` di sana merupakan
jebakan kehilangan presisi yang sama yang ingin dihindari oleh `Decimal`.

## Identitas proses native {#native-process-identity}

Titik masuk khusus Node `@omnitron-dev/common/process-identity` menggabungkan identitas boot
host dengan waktu lahir proses native. Pemeriksaan kepemilikan Omnitron dan pemulihan publikasi Lumen
menggunakan implementasi yang sama. Root yang aman untuk browser tidak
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

`readProcessLifetime(pid)` mengembalikan `alive` dengan identitas buram, `dead` saat
observasi native membuktikan PID tidak ada, atau `unknown` saat tidak dapat memastikan
keduanya. Perbandingan mengembalikan `same`, `different`, atau `unknown`. Jangan pernah menafsirkan
observasi yang tidak diketahui sebagai izin untuk mengambil alih sumber daya proses lain.

Linux menggunakan UUID boot kernel dan tick mulai proses. macOS menggunakan UUID sesi
boot dan waktu lahir proses native UTC. Waktu lahir local-time lawas tidak dapat membuktikan
penggantian proses dari perubahan stempel waktu saja. Probe ini belum
mendukung Windows. Subjalur yang sama juga mengekspor pembantu host-boot dan macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity`, dan
`formatDarwinProcessLifetime`. Simpan keputusan kebijakan, pembersihan, dan siklus hidup pada
pemanggil.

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

`arrify` adalah yang paling sering Anda gunakan — menggabungkan
argumen "tunggal-atau-banyak" menjadi array yang konsisten.

## Penggunaan di seluruh stack {#use-across-the-stack}

- **Titan Netron** menggunakan `TimedMap` (cache token dan kebijakan), `describeError`,
  dan `isAsyncGenerator`.
- **`@omnitron-dev/msgpack`** menggunakan `isBuffer` dan `isPlainObject`.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`**, dan
  **Omnitron** menggunakan `pLimit` untuk konkurensi terbatas.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`**, dan **Omnitron**
  menggunakan `runExclusive` untuk bagian kritis async yang diserialisasi.
- **`@omnitron-dev/titan-notifications`** menggunakan `defer` dan `delay`.
- **Omnitron** menggunakan `@omnitron-dev/common/process-identity` untuk pemeriksaan
  identitas proses tingkat OS.

## Lihat juga {#see-also}

- [eventemitter](./eventemitter.md) — utilitas saudara, pola emisi async
- [cuid](./cuid.md) — pembuatan ID
- [msgpack](./msgpack.md) — format wire
