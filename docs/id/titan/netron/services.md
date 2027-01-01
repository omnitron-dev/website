---
sidebar_position: 1
id: "id/titan/netron/services"
slug: "/id/docs/titan/netron/services"
title: "Layanan"
description: "@Service, @Public, deskriptor layanan, dan peer."
locale: "id"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# Layanan {#services}

Layanan Netron adalah kelas TypeScript yang diikat oleh framework ke pengenal bernama dan berversi di tingkat wire.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Pengenalnya adalah `name@semver`. Bersama-sama keduanya membentuk
*identitas publik* layanan — yaitu nilai yang diteruskan klien ke `queryInterface`.

Versi adalah bagian dari identitas, bukan detail implementasi.
`users@1.0.0` dan `users@2.0.0` adalah **layanan yang berbeda** yang dapat
hidup berdampingan di aplikasi yang sama, mengekspos signature metode yang berbeda, dan
dipanggil oleh klien yang terikat pada salah satunya.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Ini adalah cara kanonis untuk melakukan pembuatan versi API. Klien mengikat ke
versi yang menjadi target penulisannya; server dapat menjalankan beberapa versi
secara berdampingan hingga klien bermigrasi.

## `@Public()` — eksposur opt-in {#public--opt-in-exposure}

Secara default, metode bersifat privat bagi proses. `@Public()` menandai suatu metode
agar dapat dipanggil melalui RPC.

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

Ini adalah titik friksi yang *disengaja*. Banyak framework mengekspos setiap
metode publik secara otomatis; Netron tidak demikian. Alasannya: metode
yang tampak aman di dalam proses bisa menjadi berbahaya saat diekspos
(operasi khusus internal, metode pembantu yang melewati validasi,
rute yang sudah usang). `@Public()` memerlukan keputusan eksplisit untuk setiap
metode.

## Deskriptor layanan {#service-descriptors}

Saat Anda mendaftarkan kelas `@Service`, Netron mengekstrak *metadata
layanan* — sebuah record yang dibangun dari design type `reflect-metadata`:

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

(Refleksi mencatat *nama tipe* saat runtime, bukan skema lengkap — misalnya
`Promise`, `String`, `Object`. Argumen tipe generik dihapus saat kompilasi.)

Metadata inilah yang digunakan oleh `queryInterface<T>()` untuk melakukan resolusi.
Generik `<T>` adalah antarmuka TypeScript Anda, yang disediakan di sisi klien;
wire membawa metadata di atas.

Metadata deskriptor ditempelkan pada kelas oleh dekorator `@Service`
(melalui `reflect-metadata`) dan dibaca kembali saat layanan
diekspos. Peer lokal dapat diakses melalui instans `Netron` yang sedang
berjalan:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Kontrak bertipe bersama — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Alih-alih mengulang nama string dan generik sisi klien di kedua ujung, definisikan
satu `ServiceDescriptor` bersama dalam paket kontrak menggunakan
`@omnitron-dev/netron-protocol`, lalu teruskan ke `@Service(...)` di server
serta `client.service(...)` / `client.invoke(...)` di klien browser dan React:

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

Di dalam handler `@Public()` mana pun, panggil `getCurrentInvocationContext()` dari
`@omnitron-dev/titan/netron` untuk memeriksa `serviceName`, `methodName`,
`requestId`, `peerId`, `transport`, dan konteks `auth` terverifikasi yang sedang aktif tanpa
membuat dekorator parameter baru.

Konsol Omnitron mengekspos metadata yang sama melalui layanan
operator.

## Memilih versi layanan {#selecting-a-service-version}

Transpor Netron HTTP dan persisten menyelesaikan nama secara identik. Publikasi
tanpa versi yang persis sama seperti `orders` lebih diprioritaskan daripada `orders@2.0.0`
ketika pemanggil meminta `orders`. Jika tidak ada publikasi tanpa versi, permintaan
tanpa kualifikasi versi akan memilih versi semantik valid tertinggi. Permintaan eksplisit
untuk `orders@1.0.0` mewajibkan publikasi persis tersebut; permintaan itu tidak pernah beralih
ke versi lain. Urutan pendaftaran tidak mengubah keputusan ini.
Menghapus satu publikasi akan membiarkan versi lainnya tetap tersedia. Gunakan versi
eksplisit ketika aplikasi bergantung pada kontrak wire tertentu.

## Peer {#peers}

Model runtime Netron memiliki dua jenis peer:

- **`LocalPeer`** — merepresentasikan proses saat ini. Memiliki himpunan
  layanan yang terdaftar. Satu per `Application`.
- **`RemotePeer`** — proxy menuju proses lain. Pemanggilan pada proxy
  dimarshaling sebagai paket RPC.

`LocalPeer` milik aplikasi dapat diakses melalui
`app.netron?.getLocalPeer()`. Anda jarang berinteraksi dengannya secara langsung —
framework menghubungkan layanan atas namanya.

`RemotePeer` adalah tampilan sisi klien. `netron.connect(address)`
mengembalikannya; Anda mendapatkan proxy bertipe melalui
`queryInterface<T>('name@version')`.

## Panggilan lokal vs jarak jauh — kode yang sama {#local-vs-remote-calls--the-same-code}

Layanan dalam proses yang sama dapat dipanggil seperti metode biasa —
tanpa melibatkan RPC:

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

Framework mendeteksi bahwa `users` adalah penyedia lokal dan mengarahkan
panggilan secara langsung. Tanpa serialisasi, tanpa transpor, tanpa middleware. Kode
yang sama dari luar proses akan melewati wire.

Artinya, **Anda menulis layanan dengan cara yang sama terlepas dari mana
layanan tersebut dipanggil**. Optimasi wire-vs-lokal bersifat tidak terlihat.

## Banyak layanan per kelas? Tidak. {#multiple-services-per-class-no}

Satu kelas = satu layanan = satu pengenal. Jika suatu kelas memiliki metode yang
termasuk dalam layanan berbeda, pisahkan menjadi dua kelas.

Hal ini disengaja. Menumpuk metode yang tidak terkait ke dalam satu layanan membuat
kontrak wire menjadi kurang koheren dan mempersulit pembuatan versi.

## Otorisasi tingkat layanan vs tingkat metode {#service-level-decorators}

`@Service` menemukan field instans `@Public()` dari metadata prototipe
(`netron:public-fields`) tanpa membuat instans kelas pada waktu impor, dan
subkelas mewarisi serta dapat menimpa metadata field tanpa memutasi kelas
induknya. Task wire inti Netron (`CORE_TASK_*`) didaftarkan dengan nama wire
eksplisit (`TaskManager.addTask(fn, wireName)`), sehingga minifikasi tidak pernah merusak perutean.

`@Auth(...)` adalah **dekorator tingkat metode saja** di `v0.4.46` — dekorator ini tidak
dapat dikompilasi pada deklarasi kelas, dan otorizer metode Netron tidak pernah membaca
metadata `@Auth` tingkat kelas (maupun `AuthConfig.inherit` / `override`). Deklarasikan
`@Auth(...)` (atau `@Public({ auth: ... })`) pada setiap metode `@Public()` yang diekspos:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Untuk aturan default di seluruh layanan pada setiap metode (dengan penimpaan per metode
opsional melalui `methodACL.__override`), daftarkan ACL layanan pada
`AuthorizationManager` dan aktifkan `authDefaultDeny: true` sehingga setiap metode yang tidak memiliki
kebijakan atau ACL eksplisit akan ditolak secara default (fail closed). Lihat
[Autentikasi](./authentication.md#class-level-vs-method-level).

> Opsi `@RateLimit`, `@Cache`, dan `@Public` juga hanya berlaku di tingkat metode
> (dan perlu dicatat bahwa `@RateLimit` / `@Cache` dari `@omnitron-dev/titan/decorators`
> hanya menyimpan metadata — lihat [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Anti-pola {#anti-patterns}

- **State layanan yang dapat dimutasi.** Layanan singleton dibagikan lintas
  panggilan. State yang disimpan di `this` adalah state bersama, dengan seluruh
  risiko konkurensi yang menyertainya. Batasi state instans layanan hanya pada
  referensi (database, cache, konfigurasi); state per panggilan ditempatkan
  pada variabel lokal metode atau konteks dengan cakupan `Request`.
- **Mendekorasi metode privat dengan `@Public`.** Metode privat
  tidak dimaksudkan untuk dipanggil dari luar. Jika Anda memerlukan metode publik,
  ubah namanya dan jadikan bagian dari kontrak.
- **Mencampur identitas layanan dalam satu kelas.** "UsersService" dan
  "AdminService" harus berupa dua kelas terpisah, meskipun keduanya berbagi helper.
  Kontrak wire berlaku per kelas.
- **Melewatkan versi.** `@Service('users')` membiarkan versi
  **kosong** (nama terkualifikasinya hanyalah `users`, bukan `users@1.0.0`).
  Itu adalah identitas yang valid, tetapi klien kemudian menyelesaikan `'users'` tanpa
  pengikatan versi. Selalu tulis versi secara eksplisit.
