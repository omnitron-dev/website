---
sidebar_position: 1
id: "id/titan/configuration/overview"
slug: "/id/docs/titan/configuration/overview"
title: "Konfigurasi"
description: "Konfigurasi berlapis, tervalidasi, dan mendukung hot-reload untuk aplikasi Titan."
locale: "id"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Konfigurasi {#configuration}

`ConfigModule` adalah salah satu dari dua modul inti yang dimuat otomatis bersama setiap aplikasi Titan (yang lainnya adalah `LoggerModule`). Nonaktifkan dengan `disableCoreModules: true` jika Anda perlu menyediakan modul Anda sendiri.

Ini adalah titik masuknya. Detail tersedia di:

- [Sumber](./sources.md) — file, env, argv, objek, jarak jauh.
- [Validasi](./validation.md) — konfigurasi yang diperiksa skema saat boot.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` dan callback `onChange`.

## Model mental {#the-mental-model}

Konfigurasi bersifat **berlapis**: beberapa sumber digabungkan menjadi satu objek bertipe. Sumber yang lebih baru menimpa sumber sebelumnya. Secara opsional divalidasi terhadap skema Zod.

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
    // …
  }
}
```

`get<T>(path, default?)` mengembalikan nilai bertipe pada path bertitik. Nilai default dikembalikan jika kunci tidak ada.

### Melalui dekorator {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` menyuntikkan nilai tertentu. `@InjectConfig()` menyuntikkan objek konfigurasi lengkap.

Dekorator konfigurasi tambahan:

| Dekorator | Efek |
| -------------------------- | ------------------------------------------------------- |
| `@ConfigSchema(schema)` | Skema Zod tingkat kelas untuk subpohon konfigurasi kelas ini |
| `@Configuration(prefix?)` | Mengikat kelas ke prefiks konfigurasi (mengisi bidang secara otomatis) |
| `@ConfigWatch(path)` | Metode dijalankan saat path yang dipantau berubah |
| `@ConfigDefaults({...})` | Menyediakan nilai default di tingkat kelas |
| `@ConfigProvider(name)` | Menandai kelas sebagai penyedia konfigurasi kustom |

## Mengapa memvalidasi saat boot {#why-validate-at-boot}

Skema bertipe untuk konfigurasi Anda berarti:

- **Kesalahan konfigurasi menyebabkan crash saat startup**, bukan pada panggilan pertama yang membutuhkan nilai yang salah tersebut.
- **Keamanan tipe dalam kode** — `config.get('database.url')` mengembalikan tipe skema, bukan `string | undefined`.
- **Dokumentasi berada di dalam skema** — pembaca mengetahui konfigurasi apa yang diterima aplikasi dengan membaca skema Zod.

## Kapan menggunakan pendekatan yang mana {#when-to-use-what}

| Pendekatan | Kapan digunakan |
| ------------------------- | --------------------------------------------------- |
| `ConfigService.get(path)` | Membaca beberapa kunci yang tidak saling terkait; path kunci dinamis |
| `@Config(path, default?)` | Kelas membutuhkan satu atau dua nilai tertentu |
| `@Configuration(prefix)` | Kelas merupakan *tampilan bertipe* dari subpohon konfigurasi |
| Konstanta waktu kompilasi | Nilai waktu kompilasi yang tidak berubah per lingkungan |

Untuk nilai yang berubah per lingkungan, **selalu** gunakan konfigurasi — menempatkan `localhost:5432` secara hardcode dalam kode mengikat Anda pada satu deployment saja.

## Baca lebih lanjut {#read-on}

- [Sumber](./sources.md) — setiap jenis sumber dan apa yang diterimanya.
- [Validasi](./validation.md) — pola skema dan penanganan error.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` dan callback `ConfigService.onChange()`.
