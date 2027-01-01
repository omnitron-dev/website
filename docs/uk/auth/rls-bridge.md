---
sidebar_position: 4
id: "uk/auth/rls-bridge"
slug: "/uk/docs/auth/rls-bridge"
title: "Міст RLS"
description: "Архітектурна пропозиція щодо передачі дозволів застосунку в політику безпеки на рівні рядків PostgreSQL."
locale: "uk"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# Міст RLS {#rls-bridge}

:::caution{title="Поставлені примітиви та архітектура застосунку"}
Низькорівневі примітиви мосту RLS **уже постачаються** в
`@omnitron-dev/titan/netron/auth` і `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, а також `getCurrentRLSAuthContext` (експортується
лише з `@omnitron-dev/titan/netron/auth`) і декоратори-охоронці
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` та `RlsGuardError`
(примітка: `@RequireRlsContext({ permissions })` перевіряє наявність **будь-якого з** дозволів через
`.some(...)`, на відміну від Netron `@Auth({ permissions })`, який перевіряє наявність **усіх** дозволів).
Високорівнева обгортка застосунку (`createRlsInvocationWrapper`, перевірка
`permVer` через Redis і скидання даних у `touchUserActivity`), наведена нижче, — це
еталонна архітектура, яку ви складаєте у власному пакеті автентифікації застосунку.
:::

Шар автентифікації вище контролює доступ до **викликів**. `@kysera/rls` контролює доступ до
**рядків**. Вони використовують ту саму ідентичність — `AuthContext`
користувача — що передається з обгортки викликів Netron
у область видимості AsyncLocalStorage для @kysera RLS.

На цій сторінці розглянуто обгортку, структуру написання політик і
перевірку версії дозволів (`permVer`) на кожному запиті, яка
використовує той самий гарячий шлях обгортки.

## Спільна обгортка {#the-shared-wrapper}

Кожен бекенд у парку сервісів (наприклад, `main`, `accounting`, `storage`,
`messaging`, `analytics`) підключає ТУ САМУ
`createRlsInvocationWrapper` із `@yourorg/auth-utils`. Обгортка
виконує **чотири** дії під час кожного автентифікованого RPC-виклику:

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
щойно Redis стає доступним із контейнера DI; той самий
базовий клієнт виконує роль як сховища для пошуку permVer, так і
приймача позначок активності.

### Активність користувачів {#user-activity}

Допоміжна функція `touchUserActivity` виконує атомарну операцію
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — щонайбільше
один запис у Redis на користувача кожні 60 секунд, незалежно від обсягу
запитів у всіх п'яти бекендах. Окремий сервіс
`UserActivityFlusherService` у `main` запускається з інтервалом
у 30 секунд, щоб сканувати простір імен «брудних» ключів (SCAN), пакетно оновлювати
`users.last_active_at` за допомогою UPDATE FROM VALUES із обмеженням через `GREATEST()`
(монотонно та ідемпотентно), а потім видаляти ключі через UNLINK.

Найгірша затримка між подією «користувач виконав дію» та оновленням
«`users.last_active_at` просунулося вперед» становить `windowSeconds + flushIntervalMs` ≈ 90 секунд.
Жодного нового міжбекендного RPC-трафіку — кожен бекенд записує у
спільний простір імен Redis; читає лише `main`.

## Політики RLS {#rls-policies}

Політика — це правило allow/deny/filter для окремої таблиці, що виконується всередині
плагіна ПЕРЕД кожним SELECT / INSERT / UPDATE / DELETE. Конструктори
`defineRLSSchema`, `allow`, `deny`, `filter` є реальним
API `@kysera/rls`, реекспортованим з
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

`ctx.auth` (типу `RLSAuthContext`) містить `userId`, `roles`,
`permissions`, `tenantId`, `attributes` і `isSystem` — міст
заповнює його з `AuthContext` застосунку, тож шар БД
бачить ту саму ідентичність, яку перевіряють обмеження на стороні виклику.

## Рівні плагіна STRICT і PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Один екземпляр плагіна з `allowUnfilteredQueries: true`
історично зводить RLS до рекомендаційної підказки. Схема
розділяється на два рівні за допомогою двох екземплярів плагіна:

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

| Рівень      | Таблиці                                                                    | Поведінка                                                                 |
|-------------|----------------------------------------------------------------------------|---------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Запити без контексту автентифікації → 0 рядків / відмова. Аварійний обхід `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Анонімне публічне читання працює. Політики застосовуються до автентифікованих клієнтів. |

Пропуск `skipFor` для `'system'` вбудовано в кожну політику як легітимний
вихід для міграцій, фонових обробників і явних
транзакцій сервісного шару.

## Лічильник permVer {#permver-counter}

Ключ Redis `perm-v:{userId}` збільшується будь-яким шляхом коду,
що змінює ефективний набір дозволів користувача:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Місця збільшення (у продакшені):

| Зміна                                             | Ініціатор виклику                                 |
|---------------------------------------------------|---------------------------------------------------|
| Зміна ролі платформи (`adminUpdateRole`)          | `UsersService.adminUpdateRole`                    |
| Надання / відкликання платформного перевизначення для користувача | `UserPermissionService.{grant,revoke,replaceAll}` |
| Надання / відкликання організаційного перевизначення для співробітника | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Примусова передача права власності на організацію | `OrganizationsService.forceTransferOwnership`     |

JWT містить знімок у claim `pv`. Обгортка викликів кожного бекенда
перевіряє актуальний лічильник під час кожного виклику —
невідповідність ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ оновлення клієнтом
випускає новий JWT з актуальним набором дозволів.

## Відкритий режим відмови Redis {#redis-fail-open}

Перевірка permVer виконується за принципом найкращих зусиль (best-effort): збій Redis під час GET
переходить у відкритий режим із тегом журналу `auth.permver.fail_open`, повторюючи поведінку
`auth.session.fail_open` (MED-2). Шлях відкликання сесії на стороні БД
залишається авторитетним аварійним вимикачем.

## Див. також {#see-also}

- [Перевизначення для окремих користувачів](./overrides.md) — що запускає збільшення лічильника.
- [Журнал аудиту](./audit-trail.md) — кожне збільшення фіксується в журналі аудиту
  разом зі зміною, що його спричинила.
- Офіційна документація `@kysera/rls` — деталі написання схем
  поза межами описаного вище мосту.
