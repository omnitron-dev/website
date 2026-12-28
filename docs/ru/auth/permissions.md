---
sidebar_position: 1
id: "ru/auth/permissions"
slug: "/ru/docs/auth/permissions"
title: "Разрешения"
description: "Узнайте, как сопоставляются шаблоны разрешений в общем ядре доступа и где приложение должно обеспечивать соблюдение результата."
locale: "ru"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Разрешения {#permissions}

Сопоставление разрешений реализовано в [общем ядре доступа](./access-policy.md).
Декоратор `@Auth({ permissions })` в Netron использует **явное** сопоставление. Политики приложения
могут выбирать **иерархическое** сопоставление — поведение по умолчанию для `access/permissions`.
Примеры на этой странице описывают транспортные шлюзы и каталоги приложения;
роли операторов супервизора остаются отдельной политикой.

## Грамматика {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Токен       | Примеры                                   | Примечания                                    |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Домен верхнего уровня                         |
| `resource`  | `users`, `shops`, `employees`             | Сущность внутри области действия              |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Действие над ресурсом                         |
| `sub`       | `own`, `assigned`                         | Необязательное уточнение (напр., `posts.edit.own`) |

Примеры ключей для реестра, принадлежащего приложению:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Подстановочные знаки {#wildcards}

Выдача подстановочного знака авторизует каждый ключ, соответствующий префиксу.

| Выдано               | Авторизует                                                          |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Любое разрешение в любой области действия (зарезервировано для роли владельца) |
| `admin.*`            | Любой ключ, начинающийся с `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                            |

Завершающий `.*` является явной (и единственной) формой подстановочного знака:
выданная запись должна заканчиваться на `.*`, чтобы применялось расширение префикса. Голый
префикс без звёздочки (`admin.users`) в **явном режиме** авторизует **только**
точный ключ `admin.users` — он не выдаёт неявно ключи,
расположенные ниже него. Явно указывайте `.*`, когда подразумеваете «всё, что находится
ниже».

## Композиция {#composition}

Метод, перечисляющий два разрешения в `@Auth({permissions})`,
по умолчанию требует *оба*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Для семантики *любого из* зарегистрируйте `BuiltInPolicies.requireAnyPermission`
в `PolicyEngine` и сошлитесь на него по сгенерированному имени. Поле
`policies` в `@Auth` принимает **строки с именами** политик (или
выражение `{ all } / { any }` / `and|or|not` из них), но никогда
не встроенные объекты политик:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Подробнее о более гибкой композиции (and / or / not, время суток,
проверки MFA) смотрите в разделе [Условия ABAC](./abac-conditions.md).

## Сопоставитель {#matcher}

`permissionMatches(granted, required)` возвращает true, когда:

1. `granted === '*'` (полный подстановочный знак)
2. `granted === required` (точное совпадение)
3. `granted` заканчивается на `.*`, а `required` начинается с этого префикса
   (например, `admin.users.*` покрывает `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Сопоставитель находится в
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
применяет его ко всему множеству выданных разрешений (возвращает true, если хотя бы одна выданная запись
покрывает `required`). `@Auth({ permissions })` требует **все**
перечисленные разрешения, каждое из которых проверяется через этот сопоставитель.

## Области действия {#scopes}

:::caution{title="Паттерн уровня приложения"}
`@omnitron-dev/access` и `@omnitron-dev/titan` поставляют сопоставитель разрешений
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) и шлюз Netron
`@Auth({ permissions, policies })`. Декораторы для конкретных областей действия
(`@RequirePlatformPermission`, `@RequireOrgPermission`), таблицы ролей и
константы каталога (`PLATFORM_PERMISSIONS`) — это **паттерны уровня приложения**,
которые вы определяете поверх этих примитивов; они не являются готовыми экспортами пакета.
:::

Распространённая мультитенантная схема определяет две области действия приложения, которые разделяют
один и тот же сопоставитель, структуру реестра и механизм переопределений, отличаясь только тем, где
хранится каждое выданное разрешение:

| Область действия | Типичное хранилище приложения                     | Пример пользовательского декоратора |
|------------------|---------------------------------------------------|-------------------------------------|
| `platform`       | `users.platformRole` + `users.customPermissions`  | `@RequirePlatformPermission(p)`     |
| `org`            | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`      |

При реализации декоратора уровня организации в приложении сделайте так, чтобы он принимал
`OrgIdResolver` — тогда один ключ разрешения ограничивается организацией, извлечённой
из аргументов вызова:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Валидация {#validation}

Проверяйте каждый ключ разрешения, упоминаемый в мутации ролей приложения,
по каталогу вашего приложения с помощью `isValidPermissionKey` из
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Отклоняйте всю мутацию создания или обновления роли в сервисе вашего приложения
при любом неизвестном ключе — каталог является источником истины, поэтому опечатки никогда
не попадут в постоянное хранилище.

## Смотрите также {#see-also}

- [Переопределения на уровне пользователя](./overrides.md) — дополнительные разрешения для
  отдельного пользователя без изменения его роли.
- [Условия ABAC](./abac-conditions.md) — ограничения, не связанные с разрешениями
  (временное окно, MFA, IP).
- [Ментальная модель](./mental-model.md) — как слои сочетаются между собой.
