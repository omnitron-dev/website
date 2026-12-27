---
id: "id/titan/modules/rls"
slug: "/id/docs/titan/modules/rls"
title: "Guard konteks RLS"
description: "Dekorator guard konteks bawaan, semantik bypass-nya, dan batasannya dengan kebijakan database."
locale: "id"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# Guard konteks RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` adalah titik masuk publik untuk dekorator
guard. Meskipun jalurnya demikian, modul ini tidak mengekspor `RlsModule` untuk
didaftarkan. Dekorator tersebut langsung membaca konteks `@kysera/rls` saat ini.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

Tetapkan konteks tepercaya sebelum memanggil metode. Konteks yang diberikan
dari data permintaan yang belum terverifikasi bukanlah batas otorisasi.

## Guard dan perilaku {#guards-and-behaviour}

| Ekspor | Pemeriksaan |
| --- | --- |
| `RequireRlsContext(options?)` | Konteks ada, ditambah persyaratan user, tenant, role, dan permission yang dipilih |
| `RequireUser()` | Konteks memiliki user |
| `RequireTenant()` | Konteks memiliki tenant |
| `RequireRole(role)` | Konteks memiliki user dan role yang disebutkan |
| `RequirePermission(permission)` | Konteks memiliki user dan permission yang disebutkan |
| `RequireAdmin()` | Konteks ditandai secara eksplisit sebagai `auth.isSystem`; string role `admin` saja tidak cukup |
| `RlsProtected(message?)` | Terdapat konteks RLS apa pun |
| `getRlsGuardRequirements(target, key)` | Membaca metadata guard yang dideklarasikan |
| `RlsGuardError` | Error yang dilempar ketika persyaratan guard tidak terpenuhi |
| `RLS_GUARD_METADATA_KEY` | Kunci metadata yang berisi persyaratan yang dideklarasikan |

`RequireRlsContextOptions` menerima `requireUser`, `requireTenant`,
`roles`, `permissions`, dan `message`. Di dalam `roles` dan `permissions`,
implementasi menerima **salah satu** entri yang cocok. Menyertakan kedua grup
mengharuskan masing-masing grup lolos. Konteks tepercaya dengan `auth.isSystem`
**melewati pemeriksaan ini**.

Wrapper ini bersifat asinkron. Gunakan await pada metode yang dijaga guard
dan uji panggilan yang diterima maupun yang ditolak.

## Tiga batasan terpisah {#three-separate-boundaries}

1. [Autentikasi RPC](../netron/authentication.md) menetapkan identitas.
2. Guard konteks mengontrol apakah sebuah metode boleh dijalankan dalam konteks tersebut.
3. [RLS Database](./database.mdx) membatasi baris yang dibaca atau ditulis.

Dekorator saja tidak memasang kebijakan baris database, memulai
transaksi, atau menyebarkan identitas melintasi panggilan jarak jauh. Uji
isolasi tenant pada batas repositori, termasuk skenario tanpa konteks dan
permintaan lintas-tenant.

[Bridge RLS](../../auth/rls-bridge.md) yang lebih luas merupakan proposal desain
untuk komposisi. Ekstensi versi izin dan pelacakan aktivitasnya terpisah dari
guard bawaan ini.
