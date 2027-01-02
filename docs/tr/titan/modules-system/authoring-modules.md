---
sidebar_position: 4
id: "tr/titan/modules-system/authoring-modules"
slug: "/tr/docs/titan/modules-system/authoring-modules"
title: "Modül geliştirme"
description: "Toplulukla paylaşmak üzere bir Titan modülünün nasıl oluşturulacağı, paketleneceği ve yayınlanacağı."
locale: "tr"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Modül geliştirme {#authoring-a-module}

Bu, bir Titan modülü oluşturmak için standart reçetedir. Her
resmî `titan-*` paketi bu şablondan oluşturulur ve benimsenmeye
değer her topluluk modülü de aynı yapıyı izler.

Amaç, **resmî bir modül gibi görünen ve davranan bir modül**
geliştirmektir: tiplenmiş `forRoot` seçenekleri, yaşam döngüsünün
farkında servisler, dışa aktarılan token'lar, aynı biçimde
belgelendirilmiş ve mevcut bir uygulamaya sürprizsiz biçimde
entegre edilmeye hazır bir yapı.

## Titan'da "modül" ne anlama gelir {#what-a-module-means-in-titan}

Modül, `@Module` dekoratörüne sahip olan ve şu görevleri yerine
getiren bir sınıftır:

1. **Sağlayıcıları bildirir** — kapsayıcıya (container) katkıda
   bulunduğu servisler.
2. **Dışa aktarımları bildirir** — modülü içe aktaranlar
   tarafından görülebilen sağlayıcılar.
3. **İsteğe bağlı olarak bir `forRoot` (ve `forRootAsync`)** statik
   fabrika metodu sunar; bu metot, çağıranın sağladığı seçeneklere
   göre sağlayıcılarını yapılandıran bir `DynamicModule` döndürür.

Bu desen, her Titan uygulamasının ihtiyaç duyduğu yapılandırmayla
kendi modül kümesini bir araya getirmesine olanak tanır — aynı kod,
farklı bağlamalar.

## Paket iskeleti {#package-skeleton}

Şu dizin düzeniyle başlayın:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module sınıfı + forRoot
  - `foo.service.ts` — tüketicilere sunulan ana servis
  - `foo.types.ts` — genel tipler (seçenekler, arayüzler)
  - `foo.tokens.ts` — her dışa aktarım için DI token'ları
  - `foo.decorators.ts` — isteğe bağlı: gerekirse dekoratörler
  - `index.ts` — genel barrel dosyası
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` temelleri {#packagejson-essentials}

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

`@omnitron-dev/titan` paketini **her zaman** `peerDependency` olarak
tanımlayın — asla normal bir `dependency` olarak eklemeyin. Aksi
takdirde tüketici tarafında framework'ün iki kopyası oluşur ve DI
sessizce bozulur.

## Adım 1 — seçenek arayüzünü tanımlama {#step-1--define-the-options-interface}

Her modülün `forRoot` metodu tek bir seçenek nesnesi kabul eder.
Arayüzü `*.types.ts` dosyasına koyun:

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

import type { ModuleAsyncOptions, AsyncOptionsFactory } from '@omnitron-dev/titan/nexus';

export interface IFooOptionsFactory extends AsyncOptionsFactory<IFooModuleOptions> {
  createOptions(): Promise<IFooModuleOptions> | IFooModuleOptions;
}

export interface IFooModuleAsyncOptions extends ModuleAsyncOptions<IFooModuleOptions, IFooOptionsFactory> {}
```

Standart adlandırma kuralları:

- Arayüz adı = `I` + modül adı + `ModuleOptions`
- Asenkron varyant = aynı ad + `Async`
- Her alan JSDoc ile belgelendirilir
- İsteğe bağlı alanlar `?` ile biter; zorunlu alanlarda bulunmaz

## Adım 2 — DI token'larını tanımlama {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Token'lar kendi dosyalarında yer alır; böylece tüketiciler gerçek
uygulama kodunu içeri çekmeden bunları içe aktarabilir.

## Adım 3 — servisi yazma {#step-3--write-the-service}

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
    this.logger = loggerModule.child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug({ path }, 'fetch');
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

**Temel kurallar:**

- Kapsayıcının (container) çözümleyebilmesi için `@Injectable()` ekleyin.
- Seçenek paketini özel token aracılığıyla enjekte edin; **asla**
  `IFooModuleOptions` arayüzünü doğrudan enjekte etmeyin.
- Tüketicilerin modülünüzün ne yaptığını görebilmesi için logger
  enjekte edin.
- Kaynak tutan servislerinizde sağlayıcı yaşam döngüsü kancalarını
  (`OnInit`, `OnDestroy` / `dispose`), modül harici yaşam döngülerini
  yönettiğinde ise `@Module` sınıfınızda (`IModule`) modül kancalarını
  (`onStart`, `onStop`) uygulayın.

## Adım 4 — modül sınıfını yazma {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createAsyncOptionsProvider } from '@omnitron-dev/titan/nexus';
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
   * Configure FooModule with async options — supports `useFactory`,
   * `useClass`, and `useExisting` via `createAsyncOptionsProvider`.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        ...createAsyncOptionsProvider(FOO_OPTIONS_TOKEN, options),
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

Sınıf üzerindeki **`@Module({})` kasıtlı olarak boştur** —
`forRoot`/`forRootAsync` metotları, çağrı anında gerçek sağlayıcı
listesini içeren bir `DynamicModule` üretir.

## Adım 5 — genel barrel dosyasını yazma {#step-5--write-the-public-barrel}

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

Yalnızca gerçekten genel olması gerekenleri dışa aktarın. Dahili
yardımcılar dışa aktarılmadan kalmalıdır.

## Adım 6 — kullanıcıya yönelik README yazma {#step-6--write-the-consumer-facing-readme}

README, genel sözleşmedir. Şu iskeleti kullanın (her resmî modülün
kullandığı aynı yapı):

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

## İsteğe bağlı — asenkron seçenek desenleri {#optional--async-options-patterns}

Seçeneklerinin `ConfigModule` veya başka bir asenkron kaynaktan
yüklenmesi gereken modüller için `forRootAsync` birkaç farklı fabrika
desenini destekler:

### `useFactory` (en yaygın) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — kendi bağımlılıklarına sahip fabrika sınıfları için {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — fabrika sınıfı zaten sağlandığında {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## İsteğe bağlı — dekoratörler {#optional--decorators}

Modülünüz bir dekoratörden (ör. `@FooCache`, `@FooLog`) yararlanıyorsa
bunu `src/foo.decorators.ts` dosyasına koyun:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Alternatif olarak metot düzeyindeki dekoratörler için
`@omnitron-dev/titan/decorators` içindeki `createMethodInterceptor`
desenini izleyin.

## İsteğe bağlı — sağlık göstergesi {#optional--health-indicator}

Modülünüz harici bir bağımlılıkla iletişim kuruyorsa, tüketicilerin
bunu [`titan-health`](../modules/health.mdx) ile kaydedebilmesi için
bir sağlık göstergesi (health indicator) sunun:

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

Bunu `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN` olarak
dışa aktarın.

## Modül kuralları kontrol listesi {#module-conventions-checklist}

Modülünüz paylaşıma hazır olduğunda şunları doğrulayın:

- [ ] `@omnitron-dev/titan` bir `peerDependency` olarak tanımlı (`dependency` değil)
- [ ] Modül sınıfı `TitanFooModule` olarak adlandırılmış (resmî adlandırmayla uyumlu)
- [ ] `forRoot(options)` açık `providers` / `exports` içeren bir `DynamicModule` döndürüyor
- [ ] Seçenekler başka bir modülden gelebiliyorsa `forRootAsync(options)` mevcut
- [ ] Her genel dışa aktarım `index.ts` içinde; derin içe aktarımlarla (deep imports) dışarı sızan hiçbir şey yok
- [ ] Her DI token'ı tiplenmiş (`createToken<T>(name)`)
- [ ] Ana servis `@Injectable()` ile işaretlenmiş
- [ ] Durum gerektirdiğinde yaşam döngüsü kancaları (sağlayıcılarda `onInit` / `onDestroy`; `@Module` sınıflarında `onStart` / `onStop`) uygulanmış
- [ ] Seçenek arayüzü JSDoc ile eksiksiz belgelenmiş
- [ ] README resmî modül yapısını izliyor
- [ ] Modül harici bir bağımlılığa sahipse sağlık göstergesi dışa aktarılmış
- [ ] Test paketi olağan akışı, yaşam döngüsünü ve hata durumlarını kapsıyor

## Yayınlama {#publishing}

Kendi modülünüzü yayınlamadan önce paket içeriğini inceleyin.
Kapsamını (scope) kontrol ettiğiniz bir kayıt defteri (registry) seçin.
[Omnitron okuyucuları](../../getting-started/package-registry.md#access)
yalnızca indirme erişimine sahiptir.

```bash
pnpm build
npm pack --dry-run
```

Titan belgelerine dahil edilmek için:

1. Paket URL'si + tek satırlık amaç açıklamasıyla birlikte
   [Topluluk Modülleri](../modules/community.mdx) altına bir kayıt ekleyin.
2. Deponuza, bakım taahhüdünüze ve belgelere / testlere yönelik
   bağlantılara atıfta bulunarak `omnitron-dev/omni` deposuna bir PR açın.

## Uygulamalı örnek — eksiksiz `titan-foo` {#worked-example--complete-titan-foo}

Her şeyi bir araya getirelim:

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

Tüketici:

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

Modülünüzü kullanan bir tüketici, bunun resmî mi yoksa topluluk
modülü mü olduğunu ayırt edememelidir. Hedeflenen standart budur.

## Ayrıca bkz. {#see-also}

- [Modül sistemi / Modül tanımlama](./defining-modules.md) — modül
  temelleri
- [Modül sistemi / Dinamik modüller](./dynamic-modules.md) —
  forRoot / forRootAsync desenleri
- [Topluluk modülleri](../modules/community.mdx) — modülünüzü
  katalogda nasıl yayınlayacağınız
- [Test / Modüller](../testing/modules.md) — tüketicilerin
  güvenebileceği modül testleri yazma
