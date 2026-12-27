---
sidebar_position: 4
id: "uk/auth/rls-bridge"
slug: "/uk/docs/auth/rls-bridge"
title: "Міст RLS"
description: "Проєктна пропозиція щодо передачі дозволів застосунку в політику безпеки на рівні рядків PostgreSQL."
locale: "uk"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Міст RLS {#rls-bridge}

:::caution{title="Проєктний RFC"}
Описаний тут стек мосту RLS (обгортка, перевірка `permVer`, загальна проєкція політик) — це запланована архітектура, а не те, що Omnitron постачає сьогодні. Ставтеся до наведених фрагментів коду як до еталонних шаблонів, які ви можете реалізувати у власному пакеті auth-utils.
:::

Рівень автентифікації та авторизації вище контролює доступ до **викликів**. `@kysera/rls` контролює доступ до **рядків**. Вони використовують одну й ту саму ідентичність — `AuthContext` користувача, — яка передається з обгортки викликів Netron в область видимості AsyncLocalStorage для @kysera RLS.

На цій сторінці описано обгортку, структуру створення політик і перевірку версії дозволів (`permVer`) на кожен запит, яка виконується на тому самому критичному шляху обгортки.

## Спільна обгортка {#the-shared-wrapper}

Кожен бекенд у кластері (наприклад, `main`, `accounting`, `storage`, `messaging`, `analytics`) підключає ТУ САМУ функцію `createRlsInvocationWrapper` із `@yourorg/auth-utils`. Обгортка виконує **чотири** дії під час кожного автентифікованого RPC-виклику:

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

Посилання `deferredPermVerRedis` заповнюється в `afterCreate`, щойно Redis стає доступним для отримання з DI-контейнера; той самий базовий клієнт виконує подвійну роль — як для пошуку permVer, так і для запису позначок активності.

### Активність користувачів {#user-activity}

Допоміжна функція `touchUserActivity` виконує атомарну операцію `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — щонайбільше один запис у Redis на користувача кожні 60 секунд, незалежно від обсягу запитів на всіх п'яти бекендах. Виділений сервіс `UserActivityFlusherService` у `main` запускається з інтервалом у 30 секунд, щоб сканувати через SCAN простір імен із позначеними ключами, пакетно оновлювати `users.last_active_at` за допомогою UPDATE FROM VALUES з обмеженням `GREATEST()` (монотонно та ідемпотентно), а потім видаляти ключі через UNLINK.

Максимальна затримка в найгіршому разі від моменту «користувач щось зробив» до «значення `users.last_active_at` оновилося» становить `windowSeconds + flushIntervalMs` ≈ 90 секунд. Жодного нового міжбекендового RPC-трафіку немає — кожен бекенд записує до спільного простору імен Redis, і лише `main` зчитує з нього.

## Політики RLS {#rls-policies}

Політика — це правило allow/deny/filter на рівні окремої таблиці, яке виконується всередині плагіна ПЕРЕД кожною операцією SELECT / INSERT / UPDATE / DELETE. Конструктори `defineRLSSchema`, `allow`, `deny`, `filter` є реальним API `@kysera/rls`, реекспортованим із `@omnitron-dev/titan-database/rls`. Функція умови отримує `PolicyEvaluationContext`: `ctx.auth` для ідентичності та `ctx.row` (читання/оновлення/видалення) або `ctx.data` (створення) для запису, що перевіряється:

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

`ctx.auth` (об'єкт `RLSAuthContext`) містить `userId`, `roles`, `permissions`, `tenantId`, `attributes` та `isSystem` — міст заповнює його з `AuthContext` застосунку, щоб рівень БД бачив ту саму ідентичність, яку перевіряють обмеження на стороні виклику.

## Рівні плагінів STRICT і PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Один екземпляр плагіна з `allowUnfilteredQueries: true` історично зводить RLS до рекомендаційної підказки. Схема поділяється на два рівні за допомогою двох екземплярів плагіна:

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
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Анонімні публічні читання працюють. Політики застосовуються до автентифікованих клієнтів. |

Правило skipFor `'system'` вбудоване в кожну політику як легітимний виняток для міграцій, фонових обробників і явних транзакцій сервісного рівня.

## Лічильник permVer {#permver-counter}

Ключ Redis `perm-v:{userId}` збільшується будь-якою гілкою коду, яка змінює чинний набір дозволів користувача:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Місця збільшення лічильника (production):

| Зміна                                             | Виклик                                            |
|---------------------------------------------------|---------------------------------------------------|
| Зміна ролі на платформі (`adminUpdateRole`)       | `UsersService.adminUpdateRole`                    |
| Надання / відкликання перевизначення на рівні користувача платформи | `UserPermissionService.{grant,revoke,replaceAll}` |
| Надання / відкликання перевизначення на рівні працівника організації | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Примусова передача права власності на організацію | `OrganizationsService.forceTransferOwnership`     |

JWT містить знімок у claim `pv`. Обгортка викликів кожного бекенда перевіряє актуальний лічильник під час кожного виклику — невідповідність ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ оновлення токена на клієнті випускає новий JWT з актуальним набором дозволів.

## Поведінка fail-open для Redis {#redis-fail-open}

Перевірка permVer виконується за принципом best-effort: у разі збою Redis під час GET-запиту система переходить у режим fail-open із тегом журналу `auth.permver.fail_open`, аналогічно до `auth.session.fail_open` (MED-2). Шлях відкликання сесії на стороні БД залишається авторитетним механізмом примусового блокування.

## Див. також {#see-also}

- [Перевизначення на рівні користувача](./overrides.md) — що саме спричиняє збільшення лічильника.
- [Журнал аудиту](./audit-trail.md) — кожне збільшення лічильника записується в журнал аудиту разом зі зміною, яка його викликала.
- Документація `@kysera/rls` — подробиці створення схем поза межами описаного вище мосту.
