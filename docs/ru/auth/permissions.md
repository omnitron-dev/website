---
sidebar_position: 1
id: "ru/auth/permissions"
slug: "/ru/docs/auth/permissions"
title: "Разрешения"
description: "Узнайте, как сопоставляются шаблоны разрешений в общем ядре доступа и где приложение должно обеспечивать применение результата."
locale: "ru"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Разрешения {#permissions}

Сопоставление разрешений реализовано в [общем ядре доступа](./access-policy.md).
Декоратор `@Auth({ permissions })` в Netron использует **явное** сопоставление. Политики приложения
могут выбирать **иерархическое** сопоставление — поведение по умолчанию для `access/permissions`.
Примеры на этой странице описывают транспортные шлюзы и каталоги приложений;
операторские роли супервизора остаются отдельной политикой.

## Грамматика {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Токен       | Примеры                                   | Примечания                                              |
|-------------|-------------------------------------------|---------------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Домен верхнего уровня                                   |
| `resource`  | `users`, `shops`, `employees`             | Сущность внутри области (`scope`)                       |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Действие над ресурсом                                   |
| `sub`       | `own`, `assigned`                         | Необязательное уточнение (например, `posts.edit.own`)   |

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

Выдача подстановочного знака разрешает каждый ключ, соответствующий префиксу.

| Выдано               | Разрешает                                                                     |
|----------------------|-------------------------------------------------------------------------------|
| `*`                  | Любое разрешение во всех областях (зарезервировано для роли владельца)        |
| `admin.*`            | Любой ключ, начинающийся с `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                      |

Завершающий суффикс `.*` — это явная (и единственная) форма подстановочного знака:
выданная запись должна заканчиваться на `.*`, чтобы применялось раскрытие префикса.
Голый префикс без звёздочки (`admin.users`) в **явном режиме** разрешает **только**
точный ключ `admin.users` — он не выдаёт неявно расположенные ниже ключи.
Указывайте `.*` явно, когда имеете в виду «всё, что находится ниже».

## Композиция {#composition}

Метод, в котором указаны два разрешения в `@Auth({permissions})`,
по умолчанию требует *оба*:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Для семантики *любого из* зарегистрируйте `BuiltInPolicies.requireAnyPermission`
в `PolicyEngine` и ссылайтесь на него по сгенерированному имени. Поле
`policies` в `@Auth` принимает **строки с именами** политик (или выражение
`{ all } / { any }` / `and|or|not` из них), и никогда не принимает
встроенные объекты политик:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Подробнее о более гибкой композиции (and / or / not, время суток, проверки MFA) см. в разделе [Условия ABAC](./abac-conditions.md).

## Механизм сопоставления {#matcher}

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

Механизм сопоставления находится в
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). Функция `hasPermission(grantedPermissions, required)`
применяет его ко всему набору выданных разрешений (возвращает true, когда хотя бы одна выданная запись
покрывает `required`). Декоратор `@Auth({ permissions })` требует **все**
перечисленные разрешения, каждое из которых проверяется через этот механизм.

## Области действия {#scopes}

Из коробки поставляются две области действия; обе используют общий механизм сопоставления,
структуру реестра и механизм переопределений — они различаются лишь тем,
где хранится выданное разрешение.

| Область     | Хранилище                                      | Декоратор                         |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Декоратор уровня организации принимает `OrgIdResolver`, чтобы одно
разрешение применялось к конкретной организации, извлечённой из
аргументов вызова:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Валидация {#validation}

Каждый ключ разрешения, указанный в определении роли,
проверяется по реестру во время записи:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

Методы `createRole` / `updateRole` отклоняют всю мутацию при наличии любого
неизвестного ключа — реестр служит источником истины, и опечатки
никогда не попадают на уровень хранения.

## См. также {#see-also}

- [Переопределения для отдельных пользователей](./overrides.md) — дополнительные разрешения для
  конкретного пользователя без повышения его роли.
- [Условия ABAC](./abac-conditions.md) — проверки, не связанные с разрешениями
  (временное окно, MFA, IP).
- [Ментальная модель](./mental-model.md) — как устроена композиция слоёв.
