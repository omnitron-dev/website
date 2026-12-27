---
sidebar_position: 4
id: "id/titan/modules-system/authoring-modules"
slug: "/id/docs/titan/modules-system/authoring-modules"
title: "Membuat modul"
description: "Cara membangun, mengemas, dan memublikasikan modul Titan untuk dibagikan kepada komunitas."
locale: "id"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "e4fe0b46b191a153"
---

# Membuat modul {#authoring-a-module}

Ini adalah panduan kanonik untuk membangun modul Titan. Setiap paket resmi
`titan-*` dibangun dari templat ini, dan setiap modul komunitas yang layak
diadopsi mengikuti bentuk yang sama.

Tujuannya adalah **modul yang terlihat dan berperilaku seperti modul resmi**:
opsi `forRoot` bertipe, service yang sadar akan siklus hidup (*lifecycle*),
token yang diekspor, didokumentasikan dengan bentuk yang sama, dan siap
dipasang ke aplikasi yang sudah ada tanpa kejutan.

## Apa arti "modul" di Titan {#what-a-module-means-in-titan}

Modul adalah kelas dengan dekorator `@Module` yang:

1. **Mendeklarasikan provider** — service yang disumbangkannya ke container.
2. **Mendeklarasikan ekspor** — provider yang terlihat oleh pengimpor (*importer*).
3. **Secara opsional menyediakan factory statis `forRoot` (dan `forRootAsync`)**
   yang mengembalikan `DynamicModule`, mengonfigurasi provider-nya dari opsi
   yang diberikan pemanggil.

Pola ini memungkinkan setiap aplikasi Titan menyusun rangkaian modulnya
dengan konfigurasi yang dibutuhkan — kode yang sama, binding yang berbeda.

## Kerangka paket {#package-skeleton}

Mulai dari tata letak berikut:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — kelas @Module + forRoot
  - `foo.service.ts` — service utama yang diekspos ke pengguna
  - `foo.types.ts` — tipe publik (opsi, antarmuka)
  - `foo.tokens.ts` — token DI untuk setiap ekspor
  - `foo.decorators.ts` — opsional: dekorator jika diperlukan
  - `index.ts` — barrel publik
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Hal penting pada `package.json` {#packagejson-essentials}

```json
{
  "name": "@your-scope/titan-foo",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
  },
  "peerDependencies": {
    "@omnitron-dev/titan": "^0.1.0"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json"
  }
}
```

**Selalu** deklarasikan `@omnitron-dev/titan` sebagai `peerDependency` —
jangan pernah sebagai dependensi biasa. Jika tidak, pengguna akan memiliki
dua salinan framework dan DI akan rusak secara diam-diam.

## Langkah 1 — mendefinisikan antarmuka opsi {#step-1--define-the-options-interface}

Metode `forRoot` setiap modul menerima satu objek opsi. Letakkan
antarmukanya di `*.types.ts`:

```typescript
// src/foo.types.ts

export interface IFooModuleOptions {
  /** Required: API key for the upstream service */
  apiKey: string;

  /** Optional: request timeout in milliseconds */
  timeoutMs?: number;

  /** Optional: enable verbose logging */
  debug?: boolean;

  /** Optional: make module global */
  isGlobal?: boolean;
}

export interface IFooModuleAsyncOptions {
  imports?: any[];
  useFactory?: (...args: any[]) => Promise<IFooModuleOptions> | IFooModuleOptions;
  inject?: any[];
  isGlobal?: boolean;
}
```

Konvensi penamaan:

- Nama antarmuka = `I` + nama modul + `ModuleOptions`
- Varian asinkron = sama + `Async`
- Setiap field didokumentasikan dengan JSDoc
- Field opsional diakhiri dengan `?`; field wajib tidak

## Langkah 2 — mendefinisikan token DI {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Token diletakkan di berkasnya sendiri agar pengguna dapat mengimpornya tanpa
ikut menarik implementasinya.

## Langkah 3 — menulis service {#step-3--write-the-service}

```typescript
// src/foo.service.ts

import { Injectable, Inject } from '@omnitron-dev/titan';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule }
  from '@omnitron-dev/titan/module/logger';
import { FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import type { IFooModuleOptions } from './foo.types.js';

@Injectable()
export class FooService {
  private readonly logger;

  constructor(
    @Inject(FOO_OPTIONS_TOKEN)        private readonly options: IFooModuleOptions,
    @Inject(LOGGER_SERVICE_TOKEN)     loggerModule: ILoggerModule,
  ) {
    this.logger = loggerModule.getLogger().child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug('fetch', { path });
    }
    // …actual work using this.options.apiKey, this.options.timeoutMs
    return { path };
  }

  // Lifecycle hooks — implement if the service holds external state
  async onInit(): Promise<void> {
    // E.g. validate credentials before serving traffic
  }

  async onDestroy(): Promise<void> {
    // E.g. close connections / drain queues
  }
}
```

**Konvensi utama:**

- `@Injectable()` agar container dapat me-resolve-nya.
- Suntikkan bundel opsi melalui token khusus; **jangan pernah**
  menyuntikkan `IFooModuleOptions` secara langsung.
- Suntikkan logger agar pengguna dapat melihat apa yang dilakukan modul Anda.
- Implementasikan antarmuka siklus hidup (`OnInit`, `OnStart`, `OnStop`,
  `OnDestroy`) jika service Anda memegang sumber daya.

## Langkah 4 — menulis kelas modul {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN, FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import { FooService } from './foo.service.js';
import type { IFooModuleOptions, IFooModuleAsyncOptions } from './foo.types.js';

@Module({})
export class TitanFooModule {
  /**
   * Configure FooModule with static options.
   */
  static forRoot(options: IFooModuleOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      providers: [
        { provide: FOO_OPTIONS_TOKEN, useValue: options },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }

  /**
   * Configure FooModule with async options — resolves options via
   * a factory that can inject other providers.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        {
          provide:    FOO_OPTIONS_TOKEN,
          useFactory: options.useFactory!,
          inject:     options.inject ?? [],
        },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**`@Module({})` sengaja dikosongkan** pada kelas — metode
`forRoot`/`forRootAsync` menghasilkan `DynamicModule` saat pemanggilan yang
berisi daftar provider sebenarnya.

## Langkah 5 — menulis barrel publik {#step-5--write-the-public-barrel}

```typescript
// src/index.ts

export { TitanFooModule } from './foo.module.js';
export { FooService } from './foo.service.js';
export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';
export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
} from './foo.tokens.js';

// Decorators, if any:
// export { Foo } from './foo.decorators.js';
```

Hanya ekspor apa yang benar-benar publik. Helper internal tetap tidak diekspor.

## Langkah 6 — menulis README untuk pengguna {#step-6--write-the-consumer-facing-readme}

README adalah kontrak publik. Gunakan kerangka ini (bentuk yang sama yang
digunakan setiap modul resmi):

```markdown
# @your-scope/titan-foo

> One-sentence description.

## Install

\`\`\`bash
pnpm add @your-scope/titan-foo @omnitron-dev/titan
\`\`\`

## Quickstart

\`\`\`typescript
import { TitanFooModule } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
})
class AppModule {}
\`\`\`

## Options

| Option       | Type     | Default | Description |
| ------------ | -------- | ------- | ----------- |
| `apiKey`     | string   | —       | …           |
| `timeoutMs`  | number   | 5000    | …           |

## Services

| Class         | Token                  | Purpose |
| ------------- | ---------------------- | ------- |
| `FooService`  | `FOO_SERVICE_TOKEN`    | …       |

## Lifecycle

…

## Anti-patterns

…
```

## Opsional — pola opsi asinkron {#optional--async-options-patterns}

Untuk modul yang opsinya perlu dimuat dari `ConfigModule` atau sumber
asinkron lainnya, `forRootAsync` mendukung beberapa factory:

### `useFactory` (paling umum) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — untuk factory yang memiliki dependensinya sendiri {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — saat kelas factory sudah disediakan {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Opsional — dekorator {#optional--decorators}

Jika modul Anda mendapat manfaat dari dekorator (misalnya `@FooCache`,
`@FooLog`), letakkan di `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Atau untuk dekorator tingkat metode, ikuti pola `createMethodInterceptor`
dari `@omnitron-dev/titan/decorators`.

## Opsional — indikator kesehatan {#optional--health-indicator}

Jika modul Anda berkomunikasi dengan dependensi eksternal, sertakan
indikator kesehatan agar pengguna dapat mendaftarkannya dengan
[`titan-health`](../modules/health.mdx):

```typescript
// src/foo.health.ts

import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator, HealthIndicatorResult }
  from '@omnitron-dev/titan-health';

@Injectable()
export class FooHealthIndicator implements IHealthIndicator {
  name = 'foo';

  constructor(private readonly foo: FooService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await this.foo.ping();
      return { status: 'healthy' };
    } catch (e) {
      return { status: 'unhealthy', message: String(e) };
    }
  }
}
```

Ekspor sebagai `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Daftar periksa konvensi modul {#module-conventions-checklist}

Saat modul Anda siap dibagikan, pastikan:

- [ ] `@omnitron-dev/titan` adalah `peerDependency` (bukan `dependency`)
- [ ] Kelas modul bernama `TitanFooModule` (sesuai penamaan resmi)
- [ ] `forRoot(options)` mengembalikan `DynamicModule` dengan
  `providers` / `exports` yang eksplisit
- [ ] `forRootAsync(options)` tersedia jika opsi dapat berasal dari modul lain
- [ ] Setiap ekspor publik ada di `index.ts`; tidak ada yang bocor melalui
  impor dalam (*deep imports*)
- [ ] Setiap token DI bertipe (`createToken<T>(name)`)
- [ ] Service utama diberi dekorator `@Injectable()`
- [ ] Hook siklus hidup (`onInit`/`onStart`/`onStop`/`onDestroy`)
  diimplementasikan saat state memerlukannya
- [ ] Antarmuka opsi didokumentasikan sepenuhnya dengan JSDoc
- [ ] README mengikuti bentuk modul resmi
- [ ] Indikator kesehatan diekspor jika modul memiliki dependensi eksternal
- [ ] Rangkaian pengujian mencakup *happy path* + siklus hidup + kasus error

## Publikasi {#publishing}

Periksa isi paket sebelum memublikasikan modul Anda sendiri. Pilih registri
tempat Anda mengontrol cakupan (*scope*). [Pembaca Omnitron](../../getting-started/package-registry.md#access) hanya memiliki akses unduh.

```bash
pnpm build
npm pack --dry-run
```

Untuk penyertaan di dokumentasi Titan:

1. Tambahkan entri di bawah [Modul Komunitas](../modules/community.mdx)
   dengan URL paket + tujuan satu baris.
2. Buka PR terhadap `omnitron-dev/omni` yang merujuk pada repositori Anda,
   komitmen pemeliharaan, serta tautan ke dokumentasi / pengujian.

## Contoh lengkap — `titan-foo` utuh {#worked-example--complete-titan-foo}

Menggabungkan semuanya:

```typescript
// src/index.ts (final state)

export { TitanFooModule }       from './foo.module.js';
export { FooService }           from './foo.service.js';
export { FooHealthIndicator }   from './foo.health.js';

export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
  FOO_HEALTH_INDICATOR_TOKEN,
} from './foo.tokens.js';

export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';

export { InjectFoo } from './foo.decorators.js';
```

Pengguna:

```typescript
import { TitanFooModule, InjectFoo, type FooService } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
  providers: [MyService],
})
class AppModule {}

@Injectable()
class MyService {
  constructor(@InjectFoo() private readonly foo: FooService) {}

  async fetchSomething() {
    return this.foo.fetch('/data');
  }
}
```

Pengguna yang memakai modul Anda seharusnya tidak dapat membedakan apakah
modul tersebut resmi atau komunitas. Itulah standarnya.

## Lihat juga {#see-also}

- [Sistem modul / Mendefinisikan modul](./defining-modules.md) — dasar-dasar
  modul
- [Sistem modul / Modul dinamis](./dynamic-modules.md) —
  pola forRoot / forRootAsync
- [Modul komunitas](../modules/community.mdx) — cara mendaftarkan modul Anda
  di katalog
- [Pengujian / Modul](../testing/modules.md) — menulis pengujian untuk modul
  Anda yang dapat diandalkan oleh pengguna
