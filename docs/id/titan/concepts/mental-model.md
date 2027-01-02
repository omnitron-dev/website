---
sidebar_position: 3
id: "id/titan/concepts/mental-model"
slug: "/id/docs/titan/concepts/mental-model"
title: "Model Mental"
description: "Pahami aplikasi Titan yang sedang berjalan dari tiga sudut pandang — kontrak wire Netron, internal layanan DI, dan siklus hidup modul."
locale: "id"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Model Mental {#mental-model}

Gambaran sebuah aplikasi Titan yang sedang berjalan, dari tiga sudut pandang:

## Sudut Pandang 1 — Dari luar proses {#viewpoint-1--from-outside-the-process}

Sebuah layanan Titan, jika dilihat dari jaringan, adalah **kumpulan metode bernama di balik pengenal berversi**. Pengenalnya adalah `name@semver`, metodenya adalah apa pun yang ditandai dengan `@Public`, dan format wire-nya adalah Netron — pilih sendiri transport Anda.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Klien tidak peduli kontainer DI mana yang menginstansiasi layanan tersebut, modul mana yang mendeklarasikannya, atau fase siklus hidup mana yang sedang berjalan. Klien hanya peduli pada kontrak wire-nya. **Kontrak wire adalah antarmuka TypeScript-nya.**

## Sudut Pandang 2 — Dari dalam metode layanan {#viewpoint-2--from-inside-a-service-method}

Di dalam isi metode, layanan Anda adalah kelas TypeScript biasa:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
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

Hal yang *tidak* terlihat dari isi metode — tetapi nyata ada:

- Kontainer menginstansiasi objek ini tepat satu kali (cakupan bawaan: Singleton) dan menggunakannya kembali untuk setiap pemanggilan.
- `this.logger` berasal dari `LoggerModule` (dan dapat diberi cakupan melalui `logger.child({ service: 'orders' })` atau `@Logger('orders')`).
- Karena `@Contract(OrdersContract)` berada di atas `@Service`, Netron memvalidasi argumen `id` terhadap `IdSchema` *sebelum* isi metode dijalankan (melempar `TitanError` `400 INVALID_ARGUMENT` jika tidak sesuai; untuk `@Validate` atau validasi `output` dengan `422 ValidationError`, bungkus dengan `ValidationMiddleware`).
- Jika Anda memasang `@omnitron-dev/titan/tracing` di middleware ingress Anda (`extractTraceparent` + `withTrace`), `currentTrace()` tetap terikat di seluruh cakupan asinkron (perhatikan bahwa Netron tidak mempropagasi header `traceparent` secara otomatis di `v0.4.51` — hubungkan header keluar secara eksplisit melalui `formatTraceparent`).
- Perilaku wire untuk error bergantung pada transport-nya:
  - `TitanError` (termasuk subkelas seperti `NetronError`, `HttpError`, `ValidationError`) dikirim secara utuh beserta `code`, `httpStatus`, `message`, dan `details`-nya di semua transport.
  - `Error` / `TypeError` biasa yang dilempar melalui **HTTP** akan melewati `toTitanError` dan dikembalikan sebagai `500 INTERNAL_ERROR`. Melalui **transport biner** (WebSocket, TCP, Unix), serializer msgpack mengodekan subkelas `Error` standar melalui ext `126`, mempertahankan identitas kelas dan pesannya sekaligus menghapus stack trace secara bawaan (lihat [Serialisasi](../netron/serialization.md)).

  Hal ini penting untuk apa yang Anda masukkan ke dalam pesan error: pada transport biner **pesan dikirim secara verbatim**, sehingga `throw new Error(\`bad password for ${user}\`)` akan mengirimkan string tersebut ke pemanggil. Lempar `TitanError` dengan pesan yang memang ditujukan untuk klien pada kegagalan yang terduga, dan catat detail sensitif secara terpisah.

Anda menulis metode seolah-olah semua itu tidak ada. Kerangka kerjalah yang menghubungkannya.

## Sudut Pandang 3 — Dari perspektif siklus hidup {#viewpoint-3--from-the-lifecycles-perspective}

Mesin status siklus hidup melihat aplikasi sebagai **kumpulan provider yang diurutkan secara topologis**:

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

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Kerangka kerja menjamin:

- `onInit` milik sebuah provider hanya dipanggil setelah `onInit` setiap dependensinya selesai diproses.
- Provider dihentikan (`onDestroy` / `dispose` / `@PreDestroy`) sebelum modul pemiliknya menjalankan `onStop` / `onDestroy` dalam urutan terbalik dependensi modul.
- Kegagalan selama `onInit` eager akan menolak `Application.create()`; kegagalan selama `onStart` modul akan melakukan rollback pada modul yang sudah dimulai melalui `onStop` dan membuang kontainer.
- Kegagalan selama `onStop` / `onDestroy` (tanpa timeout) dicatat ke log dan pembersihan tetap berlanjut untuk modul/provider yang tersisa.

Ini adalah jaminan yang sama seperti yang disediakan oleh kerangka kerja DI modern (Spring, Guice, Dagger). Implementasi status siklus hidup tersedia di [repositori sumber](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts). File sumber tersebut bukan impor paket yang didukung; gunakan [API aplikasi dan siklus hidup](../../reference/api-index.mdx) publik.

## Tiga hal yang perlu dihayati {#three-things-to-internalise}

### 1. Kontainer adalah segalanya {#1-the-container-is-the-world}

Saat Anda bertanya-tanya "dari mana X berasal?", jawabannya adalah "kontainer menyelesaikannya dari sebuah provider yang dideklarasikan di suatu modul." Selalu seperti itu. Tidak ada variabel global. Tidak ada singleton yang disimpan di `Object` atau diimpor dari file `state.ts`. Jika Anda merasa perlu menggunakan state tingkat modul, berarti Anda sedang melangkah keluar dari model Titan.

### 2. Metode hanyalah metode biasa {#2-methods-are-just-methods}

Metode `@Public` tidak ada bedanya dengan metode privat kecuali bahwa Netron dapat mendispatch ke sana. Anda dapat memanggil `this.findById(...)` dari dalam kelas yang sama; itu hanyalah pemanggilan metode biasa. Anda dapat memanggil `other.findById(...)` dari layanan lain di proses yang sama; itu juga pemanggilan metode biasa. Hanya ketika pemanggilan melintasi wire barulah Netron terlibat — dan keterlibatan Netron tidak terlihat oleh isi metode.

Inilah sebabnya pengujian layanan Titan menjadi mudah: instansiasi kelas dengan dependensi tiruan (mock), lalu panggil metodenya secara langsung. Tidak perlu "klien uji" kecuali jika Anda memang menguji lapisan wire itu sendiri.

### 3. Kerangka kerja tidak menghalangi {#3-the-framework-gets-out-of-the-way}

Begitu `Application` dimulai, kerangka kerja hampir tidak melakukan apa-apa selama permintaan berlangsung. Netron mendekode paket, mencari layanan di dalam map, memvalidasi parameter, memanggil metode, lalu mengodekan hasilnya. Kontainer tidak dimintai keterangan pada setiap pemanggilan (layanan bersifat singleton secara bawaan; instansinya sudah ada di memori). Siklus hidup juga tidak dilibatkan (ia sudah menyelesaikan `onStart` dan sedang menunggu `onStop`).

Anda menjalankan metode TypeScript pada proses Node.js. Kerangka kerja hanyalah perancah di sekitarnya, bukan interpreter per pemanggilan.

## Apa artinya ini bagi performa {#what-this-means-for-performance}

Jalur panas (hot path) dari layanan Titan adalah:

1. Transport menerima byte.
2. msgpack melakukan deserialisasi menjadi permintaan.
3. Pencarian deskriptor layanan (satu pencarian Map).
4. Validasi parameter (validator Zod yang telah dikompilasi sebelumnya).
5. Pemanggilan metode.
6. Serialisasi hasil.
7. Transport mengirimkan byte.

Langkah 3–6 adalah kode kerangka kerja. Semuanya bersifat O(1) per pemanggilan. Kontainer DI tidak berada di jalur panas. Siklus hidup tidak berada di jalur panas. Bus acara (event bus) juga tidak berada di jalur panas.

Saat Anda menyetel Titan untuk throughput, yang Anda setel adalah isi metode Anda, skema validasi Anda, dan konfigurasi transport Anda. Kerangka kerja itu sendiri hampir tidak terlihat saat runtime.

Lihat [bootstrap aplikasi](../application/bootstrap.md) untuk urutan bagaimana Titan membangun kontainer dan memulai transport.
