---
sidebar_position: 2
id: "tr/auth/overrides"
slug: "/tr/docs/auth/overrides"
title: "Kullanıcı Bazlı Geçersiz Kılmalar"
description: "Rol varsayılanlarının yanında tekil bir izni verme veya reddetmeye yönelik tasarım önerisi."
locale: "tr"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Kullanıcı Bazlı Geçersiz Kılmalar {#per-user-overrides}

:::caution{title="Tasarım RFC'si"}
Rol varsayılanlarının üzerine eklenen kullanıcı bazlı izin geçersiz kılmaları, planlanan yetkilendirme yığınının bir parçasıdır. Günümüzdeki Omnitron yalnızca `(user, role)` bilgisini saklar; aşağıdaki geçersiz kılma tablosu ve birleştirme kuralları hedef tasarımı ifade eder.
:::

Bir kullanıcının **etkin izin kümesi** şunların birleşimidir:

1. Sahip olduğu her rolün varsayılan izinleri VE
2. Doğrudan kendisine tanımlanan tüm **özel izinler**.

Geçersiz kılma katmanı yalnızca ekleme yapacak şekilde çalışır — geçersiz kılmalar yalnızca
EKLEME yapabilir; rolden türetilen bir izni kaldırmak için tekil bir girdiyi
olumsuzlamak yerine kullanıcının rolünü değiştirin. Bu yaklaşım, "çözümleme"
yolunu beklenmedik çıkarma semantiği olmadan tek bir küme birleşimi olarak korur.

## Geçersiz kılmalar neden var {#why-overrides-exist}

Geçersiz kılmalar olmasaydı, bir moderatöre tek bir ekstra yetkinlik
— örneğin `admin.security.alerts` — vermenin tek yolu onu, tüm `admin.security.*`
paketini beraberinde getiren `security` katmanına yükseltmek olurdu. Geçersiz
kılmalar, yan etkiler olmaksızın bu daha dar niyeti ifade etmeyi sağlar.

## İki kapsam, özdeş yapı {#two-scopes-identical-shape}

| Kapsam       | Depolama sütunu                             | Servis                                   |
|--------------|---------------------------------------------|------------------------------------------|
| Platform     | `users.customPermissions: string[]`         | `UserPermissionService`                  |
| Organizasyon | `employees.customPermissions: string[]`     | `EmployeePermissionService`              |

Her servis aynı üç işlemi sunar:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Her mutasyon atomik olarak üç şey yapar:

1. İzin anahtarını kanonik kayıt defterine göre **doğrular**
   (`isValidPlatformPermission` / `isValidOrgPermission`). Yazım hataları reddedilir.
2. **Bir denetim günlüğü satırı yazar** (`actorType: 'admin'`,
   `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Hedefin izin sürümünü artırır**; böylece elindeki her aktif erişim belirteci
   bir sonraki istekte bayatlar ve yenileme akışı güncel kümeyle yeni bir belirteç üretir.

## Çözümleme {#resolution}

`auth.service.signin` / `refresh` hem rolden türetilen kümeyi hem de
geçersiz kılmaları okur ve birleşimi JWT içine işler:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

Aynı yapı `DynamicPolicyService.loadPermissions` aracılığıyla organizasyon
kapsamında da geçerlidir.

## Canlı yayılım {#live-propagation}

Bir izin verme veya geri alma işlemi `AuthService.bumpPermissionVersion(userId)`
çağrısını tetikler ve bu da Redis'teki `omni:perm-v:{userId}` sayacını artırır.
Kimliği doğrulanmış her çağrıda çağırma sarmalayıcısı
([RLS köprüsü → permVer zorunluluğu](./rls-bridge.md)) JWT'deki `pv`
talebini canlı sayaçla karşılaştırır:

- Eşitse → istek devam eder.
- Belirteç anlık görüntüsü eskiyse → `PERMISSION_VERSION_STALE` (401).
  İstemcinin yenileme belirteci akışı güncel kümeyle yeni bir JWT üretir;
  orijinal istek otomatik olarak yeniden denenir. Yeniden oturum açma gerekmez.

Yayılım penceresi tek bir RPC gidiş-dönüş süresiyle sınırlıdır.

## Yönetici RPC yüzeyi {#admin-rpc-surface}

Platform tarafındaki uç noktalar `UsersService` üzerinde yer alır ve
`admin.users.permissions` iznine bağlıdır (kayıt defterinde `critical` olarak
tanımlanmıştır — genel bir `admin` rolü bunu varsayılan olarak devralmaz,
operatörün açıkça vermesi gerekir):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Organizasyon tarafındaki uç noktalar `Organizations` üzerinde yer alır ve
rol atamanın kullandığı aynı `org.roles.assign` iznini kullanır
(çalışan bazlı geçersiz kılmalar, bir organizasyon içindeki rol atamayla aynı
yetki yüzeyine sahiptir):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Ayrıca bakınız {#see-also}

- [İzinler](./permissions.md) — kayıt defteri, dilbilgisi, eşleştirici.
- [RLS köprüsü](./rls-bridge.md) — permVer sayacı + çağırma sarmalayıcısı.
- [Denetim izi](./audit-trail.md) — her mutasyonun yazdığı kayıtlar.
