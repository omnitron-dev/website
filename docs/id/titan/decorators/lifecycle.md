---
sidebar_position: 2
id: "id/titan/decorators/lifecycle"
slug: "/id/docs/titan/decorators/lifecycle"
title: "Dekorator Siklus Hidup"
description: "PostConstruct, PreDestroy — dan kapan sebaiknya memilih antarmuka."
locale: "id"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Dekorator Siklus Hidup {#lifecycle-decorators}

Tugas siklus hidup dapat dideklarasikan dengan dua cara: mengimplementasikan
antarmuka `OnInit` / `OnDestroy` (diekspor dari `@omnitron-dev/titan` dan
`@omnitron-dev/titan/application`) serta `OnStart` / `OnStop` (diekspor dari
`@omnitron-dev/titan/application`, bukan dari entri root), atau
mendekorasi metode dengan `@PostConstruct` / `@PreDestroy`.

Kerangka kerja memperlakukan keduanya secara identik. Pilih sesuai maksud penggunaannya.

## `@PostConstruct()` {#postconstruct}

Berjalan setelah kontainer mengonstruksi instans, pada fase `onInit` yang
diurutkan berdasarkan dependensi. Setara dengan mengimplementasikan
`OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Beberapa metode `@PostConstruct` pada satu kelas berjalan sesuai urutan
deklarasi.

## `@PreDestroy()` {#predestroy}

Berjalan saat shutdown, pada fase `onDestroy`. Setara dengan
mengimplementasikan `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Beberapa metode `@PreDestroy` pada satu kelas berjalan sesuai urutan deklarasi.
(Urutan pembersihan *antar instans/modul*-lah yang dibalik —
dependen dibongkar sebelum dependensinya — bukan beberapa
metode `@PreDestroy` di dalam satu kelas yang sama.)

## Kapan sebaiknya memilih bentuk antarmuka {#when-to-prefer-the-interface-form}

Bentuk antarmuka (`implements OnInit`) direkomendasikan untuk:

- **Tugas siklus hidup tujuan tunggal** — satu metode per fase, dengan
  signature yang ditegakkan oleh sistem tipe.
- **API publik** — kelas mendeklarasikan partisipasi siklus hidup dalam
  signature tipenya, sehingga eksplisit bagi pembaca.
- **Dukungan perkakas** — IDE dan kerangka kerja dapat mendeteksi
  antarmuka tersebut serta menawarkan pelengkapan otomatis / perbaikan cepat yang lebih baik.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Provider tidak menjalankan `onStart` / `onStop`:** Nexus DI hanya memanggil
> `onInit()` / `initialize()` / `@PostConstruct` dan `dispose()` / `onDestroy()`
> / `@PreDestroy` pada provider `@Service` dan `@Injectable`. Letakkan `onStart` /
> `onStop` pada kelas `@Module` (`IModule`) atau daftarkan melalui
> `app.onStart()` / `app.onStop()`.

## Kapan sebaiknya memilih dekorator {#when-to-prefer-decorators}

Bentuk dekorator berguna ketika:

- **Beberapa metode siklus hidup dengan jenis yang sama** — Anda ingin dua
  hal terjadi pada `onInit`, dipisahkan demi keterbacaan:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Pola mixin** — kelas dasar menginginkan perilaku siklus hidup
  tanpa memaksa subkelas untuk mengimplementasikan sebuah antarmuka.

## Pemetaan ke fase siklus hidup {#mapping-to-lifecycle-phases}

| Dekorator         | Antarmuka yang setara | Pemilik | Fase |
| ----------------- | --------------------- | ------- | ---- |
| `@PostConstruct`  | `OnInit.onInit()`     | Provider (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Kelas `@Module` & `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Kelas `@Module` & `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Provider (`@Injectable` / `@Service`) | `onDestroy` |

Tidak ada dekorator yang setara untuk `onStart` / `onStop` karena hook tersebut
dimiliki oleh kelas `@Module` (`IModule`) dan `Application` (`app.onStart` /
`app.onStop`), bukan provider DI individual. Implementasikan `IModule` pada kelas
modul atau daftarkan hook `app.onStart()` / `app.onStop()`.

## Anti-pola {#anti-patterns}

- **Mencampur dekorator dan antarmuka pada kelas yang sama.** Untuk
  fase init, keduanya *tidak* bersifat aditif: jika sebuah kelas memiliki
  metode `@PostConstruct` apa pun, kontainer menjalankan metode tersebut dan **melewati**
  `onInit()`. Jangan mengandalkan keduanya terpanggil — pilih satu gaya per kelas.
- **Dekorator siklus hidup pada metode privat.** Cara ini memang berfungsi — tetapi
  maksudnya tidak jelas. Tugas siklus hidup adalah bagian dari kontrak publik
  kelas, meskipun metodenya bersifat privat.
- **Tugas siklus hidup di dalam metode biasa.** Memanggil `await
  this.warmCache()` dari konstruktor atau dari `setImmediate` yang ditunda
  melewati jaminan pengurutan kerangka kerja. Gunakan
  hook yang tepat.
