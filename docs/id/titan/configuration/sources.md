---
sidebar_position: 2
id: "id/titan/configuration/sources"
slug: "/id/docs/titan/configuration/sources"
title: "Sumber Konfigurasi"
description: "File, variabel lingkungan, argv, objek, jarak jauh — setiap cara untuk memasukkan konfigurasi."
locale: "id"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Sumber Konfigurasi {#configuration-sources}

Sebuah sumber menghasilkan objek konfigurasi parsial. Beberapa sumber digabungkan;
gabungan tersebut adalah apa yang dilihat oleh aplikasi Anda.

Bentuk di bawah ini adalah union `ConfigSource` yang sebenarnya dari
`@omnitron-dev/titan/module/config`:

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

Membaca file saat startup. Format dideteksi secara otomatis dari ekstensi jika
`format` tidak ditentukan.

> Tipe `format` menerima `'toml' | 'ini'`, tetapi
> `ConfigLoaderService` saat ini hanya mem-parse `json`, `yaml`, `env`, dan
> `properties` — meneruskan `toml`/`ini` akan melemparkan error saat pemuatan. Gunakan salah satu
> format yang didukung hingga dukungan loader tersedia.

#### Apa yang ditoleransi oleh `optional` {#what-optional-forgives}

`optional: true` berarti file tersebut boleh TIDAK ADA. Ini tidak berarti file tersebut boleh
SALAH.

Path yang tidak ada mengembalikan `{}` dan proses boot berlanjut, yang merupakan tujuan dari
opsi ini — seperti `config/local.yaml` yang diabaikan oleh git dan tidak dimiliki oleh sebagian besar mesin. Namun,
file yang ADA tetapi tidak dapat digunakan — konten yang tidak dapat di-parse,
`format` yang tidak didukung, path yang tidak dapat dibaca — akan melemparkan error, terlepas dari ada tidaknya `optional`.

Batasnya ditarik di tempat yang sudah ditentukan oleh loader: pemeriksaan keberadaan. Kesalahan
ketik pada file YAML opsional dulunya dilewati begitu saja sama seperti file yang tidak ada,
sehingga aplikasi melakukan boot dengan nilai default tanpa indikasi apa pun bahwa file yang
diperintahkan untuk dibaca telah diabaikan. Itu adalah kegagalan yang paling tidak bisa ditoleransi oleh
`optional`, karena operator yang menulis file tersebut meyakini bahwa file itu sedang berlaku.

Kedua kasus tersebut dibedakan di dalam kode — loader menandai error tersebut sebagai `malformed`
— alih-alih dengan mencocokkan teks pesan, sehingga perilaku ini tidak berubah meskipun
redaksi pesannya berubah.

### Variabel lingkungan {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Variabel lingkungan yang cocok dengan `prefix` menjadi kunci konfigurasi. `APP_DATABASE__URL`
menjadi `database.url` ketika `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Membaca flag baris perintah (command-line).

### Objek inline {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Perhatikan `data` (bukan `value`). Objek literal; berguna untuk nilai default
yang tidak memerlukan file tersendiri.

### HTTP jarak jauh {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Mengambil konfigurasi dari sebuah URL. Pengambilan ulang berkala (periodic re-fetch) ditentukan oleh
implementasi; periksa kode sumber `ConfigLoaderService` untuk perilaku saat ini.

## Urutan sumber {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Sumber digabungkan sesuai urutan yang tercantum (deep merge — yang lebih akhir menang per
leaf key):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Anda juga dapat menetapkan `priority` secara eksplisit pada basis `IConfigSource`
ketika urutan alami terasa kurang praktis.

## Tata letak sumber konvensional {#conventional-source-layout}

Pola umum:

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

- `default.yaml` — dimasukkan ke dalam git, berisi nilai default yang masuk akal.
- `local.yaml` — diabaikan oleh git, berisi penimpaan (override) untuk developer.
- Variabel lingkungan `APP_*` — rahasia (secrets) produksi, parameter infrastruktur dinamis.

File khusus lingkungan (`production.yaml`, dll.) dapat dimuat
dengan menambahkan sumber ekstra yang `path`-nya dihitung saat startup dari
deteksi lingkungan aplikasi Anda.

## Sumber kustom {#custom-sources}

Sediakan loader Anda sendiri dengan memperluas (extend) `ConfigLoaderService` atau
mengimplementasikan `IConfigSource` ditambah shim registrasi. Antarmuka sumber
dan loader berada di
`@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Anti-pola {#anti-patterns}

- **Rahasia di dalam file yang di-commit ke git.** `config/default.yaml`
  tidak boleh berisi rahasia produksi. Gunakan variabel lingkungan atau pengelola
  rahasia (secret manager).
- **Path konfigurasi dinamis dari input pengguna.** Merupakan kerentanan
  injeksi konfigurasi (config-injection). Gunakan hanya path statis atau nilai dari sumber
  tepercaya.
- **Konfigurasi monolitik besar.** File `default.yaml` sepanjang 500 baris sulit
  dipahami. Pisahkan menjadi file per domain dan muat satu
  per satu.
