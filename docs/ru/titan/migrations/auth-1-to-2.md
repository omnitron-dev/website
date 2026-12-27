---
sidebar_position: 50
id: "ru/titan/migrations/auth-1-to-2"
slug: "/ru/docs/titan/migrations/auth-1-to-2"
title: "Миграция Auth с v1 на v2"
description: "Проектное предложение по переводу приложения на планируемую модель авторизации."
locale: "ru"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Миграция: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="Проектный RFC"}
Этот план миграции дополняет планируемый стек авторизации, описанный в разделе [Аутентификация и авторизация](../../auth/index.md). Единый движок разрешений, claim `pv` и мост RLS — это целевая архитектура, а не изменения, уже реализованные в текущей сборке Omnitron. Рассматривайте описанные ниже шаги как контракт обновления, который вы передали бы команде платформы при переходе на этот стек.
:::

Подсистема Auth получила единый движок разрешений, фасады декораторов, переопределения для отдельных пользователей, динамическое распространение `permVer` и более строгую уровневую модель RLS. В формате JWT на уровне передачи данных появилось одно новое поле (`pv`); всё остальное обратно совместимо или переносится автоматически с помощью codemod-скриптов.

На этой странице перечислены изменения в местах вызова для существующего приложения, обновляющегося с версии API до унификации.

## Краткая сводка {#tldr}

| Было                                                            | Стало                                                                              |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Сервисный метод `this.requirePermission(actor, orgId, 'shops.create')` | (постепенно) `@RequireOrgPermission('org.shops.create')` на уровне RPC; сохраняйте проверку на уровне сервиса в качестве эшелонированной защиты |
| На фронтенде `user.platformRole === 'admin'`                      | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| На фронтенде `<RoleGuard roles={['admin','superadmin']}>`        | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| Встроенный `ADMIN_ROLES = ['admin','superadmin']` в трёх файлах | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## Строки разрешений {#permission-strings}

Ключи разрешений не изменились. Набор РАСШИРИЛСЯ (добавились записи:
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate`, а также весь реестр `org.*`); старые
ключи продолжают работать. Механизм сопоставления теперь согласован
во всех областях видимости — шаблоны подстановки (`admin.*`) и
иерархические префиксные права (`admin.users` предоставляет
`admin.users.ban`) работают одинаково как на уровне платформы, так и на
уровне организации.

## Фасады декораторов {#decorator-façades}

Декораторы `@RequirePlatformPermission` и `@RequireOrgPermission`
компилируются в следующие конструкции:

| Декоратор                                     | Базовая конструкция                                          |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | Составной оператор ИЛИ (platform || org)                     |

Миграция выполняется механически. Готовый codemod (в
`scripts/migrate-auth-decorators.mjs`) обрабатывает оба варианта —
либо вы можете просто найти вхождения `@Public({ auth: { ` через
`grep` и переписать их вручную; платформенный вариант встречается
намного чаще остальных.

## Claim `permVer` в JWT {#permver-jwt-claim}

В токен доступа добавлено одно поле:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Верификаторы, которые **не** проверяют `pv`, продолжат работать как
прежде: это поле просто игнорируется. Верификаторы, использующие
`createRlsInvocationWrapper` из `@yourorg/auth-utils`, получают
принудительную проверку `pv` «из коробки» сразу после передачи
клиента `permVerRedis`.

Клиентский обработчик должен воспринимать ошибку
`PERMISSION_VERSION_STALE` (401) так же, как и `TOKEN_EXPIRED`:
запускать процесс обновления токена и повторять вызов. Каноническая
реализация добавляет три строки к существующей логике обновления
по коду 401 в вашей обёртке RPC Netron.

## Переопределение разрешений для отдельных пользователей {#per-user-permission-overrides}

Новый функционал; существующим приложениям не требуется миграция —
внедрение переопределений является исключительно аддитивным.
Основные компоненты:

- БД: `users.customPermissions: jsonb` (миграция 045).
- Сервис: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission`
  / `adminRevokeUserPermission` / `adminSetUserPermissions`
  в `UsersService`, защищённые разрешением `admin.users.permissions`.
- Аналогичная структура на уровне организации в
  `employees.customPermissions` через `EmployeePermissionService`.

Подробнее о работе во время выполнения см. в разделе
[Переопределения для отдельных пользователей](../../auth/overrides.md).

## Разделение плагина RLS {#rls-plugin-split}

Единый плагин `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })`, использовавшийся до исправления,
заменяется двумя экземплярами плагина:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Если в вашем приложении есть фоновые воркеры или скрипты,
обращающиеся к таблицам уровня STRICT (`audit_logs`, `platform_roles`,
`users`, `user_sessions`, `organization_roles`) без
аутентифицированного контекста, они ОБЯЗАНЫ входить в контекст роли
`'system'` — прежний неявный обход проверки из-за отсутствующего
контекста больше не работает.

Контракт моста и обходной путь через `'system'` описаны в разделе
[Мост RLS](../../auth/rls-bridge.md).

## Фронтенд {#frontend}

Ограничения отображения разделены на два примитива:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Наиболее заметной частью миграции стал ограничитель раздела `/admin`:
раньше в нём использовался жёстко заданный набор ролей
`['admin','superadmin']`, который отсекал роли `moderator` и
`security`; теперь `PermissionGuard` с проверкой `anyOf` по общим
правам администратора открывает доступ к разделу для каждого уровня,
обладающего хотя бы одним административным полномочием.

## DTO — удалённые поля субъекта {#dtos--removed-actor-fields}

Из каждого `admin*` RPC DTO удалено поле `adminId: string`.
То же самое касается поля `viewerId` в `getProfile` /
`getProfileByUsername` / `getFollowers` / `getFollowing`. Сервер
извлекает субъекта из проверенного JWT с помощью `actorId()` — у
клиента больше нет возможности заявить, что он действует от имени
другого администратора.

Если ваш клиент отправлял эти поля, новые DTO отклонят их на
границе валидации zod; просто удалите соответствующее поле из вызова.

## Быстрая проверка работоспособности {#quick-sanity-check}

После обновления каждый бэкенд должен:

1. Запускаться через omnitron без ошибок.
2. Возвращать `HTTP 200` по маршруту `/health`.
3. При ПЕРВОМ аутентифицированном вызове либо ничего не записывать в
   журнал (штатный сценарий), либо выводить запись
   `auth.session.fail_open`, если Redis недоступен (тег телеметрии
   MED-2).

Ошибка `PERMISSION_VERSION_STALE` (401) в момент изменения роли — это
новое ожидаемое поведение: клиентский механизм обновления токена
обрабатывает её прозрачно.
