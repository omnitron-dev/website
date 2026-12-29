---
sidebar_position: 3
id: "it/auth/abac-conditions"
slug: "/it/docs/auth/abac-conditions"
title: "Condizioni ABAC"
description: "Valuta policy di accesso contestuali (finestre temporali, regole IP, limiti di frequenza, feature flag e predicati personalizzati) con PolicyEngine e @Auth."
locale: "it"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Condizioni ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` e `@Auth({ policies })`
sono implementati e applicati in `@omnitron-dev/titan/netron/auth`. Quando un controllo
basato su ruolo e permessi non è sufficiente — quando l'accesso dipende anche da **quando**,
**dove** o **quanto di recente** il chiamante si è autenticato — registra una
policy ABAC integrata o personalizzata su `PolicyEngine`.

Una `PolicyDefinition` è una funzione asincrona, dotata di nome e priva di effetti collaterali
che riceve l'`ExecutionContext` della richiesta e restituisce
una `PolicyDecision`.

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

## Policy integrate {#built-in-policies}

`BuiltInPolicies` fornisce i formati più comuni:

| Factory                                          | Nome della policy generata / scopo                             |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rifiuta i chiamanti anonimi                                    |
| `requireRole(role)`                               | Richiede un singolo ruolo                                      |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combina più ruoli                                              |
| `requirePermission(perm)`                         | Richiede un singolo permesso (con supporto ai caratteri jolly) |
| `requireAnyPermission([…])`                       | Almeno uno tra i permessi indicati                             |
| `requirePermissionPattern(pattern)`               | Confronta i permessi del chiamante con un pattern glob/regex   |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | Finestra oraria giornaliera (`cacheable: false`)              |
| `requireBusinessHours(config)`                    | Finestra di giorni e orari lavorativi (`cacheable: false`)     |
| `requireIP([…])` / `blockIP([…])`                 | Liste di IP consentiti (`ip:whitelist:...`) / bloccati (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Consente i chiamanti all'interno di un blocco CIDR             |
| `requireAttribute(path, value)`                   | Confronto su un percorso puntato arbitrario nell'`ExecutionContext` (ad es. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Scope OAuth2/OIDC                                              |
| `rateLimit(maxRequests, windowMs)`                | Limite di frequenza in memoria per chiamante (`cacheable: false`) |
| `requireRateLimit(logger, config)`                | Limite di frequenza configurabile supportato da logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invariante multi-tenant: tenant dell'attore === tenant della risorsa |
| `requireEnvironment(env)`                         | Consente solo in uno specifico ambiente di deploy              |
| `requireFeatureFlag(flag, enabled?)`              | Vincola l'accesso a un feature flag (`feature:<flag>:<enabled>`) |

## Policy personalizzate {#custom-policies}

Una policy personalizzata è un semplice oggetto: registrala su
PolicyEngine e richiamala per nome da `@Auth`:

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

## Composizione {#composition}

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

> **Imposta `cacheable: false` sulle policy personalizzate sensibili al tempo e alla frequenza.**
> `PolicyEngine` memorizza in cache le decisioni delle policy per 60 secondi per impostazione predefinita, a meno che
> `policy.cacheable === false`. Le factory integrate per finestre temporali e limiti di frequenza
> impostano automaticamente `cacheable: false`; ometterlo in una policy personalizzata di MFA step-up o
> vincolata al tempo consentirebbe a un controllo scaduto di continuare a passare fino a 60 secondi.

Il motore esegue un cortocircuito sul primo ramo decisivo: AND
fallisce non appena una foglia nega l'accesso, mentre OR ha successo non appena una
lo consente.

## Semantica di fallimento {#failure-semantics}

`enforceMethodAuthorization` costruisce un `TitanError` (`ErrorCode.FORBIDDEN`)
il cui `message` è `PolicyDecision.reason || 'Access denied by policy'`, e
il trasporto HTTP serializza tale messaggio direttamente nella risposta JSON HTTP `403`.
Mantieni `PolicyDecision.reason` generico e sicuro per i chiamanti: non inserire mai
diagnostica interna, timestamp, soglie segrete o stato dell'account in
`reason`. Inserisci i dettagli riservati agli operatori in `PolicyDecision.metadata` e nel tuo
audit log (vedi [Audit trail](./audit-trail.md)).

## Configurazione per chiamata {#per-call-configuration}

Alcune delle policy integrate accettano parametri specifici per il controllo.
`@Auth({ policies })` risolve **stringhe con il nome della policy** rispetto al
registro di `PolicyEngine` — non accetta oggetti policy inline — quindi registra
la factory parametrizzata una sola volta in fase di bootstrap,
poi richiamala tramite il nome generato dalla factory:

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
argomenti (vedi il sorgente di `BuiltInPolicies`), in modo che l'istanza
registrata e il riferimento in `@Auth` restino sincronizzati.

## Vedi anche {#see-also}

- [Permessi](./permissions.md) — il controllo più semplice basato solo sui permessi
  che copre circa l'80% dei casi.
- [Override per utente](./overrides.md) — concessioni aggiuntive oltre ai
  permessi derivati dal ruolo.
- [Audit trail](./audit-trail.md) — ogni decisione delle policy viene
  registrata nell'audit log con il motivo del rifiuto.
