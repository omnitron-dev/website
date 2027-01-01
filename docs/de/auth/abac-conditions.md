---
sidebar_position: 3
id: "de/auth/abac-conditions"
slug: "/de/docs/auth/abac-conditions"
title: "ABAC-Bedingungen"
description: "Kontextabhängige Zugriffsrichtlinien (Zeitfenster, IP-Regeln, Rate-Limits, Feature-Flags und benutzerdefinierte Prädikate) mit PolicyEngine und @Auth auswerten."
locale: "de"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# ABAC-Bedingungen {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` und `@Auth({ policies })`
werden in `@omnitron-dev/titan/netron/auth` implementiert und durchgesetzt. Wenn eine Prüfung auf Rolle
+ Berechtigung nicht ausreicht – wenn der Zugriff also auch davon abhängt, **wann**,
**wo** oder **wie kürzlich sich der Aufrufer authentifiziert hat** –, registrieren Sie eine
integrierte oder benutzerdefinierte ABAC-Richtlinie bei der `PolicyEngine`.

Eine `PolicyDefinition` ist eine benannte, asynchrone und seiteneffektfreie
Funktion, die den `ExecutionContext` der Anfrage entgegennimmt und
eine `PolicyDecision` zurückgibt.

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

## Integrierte Richtlinien {#built-in-policies}

`BuiltInPolicies` stellt die gängigen Varianten bereit:

| Factory                                          | Generierter Richtlinienname / Zweck                            |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Anonyme Aufrufer ablehnen                                      |
| `requireRole(role)`                               | Einzelne Rolle erforderlich                                    |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Mehrere Rollen kombinieren                                     |
| `requirePermission(perm)`                         | Einzelne Berechtigung erforderlich (mit Wildcard-Unterstützung) |
| `requireAnyPermission([…])`                       | Mindestens eine der angegebenen Berechtigungen                 |
| `requirePermissionPattern(pattern)`               | Berechtigungen des Aufrufers gegen ein Glob-/Regex-Muster prüfen |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Tageszeitfenster (`cacheable: false`)                          |
| `requireBusinessHours(config)`                    | Werktag- und Geschäftszeitenfenster (`cacheable: false`)       |
| `requireIP([…])` / `blockIP([…])`                 | IP-Zulassungs- (`ip:whitelist:...`) / Sperrlisten (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Aufrufer innerhalb eines CIDR-Blocks zulassen                  |
| `requireAttribute(path, value)`                   | Beliebiger Abgleich über Punktnotation gegen den `ExecutionContext` (z. B. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC-Scope                                              |
| `rateLimit(maxRequests, windowMs)`                | Aufruferbezogenes In-Memory-Rate-Limit (`cacheable: false`)    |
| `requireRateLimit(logger, config)`                | Logger-gestütztes konfigurierbares Rate-Limit (`cacheable: false`) |
| `requireTenantIsolation()`                        | Multi-Tenant-Invariante: Mandant des Akteurs === Mandant der Ressource |
| `requireEnvironment(env)`                         | Nur in einer bestimmten Deployment-Umgebung zulassen           |
| `requireFeatureFlag(flag, enabled?)`              | Hinter einem Feature-Flag absichern (`feature:<flag>:<enabled>`) |

## Benutzerdefinierte Richtlinien {#custom-policies}

Eine benutzerdefinierte Richtlinie ist ein einfaches Objekt – registrieren Sie es bei der
PolicyEngine und referenzieren Sie es namentlich über `@Auth`:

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

## Komposition {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy (e.g. deny in production)
@Auth({ policies: { not: 'env:production' } })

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

> **Setzen Sie `cacheable: false` bei zeit- und ratensensitiven benutzerdefinierten Richtlinien.**
> `PolicyEngine` speichert Richtlinienentscheidungen standardmäßig 60 Sekunden lang im Cache, sofern nicht
> `policy.cacheable === false` gesetzt ist. Integrierte Zeitfenster- und Rate-Limit-Factories
> setzen `cacheable: false` automatisch; wird dies bei einer benutzerdefinierten Step-up-MFA- oder
> zeitgebundenen Richtlinie weggelassen, könnte eine abgelaufene Prüfung noch bis zu 60 s lang weiterhin bestehen.

`or` / `evaluateAny` bricht sequenziell per Short-Circuit ab, sobald ein Zweig den Zugriff erlaubt;
`and` / `evaluateAll` führt alle Zweige gleichzeitig über `Promise.all` aus (es nutzt
**kein** Short-Circuiting).

## Fehlersemantik {#failure-semantics}

`enforceMethodAuthorization` erstellt einen `TitanError` (`ErrorCode.FORBIDDEN`),
dessen `message` gleich `PolicyDecision.reason || 'Access denied by policy'` ist, und
der HTTP-Transport serialisiert diese Nachricht direkt in die HTTP-`403`-JSON-Antwort.
Halten Sie `PolicyDecision.reason` generisch und unbedenklich für Aufrufer – legen Sie niemals
interne Diagnosedaten, Zeitstempel, geheime Schwellenwerte oder Kontostatus in
`reason` ab. Details nur für Betreiber gehören in `PolicyDecision.metadata` und in Ihr
Audit-Protokoll (siehe [Audit-Protokoll](./audit-trail.md)).

## Konfiguration pro Aufruf {#per-call-configuration}

Einige der integrierten Richtlinien nehmen Parameter entgegen, die spezifisch für den jeweiligen Guard sind.
`@Auth({ policies })` löst **Richtliniennamen als Strings** gegen die
Registry der `PolicyEngine` auf – es akzeptiert keine Inline-Richtlinienobjekte –
registrieren Sie die parametrisierte Factory also einmal beim Bootstrap und
referenzieren Sie sie anschließend über den von der Factory generierten Namen:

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

Jede Factory leitet ihren `name` deterministisch aus ihren
Argumenten ab (siehe den Quellcode von `BuiltInPolicies`), sodass die registrierte
Instanz und die `@Auth`-Referenz synchron bleiben.

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) – der einfachere rein berechtigungsbasierte
  Guard, der ca. 80 % der Fälle abdeckt.
- [Benutzerbezogene Überschreibungen](./overrides.md) – additive Freigaben zusätzlich
  zu rollenbasierten Berechtigungen.
- [Audit-Protokoll](./audit-trail.md) – jede Richtlinienentscheidung wird
  zusammen mit dem Ablehnungsgrund im Audit-Protokoll erfasst.
