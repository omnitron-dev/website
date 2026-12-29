---
sidebar_position: 2
id: "id/titan/configuration/sources"
slug: "/id/docs/titan/configuration/sources"
title: "Sumber Konfigurasi"
description: "File, variabel lingkungan, argv, objek, remote — semua cara memasukkan konfigurasi."
locale: "id"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Sumber Konfigurasi {#configuration-sources}

Sebuah sumber menghasilkan objek konfigurasi parsial. Beberapa sumber akan digabungkan; hasil gabungannya itulah yang dilihat oleh aplikasi Anda.

Bentuk di bawah ini adalah union `ConfigSource` yang sebenarnya dari `@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Lima tipe sumber bawaan {#five-built-in-source-types}

### File — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Membaca sebuah file saat startup. Format dideteksi secara otomatis dari ekstensi jika `format` tidak ditentukan.

> Tipe `format` menerima `'toml' | 'ini'`, tetapi `ConfigLoaderService` saat ini hanya mengurai `json`, `yaml`, `env`, dan `properties` — meneruskan `toml`/`ini` akan melempar error saat waktu pemuatan. Gunakan salah satu format yang didukung hingga dukungan loader tersedia.

#### Apa yang dimaafkan oleh `optional` {#what-optional-forgives}

`optional: true` berarti file boleh TIDAK ADA. Ini tidak berarti file boleh SALAH.

Path yang tidak ditemukan akan mengembalikan `{}` dan proses boot berlanjut, yang merupakan tujuan dari opsi ini — seperti `config/local.yaml` yang diabaikan oleh git dan tidak dimiliki oleh sebagian besar mesin. Namun, file yang ADA tetapi tidak dapat digunakan — konten yang tidak dapat diurai, `format` yang tidak didukung, atau path yang tidak dapat dibaca — tetap akan melempar error, terlepas dari `optional` atau tidak.

Batasan tersebut ditarik di tempat yang sudah ditentukan oleh loader: pemeriksaan keberadaan file. Salah ketik pada file YAML opsional dulu dilewati begitu saja semudah file yang hilang, sehingga aplikasi melakukan boot dengan nilai default tanpa indikasi apa pun bahwa file yang diperintahkan untuk dibaca telah diabaikan. Itu adalah kegagalan yang paling tidak dapat ditoleransi oleh `optional`, karena operator yang menulis file tersebut meyakini bahwa file itu sedang berlaku.

Kedua kasus tersebut dibedakan di dalam kode — loader menandai error tersebut sebagai `malformed` — alih-alih mencocokkan teks pesan, sehingga perilaku ini tidak berubah meskipun redaksi pesannya berubah.

### Variabel lingkungan {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Variabel lingkungan yang cocok dengan `prefix` akan menjadi kunci konfigurasi. `APP_DATABASE__URL` menjadi `database.url` saat `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Membaca flag baris perintah.

### Objek inline {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Perhatikan `data` (bukan `value`). Sebuah objek literal; berguna untuk nilai default yang tidak memerlukan file tersendiri.

### Remote HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Mengambil konfigurasi satu kali per pemanggilan `load()` / `reload()` (fitur ini **tidak** melakukan polling secara berkala). `ConfigLoaderService.loadRemote()` secara default menggunakan `timeout: 5_000` ms dan `retry: 3` kali percobaan dengan exponential backoff 200 ms–2 dtk + jitter pada status `5xx`, `408`, `429`, `AbortError`, dan error jaringan sementara.

## Urutan sumber {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Sumber digabungkan sesuai urutan yang tercantum (deep merge — sumber yang lebih akhir menang untuk setiap leaf key):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Anda juga dapat menetapkan `priority` secara eksplisit pada `IConfigSource` dasar ketika urutan alami terasa kurang sesuai.

## Tata letak sumber konvensional {#conventional-source-layout}

Pola yang umum digunakan:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — di-commit ke git, berisi nilai default yang masuk akal.
- `local.yaml` — diabaikan oleh git, berisi override khusus pengembang.
- Variabel lingkungan `APP_*` — secret produksi, parameter infrastruktur dinamis.

File khusus lingkungan (`production.yaml`, dan sebagainya) dapat dimuat dengan menambahkan sumber ekstra yang nilai `path`-nya dihitung saat startup berdasarkan deteksi lingkungan aplikasi Anda.

## Sumber kustom {#custom-sources}

Sediakan loader Anda sendiri dengan memperluas `ConfigLoaderService` atau mengimplementasikan `IConfigSource` beserta shim registrasinya. Keduanya diekspor dari `@omnitron-dev/titan/module/config`.

## Anti-pola {#anti-patterns}

- **Secret di dalam file yang di-commit ke git.** `config/default.yaml` tidak boleh berisi secret produksi. Gunakan variabel lingkungan atau pengelola secret.
- **Path konfigurasi dinamis dari input pengguna.** Ini merupakan kerentanan config-injection. Gunakan hanya path statis atau nilai dari sumber tepercaya.
- **Konfigurasi monolitik yang besar.** `default.yaml` sepanjang 500 baris sulit dipahami. Pisahkan menjadi file per domain dan muat secara terpisah.
