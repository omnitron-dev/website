---
sidebar_position: 50
id: "uk/titan/migrations/auth-1-to-2"
slug: "/uk/docs/titan/migrations/auth-1-to-2"
title: "Міграція Auth v1 → v2"
description: "Проєктна пропозиція щодо переведення застосунку на заплановану модель авторизації."
locale: "uk"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Міграція: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="Проєктний RFC"}
Цей план міграції супроводжує запланований стек авторизації, описаний у розділі [Автентифікація та авторизація](../../auth/index.md). Єдиний рушій дозволів, claim `pv` та міст RLS — це цільова архітектура, а не зміни, які вже розгорнуті в поточній збірці Omnitron. Розглядайте наведені нижче кроки як контракт оновлення, який ви передали б команді платформи під час впровадження цього стеку.
:::

Інтерфейс Auth отримав єдиний рушій дозволів, фасади декораторів, індивідуальні перевизначення на рівні користувача, оперативне поширення `permVer` та суворіше рівневе розмежування RLS. У мережевому форматі JWT з'явився один новий claim (`pv`); усе інше є зворотно сумісним або піддається автоматичній міграції за допомогою codemod.

На цій сторінці наведено зміни в місцях виклику (call-site) для наявного застосунку, що оновлюється з інтерфейсу, який використовувався до уніфікації.

## Стисло {#tldr}

| Було                                                            | Стало                                                                              |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Метод сервісу `this.requirePermission(actor, orgId, 'shops.create')` | (поступово) `@RequireOrgPermission('org.shops.create')` на RPC; залиште перевірку на рівні сервісу як додатковий захист |
| Фронтенд `user.platformRole === 'admin'`                        | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`          |
| Фронтенд `<RoleGuard roles={['admin','superadmin']}>`           | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`            |
| Вбудоване визначення `ADMIN_ROLES = ['admin','superadmin']` у трьох файлах | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                  |

## Рядки дозволів {#permission-strings}

Ключі дозволів не змінилися. Набір РОЗШИРИВСЯ (нові записи:
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate`, увесь реєстр `org.*`); старі
ключі й надалі працюють. Механізм зіставлення тепер узгоджений для всіх
областей видимості — шаблони (`admin.*`) та ієрархічне надання прав за префіксом
(`admin.users` надає `admin.users.ban`) працюють однаково як на рівні
платформи, так і на рівні організації.

## Фасади декораторів {#decorator-façades}

Декоратори `@RequirePlatformPermission` та `@RequireOrgPermission`
компілюються в такий вигляд:

| Декоратор                                     | Базове представлення                                         |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | Композитне АБО (platform \|\| org)                           |

Міграція є механічною. Готовий codemod (у
`scripts/migrate-auth-decorators.mjs`) обробляє обидва варіанти —
або просто знайдіть `@Public({ auth: { ` через grep і перепишіть вручну;
платформний варіант трапляється значно частіше.

## Claim `permVer` у JWT {#permver-jwt-claim}

Токен доступу отримав один новий claim:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Верифікатори, які **не** перевіряють `pv`, продовжують працювати; це
поле ігнорується. Верифікатори, що використовують
`createRlsInvocationWrapper` із `@yourorg/auth-utils`, отримують
примусову перевірку `pv` з коробки, щойно передадуть клієнт
`permVerRedis`.

Клієнтський обробник повинен трактувати
`PERMISSION_VERSION_STALE` (401) так само, як `TOKEN_EXPIRED` —
запускати процес оновлення токена та повторювати виклик. Канонічна
реалізація додає три рядки до наявної логіки оновлення на 401
у вашій обгортці Netron RPC.

## Індивідуальні перевизначення дозволів для користувачів {#per-user-permission-overrides}

Нова функціональність; наявним застосункам не потрібно виконувати міграцію — впровадження
перевизначень є суто адитивним. Відповідні компоненти:

- БД: `users.customPermissions: jsonb` (міграція 045).
- Сервіс: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission`
  / `adminRevokeUserPermission` / `adminSetUserPermissions`
  у `UsersService`, захищені дозволом `admin.users.permissions`.
- Аналогічна структура для області видимості організації в `employees.customPermissions`
  через `EmployeePermissionService`.

Детальніше про роботу під час виконання див. у розділі [Індивідуальні перевизначення](../../auth/overrides.md).

## Розділення RLS-плагіна {#rls-plugin-split}

Попередній єдиний `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })` замінено двома екземплярами плагіна:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Якщо у вашому застосунку є фонові воркери або скрипти, що звертаються до таблиць рівня STRICT
(`audit_logs`, `platform_roles`, `users`, `user_sessions`,
`organization_roles`) без автентифікованого контексту, вони
ПОВИННІ входити в контекст ролі `'system'` — попередній неявний
обхід через відсутній контекст більше не працює.

Контракт мосту та винятковий режим `'system'` описано в розділі [Міст RLS](../../auth/rls-bridge.md).

## Фронтенд {#frontend}

Презентаційні обмежувачі доступу розділено на два примітиви:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Найвпливовішою міграцією став обмежувач розділу `/admin` —
раніше це був жорстко заданий набір ролей `['admin','superadmin']`, який
блокував `moderator` і `security`; тепер `PermissionGuard`
зі спільним переліком `any-of` адміністративних дозволів відкриває розділ для кожного
рівня, що має принаймні одну адміністративну можливість.

## DTO — видалені поля актора {#dtos--removed-actor-fields}

З кожного DTO для `admin*` RPC видалено поле `adminId: string`.
Те саме стосується `viewerId` у `getProfile` / `getProfileByUsername` /
`getFollowers` / `getFollowing`. Сервер визначає актора
з перевіреного JWT через `actorId()` — клієнт більше не може
видавати себе за іншого адміністратора.

Якщо ваш клієнт надсилав ці поля, нові DTO відхилять їх на
межі zod; просто видаліть це поле з виклику.

## Швидка перевірка працездатності {#quick-sanity-check}

Після оновлення кожен бекенд повинен:

1. Запускатися через omnitron без помилок.
2. Повертати `HTTP 200` на `/health`.
3. Під час ПЕРШОГО автентифікованого виклику записувати в журнал або нічого
   (штатний сценарій), АБО `auth.session.fail_open`,
   якщо Redis недоступний (тег телеметрії MED-2).

Помилка `PERMISSION_VERSION_STALE` (401) у момент зміни ролі є
новою нормою — клієнтський процес оновлення токена обробляє її
прозоро.
