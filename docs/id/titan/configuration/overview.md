---
sidebar_position: 1
id: "id/titan/configuration/overview"
slug: "/id/docs/titan/configuration/overview"
title: "Konfigurasi"
description: "Konfigurasi berlapis, tervalidasi, dan mendukung hot-reload untuk aplikasi Titan."
locale: "id"
canonicalId: "titan/configuration/overview"
canonicalSha256: "05dead749f17bccd"
---

# Konfigurasi {#configuration}

`ConfigModule` adalah salah satu dari dua modul inti yang dimuat secara otomatis bersama setiap
aplikasi Titan (satu lagi adalah `LoggerModule`). Nonaktifkan dengan
`disableCoreModules: true` jika Anda perlu menyediakan modul Anda sendiri.

Ini adalah titik masuknya. Detail selengkapnya tersedia di:

- [Sumber](./sources.md) — file, env, argv, objek, jarak jauh.
- [Validasi](./validation.md) — konfigurasi yang diperiksa skemanya saat boot.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` dan callback `onChange`.

## Model mental {#the-mental-model}

Konfigurasi bersifat **berlapis**: beberapa sumber digabungkan menjadi satu
objek bertipe. Sumber yang lebih baru menimpa sumber yang lebih awal. Secara opsional
divalidasi terhadap skema Zod.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` juga menerima `defaults` (nilai bawaan inline ringkas),
`cache: { enabled, ttl }`, `global`, dan `environment`. Untuk penyiapan asinkron gunakan
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, dan
untuk sub-pohon fitur bertipe gunakan `ConfigModule.forFeature(name, schema)`.

## Membaca konfigurasi {#reading-config}

### Melalui `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` mengembalikan nilai pada jalur bertitik menggunakan
generik `<T>` yang diberikan pemanggil (nilai tersebut **tidak** diketik secara otomatis dari
skema Zod tingkat modul). Gunakan `getTyped<T>(schema, path?)` (atau
`ConfigModule.forFeature(name, schema)`) jika Anda menginginkan validasi Zod,
tipe kembalian yang disimpulkan, serta penerapan nilai `.default()` / `.prefault()` Zod.

### Melalui dekorator {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` dari `@omnitron-dev/titan/module/config` adalah ringkasan
dekorator parameter untuk `@Inject(CONFIG_SERVICE_TOKEN)` — dekorator ini menyuntikkan
**instans `ConfigService`**, bukan objek konfigurasi mentah. (Catatan:
`@omnitron-dev/titan/decorators` mengekspor dekorator `@InjectConfig(path)` terpisah
yang didukung oleh penyimpanan konfigurasi internal Nexus.)

:::warning{title="Dekorator konfigurasi khusus metadata di `v0.4.43`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults`, dan `@ConfigProvider` (dekorator metode) dari
`@omnitron-dev/titan/module/config` merupakan stub khusus metadata di `v0.4.43` dan
**tidak** terhubung ke `ConfigModule`, `ConfigService`, maupun Nexus DI (`@Config`
membaca `this.__configService`, yang tidak diatur oleh apa pun, sehingga selalu dievaluasi sebagai
`undefined`). Selalu suntikkan `ConfigService` melalui `@Inject(CONFIG_SERVICE_TOKEN)`
(atau `@InjectConfig()`) dan berlangganan perubahan dengan `config.onChange(...)`.
:::

## Mengapa memvalidasi saat boot {#why-validate-at-boot}

Skema bertipe untuk konfigurasi Anda berarti:

- **Kesalahan konfigurasi langsung gagal saat startup**, bukan pada pemanggilan pertama
  yang membutuhkan nilai yang salah tersebut.
- **Pembacaan sub-pohon bertipe** — `config.getTyped(CacheConfigSchema, 'cache')`
  dan `ConfigModule.forFeature('cache', CacheConfigSchema)` mengembalikan
  tipe Zod yang disimpulkan dengan nilai bawaan yang sudah diterapkan.
- **Dokumentasi berada di dalam skema** — pembaca mengetahui konfigurasi apa
  yang diterima aplikasi dengan membaca skema Zod.

## Kapan menggunakan pendekatan tertentu {#when-to-use-what}

| Pendekatan | Kapan |
| ---------- | ----- |
| `ConfigService.get(path, default?)` | Membaca kunci individual atau jalur kunci dinamis |
| `ConfigService.getTyped(schema, path?)` | Pembacaan sub-pohon bertipe dan tervalidasi dengan nilai bawaan Zod diterapkan |
| `ConfigModule.forFeature(name, schema)` | Menyediakan potongan konfigurasi fitur tervalidasi ke suatu modul |
| Konstanta waktu kompilasi | Nilai waktu kompilasi yang tidak berubah per env |

Untuk nilai yang berubah per lingkungan, **selalu** gunakan konfigurasi —
menulis `localhost:5432` secara langsung di dalam kode mengikat Anda pada satu deployment saja.

## Baca lebih lanjut {#read-on}

- [Sumber](./sources.md) — setiap jenis sumber dan apa yang diterimanya.
- [Validasi](./validation.md) — pola skema dan penanganan
  kesalahan.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` dan
  callback `ConfigService.onChange()`.
