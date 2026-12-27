---
sidebar_position: 3
id: "id/auth/abac-conditions"
slug: "/id/docs/auth/abac-conditions"
title: "Kondisi ABAC"
description: "Proposal desain untuk mengevaluasi aturan akses kontekstual seperti rentang waktu, kondisi jaringan, dan autentikasi terbaru."
locale: "id"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Kondisi ABAC {#abac-conditions}

:::caution{title="RFC Desain"}
Kondisi ABAC (gerbang waktu dalam sehari, IP, dan MFA terbaru) merupakan bagian dari tumpukan otorisasi yang direncanakan. Omnitron saat ini belum mengevaluasi predikat atribut permintaan; bentuk kebijakan di bawah ini adalah desain target.
:::

Saat pemeriksaan peran + izin saja tidak cukup — ketika akses juga
bergantung pada **kapan**, **di mana**, atau **seberapa baru pemanggil
terautentikasi** — tulis kebijakan ABAC.

`PolicyDefinition` adalah fungsi bernama yang asinkron dan bebas efek
samping yang menerima `ExecutionContext` permintaan dan mengembalikan
`PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Kebijakan bawaan {#built-in-policies}

`BuiltInPolicies` menyediakan bentuk-bentuk umum berikut:

| Factory                                          | Tujuan                                                         |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Tolak pemanggil anonim                                         |
| `requireRole(role)`                              | Satu peran diperlukan                                          |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Gabungkan beberapa peran                                       |
| `requirePermission(perm)`                        | Satu izin diperlukan (mendukung wildcard)                      |
| `requireAnyPermission([…])`                      | Salah satu dari izin                                           |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Rentang waktu dalam sehari                                     |
| `requireIP([…])` / `blockIP([…])`                | Daftar izin / blokir IP                                        |
| `requireAttribute(path, value)`                  | Pencocokan jalur bertitik arbitrer terhadap `ExecutionContext` (misalnya `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Cakupan OAuth2/OIDC                                            |
| `rateLimit(maxRequests, windowMs)`               | Batas laju per pemanggil (kebijakan mengembalikan penolakan saat melebihi kuota) |
| `requireTenantIsolation()`                       | Invarian multi-tenant: tenant aktor === tenant sumber daya     |
| `requireEnvironment(env)`                        | Hanya izinkan di lingkungan deployment tertentu                |
| `requireFeatureFlag(flag, enabled?)`             | Batasi di balik feature flag                                   |

## Kebijakan kustom {#custom-policies}

Kebijakan kustom adalah objek biasa — daftarkan pada
PolicyEngine dan referensikan berdasarkan namanya dari `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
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

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

Mesin melakukan short-circuit pada cabang penentu pertama — AND
gagal segera setelah satu leaf menolak, OR berhasil segera setelah
satu leaf mengizinkan.

## Semantik kegagalan {#failure-semantics}

`PolicyDecision.reason` dicatat ke dalam log audit bersama keputusan
`false` agar operator melihat gerbang mana yang menolak dan alasannya.
Tampilkan alasan tersebut kepada admin melalui UI log audit yang sama
(lihat [Jejak audit](./audit-trail.md)); jangan pernah mengirimkannya
kembali ke pemanggil — itu adalah kebocoran informasi.

## Konfigurasi per panggilan {#per-call-configuration}

Beberapa kebijakan bawaan menerima parameter khusus untuk gerbang
tersebut. `@Auth({ policies })` me-resolve **string nama kebijakan**
terhadap registri `PolicyEngine` — ia tidak menerima objek kebijakan
inline — sehingga daftarkan factory berparameter satu kali saat bootstrap,
lalu referensikan dengan nama yang dihasilkan factory tersebut:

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
- [Penimpaan per pengguna](./overrides.md) — pemberian izin tambahan
  di atas izin yang diturunkan dari peran.
- [Jejak audit](./audit-trail.md) — setiap keputusan kebijakan dicatat
  dalam log audit beserta alasan penolakannya.
