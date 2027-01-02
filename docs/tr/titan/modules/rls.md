---
id: "tr/titan/modules/rls"
slug: "/tr/docs/titan/modules/rls"
title: "RLS bağlam koruyucuları"
description: "Sunulan bağlam koruyucu dekoratörleri, atlama (bypass) semantiği ve veritabanı politikalarıyla olan sınır."
locale: "tr"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# RLS bağlam koruyucuları {#rls-context-guards}

`@omnitron-dev/titan/module/rls`, koruyucu dekoratörleri için herkese açık bir giriş noktasıdır. Yoluna rağmen kaydedilecek bir `RlsModule` dışa aktarmaz. Dekoratörler doğrudan mevcut `@kysera/rls` bağlamını okur.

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

Metodu çağırmadan önce güvenilir bir bağlam oluşturun. Doğrulanmamış istek verilerinden sağlanan bir bağlam, bir yetkilendirme sınırı değildir.

## Koruyucular ve davranış {#guards-and-behaviour}

| Dışa Aktarım | Denetim |
| --- | --- |
| `RequireRlsContext(options?)` | Bağlamın varlığını ve seçilen kullanıcı, kiracı (tenant), rol ve izin gereksinimlerini denetler |
| `RequireUser()` | Bağlamda bir kullanıcı olmasını denetler |
| `RequireTenant()` | Bağlamda bir kiracı (tenant) olmasını denetler |
| `RequireRole(role)` | Bağlamda bir kullanıcı ve belirtilen rolün bulunmasını denetler |
| `RequirePermission(permission)` | Bağlamda bir kullanıcı ve belirtilen iznin bulunmasını denetler |
| `RequireAdmin()` | Bağlamın açıkça `auth.isSystem` olarak işaretlenmiş olmasını denetler; yalnızca `admin` rol dizesi yeterli değildir |
| `RlsProtected(message?)` | Herhangi bir RLS bağlamının mevcut olmasını denetler |
| `getRlsGuardRequirements(target, key)` | Bildirilen koruyucu üst verilerini (metadata) okur |
| `RlsGuardError` | Bir koruyucu gereksinimi karşılanmadığında fırlatılan hata |
| `RLS_GUARD_METADATA_KEY` | Bildirilen gereksinimleri içeren üst veri anahtarı |

`RequireRlsContextOptions`, `requireUser`, `requireTenant`, `roles`, `permissions` ve `message` seçeneklerini kabul eder. `roles` ve `permissions` içinde uygulama, eşleşen **herhangi bir** girdiyi kabul eder. Her iki grubun da sağlanması durumunda her bir grubun geçmesi gerekir. `auth.isSystem` özelliğine sahip güvenilir bir bağlam **bu denetimleri atlar**.

Sarmalayıcı asenkrondur. Korunan metotları await ile çağırın ve hem kabul edilen hem de reddedilen çağrıları test edin.

## Netron kimlik doğrulamasını RLS bağlamına köprüleme {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth`, kimliği doğrulanmış bir Netron `AuthContext` nesnesini bir `@kysera/rls` yürütme kapsamına eşleyen çalışma zamanı yardımcılarını dışa aktarır (`@omnitron-dev/titan-database/rls` ayrıca `mapAuthToRLSContext`, `withAuthRLSContext`, `withSystemRLSContext` ve `RlsGuardError` öğelerini yeniden dışa aktarırken `getCurrentRLSAuthContext` ve `type AuthContext` yalnızca `@omnitron-dev/titan/netron/auth` üzerinden dışa aktarılır):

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

Doğrudan eşlenmiş `RLSContext` nesnesine ihtiyaç duyduğunuzda `mapAuthToRLSContext(auth, options?)` fonksiyonunu kullanın ve `withSystemRLSContext` kullanımını yalnızca denetlenmiş dahili işlerle sınırlandırın.

## Üç ayrı sınır {#three-separate-boundaries}

1. [RPC kimlik doğrulaması](../netron/authentication.md) kimliği belirler.
2. Bağlam koruyucusu, bir metodun bu bağlamda çalıştırılıp çalıştırılamayacağını denetler.
3. [Veritabanı RLS](./database.mdx) okunan veya yazılan satırları kısıtlar.

Tek başına bir dekoratör veritabanı satır politikalarını kurmaz, bir işlem (transaction) başlatmaz veya kimliği uzak bir çağrı boyunca yaymaz. Eksik bağlam ve kiracılar arası istekler dahil olmak üzere kiracı yalıtımını depo (repository) sınırında test edin.

Daha kapsamlı [RLS köprüsü](../../auth/rls-bridge.md), bileşim için bir tasarım önerisidir. İzin sürümü ve etkinlik izleme uzantıları, burada sunulan koruyuculardan ayrıdır.
