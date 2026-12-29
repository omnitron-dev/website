---
sidebar_position: 3
id: "pl/auth/abac-conditions"
slug: "/pl/docs/auth/abac-conditions"
title: "Warunki ABAC"
description: "Oceniaj kontekstowe polityki dostępu (okna czasowe, reguły IP, limity żądań, flagi funkcji i własne predykaty) za pomocą PolicyEngine oraz @Auth."
locale: "pl"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Warunki ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` oraz `@Auth({ policies })`
są zaimplementowane i egzekwowane w `@omnitron-dev/titan/netron/auth`. Gdy samo
sprawdzenie roli i uprawnień nie wystarcza — ponieważ dostęp zależy również od
tego, **kiedy**, **skąd** lub **jak dawno** wywołujący został uwierzytelniony —
dodaj do `PolicyEngine` wbudowaną lub własną politykę ABAC.

`PolicyDefinition` to nazwana, asynchroniczna i wolna od efektów ubocznych
funkcja, która przyjmuje kontekst żądania `ExecutionContext` i zwraca obiekt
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

## Wbudowane polityki {#built-in-policies}

`BuiltInPolicies` udostępnia typowe warianty polityk:

| Fabryka                                          | Generowana nazwa polityki / zastosowanie                       |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Odrzucanie anonimowych wywołań                                 |
| `requireRole(role)`                              | Wymagana pojedyncza rola                                       |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Łączenie wielu ról (dowolna / wszystkie)                       |
| `requirePermission(perm)`                        | Wymagane pojedyncze uprawnienie (z obsługą symboli wieloznacznych) |
| `requireAnyPermission([…])`                      | Dowolne z podanych uprawnień                                   |
| `requirePermissionPattern(pattern)`              | Dopasowanie uprawnień wywołującego do wzorca glob lub wyrażenia regularnego |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Okno czasowe w ciągu dnia (`cacheable: false`)                 |
| `requireBusinessHours(config)`                   | Okno dni i godzin roboczych (`cacheable: false`)               |
| `requireIP([…])` / `blockIP([…])`                | Listy dozwolonych (`ip:whitelist:...`) i blokowanych (`ip:blacklist:...`) adresów IP |
| `requireIPRange(cidr)`                           | Zezwalanie na wywołania z podanego bloku CIDR                  |
| `requireAttribute(path, value)`                  | Dopasowanie dowolnej ścieżki z kropkami w `ExecutionContext` (np. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Zakres OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`               | Limit żądań w pamięci na wywołującego (`cacheable: false`)     |
| `requireRateLimit(logger, config)`               | Konfigurowalny limit żądań z obsługą loggera (`cacheable: false`) |
| `requireTenantIsolation()`                       | Niezmiennik izolacji najemców: najemca aktora === najemca zasobu |
| `requireEnvironment(env)`                        | Dostęp dozwolony wyłącznie w określonym środowisku wdrożeniowym |
| `requireFeatureFlag(flag, enabled?)`             | Dostęp zależny od flagi funkcji (`feature:<flag>:<enabled>`)   |

## Własne polityki {#custom-policies}

Własna polityka jest zwykłym obiektem — dodaj ją do rejestru
PolicyEngine i odwołuj się do niej po nazwie z poziomu `@Auth`:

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

## Kompozycja polityk {#composition}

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

> **Ustaw `cacheable: false` dla własnych polityk zależnych od czasu lub limitów żądań.**
> `PolicyEngine` domyślnie buforuje decyzje polityk przez 60 sekund, chyba że
> `policy.cacheable === false`. Wbudowane fabryki okien czasowych i limitów żądań
> ustawiają `cacheable: false` automatycznie; pominięcie tej flagi we własnej
> polityce uwierzytelniania krokowego MFA lub ograniczonej czasowo sprawiłoby,
> że wygasłe sprawdzenie nadal przechodziłoby pomyślnie nawet przez 60 sekund.

Silnik przerywa ewaluację (short-circuit) na pierwszej rozstrzygającej gałęzi —
operator AND kończy się niepowodzeniem natychmiast po odmowie pierwszego liścia,
a operator OR kończy się powodzeniem natychmiast po udzieleniu dostępu przez dowolny liść.

## Semantyka błędów {#failure-semantics}

Funkcja `enforceMethodAuthorization` tworzy wyjątek `TitanError` (`ErrorCode.FORBIDDEN`),
którego pole `message` ma wartość `PolicyDecision.reason || 'Access denied by policy'`,
a warstwa transportowa HTTP serializuje ten komunikat bezpośrednio do odpowiedzi JSON
ze statusem HTTP `403`. Dbaj o to, aby wartość `PolicyDecision.reason` była ogólna
i bezpieczna dla wywołujących — nigdy nie umieszczaj w `reason` wewnętrznych danych
diagnostycznych, znaczników czasu, tajnych progów ani stanu konta. Szczegóły
przeznaczone wyłącznie dla operatorów zapisuj w `PolicyDecision.metadata` oraz w
dzienniku audytu (zobacz [Ślad audytu](./audit-trail.md)).

## Konfiguracja dla konkretnych wywołań {#per-call-configuration}

Niektóre z wbudowanych polityk przyjmują argumenty specyficzne dla danej bramki
dostępu. Dekorator `@Auth({ policies })` dopasowuje **nazwy polityk (łańcuchy znaków)**
w rejestrze `PolicyEngine` i nie akceptuje obiektów polityk przekazywanych
bezpośrednio. Z tego powodu wywołanie fabryki z odpowiednią konfiguracją należy
dodać do rejestru jednorazowo podczas uruchamiania aplikacji, a następnie
wskazywać je nazwą generowaną przez tę fabrykę:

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

Każda fabryka wyprowadza swoje pole `name` deterministycznie na podstawie
przekazanych argumentów (zobacz kod źródłowy `BuiltInPolicies`), dzięki czemu
instancja dodana do rejestru oraz odwołanie w `@Auth` pozostają ze sobą spójne.

## Zobacz także {#see-also}

- [Uprawnienia](./permissions.md) — prostsza bramka oparta wyłącznie na
  uprawnieniach, wystarczająca w około 80% przypadków.
- [Nadpisania dla użytkowników](./overrides.md) — dodatkowe nadania uprawnień
  nakładane na uprawnienia wynikające z ról.
- [Ślad audytu](./audit-trail.md) — każda decyzja polityki jest zapisywana
  w dzienniku audytu wraz z przyczyną odmowy.
