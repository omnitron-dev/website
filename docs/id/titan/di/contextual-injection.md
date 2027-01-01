---
sidebar_position: 6
id: "id/titan/di/contextual-injection"
slug: "/id/docs/titan/di/contextual-injection"
title: "Injeksi Kontekstual"
description: "Melakukan resolve provider yang berbeda berdasarkan konteks runtime — pengguna saat ini, environment, feature flag, tenant."
locale: "id"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "686bf7490f8d97fa"
---

# Injeksi Kontekstual {#contextual-injection}

Injeksi kontekstual memungkinkan satu token di-resolve menjadi
**provider yang berbeda** bergantung pada konteks runtime — pengguna
saat ini, tenant aktif, environment, atau feature flag. Dependensi yang
sama, implementasi berbeda, dipilih per request atau per scope.

Seluruh subsistem ini berada di
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/titan/src/nexus/context.ts).
Subsistem ini memiliki empat komponen utama:

- **`ContextProvider`** — wadah key/value untuk nilai konteks
  (`get`/`set`/`has`/…), dengan pewarisan berantai dari induk
  (parent-chained inheritance).
- **`ContextManager`** — memiliki `ContextProvider` yang aktif
  (diisolasi per alur asinkron melalui `AsyncLocalStorage`) serta
  registri strategi resolusi.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  menerima array kandidat provider dan sebuah `ResolutionContext`,
  lalu memilih satu provider.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  provider yang nilainya dihitung dari konteks resolusi.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Kapan Anda membutuhkannya {#when-you-need-it}

Tiga skenario yang semuanya bermuara pada prinsip "dependensi ini
bergantung pada siapa yang meminta":

1. **Multi-tenancy.** Tenant A menggunakan backend penyimpanan yang
   berbeda dari tenant B.
2. **Feature flags.** Pengguna baru mendapatkan pemroses pembayaran
   baru; pengguna lama tetap menggunakan pemroses lama.
3. **Perilaku per peran (per-role).** Admin melihat kueri yang sadar
   audit (audit-aware); pengguna biasa melihat kueri standar.

Tanpa injeksi kontekstual, Anda harus menulis
`if (tenant === 'X') { useA() } else { useB() }` di setiap consumer.
Injeksi kontekstual memindahkan keputusan tersebut ke dalam container.

## Bagaimana resolusi meneruskan konteks {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Ada dua fakta penting mengenai alur ini yang perlu dipahami sejak awal:

1. **Nilai konteks berada di `ContextProvider`, bukan di
   `ContextManager`.** `ContextManager.getCurrentContext()` mengembalikan
   `ContextProvider` yang aktif, dan `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` semuanya adalah method pada objek
   *tersebut* (interface `ContextProvider` di `nexus/context.ts`).
2. **Pemilihan strategi adalah pemanggilan eksplisit.** Strategi tidak
   pernah berjalan "secara otomatis" pada `container.resolve(token)` biasa.
   Kode yang memiliki beberapa kandidat provider untuk sebuah token
   memanggil `ContextManager.selectProvider(token, providers, resolutionContext)`,
   yang menelusuri strategi terdaftar dan mengembalikan satu provider
   (`ContextManager.selectProvider`). `ResolutionContext.metadata` yang
   dibacanya dibangun oleh `createResolutionContext`, yang meratakan
   `ContextProvider` saat ini menjadi objek biasa melalui `toObject()`
   (`createResolutionContext`).

Empat blok penyusunnya:

- **`ContextProvider`** — wadah key/value per alur.
- **`ContextKey<T>`** — key bertipe untuk satu bagian konteks.
- **`ResolutionStrategy`** — memetakan `(kandidat provider, konteks) →
  satu provider`.
- **`ContextAwareProvider`** — provider yang nilainya dihitung dari
  konteks resolusi.

## Strategi bawaan {#built-in-strategies}

| Strategi                | Apa yang dibaca                    |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | ID tenant dari konteks             |
| `RoleBasedStrategy`     | Peran pengguna saat ini            |
| `EnvironmentStrategy`   | `context.metadata['environment']` (diatur melalui `ContextKeys.Environment` — tidak membaca `process.env.NODE_ENV` secara otomatis) |
| `FeatureFlagStrategy`   | Kueri flag                         |

Strategi-strategi ini dikomposisikan dengan `ContextManager` untuk mengarahkan resolusi.

## Mendefinisikan context key {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` adalah registri key bawaan yang digunakan framework
(lihat source code untuk daftar kanonisnya).

## Mengatur konteks per request {#setting-context-per-request}

`ContextManager` memiliki registri strategi dan konteks yang aktif.
Pengakses key/value —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
berada di **`ContextProvider`** yang dikembalikan oleh `getCurrentContext()`,
sehingga middleware request mengakses manajer tersebut untuk mengatur nilai:

`ContextManager` tidak didaftarkan secara otomatis sebagai provider container;
daftarkan instance secara eksplisit atau panggil `getContextManager()` dari
`@omnitron-dev/titan/nexus`.

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Untuk mengikat konteks ke satu alur asinkron — sehingga request yang
berjalan bersamaan tidak saling melihat nilai satu sama lain — bungkus
handler request dengan `runWithContext`. `ContextProvider` yang aktif
disimpan dalam frame `AsyncLocalStorage`, sehingga setiap pemanggilan
`getCurrentContext()` di dalam callback (termasuk di lintas `await`)
melihat provider yang sama (`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container` menyimpan `ContextManager` miliknya sendiri dan sebuah
> root `ContextProvider`. `container.getContext()` mengembalikan provider
> tersebut dan `container.withContext(fn)` menjalankan `fn` di dalam frame
> konteks container (`Container.getContext` / `Container.withContext`) —
> sangat praktis saat Anda merangkai konteks di luar lapisan HTTP.

## End-to-end: pemilihan provider berbasis konteks {#end-to-end-context-driven-provider-selection}

Berikut adalah alur lengkapnya, mencerminkan uji integrasi di
`test/nexus/context/context.spec.ts`. Kita mengisi konteks lingkup
request, menjalankan handler di dalamnya, membangun `ResolutionContext`,
dan membiarkan strategi memilih provider yang tepat dari array kandidat:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Menelusuri `ContextManager.selectProvider`:

- `selectProvider` langsung berhenti (short-circuit) ketika terdapat
  0 atau 1 kandidat.
- Jika tidak, ia melakukan iterasi strategi **berdasarkan urutan pendaftaran**
  (`environment`, lalu `feature-flag`, lalu `tenant`, lalu
  `role-based` secara default) dan memanggil `applies(token, ctx)` pada
  masing-masing strategi.
- Strategi pertama yang `applies`-nya mengembalikan `true` akan menjalankan
  `select(providers, ctx)`; jika hasilnya mengembalikan provider yang truthy,
  provider tersebut yang terpilih. Di sini `EnvironmentStrategy.applies`
  bernilai true (metadata memiliki `environment`) dan `select`-nya
  mencocokkan `provider.environment === 'production'`.
- Jika tidak ada strategi yang berlaku (atau tidak ada yang memilih),
  ia kembali ke `providers[0]`.

Karena `environment` didaftarkan pertama, strategi ini diprioritaskan di
atas `tenant` ketika keduanya sama-sama cocok — urutan pendaftaran menjadi
penentunya.

## Membangun context-aware provider {#building-a-context-aware-provider}

`createContextAwareProvider` adalah helper identitas di atas interface
`ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` di `nexus/context.ts`). Helper ini mengembalikan
argumennya tanpa perubahan; satu-satunya tugasnya adalah memberi Anda bentuk
bertipe (typed shape). Callback `provide` menerima `ResolutionContext` yang
aktif dan mengembalikan nilai (atau Promise dari nilai tersebut);
`canProvide` opsional memungkinkan provider untuk memilih tidak berpartisipasi
(opt out) dari suatu konteks:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Semua percabangan berada di dalam `provide`; baca apa pun yang Anda butuhkan
dari `context.metadata`, yang diisi oleh `createResolutionContext` dari
`ContextProvider` saat ini melalui `toObject()` — sehingga key yang diatur
sebagai `ContextKeys.Tenant` (bernama `'tenant'`) dapat dibaca di
`context.metadata['tenant']`.

Ini adalah mekanisme yang **berbeda** dari `ResolutionStrategy`. Context-aware
provider menghitung *satu* nilai dari konteks; sedangkan strategi *memilih di
antara beberapa* provider yang sudah dibangun sebelumnya. Gunakan context-aware
provider ketika nilainya ringan untuk dihitung secara inline; gunakan strategi
(+ `selectProvider`) ketika Anda memiliki beberapa implementasi konkret untuk dipilih.

## Komposisi dengan scope {#composition-with-scopes}

Provider kontekstual biasanya berada di scope `Request` — konteks berubah
per request, sehingga resolusinya juga harus demikian. Provider kontekstual
`Singleton` akan di-resolve sekali dan hasilnya di-cache selamanya, yang
justru menggagalkan tujuannya.

| Scope         | Perilaku dengan kontekstual                                                    |
| ------------- | ------------------------------------------------------------------------------ |
| `Singleton`   | Strategi berjalan sekali pada resolve pertama; hasil di-cache selamanya        |
| `Request`     | Strategi berjalan sekali per request; hasil di-cache selama request tersebut   |
| `Transient`   | Strategi berjalan pada setiap resolve                                          |

`Request` hampir selalu merupakan pilihan yang tepat. (Ini mengasumsikan
Anda telah memasang `selectProvider`/`provide` ke dalam factory yang
didaftarkan pada scope tersebut — scope menentukan seberapa sering factory
itu dijalankan ulang, dan di dalam factory itulah strategi atau `provide`
milik context-aware dipanggil.)

## Dekorator `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` adalah dekorator **parameter** yang menandai
parameter constructor (atau method) untuk menerima satu **nilai** konteks,
yang diidentifikasi oleh `ContextKey`-nya — dekorator ini tidak menginjeksi
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Di balik layar, dekorator ini hanya mencatat metadata: ia menulis key ke
dalam map `context:inject` yang diindeks berdasarkan indeks parameter,
melalui `Reflect.defineMetadata('context:inject', …)` (dekorator
`InjectContext`). Baik `container.resolve()` maupun lapisan layanan bawaan
Titan saat ini belum membaca metadata `'context:inject'` secara otomatis —
konsumsi metadata ini di factory atau resolver kustom Anda sendiri, atau
panggil `getContextManager().getCurrentContext().get(key)` secara langsung.

Gunakan secara hemat. Menarik konteks ke dalam kode bisnis akan mengaburkan
batasan yang ingin dibuat oleh injeksi kontekstual: idealnya sebuah layanan
langsung menerima *implementasi* yang tepat dan tidak pernah memeriksa
konteks itu sendiri.

## Strategi kustom {#custom-strategies}

Implementasikan `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— dan daftarkan dengan `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` menerima **array** kandidat provider dan `ResolutionContext`,
lalu mengembalikan provider yang dipilih. `applies` menentukan apakah
strategi tersebut dijalankan sama sekali untuk token/konteks tertentu.

`registerStrategy` mengindeks strategi berdasarkan `name`, sehingga
mendaftarkan strategi yang namanya sama dengan strategi bawaan akan
menggantikannya; gunakan nama baru untuk menambahkannya di samping strategi
default, atau gunakan `unregisterStrategy('environment')` untuk menghapus
strategi bawaan. Strategi yang baru didaftarkan akan ditambahkan di akhir,
sehingga dievaluasi *setelah* keempat strategi default — urutan penting
karena strategi pertama yang `applies`-nya bernilai true dan mengembalikan
provider akan menang (pendaftaran strategi dan `selectProvider`).

## Anti-pattern {#anti-patterns}

- **Kontekstual untuk keputusan statis.** Jika "penyimpanan mana yang
  dipakai" ditentukan saat boot, gunakan provider biasa (atau
  `EnvironmentStrategy` pada waktu pendaftaran). Pendekatan kontekstual
  menambah biaya runtime.
- **Membaca konteks secara manual di dalam layanan.** Tujuan injeksi
  kontekstual adalah memindahkan keputusan ke dalam strategi atau
  context-aware provider, bukan ke dalam logika bisnis.
- **Lupa mengatur konteks.** Strategi yang membaca `tenant` dari konteks
  yang tidak pernah diatur tidak memiliki apa pun untuk dicocokkan,
  sehingga `selectProvider` kembali ke `providers[0]`. Pastikan middleware
  yang mengatur konteks berjalan (di dalam `runWithContext`) sebelum
  pemilihan terjadi.
- **Strategi dengan efek samping (side effect).** Strategi dikueri selama
  proses resolusi; strategi harus berupa fungsi murni (pure function)
  terhadap konteks.
