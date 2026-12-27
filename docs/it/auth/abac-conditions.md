---
sidebar_position: 3
id: "it/auth/abac-conditions"
slug: "/it/docs/auth/abac-conditions"
title: "Condizioni ABAC"
description: "Proposta di progettazione per la valutazione di regole di accesso contestuali come fasce orarie, condizioni di rete e autenticazione recente."
locale: "it"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Condizioni ABAC {#abac-conditions}

:::caution{title="RFC di progettazione"}
Le condizioni ABAC (fasce orarie, IP, controlli MFA recenti) fanno parte dello stack di autorizzazione pianificato. L'attuale versione di Omnitron non valuta predicati sugli attributi della richiesta; le forme di policy riportate di seguito rappresentano il design target.
:::

Quando un controllo basato su ruolo e permessi non basta — quando l'accesso dipende anche da **quando**, **dove** o **quanto recentemente si è autenticato** il chiamante — scrivi una policy ABAC.

Una `PolicyDefinition` è una funzione asincrona, dotata di nome e priva di effetti collaterali che riceve l'`ExecutionContext` della richiesta e restituisce una `PolicyDecision`.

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

## Policy integrate {#built-in-policies}

`BuiltInPolicies` fornisce le varianti più comuni:

| Factory                                          | Scopo                                                          |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rifiuta i chiamanti anonimi                                    |
| `requireRole(role)`                               | Singolo ruolo richiesto                                        |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combina più ruoli                                              |
| `requirePermission(perm)`                         | Singolo permesso richiesto (con supporto wildcard)             |
| `requireAnyPermission([…])`                       | Almeno uno tra quelli indicati                                 |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Fascia oraria giornaliera                                      |
| `requireIP([…])` / `blockIP([…])`                 | Liste di IP consentiti / bloccati                              |
| `requireAttribute(path, value)`                   | Corrispondenza arbitraria su percorso puntato nell'`ExecutionContext` (es. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Scope OAuth2/OIDC                                              |
| `rateLimit(maxRequests, windowMs)`                | Rate limit per chiamante (la policy nega l'accesso al superamento della soglia) |
| `requireTenantIsolation()`                        | Invariante multi-tenant: tenant dell'attore === tenant della risorsa |
| `requireEnvironment(env)`                         | Consente l'accesso solo in uno specifico ambiente di deploy    |
| `requireFeatureFlag(flag, enabled?)`              | Accesso subordinato a un feature flag                          |

## Policy personalizzate {#custom-policies}

Una policy personalizzata è un semplice oggetto — registrala nel
PolicyEngine e referenziala per nome tramite `@Auth`:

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

## Composizione {#composition}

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

Il motore esegue uno short-circuit sul primo ramo decisivo — AND
fallisce non appena una foglia nega l'accesso, OR ha successo non appena
una lo consente.

## Semantica dei fallimenti {#failure-semantics}

`PolicyDecision.reason` viene registrato nell'audit log insieme alla
decisione `false`, così l'operatore vede quale controllo ha negato l'accesso
e perché. Mostra questa motivazione agli amministratori tramite la stessa UI
dell'audit log (vedi [Audit trail](./audit-trail.md)); non restituirla mai al
chiamante — costituirebbe una fuga di informazioni.

## Configurazione per singola chiamata {#per-call-configuration}

Alcune policy integrate accettano parametri specifici per il singolo controllo.
`@Auth({ policies })` risolve **stringhe di nomi di policy** rispetto al
registro di `PolicyEngine` — non accetta oggetti policy inline — quindi
registra una sola volta la factory parametrizzata in fase di bootstrap,
poi referenziala con il nome generato dalla factory:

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

Ogni factory deriva il proprio `name` in modo deterministico dai suoi
argomenti (vedi i sorgenti di `BuiltInPolicies`), così l'istanza registrata
e il riferimento in `@Auth` restano allineati.

## Vedi anche {#see-also}

- [Permessi](./permissions.md) — il controllo più semplice basato solo sui
  permessi, che copre circa l'80% dei casi.
- [Override per utente](./overrides.md) — concessioni aggiuntive rispetto ai
  permessi derivati dai ruoli.
- [Audit trail](./audit-trail.md) — ogni decisione di policy viene registrata
  nell'audit log con la motivazione del rifiuto.
