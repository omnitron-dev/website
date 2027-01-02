---
sidebar_position: 6
id: "id/titan/recipes/multi-tenant-saas"
slug: "/id/docs/titan/recipes/multi-tenant-saas"
title: "SaaS Multi-tenant"
description: "Database terisolasi per tenant (RLS), injeksi kontekstual per tenant, dan pembatasan laju (rate limit) berbasis tenant."
locale: "id"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# SaaS Multi-tenant {#multi-tenant-saas}

Backend SaaS di mana satu proses melayani banyak tenant dan **tidak
boleh** membocorkan data di antara mereka. Tiga primitif penopang utama membuat
hal ini aman dan ergonomis:

1. **Row-level security pada database.** Setiap kueri
   secara otomatis dibatasi hanya untuk tenant saat ini.
2. **Injeksi kontekstual di dalam container DI.** Token
   layanan yang sama dapat me-resolve provider per tenant yang berbeda
   tanpa kode Anda perlu mengetahuinya.
3. **Pembatasan laju (rate limit) berbasis tenant.** Paket free / pro / enterprise
   berlaku per tenant, bukan per proses.

Resep ini memperluas [tumpukan layanan API](./api-service.md) —
baca panduan tersebut terlebih dahulu; perbedaannya di sini adalah pola
isolasi tenant yang ditambahkan di atasnya.

## Gambaran Umum {#shape}

- **Identitas → tenant.** JWT membawa `tenantId`; middleware autentikasi
  menetapkannya pada konteks permintaan (request context).
- **RLS pada setiap kueri.** `@Policy`, `@Filter`, `@Allow`, `@Deny`
  pada repositori membatasi hasil berdasarkan `tenantId`.
- **Resolusi per tenant.** Sebuah token `STORAGE` di-resolve ke S3
  untuk tenant enterprise, dan ke disk lokal untuk paket gratis — kode
  yang sama, backend yang berbeda.
- **Batas bertingkat.** Batas laju setiap tenant mencerminkan paket berlangganan mereka.
- **Kunci cache per tenant.** Kunci cache menyertakan prefiks tenant
  sehingga pembacaan tidak pernah melintasi batas antar-tenant.

## Arsitektur {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## Menetapkan konteks tenant {#setting-the-tenant-context}

Langkah middleware autentikasi kustom yang, setelah verifikasi JWT, menyematkan
`tenantId` ke dalam konteks permintaan:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

Pasang sebagai middleware Netron (atau di dalam adapter transport Anda), sehingga
berjalan sebelum setiap metode `@Service`.

## DI per tenant — provider kontekstual {#per-tenant-di--contextual-providers}

Tujuannya: satu token `STORAGE` di-resolve ke S3 untuk tenant
enterprise dan ke disk lokal untuk paket gratis — kode layanan yang sama, backend
berbeda, tanpa pernyataan `if` yang bocor ke dalam logika bisnis.

Daftarkan `STORAGE` di Nexus sebagai **`Scope.Request` factory provider**
yang membaca `USER_TIER` dari konteks berlingkup yang aktif (`Scope.Singleton`
akan meng-cache backend tenant pertama untuk semua pengguna):

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` vs provider `Container` Nexus:**
> `createContextAwareProvider` (dari `@omnitron-dev/titan/nexus`) membangun objek
> `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`)
> untuk `ContextManager.selectProvider(...)` dan kelas `ResolutionStrategy`
> (`TenantStrategy`, dll.), alih-alih diteruskan langsung sebagai definisi provider
> `Container`. Saat menggunakan `createContextAwareProvider` dengan
> `ContextManager.createResolutionContext()`, baca `USER_TIER` melalui
> `getContextManager().getCurrentContext().get(USER_TIER)` (bukan kunci
> `'tenant'` yang tidak bertipe) dari konteks yang aktif. Lihat
> [DI / Injeksi Kontekstual](../di/contextual-injection.md) untuk model
> contextual-provider selengkapnya, `@InjectContext`, dan cara menulis
> `ResolutionStrategy` kustom.

## RLS pada setiap repositori {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

Konteks RLS dibangun dengan `rlsContext.runAsync(...)` (dari
`@kysera/rls`) di sekitar kueri — hubungkan dari middleware autentikasi Anda agar
setiap permintaan berjalan di dalam konteks tenant-nya masing-masing:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Setiap kueri reguler melalui `OrdersRepository` kemudian dibatasi pada
tenant di dalam konteks RLS yang aktif. `@BypassRLS` adalah jalur keluar
eksplisit untuk operasi lintas tenant — setiap penggunaannya harus
diaudit.

> Penegakan RLS memerlukan plugin Kysera `rlsPlugin` agar aktif pada
> koneksi (tambahkan ke `kysera.plugins`). Dekorator `@Policy`/`@Filter`/
> `@Allow`/`@Deny` mendeklarasikan aturannya; plugin tersebut yang menegakkannya.

## Kunci cache berbasis tenant {#tenant-scoped-cache-keys}

Callback `keyGenerator`/`tags` milik `@Cacheable` menerima **argumen
metode** (`(...args)`), bukan konteks ambien. Jadi `tenantId` yang menjadi
prefiks kunci harus dapat dijangkau dari argumen — kontrak paling sederhana
adalah meneruskannya secara eksplisit:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

Kunci cache diawali dengan prefiks `tenantId`; cache hit untuk tenant A
**tidak dapat** dikembalikan ke tenant B. (Jika Anda lebih suka menurunkan
tenant dari konteks permintaan alih-alih parameter, baca nilai tersebut dari
nexus `ContextManager` di dalam isi metode dan bangun kunci dengan
`keyPrefix` + handle cache per panggilan alih-alih `keyGenerator`.)

## Pembatasan laju per tingkatan tenant {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

Di dalam layanan Anda. `@RateLimit` hanya menerima objek opsi; `keyGenerator`
menerima argumen metode (bukan konteks), dan `tier` adalah string nama
tingkatan. Teruskan tenant (beserta tingkatan yang telah di-resolve) sebagai argumen:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` memeriksa `this.__rateLimitService__` terlebih dahulu lalu jatuh kembali ke
> `RateLimitService` ambien yang dipublikasikan oleh `TitanRateLimitModule` (menginjeksi
> `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__`
> membuat dependensi menjadi eksplisit dan wajib dilakukan saat berjalan di luar
> `TitanRateLimitModule`).

## Catatan pengkabelan lintas modul {#cross-module-wiring-notes}

| Aspek                            | Detail pengkabelan                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Propagasi konteks                | Dua konteks yang berbeda: nexus `ContextManager` (ditetapkan di middleware) menyuplai `ResolutionStrategy` + DI per tenant; konteks autentikasi `@kysera/rls` (ditetapkan melalui `rlsContext.runAsync`) menyuplai aturan RLS `@Filter`/`@Allow`. Kunci cache/rate-limit berasal dari argumen metode |
| Bypass RLS                       | `@BypassRLS` bersifat struktural — setiap kasus penggunaan memerlukan justifikasi tertulis; pasangkan dengan log audit |
| Prefiks kunci cache              | Selalu sertakan tenant ke dalam `keyGenerator` (dari argumen metode) — jangan pernah menggunakan id mentah sebagai kunci |
| Database per tenant (lanjutan)   | Untuk isolasi fisik, daftarkan beberapa koneksi bernama (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + provider kontekstual memilih koneksi yang tepat |
| Kunci rate-limit                 | Kunci berbasis tenant mencegah satu tenant menghabiskan kuota tenant lain                           |
| Klaim JWT                        | `tenantId` dan `tier` harus berupa klaim bertanda tangan pada JWT — keduanya tidak boleh dipasok oleh klien |
| Kemurnian strategi               | `applies`/`select` milik `ResolutionStrategy` (serta `provide` milik provider) harus berupa fungsi murni dari konteks — efek samping membuatnya tidak dapat diuji dan bergantung pada urutan eksekusi |

## Daftar periksa produksi {#production-checklist}

- [ ] **JWT membawa `tenantId` dan `tier` sebagai klaim bertanda tangan** (bukan dipasok lewat header)
- [ ] **Setiap repositori memiliki `@Filter` untuk lingkup tenant** ATAU penggunaan `@BypassRLS` yang terjustifikasi
- [ ] **Setiap kunci cache menyertakan prefiks tenant** — tanpa pengecualian
- [ ] **Kunci rate-limit menyertakan prefiks tenant** — aturan yang sama
- [ ] **`STORAGE` (atau provider bersyarat tenant lainnya) di-resolve per permintaan** (lingkup per permintaan) — `Singleton` akan meng-cache instance tenant pertama untuk semua pengguna
- [ ] **Kueri lintas tenant (alur admin) diaudit** — setiap pemanggilan `@BypassRLS` dicatat ke log
- [ ] **Kunci konteks `TENANT_ID` dan `USER_TIER` didefinisikan di satu tempat** dan diimpor di mana-mana — salah ketik pada kunci akan merusak isolasi secara diam-diam
- [ ] **Pengujian integrasi mencakup upaya lintas tenant** — pastikan upaya kebocoran mendapat hasil kosong, bukan akses

## Anti-pola khusus multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Caching tanpa prefiks tenant.** Cache hit untuk tenant A dikembalikan
  ke tenant B. Mudah terlewat saat peninjauan kode; tangkap dengan aturan lint
  yang mewajibkan `keyGenerator` pada `@Cacheable`.
- **Provider kontekstual `Singleton`.** Instance tenant pertama
  di-cache selamanya. Selalu gunakan `Scope.Request`.
- **Koneksi database per tenant tanpa batas pool.** Sebuah pod
  dengan 100 tenant × pool max 20 = 2_000 koneksi; Postgres
  menolak setelah beberapa ratus koneksi.
- **`@BypassRLS` tanpa jejak audit.** Gunakan dekorator audit per metode
  yang mencatat setiap pemanggilan bypass.
- **`tenantId` dari header.** Mudah dipalsukan. Selalu turunkan dari
  klaim JWT yang bertanda tangan.

## Lihat juga {#see-also}

- [Tumpukan layanan API](./api-service.md) — basis yang diperluas oleh resep ini
- [DI / Injeksi Kontekstual](../di/contextual-injection.md) — pola yang mendasarinya
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` untuk kunci per tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — paket bertingkat
