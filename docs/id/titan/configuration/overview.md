---
sidebar_position: 1
id: "id/titan/configuration/overview"
slug: "/id/docs/titan/configuration/overview"
title: "Konfigurasi"
description: "Konfigurasi berlapis, tervalidasi, dan mendukung hot-reload untuk aplikasi Titan."
locale: "id"
canonicalId: "titan/configuration/overview"
canonicalSha256: "3d681d94217b6f27"
---

# Konfigurasi {#configuration}

`ConfigModule` adalah salah satu layanan inti yang dimuat secara otomatis bersama setiap
aplikasi Titan (bersama `LoggerModule` dan singleton `Netron` `NETRON_TOKEN`).
Nonaktifkan dengan `disableCoreModules: true` jika Anda perlu menyediakan implementasi Anda sendiri.

Ini adalah titik masuknya. Detail selengkapnya tersedia di:

- [Sumber](./sources.md) — file, env, argv, objek, remote.
- [Validasi](./validation.md) — konfigurasi yang diperiksa skemanya saat boot.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` dan callback `onChange`.

## Model mental {#the-mental-model}

Konfigurasi bersifat **berlapis**: beberapa sumber digabungkan menjadi satu
objek bertipe. Sumber yang lebih baru menimpa sumber sebelumnya. Secara opsional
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

`ConfigModule.forRoot` juga menerima `defaults` (nilai default inline singkat),
`cache: { enabled, ttl }`, `global`, dan `environment`. Untuk penyiapan asinkron gunakan
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, dan
untuk subtree fitur bertipe gunakan `ConfigModule.forFeature(name, schema)`.

> **Tiga catatan penting `ConfigModule` di `v0.4.49`:**
> - `defaults` **diabaikan kapan pun `sources` juga disertakan** — jika Anda meneruskan
>   `sources`, tempatkan `{ type: 'object', data: defaults }` di urutan pertama dalam `sources`
>   sebagai gantinya.
> - `ConfigModule.forRootAsync({ imports })` **tidak** melampirkan `imports` ke
>   `DynamicModule` yang dikembalikan — impor modul yang dibutuhkan oleh `inject` secara langsung di
>   modul root atau modul fitur Anda.
> - `ConfigModule.forFeature(name, schema)` mendaftarkan provider factory asinkron
>   yang tervalidasi di bawah `createToken(\`Config:${name}\`)` (dari
>   `@omnitron-dev/titan/nexus`), jadi injeksikan token tersebut untuk menerima slice bertipe.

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

`get<T>(path, default?)` mengembalikan nilai pada path bertitik menggunakan
generik `<T>` yang disediakan pemanggil (nilai ini **tidak** otomatis diberi tipe dari
skema Zod tingkat modul). Gunakan `getTyped<T>(schema, path?)` (atau
`ConfigModule.forFeature(name, schema)`) saat Anda menginginkan validasi Zod,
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

`@InjectConfig()` dari `@omnitron-dev/titan/module/config` adalah singkatan dekorator
parameter untuk `@Inject(CONFIG_SERVICE_TOKEN)` — dekorator ini menginjeksikan
**instance `ConfigService`**, bukan objek konfigurasi mentah. (Catatan:
`@omnitron-dev/titan/decorators` mengekspor dekorator `@InjectConfig(path)` terpisah
yang didukung oleh penyimpanan konfigurasi internal Nexus.)

:::warning{title="Dekorator konfigurasi khusus metadata di `v0.4.49`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults`, dan `@ConfigProvider` (dekorator metode) dari
`@omnitron-dev/titan/module/config` adalah stub khusus metadata di `v0.4.49` dan
**tidak** terhubung ke `ConfigModule`, `ConfigService`, atau Nexus DI (`@Config`
membaca `this.__configService`, yang tidak diatur oleh apa pun, sehingga selalu bernilai
`undefined`). Selalu injeksikan `ConfigService` melalui `@Inject(CONFIG_SERVICE_TOKEN)`
(atau `@InjectConfig()`) dan berlangganan perubahan dengan `config.onChange(...)`.
:::

## Mengapa memvalidasi saat boot {#why-validate-at-boot}

Skema bertipe untuk konfigurasi Anda berarti:

- **Kesalahan konfigurasi langsung gagal saat startup**, bukan pada pemanggilan pertama
  yang membutuhkan nilai yang salah tersebut.
- **Pembacaan subtree bertipe** — `config.getTyped(CacheConfigSchema, 'cache')`
  dan `ConfigModule.forFeature('cache', CacheConfigSchema)` mengembalikan
  tipe Zod yang disimpulkan dengan nilai default yang sudah diterapkan.
- **Dokumentasi berada di dalam skema** — pembaca mengetahui konfigurasi apa yang
  diterima aplikasi dengan membaca skema Zod.

## Kapan menggunakan yang mana {#when-to-use-what}

| Pendekatan | Kapan digunakan |
| -------- | ---- |
| `ConfigService.get(path, default?)` | Membaca key individual atau path key dinamis |
| `ConfigService.getTyped(schema, path?)` | Pembacaan subtree tervalidasi dan bertipe dengan nilai default Zod yang diterapkan |
| `ConfigModule.forFeature(name, schema)` | Menyediakan slice konfigurasi fitur yang tervalidasi ke sebuah modul |
| Konstanta waktu kompilasi | Nilai waktu kompilasi yang tidak berubah per lingkungan |

Untuk nilai yang berubah per lingkungan, **selalu** gunakan konfigurasi —
menulis `localhost:5432` secara langsung (hardcode) di dalam kode mengunci Anda ke satu deployment saja.

## Baca lebih lanjut {#read-on}

- [Sumber](./sources.md) — setiap tipe sumber dan apa yang diterimanya.
- [Validasi](./validation.md) — pola skema dan penanganan
  error.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` dan
  callback `ConfigService.onChange()`.
