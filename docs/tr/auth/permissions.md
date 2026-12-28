---
sidebar_position: 1
id: "tr/auth/permissions"
slug: "/tr/docs/auth/permissions"
title: "İzinler"
description: "İzin desenlerinin paylaşılan erişim çekirdeğinde nasıl eşleştiğini ve bir uygulamanın sonucu nerede zorunlu kılması gerektiğini inceleyin."
locale: "tr"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# İzinler {#permissions}

İzin eşleştirme, [paylaşılan erişim çekirdeğinde](./access-policy.md) uygulanır.
Netron'un `@Auth({ permissions })` dekoratörü **açık** (explicit) eşleştirme kullanır. Uygulama politikaları,
`access/permissions` modülünün varsayılanı olan **hiyerarşik** eşleştirmeyi seçebilir.
Bu sayfadaki örnekler aktarım kapılarını ve uygulama kataloglarını açıklar;
denetleyicinin operatör rolleri ayrı bir politika olarak kalır.

## Gramer {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Belirteç    | Örnekler                                  | Notlar                                                 |
|-------------|-------------------------------------------|--------------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Üst düzey etki alanı                                  |
| `resource`  | `users`, `shops`, `employees`             | Kapsam içindeki varlık                                 |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Kaynak üzerindeki eylem                                |
| `sub`       | `own`, `assigned`                         | İsteğe bağlı daraltma (ör. `posts.edit.own`)           |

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

Bir joker karakter izni vermek, ön ekle eşleşen her anahtarı yetkilendirir.

| Verilen İzin         | Yetkilendirdiği Anahtarlar                                                  |
|----------------------|-----------------------------------------------------------------------------|
| `*`                  | Her kapsamdaki tüm izinler (sahip rolü için ayrılmıştır)                    |
| `admin.*`            | `admin.` ile başlayan her anahtar (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                    |

Sondaki `.*` ifadesi açık (ve tek) joker karakter biçimidir: ön ek
genişletmesinin uygulanması için verilen girdinin `.*` ile bitmesi gerekir.
**Açık modda** yıldızsız yalın bir ön ek (`admin.users`), **yalnızca**
tam olarak `admin.users` anahtarını yetkilendirir — altındaki anahtarları
dolaylı olarak vermez. "Bunun altındaki her şey" demek istediğinizde `.*`
ifadesini açıkça belirtin.

## Bileşim {#composition}

`@Auth({permissions})` içinde iki izin listeleyen bir metot,
varsayılan olarak *her ikisini de* gerektirir:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

*Herhangi biri* semantiği için `PolicyEngine` üzerine `BuiltInPolicies.requireAnyPermission`
politikasını kaydedin ve oluşturulan adıyla referans verin. `@Auth`
dekoratörünün `policies` alanı, asla satır içi politika nesneleri değil,
yalnızca politika **ad dizelerini** (veya bunların `{ all } / { any }` / `and|or|not`
ifadesini) alır:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Daha zengin bileşimler (ve / veya / değil, günün saati, MFA kapıları) için
[ABAC koşullarına](./abac-conditions.md) bakın.

## Eşleştirici {#matcher}

`permissionMatches(granted, required)` şu durumlarda true döndürür:

1. `granted === '*'` (tam joker karakter)
2. `granted === required` (tam eşleşme)
3. `granted` ifadesi `.*` ile bitiyor ve `required` bu ön ekle başlıyorsa
   (ör. `admin.users.*` ifadesi `admin.users.ban` iznini kapsar)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Eşleştirici [`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`) içinde yer alır. `hasPermission(grantedPermissions, required)`
bunu verilen izin kümesi üzerinde uygular (verilen girdilerden herhangi biri
`required` iznini kapsadığında true döner). `@Auth({ permissions })`, her biri bu
eşleştirici üzerinden çözümlenen listelenmiş izinlerin **tümünü** gerektirir.

## Kapsamlar {#scopes}

:::caution{title="Uygulamaya ait desen"}
`@omnitron-dev/access` ve `@omnitron-dev/titan` paketleri izin eşleştiricisini
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) ve Netron'un
`@Auth({ permissions, policies })` kapısını sağlar. Kapsama özgü dekoratörler
(`@RequirePlatformPermission`, `@RequireOrgPermission`), rol tabloları ve
katalog sabitleri (`PLATFORM_PERMISSIONS`), bu temel yapı taşlarının üzerine
tanımladığınız **uygulama katmanı desenleridir** — paketlenmiş dışa aktarımlar değildir.
:::

Yaygın bir çok kiracılı (multi-tenant) yapı, yalnızca her iznin nerede saklandığı
konusunda farklılık gösteren; aynı eşleştiriciyi, kayıt defteri yapısını ve geçersiz
kılma mekanizmasını paylaşan iki uygulama kapsamı tanımlar:

| Kapsam      | Tipik uygulama depolaması                           | Örnek özel dekoratör             |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

Uygulamanızda bir `org` kapsamı dekoratörü uygularken, tek bir izin anahtarının
çağrının argümanlarından çıkarılan bir organizasyona göre kapsamlanması için
`OrgIdResolver` kabul etmesini sağlayın:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Doğrulama {#validation}

Bir uygulama rolü mutasyonunda referans verilen her izin anahtarını,
`@omnitron-dev/access/permissions` içindeki `isValidPermissionKey` kullanarak
uygulamanızın kataloğuna göre doğrulayın:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Bilinmeyen herhangi bir anahtar durumunda uygulama servisinizdeki rol oluşturma
veya rol güncelleme mutasyonunun tamamını reddedin — yazım hatalarının kalıcı
depolamaya asla ulaşmaması için tek doğruluk kaynağı katalogdur.

## Ayrıca Bakınız {#see-also}

- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — rolünü yükseltmeden tek
  bir kullanıcıya ek izinler tanımlama.
- [ABAC koşulları](./abac-conditions.md) — izin dışı kapılar
  (zaman aralığı, MFA, IP).
- [Zihinsel model](./mental-model.md) — katmanların nasıl bir araya geldiği.
