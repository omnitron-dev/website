---
sidebar_position: 3
id: "id/titan/concepts/mental-model"
slug: "/id/docs/titan/concepts/mental-model"
title: "Model Mental"
description: "Cara memahami aplikasi Titan yang sedang berjalan."
locale: "id"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "017ad18cc1971322"
---

# Model Mental {#mental-model}

Gambaran tentang aplikasi Titan yang sedang berjalan, dari tiga sudut pandang:

## Sudut Pandang 1 — Dari luar proses {#viewpoint-1--from-outside-the-process}

Sebuah layanan Titan, jika dilihat dari jaringan, adalah **sekumpulan metode bernama di balik pengenal berversi**. Pengenalnya adalah `name@semver`, metodenya adalah apa pun yang ditandai `@Public`, dan format wire-nya adalah Netron — pilih transport Anda.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Klien tidak peduli container DI mana yang menginstansiasi layanan tersebut, modul mana yang mendeklarasikannya, atau fase siklus hidup mana yang sedang berjalan. Klien hanya peduli pada kontrak wire. **Kontrak wire adalah antarmuka TypeScript.**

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

Hal yang *tidak* terlihat dari isi metode — tetapi nyata adanya:

- Container menginstansiasi objek ini tepat satu kali (cakupan bawaan: Singleton) dan menggunakannya kembali untuk setiap pemanggilan.
- `this.logger` berasal dari `LoggerModule` (dan cakupannya dapat dibatasi melalui `logger.child({ service: 'orders' })` atau `@Logger('orders')`).
- Karena `@Contract(OrdersContract)` berada di atas `@Service`, Netron memvalidasi argumen `id` terhadap `IdSchema` *sebelum* isi metode dijalankan (melempar `TitanError` `400 INVALID_ARGUMENT` jika tidak cocok; untuk `@Validate` atau validasi `output` dengan `422 ValidationError`, bungkus dengan `ValidationMiddleware`).
- Jika Anda memasang `@omnitron-dev/titan/tracing` di middleware ingress Anda (`extractTraceparent` + `withTrace`), `currentTrace()` tetap terikat di seluruh cakupan asinkron (perlu dicatat bahwa Netron tidak mempropagasi header `traceparent` secara otomatis di `v0.4.49` — hubungkan header keluar secara eksplisit melalui `formatTraceparent`).
- Perilaku wire untuk galat bergantung pada transport:
  - Sebuah `TitanError` (termasuk subkelas seperti `NetronError`, `HttpError`, `ValidationError`) dikirim secara utuh beserta `code`, `httpStatus`, `message`, dan `details`-nya di semua transport.
  - `Error` / `TypeError` biasa yang dilempar melalui **HTTP** melewati `toTitanError` dan dikembalikan sebagai `500 INTERNAL_ERROR`. Melalui **transport biner** (WebSocket, TCP, Unix), serializer msgpack mengkodekan subkelas `Error` standar melalui ext `126`, mempertahankan identitas kelas dan pesan sambil menghapus jejak tumpukan (stack trace) secara bawaan (lihat [Serialisasi](../netron/serialization.md)).

  Hal ini berpengaruh pada apa yang Anda masukkan ke dalam pesan: pada transport biner **pesan dikirim apa adanya**, sehingga `throw new Error(\`bad password for ${user}\`)` akan mengirim string tersebut ke pemanggil. Lempar `TitanError` dengan pesan yang memang ditujukan untuk klien bagi kegagalan yang sudah diperkirakan, dan catat detail sensitif secara terpisah.

Anda menulis metode seolah-olah semua hal itu tidak ada. Framework yang menghubungkannya.

## Sudut Pandang 3 — Dari perspektif siklus hidup {#viewpoint-3--from-the-lifecycles-perspective}

Mesin status siklus hidup melihat aplikasi sebagai **sekumpulan provider yang terurut secara topologis**:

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

Framework menjamin:

- `onInit` milik sebuah provider hanya dipanggil setelah `onInit` milik setiap dependensinya selesai.
- Provider dihentikan (`onDestroy` / `dispose` / `@PreDestroy`) sebelum modul pemiliknya menjalankan `onStop` / `onDestroy` dalam urutan dependensi modul terbalik.
- Kegagalan selama `onInit` eager menolak `Application.create()`; kegagalan selama `onStart` modul membatalkan modul yang sudah dimulai melalui `onStop` dan membuang container.
- Kegagalan selama `onStop` / `onDestroy` (tanpa batas waktu) akan dicatat ke log dan pembersihan berlanjut untuk modul/provider yang tersisa.

Ini adalah jaminan yang sama seperti yang disediakan oleh framework DI modern (Spring, Guice, Dagger). Implementasi status siklus hidup tersedia di [repositori sumber](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/titan/src/application/_internal/lifecycle-state.ts). Berkas sumber tersebut bukan impor paket yang didukung; gunakan [API aplikasi dan siklus hidup](../../reference/api-index.mdx) publik.

## Tiga hal yang perlu diresapi {#three-things-to-internalise}

### 1. Container adalah segalanya {#1-the-container-is-the-world}

Saat Anda bertanya-tanya "dari mana X berasal?", jawabannya adalah "container menyelesaikannya dari provider yang dideklarasikan di suatu modul." Selalu begitu. Tidak ada variabel global. Tidak ada singleton yang disimpan di `Object` atau diimpor dari berkas `state.ts`. Jika Anda mendapati diri Anda menggunakan state tingkat modul, Anda sedang keluar dari model Titan.

### 2. Metode hanyalah metode biasa {#2-methods-are-just-methods}

Metode `@Public` tidak ada bedanya dengan metode privat, kecuali bahwa Netron dapat meneruskan pemanggilan ke sana. Anda dapat memanggil `this.findById(...)` dari dalam kelas yang sama; itu adalah pemanggilan metode biasa. Anda dapat memanggil `other.findById(...)` dari layanan lain dalam proses yang sama; itu adalah pemanggilan metode biasa. Hanya ketika pemanggilan melintasi wire barulah Netron terlibat — dan keterlibatan Netron tidak terlihat oleh isi metode.

Itulah sebabnya menguji layanan Titan itu mudah: instansiasi kelas dengan dependensi mock, lalu panggil metodenya secara langsung. Tidak perlu "klien uji" kecuali Anda sedang menguji lapisan wire itu sendiri.

### 3. Framework tidak menghalangi jalan {#3-the-framework-gets-out-of-the-way}

Setelah `Application` dimulai, framework hampir tidak melakukan apa pun selama permintaan berlangsung. Netron mendekode paket, mencari layanan di dalam map, memvalidasi parameter, memanggil metode, lalu mengkodekan hasilnya. Container tidak dihubungi pada setiap pemanggilan (layanan bersifat singleton secara bawaan; instansinya sudah ada di memori). Siklus hidup tidak dihubungi (ia sudah menyelesaikan `onStart` dan sedang menunggu `onStop`).

Anda menjalankan metode TypeScript pada proses Node.js. Framework hanyalah kerangka pendukung di sekitarnya, bukan interpreter per pemanggilan.

## Artinya bagi performa {#what-this-means-for-performance}

Jalur panas (hot path) dari sebuah layanan Titan adalah:

1. Transport menerima byte.
2. msgpack mendeserialisasi menjadi sebuah permintaan.
3. Pencarian deskriptor layanan (satu pencarian Map).
4. Validasi parameter (validator Zod yang sudah dikompilasi sebelumnya).
5. Pemanggilan metode.
6. Serialisasi hasil.
7. Transport mengirim byte.

Langkah 3–6 adalah kode framework. Kompleksitasnya O(1) per pemanggilan. Container DI tidak berada di jalur panas. Siklus hidup tidak berada di jalur panas. Event bus tidak berada di jalur panas.

Saat Anda menyetel Titan untuk throughput, Anda sedang menyetel isi metode Anda, skema validasi Anda, dan konfigurasi transport Anda. Framework itu sendiri hampir tidak terasa saat runtime.

Lihat [bootstrap aplikasi](../application/bootstrap.md) untuk urutan Titan membangun container dan memulai transport.
