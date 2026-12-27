---
sidebar_position: 1
id: "uk/auth/permissions"
slug: "/uk/docs/auth/permissions"
title: "Дозволи"
description: "Перевірте, як зіставляються шаблони дозволів у спільному ядрі доступу та де застосунок має забезпечувати виконання результату."
locale: "uk"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Дозволи {#permissions}

Зіставлення дозволів реалізовано у [спільному ядрі доступу](./access-policy.md).
Декоратор `@Auth({ permissions })` у Netron використовує **явне** зіставлення. Політики застосунку
можуть обирати **ієрархічне** зіставлення, яке є типовим для `access/permissions`.
Приклади на цій сторінці описують транспортні шлюзи та каталоги застосунку;
ролі операторів супервізора залишаються окремою політикою.

## Граматика {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Токен       | Приклади                                  | Примітки                                           |
|-------------|-------------------------------------------|----------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Домен верхнього рівня                              |
| `resource`  | `users`, `shops`, `employees`             | Сутність у межах області дії                       |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Дія над ресурсом                                   |
| `sub`       | `own`, `assigned`                         | Необов’язкове уточнення (наприклад, `posts.edit.own`) |

Приклади ключів для реєстру, що належить застосунку:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Символи підстановки {#wildcards}

Надання символу підстановки авторизує кожен ключ, що відповідає префіксу.

| Надано               | Авторизує                                                                       |
|----------------------|---------------------------------------------------------------------------------|
| `*`                  | Усі дозволи в кожній області дії (зарезервовано для ролі власника)              |
| `admin.*`            | Усі ключі, що починаються з `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                        |

Кінцевий `.*` є явною (і єдиною) формою символу підстановки:
наданий запис має закінчуватися на `.*`, щоб застосовувалося розгортання за префіксом.
Голий префікс без зірочки (`admin.users`) у **явному режимі** авторизує **лише**
точний ключ `admin.users` — він не надає неявно ключів
нижчого рівня. Явно вказуйте `.*`, коли маєте на увазі «усе в цьому розділі».

## Композиція {#composition}

Метод, у якому перелічено два дозволи в `@Auth({permissions})`,
типово вимагає *обидва*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Для семантики *будь-якого з* зареєструйте `BuiltInPolicies.requireAnyPermission`
у `PolicyEngine` та посилайтеся на нього за згенерованим іменем. Поле
`policies` у `@Auth` приймає **рядки з іменами** політик (або
вираз `{ all } / { any }` / `and|or|not` із них), але ніколи не
вбудовані об’єкти політик:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Дивіться [умови ABAC](./abac-conditions.md), щоб дізнатися про розширеніші можливості
композиції (and / or / not, час доби, перевірки MFA).

## Функція зіставлення {#matcher}

`permissionMatches(granted, required)` повертає true, коли:

1. `granted === '*'` (повний символ підстановки)
2. `granted === required` (точний збіг)
3. `granted` закінчується на `.*`, а `required` починається з цього префікса
   (наприклад, `admin.users.*` охоплює `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Функція зіставлення розташована в
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
застосовує її до набору наданих дозволів (повертає true, коли будь-який наданий запис
охоплює `required`). `@Auth({ permissions })` вимагає **усі**
перелічені дозволи, кожен із яких перевіряється через цю функцію зіставлення.

## Області дії {#scopes}

З коробки доступні дві області дії; обидві спільно використовують функцію зіставлення,
структуру реєстру та механізм перевизначень — вони відрізняються лише тим,
де зберігається наданий дозвіл.

| Область дії | Сховище                                               | Декоратор                         |
|-------------|-------------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`      | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Декоратор для області дії організації приймає `OrgIdResolver`, завдяки чому окремий
дозвіл застосовується до конкретної організації, видобутої з
аргументів виклику:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Валідація {#validation}

Кожен ключ дозволу, на який посилається визначення ролі,
проходить валідацію за реєстром під час запису:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` відхиляють усю мутацію за наявності будь-якого
невідомого ключа — реєстр є єдиним джерелом істини, і друкарські помилки
ніколи не потрапляють на рівень збереження.

## Дивіться також {#see-also}

- [Індивідуальні перевизначення для користувачів](./overrides.md) — додаткові дозволи для
  окремого користувача без підвищення його ролі.
- [Умови ABAC](./abac-conditions.md) — перевірки, не пов’язані з дозволами
  (часове вікно, MFA, IP).
- [Ментальна модель](./mental-model.md) — як поєднуються шари.
