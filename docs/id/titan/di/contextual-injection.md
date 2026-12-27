---
sidebar_position: 6
id: "id/titan/di/contextual-injection"
slug: "/id/docs/titan/di/contextual-injection"
title: "Injeksi Kontekstual"
description: "Lakukan resolusi provider yang berbeda berdasarkan konteks runtime — pengguna saat ini, environment, feature flag, tenant."
locale: "id"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "32a1087d8b426eee"
---

# Injeksi Kontekstual {#contextual-injection}

Injeksi kontekstual memungkinkan satu token untuk di-resolve menjadi **provider
yang berbeda** bergantung pada konteks runtime — pengguna saat ini,
tenant yang aktif, environment, atau feature flag. Dependensi yang sama,
implementasi yang berbeda, dipilih per permintaan atau per scope.

Seluruh subsistem ini berada di
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/titan/src/nexus/context.ts).
Subsistem ini memiliki empat bagian utama:

- **`ContextProvider`** — wadah key/value untuk nilai konteks
  (`get`/`set`/`has`/…), dengan pewarisan berantai dari induk (parent-chained).
- **`ContextManager`** — memiliki `ContextProvider` yang aktif
  (diisolasi per alur async melalui `AsyncLocalStorage`) serta registri
  strategi resolusi.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  diberikan array kandidat provider dan sebuah `ResolutionContext`, ia
  memilih satu.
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

Tiga skenario yang semuanya bermuara pada "dependensi ini bergantung pada siapa
yang meminta":

1. **Multi-tenancy.** Tenant A menggunakan backend penyimpanan yang berbeda
   dibandingkan tenant B.
2. **Feature flag.** Pengguna baru mendapatkan pemroses pembayaran yang baru;
   pengguna lama mendapatkan yang versi lawas.
3. **Perilaku per peran.** Admin melihat kueri yang sadar audit; pengguna
   biasa melihat kueri standar.

Tanpa injeksi kontekstual, Anda harus menulis
`if (tenant === 'X') { useA() } else { useB() }` di setiap konsumen.
Injeksi kontekstual memindahkan keputusan tersebut ke dalam container.

## Cara resolusi mengalirkan konteks {#how-resolution-threads-context}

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

Dua fakta tentang alur ini penting untuk dipahami sejak awal:

1. **Nilai konteks berada pada `ContextProvider`, bukan pada
   `ContextManager`.** `ContextManager.getCurrentContext()` mengembalikan
   `ContextProvider` yang aktif, dan `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` semuanya adalah metode pada objek *tersebut*
   (antarmuka `ContextProvider` di `nexus/context.ts`).
2. **Pemilihan strategi adalah pemanggilan eksplisit.** Sebuah strategi tidak pernah berjalan
   "secara otomatis" pada `container.resolve(token)` biasa. Kode yang
   memiliki beberapa kandidat provider untuk sebuah token memanggil
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   yang menelusuri strategi terdaftar dan mengembalikan satu provider
   (`ContextManager.selectProvider`). `ResolutionContext.metadata` yang dibacanya
   dibangun oleh `createResolutionContext`, yang meratakan
   `ContextProvider` saat ini menjadi objek biasa melalui `toObject()`
   (`createResolutionContext`).

Keempat blok penyusunnya:

- **`ContextProvider`** — wadah key/value per alur eksekusi.
- **`ContextKey<T>`** — kunci bertipe untuk satu bagian konteks.
- **`ResolutionStrategy`** — memetakan `(candidate providers, context) →
  one provider`.
- **`ContextAwareProvider`** — provider yang nilainya dihitung dari
  konteks resolusi.

## Strategi bawaan {#built-in-strategies}

| Strategi                | Apa yang dibaca                    |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | ID tenant dari konteks             |
| `RoleBasedStrategy`     | Peran pengguna saat ini            |
| `EnvironmentStrategy`   | NODE_ENV / env berbasis konfigurasi |
| `FeatureFlagStrategy`   | Kueri flag                         |

Strategi-strategi ini dikomposisikan bersama `ContextManager` untuk mengarahkan resolusi.

## Mendefinisikan kunci konteks {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` adalah registri berisi kunci yang telah ditentukan sebelumnya yang digunakan framework
(lihat kode sumber untuk daftar kanoniknya).

## Mengatur konteks per permintaan {#setting-context-per-request}

`ContextManager` memiliki registri strategi serta konteks yang aktif.
Pengakses key/value —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
berada pada **`ContextProvider`** yang dikembalikan oleh `getCurrentContext()`,
sehingga middleware permintaan mengakses melalui manager untuk menetapkan nilai:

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

Untuk mengikat konteks ke satu alur async — agar permintaan yang berjalan bersamaan tidak
saling melihat nilai satu sama lain — bungkus handler permintaan di dalam
`runWithContext`. `ContextProvider` yang aktif disimpan dalam frame
`AsyncLocalStorage`, sehingga setiap pemanggilan `getCurrentContext()` di dalam
callback (termasuk melewati `await`) melihat provider yang sama
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> `Container` Nexus menyimpan `ContextManager` miliknya sendiri dan sebuah root
> `ContextProvider`. `container.getContext()` mengembalikan provider tersebut dan
> `container.withContext(fn)` menjalankan `fn` di dalam frame konteks milik container
> (`Container.getContext` / `Container.withContext`) — praktis saat Anda menghubungkan
> konteks di luar lapisan HTTP.

## End-to-end: pemilihan provider berbasis konteks {#end-to-end-context-driven-provider-selection}

Berikut adalah alur lengkapnya, mencerminkan uji integrasi di
`test/nexus/context/context.spec.ts`. Kita mengisi konteks berlingkup permintaan,
menjalankan handler di dalamnya, membangun `ResolutionContext`, dan membiarkan
strategi memilih provider yang tepat dari array kandidat:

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

- `selectProvider` melakukan short-circuit ketika terdapat 0 atau 1 kandidat.
- Jika lebih, ia melakukan iterasi strategi **sesuai urutan pendaftaran**
  (`environment`, lalu `feature-flag`, lalu `tenant`, lalu
  `role-based` secara default) dan memanggil `applies(token, ctx)` pada masing-masing strategi.
- Strategi pertama yang `applies`-nya mengembalikan `true` menjalankan
  `select(providers, ctx)`; jika hasilnya mengembalikan provider yang truthy, strategi tersebut
  yang menang. Di sini `EnvironmentStrategy.applies` bernilai true (metadata memiliki
  `environment`) dan `select`-nya mencocokkan `provider.environment ===
  'production'`.
- Jika tidak ada strategi yang berlaku (atau tidak ada yang memilih), maka kembali ke
  `providers[0]`.

Karena `environment` didaftarkan terlebih dahulu, strategi ini diprioritaskan di atas
`tenant` ketika keduanya sama-sama bisa cocok — urutan pendaftaran menjadi penentunya.

## Membangun provider yang sadar konteks {#building-a-context-aware-provider}

`createContextAwareProvider` adalah helper identitas di atas antarmuka
`ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` di `nexus/context.ts`). Fungsi ini mengembalikan argumennya tanpa perubahan; satu-satunya tugasnya
adalah memberi Anda bentuk tipe yang sesuai. Callback `provide` menerima
`ResolutionContext` yang aktif dan mengembalikan nilainya (atau Promise dari nilai tersebut);
`canProvide` yang bersifat opsional memungkinkan provider mengecualikan diri dari suatu konteks:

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

Seluruh percabangan berada di dalam `provide`; baca apa pun yang Anda butuhkan dari
`context.metadata`, yang diisi oleh `createResolutionContext` dari
`ContextProvider` saat ini melalui `toObject()` — sehingga kunci yang diatur sebagai
`ContextKeys.Tenant` (nama `'tenant'`) dapat dibaca pada
`context.metadata['tenant']`.

Ini adalah mekanisme yang **berbeda** dari `ResolutionStrategy`.
Provider yang sadar konteks menghitung *satu* nilai dari konteks;
strategi *memilih di antara beberapa* provider yang sudah dibangun sebelumnya. Gunakan
provider yang sadar konteks ketika nilainya ringan untuk dihitung secara inline; gunakan
strategi (+ `selectProvider`) ketika Anda memiliki beberapa implementasi konkret
untuk dipilih.

## Komposisi dengan scope {#composition-with-scopes}

Provider kontekstual biasanya berada di dalam scope `Request` — konteks
bervariasi per permintaan, sehingga resolusinya pun seharusnya demikian. Provider kontekstual
`Singleton` hanya akan di-resolve sekali dan hasilnya di-cache selamanya,
sehingga meniadakan tujuannya.

| Scope         | Perilaku dengan kontekstual                                                  |
| ------------- | ---------------------------------------------------------------------------- |
| `Singleton`   | Strategi berjalan sekali pada resolve pertama; hasil di-cache selamanya      |
| `Request`     | Strategi berjalan sekali per permintaan; hasil di-cache untuk permintaan itu |
| `Transient`   | Strategi berjalan pada setiap resolve                                        |

`Request` hampir selalu merupakan pilihan yang tepat. (Ini mengasumsikan Anda telah
menghubungkan `selectProvider`/`provide` ke dalam factory yang didaftarkan pada scope
tersebut — scope mengatur seberapa sering factory itu dijalankan ulang, dan
factory tersebut adalah tempat strategi atau `provide` yang sadar konteks dipanggil.)

## Dekorator `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` adalah dekorator **parameter** yang menandai parameter
konstruktor (atau metode) untuk menerima satu **nilai** konteks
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

Di balik layar dekorator ini hanya mencatat metadata: ia menuliskan kunci tersebut
ke dalam peta `context:inject` yang diindeks berdasarkan indeks parameter, melalui
`Reflect.defineMetadata('context:inject', …)` (dekorator `InjectContext`).
Runtime yang terintegrasi membaca metadata tersebut dan menyediakan
`getCurrentContext().get(key)` untuk parameter yang ditandai. (`container.resolve()` biasa
tidak menginterpretasikan `context:inject` secara mandiri —
metadata ini dikonsumsi oleh lapisan layanan yang membangun instansinya.)

Gunakan secara hemat. Menarik konteks ke dalam kode bisnis mengaburkan batasan
yang seharusnya digariskan oleh injeksi kontekstual: idealnya sebuah layanan
diberikan *implementasi* yang tepat dan tidak pernah memeriksa konteksnya
sendiri.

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

`select` menerima **array** kandidat provider dan
`ResolutionContext`, lalu mengembalikan provider yang dipilih. `applies` menentukan
apakah strategi tersebut dijalankan sama sekali untuk token/konteks tertentu.

`registerStrategy` mengindeks strategi berdasarkan `name`, sehingga mendaftarkan
strategi yang namanya cocok dengan strategi bawaan akan menggantikannya; gunakan
nama baru untuk menambahkan di samping strategi default, atau `unregisterStrategy('environment')`
untuk menghapus strategi bawaan. Strategi yang baru didaftarkan ditambahkan di bagian akhir, sehingga
mereka diperiksa *setelah* keempat strategi default — urutan penting karena
strategi pertama yang memenuhi `applies` dan mengembalikan sebuah provider akan menang
(pendaftaran strategi dan `selectProvider`).

## Anti-pola {#anti-patterns}

- **Kontekstual untuk keputusan statis.** Jika "penyimpanan mana" sudah
  ditentukan saat boot, gunakan provider biasa (atau
  `EnvironmentStrategy` pada waktu pendaftaran). Kontekstual menambah
  biaya runtime.
- **Membaca konteks secara manual di dalam layanan.** Tujuan dari
  injeksi kontekstual adalah mendorong keputusan ke dalam strategi atau
  provider yang sadar konteks, bukan ke dalam logika bisnis.
- **Lupa mengatur konteks.** Strategi yang membaca `tenant` dari
  konteks yang tidak pernah diatur tidak memiliki apa pun untuk dicocokkan, sehingga
  `selectProvider` kembali ke `providers[0]`. Pastikan middleware
  yang mengatur konteks berjalan (di dalam `runWithContext`) sebelum pemilihan
  terjadi.
- **Strategi dengan efek samping.** Strategi dikueri selama
  resolusi; strategi harus berupa fungsi murni terhadap konteks.
