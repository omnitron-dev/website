---
sidebar_position: 1
id: "tr/auth/permissions"
slug: "/tr/docs/auth/permissions"
title: "İzinler"
description: "İzin kalıplarının paylaşılan erişim çekirdeğinde nasıl eşleştiğini ve bir uygulamanın sonucu nerede zorunlu kılması gerektiğini inceleyin."
locale: "tr"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# İzinler {#permissions}

İzin eşleştirme [paylaşılan erişim çekirdeğinde](./access-policy.md) uygulanır.
Netron'un `@Auth({ permissions })` yapısı **açık** eşleştirme kullanır. Uygulama
politikaları ise `access/permissions` varsayılanı olan **hiyerarşik** eşleştirmeyi seçebilir.
Bu sayfadaki örnekler aktarım kapılarını ve uygulama kataloglarını açıklar;
süpervizörün operatör rolleri ayrı bir politika olarak kalır.

## Gramer {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Belirteç    | Örnekler                                  | Notlar                                        |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Üst düzey alan                                |
| `resource`  | `users`, `shops`, `employees`             | Kapsam içindeki varlık                        |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Kaynak üzerindeki eylem                       |
| `sub`       | `own`, `assigned`                         | İsteğe bağlı daraltma (örn. `posts.edit.own`) |

Uygulamaya ait bir kayıt defteri için örnek anahtarlar:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Joker Karakterler {#wildcards}

Bir joker karakter izni vermek, bu ön ekle eşleşen tüm anahtarlara yetki verir.

| Verilen              | Yetkilendirdikleri                                                  |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Her kapsamdaki tüm izinler (sahip rolü için ayrılmıştır)            |
| `admin.*`            | `admin.` ile başlayan her anahtar (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                             |

Sondaki `.*`, açık (ve tek) joker karakter biçimidir: ön ek genişletmesinin
uygulanması için verilen girdinin `.*` ile bitmesi gerekir. **Açık modda**
yıldız içermeyen yalın bir ön ek (`admin.users`) **yalnızca** `admin.users`
tam anahtarını yetkilendirir — altındaki anahtarları dolaylı olarak vermez.
"Bunun altındaki her şey" anlamını kastettiğinizde `.*` ifadesini açıkça yazın.

## Birleştirme {#composition}

`@Auth({permissions})` içinde iki izin listeleyen bir yöntem
varsayılan olarak *her ikisini de* gerektirir:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

*Herhangi biri* semantiği için `BuiltInPolicies.requireAnyPermission` politikasını
`PolicyEngine` üzerine kaydedin ve üretilen adıyla referans verin. `@Auth`
dekoratörünün `policies` alanı hiçbir zaman satır içi politika nesneleri
almaz; politika **ad dizelerini** (veya bunların `{ all } / { any }` / `and|or|not`
ifadesini) alır:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Daha zengin birleştirme seçenekleri (and / or / not, günün saati, MFA kapıları)
için [ABAC koşulları](./abac-conditions.md) sayfasına bakın.

## Eşleştirici {#matcher}

`permissionMatches(granted, required)` şu durumlarda true döner:

1. `granted === '*'` (tam joker karakter)
2. `granted === required` (tam eşleşme)
3. `granted` ifadesi `.*` ile biter ve `required` bu ön ekle başlar
   (örn. `admin.users.*`, `admin.users.ban` iznini kapsar)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Eşleştirici [`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`) içinde yer alır. `hasPermission(grantedPermissions, required)`
bunu verilen bir küme üzerinde uygular (verilen herhangi bir girdi `required`
iznini kapsadığında true döner). `@Auth({ permissions })`, her biri bu eşleştirici
üzerinden çözümlenen listelenmiş izinlerin **tümünü** gerektirir.

## Kapsamlar {#scopes}

Hazır olarak iki kapsam sunulur; her ikisi de eşleştiriciyi,
kayıt defteri yapısını ve geçersiz kılma mekanizmasını paylaşır — yalnızca
iznin nerede saklandığı konusunda farklılık gösterirler.

| Kapsam      | Depolama                                       | Dekoratör                         |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Org kapsamlı dekoratör bir `OrgIdResolver` kabul eder; böylece tek bir
izin, çağrının argümanlarından çıkarılan belirli bir organizasyona uygulanır:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Doğrulama {#validation}

Bir rol tanımında başvurulan her izin anahtarı, yazma zamanında
kayıt defterine göre doğrulanır:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole`, bilinmeyen herhangi bir anahtarda tüm mutasyonu
reddeder — kayıt defteri tek doğruluk kaynağıdır ve yazım hataları asla
kalıcılık katmanına ulaşmaz.

## Ayrıca Bakınız {#see-also}

- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — tek bir kullanıcıya
  rolünü yükseltmeden ek izinler verme.
- [ABAC koşulları](./abac-conditions.md) — izin dışı kapılar
  (zaman penceresi, MFA, IP).
- [Zihinsel model](./mental-model.md) — katmanların nasıl bir araya geldiği.
