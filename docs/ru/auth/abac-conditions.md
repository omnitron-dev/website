---
sidebar_position: 3
id: "ru/auth/abac-conditions"
slug: "/ru/docs/auth/abac-conditions"
title: "Условия ABAC"
description: "Проектное предложение по оценке контекстных правил доступа, таких как временные окна, сетевые условия и недавняя аутентификация."
locale: "ru"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Условия ABAC {#abac-conditions}

:::caution{title="Проектный RFC"}
Условия ABAC (ограничения по времени суток, IP-адресу и недавнему прохождению MFA) входят в планируемый стек авторизации. Текущая версия Omnitron не вычисляет предикаты на основе атрибутов запроса; приведённые ниже структуры политик описывают целевую архитектуру.
:::

Когда проверки роли и разрешения недостаточно — когда доступ также зависит от того, **когда**, **откуда** или **как давно прошёл аутентификацию** клиент, — напишите политику ABAC.

`PolicyDefinition` — это именованная асинхронная функция без побочных эффектов, которая принимает `ExecutionContext` запроса и возвращает `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Встроенные политики {#built-in-policies}

`BuiltInPolicies` содержит распространённые шаблоны политик:

| Фабрика                                          | Назначение                                                                                                     |
|--------------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| `requireAuth()`                                  | Отклонять анонимных клиентов                                                                                   |
| `requireRole(role)`                              | Требуется одна указанная роль                                                                                  |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбинирование нескольких ролей                                                                                |
| `requirePermission(perm)`                        | Требуется одно разрешение (с поддержкой подстановочных знаков)                                                 |
| `requireAnyPermission([…])`                      | Любое из перечисленных разрешений                                                                              |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                                                                               |
| `requireTimeWindow(start, end, tz?)`             | Временное окно по времени суток                                                                                |
| `requireIP([…])` / `blockIP([…])`                | Списки разрешённых / заблокированных IP-адресов                                                                |
| `requireAttribute(path, value)`                  | Проверка произвольного пути через точку в `ExecutionContext` (например, `auth.metadata.tier`) на равенство `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Область действия (scope) OAuth2/OIDC                                                                           |
| `rateLimit(maxRequests, windowMs)`               | Ограничение частоты запросов на клиента (при превышении лимита политика возвращает отказ)                      |
| `requireTenantIsolation()`                       | Инвариант мультитенантности: тенант субъекта === тенант ресурса                                                |
| `requireEnvironment(env)`                        | Разрешать только в указанной среде развёртывания                                                               |
| `requireFeatureFlag(flag, enabled?)`             | Ограничение доступа по флагу функции                                                                           |

## Пользовательские политики {#custom-policies}

Пользовательская политика — это обычный объект: зарегистрируйте её в PolicyEngine и ссылайтесь на неё по имени из `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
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

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

Движок выполняет короткое замыкание на первой решающей ветке: оператор AND завершается отказом, как только один из листовых узлов возвращает отказ, а OR — разрешением, как только один из них разрешает доступ.

## Семантика отказов {#failure-semantics}

Поле `PolicyDecision.reason` записывается в журнал аудита вместе с решением `false`, чтобы оператор видел, какая проверка отклонила запрос и почему. Показывайте причину администраторам через тот же интерфейс журнала аудита (см. [Журнал аудита](./audit-trail.md)); никогда не возвращайте её клиенту — это утечка информации.

## Конфигурация для каждого вызова {#per-call-configuration}

Некоторые встроенные политики принимают параметры, специфичные для конкретной проверки. `@Auth({ policies })` разрешает **строковые имена политик** в реестре `PolicyEngine` — он не принимает объекты политик, заданные напрямую (inline), — поэтому зарегистрируйте параметризованную фабрику один раз при начальной загрузке, а затем ссылайтесь на неё по имени, которое она генерирует:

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

Каждая фабрика детерминированно вычисляет своё свойство `name` из переданных аргументов (см. исходный код `BuiltInPolicies`), поэтому зарегистрированный экземпляр и ссылка в `@Auth` остаются синхронизированными.

## См. также {#see-also}

- [Разрешения](./permissions.md) — более простая проверка только по разрешениям, которая покрывает ~80% случаев.
- [Переопределения для пользователей](./overrides.md) — дополнительные права поверх разрешений, полученных из ролей.
- [Журнал аудита](./audit-trail.md) — каждое решение политики записывается в журнал аудита вместе с причиной отказа.
