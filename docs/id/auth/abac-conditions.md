---
sidebar_position: 3
id: "id/auth/abac-conditions"
slug: "/id/docs/auth/abac-conditions"
title: "Kondisi ABAC"
description: "Evaluasi kebijakan akses kontekstual (jendela waktu, aturan IP, batas laju, feature flag, dan predikat kustom) dengan PolicyEngine dan @Auth."
locale: "id"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Kondisi ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies`, dan `@Auth({ policies })`
diimplementasikan dan diberlakukan di `@omnitron-dev/titan/netron/auth`. Ketika
pemeriksaan peran + izin saja tidak cukup — ketika akses juga bergantung pada
**kapan**, **di mana**, atau **seberapa baru pemanggil diautentikasi** — daftarkan
kebijakan ABAC bawaan atau kustom pada `PolicyEngine`.

`PolicyDefinition` adalah fungsi asinkron bernama dan bebas efek samping yang
menerima `ExecutionContext` permintaan dan mengembalikan `PolicyDecision`.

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

| Factory                                          | Nama kebijakan yang dihasilkan / tujuan                                |
|--------------------------------------------------|------------------------------------------------------------------------|
| `requireAuth()`                                   | Menolak pemanggil anonim                                               |
| `requireRole(role)`                               | Memerlukan satu peran tunggal                                          |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Menggabungkan beberapa peran                                           |
| `requirePermission(perm)`                         | Memerlukan satu izin tunggal (mendukung wildcard)                      |
| `requireAnyPermission([…])`                       | Salah satu dari izin yang ditentukan                                   |
| `requirePermissionPattern(pattern)`               | Mencocokkan izin pemanggil terhadap pola glob/regex                    |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                       |
| `requireTimeWindow(start, end, tz?)`              | Jendela waktu dalam sehari (`cacheable: false`)                        |
| `requireBusinessHours(config)`                    | Jendela hari dan jam kerja (`cacheable: false`)                        |
| `requireIP([…])` / `blockIP([…])`                 | Daftar izin IP (`ip:whitelist:...`) / blokir IP (`ip:blacklist:...`)   |
| `requireIPRange(cidr)`                            | Mengizinkan pemanggil dalam blok CIDR                                  |
| `requireAttribute(path, value)`                   | Pencocokan jalur bertitik arbitrer terhadap `ExecutionContext` (mis. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Cakupan OAuth2/OIDC                                                    |
| `rateLimit(maxRequests, windowMs)`                | Batas laju dalam memori per pemanggil (`cacheable: false`)             |
| `requireRateLimit(logger, config)`                | Batas laju yang dapat dikonfigurasi dengan dukungan logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invarian multi-tenant: tenant aktor === tenant sumber daya             |
| `requireEnvironment(env)`                         | Hanya izinkan pada lingkungan penerapan tertentu                       |
| `requireFeatureFlag(flag, enabled?)`              | Gerbang di balik feature flag (`feature:<flag>:<enabled>`)             |

## Kebijakan kustom {#custom-policies}

Kebijakan kustom adalah objek biasa — daftarkan pada PolicyEngine
dan referensikan berdasarkan namanya dari `@Auth`:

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
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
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

> **Setel `cacheable: false` pada kebijakan kustom yang sensitif terhadap waktu dan laju.**
> `PolicyEngine` menyimpan cache keputusan kebijakan selama 60 detik secara default
> kecuali `policy.cacheable === false`. Factory jendela waktu dan batas laju bawaan
> menyetel `cacheable: false` secara otomatis; mengabaikannya pada kebijakan step-up MFA
> kustom atau kebijakan terikat waktu akan membiarkan pemeriksaan yang sudah kedaluwarsa
> tetap lolos hingga 60 detik.

Mesin melakukan short-circuit pada cabang penentu pertama — AND
gagal segera setelah satu leaf menolak, OR berhasil segera setelah
satu leaf mengizinkan.

## Semantik kegagalan {#failure-semantics}

`PolicyDecision.reason` dicatat ke dalam log audit bersama keputusan
`false` sehingga operator melihat gerbang mana yang menolak dan
alasannya. Tampilkan alasan tersebut kepada admin melalui UI log audit
yang sama (lihat [Jejak audit](./audit-trail.md)); jangan pernah
mengirimkannya kembali ke pemanggil — hal tersebut merupakan kebocoran informasi.

## Konfigurasi per panggilan {#per-call-configuration}

Beberapa kebijakan bawaan menerima parameter yang spesifik untuk gerbang tersebut.
`@Auth({ policies })` me-resolve **string nama kebijakan** terhadap
registri `PolicyEngine` — ia tidak menerima objek kebijakan
inline — jadi daftarkan factory berparameter satu kali saat bootstrap,
lalu referensikan dengan nama yang dihasilkan oleh factory tersebut:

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

Setiap factory menurunkan nilai `name`-nya secara deterministik dari
argumennya (lihat kode sumber `BuiltInPolicies`), sehingga instance
yang terdaftar dan referensi `@Auth` tetap sinkron.

## Lihat juga {#see-also}

- [Izin](./permissions.md) — gerbang khusus izin yang lebih sederhana
  yang mencakup ~80% kasus.
- [Penimpaan per pengguna](./overrides.md) — pemberian izin tambahan di
  atas izin turunan peran.
- [Jejak audit](./audit-trail.md) — setiap keputusan kebijakan
  dicatat ke log audit beserta alasan penolakannya.
