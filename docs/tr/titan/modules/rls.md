---
id: "tr/titan/modules/rls"
slug: "/tr/docs/titan/modules/rls"
title: "RLS bağlam koruyucuları"
description: "Sunulan bağlam koruyucu dekoratörleri, atlama semantiği ve veritabanı politikalarıyla olan sınırı."
locale: "tr"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# RLS bağlam koruyucuları {#rls-context-guards}

`@omnitron-dev/titan/module/rls`, koruyucu dekoratörler için genel bir giriş
noktasıdır. Yoluna rağmen, kaydedilecek bir `RlsModule` dışa aktarmaz.
Dekoratörler geçerli `@kysera/rls` bağlamını doğrudan okur.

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

Metodu çağırmadan önce güvenilir bir bağlam oluşturun. Doğrulanmamış istek
verilerinden sağlanan bir bağlam, yetkilendirme sınırı değildir.

## Koruyucular ve davranış {#guards-and-behaviour}

| Dışa Aktarım | Kontrol |
| --- | --- |
| `RequireRlsContext(options?)` | Bağlam mevcuttur; ayrıca seçilen kullanıcı, kiracı, rol ve izin gereksinimleri kontrol edilir |
| `RequireUser()` | Bağlam bir kullanıcıya sahiptir |
| `RequireTenant()` | Bağlam bir kiracıya sahiptir |
| `RequireRole(role)` | Bağlam bir kullanıcıya ve belirtilen role sahiptir |
| `RequirePermission(permission)` | Bağlam bir kullanıcıya ve belirtilen izne sahiptir |
| `RequireAdmin()` | Bağlam açıkça `auth.isSystem` olarak işaretlenmiştir; yalnızca `admin` rol dizesi yeterli değildir |
| `RlsProtected(message?)` | Herhangi bir RLS bağlamı mevcuttur |
| `getRlsGuardRequirements(target, key)` | Bildirilen koruyucu meta verilerini okur |
| `RlsGuardError` | Bir koruyucu gereksinimi karşılanmadığında fırlatılan hata |
| `RLS_GUARD_METADATA_KEY` | Bildirilen gereksinimleri içeren meta veri anahtarı |

`RequireRlsContextOptions`, `requireUser`, `requireTenant`, `roles`,
`permissions` ve `message` seçeneklerini kabul eder. Uygulama, `roles` ve
`permissions` içinde eşleşen **herhangi bir** girdiyi kabul eder. Her iki
grubun da sağlanması durumunda her grubun geçmesi gerekir. `auth.isSystem`
özelliğine sahip güvenilir bir bağlam **bu kontrolleri atlar**.

Sarmalayıcı asenkrondur. Korunan metotların tamamlanmasını bekleyin ve hem
kabul edilen hem de reddedilen çağrıları test edin.

## Netron kimlik doğrulamasını RLS bağlamına köprüleme {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (ve `@omnitron-dev/titan-database/rls`),
kimliği doğrulanmış bir Netron `AuthContext` nesnesini bir `@kysera/rls`
yürütme kapsamına eşleyen çalışma zamanı yardımcılarını dışa aktarır:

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

Eşlenmiş `RLSContext` nesnesine doğrudan ihtiyaç duyduğunuzda
`mapAuthToRLSContext(auth, options?)` kullanın ve `withSystemRLSContext`
yardımcısını denetlenmiş dahili işlerle sınırlandırın.

## Üç ayrı sınır {#three-separate-boundaries}

1. [RPC kimlik doğrulaması](../netron/authentication.md) kimliği belirler.
2. Bağlam koruyucusu, bir metodun o bağlamda yürütülüp yürütülemeyeceğini kontrol eder.
3. [Veritabanı RLS'si](./database.mdx) okunan veya yazılan satırları kısıtlar.

Tek başına bir dekoratör veritabanı satır politikalarını kurmaz, bir işlem
başlatmaz veya kimliği uzak bir çağrı boyunca yaymaz. Eksik bağlam ve
kiracılar arası istekler dahil olmak üzere kiracı izolasyonunu depo
sınırında test edin.

Daha kapsamlı [RLS köprüsü](../../auth/rls-bridge.md), bileşim için bir
tasarım önerisidir. İzin sürümü ve etkinlik izleme uzantıları, bu sunulan
koruyuculardan ayrıdır.
