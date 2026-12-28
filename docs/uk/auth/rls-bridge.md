---
sidebar_position: 4
id: "uk/auth/rls-bridge"
slug: "/uk/docs/auth/rls-bridge"
title: "Міст RLS"
description: "Проєктна пропозиція щодо передавання дозволів застосунку в політику безпеки на рівні рядків PostgreSQL."
locale: "uk"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# Міст RLS {#rls-bridge}

:::caution{title="Готові примітиви та архітектура застосунку"}
Низькорівневі примітиви мосту RLS **вже постачаються** в
`@omnitron-dev/titan/netron/auth` та `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, а також декоратори-охоронці
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` і `RlsGuardError`.
Наведена нижче високорівнева обгортка застосунку (`createRlsInvocationWrapper`, перевірка
`permVer` у Redis та скидач `touchUserActivity`) — це
еталонна архітектура, яку ви компонуєте у власному пакеті автентифікації застосунку.
:::

Описаний вище шар автентифікації контролює доступ до **викликів**. `@kysera/rls` контролює доступ до
**рядків**. Вони використовують одну й ту саму ідентичність — `AuthContext`
користувача — передану через міст з обгортки викликів Netron
до області видимості AsyncLocalStorage у @kysera RLS.

На цій сторінці розглянуто обгортку, структуру написання політик і
перевірку версії дозволів (`permVer`) для кожного запиту, яка
використовує той самий гарячий шлях обгортки.

## Спільна обгортка {#the-shared-wrapper}

Кожен бекенд у системі (наприклад, `main`, `accounting`, `storage`,
`messaging`, `analytics`) підключає ТУ САМУ функцію
`createRlsInvocationWrapper` із `@yourorg/auth-utils`. Ця
обгортка виконує **чотири** дії під час кожного автентифікованого RPC:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

У `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

Посилання `deferredPermVerRedis` заповнюється в `afterCreate`,
щойно Redis стає доступним із DI-контейнера; той самий
базовий клієнт використовується одночасно для пошуку permVer і як
приймач позначок активності.

### Активність користувачів {#user-activity}

Допоміжна функція `touchUserActivity` виконує атомарну команду
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — щонайбільше
один запис у Redis на користувача кожні 60 секунд, незалежно від обсягу
запитів на всіх п'яти бекендах. Виділений сервіс
`UserActivityFlusherService` у `main` запускається з інтервалом у 30 секунд,
щоб виконати SCAN простору імен із «брудними» ключами, пакетно оновити
`users.last_active_at` за допомогою UPDATE FROM VALUES з обмеженням
`GREATEST()` (монотонно та ідемпотентно), а потім виконати UNLINK для цих ключів.

Максимальна затримка від моменту «користувач щось зробив» до моменту «значення `users.last_active_at`
оновилося» становить `windowSeconds + flushIntervalMs` ≈ 90 секунд.
Жодного додаткового міжбекендного RPC-трафіку немає — кожен бекенд пише у
спільний простір імен Redis; читає лише `main`.

## Політики RLS {#rls-policies}

Політика — це правило allow/deny/filter на рівні таблиці, яке виконується всередині
плагіна ПЕРЕД кожним SELECT / INSERT / UPDATE / DELETE. Конструктори
`defineRLSSchema`, `allow`, `deny`, `filter` є реальним
API `@kysera/rls`, реекспортованим із
`@omnitron-dev/titan-database/rls`. Функція умови
отримує `PolicyEvaluationContext`: `ctx.auth` для ідентичності та
`ctx.row` (читання/оновлення/видалення) або `ctx.data` (створення) для
запису, що перевіряється:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth` (тип `RLSAuthContext`) містить `userId`, `roles`,
`permissions`, `tenantId`, `attributes` і `isSystem` — міст
заповнює його з `AuthContext` застосунку, завдяки чому
шар БД бачить ту саму ідентичність, яку перевіряють обмеження на боці виклику.

## Рівні плагінів STRICT і PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Єдиний екземпляр плагіна з `allowUnfilteredQueries: true`
історично зводить RLS до рекомендаційної підказки. Схему
розділено на два рівні через два екземпляри плагіна:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Рівень      | Таблиці                                                                    | Поведінка                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Запити без контексту автентифікації → 0 рядків / відхилено. Аварійний вихід `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Анонімне публічне читання працює. Політики застосовуються до автентифікованих клієнтів. |

Виняток `skipFor` для `'system'` вбудовано в кожну політику як легітимний
обхідний шлях для міграцій, фонових воркерів і явних
транзакцій сервісного шару.

## Лічильник permVer {#permver-counter}

Ключ Redis `perm-v:{userId}` збільшується будь-якою гілкою коду,
яка змінює фактичний набір дозволів користувача:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Місця збільшення лічильника (production):

| Мутація                                           | Викликач                                          |
|---------------------------------------------------|---------------------------------------------------|
| Зміна ролі платформи (`adminUpdateRole`)          | `UsersService.adminUpdateRole`                    |
| Надання / відкликання перевизначень платформи на користувача | `UserPermissionService.{grant,revoke,replaceAll}` |
| Надання / відкликання перевизначень організації на працівника | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Примусова передача права власності організації    | `OrganizationsService.forceTransferOwnership`     |

JWT містить знімок у claim `pv`. Обгортка викликів кожного бекенда
звіряється з актуальним лічильником під час кожного виклику —
розбіжність ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ оновлення токена на клієнті
випускає свіжий JWT з актуальним набором дозволів.

## Режим fail-open для Redis {#redis-fail-open}

Перевірка permVer виконується за принципом best-effort: збій Redis під час GET спрацьовує
за схемою fail-open із тегом журналу `auth.permver.fail_open`, аналогічно до
`auth.session.fail_open` (MED-2). Шлях відкликання сесії на боці БД
залишається авторитетним аварійним вимикачем.

## Див. також {#see-also}

- [Індивідуальні перевизначення](./overrides.md) — що саме спричиняє збільшення лічильника.
- [Журнал аудиту](./audit-trail.md) — кожне збільшення фіксується в журналі аудиту
  разом із мутацією, яка його спричинила.
- Зовнішня документація `@kysera/rls` — подробиці створення схем,
  що виходять за межі описаного вище мосту.
