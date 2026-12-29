---
sidebar_position: 5
id: "id/utilities/msgpack"
slug: "/id/docs/utilities/msgpack"
title: "Utilitas msgpack"
description: "Menyandikan nilai RPC biner, mendaftarkan tipe JavaScript, dan membaca frame MessagePack."
locale: "id"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron menggunakan paket ini untuk menyandikan argumen dan hasil RPC. Serializer default menangani data biasa dan menyediakan codec ekstensi untuk nilai JavaScript seperti `Date`, `Map`, `Set`, dan `BigInt`.

## Memilih format wire {#why-messagepack-not-json}

Gunakan MessagePack saat peer mengharapkan payload biner atau kedua peer berbagi codec ekstensi. JSON praktis untuk konfigurasi yang mudah dibaca manusia, log, dan klien HTTP. Untuk batas lintas bahasa, sepakati representasi tanggal, integer, dan nilai ekstensi dengan endpoint lainnya.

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

Serializer default mendaftarkan tipe ekstensi yang digunakan dalam contoh ini.

## Tipe bawaan asli {#built-in-native-types}

| Tipe | ID ekstensi | Catatan |
| ---- | ----------- | ------- |
| `Error` (termasuk subkelas) | 126 | name + stack + message + own-field kustom |
| `Date` | 125 | uint64 ms epoch |
| `Map<K, V>` | 124 | Key dapat berupa tipe apa pun yang dapat disandikan |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + flags |
| `BigInt` | 120 | Presisi arbitrer (disandikan sebagai string) |
| `Long` | 119 | Integer 64-bit melalui pustaka `long` |
| `Buffer` | format bin | Input biner untuk encoder. Decoder juga membaca byte yang disandikan dari tampilan `Uint8Array`. |

Didaftarkan oleh `registerCommonTypesFor()` pada `serializer` default saat impor, sehingga `encode`/`decode` langsung menanganinya secara bawaan.

## Ekstensi kustom {#custom-extensions}

Daftarkan tipe Anda sendiri pada `Serializer` dengan id unik. Tipe pengguna menggunakan **1–99** (100–109 dicadangkan untuk Netron, 110–118 untuk tipe internal, 119–126 untuk tipe bawaan di atas; rentang yang valid adalah 0–127). Callback `encode` **menulis ke dalam buffer yang disediakan**; `decode` membaca darinya:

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

Instance `new Serializer()` kosong saat dibuat — panggil `registerCommonTypesFor` jika Anda juga membutuhkan tipe asli. Untuk nilai yang memerlukan pemeriksaan predikat kustom alih-alih konstruktor kelas, gunakan `serializer.registerEncoder(id, check, encode)` yang dipasangkan dengan `serializer.registerDecoder(id, decode)`. Penerima memerlukan pendaftaran yang sama untuk mendekode tipe tersebut dengan benar.

## Membaca pesan {#safe-decoding--trydecode}

`tryDecode` membaca nilai pertama dan mengembalikan `{ value, bytesConsumed }` dengan `bytesConsumed` sebagai panjang byte persis dari nilai yang disandikan tersebut. Metode ini mengembalikan `null` untuk input yang tidak lengkap atau jika terjadi kesalahan pendekodean. Gunakan `decode` ketika Anda membutuhkan error yang dilemparkan untuk frame yang lengkap. Pemanggil memiliki buffer input di antara pemanggilan dan dapat memotong sisa byte dengan `subarray(message.bytesConsumed)`. Contoh ini menggunakan dua pesan lengkap agar batasnya terlihat jelas.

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

Helper tingkat atas `decode` dan `tryDecode` juga menghormati read offset `SmartBuffer` saat ini. Gunakan `serializer.decode(cursor)` ketika Anda ingin memajukan kursor `SmartBuffer` di tempat saat membaca.

## Mengukur performa {#performance}

Lakukan benchmark terhadap payload dan runtime yang Anda deploy. Permintaan RPC singkat, koleksi berukuran besar, dan ekstensi terdaftar menguji jalur kode yang berbeda. Paket ini membandingkan penyandian dan pendekodean secara terpisah. Dari checkout Omni yang telah di-build, jalankan

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Pengukuran pendekodean menggunakan input yang telah disandikan sebelumnya. Catat versi Node, beban kerja, dan ukuran output saat membandingkan dua revisi.

## Round-trip Error {#error-round-trips}

`Error` (dan subkelas standarnya) disandikan oleh handler ext-type 126 bawaan — `name`, `message`, `stack`, serta field **own** kustom apa pun semuanya tetap dipertahankan:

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

String stack sisi server tetap dipertahankan — berguna untuk debugging terdistribusi. Perhatikan bahwa konstruktor dicocokkan terhadap tabel kecil kelas error **bawaan** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); kelas kustom `class FooError extends Error` mempertahankan data dan `.name`-nya saat round-trip, tetapi didekode kembali sebagai `Error` biasa, bukan sebagai `FooError`. Tidak ada metode `registerError` pada `Serializer`.

## SmartBuffer {#smartbuffer}

Buffer-builder internal yang berkembang otomatis, diekspor dari subpath `./smart-buffer`:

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

Menyediakan metode bertipe `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bit BE, 64-bit BE melalui `long`, float/double), helper kursor/buffer (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()`, serta konstruktor statis `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Berkembang otomatis; tidak memerlukan penentuan ukuran di awal.

## Permukaan API {#api-surface}

| Ekspor | Kegunaan |
| --- | --- |
| `encode(value)` | Menyandikan satu nilai menggunakan serializer default bersama. |
| `decode(bytes)` | Membaca nilai atau melemparkan error pendekodean. |
| `tryDecode(bytes)` | Membaca nilai beserta `bytesConsumed` tepatnya, atau mengembalikan `null`. Lihat [Membaca pesan](#safe-decoding--trydecode). |
| `serializer` | Mengakses serializer bersama beserta ekstensi yang terdaftar di dalamnya. |
| `Serializer` | Membuat registri codec independen menggunakan named export ini. |
| `registerCommonTypesFor(instance)` | Mendaftarkan ekstensi JavaScript umum milik paket pada suatu instance. |
| `SmartBuffer` | Membangun atau membaca urutan byte. Impor dari `@omnitron-dev/msgpack/smart-buffer`. |

## Tempat penggunaannya {#where-its-used-in-the-stack}

Serializer paket Netron milik Titan dan klien browser Netron masing-masing mengonfigurasi `Serializer` dengan codec yang dibagikan oleh peer mereka. Lapisan paket juga mendefinisikan referensi layanan dan error bertipe. [Serialisasi Netron](../titan/netron/serialization.md)

## Kompatibilitas wire {#spec-compliance}

Objek biasa menyandikan key string enumerable miliknya sendiri: hingga 15 pasangan menggunakan `fixmap`, 16 hingga 65.535 menggunakan `map16`, dan objek yang lebih besar menggunakan `map32`. Pengujian dua arah mencakup 65.535, 65.536, dan 70.000 pasangan dengan `@msgpack/msgpack`. [Format map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

`Map` JavaScript menggunakan ekstensi 124 dan mempertahankan tipe key-nya. Peer yang menggunakan implementasi lain memerlukan codec yang sesuai untuk nilai ekstensi Omnitron.

## Kapan digunakan dibandingkan JSON {#when-to-use-vs-json}

| Gunakan MessagePack | Gunakan JSON |
| ------------------- | ------------ |
| RPC yang memerlukan round-trip tipe data | API HTTP yang mudah di-debug di browser |
| Penyimpanan yang mengutamakan ukuran ringkas | File konfigurasi |
| Payload dengan banyak data biner | Log yang mudah dibaca manusia |
| Lintas bahasa yang mempertahankan struktur | Standar web (REST, GraphQL) |

Untuk Omnitron sendiri: MessagePack untuk lapisan wire, JSON untuk lapisan konfigurasi / inspeksi manusia.

## Lihat juga {#see-also}

- [Transportasi Netron](../frontend/netron/transports.md) — menggunakan ini sebagai format wire default
- [common](./common.md) — utilitas terkait
- [eventemitter](./eventemitter.md) — digunakan bersama dalam titan-events
