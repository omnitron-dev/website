---
sidebar_position: 3
id: "id/titan/configuration/validation"
slug: "/id/docs/titan/configuration/validation"
title: "Validasi Konfigurasi"
description: "Konfigurasi tervalidasi skema — gagal saat boot, bukan pukul 3 pagi."
locale: "id"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Validasi Konfigurasi {#configuration-validation}

Skema bertipe untuk konfigurasi Anda adalah cara termudah meningkatkan keandalan sistem. Kesalahan konfigurasi langsung terdeteksi sebagai kegagalan saat startup, bukan crash saat runtime berjam-jam kemudian.

## Mendefinisikan skema {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) pada objek bersarang menghilangkan default di dalamnya"}

Di zod 4, `.default(v)` adalah default **output**: ketika kunci tidak ada, `v` dikembalikan apa adanya tanpa di-parse. Jadi `z.object({ tier: …default('memory') }).default({})` menghasilkan `{}` — default di dalamnya tidak pernah dijalankan, dan `config.cache.tier` bernilai `undefined` meskipun skema tampak menjamin nilainya ada. TypeScript menolaknya (nilai default harus memenuhi tipe output), dan penolakan ini sebaiknya tidak diabaikan dengan type cast.

`.prefault({})` adalah default **input**: nilainya di-parse, sehingga default di dalamnya ikut diterapkan dan Anda mendapatkan `{ tier: 'memory', ttlMs: 60000 }`. Menuliskan objek secara lengkap — `.default({ tier: 'memory', ttlMs: 60_000 })` — juga berfungsi, namun Anda harus menuliskan setiap nilai default dua kali.
:::

Hubungkan skema tersebut. **`validateOnStartup` wajib diisi** — opsi ini tidak memiliki nilai default, sehingga skema saja tidak akan di-parse oleh apa pun dan konfigurasi yang tidak valid akan dimuat tanpa peringatan:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Apa yang terjadi saat boot {#what-happens-at-boot}

1. Sumber-sumber konfigurasi dimuat dan digabungkan menjadi kandidat objek konfigurasi.
2. Ketika `validateOnStartup: true` dan `schema` sama-sama diatur, `ConfigService.onInit()` memvalidasi konfigurasi yang telah digabungkan terhadap skema tersebut (catatan: `ConfigValidatorService` menjalankan `schema.parse(config)` untuk memeriksa validitas lalu membuang salinan hasil parse tersebut — metode ini **tidak** membekukan `this.config` dan **tidak** menulis ulang nilai `.default()` / `.prefault({})` milik Zod ke dalam penyimpanan mentah `ConfigService`).
3. Jika berhasil: konfigurasi yang dimuat diekspos melalui `ConfigService` (gunakan `config.getTyped(AppConfigSchema)` atau `ConfigModule.forFeature(name, schema)` untuk memperoleh objek hasil parse Zod dengan nilai default skema yang sudah diterapkan).
4. Jika gagal: `ConfigService.onInit()` melempar `Errors.badRequest('Configuration validation failed', { errors })`, yang muncul sebagai `TitanError` dengan kode `BAD_REQUEST`. Tidak ada kelas `ConfigValidationError`.

Setiap field yang tidak valid disertakan di dalam `details.errors`, satu entri untuk setiap isu Zod:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` adalah path isu Zod yang digabungkan dengan `.`, sehingga field bersarang terbaca sebagai `database.url`. Manfaatkan ini untuk fail-fast di CI: konfigurasi yang gagal divalidasi secara lokal juga tidak akan lolos validasi di produksi.

Proses ini hanya berjalan apabila `validateOnStartup` dan `schema` sama-sama diatur, seperti contoh di atas.

## Nilai default {#defaults}

Nilai default pada tingkat skema (`z.number().default(60_000)`) berlaku saat membaca melalui `config.getTyped(schema, path?)` atau `ConfigModule.forFeature(name, schema)` (validasi saat startup saja tidak menulis balik nilai default Zod ke pencarian mentah `config.get(...)` — berikan argumen fallback ke `config.get(path, fallback)` atau gunakan `ConfigModule.forRoot({ defaults })` untuk pencarian mentah). Ini adalah tempat yang tepat untuk "nilai default yang wajar untuk pengembangan":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Jangan menaruh nilai default produksi di sini — nilai tersebut harus berasal dari `production.yaml` agar eksplisit.

## Koersi {#coercion}

`@omnitron-dev/titan/validation` mengekspor ulang Zod standar (`export { z } from 'zod'`) tanpa pembungkus koersi kustom. Sebagai gantinya, `ConfigLoaderService.parseEnvValue()` melakukan pra-parsing string variabel lingkungan menjadi boolean (`true` / `false`), integer/float, `null`, serta array/objek JSON — sehingga field `z.number()` atau `z.boolean()` menerima nilai primitif hasil parse dari sumber `env`. Tanggal **tidak** di-parse secara otomatis oleh `parseEnvValue()` (nilainya tetap berupa string kecuali skema Anda menggunakan `z.coerce.date()`).

## Validasi per bagian {#per-section-validation}

Anda dapat memvalidasi sebagian konfigurasi saja tanpa memuat seluruh skema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` mem-parse nilai pada `path` (atau seluruh konfigurasi jika `path` tidak disertakan) dan melempar galat jika tidak cocok.

Berguna dalam modul dinamis yang opsinya merupakan sub-pohon dari konfigurasi global.

## Branded type untuk keamanan {#branded-types-for-safety}

Untuk nilai yang tidak boleh tertukar atau terkonversi secara tidak sengaja (misalnya URL dengan string biasa), gunakan `.brand` dari Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` dan `string` kini menjadi tipe yang berbeda; Anda tidak dapat meneruskan string biasa di tempat yang mengharapkan `DatabaseUrl`. Ini menangkap bug "lupa membaca kunci konfigurasi yang benar" pada level tipe.

## Anti-pola {#anti-patterns}

- **`z.unknown()` di mana-mana.** Menghilangkan tujuan utama validasi. Gunakan tipe yang spesifik; jika suatu nilai dapat memiliki beberapa bentuk, gunakan union.
- **Memvalidasi di dalam kode alih-alih di skema.** Pemeriksaan runtime di `onInit` wajar untuk invarian yang bergantung pada state (misalnya skema basis data sesuai dengan kode Anda), tetapi tidak untuk bentuk konfigurasi — itulah fungsi skema.
- **Opsional vs default untuk nilai produksi.** Gunakan nilai default untuk kemudahan pengembangan. Nilai produksi sebaiknya wajib diisi agar nilai yang hilang langsung menggagalkan proses boot.
