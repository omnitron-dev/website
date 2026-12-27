---
sidebar_position: 50
id: "tr/titan/migrations/auth-1-to-2"
slug: "/tr/docs/titan/migrations/auth-1-to-2"
title: "Auth v1 → v2 Geçişi"
description: "Bir uygulamanın planlanan yetkilendirme modeline taşınmasına yönelik tasarım önerisi."
locale: "tr"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Geçiş: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="Tasarım RFC'si"}
Bu geçiş planı, [Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) altında belgelenen planlanmış yetkilendirme yığınına eşlik eder. Birleşik izin motoru, `pv` claim'i ve RLS köprüsü hedef mimarilerdir; mevcut Omnitron derlemesinin fiilen kullanıma aldığı değişiklikler değildir. Aşağıdaki adımları, bu yığını benimseyen bir platform ekibine vereceğiniz yükseltme sözleşmesi olarak değerlendirin.
:::

Auth yüzeyi; birleşik bir izin motoru, dekoratör facade'ları, kullanıcı bazlı geçersiz kılmalar, canlı `permVer` yayılımı ve daha sıkı bir RLS katmanlaması kazandı. Ağ düzeyindeki JWT yapısı bir yeni claim (`pv`) ile genişledi; diğer her şey geriye dönük uyumludur veya codemod ile dönüştürülebilir.

Bu sayfa, birleştirme öncesi yüzeyden yükseltme yapan mevcut bir uygulama için çağrı noktası değişikliklerini listeler.

## Özet {#tldr}

| Önce                                                            | Sonra                                                                              |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Servis metodu `this.requirePermission(actor, orgId, 'shops.create')` | (kademeli olarak) RPC üzerinde `@RequireOrgPermission('org.shops.create')`; servis katmanı korumasını derinlemesine savunma olarak koruyun |
| Frontend `user.platformRole === 'admin'`                        | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`          |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`           | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`            |
| Üç dosyada satır içi `ADMIN_ROLES = ['admin','superadmin']`     | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                  |

## İzin dizeleri {#permission-strings}

İzin anahtarları değişmedi. Küme BÜYÜDÜ (yeni girdiler:
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate`, tüm `org.*` kayıt defteri); eski
anahtarlar hâlâ çalışmaktadır. Eşleştirici artık tüm kapsamlarda
tutarlıdır — joker karakterler (`admin.*`) ve hiyerarşik ön ek izinleri
(`admin.users`, `admin.users.ban` iznini verir) platform ve org
genelinde birebir aynı şekilde çalışır.

## Dekoratör facade'ları {#decorator-façades}

`@RequirePlatformPermission` ve `@RequireOrgPermission`
dekoratörleri şunlara derlenir:

| Dekoratör                                     | Karşılığı                                                    |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | OR bileşimi (platform || org)                                |

Geçiş mekaniktir. Önceden hazırlanmış codemod
(`scripts/migrate-auth-decorators.mjs` içinde) her iki biçimi de işler —
ya da sadece `@Public({ auth: { ` ifadesini grep ile arayıp elle yeniden yazın;
platform varyantı açık ara en yaygın olanıdır.

## `permVer` JWT claim'i {#permver-jwt-claim}

Erişim belirteci bir claim kazandı:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

`pv` kontrolü **yapmayan** doğrulayıcılar çalışmaya devam eder; bu
alan yoksayılır. `@yourorg/auth-utils` içindeki
`createRlsInvocationWrapper` yapısını kullanan doğrulayıcılar ise
bir `permVerRedis` istemcisi geçtikleri anda `pv` zorunluluğunu
yerleşik olarak edinir.

İstemci tarafındaki bir işleyici
`PERMISSION_VERSION_STALE` (401) hatasını `TOKEN_EXPIRED` ile aynı şekilde ele almalıdır —
yenileme akışını tetikleyin, çağrıyı yeniden deneyin. Standart
uygulama, Netron RPC sarmalayıcınızdaki mevcut 401'de-yenile
mantığına üç satır ekler.

## Kullanıcı bazlı izin geçersiz kılmaları {#per-user-permission-overrides}

Yeni yüzey; mevcut uygulamaların yapması gereken bir geçiş yoktur —
geçersiz kılmaları benimsemek tamamen eklemelidir. İlgili parçalar:

- DB: `users.customPermissions: jsonb` (migration 045).
- Servis: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `UsersService` üzerinde `admin.users.permissions` ile korunan
  `adminListUserPermissions` / `adminGrantUserPermission` /
  `adminRevokeUserPermission` / `adminSetUserPermissions`.
- `EmployeePermissionService` aracılığıyla `employees.customPermissions`
  üzerinde birebir aynı org-kapsamı biçimi.

Çalışma zamanı akışı için [Kullanıcı bazlı geçersiz kılmalar](../../auth/overrides.md)
sayfasına bakın.

## RLS eklentisi ayrımı {#rls-plugin-split}

Düzeltme öncesindeki tekil `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })` yerine iki eklenti örneği gelir:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Uygulamanızda kimliği doğrulanmış bir bağlam olmadan STRICT
tablolara (`audit_logs`, `platform_roles`, `users`, `user_sessions`,
`organization_roles`) erişen arka plan çalışanları veya betikler varsa,
bunların mutlaka bir `'system'` rol bağlamına girmesi GEREKİR —
eksik bağlam üzerinden önceki sessiz atlama artık yoktur.

Köprü sözleşmesi ve `'system'` kaçış yolu için
[RLS köprüsü](../../auth/rls-bridge.md) sayfasına bakın.

## Frontend {#frontend}

Sunumsal geçitler iki ilkel bileşene ayrıldı:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

`/admin` bölüm geçidi en etkili geçişti —
önceden `moderator` ve `security` rollerini dışarıda bırakan sabit
kodlanmış bir `['admin','superadmin']` rol kümesiydi; artık yaygın
admin izinlerinden herhangi birini kabul eden `PermissionGuard`, bu
bölümü en az bir admin yetkisine sahip her katmana açmaktadır.

## DTO'lar — kaldırılan actor alanları {#dtos--removed-actor-fields}

Tüm `admin*` RPC DTO'larından `adminId: string` alanı kaldırıldı.
Aynı durum `getProfile` / `getProfileByUsername` /
`getFollowers` / `getFollowing` üzerindeki `viewerId` için de geçerlidir.
Sunucu, aktörü doğrulanan JWT üzerinden `actorId()` ile türetir —
artık bir istemcinin başka bir admin olarak hareket ettiğini iddia etmesinin
bir yolu yoktur.

İstemciniz bu alanları gönderiyorsa, yeni DTO'lar bunları
zod sınırında reddeder; alanı çağrıdan silmeniz yeterlidir.

## Hızlı doğrulama kontrolü {#quick-sanity-check}

Yükseltmeden sonra her backend şunları yapmalıdır:

1. omnitron üzerinden hatasız başlatılmalıdır.
2. `/health` üzerinde `HTTP 200` döndürmelidir.
3. İLK kimliği doğrulanmış çağrıda ya hiçbir şey (sorunsuz yol) YA DA
   Redis'e ulaşılamıyorsa `auth.session.fail_open` (MED-2 telemetri etiketi)
   yazan bir günlük kaydı oluşturmalıdır.

Bir rol değiştiği anda `PERMISSION_VERSION_STALE` (401) alınması
yeni normaldir — istemci yenileme belirteci akışı bunu şeffaf bir
şekilde yönetir.
