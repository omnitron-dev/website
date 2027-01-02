---
id: "id/titan/modules/rls"
slug: "/id/docs/titan/modules/rls"
title: "Penjaga konteks RLS"
description: "Dekorator penjaga konteks yang tersedia, semantik bypass-nya, dan batasannya dengan kebijakan basis data."
locale: "id"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# Penjaga konteks RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` adalah titik masuk publik untuk dekorator
penjaga. Terlepas dari jalurnya, modul ini tidak mengekspor `RlsModule` untuk didaftarkan.
Dekorator tersebut membaca konteks `@kysera/rls` saat ini secara langsung.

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

Tetapkan konteks yang tepercaya sebelum memanggil metode. Konteks yang diberikan
dari data permintaan yang tidak terverifikasi bukanlah batas otorisasi.

## Penjaga dan perilaku {#guards-and-behaviour}

| Ekspor | Pemeriksaan |
| --- | --- |
| `RequireRlsContext(options?)` | Konteks ada, ditambah persyaratan pengguna, tenant, peran, dan izin yang dipilih |
| `RequireUser()` | Konteks memiliki pengguna |
| `RequireTenant()` | Konteks memiliki tenant |
| `RequireRole(role)` | Konteks memiliki pengguna dan peran yang disebutkan |
| `RequirePermission(permission)` | Konteks memiliki pengguna dan izin yang disebutkan |
| `RequireAdmin()` | Konteks secara eksplisit ditandai `auth.isSystem`; string peran `admin` saja tidak cukup |
| `RlsProtected(message?)` | Konteks RLS apa pun tersedia |
| `getRlsGuardRequirements(target, key)` | Membaca metadata penjaga yang dideklarasikan |
| `RlsGuardError` | Error yang dimunculkan ketika persyaratan penjaga tidak terpenuhi |
| `RLS_GUARD_METADATA_KEY` | Kunci metadata yang berisi persyaratan yang dideklarasikan |

`RequireRlsContextOptions` menerima `requireUser`, `requireTenant`,
`roles`, `permissions`, dan `message`. Di dalam `roles` dan `permissions`,
implementasinya menerima **salah satu** entri yang cocok. Memberikan kedua grup
mengharuskan setiap grup lolos pemeriksaan. Konteks tepercaya dengan `auth.isSystem`
**melewati pemeriksaan ini**.

Wrapper ini bersifat asinkron. Lakukan await pada metode yang dijaga dan uji baik panggilan yang diterima
maupun yang ditolak.

## Menghubungkan autentikasi Netron ke konteks RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` mengekspor helper runtime yang memetakan
`AuthContext` Netron yang terautentikasi ke dalam cakupan eksekusi `@kysera/rls`
(`@omnitron-dev/titan-database/rls` juga mengekspor ulang `mapAuthToRLSContext`,
`withAuthRLSContext`, `withSystemRLSContext`, dan `RlsGuardError`, sementara
`getCurrentRLSAuthContext` dan `type AuthContext` hanya diekspor dari
`@omnitron-dev/titan/netron/auth`):

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

Gunakan `mapAuthToRLSContext(auth, options?)` saat Anda memerlukan objek `RLSContext`
yang dipetakan secara langsung, dan batasi `withSystemRLSContext` hanya untuk pekerjaan internal yang diaudit.

## Tiga batasan terpisah {#three-separate-boundaries}

1. [Autentikasi RPC](../netron/authentication.md) menetapkan identitas.
2. Penjaga konteks mengontrol apakah sebuah metode boleh dijalankan dalam konteks tersebut.
3. [RLS Basis Data](./database.mdx) membatasi baris yang dibaca atau ditulis.

Dekorator saja tidak memasang kebijakan baris basis data, memulai
transaksi, atau menyebarkan identitas melintasi panggilan jarak jauh. Uji isolasi
tenant di batas repositori, termasuk konteks yang hilang dan permintaan
lintas-tenant.

[Jembatan RLS](../../auth/rls-bridge.md) yang lebih luas adalah sebuah proposal desain
untuk komposisi. Ekstensi versi-izin dan pelacakan aktivitasnya
terpisah dari penjaga yang tersedia ini.
