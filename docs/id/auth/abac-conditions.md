---
sidebar_position: 3
id: "id/auth/abac-conditions"
slug: "/id/docs/auth/abac-conditions"
title: "Kondisi ABAC"
description: "Evaluasi kebijakan akses kontekstual (jendela waktu, aturan IP, batas laju, feature flag, dan predikat kustom) dengan PolicyEngine dan @Auth."
locale: "id"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Kondisi ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies`, dan `@Auth({ policies })`
diimplementasikan dan diberlakukan di `@omnitron-dev/titan/netron/auth`. Ketika
pemeriksaan peran + izin tidak cukup — yaitu ketika akses juga bergantung pada
**kapan**, **di mana**, atau **seberapa baru pemanggil terautentikasi** — daftarkan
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

`BuiltInPolicies` menyediakan pola-pola umum:

| Factory                                          | Nama kebijakan yang dihasilkan / tujuan                        |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Tolak pemanggil anonim                                         |
| `requireRole(role)`                               | Satu peran diperlukan                                          |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Gabungkan beberapa peran                                       |
| `requirePermission(perm)`                         | Satu izin diperlukan (mendukung wildcard)                      |
| `requireAnyPermission([…])`                       | Salah satu dari izin                                           |
| `requirePermissionPattern(pattern)`               | Cocokkan izin pemanggil dengan pola glob/regex                 |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Jendela waktu harian (`cacheable: false`)                      |
| `requireBusinessHours(config)`                    | Jendela hari dan jam kerja (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                 | Daftar izin IP (`ip:whitelist:...`) / blokir (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Izinkan pemanggil dalam blok CIDR                              |
| `requireAttribute(path, value)`                   | Pencocokan jalur bertitik arbitrer terhadap `ExecutionContext` (mis. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Cakupan OAuth2/OIDC                                            |
| `rateLimit(maxRequests, windowMs)`                | Batas laju dalam memori per pemanggil (`cacheable: false`)     |
| `requireRateLimit(logger, config)`                | Batas laju yang dapat dikonfigurasi berbasis logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invarian multi-tenant: tenant aktor === tenant sumber daya     |
| `requireEnvironment(env)`                         | Hanya izinkan di lingkungan deployment tertentu                |
| `requireFeatureFlag(flag, enabled?)`              | Batasi di balik feature flag (`feature:<flag>:<enabled>`)      |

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

class Transfers {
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

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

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

> **Tetapkan `cacheable: false` pada kebijakan kustom yang sensitif terhadap waktu dan laju.**
> `PolicyEngine` menyimpan keputusan kebijakan dalam cache selama 60 detik secara default kecuali
> `policy.cacheable === false`. Factory jendela waktu dan batas laju bawaan
> menetapkan `cacheable: false` secara otomatis; mengabaikannya pada kebijakan MFA step-up kustom atau
> kebijakan yang terikat waktu akan membuat pemeriksaan yang sudah kedaluwarsa tetap lolos hingga 60 detik.

Mesin melakukan short-circuit pada cabang penentu pertama — AND
gagal segera setelah satu daun menolak, sedangkan OR berhasil segera setelah satu
daun mengizinkan.

## Semantik kegagalan {#failure-semantics}

`enforceMethodAuthorization` membuat `TitanError` (`ErrorCode.FORBIDDEN`)
yang properti `message`-nya adalah `PolicyDecision.reason || 'Access denied by policy'`, dan
transpor HTTP melakukan serialisasi pesan tersebut secara langsung ke dalam respons JSON
HTTP `403`. Jaga agar `PolicyDecision.reason` tetap generik dan aman bagi pemanggil — jangan pernah
memasukkan diagnostik internal, stempel waktu, ambang batas rahasia, atau status akun ke dalam
`reason`. Tempatkan detail khusus operator di `PolicyDecision.metadata` dan log audit Anda
(lihat [Jejak audit](./audit-trail.md)).

## Konfigurasi per panggilan {#per-call-configuration}

Beberapa kebijakan bawaan menerima parameter yang spesifik untuk gerbang tersebut.
`@Auth({ policies })` menyelesaikan **string nama kebijakan** terhadap registri
`PolicyEngine` — tidak menerima objek kebijakan inline —
jadi daftarkan factory berparameter sekali saat bootstrap,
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
argumennya (lihat kode sumber `BuiltInPolicies`), sehingga instance yang terdaftar
dan referensi `@Auth` tetap sinkron.

## Lihat juga {#see-also}

- [Izin](./permissions.md) — gerbang khusus izin yang lebih sederhana
  yang mencakup ~80% kasus.
- [Penimpaan per pengguna](./overrides.md) — pemberian izin tambahan di atas
  izin yang diturunkan dari peran.
- [Jejak audit](./audit-trail.md) — setiap keputusan kebijakan dicatat
  dalam log audit bersama alasan penolakannya.
