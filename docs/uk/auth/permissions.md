---
sidebar_position: 1
id: "uk/auth/permissions"
slug: "/uk/docs/auth/permissions"
title: "Дозволи"
description: "Перевірте, як шаблони дозволів зіставляються у спільному ядрі доступу та де застосунок має забезпечувати виконання результату."
locale: "uk"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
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

| Токен       | Приклади                                  | Примітки                                         |
|-------------|-------------------------------------------|--------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Домен верхнього рівня                            |
| `resource`  | `users`, `shops`, `employees`             | Сутність усередині області                       |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Дія над ресурсом                                 |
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

## Шаблони підстановки {#wildcards}

Надання шаблону підстановки авторизує кожен ключ, що відповідає префіксу.

| Надано               | Авторизує                                                                  |
|----------------------|----------------------------------------------------------------------------|
| `*`                  | Усі дозволи в кожній області (зарезервовано для ролі власника)             |
| `admin.*`            | Усі ключі, що починаються з `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                   |

Кінцевий суфікс `.*` є явною (і єдиною) формою шаблону підстановки:
наданий запис має закінчуватися на `.*`, щоб застосовувалося розширення за префіксом.
Голий префікс без зірочки (`admin.users`) у **явному режимі** авторизує **лише**
точний ключ `admin.users` — він не надає неявно
ключів під ним. Явно вказуйте `.*`, коли маєте на увазі «усе, що нижче за цим рівнем».

## Композиція {#composition}

Метод, у якому в `@Auth({permissions})` перелічено два дозволи,
типово вимагає *обидва*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Для семантики *будь-якого з* зареєструйте `BuiltInPolicies.requireAnyPermission`
у `PolicyEngine` та посилайтеся на нього за згенерованим іменем.
Поле `policies` декоратора `@Auth` приймає **рядки з іменами** політик (або
вираз `{ all } / { any }` / `and|or|not` із них), але ніколи
вбудовані об’єкти політик:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Див. [умови ABAC](./abac-conditions.md) для розширенішої
композиції (and / or / not, час доби, перевірки MFA).

## Механізм зіставлення {#matcher}

`permissionMatches(granted, required)` повертає true, коли:

1. `granted === '*'` (повний шаблон підстановки)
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

Функція зіставлення міститься в
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
застосовує її до набору наданих дозволів (повертає true, якщо будь-який наданий запис
охоплює `required`). `@Auth({ permissions })` вимагає **усі**
перелічені дозволи, кожен із яких перевіряється через цей механізм зіставлення.

## Області дії {#scopes}

:::caution{title="Шаблон на рівні застосунку"}
`@omnitron-dev/access` та `@omnitron-dev/titan` постачають механізм зіставлення дозволів
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) і шлюз
`@Auth({ permissions, policies })` у Netron. Декоратори, прив’язані до області дії
(`@RequirePlatformPermission`, `@RequireOrgPermission`), таблиці ролей і
константи каталогів (`PLATFORM_PERMISSIONS`) — це **шаблони рівня застосунку**,
які ви визначаєте поверх цих примітивів; вони не входять до готових експортів пакета.
:::

Типова мультиорендна структура визначає дві області дії застосунку, які спільно використовують
один і той самий механізм зіставлення, структуру реєстру та механізм перевизначень, відрізняючись лише тим, де
зберігається кожен наданий дозвіл:

| Область дії | Типове сховище застосунку                           | Приклад власного декоратора      |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

Коли ви реалізуєте у своєму застосунку декоратор для області організації, зробіть так, щоб він приймав
`OrgIdResolver`, аби один ключ дозволу обмежувався організацією, витягнутою
з аргументів виклику:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Валідація {#validation}

Перевіряйте кожен ключ дозволу, на який посилається мутація ролі в застосунку,
за каталогом вашого застосунку, використовуючи `isValidPermissionKey` із
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Відхиляйте всю мутацію створення або оновлення ролі у сервісі вашого застосунку
за наявності будь-якого невідомого ключа — каталог є єдиним джерелом істини, тож друкарські помилки ніколи
не потраплять до сховища.

## Дивіться також {#see-also}

- [Перевизначення для окремих користувачів](./overrides.md) — додаткові дозволи для
  окремого користувача без підвищення його ролі.
- [Умови ABAC](./abac-conditions.md) — перевірки, не пов’язані з дозволами
  (часове вікно, MFA, IP).
- [Ментальна модель](./mental-model.md) — як поєднуються шари.
