---
sidebar_position: 3
id: "id/auth/abac-conditions"
slug: "/id/docs/auth/abac-conditions"
title: "Kondisi ABAC"
description: "Evaluasi kebijakan akses kontekstual (jendela waktu, aturan IP, batas laju, feature flag, dan predikat kustom) dengan PolicyEngine dan @Auth."
locale: "id"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Kondisi ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, dan `BuiltInPolicies` diimplementasikan di
`@omnitron-dev/titan/netron/auth`, sedangkan dekorator `@Auth`, `@Public`, dan `@Service`
berasal dari `@omnitron-dev/titan/decorators`. Ketika pemeriksaan peran
+ izin saja tidak cukup — ketika akses juga bergantung pada **kapan**,
**di mana**, atau **seberapa baru terautentikasi** pemanggilnya — daftarkan
kebijakan ABAC bawaan atau kustom pada `PolicyEngine`.

`PolicyDefinition` adalah fungsi bernama, asinkron, dan bebas efek samping
yang menerima `ExecutionContext` permintaan dan mengembalikan
`PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Kebijakan bawaan {#built-in-policies}

`BuiltInPolicies` menyediakan bentuk-bentuk umum berikut:

| Factory                                          | Nama kebijakan yang dihasilkan / tujuan                        |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Tolak pemanggil anonim                                         |
| `requireRole(role)`                               | Memerlukan satu peran                                          |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Menggabungkan beberapa peran                                   |
| `requirePermission(perm)`                         | Memerlukan satu izin (mendukung wildcard)                      |
| `requireAnyPermission([…])`                       | Salah satu dari izin                                           |
| `requirePermissionPattern(pattern)`               | Cocokkan izin pemanggil dengan wildcard segmen `*` berpemisah titik dua (`[^:]*`, maks. 5 wildcard; metakarakter regex di-escape) |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (hanya `ExecutionContext` manual melalui `policyEngine.evaluate()` — Netron RPC tidak mengisi `context.resource`) |
| `requireTimeWindow(start, end, tz?)`              | Jendela waktu dalam sehari (`cacheable: false`)                |
| `requireBusinessHours(config)`                    | Jendela hari dan jam kerja (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                 | Daftar izinkan IP (`ip:whitelist:...`) / blokir IP (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Izinkan pemanggil dalam blok CIDR                              |
| `requireAttribute(path, value)`                   | Pencocokan jalur bertitik arbitrer terhadap `ExecutionContext` (misalnya `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Cakupan OAuth2/OIDC                                            |
| `rateLimit(maxRequests, windowMs)`                | Batas laju dalam memori per pemanggil (`cacheable: false`)     |
| `requireRateLimit(logger, config)`                | Batas laju yang dapat dikonfigurasi dengan dukungan logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invarian multi-tenant: tenant aktor === tenant sumber daya (hanya `ExecutionContext` manual melalui `policyEngine.evaluate()` — Netron RPC tidak mengisi `context.resource`) |
| `requireEnvironment(env)`                         | Hanya izinkan di lingkungan deploy tertentu (hanya `ExecutionContext` manual melalui `policyEngine.evaluate()` — Netron RPC tidak mengisi `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`              | Batasi akses di balik feature flag (`feature:<flag>:<enabled>`) |

## Kebijakan kustom {#custom-policies}

Kebijakan kustom adalah objek biasa — daftarkan pada
PolicyEngine dan rujuk berdasarkan namanya dari `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Komposisi {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Setel `cacheable: false` pada kebijakan kustom yang sensitif terhadap waktu dan laju.**
> `PolicyEngine` melakukan cache terhadap keputusan kebijakan selama 60 detik secara default kecuali
> `policy.cacheable === false`. Factory jendela waktu dan batas laju bawaan
> menyetel `cacheable: false` secara otomatis; melewatkannya pada MFA step-up kustom atau
> kebijakan terikat waktu akan membuat pemeriksaan yang sudah kedaluwarsa tetap lolos hingga 60 detik.

`or` / `evaluateAny` melakukan short-circuit secara berurutan segera setelah satu cabang mengizinkan;
`and` / `evaluateAll` menjalankan semua cabang secara bersamaan melalui `Promise.all` (**tidak**
melakukan short-circuit).

## Semantik kegagalan {#failure-semantics}

`enforceMethodAuthorization` membentuk `TitanError` (`ErrorCode.FORBIDDEN`)
dengan `message` berupa `PolicyDecision.reason || 'Access denied by policy'`, dan
transportasi HTTP melakukan serialisasi pesan tersebut secara langsung ke respons JSON
HTTP `403`. Jaga agar `PolicyDecision.reason` tetap umum dan aman bagi pemanggil — jangan pernah menaruh
diagnostik internal, stempel waktu, ambang batas rahasia, atau status akun di dalam
`reason`. Tempatkan detail khusus operator di `PolicyDecision.metadata` dan log
audit Anda (lihat [Jejak audit](./audit-trail.md)).

## Konfigurasi per panggilan {#per-call-configuration}

Beberapa kebijakan bawaan menerima parameter yang spesifik terhadap gerbang akses tersebut.
`@Auth({ policies })` me-resolve **string nama kebijakan** terhadap registri
`PolicyEngine` — ia tidak menerima objek kebijakan
inline — jadi daftarkan factory berparameter satu kali saat bootstrap,
lalu rujuk menggunakan nama yang dihasilkan oleh factory tersebut:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Setiap factory menurunkan `name`-nya secara deterministik dari
argumennya (lihat kode sumber `BuiltInPolicies`), sehingga instance
yang terdaftar dan referensi `@Auth` tetap sinkron.

## Lihat juga {#see-also}

- [Izin](./permissions.md) — gerbang khusus izin yang lebih sederhana
  yang mencakup ~80% kasus.
- [Penimpaan per pengguna](./overrides.md) — pemberian izin tambahan di
  atas izin yang berasal dari peran.
- [Jejak audit](./audit-trail.md) — keputusan kebijakan dicatat ke log
  audit melalui `auditLogger.logAuth(...)` (termasuk alasan
  penolakan) ketika instance `AuditLogger` diberikan ke
  `PolicyEngine`.
