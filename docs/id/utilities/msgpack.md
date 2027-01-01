---
sidebar_position: 5
id: "id/utilities/msgpack"
slug: "/id/docs/utilities/msgpack"
title: "Utilitas msgpack"
description: "Enkode nilai RPC biner, daftarkan tipe JavaScript, dan baca frame MessagePack."
locale: "id"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron menggunakan paket ini untuk mengenkode argumen dan hasil RPC. Serializer
bawaan menangani data biasa serta menyediakan codec ekstensi untuk nilai
JavaScript seperti `Date`, `Map`, `Set`, dan `BigInt`.

## Memilih format wire {#why-messagepack-not-json}

Gunakan MessagePack ketika peer mengharapkan payload biner atau kedua peer
berbagi codec ekstensi yang sama. JSON nyaman digunakan untuk konfigurasi yang
mudah dibaca manusia, log, dan klien HTTP. Untuk batas lintas bahasa
pemrograman, sepakati representasi tanggal, bilangan bulat, dan nilai ekstensi
dengan endpoint lainnya.

## Mulai cepat {#quick-start}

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

Serializer bawaan mendaftarkan tipe ekstensi yang digunakan dalam contoh ini.

## Tipe native bawaan {#built-in-native-types}

| Tipe | ID ekstensi | Catatan |
| ---- | ----------- | ------- |
| `Error` (termasuk subkelas) | 126 | name + stack + message + properti own khusus |
| `Date` | 125 | uint64 ms epoch |
| `Map<K, V>` | 124 | Key dapat berupa tipe apa pun yang dapat dienkode |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + flag |
| `BigInt` | 120 | Presisi arbitrer (dienkode sebagai string) |
| `Long` | 119 | Bilangan bulat 64-bit melalui pustaka `long` |
| `Buffer` | format bin | Input biner ke encoder. Decoder juga membaca byte yang telah dienkode dari tampilan `Uint8Array`. |

Didaftarkan oleh `registerCommonTypesFor()` pada `serializer` bawaan
saat impor dilakukan, sehingga `encode`/`decode` langsung menanganinya secara otomatis.

## Ekstensi kustom {#custom-extensions}

Daftarkan tipe Anda sendiri pada `Serializer` dengan id unik. Tipe pengguna
menggunakan **1–99** (100–109 dicadangkan untuk Netron, 110–118 untuk
tipe internal, 119–126 untuk tipe bawaan di atas; rentang yang valid adalah
0–127). Callback `encode` **menulis ke dalam buffer yang disediakan**;
`decode` membaca darinya:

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

Instans `new Serializer()` polos dimulai dalam keadaan kosong — panggil `registerCommonTypesFor`
jika Anda juga memerlukan tipe native. Untuk nilai yang memerlukan pemeriksaan predikat
kustom alih-alih konstruktor kelas, gunakan `serializer.registerEncoder(id, check, encode)`
yang dipasangkan dengan `serializer.registerDecoder(id, decode)` — perhatikan bahwa tidak seperti
`register()`, yang callback `encode(obj, buf)`-nya menulis ke dalam `SmartBuffer` dan mengembalikan
`void`, callback `encode(obj)` milik `registerEncoder` harus **mengembalikan sebuah `Buffer`**
yang berisi byte payload hasil enkoding. Penerima memerlukan
pendaftaran yang sama untuk mendekode tipe tersebut dengan benar.

## Membaca pesan {#safe-decoding--trydecode}

`tryDecode` membaca nilai pertama dan mengembalikan `{ value, bytesConsumed }` dengan
`bytesConsumed` berupa panjang byte persis dari nilai yang dienkode tersebut. Fungsi ini mengembalikan
`null` jika input belum lengkap atau terjadi kesalahan dekoding. Gunakan `decode` saat Anda memerlukan
error yang dilemparkan untuk satu frame utuh. Pemanggil tetap memiliki kepemilikan buffer input di antara
pemanggilan dan dapat memotong sisa byte menggunakan `subarray(message.bytesConsumed)`.
Contoh ini menggunakan dua pesan lengkap agar batas antar-pesan terlihat jelas.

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

Helper tingkat atas `decode` dan `tryDecode` juga menghormati offset baca
`SmartBuffer` saat ini. Gunakan `serializer.decode(cursor)` ketika Anda ingin memajukan
kursor `SmartBuffer` secara langsung saat membaca.

## Mengukur performa {#performance}

Lakukan benchmark pada payload dan runtime yang Anda deploy. Permintaan RPC yang singkat,
koleksi berukuran besar, dan ekstensi terdaftar menguji jalur eksekusi yang berbeda. Paket ini
membandingkan enkoding dan dekoding secara terpisah. Dari checkout Omni yang sudah di-build, jalankan

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Pengukuran dekode menggunakan input yang telah dienkode sebelumnya. Catat versi Node,
beban kerja, dan ukuran output saat membandingkan dua revisi.

## Round-trip error {#error-round-trips}

`Error` (beserta subkelas standarnya) dienkode oleh handler bawaan
ext-type 126 — `name`, `message`, `stack`, serta properti
**own** kustom apa pun semuanya tetap terjaga:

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

String stack dari sisi server tetap dipertahankan — sangat berguna untuk
debugging terdistribusi. Perhatikan bahwa konstruktor dicocokkan dengan tabel kecil
kelas error **bawaan** (`Error`, `TypeError`, `RangeError`,
`SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); kelas kustom
`class FooError extends Error` tetap mengirim data dan `.name`-nya secara round-trip, tetapi
didekode kembali sebagai `Error` biasa, bukan sebagai `FooError`. Tidak ada
metode `registerError` pada `Serializer`.

## SmartBuffer {#smartbuffer}

Buffer-builder internal yang bertumbuh otomatis, diekspor dari
subpath `./smart-buffer`:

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

Menyediakan metode bertipe `writeXxx` / `readXxx` (UInt8/Int8,
16/32-bit BE, 64-bit BE melalui `long`, float/double), helper kursor/buffer
(`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
`toBuffer()`, `getRemainingBuffer()`, serta konstruktor statis `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()`. Bertumbuh secara otomatis; tidak perlu menentukan
ukuran di awal.

## Permukaan API {#api-surface}

| Ekspor | Kegunaan |
| --- | --- |
| `encode(value)` | Mengenkode satu nilai dengan serializer bawaan bersama. |
| `decode(bytes)` | Membaca nilai atau melempar error dekoding. |
| `tryDecode(bytes)` | Membaca nilai beserta `bytesConsumed` tepatnya, atau mengembalikan `null`. Lihat [Membaca pesan](#safe-decoding--trydecode). |
| `serializer` | Mengakses serializer bersama beserta ekstensi yang terdaftar di dalamnya. |
| `Serializer` | Membuat registri codec independen menggunakan ekspor bernama ini. |
| `registerCommonTypesFor(instance)` | Mendaftarkan ekstensi JavaScript umum milik paket ini ke sebuah instans. |
| `SmartBuffer` | Membangun atau membaca urutan byte. Impor dari `@omnitron-dev/msgpack/smart-buffer`. |

## Di mana paket ini digunakan {#where-its-used-in-the-stack}

Serializer paket Netron milik Titan dan klien browser Netron masing-masing mengonfigurasi sebuah
`Serializer` dengan codec yang dibagikan antar-peer. Lapisan paket juga mendefinisikan
referensi layanan dan error bertipe. [Serialisasi Netron](../titan/netron/serialization.md)

## Kompatibilitas wire {#spec-compliance}

Objek biasa mengenkode key string enumerable miliknya sendiri: hingga 15 pasangan menggunakan
`fixmap`, 16 hingga 65.535 menggunakan `map16`, dan objek yang lebih besar menggunakan `map32`.
Pengujian dua arah mencakup 65.535, 65.536, dan 70.000 pasangan dengan
`@msgpack/msgpack`. [Format map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Sebuah `Map` JavaScript menggunakan ekstensi 124 dan mempertahankan tipe key-nya.
Peer yang menggunakan implementasi lain memerlukan codec yang cocok untuk nilai
ekstensi Omnitron.

## Kapan digunakan dibanding JSON {#when-to-use-vs-json}

| Gunakan MessagePack | Gunakan JSON |
| ------------------- | ------------ |
| RPC yang mengharuskan tipe dipertahankan secara round-trip | API HTTP yang mudah di-debug di browser |
| Penyimpanan yang mementingkan ukuran | Berkas konfigurasi |
| Payload yang didominasi data biner | Log yang mudah dibaca manusia |
| Lintas bahasa dengan struktur tetap terjaga | Standar web (REST, GraphQL) |

Untuk Omnitron sendiri: MessagePack untuk lapisan wire, JSON untuk
lapisan konfigurasi / inspeksi manusia.

## Lihat juga {#see-also}

- [Transpor Netron](../frontend/netron/transports.md) — menggunakan paket ini sebagai format wire bawaan
- [common](./common.md) — utilitas sejenis
- [eventemitter](./eventemitter.md) — digunakan bersama di titan-events
