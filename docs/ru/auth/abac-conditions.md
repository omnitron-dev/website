---
sidebar_position: 3
id: "ru/auth/abac-conditions"
slug: "/ru/docs/auth/abac-conditions"
title: "Условия ABAC"
description: "Оценка контекстных политик доступа (временных окон, IP-правил, ограничений частоты запросов, фича-флагов и пользовательских предикатов) с помощью PolicyEngine и @Auth."
locale: "ru"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Условия ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` и `@Auth({ policies })`
реализованы и применяются в `@omnitron-dev/titan/netron/auth`. Когда проверки роли
и разрешений недостаточно — когда доступ также зависит от того, **когда**,
**откуда** или **как давно прошёл аутентификацию** вызывающий клиент — зарегистрируйте
встроенную или пользовательскую ABAC-политику в `PolicyEngine`.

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

`BuiltInPolicies` включает наиболее распространённые шаблоны:

| Фабрика                                          | Сгенерированное имя политики / назначение                      |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Отклонять анонимных вызывающих клиентов                        |
| `requireRole(role)`                               | Требуется одна указанная роль                                  |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбинирование нескольких ролей                                |
| `requirePermission(perm)`                         | Требуется одно разрешение (с поддержкой подстановочных знаков) |
| `requireAnyPermission([…])`                       | Любое из перечисленных                                         |
| `requirePermissionPattern(pattern)`               | Сопоставление разрешений вызывающего клиента с glob/regex-шаблоном |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Временное окно в течение суток (`cacheable: false`)            |
| `requireBusinessHours(config)`                    | Окно рабочих дней и часов (`cacheable: false`)                 |
| `requireIP([…])` / `blockIP([…])`                 | Списки разрешённых (`ip:whitelist:...`) / заблокированных (`ip:blacklist:...`) IP-адресов |
| `requireIPRange(cidr)`                            | Разрешать вызывающих клиентов в пределах CIDR-блока            |
| `requireAttribute(path, value)`                   | Проверка произвольного пути через точку в `ExecutionContext` (например, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Область действия (scope) OAuth2/OIDC                           |
| `rateLimit(maxRequests, windowMs)`                | Ограничение частоты запросов в памяти на вызывающего клиента (`cacheable: false`) |
| `requireRateLimit(logger, config)`                | Настраиваемое ограничение частоты запросов с поддержкой логгера (`cacheable: false`) |
| `requireTenantIsolation()`                        | Инвариант мультитенантности: тенант субъекта === тенант ресурса |
| `requireEnvironment(env)`                         | Разрешать только в конкретной среде развёртывания              |
| `requireFeatureFlag(flag, enabled?)`              | Ограничение с помощью фича-флага (`feature:<flag>:<enabled>`)  |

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
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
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

> **Устанавливайте `cacheable: false` для пользовательских политик, чувствительных ко времени и частоте запросов.**
> По умолчанию `PolicyEngine` кэширует решения политик на 60 секунд, если не указано
> `policy.cacheable === false`. Встроенные фабрики временных окон и ограничения частоты запросов
> устанавливают `cacheable: false` автоматически; если пропустить этот параметр в пользовательской политике
> усиленной MFA-аутентификации или политике с ограничением по времени, истёкшая проверка продолжит
> проходить успешно в течение до 60 секунд.

Движок завершает вычисление досрочно на первой решающей ветви — AND
завершается ошибкой, как только один из листовых узлов отказывает в доступе, а OR завершается успешно, как только один
разрешает доступ.

## Семантика отказов {#failure-semantics}

Значение `PolicyDecision.reason` записывается в журнал аудита вместе с
решением `false`, чтобы оператор видел, какая именно проверка запретила доступ и
почему. Отображайте эту причину администраторам через тот же интерфейс журнала аудита
(см. [Журнал аудита](./audit-trail.md)); никогда не возвращайте её обратно
вызывающему клиенту — это утечка информации.

## Конфигурация для конкретного вызова {#per-call-configuration}

Некоторые встроенные политики принимают параметры, специфичные для конкретной проверки.
`@Auth({ policies })` сопоставляет **строковые имена политик** с реестром
`PolicyEngine` — он не принимает встроенные объекты
политик — поэтому зарегистрируйте параметризованную фабрику один раз при запуске,
а затем ссылайтесь на неё по имени, которое генерирует фабрика:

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

Каждая фабрика детерминированно выводит своё `name` из переданных
аргументов (см. исходный код `BuiltInPolicies`), благодаря чему зарегистрированный
экземпляр и ссылка в `@Auth` остаются синхронизированными.

## Смотрите также {#see-also}

- [Разрешения](./permissions.md) — более простая проверка только на основе
  разрешений, покрывающая ~80% случаев.
- [Индивидуальные переопределения](./overrides.md) — дополнительные права доступа
  поверх разрешений, полученных от ролей.
- [Журнал аудита](./audit-trail.md) — каждое решение политики
  записывается в журнал аудита с указанием причины отказа.
