---
sidebar_position: 2
id: "id/utilities/common"
slug: "/id/docs/utilities/common"
title: "Utilitas Umum"
description: "Predikat tipe, helper promise, alat objek, dan struktur data."
locale: "id"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Pustaka utilitas TypeScript yang terfokus. Menyediakan predikat tipe dengan *narrowing* yang tepat, helper siklus hidup *promise*, alat objek yang ergonomis, serta struktur data berukuran kecil berkinerja tinggi. Bekerja di Node.js dan Bun.

Diverifikasi terhadap `packages/common/src/`.

## Modul {#modules}

| Modul | Cakupan API |
| ------ | ------- |
| `predicates` | 50+ predikat tipe (`isString`, `isPlainObject`, `isPromise`, …) + flag platform |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `callbackify` |
| `omit` | Penghilangan properti secara mendalam / berbasis *path* / berbasis predikat |
| `entries` | `entries` / `keys` / `values` bertipe |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Antrean FIFO tak terbatas O(1) |
| `timed-map` | Map TTL (entri kedaluwarsa otomatis) |
| `p-limit` | Pembatas konkurensi *promise* |
| `decimal` | Aritmetika desimal *lossless* |

## Predikat tipe {#type-predicates}

50+ predikat dengan tipe kembalian `is X` yang tepat untuk *type narrowing*:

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

### `defer()` — promise yang dikendalikan secara eksternal {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Gunakan `defer<T>()` ketika satu *callback* menyelesaikan sebuah *promise* yang ditunggu oleh bagian lain aplikasi. *Handle* tersebut langsung menyediakan `promise`, `resolve`, dan `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Membungkus sebuah *promise*; melakukan *reject* dengan `Error('Timeout of 5000ms exceeded')` jika tidak selesai tepat waktu. Opsinya adalah `{ unref?, signal? }` — `signal` memungkinkan kode eksternal membatalkan lebih awal (melakukan *reject* dengan `Error('Timeout aborted')`).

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

*Backoff* eksponensial (`backoffBase * backoffExponent^(attempt-1)`), `timeout` opsional per percobaan, serta `match` untuk membatasi error mana yang memicu percobaan ulang (string, RegExp, atau kelas error). Teruskan angka tunggal untuk mengatur `max` dengan nilai bawaan untuk opsi lainnya.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` untuk objek — mempertahankan *key*.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Pemanggilan yang berbagi objek yang sama berjalan sesuai urutan kedatangan; objek yang berbeda tetap independen. Operasi berikutnya tetap berjalan meskipun pendahulunya mengalami *reject*. Ini mengoordinasikan instans pustaka *mutable* di dalam satu runtime JavaScript, seperti yang digunakan oleh Lumen dan Prism untuk mesin Mermaid bersama. Jangan melakukan `await` pada pemanggilan eksklusif lain untuk objek yang sama dari dalam operasinya: antrean ini tidak bersifat *reentrant*. Fungsi ini tidak menyediakan penguncian antar-proses maupun *rollback* transaksi.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Menjembatani *callback* bergaya Node ↔ *promise*.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Alat objek {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Predikat menerima `(key, value, object)`. Penghapusan *path* bertitik memerlukan flag argumen ketiga `{ path: true }`; tanpanya, string diperlakukan sebagai nama *key* persis.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Opsinya adalah `{ enumOnly = true, followProto = false, all = false }`.
Fungsi-fungsi ini beroperasi pada objek biasa (*key* string milik sendiri/prototipe) — mereka **tidak** mengiterasi entri `Map`/`Set`.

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

Didukung oleh *singly-linked list* — tanpa realokasi array. Ini adalah antrean **tak terbatas**: tidak ada argumen kapasitas dan tidak ada pengosongan otomatis; kendalikan ukurannya dengan memanggil `shift()` saat Anda mengonsumsi data.

### `TimedMap<K, V>` — map yang kedaluwarsa otomatis {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Konstruktornya adalah `new TimedMap(timeoutMs?, callback?)`; saat kedaluwarsa, *key* dihapus (atau `callback(key)` dijalankan jika disediakan). Setiap entri memiliki `setTimeout` sendiri — tidak ada penyapuan GC bersama dan tidak ada `.dispose()`. Teruskan `(callback, timeout)` per *key* ke `set()` untuk menimpa nilai bawaan.

### `pLimit(n)` — pembatas konkurensi {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — aritmetika desimal lossless {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Buat instans melalui metode statis `Decimal.from(value, precision?)` / `Decimal.zero()` (konstruktornya bersifat privat). Metodenya: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, perbandingan (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`, dan `toString` / `toNumber` / `toBigInt`.

Untuk uang / mata uang. Jangan pernah memercayai `Number` untuk keperluan tersebut.

#### Helper mandiri {#the-standalone-helpers}

Modul ini juga mengekspor 31 fungsi masukan-string / keluaran-string untuk matematika presisi tetap. Daftar berikut mencakup seluruh permukaan API, dicantumkan secara lengkap alih-alih sekadar contoh, karena daftar helper keuangan yang tidak lengkap sering kali memicu penulisan fungsi ke-32 secara manual. Setiap fungsi menerima argumen `precision` di bagian akhir dengan nilai bawaan `DEFAULT_PRECISION` (12).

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

**Perhatikan pasangan tunggal/jamak.** `multiplyDecimal` menerima `number`; `multiplyDecimals` menerima `string` desimal. Hal yang sama berlaku untuk `divideDecimal` / `divideDecimals`. Perbedaan satu huruf menentukan tipe argumen kedua yang berbeda — kompilator akan menangkap jika tertukar, sedangkan `any` tidak.

| Perbandingan | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Pembulatan dan pemformatan | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalisasi ke presisi target |
| `parseDecimal(v: string \| number)` | menerima `number` di batas input |

| Unit kripto | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| Validasi | |
| --- | --- |
| `isValidDecimal(v)` | hanya format |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | mengembalikan `{ valid, error? }`; bawaan `allowZero` adalah `true`, `allowNegative` adalah `false` |

**Hasil diberi padding sesuai presisi**, bukan dipangkas: `percentOf('100', '2.5')` adalah `'2.500000000000'`, bukan `'2.5'`. Bandingkan dengan `compareDecimals` atau `isZero`, jangan pernah menggunakan `===` terhadap literal yang Anda ketik secara manual.

Konverter unit adalah pengecualian — fungsi tersebut menjawab dalam presisi koin masing-masing, sehingga `satoshisToBtc(100000000n)` bernilai `'1.00000000'` (8 digit desimal), bukan 12.

Fungsi-fungsi tersebut sengaja mengembalikan `bigint` pada arah atomik: *satoshi* dan *piconero* melampaui `Number.MAX_SAFE_INTEGER` untuk jumlah besar, sehingga penggunaan `number` di sana akan menjebak Anda dalam hilangnya presisi yang justru ingin dihindari oleh `Decimal`.

## Identitas proses native {#native-process-identity}

Titik masuk `@omnitron-dev/common/process-identity` yang khusus Node menggabungkan identitas *boot* host dengan waktu lahir proses *native*. Pemeriksaan kepemilikan Omnitron dan pemulihan publikasi Lumen menggunakan implementasi yang sama. *Root* yang aman untuk browser tidak memuat pemeriksaan proses *native*.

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

`readProcessLifetime(pid)` mengembalikan `alive` dengan identitas opak, `dead` ketika observasi *native* membuktikan PID tidak ada, atau `unknown` ketika tidak dapat memastikan keduanya. Perbandingan mengembalikan `same`, `different`, atau `unknown`. Jangan pernah menafsirkan observasi `unknown` sebagai izin untuk mengambil alih sumber daya proses lain.

Linux menggunakan UUID *boot* kernel dan *tick* mulai proses. macOS menggunakan UUID sesi *boot* dan waktu lahir proses *native* UTC. Waktu lahir waktu lokal lama tidak dapat membuktikan penggantian proses hanya dari perubahan *timestamp*. Pemeriksaan ini belum mendukung Windows. Simpan keputusan kebijakan, pembersihan, dan siklus hidup di sisi pemanggil.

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

`arrify` adalah yang paling sering Anda gunakan — menggabungkan argumen "tunggal atau banyak" menjadi array yang konsisten.

## Penggunaan di seluruh stack {#use-across-the-stack}

- Hook siklus hidup Titan menggunakan `delay` untuk penghentian bertahap (*graceful drain*).
- Middleware Netron menggunakan `retry` untuk error sementara (*transient error*).
- Daemon Omnitron menggunakan `TimedMap` untuk cache token.
- `titan-cache` menyertakan LRU-nya sendiri tetapi menggunakan `TimedMap` untuk struktur tambahan.
- `titan-events` menggunakan `defer` untuk pola permintaan/respons.

## Lihat juga {#see-also}

- [eventemitter](./eventemitter.md) — utilitas saudara, pola emisi asinkron
- [cuid](./cuid.md) — pembuatan ID
- [msgpack](./msgpack.md) — format wire
