---
sidebar_position: 3
id: "id/titan/configuration/validation"
slug: "/id/docs/titan/configuration/validation"
title: "Validasi Konfigurasi"
description: "Konfigurasi yang diperiksa skema — gagal saat boot, bukan pukul 3 pagi."
locale: "id"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Validasi Konfigurasi {#configuration-validation}

Skema bertipe untuk konfigurasi Anda adalah cara termurah untuk mendapatkan keandalan. Kesalahan konfigurasi menjadi kegagalan saat startup, bukan crash saat runtime beberapa jam kemudian.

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

:::warning{title=".default({}) pada objek bersarang menghilangkan default bagian dalam"}

Di zod 4, `.default(v)` adalah default **output**: ketika kunci tidak ada, `v` dikembalikan apa adanya tanpa di-parse. Jadi `z.object({ tier: …default('memory') }).default({})` menghasilkan `{}` — default bagian dalam tidak pernah dijalankan, dan `config.cache.tier` bernilai `undefined` meskipun skema terlihat seolah-olah tidak mungkin demikian. TypeScript menolaknya (nilai default harus memenuhi tipe output), yang sebaiknya tidak Anda paksakan dengan type cast.

`.prefault({})` adalah default **input**: nilainya di-parse, sehingga default bagian dalam berlaku dan Anda mendapatkan `{ tier: 'memory', ttlMs: 60000 }`. Menuliskan objek secara lengkap — `.default({ tier: 'memory', ttlMs: 60_000 })` — juga berfungsi, dengan konsekuensi harus menuliskan setiap nilai default dua kali.
:::

Hubungkan skema tersebut. **`validateOnStartup` wajib diisi** — properti ini tidak memiliki nilai default, jadi skema saja tidak akan di-parse oleh apa pun dan konfigurasi yang tidak valid akan dimuat secara diam-diam:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Apa yang terjadi saat boot {#what-happens-at-boot}

1. Sumber dimuat dan digabungkan menjadi kandidat objek konfigurasi.
2. Kandidat di-parse terhadap skema.
3. Jika berhasil: hasil bertipe dibekukan dan diekspos melalui `ConfigService`.
4. Jika gagal: `ConfigService.initialize()` melempar `Errors.badRequest('Configuration validation failed', { errors })`, yang muncul sebagai `TitanError` dengan kode `BAD_REQUEST`. Tidak ada kelas `ConfigValidationError`.

Setiap field yang tidak valid dibawa dalam `details.errors`, satu entri per masalah Zod:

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

`path` adalah jalur masalah Zod yang digabungkan dengan `.`, sehingga field bersarang terbaca sebagai `database.url`. Gunakan ini untuk gagal lebih awal di CI: konfigurasi yang tidak lolos validasi secara lokal tidak akan lolos validasi di produksi juga.

Ini hanya berjalan ketika `validateOnStartup` dan `schema` keduanya diatur, seperti di atas.

## Nilai default {#defaults}

Default tingkat skema (`z.number().default(60_000)`) berlaku ketika tidak ada sumber yang menyediakan nilainya. Ini adalah tempat yang tepat untuk "default yang masuk akal untuk pengembangan":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Jangan menaruh default produksi di sini — nilai tersebut harus berasal dari `production.yaml` agar eksplisit.

## Koersi {#coercion}

`@omnitron-dev/titan/validation` mengekspos Zod dengan koersi diaktifkan untuk sumber variabel lingkungan. Field `z.number()` dapat membaca nilainya dari string `"3000"` dan melakukan koersi. Hal yang sama berlaku untuk boolean dan tanggal.

Untuk parsing yang lebih ketat (sumber harus menyediakan tipe yang tepat), gunakan `z.number().strict()` dan sejenisnya.

## Validasi per bagian {#per-section-validation}

Anda dapat memvalidasi hanya sebagian kecil dari konfigurasi tanpa memuat keseluruhan skema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` mem-parse nilai pada `path` (atau seluruh konfigurasi jika `path` dihilangkan) dan melempar error jika tidak sesuai.

Berguna dalam modul dinamis yang opsinya merupakan sub-pohon dari konfigurasi global.

## Branded type untuk keamanan {#branded-types-for-safety}

Untuk nilai yang tidak boleh saling tertukar secara tidak sengaja (misalnya URL vs string biasa), gunakan `.brand` dari Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` dan `string` kini menjadi tipe yang berbeda; Anda tidak dapat meneruskan string biasa di tempat yang mengharapkan `DatabaseUrl`. Ini menangkap bug "saya lupa membaca kunci konfigurasi yang benar" pada level tipe.

## Anti-pola {#anti-patterns}

- **`z.unknown()` di mana-mana.** Menghilangkan tujuan utamanya. Gunakan tipe yang spesifik; jika suatu nilai dapat berupa salah satu dari beberapa bentuk, gunakan union.
- **Memvalidasi di kode alih-alih di skema.** Pemeriksaan runtime di `onInit` wajar untuk invarian yang diturunkan dari state (skema database sesuai dengan kode saya), tetapi tidak untuk bentuk konfigurasi — untuk itulah skema dibuat.
- **Opsional vs default untuk nilai produksi.** Gunakan default untuk kemudahan pengembangan. Nilai produksi harus bersifat wajib sehingga nilai yang hilang menggagalkan proses boot.
