---
sidebar_position: 3
id: "pl/auth/abac-conditions"
slug: "/pl/docs/auth/abac-conditions"
title: "Warunki ABAC"
description: "Propozycja projektowa dotycząca oceny kontekstowych reguł dostępu, takich jak okna czasowe, warunki sieciowe i świeże uwierzytelnienie."
locale: "pl"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Warunki ABAC {#abac-conditions}

:::caution{title="Propozycja projektowa (RFC)"}
Warunki ABAC (okna czasowe, bramki IP, świeże MFA) stanowią część planowanego stosu autoryzacji. Obecna wersja Omnitron nie ewaluuje predykatów opartych na atrybutach żądania; poniższe kształty polityk przedstawiają docelowy projekt.
:::

Gdy samo sprawdzenie roli i uprawnień nie wystarcza — ponieważ dostęp zależy również od tego, **kiedy**, **skąd** lub **jak dawno temu** wywołujący został uwierzytelniony — należy napisać politykę ABAC.

`PolicyDefinition` to nazwana, asynchroniczna i wolna od efektów ubocznych funkcja, która przyjmuje `ExecutionContext` żądania i zwraca `PolicyDecision`.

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

## Wbudowane polityki {#built-in-policies}

`BuiltInPolicies` dostarcza najpopularniejsze wzorce:

| Fabryka                                          | Przeznaczenie                                                  |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Odrzucenie anonimowych wywołujących                            |
| `requireRole(role)`                               | Wymagana pojedyncza rola                                       |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Łączenie wielu ról                                             |
| `requirePermission(perm)`                         | Wymagane pojedyncze uprawnienie (z obsługą symboli wieloznacznych) |
| `requireAnyPermission([…])`                       | Dowolne z podanych uprawnień                                   |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | Okno czasowe w ciągu dnia                                      |
| `requireIP([…])` / `blockIP([…])`                 | Listy dozwolonych / blokowanych adresów IP                     |
| `requireAttribute(path, value)`                   | Dopasowanie dowolnej ścieżki z kropkami względem `ExecutionContext` (np. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Zakres OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`                | Limit szybkości na wywołującego (polityka zwraca odmowę po przekroczeniu limitu) |
| `requireTenantIsolation()`                        | Niezmiennik wielodostępności: dzierżawca aktora === dzierżawca zasobu |
| `requireEnvironment(env)`                         | Zezwalaj tylko w określonym środowisku wdrożeniowym            |
| `requireFeatureFlag(flag, enabled?)`              | Bramka oparta na fladze funkcji (feature flag)                 |

## Własne polityki {#custom-policies}

Własna polityka jest zwykłym obiektem — dodaj ją do `PolicyEngine` i odwołuj się do niej po nazwie z poziomu `@Auth`:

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

## Kompozycja {#composition}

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

Silnik przerywa ewaluację na pierwszej rozstrzygającej gałęzi — koniunkcja AND kończy się niepowodzeniem, gdy tylko jeden liść odmówi dostępu, a alternatywa OR kończy się powodzeniem, gdy tylko jeden liść na niego zezwoli.

## Semantyka błędów {#failure-semantics}

Pole `PolicyDecision.reason` jest zapisywane w dzienniku audytu wraz z decyzją `false`, aby operator widział, która bramka odmówiła dostępu i dlaczego. Udostępniaj ten powód administratorom w tym samym interfejsie dziennika audytu (zobacz [Ślad audytowy](./audit-trail.md)); nigdy nie zwracaj go wywołującemu — stanowi to wyciek informacji.

## Konfiguracja dla poszczególnych wywołań {#per-call-configuration}

Kilka wbudowanych polityk przyjmuje parametry specyficzne dla danej bramki. Dekorator `@Auth({ policies })` rozwiązuje **ciągi nazw polityk** w rejestrze `PolicyEngine` — nie przyjmuje obiektów polityk przekazywanych bezpośrednio w miejscu użycia — dlatego skonfiguruj fabrykę z parametrami raz podczas uruchamiania aplikacji, a następnie odwołuj się do niej za pomocą nazwy generowanej przez tę fabrykę:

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

Każda fabryka wyprowadza swoje pole `name` deterministycznie na podstawie przekazanych argumentów (zobacz kod źródłowy `BuiltInPolicies`), dzięki czemu zarejestrowana instancja i odwołanie w `@Auth` pozostają zsynchronizowane.

## Zobacz także {#see-also}

- [Uprawnienia](./permissions.md) — prostsza bramka oparta wyłącznie na uprawnieniach, która pokrywa ~80% przypadków.
- [Nadpisania dla użytkowników](./overrides.md) — addytywne nadania dodawane ponad uprawnienia wynikające z ról.
- [Ślad audytowy](./audit-trail.md) — każda decyzja polityki jest rejestrowana w dzienniku audytu wraz z powodem odmowy.
