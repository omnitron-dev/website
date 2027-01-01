---
sidebar_position: 3
id: "id/titan/modules-system/module-discovery"
slug: "/id/docs/titan/modules-system/module-discovery"
title: "Penemuan Modul"
description: "Bagaimana modul ditemukan, dimuat, dan diurutkan."
locale: "id"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Penemuan Modul {#module-discovery}

Penemuan modul bersifat **eksplisit secara default** di `Application.create(...)`.
Setiap modul yang dimuat oleh aplikasi dapat dijangkau dari graf `imports`
modul root kecuali Anda memilih penemuan sistem file melalui
`autoDiscovery: true` / `scanPaths` atau `app.discoverModules()` (perhatikan bahwa
API sederhana `titan()` mengaktifkan `autoDiscovery: true` secara default).

## Penelusuran penemuan {#the-discovery-walk}

Saat `Application.create(RootModule)` dijalankan:

1. Modul root ditambahkan ke registri.
2. Setiap `import` dari modul root ditelusuri.
3. Untuk setiap modul yang diimpor, `import`-nya ikut ditelusuri.
4. Penemuan berlanjut secara breadth-first hingga tidak ada modul baru yang muncul.
5. Setiap modul unik didaftarkan tepat satu kali.

Hasilnya adalah daftar modul yang diurutkan secara topologis. Provider
didaftarkan ke container dalam urutan ini sehingga dependensi mendahului
pihak yang bergantung padanya.

## Mengapa bersifat eksplisit {#why-this-is-explicit}

Alternatifnya — pemindaian sistem file otomatis — memiliki tiga masalah
serius:

- **Kejutan.** Menambahkan file di direktori yang salah akan memuat kode
  secara diam-diam. Mengganti nama file mengubah runtime dengan cara yang tidak
  ditunjukkan oleh `git diff`.
- **Kerapuhan pengujian.** Pengujian yang memuat sebagian set modul akan berbeda
  dari produksi saat boot.
- **Startup lambat.** Penelusuran sistem file tidak berskala dengan baik; impor eksplisit
  bersifat O(modul-yang-benar-benar-dimuat), bukan O(ukuran-repo).

Graf eksplisit hanyalah beberapa baris tambahan `imports: [...]` sebagai
imbalan atas runtime yang persis sesuai dengan apa yang tertulis di kode Anda.

## Set yang terdaftar {#the-registered-set}

Setelah penemuan, registri menyimpan:

| Properti                                 | Tipe                  |
| ---------------------------------------- | --------------------- |
| Referensi kelas modul                    | `Function`            |
| Nama modul (default ke nama kelas)       | `string`              |
| Versi modul (opsional)                   | `string`              |
| Flag statis atau dinamis                 | `boolean`             |
| Impor yang terselesaikan (setelah dedup) | `IModule[]`           |
| Provider yang terselesaikan              | `Provider[]`          |
| Ekspor yang terselesaikan                | `Token[]`             |

Inspeksi melalui event `module:registered` atau secara terprogram melalui
`app.modules`.

## Mendeteksi siklus {#detecting-cycles}

Penelusuran penemuan mendeteksi siklus antarmodul. Sebuah siklus akan melempar error saat
boot beserta jalur siklus lengkapnya:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Siklus impor modul muncul sebagai `TitanError`. Siklus dependensi
tingkat provider di dalam DI container merupakan
`CircularDependencyError` terpisah dari Nexus.)

Perbaikannya bersifat struktural — ekstrak bagian yang digunakan bersama ke dalam modul ketiga,
atau balik salah satu dependensinya (sering kali melalui callback atau antarmuka).
Lihat [Dependensi Melingkar](../di/circular-dependencies.md).

## Pemuatan lambat {#lazy-loading}

Beberapa aplikasi ingin memuat modul sesuai permintaan (fitur admin yang
disertakan di produksi tetapi tidak seharusnya berjalan pada setiap boot, integrasi
opsional yang diaktifkan oleh feature flag).

Untuk pendaftaran modul dinamis setelah start, `Application` mengekspos
`app.registerDynamic(module)`. Untuk pemilihan saat waktu boot, pola yang disarankan
adalah:

- **Impor kondisional.** Bangun array `imports` modul root
  secara kondisional saat boot:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Provider kondisional.** Di dalam sebuah modul, daftarkan provider
  hanya jika flag konfigurasi ditetapkan, menggunakan tipe `ConditionalProvider`
  dari Nexus:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  Field kondisionalnya adalah `condition` (predikat terhadap
  `ResolutionContext`) dan `fallback` (provider yang digunakan saat
  kondisinya false). Helper `createConditionalProvider` dari
  `@omnitron-dev/titan/nexus` menghasilkan bentuk yang sama.

Hal-hal ini diputuskan pada waktu `Application.create`. Muat/bongkar yang benar-benar dinamis
saat runtime merupakan urusan multi-aplikasi; gunakan orkestrator Omnitron
untuk itu.

Lihat [injeksi dependensi](../di/overview.md) untuk pendaftaran dan resolusi provider.
