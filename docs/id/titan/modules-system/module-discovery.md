---
sidebar_position: 3
id: "id/titan/modules-system/module-discovery"
slug: "/id/docs/titan/modules-system/module-discovery"
title: "Penemuan Modul"
description: "Cara modul ditemukan, dimuat, dan diurutkan."
locale: "id"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Penemuan Modul {#module-discovery}

Penemuan modul bersifat **eksplisit**. Titan tidak memindai sistem berkas
untuk mencari modul saat boot. Setiap modul yang dimuat aplikasi dapat
dijangkau dari graf `imports` modul root.

## Penelusuran penemuan {#the-discovery-walk}

Saat `Application.create(RootModule)` dijalankan:

1. Modul root ditambahkan ke registri.
2. Setiap `import` dari modul root ditelusuri.
3. Untuk setiap modul yang diimpor, `import` miliknya ikut ditelusuri.
4. Penemuan berlanjut secara breadth-first hingga tidak ada modul baru yang muncul.
5. Setiap modul unik didaftarkan tepat satu kali.

Hasilnya adalah daftar modul yang terurut secara topologis. Provider
didaftarkan ke kontainer dalam urutan ini sehingga dependensi mendahului
dependennya.

## Mengapa hal ini eksplisit {#why-this-is-explicit}

Alternatifnya — pemindaian sistem berkas otomatis — memiliki tiga masalah
serius:

- **Kejutan tak terduga.** Menambahkan berkas di direktori yang salah akan
  memuat kode secara diam-diam. Mengganti nama berkas mengubah runtime
  dengan cara yang tidak ditampilkan oleh `git diff`.
- **Kerapuhan pengujian.** Pengujian yang memuat himpunan modul parsial
  menjadi berbeda dari produksi saat boot.
- **Startup lambat.** Penelusuran sistem berkas berskala buruk; impor
  eksplisit bersifat O(modul-yang-benar-benar-dimuat), bukan O(ukuran-repo).

Graf eksplisit hanya membutuhkan beberapa baris tambahan `imports: [...]`
sebagai ganti runtime yang benar-benar sesuai dengan kode Anda.

## Himpunan yang terdaftar {#the-registered-set}

Setelah penemuan, registri menyimpan:

| Properti                                       | Tipe                  |
| ---------------------------------------------- | --------------------- |
| Referensi kelas modul                          | `Function`            |
| Nama modul (default ke nama kelas)             | `string`              |
| Versi modul (opsional)                         | `string`              |
| Penanda statis atau dinamis                    | `boolean`             |
| Impor yang terselesaikan (setelah deduplikasi) | `IModule[]`           |
| Provider yang terselesaikan                    | `Provider[]`          |
| Ekspor yang terselesaikan                      | `Token[]`             |

Periksa melalui event `module:registered` atau secara terprogram melalui
`app.modules`.

## Mendeteksi siklus {#detecting-cycles}

Penelusuran penemuan mendeteksi siklus antarmodul. Sebuah siklus akan
melempar error saat boot beserta jalur siklus lengkapnya:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Siklus impor modul muncul sebagai `TitanError`. Siklus dependensi tingkat
provider di dalam kontainer DI merupakan `CircularDependencyError` terpisah
dari Nexus.)

Perbaikannya bersifat struktural — ekstrak bagian yang digunakan bersama ke
dalam modul ketiga, atau balik salah satu dependensinya (sering kali melalui
callback atau antarmuka).
Lihat [Dependensi Melingkar](../di/circular-dependencies.md).

## Pemuatan lambat {#lazy-loading}

Sebagian aplikasi ingin memuat modul sesuai permintaan (fitur admin yang
disertakan di produksi tetapi tidak boleh berjalan pada setiap boot, atau
integrasi opsional yang diaktifkan oleh feature flag).

Titan tidak memiliki pemuatan modul lambat bawaan saat runtime. Pola yang
disarankan adalah:

- **Impor kondisional.** Bangun array `imports` modul root secara kondisional
  saat boot:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Provider kondisional.** Di dalam modul, daftarkan provider hanya jika
  flag konfigurasi diaktifkan, menggunakan tipe `ConditionalProvider` dari
  Nexus:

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

  Field kondisionalnya adalah `condition` (sebuah predikat atas
  `ResolutionContext`) dan `fallback` (provider yang digunakan saat
  kondisi bernilai false). Helper `createConditionalProvider` dari
  `@omnitron-dev/titan/nexus` menghasilkan bentuk yang sama.

Hal ini diputuskan pada waktu `Application.create`. Pemuatan/pembongkaran
yang benar-benar dinamis saat runtime merupakan urusan multi-aplikasi; gunakan
orkestrator Omnitron untuk kebutuhan tersebut.

Lihat [injeksi dependensi](../di/overview.md) untuk pendaftaran dan resolusi provider.
