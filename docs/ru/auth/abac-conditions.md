---
sidebar_position: 3
id: "ru/auth/abac-conditions"
slug: "/ru/docs/auth/abac-conditions"
title: "Условия ABAC"
description: "Оценка контекстных политик доступа (временных окон, правил IP, ограничений частоты запросов, фича-флагов и пользовательских предикатов) с помощью PolicyEngine и @Auth."
locale: "ru"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Условия ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` и `@Auth({ policies })`
реализованы и применяются в `@omnitron-dev/titan/netron/auth`. Когда проверки
роли и разрешения недостаточно — когда доступ также зависит от того, **когда**,
**откуда** или **как давно прошёл аутентификацию** вызывающий — зарегистрируйте
встроенную или пользовательскую политику ABAC в `PolicyEngine`.

`PolicyDefinition` — это именованная асинхронная функция без побочных эффектов,
которая принимает `ExecutionContext` запроса и возвращает
`PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Встроенные политики {#built-in-policies}

`BuiltInPolicies` включает распространённые шаблоны:

| Фабрика                                          | Генерируемое имя политики / назначение                         |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Отклонять анонимные вызовы                                     |
| `requireRole(role)`                              | Требуется одна роль                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбинирование нескольких ролей                                |
| `requirePermission(perm)`                        | Требуется одно разрешение (с поддержкой подстановочных знаков) |
| `requireAnyPermission([…])`                      | Любое из перечисленных                                         |
| `requirePermissionPattern(pattern)`              | Сопоставление разрешений вызывающего с glob- или regex-шаблоном |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Временное окно в течение суток (`cacheable: false`)            |
| `requireBusinessHours(config)`                   | Окно рабочих дней и часов (`cacheable: false`)                 |
| `requireIP([…])` / `blockIP([…])`                | Разрешающие (`ip:whitelist:...`) / блокирующие (`ip:blacklist:...`) списки IP |
| `requireIPRange(cidr)`                           | Разрешать вызовы из блока CIDR                                 |
| `requireAttribute(path, value)`                  | Сопоставление произвольного пути через точку в `ExecutionContext` (например, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Область (scope) OAuth2/OIDC                                    |
| `rateLimit(maxRequests, windowMs)`               | Ограничение частоты запросов в памяти на вызывающего (`cacheable: false`) |
| `requireRateLimit(logger, config)`               | Настраиваемое ограничение частоты запросов на основе логгера (`cacheable: false`) |
| `requireTenantIsolation()`                       | Мультитенантный инвариант: тенант субъекта === тенант ресурса  |
| `requireEnvironment(env)`                        | Разрешать только в определённом окружении развёртывания        |
| `requireFeatureFlag(flag, enabled?)`             | Ограничение доступа с помощью фича-флага (`feature:<flag>:<enabled>`) |

## Пользовательские политики {#custom-policies}

Пользовательская политика представляет собой обычный объект — зарегистрируйте её в
PolicyEngine и ссылайтесь на неё по имени из `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

class Transfers {
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Композиция {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Указывайте `cacheable: false` для пользовательских политик, зависящих от времени и частоты запросов.**
> По умолчанию `PolicyEngine` кэширует решения политик на 60 секунд, если только
> не задано `policy.cacheable === false`. Встроенные фабрики временных окон и ограничений частоты запросов
> устанавливают `cacheable: false` автоматически; если пропустить этот параметр в пользовательской политике
> усиленной MFA или ограниченной по времени политике, истёкшая проверка сможет продолжать проходить до 60 секунд.

Механизм завершает вычисление досрочно на первой решающей ветви: AND
отклоняет запрос, как только один из дочерних узлов возвращает отказ, а OR разрешает запрос,
как только один из узлов даёт разрешение.

## Семантика отказов {#failure-semantics}

`enforceMethodAuthorization` создаёт ошибку `TitanError` (`ErrorCode.FORBIDDEN`),
свойство `message` которой равно `PolicyDecision.reason || 'Access denied by policy'`, а
HTTP-транспорт сериализует это сообщение напрямую в JSON-ответ со статусом HTTP `403`.
Делайте `PolicyDecision.reason` общим и безопасным для вызывающих — никогда не помещайте
внутреннюю диагностику, временные метки, секретные пороговые значения или состояние учётной записи в
`reason`. Детали, предназначенные только для операторов, помещайте в `PolicyDecision.metadata` и в
журнал аудита (см. [Журнал аудита](./audit-trail.md)).

## Настройка на уровне вызова {#per-call-configuration}

Некоторые встроенные политики принимают параметры, специфичные для конкретного ограничения.
`@Auth({ policies })` сопоставляет **строки с именами политик** с реестром
`PolicyEngine` — он не принимает встроенные объекты политик — поэтому зарегистрируйте
параметризованную фабрику один раз при инициализации, а затем ссылайтесь на неё по имени,
которое эта фабрика генерирует:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Каждая фабрика детерминированно вычисляет своё `name` на основе переданных
аргументов (см. исходный код `BuiltInPolicies`), благодаря чему зарегистрированный
экземпляр и ссылка в `@Auth` остаются синхронизированными.

## См. также {#see-also}

- [Разрешения](./permissions.md) — более простая проверка только по разрешениям,
  которая покрывает ~80% случаев.
- [Переопределения для пользователей](./overrides.md) — дополнительные разрешения
  поверх прав, унаследованных от ролей.
- [Журнал аудита](./audit-trail.md) — каждое решение политики
  записывается в журнал аудита вместе с причиной отказа.
