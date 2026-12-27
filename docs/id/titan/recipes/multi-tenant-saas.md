---
sidebar_position: 6
id: "id/titan/recipes/multi-tenant-saas"
slug: "/id/docs/titan/recipes/multi-tenant-saas"
title: "SaaS Multi-tenant"
description: "Basis data terisolasi per tenant (RLS), injeksi kontekstual per tenant, pembatasan laju cakupan tenant."
locale: "id"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# SaaS Multi-tenant {#multi-tenant-saas}

Backend SaaS di mana satu proses melayani banyak tenant dan **tidak
boleh** membocorkan data di antara mereka. Tiga primitif inti membuat
hal ini aman dan ergonomis:

1. **Row-level security pada basis data.** Setiap kueri secara
   otomatis dibatasi pada tenant saat ini.
2. **Injeksi kontekstual di dalam kontainer DI.** Token layanan yang
   sama dapat me-resolve provider per tenant yang berbeda tanpa
   diketahui oleh kode Anda.
3. **Pembatasan laju (rate limit) cakupan tenant.** Paket free / pro /
   enterprise berlaku per tenant, bukan per proses.

Resep ini memperluas [tumpukan layanan API](./api-service.md) —
baca panduan tersebut terlebih dahulu; perbedaan di sini adalah
pola isolasi tenant yang dilapiskan di atasnya.

## Bentuk arsitektur {#shape}

- **Identitas → tenant.** JWT membawa `tenantId`; middleware autentikasi
  mengaturnya pada konteks permintaan.
- **RLS di setiap kueri.** `@Policy`, `@Filter`, `@Allow`, `@Deny`
  pada repositori membatasi hasil berdasarkan `tenantId`.
- **Resolusi per tenant.** Token `STORAGE` me-resolve ke S3 untuk
  tenant enterprise, dan disk lokal untuk paket free — kode yang sama,
  backend yang berbeda.
- **Batas berjenjang.** Batas laju setiap tenant mencerminkan paket
  mereka.
- **Kunci cache per tenant.** Kunci cache menyertakan prefiks tenant
  sehingga pembacaan tidak pernah melintasi batas tenant.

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

## Mengatur konteks tenant {#setting-the-tenant-context}

Langkah middleware autentikasi kustom yang, setelah verifikasi JWT,
menetapkan `tenantId` pada konteks permintaan:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Pasang sebagai middleware Netron (atau di adaptor transport Anda),
sehingga berjalan sebelum setiap metode `@Service`.

## DI per tenant — provider kontekstual {#per-tenant-di--contextual-providers}

Tujuannya: satu token `STORAGE` me-resolve ke S3 untuk tenant
enterprise dan disk lokal untuk paket free — kode layanan yang sama,
backend berbeda, tanpa pernyataan `if` yang bocor ke logika bisnis.

`createContextAwareProvider` adalah helper identitas di atas
antarmuka `ContextAwareProvider` — sebuah objek tunggal dengan
metode `provide(context)` dan guard opsional `canProvide(context)`
(`createContextAwareProvider` di `packages/titan/src/nexus/context.ts`).
**Tidak ada** array `strategies` dan **tidak ada** kunci `factory`;
percabangan berada di dalam `provide`, dan tenant dibaca dari
`metadata` konteks resolusi:

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

Tenant masuk ke `context.metadata` karena
`ContextManager.createResolutionContext` menggabungkan
`ContextProvider` yang aktif ke dalam `metadata` (sehingga `TENANT_ID`
yang diatur middleware Anda, ditambah `ContextKeys.Tenant` bawaan,
terlihat di sana). Kelas `ResolutionStrategy` bawaan (`TenantStrategy`,
dll.) adalah mekanisme **terpisah** — `ContextManager.selectProvider()`
menggunakannya untuk memilih di antara *beberapa* provider terdaftar;
kelas-kelas tersebut tidak diteruskan ke `createContextAwareProvider`.

Resolve `storageProvider` dalam **`Scope.Request`** agar callback
`provide` berjalan ulang di setiap permintaan (sebuah `Singleton`
akan meng-cache backend tenant pertama untuk semua orang). Lihat
[DI / Injeksi Kontekstual](../di/contextual-injection.md) untuk model
provider kontekstual lengkap, `@InjectContext`, dan cara menulis
`ResolutionStrategy` kustom.

## RLS di setiap repositori {#rls-on-every-repository}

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

Konteks RLS dibuat dengan `rlsContext.runAsync(...)` (dari
`@kysera/rls`) di sekitar kueri — pasang dari middleware autentikasi
Anda sehingga setiap permintaan berjalan di dalam konteks tenant-nya:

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

> Penegakan RLS memerlukan plugin `rlsPlugin` Kysera untuk aktif pada
> koneksi (tambahkan ke `kysera.plugins`). Dekorator `@Policy`/`@Filter`/
> `@Allow`/`@Deny` mendeklarasikan aturan; plugin tersebut yang menegakkannya.

## Kunci cache cakupan tenant {#tenant-scoped-cache-keys}

Callback `keyGenerator`/`tags` milik `@Cacheable` menerima **argumen
metode** (`(...args)`), bukan konteks ambien. Jadi `tenantId` yang
menjadi prefiks kunci harus dapat dijangkau dari argumen — kontrak
paling sederhana adalah meneruskannya secara eksplisit:

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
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

Kunci cache diberi prefiks `tenantId`; cache hit untuk tenant A
**tidak dapat** dikembalikan ke tenant B. (Jika Anda lebih suka
menurunkan tenant dari konteks permintaan alih-alih parameter, baca
dari `ContextManager` nexus di dalam badan metode dan bangun kunci
dengan `keyPrefix` + handle cache per panggilan alih-alih
`keyGenerator`.)

## Pembatasan laju berjenjang tenant {#tenant-tier-rate-limits}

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

Di dalam layanan Anda. `@RateLimit` hanya menerima satu objek opsi;
`keyGenerator` menerima argumen metode (bukan konteks), dan `tier`
adalah string nama paket. Teruskan tenant (dan paketnya yang sudah
di-resolve) sebagai argumen:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Dekorator ini juga membutuhkan limiter yang diinjeksi sebagai
> `__rateLimitService__` (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — lihat
> tumpukan layanan API — jika tidak, ia akan mengizinkan setiap
> permintaan secara diam-diam.

## Catatan penghubungan lintas modul {#cross-module-wiring-notes}

| Aspek                            | Detail penghubungan                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Propagasi konteks                | Dua konteks berbeda: `ContextManager` nexus (diatur di middleware) memberi masukan ke `ResolutionStrategy` + DI per tenant; konteks autentikasi `@kysera/rls` (diatur melalui `rlsContext.runAsync`) memberi masukan ke aturan RLS `@Filter`/`@Allow`. Kunci cache/rate-limit berasal dari argumen metode |
| Bypass RLS                       | `@BypassRLS` bersifat struktural — setiap kasus penggunaan memerlukan justifikasi tertulis; pasangkan dengan log audit |
| Prefiks kunci cache              | Selalu sertakan tenant ke dalam `keyGenerator` (dari argumen metode) — jangan pernah membuat kunci hanya dengan id mentah |
| Basis data per tenant (lanjutan) | Untuk isolasi fisik, daftarkan beberapa koneksi bernama (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + provider kontekstual memilih koneksi yang tepat |
| Kunci pembatasan laju            | Kunci cakupan tenant mencegah satu tenant menghabiskan kuota tenant lain                            |
| Klaim JWT                        | `tenantId` dan `tier` harus berupa klaim yang ditandatangani pada JWT — tidak boleh dipasok oleh klien |
| Kemurnian strategi               | `applies`/`select` pada `ResolutionStrategy` (dan `provide` pada provider) harus berupa fungsi murni dari konteks — efek samping membuatnya tidak dapat diuji dan bergantung pada urutan |

## Daftar periksa produksi {#production-checklist}

- [ ] **JWT membawa `tenantId` dan `tier` sebagai klaim yang ditandatangani** (bukan dipasok lewat header)
- [ ] **Setiap repositori memiliki `@Filter` untuk cakupan tenant** ATAU `@BypassRLS` yang dijustifikasi
- [ ] **Setiap kunci cache menyertakan prefiks tenant** — tanpa pengecualian
- [ ] **Kunci pembatasan laju menyertakan prefiks tenant** — sama halnya
- [ ] **`STORAGE` (atau provider kondisional tenant lainnya) di-resolve per permintaan** (cakupan per permintaan) — `Singleton` akan meng-cache instans tenant pertama untuk semua orang
- [ ] **Kueri lintas tenant (alur admin) diaudit** — setiap pemanggilan `@BypassRLS` dicatat dalam log
- [ ] **Kunci konteks `TENANT_ID` dan `USER_TIER` didefinisikan di satu tempat** dan diimpor di mana-mana — salah ketik pada kunci akan merusak isolasi secara diam-diam
- [ ] **Uji integrasi mencakup upaya lintas tenant** — pastikan upaya kebocoran mendapatkan hasil kosong, bukan akses

## Anti-pola khusus multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Caching tanpa prefiks tenant.** Cache hit untuk tenant A
  dikembalikan ke tenant B. Mudah terlewat dalam tinjauan kode; tangkap
  dengan aturan lint yang mewajibkan `keyGenerator` pada `@Cacheable`.
- **Provider kontekstual `Singleton`.** Instans tenant pertama
  di-cache selamanya. Selalu gunakan `Scope.Request`.
- **Koneksi basis data per tenant tanpa batas pool.** Sebuah pod
  dengan 100 tenant × pool maks 20 = 2.000 koneksi; Postgres
  menolak setelah beberapa ratus koneksi.
- **`@BypassRLS` tanpa jejak audit.** Gunakan dekorator audit per
  metode yang mencatat setiap pemanggilan bypass.
- **`tenantId` dari header.** Mudah dipalsukan. Selalu turunkan dari
  klaim JWT yang ditandatangani.

## Lihat juga {#see-also}

- [Tumpukan layanan API](./api-service.md) — basis yang diperluas oleh resep ini
- [DI / Injeksi Kontekstual](../di/contextual-injection.md) — pola yang mendasarinya
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` untuk kunci per tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — paket berjenjang
