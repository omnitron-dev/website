---
sidebar_position: 4
id: "id/titan/di/tokens"
slug: "/id/docs/titan/di/tokens"
title: "Token"
description: "Token class, symbol, multi-, lazy, async, optional, config, dan stream — keluarga token."
locale: "id"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Token {#tokens}

Token adalah kunci yang digunakan container untuk mencari provider. Nexus menyediakan keluarga konstruktor token yang lengkap untuk berbagai kasus penggunaan.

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

Properti phantom `type?: T` membawa tipe nilai untuk pemeriksaan saat waktu kompilasi; token dicocokkan berdasarkan kesetaraan referensi saat runtime (identitas = symbol `id`).

## Jenis-jenis token {#token-kinds}

### Token class — class itu sendiri {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Saat Anda memiliki class konkret, class tersebut **adalah** token-nya. Ini merupakan bentuk idiomatik untuk class layanan (service).

### Token symbol — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Nama tersebut berfungsi sebagai label debug **sekaligus** kunci registri: `createToken` melakukan caching berdasarkan nama di dalam registri global per proses, sehingga dua pemanggilan `createToken('Logger')` (tanpa metadata) mengembalikan instans token yang **sama**. Token tetap dicocokkan berdasarkan identitas `symbol` saat runtime — registri hanya menjamin bahwa identitas tersebut digunakan bersama untuk nama tertentu.

Gunakan untuk: antarmuka (interface), bundel konfigurasi, dan tipe pihak ketiga.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Gunakan `resolveAll(token)` (atau `@InjectAll(token)` dari `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` hanya mengembalikan provider pertama. Gunakan untuk: registrasi plugin, rantai middleware, dan validator. Lihat [Multi-injeksi](./multi-injection.md).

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

Menandai token sebagai lazy (`isLazy: true`); pasangkan dengan `container.resolveLazy(AUTH)` untuk menunda konstruksi hingga penggunaan pertama. Berguna untuk memutus graf impor melingkar. Lihat [Dependensi Melingkar](./circular-dependencies.md).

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

Token bertipe yang dirancang khusus untuk bundel konfigurasi, membawa metadata `validate` dan `defaults` opsional bagi konsumen yang membaca definisi token konfigurasi.

### Token stream — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Token untuk nilai streaming (async iterable). Digunakan pada pola tingkat lanjut di mana provider menghasilkan data secara terus-menerus.

### Token scoped — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Melampirkan field metadata `scope` ke token untuk dokumentasi dan inspeksi (`RegistrationService` tidak memberlakukan `token.scope` secara otomatis — tetapkan `scope` pada definisi provider, `@Injectable({ scope })`, atau opsi registrasi untuk memberlakukan cakupan siklus hidup).

## Helper class → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Berguna saat Anda perlu meneruskan token ke berbagai tempat (log, pesan error) tanpa menurunkannya kembali dari class.

## Menyuntikkan token {#injecting-tokens}

Di dalam class, gunakan `@Inject(TOKEN)` untuk token non-class:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Token class tidak memerlukan `@Inject` — Titan menggunakan metadata konstruktor yang dihasilkan oleh TypeScript. Token berbasis symbol selalu memerlukan `@Inject` karena TypeScript tidak dapat menghasilkannya.

## Keunikan token {#token-uniqueness}

Token dicocokkan berdasarkan identitas `symbol` saat runtime, dan `createToken` mendukung identitas tersebut dengan registri global per proses berbasis nama: dua pemanggilan `createToken('Logger')` (tanpa metadata) mengembalikan token yang **sama**. Memberikan metadata akan melewati cache dan menghasilkan token baru yang tidak di-cache.

Demi kejelasan, tetap deklarasikan token bersama satu kali di modul bersama dan impor di mana pun dibutuhkan, alih-alih mengandalkan registri berbasis nama untuk menyamakan token yang dibuat secara terpisah.

## Konvensi penamaan token {#token-naming-conventions}

| Konvensi            | Contoh                             |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Nama deskriptif     | `'Logger'`, `'DatabasePool'`       |
| Akhiran `_TOKEN`    | `LOGGER_TOKEN` (modul ekosistem)   |
| Akhiran `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Modul ekosistem (`titan-cache`, `titan-redis`, dll.) menggunakan akhiran `_TOKEN` secara konsisten untuk token yang diekspornya.

## Anti-pola {#anti-patterns}

- **Token string atau symbol polos.** Meskipun `ServiceIdentifier<T>` menerima token `string` dan `symbol` mentah saat waktu kompilasi dan runtime, string polos tidak membawa tipe nilai phantom dan mengundang tabrakan akibat salah ketik yang tidak terlihat. Sebaiknya gunakan `createToken<T>(name)` untuk identitas bertipe.
- **Token dideklarasikan di file implementasi.** Konsumen yang menyuntikkan `LOGGER` seharusnya tidak perlu mengimpor implementasi hanya untuk mendapatkan tokennya. Tempatkan token di file terpisah (atau barrel `*.tokens.ts`) yang juga diimpor oleh implementasi.
- **Membuat ulang token di lokasi pemakaian.** Meskipun `createToken` menyamakan nama polos melalui registri globalnya, menurunkan ulang token di setiap lokasi pemanggilan bersifat rapuh (salah ketik, atau argumen metadata apa pun, akan memutus identitasnya). Selalu impor instans token yang sama.
