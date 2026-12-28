---
sidebar_position: 1
id: "id/titan/netron/services"
slug: "/id/docs/titan/netron/services"
title: "Layanan"
description: "@Service, @Public, deskriptor layanan, dan peer."
locale: "id"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# Layanan {#services}

Layanan Netron adalah kelas TypeScript yang diikat oleh framework ke pengidentifikasi bernama dan berversi pada wire.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Pengidentifikasinya adalah `name@semver`. Keduanya membentuk *identitas publik* layanan — nilai yang dikirimkan klien ke `queryInterface`.

Versi merupakan bagian dari identitas, bukan detail implementasi. `users@1.0.0` dan `users@2.0.0` adalah **layanan yang berbeda** yang dapat berjalan bersamaan di aplikasi yang sama, mengekspos signature metode yang berbeda, serta dipanggil oleh klien yang terikat pada salah satu versi tersebut.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Ini adalah cara kanonis untuk melakukan pembuatan versi API. Klien terikat pada versi yang menjadi target penulisannya; server dapat menjalankan beberapa versi secara berdampingan hingga klien bermigrasi.

## `@Public()` — eksposur opt-in {#public--opt-in-exposure}

Secara default, metode bersifat privat bagi proses. `@Public()` menandai sebuah metode agar dapat dipanggil melalui RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Hal ini merupakan titik gesekan yang *disengaja*. Banyak framework mengekspos setiap metode publik secara otomatis; Netron tidak demikian. Alasannya: metode yang tampak aman di dalam proses dapat berbahaya jika diekspos (operasi khusus internal, metode helper yang melewati validasi, rute yang sudah usang). `@Public()` mewajibkan keputusan eksplisit untuk setiap metode.

## Deskriptor layanan {#service-descriptors}

Saat Anda mendaftarkan kelas `@Service`, Netron mengekstrak *metadata layanan* — catatan yang dibangun dari tipe desain `reflect-metadata`:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(Refleksi mencatat *nama tipe* saat runtime, bukan skema lengkap — misalnya `Promise`, `String`, `Object`. Argumen tipe generik dihapus.)

Metadata inilah yang diresolusi oleh `queryInterface<T>()`. Tipe generik `<T>` adalah antarmuka TypeScript Anda yang disediakan di sisi klien; wire membawa metadata di atas.

Metadata deskriptor disematkan pada kelas oleh dekorator `@Service` (melalui `reflect-metadata`) dan dibaca kembali saat layanan diekspos. Peer lokal dapat diakses melalui instans `Netron` yang sedang berjalan:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Kontrak bertipe bersama — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Alih-alih mengulang nama string dan generik sisi klien di kedua ujung, definisikan satu `ServiceDescriptor` bersama di dalam paket kontrak menggunakan `@omnitron-dev/netron-protocol`, lalu teruskan ke `@Service(...)` di server serta `client.service(...)` / `client.invoke(...)` pada klien browser dan React:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Di dalam handler `@Public()` mana pun, panggil `getCurrentInvocationContext()` dari `@omnitron-dev/titan/netron` untuk memeriksa `serviceName`, `methodName`, `requestId`, `peerId`, `transport`, dan konteks `auth` terverifikasi yang sedang aktif tanpa perlu membuat dekorator parameter sendiri.

Konsol Omnitron mengekspos metadata yang sama melalui layanan operator.

## Memilih versi layanan {#selecting-a-service-version}

Transport HTTP dan Netron persisten meresolusi nama secara identik. Publikasi persis tanpa versi seperti `orders` diprioritaskan di atas `orders@2.0.0` saat pemanggil meminta `orders`. Jika tidak ada publikasi tanpa versi, permintaan tanpa kualifikasi versi akan memilih versi semantik valid tertinggi. Permintaan eksplisit untuk `orders@1.0.0` mewajibkan publikasi persis tersebut; permintaan tidak akan pernah beralih (fallback) ke versi lain. Urutan pendaftaran tidak mengubah keputusan ini. Menghapus satu publikasi tetap membiarkan versi lainnya tersedia. Gunakan versi eksplisit apabila suatu aplikasi bergantung pada kontrak wire tertentu.

## Peer {#peers}

Model runtime Netron memiliki dua tipe peer:

- **`LocalPeer`** — merepresentasikan proses saat ini. Memiliki sekumpulan layanan terdaftar. Satu untuk setiap `Application`.
- **`RemotePeer`** — proxy ke proses lain. Pemanggilan pada proxy di-marshal sebagai paket RPC.

`LocalPeer` milik aplikasi dapat diakses melalui `app.netron?.getLocalPeer()`. Anda jarang berinteraksi dengannya secara langsung — framework merangkai layanan atas namanya.

`RemotePeer` adalah tampilan sisi klien. `netron.connect(address)` mengembalikannya; Anda mendapatkan proxy bertipe melalui `queryInterface<T>('name@version')`.

## Pemanggilan lokal vs jarak jauh — kode yang sama {#local-vs-remote-calls--the-same-code}

Layanan di dalam proses yang sama dapat dipanggil layaknya metode biasa — tanpa melibatkan RPC:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

Framework mendeteksi bahwa `users` adalah penyedia lokal dan mengarahkan pemanggilan secara langsung. Tanpa serialisasi, tanpa transport, dan tanpa middleware. Kode yang sama dari luar proses akan melewati wire.

Artinya, **Anda menulis layanan dengan cara yang sama terlepas dari mana layanan tersebut dipanggil**. Optimasi antara wire dan lokal berlangsung secara transparan.

## Beberapa layanan per kelas? Tidak. {#multiple-services-per-class-no}

Satu kelas = satu layanan = satu pengidentifikasi. Jika sebuah kelas memiliki metode yang termasuk dalam layanan berbeda, pisahkan menjadi dua kelas.

Hal ini disengaja. Menyatukan metode yang tidak saling berkaitan ke dalam satu layanan membuat kontrak wire kurang koheren dan mempersulit pembuatan versi.

## Dekorator tingkat layanan {#service-level-decorators}

Selain dekorator tingkat metode, Anda dapat menerapkan `@Auth` di tingkat **kelas** — dekorator ini kemudian mencakup setiap metode `@Public` pada kelas tersebut:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

`@Auth` tingkat metode **menimpa** konfigurasi tingkat kelas untuk metode tersebut (gunakan flag `inherit` / `override` pada `AuthConfig` untuk kontrol yang lebih rinci). Untuk mengizinkan akses anonim pada satu metode, deklarasikan `@Auth({ allowAnonymous: true })`.

> `@Auth` adalah satu-satunya dekorator yang digabungkan dengan cara ini di tingkat kelas. `@RateLimit`, `@Cache`, dan opsi lain dari `@Public` hanya berlaku di tingkat metode.

## Anti-pola {#anti-patterns}

- **State layanan yang dapat diubah (mutable).** Layanan singleton digunakan bersama di seluruh pemanggilan. State yang disimpan di dalam `this` adalah state bersama, beserta seluruh risiko konkurensi yang menyertainya. Batasi state instans layanan hanya untuk referensi (database, cache, konfigurasi); state per pemanggilan seharusnya berada di variabel lokal metode atau konteks dengan cakupan `Request`.
- **Mendekorasi metode privat dengan `@Public`.** Metode privat tidak dimaksudkan untuk dipanggil dari luar. Jika Anda memerlukan metode publik, ubah namanya dan jadikan bagian dari kontrak.
- **Mencampur identitas layanan dalam satu kelas.** "UsersService" dan "AdminService" sebaiknya dipisah menjadi dua kelas, meskipun keduanya berbagi helper. Kontrak wire bersifat per kelas.
- **Melewatkan versi.** `@Service('users')` membiarkan versi **kosong** (nama terkualifikasinya hanyalah `users`, bukan `users@1.0.0`). Itu memang identitas yang valid, tetapi klien kemudian meresolusi `'users'` tanpa pengikatan versi. Selalu tulis versi secara eksplisit.
