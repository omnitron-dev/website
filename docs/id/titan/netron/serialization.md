---
sidebar_position: 7
id: "id/titan/netron/serialization"
slug: "/id/docs/titan/netron/serialization"
title: "Serialisasi"
description: "msgpack sebagai format wire — tipe data, codec kustom, dan kapan harus menggantinya."
locale: "id"
canonicalId: "titan/netron/serialization"
canonicalSha256: "8a1be0aaffcf5975"
---

# Serialisasi {#serialization}

Netron meng-encode argumen, hasil, dan error RPC dengan `@omnitron-dev/msgpack`.
Nilai biasa menggunakan format wire MessagePack. Tipe JavaScript dan referensi layanan
Netron menggunakan kode ekstensi yang disepakati oleh kedua peer. Titan dan klien
browser Netron mengonfigurasi kontrak wire yang sama untuk nilai-nilai ini.
[Kompatibilitas MessagePack dan wire](../../utilities/msgpack.md#spec-compliance)

## Yang ditangani serializer secara native {#what-the-serializer-handles-natively}

| Tipe                | Bentuk wire                             |
| ------------------- | --------------------------------------- |
| `null`              | nil                                     |
| `undefined`         | ekstensi 0, berisi satu byte nol        |
| `boolean`           | true / false                            |
| `number`            | int (8/16/32/64) atau float (32/64)     |
| `string`            | utf-8 dengan awalan panjang             |
| `Buffer`            | bin (byte mentah)                       |
| Objek biasa         | map                                     |
| Array               | array                                   |

Hal lainnya — `Date`, `BigInt`, `Map`, `Set`, kelas kustom —
ditangani melalui *tipe terdaftar* (di bawah).

## Tipe terdaftar yang disediakan Titan {#registered-types-titan-ships}

Tipe terdaftar ("ekstensi") adalah kode satu byte yang dipasangkan dengan
callback `encode`/`decode`. Kode berupa satu byte, `0..127`, dan peta
registrasi (`registerCommonTypesFor` di `packages/msgpack/src/index.ts`) membagi
rentangnya seperti ini:

- **`119..126`** — tipe pustaka standar / runtime (registrasi
  common-type).
- **`110..118`** — dicadangkan (`TitanError` didaftarkan di sini, pada
  `110`, oleh lapisan wire Titan).
- **`100..109`** — wiring proxy/stream milik Netron sendiri.
- **`1..99`** — bebas untuk tipe kustom Anda sendiri.

Tipe umum yang didaftarkan oleh
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Tipe     | Kode  | Bentuk wire                                                            |
| -------- | ----- | ---------------------------------------------------------------------- |
| `Long`   | `119` | flag unsigned + int 64-bit (paket `long`)                              |
| `BigInt` | `120` | di-encode sebagai string desimal                                       |
| `RegExp` | `121` | `source` + `flags`                                                     |
| `Set`    | `123` | awalan ukuran + setiap nilai                                           |
| `Map`    | `124` | awalan ukuran + setiap `key`, `value`                                  |
| `Date`   | `125` | epoch milidetik sebagai `UInt64` (bukan ISO)                           |
| `Error`  | `126` | id std-error + `name` / `stack` / `message` + field kustom milik sendiri |

(`122` dicadangkan dan tidak digunakan.)

Lapisan wire Titan
(`packages/titan/src/netron/packet/serializer.ts`) mendaftarkan sisanya:

| Tipe              | Kode  | Catatan                                                                                                                            |
| ----------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `TitanError`      | `110` | `TitanError` terstruktur, mempertahankan `name`, `code`, `details`, dan field milik sendiri (prototipe `TitanError` dasar saat decode) |
| `Definition`      | `109` | Metadata definisi layanan (internal)                                                                                               |
| `Reference`       | `108` | Referensi layanan (wiring proxy internal)                                                                                          |
| `StreamReference` | `107` | Handle stream (internal; lihat [Streaming](./streaming.md))                                                                        |

`TitanError` (kode `110`) adalah hal yang membuat error bertipe dapat dikirim melalui
wire secara utuh. Kode ini didaftarkan **sebelum** tipe umum
(`packages/titan/src/netron/packet/serializer.ts`) tepat agar handler-nya diperiksa mendahului
handler `Error` generik (`126`) — `TitanError` mewarisi `Error`, sehingga
codec yang lebih spesifik harus menang. Saat decode, tipe ini merekonstruksi `TitanError` dasar
yang membawa `name`, `code`, `message`, field tracing, rantai `cause`,
dan field subkelas enumerable milik sendiri yang asli (`serviceId`, `requiredPermission`,
`retryAfter`, …) — prototipe `instanceof` subkelas tidak dipulihkan melalui
wire, sehingga penerima harus melakukan percabangan berdasarkan `e.code` (atau `e.name`). Stack trace **dihilangkan di wire secara default**
(`includeStackTraces` di `packages/titan/src/netron/packet/serializer.ts`, kebijakan keamanan T#38) untuk menghindari kebocoran
path internal server. Helper internal `getSerializerErrorOptions()` dan
`setSerializerErrorOptions({ includeStackTraces: true })` tersedia di
`netron/packet/serializer.ts` untuk diagnostik internal, dan tidak di-re-export
dari `@omnitron-dev/titan/netron` pada `v0.4.48`.

## Tipe kustom {#custom-types}

Untuk tipe domain yang ingin Anda kirim apa adanya (mempertahankan identitas
kelas di penerima), daftarkan tipe pada `serializer` bersama.
Signature-nya bersifat **posisional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` harus berada di
`0..127` atau `register` akan melempar `RangeError`; pilih satu di
rentang pengguna **`1..99`**, karena `100..126` dicadangkan (lihat tabel
di atas). Callback `encode` adalah `(value, buf) => void` dan callback
`decode` mengembalikan nilai yang direkonstruksi. `buf` adalah
`SmartBuffer`: tulis field dengan `serializer.encode(field, buf)` dan
baca kembali, dalam **urutan yang sama**, dengan `serializer.decode(buf)`
(atau gunakan primitif bertipe milik buffer secara langsung, seperti yang dilakukan
codec `Date` bawaan dengan `writeUInt64BE`/`readUInt64BE`).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Kedua peer harus menyepakati kode ekstensi serta urutan dan peng-encode-an
field-nya. Masing-masing peer dapat mengikat kode tersebut ke konstruktornya sendiri. Jika hanya satu sisi yang mendaftarkannya,
atau kodenya berbeda, penerima tidak dapat merekonstruksi nilainya.

## Kapan TIDAK menggunakan codec kustom {#when-not-to-use-a-custom-codec}

- **Untuk data berbentuk JSON.** Objek biasa dan array diserialisasi
  secara native. Codec kustom untuk `User` atau `Order` menambah overhead
  tanpa mengubah semantik.
- **Untuk tipe sekali pakai.** Codec kustom adalah infrastruktur. Jika hanya
  satu metode yang menggunakan suatu tipe, cukup kirim objek biasa dan rekonstruksi
  di sisi lain.
- **Saat peer diperbarui secara independen.** Penerima akan melempar error pada kode
  ekstensi yang tidak dikenal. Perkenalkan pembaca terlebih dahulu sebelum mengirim ekstensi baru.

## Batas payload {#payload-limits}

Batas atas paket default adalah **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` di `netron/packet/index.ts`), yang dapat ditimpa per
transport melalui opsi `maxPacketSize` (`maxPacketSize` di `netron/transport/types.ts`). Batas ini
diperiksa di dalam `decodePacket` **sebelum** decoder msgpack dijalankan
(`decodePacket` di file yang sama), sehingga frame yang melebihi ukuran tidak dapat memaksa
alokasi scratch yang sesuai dan menyebabkan OOM pada host. Jika melebihi batas, proses decode melempar
`TitanError` dengan kode `PAYLOAD_TOO_LARGE` (HTTP 413). TCP juga
menolak berdasarkan panjang yang *dideklarasikan* sebelum membaca body
(`TcpTransport`).

Setiap transport juga memiliki batas body/frame sendiri yang berlapis di atasnya: transport
HTTP membatasi body permintaan (default **10 MB**; `TransportOptions.maxRequestSize`
bertipe `string` ukuran yang mudah dibaca manusia seperti `'10mb'`, `'512kb'`, atau
`'1024b'` di `transport/types.ts`, meskipun `server.ts` juga mem-parse byte numerik
saat runtime), dan WebSocket memiliki `maxPayload` numerik
sendiri (`websocket/types.ts`). Tidak ada opsi `maxPayloadBytes`.

Untuk transfer yang lebih besar (unggah file, data massal), gunakan:

- **Metode streaming** — hasilkan potongan-potongan alih-alih satu array besar.
- **Transfer out-of-band** — kirim URL atau kunci penyimpanan melalui Netron;
  ambil/unggah byte melalui jalur HTTP terpisah.

## Fidelitas tipe round-trip {#round-trip-type-fidelity}

Codec umum meng-encode `Date` sebagai epoch milidetik, `BigInt` sebagai digit
desimal, dan `Map` sebagai jumlah pasangan diikuti key dan value yang di-encode.
`undefined` memiliki ekstensinya sendiri. Field yang disetel ke `undefined` tetap ada
setelah decode dan dapat dibedakan dari field yang hilang atau `null`.

Gunakan record biasa untuk data aplikasi. Kelas kustom memerlukan codec
terdaftar untuk membuat ulang instance. Nilai fungsi dan graf siklik tidak dapat
ditransfer sebagai record biasa.

## Performa {#performance}

Ukur biaya encode dan decode pada permintaan dan respons yang representatif.
Jika respons membawa field yang tidak digunakan, proyeksikan hasilnya sebelum meng-encode-nya.
Untuk koleksi yang melebihi batas paket transport, kembalikan sebuah stream.
[Benchmark paket](../../utilities/msgpack.md#performance)

## Anti-pola {#anti-patterns}

- **Mengirim seluruh baris DB.** Pengambilan repositori mengembalikan satu baris dengan
  semua kolom; klien hanya membutuhkan tiga di antaranya. Proyeksikan ke bentuk
  yang lebih kecil di server.
- **ID string sebagai `BigInt`.** Peng-encode-an `BigInt` di msgpack melakukan
  konversi string di kedua arah. Jika nilainya muat di dalam `Number`
  (dalam batas `Number.isSafeInteger`), gunakan `number`; jika berupa ID DB 64-bit, gunakan `string`.
- **Meng-encode error sebagai objek biasa.** Hal ini menghilangkan struktur `TitanError`, `code`,
  dan `name`. Lempar `TitanError` (atau subkelasnya) agar codec mempertahankan
  `name`, `code`, `details`, dan field enumerable milik sendiri (bedakan dengan `e.code`
  atau `e.name` di sisi penerima).
