---
sidebar_position: 5
id: "id/utilities/msgpack"
slug: "/id/docs/utilities/msgpack"
title: "Serialisasi msgpack"
description: "Menyandikan nilai RPC biner, mendaftarkan tipe JavaScript, dan membaca frame MessagePack."
locale: "id"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron menggunakan paket ini untuk menyandikan argumen dan hasil RPC. Serializer bawaan menangani data biasa dan menyediakan codec ekstensi untuk nilai JavaScript seperti `Date`, `Map`, `Set`, dan `BigInt`.

## Memilih format wire {#why-messagepack-not-json}

Gunakan MessagePack ketika peer mengharapkan payload biner atau kedua peer berbagi codec ekstensi. JSON praktis untuk konfigurasi yang mudah dibaca manusia, log, dan klien HTTP. Untuk batas lintas bahasa, sepakati representasi tanggal, bilangan bulat, dan nilai ekstensi dengan endpoint lainnya.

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

## Tipe bawaan native {#built-in-native-types}

| Tipe | Ext id | Catatan |
| ---- | ------ | ----- |
| `Error` (termasuk subkelas) | 126 | name + stack + message + own-fields kustom |
| `Date` | 125 | epoch ms uint64 |
| `Map<K, V>` | 124 | Kunci dapat berupa tipe apa pun yang dapat disandikan |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Sumber + flag |
| `BigInt` | 120 | Presisi arbitrer (disandikan sebagai string) |
| `Long` | 119 | Integer 64-bit melalui pustaka `long` |
| `Buffer` | format bin | Input biner ke encoder. Decoder juga membaca byte tersandi dari view `Uint8Array`. |

Didaftarkan oleh `registerCommonTypesFor()` pada `serializer` bawaan saat waktu impor, sehingga `encode`/`decode` langsung menanganinya tanpa konfigurasi tambahan.

## Ekstensi kustom {#custom-extensions}

Daftarkan tipe Anda sendiri pada `Serializer` dengan ID unik. Tipe pengguna menggunakan **1–99** (100–109 dicadangkan untuk Netron, 110–118 untuk tipe internal, 119–126 untuk tipe bawaan di atas; rentang yang valid adalah 0–127). Callback `encode` **menulis ke buffer yang disediakan**; `decode` membaca darinya:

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

`new Serializer()` kosong dimulai tanpa tipe apa pun — panggil `registerCommonTypesFor` jika Anda juga memerlukan tipe native. Penerima memerlukan pendaftaran yang sama untuk mendekode tipe tersebut dengan benar.

## Membaca pesan {#safe-decoding--trydecode}

`tryDecode` membaca nilai pertama. Fungsi ini mengembalikan `null` untuk input yang tidak lengkap dan untuk galat dekode. Gunakan `decode` saat Anda memerlukan galat untuk satu frame lengkap. Pemanggil memiliki buffer input di antara pemanggilan.

Pada `main`, `bytesConsumed` adalah panjang nilai pertama yang disandikan. Pemanggil dapat menyimpan sisa byte untuk pembacaan berikutnya. Contoh ini menggunakan dua pesan lengkap agar batasnya terlihat jelas.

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

Pada npm `0.4.12`, berikan `tryDecode` satu frame lengkap dalam satu waktu. Rilis tersebut melaporkan panjang buffer yang diberikan. Pada `main`, helper tingkat atas juga memperhatikan offset baca `SmartBuffer` saat ini. Gunakan `serializer.decode(cursor)` untuk memajukan kursor saat Anda membaca.

## Mengukur performa {#performance}

Lakukan benchmark pada payload dan runtime yang Anda deploy. Permintaan RPC singkat, koleksi besar, dan ekstensi terdaftar menguji jalur eksekusi yang berbeda. Paket ini membandingkan penyandian dan pendekodean secara terpisah. Dari checkout Omni yang sudah di-build, jalankan

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Pengukuran dekode pada `main` menggunakan input yang telah disandikan sebelumnya. Catat versi Node, beban kerja, dan ukuran output saat membandingkan dua revisi.

## Round-trip galat {#error-round-trips}

`Error` (dan subkelas standarnya) disandikan oleh handler ext-type 126 bawaan — `name`, `message`, `stack`, dan setiap field **own** kustom semuanya tetap dipertahankan:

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

String stack di sisi server dipertahankan — berguna untuk debugging terdistribusi. Perhatikan bahwa konstruktor dicocokkan dengan tabel kecil kelas galat **bawaan** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); `class FooError extends Error` kustom mempertahankan data dan `.name` miliknya dalam round-trip, tetapi didekode kembali sebagai `Error` biasa, bukan sebagai `FooError`. Tidak ada metode `registerError` pada `Serializer`.

## SmartBuffer {#smartbuffer}

Buffer-builder internal yang membesar otomatis, diekspor dari subjalur `./smart-buffer`:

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

Menyediakan metode bertipe `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bit BE, 64-bit BE melalui `long`, float/double) ditambah `toBuffer()`, `getRemainingBuffer()`, serta konstruktor statis `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Membesar secara otomatis; tidak perlu menentukan ukuran di awal.

## Permukaan API {#api-surface}

| Ekspor | Kegunaan |
| --- | --- |
| `encode(value)` | Menyandikan satu nilai dengan serializer bawaan bersama. |
| `decode(bytes)` | Membaca nilai atau melempar galat dekode. |
| `tryDecode(bytes)` | Membaca nilai beserta panjang byte yang dikonsumsi, atau mengembalikan `null`. Lihat [Membaca pesan](#safe-decoding--trydecode) untuk pembingkaian khusus rilis. |
| `serializer` | Mengakses serializer bersama beserta ekstensi yang terdaftar di dalamnya. |
| `Serializer` | Membuat registri codec independen dengan ekspor bernama ini. |
| `registerCommonTypesFor(instance)` | Mendaftarkan ekstensi JavaScript umum milik paket pada suatu instans. |
| `SmartBuffer` | Membangun atau membaca urutan byte. Impor dari `@omnitron-dev/msgpack/smart-buffer`. |

## Tempat penggunaannya {#where-its-used-in-the-stack}

Serializer paket Netron milik Titan dan klien browser Netron masing-masing mengonfigurasi sebuah `Serializer` dengan codec yang dibagikan oleh peer mereka. Lapisan paket juga mendefinisikan referensi layanan dan galat bertipe. [Serialisasi Netron](../titan/netron/serialization.md)

## Kompatibilitas wire {#spec-compliance}

Objek biasa menyandikan kunci string enumerable miliknya sendiri. Pada `main`, hingga 15 pasangan menggunakan `fixmap`, 16 hingga 65.535 menggunakan `map16`, dan objek yang lebih besar menggunakan `map32`. Pengujian dua arah mencakup 65.535, 65.536, dan 70.000 pasangan dengan `@msgpack/msgpack`. Setiap peer Omnitron yang mengirim atau menerima map di atas 65.535 pasangan memerlukan perbaikan dari `main`. [Format map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

`Map` JavaScript menggunakan ekstensi 124 dan mempertahankan tipe kuncinya. Peer yang menggunakan implementasi lain memerlukan codec yang sesuai untuk nilai ekstensi Omnitron.

## Kapan menggunakan MessagePack vs JSON {#when-to-use-vs-json}

| Gunakan MessagePack | Gunakan JSON |
| --------------- | -------- |
| RPC yang membutuhkan tipe tetap utuh saat round-trip | API HTTP yang mudah di-debug di browser |
| Penyimpanan yang memprioritaskan ukuran | Berkas konfigurasi |
| Payload yang didominasi data biner | Log yang mudah dibaca manusia |
| Lintas bahasa dengan menjaga struktur | Standar web (REST, GraphQL) |

Untuk Omnitron sendiri: MessagePack digunakan untuk wire, JSON untuk lapisan konfigurasi / inspeksi manusia.

## Lihat juga {#see-also}

- [Transpor Netron](../frontend/netron/transports.md) — menggunakan paket ini sebagai format wire bawaan
- [common](./common.md) — utilitas sejenis
- [eventemitter](./eventemitter.md) — digunakan bersama di titan-events
