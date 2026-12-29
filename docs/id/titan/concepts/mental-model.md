---
sidebar_position: 3
id: "id/titan/concepts/mental-model"
slug: "/id/docs/titan/concepts/mental-model"
title: "Model Mental"
description: "Cara memahami aplikasi Titan yang sedang berjalan."
locale: "id"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "84801fe5682c1f12"
---

# Model Mental {#mental-model}

Gambaran aplikasi Titan yang sedang berjalan, dari tiga sudut pandang:

## Sudut Pandang 1 — Dari luar proses {#viewpoint-1--from-outside-the-process}

Layanan Titan, jika dilihat dari jaringan, adalah **sekumpulan metode bernama
di balik pengidentifikasi berversi**. Pengidentifikasinya adalah `name@semver`,
metodenya adalah apa pun yang ditandai `@Public`, dan format wire-nya adalah
Netron — pilih transport Anda.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Klien tidak peduli container DI mana yang menginstansiasi layanan tersebut,
modul mana yang mendeklarasikannya, atau fase siklus hidup mana yang sedang berjalan.
Klien hanya peduli pada kontrak wire. **Kontrak wire adalah antarmuka TypeScript-nya.**

## Sudut Pandang 2 — Dari dalam metode layanan {#viewpoint-2--from-inside-a-service-method}

Di dalam isi metode, layanan Anda adalah kelas TypeScript biasa:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Hal-hal yang *tidak* terlihat dari isi metode — tetapi nyata adanya:

- Container menginstansiasi objek ini tepat satu kali (cakupan default:
  Singleton) dan menggunakannya kembali untuk setiap pemanggilan.
- `this.logger` terikat pada nama layanan, sehingga setiap baris log
  secara otomatis membawa `service: 'orders'`.
- Parameter `id` telah divalidasi terhadap `IdSchema` *sebelum*
  isi metode dijalankan.
- Konteks trace dilampirkan ke cakupan async saat ini; pemanggilan dari
  metode ini ke layanan lain akan menyebarkannya.
- Apa pun yang dilempar oleh metode ini akan sampai ke klien **sebagai kelasnya sendiri**.
  `TitanError` tiba sebagai `TitanError` dengan `code`, `message`,
  dan detailnya; `Error` biasa tiba sebagai `Error`, dan `TypeError`
  sebagai `TypeError` — serializer mendaftarkan error standar bersama
  `TitanError`, sehingga identitas kelas tetap bertahan melewati wire. Tidak ada
  kelas `NetronError` dan tidak ada pembungkus `InternalError`.

  Hal ini penting terkait apa yang Anda masukkan ke dalam pesan: **pesan tersebut melintasi
  wire apa adanya**, sehingga `throw new Error(\`bad password for ${user}\`)` mengirimkan
  string tersebut ke pemanggil. Stack trace adalah bagian yang dipangkas
  secara default (lihat [Serialisasi](../netron/serialization.md)); pesannya
  tidak. Lempar `TitanError` dengan pesan yang dirancang secara sengaja untuk
  apa pun yang boleh dilihat klien, dan catat detailnya di log secara terpisah.

Anda menulis metode seolah-olah semua hal ini tidak ada. Framework-lah
yang menghubungkannya.

## Sudut Pandang 3 — Dari perspektif siklus hidup {#viewpoint-3--from-the-lifecycles-perspective}

Mesin state siklus hidup melihat aplikasi sebagai **sekumpulan provider
yang diurutkan secara topologis**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Framework menjamin:

- `onInit` milik provider hanya dipanggil setelah `onInit` setiap dependensinya
  selesai.
- `onStop` milik provider dipanggil sebelum `onStop` milik dependensi mana pun.
- Kegagalan selama `onInit` membatalkan seluruh proses startup; provider yang
  terinisialisasi sebagian akan dipanggil `onStop`-nya saat pembersihan.
- Kegagalan selama `onStop` tidak membatalkan shutdown; kegagalan tersebut
  dicatat di log, lalu `onStop` provider berikutnya dijalankan.

Ini adalah jaminan yang sama seperti yang disediakan oleh framework DI modern (Spring, Guice, Dagger).
Implementasi state siklus hidup tersedia di
[repositori sumber](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/titan/src/application/_internal/lifecycle-state.ts).
+File sumber tersebut bukan impor paket yang didukung; gunakan
[API aplikasi dan siklus hidup](../../reference/api-index.mdx) publik.

## Tiga hal yang perlu diinternalisasi {#three-things-to-internalise}

### 1. Container adalah segalanya {#1-the-container-is-the-world}

Ketika Anda bertanya-tanya "dari mana X berasal?", jawabannya adalah "container
me-resolve-nya dari provider yang dideklarasikan di suatu modul." Selalu demikian.
Tidak ada variabel global. Tidak ada singleton yang disimpan di `Object` atau
diimpor dari file `state.ts`. Jika Anda merasa perlu menggunakan
state tingkat modul, berarti Anda keluar dari model Titan.

### 2. Metode hanyalah metode {#2-methods-are-just-methods}

Metode `@Public` tidak berbeda dari metode privat, kecuali bahwa
Netron dapat melakukan dispatch ke metode tersebut. Anda dapat memanggil `this.findById(...)` dari
dalam kelas yang sama; itu adalah pemanggilan metode biasa. Anda dapat memanggil
`other.findById(...)` dari layanan lain dalam proses yang sama; itu juga
pemanggilan metode biasa. Hanya ketika pemanggilan melintasi wire barulah Netron
terlibat — dan keterlibatan Netron tidak terlihat oleh isi metode.

Itulah sebabnya pengujian layanan Titan mudah: instansiasi kelas dengan
dependensi mock, lalu panggil metodenya secara langsung. Tidak diperlukan "klien pengujian",
kecuali jika Anda memang menguji lapisan wire itu sendiri.

### 3. Framework menyingkir dari jalur eksekusi {#3-the-framework-gets-out-of-the-way}

Setelah `Application` berjalan, framework hampir tidak melakukan apa pun
selama permintaan berlangsung. Netron men-decode paket, mencari layanan di dalam
map, memvalidasi parameter, memanggil metode, lalu men-encode hasilnya.
Container tidak dikonsultasikan pada setiap pemanggilan (layanan adalah singleton secara
default; instansnya sudah berada di memori). Siklus hidup juga tidak
dikonsultasikan (sudah menyelesaikan `onStart` dan sedang menunggu `onStop`).

Anda menjalankan metode TypeScript pada proses Node.js.
Framework hanyalah kerangka pendukung di sekitarnya, bukan interpreter per pemanggilan.

## Apa artinya bagi performa {#what-this-means-for-performance}

Hot path dari sebuah layanan Titan adalah:

1. Transport menerima byte.
2. msgpack melakukan deserialisasi menjadi permintaan.
3. Pencarian deskriptor layanan (satu kali pencarian Map).
4. Validasi parameter (validator Zod yang telah dikompilasi sebelumnya).
5. Pemanggilan metode.
6. Serialisasi hasil.
7. Transport mengirimkan byte.

Langkah 3–6 adalah kode framework. Semuanya memiliki kompleksitas O(1) per pemanggilan. Container DI
tidak berada di hot path. Siklus hidup tidak berada di hot path.
Event bus tidak berada di hot path.

Saat Anda mengoptimalkan Titan untuk throughput, yang Anda optimalkan adalah isi metode Anda,
skema validasi Anda, dan konfigurasi transport Anda.
Framework itu sendiri hampir tidak terlihat saat runtime.

Lihat [bootstrap aplikasi](../application/bootstrap.md) untuk mengetahui urutan Titan membangun container dan memulai transport.
