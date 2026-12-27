---
sidebar_position: 7
id: "id/titan/netron/serialization"
slug: "/id/docs/titan/netron/serialization"
title: "Serialisasi"
description: "msgpack sebagai format wire — tipe data, codec kustom, dan kapan harus menggantinya."
locale: "id"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# Serialisasi {#serialization}

Netron mengkodekan argumen, hasil, dan error RPC dengan `@omnitron-dev/msgpack`.
Nilai polos menggunakan format wire MessagePack. Tipe JavaScript dan referensi
layanan Netron menggunakan kode ekstensi yang disepakati oleh kedua peer. Titan dan klien
browser Netron mengonfigurasi kontrak wire yang sama untuk nilai-nilai ini.
[Kompatibilitas MessagePack dan wire](../../utilities/msgpack.md#spec-compliance)

## Apa yang ditangani serializer secara native {#what-the-serializer-handles-natively}

| Tipe                | Bentuk wire                            |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | ekstensi 0, berisi satu byte nol |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) atau float (32/64)    |
| `string`            | utf-8 dengan awalan panjang            |
| `Buffer` | bin (byte mentah) |
| Objek polos         | map                                    |
| Array               | array                                  |

Hal lainnya — `Date`, `BigInt`, `Map`, `Set`, kelas kustom —
ditangani melalui *tipe terdaftar* (di bawah).

## Tipe terdaftar bawaan Titan {#registered-types-titan-ships}

Tipe terdaftar ("ekstensi") adalah kode satu byte yang dipasangkan dengan
callback `encode`/`decode`. Kode berupa satu byte, `0..127`, dan peta
registrasi (`registerCommonTypesFor` di `packages/msgpack/src/index.ts`) membagi
rentangnya seperti ini:

- **`119..126`** — tipe pustaka standar / runtime (registrasi
  tipe umum).
- **`110..118`** — dicadangkan (`TitanError` didaftarkan di sini, pada
  `110`, oleh lapisan wire Titan).
- **`100..109`** — pengkabelan proxy/stream milik Netron sendiri.
- **`1..99`** — bebas untuk tipe kustom Anda sendiri.

Tipe umum yang didaftarkan oleh
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Tipe    | Kode  | Bentuk wire                                                        |
| ------- | ----- | ------------------------------------------------------------------ |
| `Long`  | `119` | flag unsigned + int 64-bit (paket `long`)                          |
| `BigInt`| `120` | dikodekan sebagai string desimal                                   |
| `RegExp`| `121` | `source` + `flags`                                                 |
| `Set`   | `123` | awalan ukuran + setiap nilai                                       |
| `Map`   | `124` | awalan ukuran + setiap `key`, `value`                              |
| `Date`  | `125` | epoch milidetik sebagai `UInt64` (bukan ISO)                       |
| `Error` | `126` | id std-error + `name` / `stack` / `message` + field kustom sendiri |

(`122` dicadangkan dan tidak digunakan.)

Lapisan wire Titan
(`packages/titan/src/netron/packet/serializer.ts`) mendaftarkan sisanya:

| Tipe              | Kode  | Catatan                                                     |
| ----------------- | ----- | ----------------------------------------------------------- |
| `TitanError`      | `110` | Error terstruktur penuh, mempertahankan kelas + kode        |
| `Definition`      | `109` | Metadata definisi layanan (internal)                        |
| `Reference`       | `108` | Referensi layanan (pengkabelan proxy internal)              |
| `StreamReference` | `107` | Handle stream (internal; lihat [Streaming](./streaming.md)) |

`TitanError` (kode `110`) adalah hal yang membuat error bertipe melintasi
wire secara utuh. Tipe ini didaftarkan **sebelum** tipe umum
(`packages/titan/src/netron/packet/serializer.ts`) tepatnya agar handler-nya diperiksa sebelum
handler `Error` generik (`126`) — `TitanError` mewarisi `Error`, sehingga
codec yang lebih spesifik harus menang. Saat decode, codec ini merekonstruksi
error yang cocok beserta `code`, `message`, field tracing, rantai `cause`, dan
field spesifik subkelas lainnya (`serviceId`, `requiredPermission`,
`retryAfter`, …). Stack trace **dihilangkan di wire secara default**
(`includeStackTraces` di `packages/titan/src/netron/packet/serializer.ts`, kebijakan keamanan T#38) untuk menghindari kebocoran
path internal server; perkakas pengembangan dapat mengaktifkannya melalui
`setSerializerErrorOptions({ includeStackTraces: true })`.

## Tipe kustom {#custom-types}

Untuk tipe domain yang ingin Anda kirim sebagai dirinya sendiri (mempertahankan identitas
kelas di penerima), daftarkan tipe pada `serializer` bersama.
Signature-nya bersifat **posisional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` harus berada di
`0..127` atau `register` akan melempar `RangeError`; pilih satu dari
rentang pengguna **`1..99`**, karena `100..126` dicadangkan (lihat tabel
di atas). Callback `encode` adalah `(value, buf) => void` dan
callback `decode` mengembalikan nilai yang direkonstruksi. `buf` adalah
`SmartBuffer`: tulis field dengan `serializer.encode(field, buf)` dan
baca kembali, dalam **urutan yang sama**, dengan `serializer.decode(buf)`
(atau gunakan primitif bertipe milik buffer secara langsung, seperti yang dilakukan codec
`Date` bawaan dengan `writeUInt64BE`/`readUInt64BE`).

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

Kedua peer harus menyepakati kode ekstensi serta urutan dan pengkodean
field-nya. Setiap peer dapat mengikat kode tersebut ke konstruktornya sendiri. Jika hanya satu sisi yang mendaftarkannya,
atau kodenya berbeda, penerima tidak dapat merekonstruksi nilainya.

## Kapan TIDAK menggunakan codec kustom {#when-not-to-use-a-custom-codec}

- **Untuk data berbentuk JSON.** Objek polos dan array diserialisasi
  secara native. Codec kustom untuk `User` atau `Order` menambah overhead
  tanpa mengubah semantik.
- **Untuk tipe sekali pakai.** Codec kustom adalah infrastruktur. Jika hanya
  satu metode yang menggunakan suatu tipe, cukup kirim objek polos dan rekonstruksi
  di sisi lainnya.
- **Saat peer diperbarui secara independen.** Penerima akan melempar error pada kode
  ekstensi yang tidak dikenal. Perkenalkan pembaca terlebih dahulu sebelum mengirim ekstensi baru.

## Batas payload {#payload-limits}

Batas atas paket default adalah **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` di `netron/packet/index.ts`), dapat ditimpa per
transport melalui opsi `maxPacketSize` (`maxPacketSize` di `netron/transport/types.ts`). Batas ini
diperiksa di dalam `decodePacket` **sebelum** decoder msgpack berjalan
(`decodePacket` di file yang sama), sehingga frame yang terlalu besar tidak dapat memaksa alokasi
scratch yang sesuai dan menyebabkan OOM pada host. Jika melebihi batas, decoding akan melempar
`TitanError` dengan kode `PAYLOAD_TOO_LARGE` (HTTP 413). TCP juga
menolak berdasarkan panjang yang *dideklarasikan* sebelum membaca body
(`TcpTransport`).

Setiap transport juga memiliki batas body/frame sendiri yang dilapiskan di atasnya:
transport HTTP membatasi body permintaan (default **10 MB**; opsi
publiknya adalah `maxRequestSize` berupa string yang mudah dibaca manusia seperti `'10mb'` —
`transport/types.ts`), dan WebSocket memiliki `maxPayload` numeriknya sendiri
(`websocket/types.ts`). Tidak ada opsi `maxPayloadBytes`.

Untuk transfer yang lebih besar (unggah file, data massal), gunakan:

- **Metode streaming** — hasilkan potongan (chunk) alih-alih satu array besar.
- **Transfer out-of-band** — kirim URL atau kunci penyimpanan melalui Netron;
  ambil/unggah byte melalui jalur HTTP terpisah.

## Ketepatan tipe round-trip {#round-trip-type-fidelity}

Codec umum mengkodekan `Date` sebagai epoch milidetik, `BigInt` sebagai digit
desimal, dan `Map` sebagai jumlah pasangan yang diikuti oleh kunci dan nilai yang dikodekan.
`undefined` memiliki ekstensinya sendiri. Field yang disetel ke `undefined` tetap ada
setelah decoding dan dapat dibedakan dari field yang hilang atau `null`.

Gunakan record polos untuk data aplikasi. Kelas kustom memerlukan codec
terdaftar untuk membuat ulang instans. Nilai fungsi dan graf siklik tidak dapat
ditransfer sebagai record biasa.

## Performa {#performance}

Ukur biaya encode dan decode pada permintaan dan respons yang representatif.
Jika respons membawa field yang tidak digunakan, proyeksikan hasilnya sebelum mengkodekannya.
Untuk koleksi yang melebihi batas paket transport, kembalikan stream.
[Tolok ukur paket](../../utilities/msgpack.md#performance)

## Anti-pola {#anti-patterns}

- **Mengirim seluruh baris DB.** Pengambilan repositori mengembalikan baris dengan
  semua kolom; klien hanya membutuhkan tiga di antaranya. Proyeksikan ke bentuk
  yang lebih kecil di server.
- **ID string sebagai `BigInt`.** Pengkodean `BigInt` msgpack adalah
  konversi string dua arah. Jika nilainya muat dalam `Number`
  (dalam `Number.isSafeInteger`), gunakan `number`; jika berupa ID DB 64-bit, gunakan `string`.
- **Mengkodekan error sebagai objek polos.** Menghilangkan identitas kelas. Gunakan
  subkelas `TitanError`; codec framework akan mempertahankannya.
