---
sidebar_position: 1
id: "id/titan/best-practices/structuring-services"
slug: "/id/docs/titan/best-practices/structuring-services"
title: "Menstrukturkan Layanan"
description: "Cara menentukan ukuran, mengorganisasi, dan menyusun layanan seiring pertumbuhan basis kode."
locale: "id"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Menstrukturkan Layanan {#structuring-services}

Layanan adalah unit perilaku. Modul adalah unit komposisi. Jika ukurannya tepat, basis kode akan mudah diskalakan; jika salah, skalabilitasnya akan terhambat.

## Tentukan ukuran layanan berdasarkan bounded context-nya {#size-a-service-by-its-bounded-context}

Sebuah layanan harus dipetakan ke satu *bounded context* — satu area makna bisnis yang kohesif. Bukan satu tabel basis data, bukan satu endpoint HTTP, bukan satu layar. Melainkan satu bounded context.

| Ukuran yang buruk                           | Lebih baik                        |
| ------------------------------------------- | --------------------------------- |
| `UsersTableService` (satu tabel)            | `UsersService` (konsep pengguna)  |
| `LoginEndpointService` (satu rute)          | `AuthService` (autentikasi secara umum) |
| `OrderListPageService` (satu layar)         | `OrdersService` (pesanan secara umum) |

Layanan yang terlalu kecil akan membanjiri basis kode dengan boilerplate koordinasi. Layanan yang terlalu besar akan menjadi sulit untuk diuji dan direfaktor.

Aturan praktisnya: 5–15 metode `@Public` masih tergolong sehat. Jika melewati 20, mulailah memisahkannya.

## Pemanggilan lintas aplikasi {#calls-across-applications}

Di dalam satu proses, injeksikan layanan tersebut. Di lintas aplikasi Titan, ekspos layanan Netron yang memiliki versi dan panggil antarmuka bertipenya melalui klien Netron. Berikan kebijakan otorisasi pada metode layanan satu kali saja. Layanan tersebut mengevaluasi kebijakan yang sama untuk pemanggil dari browser, CLI, maupun layanan lain. Berikan akses sesuai dengan identitas terautentikasi milik masing-masing pemanggil.

Gunakan transpor Netron yang sesuai dengan koneksinya. Sebagai contoh, browser dapat menggunakan HTTP untuk permintaan dan WebSocket untuk langganan (*subscription*). Netron menangani handshake, pemanggilan metode, dan pembingkaian (*framing*) event pada koneksi tersebut. Saat mengintegrasikan penyedia yang memiliki protokol wire sendiri, simpan klien tersebut di dalam adaptor penyedia dan ekspos operasi aplikasi melalui Netron. [Transpor Netron](../netron/transports.md)

## Kelompokkan layanan ke dalam modul berdasarkan domain, bukan berdasarkan lapisan {#group-services-into-modules-by-domain-not-by-layer}

**Salah** — berdasarkan lapisan:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

"Modul controllers" tidak memiliki keterkaitan satu sama lain — modul ini menyatukan fitur-fitur yang tidak berhubungan hanya karena berbagi nama lapisan yang sama.

**Benar** — berdasarkan domain:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Sekarang `UsersModule` berdiri sendiri secara utuh. Merefaktornya tidak akan menyentuh kode yang tidak terkait.

## Jaga metode `@Public` tetap ringkas {#keep-public-methods-small}

Metode `@Public` adalah kontrak wire. Metode ini sebaiknya:

- Menerima input bertipe (yang divalidasi di batas aplikasi).
- Mendelegasikan pekerjaan ke helper privat.
- Mengembalikan output bertipe.

Sebagian besar logika harus berada di dalam metode privat atau di dalam helper yang diinjeksikan (repositori, validator, kalkulator). Metode `@Public` hanyalah sebuah cangkang.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

Membaca metode `@Public` akan memberikan gambaran kontrak wire serta alur tingkat tinggi kepada pembaca. Helper-lah yang mengisi detailnya.

## Hindari pemanggilan antar-layanan dalam proses yang sama bila memungkinkan {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Dua layanan dalam proses yang sama dapat saling memanggil secara langsung melalui DI. Hal ini tidak masalah — namun dapat menyembunyikan keterikatan (*coupling*). Dua pola yang lebih disarankan:

- **Repositori bersama.** Jika baik `UsersService` maupun `OrdersService` perlu mencari data pengguna, keduanya cukup menginjeksikan `UsersRepository`. Mereka tidak memerlukan `UsersService` itu sendiri.
- **Event domain.** Jika `OrdersService` perlu bereaksi terhadap perubahan pengguna, berlanggananlah ke `user.updated` alih-alih memanggil `UsersService` secara langsung.

Kedua pola ini mengurangi dependensi langsung antar-layanan dan mempermudah pemisahan ke proses terpisah di kemudian hari.

## Gunakan provider privat modul secara leluasa {#use-module-private-providers-liberally}

Provider yang ada di `providers` tetapi tidak ada di `exports` tidak akan terlihat oleh modul lain. Gunakan cara ini untuk:

- Repositori internal (`UsersRepository`).
- Validator (`UsersValidator`).
- Mapper (`UsersDtoMapper`).
- Helper yang digunakan oleh API publik tetapi tidak dibutuhkan oleh pihak lain.

Permukaan ekspor yang lebih kecil berarti keterikatan (*coupling*) yang lebih sedikit.

## Hindari pola "layanan mewarisi layanan" {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Ada dua masalah:

- **Keterikatan tersembunyi.** Perubahan pada `BaseService` memengaruhi setiap subkelas.
- **Kebingungan DI.** Apa yang diinjeksikan ke dalam `BaseService`? Hal yang sama atau hal yang berbeda untuk setiap subkelas?

Pilih komposisi: ekstrak logika bersama ke dalam layanan helper lalu injeksikan.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Anti-pola {#anti-patterns}

- **God services.** Satu `AppService` dengan 30 metode yang mencakup setiap domain. Selalu dapat dipecah.
- **Anemic services.** Layanan yang hanya berisi satu metode yang mendelegasikan ke satu pemanggilan repositori. Jadikan *inline*; layanan tersebut tidak memberikan nilai tambah.
- **Akses basis data langsung di metode `@Public`.** Mengikat kontrak wire dengan skema. Gunakan repositori (meskipun tipis).
- **State di dalam layanan singleton.** State instans dibagikan ke setiap pemanggilan. Pindahkan ke layanan dengan cakupan `Request` atau simpan di basis data.
