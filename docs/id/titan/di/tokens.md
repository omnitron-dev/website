---
sidebar_position: 4
id: "id/titan/di/tokens"
slug: "/id/docs/titan/di/tokens"
title: "Token"
description: "Kelas, simbol, multi-, lazy, async, opsional, konfigurasi, stream — keluarga token."
locale: "id"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Token {#tokens}

Token adalah kunci yang digunakan kontainer untuk mencari provider. Nexus
menyediakan beragam konstruktor token untuk berbagai kasus penggunaan.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Antarmuka token {#token-interface}

Setiap token mengimplementasikan:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Properti phantom `type?: T` membawa tipe nilai untuk pemeriksaan pada
waktu kompilasi; token dicocokkan berdasarkan kesetaraan referensi saat
runtime (identitas = simbol `id`).

## Jenis token {#token-kinds}

### Token kelas — kelas itu sendiri {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Saat Anda memiliki kelas konkret, kelas tersebut **adalah** tokennya. Ini
merupakan bentuk idiomatik untuk kelas layanan.

### Token simbol — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Nama tersebut berfungsi sebagai label debug **sekaligus** kunci registri:
`createToken` melakukan caching berdasarkan nama dalam registri global
proses, sehingga dua pemanggilan `createToken('Logger')` (tanpa metadata)
mengembalikan instans token yang **sama**. Token tetap dicocokkan berdasarkan
identitas `symbol` saat runtime — registri hanya menjamin bahwa identitas
tersebut dibagikan untuk nama tertentu.

Gunakan untuk: antarmuka, bundel konfigurasi, tipe pihak ketiga.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Gunakan untuk: registrasi plugin, rantai middleware, validator. Lihat
[Multi-injeksi](./multi-injection.md).

### Token opsional — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` membedakan token ini saat runtime.

### Token lazy — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Menandai token sebagai lazy (`isLazy: true`); pasangkan dengan
`container.resolveLazy(AUTH)` untuk menunda konstruksi hingga penggunaan
pertama. Berguna untuk memutus grafik impor sirkular. Lihat
[Dependensi Sirkular](./circular-dependencies.md).

### Token async — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Token konfigurasi — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Token bertipe khusus untuk bundel konfigurasi. Modul
`@omnitron-dev/titan/module/config` menggunakan token ini secara internal.

### Token stream — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Token untuk nilai streaming (async iterable). Digunakan dalam pola
lanjutan saat provider menghasilkan data secara terus-menerus.

### Token scoped — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Menanamkan scope default ke dalam token; provider yang didaftarkan
terhadapnya akan mewarisi scope tersebut kecuali ditimpa secara eksplisit.

## Helper kelas → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Berguna saat Anda perlu meneruskan token (log, pesan error) tanpa harus
menurunkannya kembali dari kelas.

## Menginjeksi token {#injecting-tokens}

Di dalam kelas, gunakan `@Inject(TOKEN)` untuk token non-kelas:

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

Token kelas tidak memerlukan `@Inject` — Titan menggunakan metadata
konstruktor yang dihasilkan TypeScript. Token berbasis simbol selalu
memerlukan `@Inject` karena TypeScript tidak dapat menghasilkannya.

## Keunikan token {#token-uniqueness}

Token dicocokkan berdasarkan identitas `symbol` saat runtime, dan
`createToken` mendukung identitas tersebut dengan registri global proses
berkunci nama: dua pemanggilan `createToken('Logger')` (tanpa metadata)
mengembalikan token yang **sama**. Memberikan metadata akan melewati
cache dan menghasilkan token baru yang tidak di-cache.

Untuk kejelasan, tetap deklarasikan token bersama satu kali di modul
bersama lalu impor di mana-mana, daripada mengandalkan registri berbasis
nama untuk menyelaraskan token yang dibuat secara terpisah.

## Konvensi penamaan token {#token-naming-conventions}

| Konvensi            | Contoh                              |
| ------------------- | ----------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`      |
| Nama deskriptif     | `'Logger'`, `'DatabasePool'`        |
| Akhiran `_TOKEN`    | `LOGGER_TOKEN` (modul ekosistem)    |
| Akhiran `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`   |

Modul ekosistem (`titan-cache`, `titan-redis`, dll.) menggunakan akhiran
`_TOKEN` secara konsisten untuk token yang diekspornya.

## Anti-pattern {#anti-patterns}

- **Token string.** Beberapa framework DI menerima `'logger'` sebagai
  token; Nexus tidak demikian. Gunakan `createToken` untuk identitas bertipe.
- **Token dideklarasikan di file implementasi.** Konsumen yang
  menginjeksi `LOGGER` seharusnya tidak perlu mengimpor implementasi hanya
  untuk mendapatkan token. Tempatkan token di file terpisah (atau barrel
  `*.tokens.ts`) yang juga diimpor oleh implementasi.
- **Membuat ulang token di lokasi konsumsi.** Meskipun `createToken`
  menyelaraskan nama polos melalui registri globalnya, menurunkan ulang
  token di setiap titik pemanggilan bersifat rapuh (salah ketik, atau
  argumen metadata apa pun, akan merusak identitas). Selalu impor instans
  token yang sama.
