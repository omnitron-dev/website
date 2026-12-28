---
sidebar_position: 2
id: "id/titan/decorators/lifecycle"
slug: "/id/docs/titan/decorators/lifecycle"
title: "Dekorator Siklus Hidup"
description: "PostConstruct, PreDestroy — dan kapan sebaiknya memilih antarmuka."
locale: "id"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Dekorator Siklus Hidup {#lifecycle-decorators}

Tugas siklus hidup dapat dideklarasikan dengan dua cara: mengimplementasikan
antarmuka `OnInit` / `OnDestroy` (diekspor dari `@omnitron-dev/titan` dan
`@omnitron-dev/titan/application`) serta `OnStart` / `OnStop` (diekspor dari
`@omnitron-dev/titan/application`, bukan entri root), atau mendekorasi
metode dengan `@PostConstruct` / `@PreDestroy`.

Framework memperlakukan keduanya secara identik. Pilih berdasarkan tujuan Anda.

## `@PostConstruct()` {#postconstruct}

Berjalan setelah kontainer membangun instance, pada fase `onInit` yang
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

Berjalan saat penutupan (shutdown), pada fase `onDestroy`. Setara dengan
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

Beberapa metode `@PreDestroy` pada satu kelas berjalan sesuai urutan
deklarasi. (Yang dibalik adalah urutan pelepasan *antar instance/modul* —
dependen dibongkar sebelum dependensinya — bukan beberapa metode
`@PreDestroy` di dalam satu kelas.)

## Kapan sebaiknya memilih bentuk antarmuka {#when-to-prefer-the-interface-form}

Bentuk antarmuka (`implements OnInit`) direkomendasikan untuk:

- **Tugas siklus hidup tujuan tunggal** — satu metode per fase, dengan
  tanda tangan (signature) yang ditegakkan oleh sistem tipe.
- **API publik** — kelas mendeklarasikan partisipasi siklus hidup dalam
  tanda tangan tipenya, sehingga jelas bagi pembaca.
- **Dukungan perkakas** — IDE dan framework dapat mendeteksi antarmuka
  dan menawarkan pelengkapan otomatis / perbaikan cepat yang lebih baik.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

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
  tanpa memaksa subkelas mengimplementasikan antarmuka.

## Pemetaan ke fase siklus hidup {#mapping-to-lifecycle-phases}

| Dekorator         | Antarmuka yang setara   | Fase        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Tidak ada dekorator yang setara untuk `onStart` / `onStop` karena
perbedaan antara `onInit`/`onStart` dan `onStop`/`onDestroy` penting
secara semantik — framework ingin Anda memilih berdasarkan fase, dan
antarmuka memaksa pilihan tersebut.

Untuk tugas `onStart` / `onStop`, implementasikan antarmukanya.

## Anti-pola {#anti-patterns}

- **Mencampur dekorator dan antarmuka pada kelas yang sama.** Untuk fase
  init keduanya *tidak* bersifat aditif: jika sebuah kelas memiliki metode
  `@PostConstruct` apa pun, kontainer akan menjalankan metode tersebut dan
  **melewati** `onInit()`. Jangan mengandalkan keduanya berjalan — pilih
  satu gaya per kelas.
- **Dekorator siklus hidup pada metode privat.** Cara ini memang berfungsi —
  tetapi tujuannya tidak jelas. Tugas siklus hidup adalah bagian dari kontrak
  publik kelas, meskipun metodenya bersifat privat.
- **Tugas siklus hidup dalam metode biasa.** Memanggil `await this.warmCache()`
  dari konstruktor atau dari `setImmediate` yang ditunda akan melewati
  jaminan pengurutan framework. Gunakan hook yang semestinya.
