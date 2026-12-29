---
sidebar_position: 4
id: "uk/auth/rls-bridge"
slug: "/uk/docs/auth/rls-bridge"
title: "Міст RLS"
description: "Проєктне рішення для передавання дозволів застосунку в політику безпеки на рівні рядків PostgreSQL."
locale: "uk"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# Міст RLS {#rls-bridge}

:::caution{title="Вбудовані примітиви та архітектура застосунку"}
Низькорівневі примітиви моста RLS **уже постачаються** в
`@omnitron-dev/titan/netron/auth` і `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, а також декоратори захисників
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` і `RlsGuardError`
(зверніть увагу: `@RequireRlsContext({ permissions })` перевіряє наявність **БУДЬ-ЯКОГО** з дозволів через
`.some(...)`, на відміну від `@Auth({ permissions })` у Netron, який перевіряє **УСІ** дозволи).
Показана нижче високорівнева обгортка рівня застосунку (`createRlsInvocationWrapper`,
примусова перевірка `permVer` у Redis і скидач `touchUserActivity`) — це
еталонна архітектура, яку ви компонуєте у власному пакеті автентифікації застосунку.
:::

Описаний вище шар автентифікації контролює доступ до **викликів**. `@kysera/rls` контролює доступ до
**рядків**. Вони використовують одну й ту саму ідентичність — `AuthContext`
користувача, — передану через міст з обгортки виклику Netron
у область дії AsyncLocalStorage у @kysera RLS.

На цій сторінці розглянуто обгортку, формат написання політик, а також
позапитну перевірку версії дозволів (`permVer`), яка
поділяє з обгорткою гарячий шлях виконання.

## Спільна обгортка {#the-shared-wrapper}

Кожен бекенд у кластері (наприклад, `main`, `accounting`, `storage`,
`messaging`, `analytics`) підключає ОДНУ Й ТУ САМУ функцію
`createRlsInvocationWrapper` з `@yourorg/auth-utils`. Ця
обгортка виконує **чотири** дії під час кожного автентифікованого RPC-виклику:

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

У файлі `bootstrap.ts`:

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
базовий клієнт виконує подвійну роль — як сховище для перевірки permVer, так і
приймач позначок активності.

### Активність користувачів {#user-activity}

Допоміжна функція `touchUserActivity` виконує атомарну команду
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — щонайбільше
один запис у Redis на користувача кожні 60 секунд, незалежно від обсягу
запитів у всіх п'яти бекендах. Виділений сервіс
`UserActivityFlusherService` у `main` запускається з інтервалом у 30 секунд,
щоб виконати SCAN простору імен змінених ключів, пакетно оновити
`users.last_active_at` за допомогою UPDATE FROM VALUES з обмеженням `GREATEST()`
(монотонно й ідемпотентно), а потім видалити ключі через UNLINK.

Найгірша затримка між тим, як «користувач виконав дію», і моментом, коли
«`users.last_active_at` оновиться», становить `windowSeconds + flushIntervalMs` ≈ 90 секунд.
Додатковий міжбекендний RPC-трафік не створюється — кожен бекенд пише у
спільний простір імен Redis; читає з нього лише `main`.

## Політики RLS {#rls-policies}

Політика — це правило allow/deny/filter для окремої таблиці, яке виконується всередині
плагіна ПЕРЕД кожною операцією SELECT / INSERT / UPDATE / DELETE. Конструктори
`defineRLSSchema`, `allow`, `deny`, `filter` є
справжнім API `@kysera/rls`, реекспортованим із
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

`ctx.auth` (об'єкт `RLSAuthContext`) містить `userId`, `roles`,
`permissions`, `tenantId`, `attributes` і `isSystem` — міст
заповнює його з `AuthContext` застосунку, тож шар
БД бачить ту саму ідентичність, яку перевіряють обмежувачі на стороні виклику.

## Рівні плагіна STRICT і PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Єдиний екземпляр плагіна з параметром `allowUnfilteredQueries: true`
історично зводить RLS до рекомендаційної підказки. Схему
розділено на два рівні за допомогою двох екземплярів плагіна:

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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Запити без контексту автентифікації → 0 рядків / відмова. Аварійний вихід `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Анонімне публічне читання працює. Політики застосовуються до автентифікованих клієнтів. |

У кожну політику вбудовано виняток `'system'` через skipFor як легітимний
обхідний шлях для міграцій, фонових воркерів і явних
транзакцій сервісного шару.

## Лічильник permVer {#permver-counter}

Ключ Redis `perm-v:{userId}` інкрементується будь-якою гілкою коду,
яка змінює ефективний набір дозволів користувача:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Місця інкрементації (продакшн):

| Зміна                                             | Джерело виклику                                   |
|---------------------------------------------------|---------------------------------------------------|
| Зміна платформної ролі (`adminUpdateRole`)        | `UsersService.adminUpdateRole`                    |
| Надання / відкликання платформного перевизначення для користувача | `UserPermissionService.{grant,revoke,replaceAll}` |
| Надання / відкликання перевизначення організації для працівника | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Примусова передача права власності на організацію | `OrganizationsService.forceTransferOwnership`     |

JWT зберігає знімок лічильника в полі `pv`. Обгортка виклику
кожного бекенда перевіряє актуальний лічильник під час кожного запиту —
невідповідність ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ оновлення токена клієнтом
випускає новий JWT з актуальним набором дозволів.

## Режим fail-open для Redis {#redis-fail-open}

Перевірка permVer працює за принципом найкращих зусиль: у разі збою Redis під час GET-операції
запит пропускається (fail-open) із тегом журналу `auth.permver.fail_open`, аналогічно до
`auth.session.fail_open` (MED-2). Механізм відкликання сесії на боці БД
залишається авторитетним аварійним вимикачем.

## Дивіться також {#see-also}

- [Індивідуальні перевизначення для користувачів](./overrides.md) — що спричиняє інкрементацію.
- [Журнал аудиту](./audit-trail.md) — кожна інкрементація записується в журнал аудиту
  разом зі зміною, яка її спричинила.
- Оригінальна документація `@kysera/rls` — подробиці написання схем
  поза межами описаного вище моста.
