---
sidebar_position: 3
id: "id/titan/configuration/validation"
slug: "/id/docs/titan/configuration/validation"
title: "Validasi Konfigurasi"
description: "Konfigurasi tervalidasi skema — gagal saat boot, bukan pukul 3 pagi."
locale: "id"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Validasi Konfigurasi {#configuration-validation}

Skema bertipe untuk konfigurasi Anda adalah peningkatan keandalan paling murah yang bisa Anda ambil. Kesalahan konfigurasi menjadi kegagalan saat startup, bukan crash saat runtime berjam-jam kemudian.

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

:::warning{title=".default({}) pada objek bersarang menghilangkan default bagian dalamnya"}

Di zod 4, `.default(v)` adalah default **output**: ketika kunci tidak ada, `v` dikembalikan apa adanya tanpa di-parse. Jadi `z.object({ tier: …default('memory') }).default({})` menghasilkan `{}` — default bagian dalamnya tidak pernah berjalan, dan `config.cache.tier` bernilai `undefined` padahal skemanya terbaca seolah-olah tidak mungkin demikian. TypeScript menolaknya (nilai default harus memenuhi tipe output), dan itu sebaiknya tidak dihindari dengan casting.

`.prefault({})` adalah default **input**: nilainya di-parse, sehingga default bagian dalamnya diterapkan dan Anda mendapatkan `{ tier: 'memory', ttlMs: 60000 }`. Menuliskan objeknya secara lengkap — `.default({ tier: 'memory', ttlMs: 60_000 })` — juga berfungsi, dengan konsekuensi harus menuliskan setiap default dua kali.
:::

Hubungkan ke konfigurasi Anda. **`validateOnStartup` bersifat wajib** — opsi ini tidak memiliki nilai default, sehingga skema saja tidak akan di-parse oleh apa pun dan konfigurasi yang tidak valid akan dimuat secara diam-diam:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Apa yang terjadi saat boot {#what-happens-at-boot}

1. Sumber-sumber dimuat dan digabungkan menjadi kandidat objek konfigurasi.
2. Ketika `validateOnStartup: true` dan `schema` keduanya ditetapkan, `ConfigService.onInit()` memvalidasi konfigurasi yang telah digabung terhadap skema (catatan: `ConfigValidatorService` menjalankan `schema.parse(config)` untuk memeriksa validitas dan membuang salinan hasil parse tersebut — ia **tidak** membekukan `this.config` dan **tidak** menulis kembali nilai Zod `.default()` / `.prefault({})` ke dalam penyimpanan `ConfigService` mentah).
3. Jika berhasil: konfigurasi yang dimuat diekspos melalui `ConfigService` (gunakan `config.getTyped(AppConfigSchema)` atau `ConfigModule.forFeature(name, schema)` untuk memperoleh objek hasil parse Zod dengan nilai default skema yang sudah diterapkan).
4. Jika gagal: `ConfigService.onInit()` melempar `Errors.badRequest('Configuration validation failed', { errors })`, yang muncul sebagai `TitanError` dengan kode `BAD_REQUEST`. Tidak ada kelas `ConfigValidationError`.

Setiap field yang tidak valid dibawa di dalam `details.errors`, satu entri untuk setiap masalah Zod:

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

`path` adalah jalur masalah Zod yang digabungkan dengan `.`, sehingga field bersarang terbaca sebagai `database.url`. Gunakan ini untuk fail fast di CI: konfigurasi yang tidak lolos validasi secara lokal tidak akan lolos validasi di produksi juga.

Ini hanya berjalan ketika `validateOnStartup` dan `schema` keduanya ditetapkan, seperti di atas.

## Nilai default {#defaults}

Nilai default tingkat skema (`z.number().default(60_000)`) berlaku saat membaca melalui `config.getTyped(schema, path?)` atau `ConfigModule.forFeature(name, schema)` (validasi saat startup saja tidak menulis kembali default Zod ke pencarian `config.get(...)` mentah — berikan argumen fallback ke `config.get(path, fallback)`, gunakan `ConfigModule.forRoot({ defaults })` saat `sources` dihilangkan, atau letakkan `{ type: 'object', data: { ... } }` sebagai entri pertama saat menentukan `sources` secara eksplisit). Ini adalah tempat yang tepat untuk "nilai default yang masuk akal untuk pengembangan":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Jangan meletakkan nilai default produksi di sini — nilai-nilai tersebut harus berasal dari `production.yaml` agar bersifat eksplisit.

## Koersi {#coercion}

`@omnitron-dev/titan/validation` mengekspor ulang Zod standar (`export { z } from 'zod'`) tanpa pembungkus koersi khusus. Sebagai gantinya, `ConfigLoaderService.parseEnvValue()` melakukan pra-parse string variabel lingkungan menjadi boolean (`true` / `false`), integer/float, `null`, serta array/objek JSON — sehingga field `z.number()` atau `z.boolean()` menerima nilai primitif hasil parse dari sumber `env`. Tanggal **tidak** di-parse secara otomatis oleh `parseEnvValue()` (tanggal tetap berupa string kecuali skema Anda menggunakan `z.coerce.date()`).

## Validasi per bagian {#per-section-validation}

Anda dapat memvalidasi sebagian konfigurasi saja tanpa memuat keseluruhan skema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` melakukan parse nilai pada `path` (atau keseluruhan konfigurasi jika `path` dihilangkan) dan melempar error jika tidak cocok.

Berguna dalam modul dinamis yang opsinya merupakan sub-pohon dari konfigurasi global.

## Branded type untuk keamanan {#branded-types-for-safety}

Untuk nilai yang tidak boleh saling tertukar secara tidak sengaja (misalnya URL vs string biasa), gunakan `.brand` milik Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` dan `string` kini menjadi tipe yang berbeda; Anda tidak dapat meneruskan string biasa di tempat yang mengharapkan `DatabaseUrl`. Ini menangkap bug "saya lupa membaca kunci konfigurasi yang tepat" di tingkat tipe.

## Anti-pola {#anti-patterns}

- **`z.unknown()` di mana-mana.** Menghilangkan tujuan utamanya. Gunakan tipe yang spesifik; jika suatu nilai dapat berupa salah satu dari beberapa bentuk, gunakan union.
- **Memvalidasi di dalam kode alih-alih di skema.** Pemeriksaan runtime di `onInit` cocok untuk invarian yang diturunkan dari state (misalnya skema basis data sesuai dengan kode saya), tetapi bukan untuk bentuk konfigurasi — itulah fungsi skema.
- **Opsional vs default untuk nilai produksi.** Gunakan nilai default untuk kenyamanan pengembangan. Nilai produksi harus bersifat wajib agar nilai yang hilang menggagalkan proses boot.
