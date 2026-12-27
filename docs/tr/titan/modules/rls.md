---
id: "tr/titan/modules/rls"
slug: "/tr/docs/titan/modules/rls"
title: "RLS bağlam korumaları"
description: "Sunulan bağlam koruma dekoratörleri, atlama semantikleri ve veritabanı politikalarıyla aralarındaki sınır."
locale: "tr"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# RLS bağlam korumaları {#rls-context-guards}

`@omnitron-dev/titan/module/rls`, koruma (guard) dekoratörleri için
herkese açık bir giriş noktasıdır. Yoluna rağmen kaydedilecek bir
`RlsModule` dışa aktarmaz. Dekoratörler doğrudan mevcut `@kysera/rls`
bağlamını okur.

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

Metodu çağırmadan önce güvenilir bir bağlam oluşturun. Doğrulanmamış
istek verilerinden sağlanan bir bağlam bir yetkilendirme sınırı değildir.

## Korumalar ve davranış {#guards-and-behaviour}

| Dışa Aktarım | Denetim |
| --- | --- |
| `RequireRlsContext(options?)` | Bağlamın varlığını ve seçilen kullanıcı, kiracı (tenant), rol ve izin gereksinimlerini denetler |
| `RequireUser()` | Bağlamın bir kullanıcıya sahip olmasını gerektirir |
| `RequireTenant()` | Bağlamın bir kiracıya (tenant) sahip olmasını gerektirir |
| `RequireRole(role)` | Bağlamın bir kullanıcıya ve belirtilen role sahip olmasını gerektirir |
| `RequirePermission(permission)` | Bağlamın bir kullanıcıya ve belirtilen izne sahip olmasını gerektirir |
| `RequireAdmin()` | Bağlamın açıkça `auth.isSystem` olarak işaretlenmiş olmasını gerektirir; tek başına `admin` rol dizesi yeterli değildir |
| `RlsProtected(message?)` | Herhangi bir RLS bağlamının mevcut olmasını gerektirir |
| `getRlsGuardRequirements(target, key)` | Bildirilen koruma üstverisini (metadata) okur |
| `RlsGuardError` | Bir koruma gereksinimi karşılanmadığında fırlatılan hata |
| `RLS_GUARD_METADATA_KEY` | Bildirilen gereksinimleri içeren üstveri anahtarı |

`RequireRlsContextOptions` seçenekleri olarak `requireUser`, `requireTenant`,
`roles`, `permissions` ve `message` kabul eder. `roles` ve `permissions`
içinde uygulama eşleşen **herhangi bir** girdiyi kabul eder. Her iki grubun da
sağlanması durumunda her iki grubun da geçmesi gerekir. `auth.isSystem`
değerine sahip güvenilir bir bağlam **bu denetimleri atlar**.

Sarmalayıcı asenkrondur. Korunan metotları `await` ile bekleyin ve hem kabul
edilen hem de reddedilen çağrıları test edin.

## Üç ayrı sınır {#three-separate-boundaries}

1. [RPC kimlik doğrulaması](../netron/authentication.md) kimliği belirler.
2. Bir bağlam koruması, bir metodun o bağlamda çalıştırılıp çalıştırılamayacağını kontrol eder.
3. [Veritabanı RLS](./database.mdx) okunan veya yazılan satırları kısıtlar.

Tek başına bir dekoratör veritabanı satır politikaları kurmaz, bir
işlem (transaction) başlatmaz veya kimliği uzak bir çağrı boyunca yaymaz.
Eksik bağlam ve kiracılar arası (cross-tenant) bir istek de dahil olmak üzere
kiracı izolasyonunu repository sınırında test edin.

Daha kapsamlı [RLS köprüsü](../../auth/rls-bridge.md), birleştirme (composition)
için bir tasarım önerisidir. İzin sürümü ve etkinlik izleme uzantıları,
sunulan bu korumalardan ayrıdır.
