---
sidebar_position: 1
id: "id/titan/netron/services"
slug: "/id/docs/titan/netron/services"
title: "Layanan"
description: "@Service, @Public, deskriptor layanan, dan peer."
locale: "id"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# Layanan {#services}

Layanan Netron adalah kelas TypeScript yang diikat oleh framework ke
pengidentifikasi bernama dan berversi pada wire.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Pengidentifikasinya adalah `name@semver`. Keduanya bersama-sama membentuk
*identitas publik* layanan — apa yang diteruskan klien ke `queryInterface`.

Versi adalah bagian dari identitas, bukan detail implementasi.
`users@1.0.0` dan `users@2.0.0` adalah **layanan yang berbeda** yang dapat
berjalan berdampingan pada aplikasi yang sama, mengekspos signature metode
yang berbeda, serta dipanggil oleh klien yang mengunci ke salah satunya.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Ini adalah cara kanonis untuk melakukan pembuatan versi API. Klien mengunci
ke versi yang menjadi target penulisannya; server dapat menjalankan beberapa
versi secara berdampingan hingga klien bermigrasi.

## `@Public()` — eksposur opt-in {#public--opt-in-exposure}

Secara default, metode bersifat privat bagi proses. `@Public()` menandai
suatu metode agar dapat dipanggil melalui RPC.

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
yang tampak aman di dalam proses bisa berbahaya ketika diekspos (operasi
khusus internal, metode helper yang melewati validasi, rute yang sudah tidak
digunakan). `@Public()` mewajibkan keputusan eksplisit per metode.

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

(Refleksi mencatat *nama tipe* runtime, bukan skema lengkap — misalnya
`Promise`, `String`, `Object`. Argumen tipe generik dihapus saat kompilasi.)

Metadata inilah yang menjadi acuan resolusi `queryInterface<T>()`.
Generik `<T>` adalah antarmuka TypeScript Anda yang disediakan di sisi klien;
wire membawa metadata di atas.

Metadata deskriptor ditempelkan pada kelas oleh dekorator `@Service`
(melalui `reflect-metadata`) dan dibaca kembali saat layanan diekspos.
Peer lokal dapat dijangkau melalui instance `Netron` yang sedang berjalan:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Kontrak bertipe bersama — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Alih-alih mengulang nama string dan generik sisi klien di kedua ujung, definisikan
satu `ServiceDescriptor` bersama dalam paket kontrak menggunakan
`@omnitron-dev/netron-protocol` lalu teruskan ke `@Service(...)` di server
serta `client.service(...)` / `client.invoke(...)` pada klien browser dan React:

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
`requestId`, `peerId`, `transport`, dan konteks `auth` terverifikasi yang sedang
aktif tanpa perlu membuat dekorator parameter sendiri.

Konsol Omnitron mengekspos metadata yang sama melalui layanan operator.

## Memilih versi layanan {#selecting-a-service-version}

Transpor Netron HTTP dan persisten melakukan resolusi nama secara identik.
Publikasi tanpa versi yang persis seperti `orders` diprioritaskan di atas
`orders@2.0.0` ketika pemanggil meminta `orders`. Jika tidak ada publikasi
tanpa versi, permintaan tanpa kualifikasi memilih versi semantik valid tertinggi.
Permintaan eksplisit untuk `orders@1.0.0` mewajibkan publikasi yang persis
tersebut; tidak pernah melakukan fallback ke versi lain. Urutan pendaftaran
tidak mengubah keputusan ini. Menghapus satu publikasi tetap membiarkan versi
lainnya tersedia. Gunakan versi eksplisit ketika aplikasi bergantung pada
kontrak wire tertentu.

## Peer {#peers}

Model runtime Netron memiliki dua tipe peer:

- **`LocalPeer`** — merepresentasikan proses saat ini. Memiliki kumpulan
  layanan yang terdaftar. Satu per `Application`.
- **`RemotePeer`** — proxy ke proses lain. Pemanggilan pada proxy
  di-marshal sebagai paket RPC.

`LocalPeer` milik aplikasi dapat diakses melalui
`app.netron?.getLocalPeer()`. Anda jarang berinteraksi dengannya secara langsung —
framework menghubungkan layanan atas namanya.

`RemotePeer` adalah tampilan sisi klien. `netron.connect(address)`
mengembalikannya; Anda mendapatkan proxy bertipe melalui
`queryInterface<T>('name@version')` miliknya.

## Pemanggilan lokal vs jarak jauh — kode yang sama {#local-vs-remote-calls--the-same-code}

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

Framework mendeteksi bahwa `users` adalah provider lokal dan merutekan
pemanggilan secara langsung. Tanpa serialisasi, tanpa transpor, tanpa
middleware. Kode yang sama dari luar proses akan melewati wire.

Ini berarti **Anda menulis layanan dengan cara yang sama terlepas dari mana
layanan itu dipanggil**. Optimasi wire-vs-lokal bersifat transparan.

## Beberapa layanan per kelas? Tidak. {#multiple-services-per-class-no}

Satu kelas = satu layanan = satu pengidentifikasi. Jika sebuah kelas memiliki
metode yang termasuk dalam layanan berbeda, pisahkan menjadi dua kelas.

Hal ini disengaja. Menggabungkan metode yang tidak terkait ke dalam satu
layanan membuat kontrak wire menjadi kurang koheren dan mempersulit
pembuatan versi.

## Otorisasi tingkat layanan vs tingkat metode {#service-level-decorators}

`@Auth(...)` adalah **dekorator khusus tingkat metode** pada `v0.4.43` —
dekorator ini tidak dapat dikompilasi pada deklarasi kelas, dan otorizer metode
Netron tidak pernah membaca metadata `@Auth` tingkat kelas (atau
`AuthConfig.inherit` / `override`). Deklarasikan `@Auth(...)` (atau
`@Public({ auth: ... })`) pada setiap metode `@Public()` yang diekspos:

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

Untuk aturan default tingkat layanan di seluruh metode (dengan override per
metode opsional melalui `methodACL.__override`), daftarkan ACL layanan pada
`AuthorizationManager` dan aktifkan `authDefaultDeny: true` sehingga metode mana
pun yang tidak memiliki kebijakan eksplisit atau ACL akan ditolak secara default
(fail closed). Lihat
[Autentikasi](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache`, dan opsi `@Public` juga hanya berlaku di tingkat metode
> (dan perhatikan bahwa `@RateLimit` / `@Cache` dari `@omnitron-dev/titan/decorators`
> hanya menyimpan metadata — lihat [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Anti-pola {#anti-patterns}

- **State layanan yang dapat diubah (mutable).** Layanan singleton dibagikan
  di seluruh pemanggilan. State yang disimpan di `this` adalah state bersama,
  dengan segala risiko konkurensi yang menyertainya. Pertahankan state instance
  layanan hanya untuk referensi (database, cache, konfigurasi); state per
  pemanggilan semestinya berada di variabel lokal metode atau konteks dengan
  cakupan `Request`.
- **Mendekorasi metode privat dengan `@Public`.** Metode privat tidak dimaksudkan
  untuk dipanggil dari luar. Jika Anda membutuhkan metode publik, ubah namanya
  dan jadikan bagian dari kontrak.
- **Mencampur identitas layanan dalam satu kelas.** "UsersService" dan
  "AdminService" sebaiknya menjadi dua kelas terpisah, meskipun keduanya berbagi
  helper. Kontrak wire berlaku per kelas.
- **Melewatkan versi.** `@Service('users')` membiarkan versi **kosong**
  (nama terkualifikasinya hanyalah `users`, bukan `users@1.0.0`). Itu merupakan
  identitas yang valid, tetapi klien kemudian melakukan resolusi `'users'` tanpa
  penguncian versi. Selalu tulis versi secara eksplisit.
