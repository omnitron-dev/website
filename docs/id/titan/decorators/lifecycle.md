---
sidebar_position: 2
id: "id/titan/decorators/lifecycle"
slug: "/id/docs/titan/decorators/lifecycle"
title: "Dekorator Siklus Hidup"
description: "PostConstruct, PreDestroy — dan kapan sebaiknya memilih antarmuka."
locale: "id"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Dekorator Siklus Hidup {#lifecycle-decorators}

Pekerjaan siklus hidup dapat dideklarasikan dengan dua cara: mengimplementasikan antarmuka `OnInit` / `OnStart` / `OnStop` / `OnDestroy`, atau mendekorasi metode dengan `@PostConstruct` / `@PreDestroy`.

Framework memperlakukan keduanya secara identik. Pilih berdasarkan tujuan penggunaannya.

## `@PostConstruct()` {#postconstruct}

Berjalan setelah kontainer mengonstruksi instans, dalam fase `onInit` yang diurutkan berdasarkan dependensi. Setara dengan mengimplementasikan `OnInit.onInit()`.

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

Beberapa metode `@PostConstruct` pada satu kelas dijalankan sesuai urutan deklarasi.

## `@PreDestroy()` {#predestroy}

Berjalan saat shutdown, dalam fase `onDestroy`. Setara dengan mengimplementasikan `OnDestroy.onDestroy()`.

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

Beberapa metode `@PreDestroy` pada satu kelas dijalankan sesuai urutan deklarasi. (Urutan pembuangan *antar instans/modul* yang dibalik — dependen dibongkar sebelum dependensinya — bukan beberapa metode `@PreDestroy` dalam satu kelas yang sama.)

## Kapan sebaiknya memilih bentuk antarmuka {#when-to-prefer-the-interface-form}

Bentuk antarmuka (`implements OnInit`) direkomendasikan untuk:

- **Pekerjaan siklus hidup dengan satu tujuan** — satu metode per fase, dengan tanda tangan (signature) yang ditegakkan oleh sistem tipe.
- **API Publik** — kelas mendeklarasikan partisipasi siklus hidup dalam tanda tangan tipenya, sehingga eksplisit bagi pembaca.
- **Dukungan perkakas** — IDE dan framework dapat mendeteksi antarmuka tersebut dan menawarkan pelengkapan otomatis / perbaikan cepat yang lebih baik.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Kapan sebaiknya memilih dekorator {#when-to-prefer-decorators}

Bentuk dekorator berguna ketika:

- **Beberapa metode siklus hidup dari jenis yang sama** — Anda menginginkan dua hal terjadi pada `onInit`, yang dipisahkan agar lebih mudah dibaca:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Pola mixin** — kelas dasar menginginkan perilaku siklus hidup tanpa memaksa subkelas mengimplementasikan antarmuka.

## Pemetaan ke fase siklus hidup {#mapping-to-lifecycle-phases}

| Dekorator | Antarmuka yang setara | Fase |
| ----------------- | -------------------- | ----------- |
| `@PostConstruct` | `OnInit.onInit()` | `onInit` |
| — | `OnStart.onStart()` | `onStart` |
| — | `OnStop.onStop()` | `onStop` |
| `@PreDestroy` | `OnDestroy.onDestroy()` | `onDestroy` |

Tidak ada padanan dekorator untuk `onStart` / `onStop` karena perbedaan antara `onInit`/`onStart` dan `onStop`/`onDestroy` penting secara semantik — framework menginginkan Anda memilih berdasarkan fase, dan antarmuka memaksa pilihan tersebut.

Untuk pekerjaan `onStart` / `onStop`, implementasikan antarmukanya.

## Anti-pola {#anti-patterns}

- **Mencampur dekorator dan antarmuka pada kelas yang sama.** Untuk fase inisialisasi, keduanya *tidak* bersifat aditif: jika sebuah kelas memiliki metode `@PostConstruct`, kontainer akan menjalankan metode tersebut dan **melewatkan** `onInit()`. Jangan bergantung pada keduanya yang berjalan bersamaan — pilih satu gaya per kelas.
- **Dekorator siklus hidup pada metode privat.** Cara ini memang berfungsi — tetapi maksudnya menjadi tidak jelas. Pekerjaan siklus hidup adalah bagian dari kontrak publik kelas, meskipun metodenya bersifat privat.
- **Pekerjaan siklus hidup di dalam metode biasa.** Memanggil `await this.warmCache()` dari konstruktor atau dari `setImmediate` yang ditunda akan melewati jaminan pengurutan framework. Gunakan hook yang semestinya.
