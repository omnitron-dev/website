---
sidebar_position: 1
id: "id/titan/netron/services"
slug: "/id/docs/titan/netron/services"
title: "Layanan"
description: "@Service, @Public, deskriptor layanan, dan peer."
locale: "id"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# Layanan {#services}

Layanan Netron adalah kelas TypeScript yang diikat oleh kerangka kerja ke pengenal (identifier) bernamadan berversi pada lapisan jaringan (wire).

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Pengenalnya berformat `name@semver`. Keduanya bersama-sama membentuk *identitas publik* layanan — yaitu nilai yang diteruskan klien ke `queryInterface`.

Versi merupakan bagian dari identitas, bukan sekadar detail implementasi.
`users@1.0.0` dan `users@2.0.0` adalah **layanan yang berbeda** yang dapat
hidup berdampingan pada aplikasi yang sama, mengekspos signature metode yang berbeda, serta dapat
dipanggil oleh klien yang menyematkan (pin) ke salah satu versi tersebut.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Ini adalah cara kanonik untuk melakukan pembuatan versi API (API versioning). Klien menyematkan ke
versi yang menjadi target pengembangannya; server dapat menjalankan beberapa versi
secara berdampingan hingga klien bermigrasi.

## `@Public()` — eksposur opt-in {#public--opt-in-exposure}

Secara default, metode bersifat privat terhadap proses. `@Public()` menandai suatu metode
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

Ini merupakan titik friksi yang *disengaja*. Banyak kerangka kerja mengekspos setiap
metode publik secara otomatis; Netron tidak melakukannya. Alasannya: metode
yang tampak aman di dalam proses dapat menjadi berbahaya ketika diekspos
(operasi khusus internal, metode pembantu yang melewati validasi,
rute yang sudah usang). `@Public()` mewajibkan keputusan eksplisit untuk setiap
metode.

## Deskriptor layanan {#service-descriptors}

Saat Anda mendaftarkan kelas `@Service`, Netron mengekstrak *metadata
layanan* — sebuah rekaman yang dibangun dari tipe desain `reflect-metadata`:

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

(Refleksi mencatat *nama tipe* pada runtime, bukan skema lengkap — misalnya
`Promise`, `String`, `Object`. Argumen tipe generik akan terhapus.)

Metadata inilah yang menjadi acuan resolusi `queryInterface<T>()`. Tipe
generik `<T>` adalah antarmuka TypeScript Anda yang disediakan di sisi klien;
lapisan jaringan (wire) membawa metadata di atas.

Metadata deskriptor ditempelkan pada kelas oleh dekorator `@Service`
(melalui `reflect-metadata`) dan dibaca kembali ketika layanan
diekspos. Peer lokal dapat diakses melalui instance `Netron` yang sedang
berjalan:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Konsol Omnitron mengekspos metadata yang sama melalui layanan
operator.

## Memilih versi layanan {#selecting-a-service-version}

Transpor Netron HTTP maupun persisten menyelesaikan nama secara identik. Publikasi
tanpa versi yang persis seperti `orders` lebih diprioritaskan daripada `orders@2.0.0`
ketika pemanggil meminta `orders`. Jika tidak ada publikasi tanpa versi,
permintaan tanpa kualifikasi versi akan memilih versi semantik valid yang tertinggi. Permintaan eksplisit
untuk `orders@1.0.0` mewajibkan publikasi persis tersebut; permintaan tidak akan pernah beralih (fallback)
ke versi lain. Urutan pendaftaran tidak mengubah keputusan ini.
Menghapus satu publikasi akan membiarkan versi lainnya tetap tersedia. Gunakan versi eksplisit
ketika aplikasi bergantung pada kontrak jaringan tertentu.

## Peer {#peers}

Model runtime Netron memiliki dua jenis peer:

- **`LocalPeer`** — merepresentasikan proses saat ini. Memiliki kumpulan
  layanan yang terdaftar. Satu per `Application`.
- **`RemotePeer`** — proksi menuju proses lain. Pemanggilan pada proksi
  akan di-marshal sebagai paket RPC.

`LocalPeer` milik aplikasi dapat diakses melalui
`app.netron?.getLocalPeer()`. Anda jarang berinteraksi dengannya secara langsung —
kerangka kerja menghubungkan layanan atas namanya.

`RemotePeer` adalah tampilan di sisi klien. `netron.connect(address)`
mengembalikannya; Anda memperoleh proksi bertipe melalui metode
`queryInterface<T>('name@version')`.

## Panggilan lokal vs jarak jauh — kode yang sama {#local-vs-remote-calls--the-same-code}

Layanan dalam proses yang sama dapat dipanggil layaknya metode biasa —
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

Kerangka kerja mendeteksi bahwa `users` adalah penyedia lokal dan mengarahkan
panggilan secara langsung. Tanpa serialisasi, tanpa transpor, tanpa middleware. Kode
yang sama dari luar proses akan melewati jaringan (wire).

Ini berarti **Anda menulis layanan dengan cara yang sama terlepas dari mana layanan tersebut
dipanggil**. Optimasi antara wire vs lokal bersifat transparan.

## Beberapa layanan per kelas? Tidak. {#multiple-services-per-class-no}

Satu kelas = satu layanan = satu pengenal. Jika sebuah kelas memiliki metode yang
termasuk dalam layanan berbeda, pisahkan menjadi dua kelas.

Hal ini disengaja. Menggabungkan metode yang tidak berkaitan ke dalam satu layanan membuat
kontrak jaringan kurang koheren dan mempersulit pengelolaan versi.

## Dekorator tingkat layanan {#service-level-decorators}

Selain dekorator tingkat metode, Anda dapat menerapkan `@Auth` pada
tingkat **kelas** — dekorator tersebut kemudian mencakup setiap metode `@Public` di dalam kelas:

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

`@Auth` tingkat metode **menimpa (override)** konfigurasi tingkat kelas untuk metode
tersebut (gunakan flag `inherit` / `override` pada `AuthConfig` untuk
kontrol yang lebih terperinci). Untuk mengizinkan akses anonim pada satu metode, deklarasikan
`@Auth({ allowAnonymous: true })`.

> `@Auth` adalah satu-satunya dekorator yang bergabung dengan cara ini pada tingkat
> kelas. `@RateLimit`, `@Cache`, dan opsi lain dari `@Public` hanya berlaku
> pada tingkat metode.

## Anti-pola {#anti-patterns}

- **State layanan yang dapat diubah (mutable).** Layanan singleton dibagikan antar
  panggilan. State yang disimpan di `this` adalah state bersama, beserta seluruh
  risiko konkurensi yang ditimbulkannya. Batasi state instance layanan hanya pada
  referensi (basis data, cache, konfigurasi); state per panggilan tempatkan
  di variabel lokal metode atau konteks dengan cakupan `Request`.
- **Mendekorasi metode privat dengan `@Public`.** Metode privat
  tidak dimaksudkan untuk dipanggil dari luar. Jika Anda memerlukan metode publik,
  ubah namanya dan jadikan bagian dari kontrak.
- **Mencampur identitas layanan dalam satu kelas.** "UsersService" dan
  "AdminService" harus berupa dua kelas terpisah, meskipun keduanya berbagi helper.
  Kontrak jaringan berlaku per kelas.
- **Melewatkan versi.** `@Service('users')` membiarkan versinya
  **kosong** (nama lengkapnya hanya `users`, bukan `users@1.0.0`).
  Itu memang identitas yang valid, tetapi klien akan menyelesaikan `'users'` tanpa
  penyematan versi. Selalu tuliskan versi secara eksplisit.
