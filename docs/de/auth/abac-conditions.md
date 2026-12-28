---
sidebar_position: 3
id: "de/auth/abac-conditions"
slug: "/de/docs/auth/abac-conditions"
title: "ABAC-Bedingungen"
description: "Kontextbezogene Zugriffsrichtlinien (Zeitfenster, IP-Regeln, Rate-Limits, Feature-Flags und benutzerdefinierte Prädikate) mit PolicyEngine und @Auth auswerten."
locale: "de"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# ABAC-Bedingungen {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` und `@Auth({ policies })`
sind in `@omnitron-dev/titan/netron/auth` implementiert und werden dort
durchgesetzt. Wenn eine Prüfung auf Rolle + Berechtigung nicht ausreicht – wenn
der Zugriff also auch davon abhängt, **wann**, **wo** oder **wie kürzlich**
sich der Aufrufer authentifiziert hat – registrieren Sie eine integrierte oder
benutzerdefinierte ABAC-Richtlinie in der `PolicyEngine`.

Eine `PolicyDefinition` ist eine benannte, asynchrone, seiteneffektfreie
Funktion, die den `ExecutionContext` der Anfrage entgegennimmt und eine
`PolicyDecision` zurückgibt.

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

`BuiltInPolicies` liefert die gängigen Muster mit:

| Factory                                          | Generierter Richtlinienname / Zweck                            |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Anonyme Aufrufer ablehnen                                      |
| `requireRole(role)`                               | Einzelne Rolle erforderlich                                    |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Mehrere Rollen kombinieren                                     |
| `requirePermission(perm)`                         | Einzelne Berechtigung erforderlich (Wildcard-fähig)            |
| `requireAnyPermission([…])`                       | Mindestens eine der Berechtigungen                             |
| `requirePermissionPattern(pattern)`               | Aufruferberechtigungen gegen ein Glob-/Regex-Muster abgleichen |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Tageszeitfenster (`cacheable: false`)                          |
| `requireBusinessHours(config)`                    | Geschäftszeiten- und Werktagsfenster (`cacheable: false`)      |
| `requireIP([…])` / `blockIP([…])`                 | IP-Zulassungs- (`ip:whitelist:...`) / IP-Sperrlisten (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Aufrufer innerhalb eines CIDR-Blocks zulassen                  |
| `requireAttribute(path, value)`                   | Beliebiger Punktpfad-Abgleich gegen den `ExecutionContext` (z. B. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2-/OIDC-Scope                                             |
| `rateLimit(maxRequests, windowMs)`                | In-Memory-Rate-Limit pro Aufrufer (`cacheable: false`)         |
| `requireRateLimit(logger, config)`                | Logger-gestütztes konfigurierbares Rate-Limit (`cacheable: false`) |
| `requireTenantIsolation()`                        | Mandanten-Invariante (Multi-Tenant): Tenant des Akteurs === Tenant der Ressource |
| `requireEnvironment(env)`                         | Nur in einer bestimmten Deployment-Umgebung zulassen           |
| `requireFeatureFlag(flag, enabled?)`              | Über ein Feature-Flag steuern (`feature:<flag>:<enabled>`)     |

## Benutzerdefinierte Richtlinien {#custom-policies}

Eine benutzerdefinierte Richtlinie ist ein einfaches Objekt – registrieren Sie
es in der PolicyEngine und referenzieren Sie es über seinen Namen in `@Auth`:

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

## Komposition {#composition}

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

> **Setzen Sie `cacheable: false` bei zeit- und ratensensitiven benutzerdefinierten Richtlinien.**
> `PolicyEngine` cached Richtlinienentscheidungen standardmäßig für 60 Sekunden,
> sofern nicht `policy.cacheable === false` gesetzt ist. Integrierte Zeitfenster-
> und Rate-Limit-Factories setzen `cacheable: false` automatisch; wenn Sie dies
> bei einer benutzerdefinierten Step-up-MFA- oder zeitgebundenen Richtlinie
> weglassen, könnte eine abgelaufene Prüfung bis zu 60 Sekunden lang weiterhin
> erfolgreich sein.

Die Engine bricht beim ersten entscheidenden Zweig per Kurzschlussauswertung
ab – AND schlägt fehl, sobald ein Blatt ablehnt, OR ist erfolgreich, sobald ein
Blatt zulässt.

## Fehlersemantik {#failure-semantics}

`PolicyDecision.reason` wird zusammen mit der `false`-Entscheidung im Audit-Log
erfasst, sodass der Betreiber sieht, welche Prüfung abgelehnt hat und warum.
Stellen Sie den Grund Administratoren über dieselbe Audit-Log-Oberfläche bereit
(siehe [Audit-Trail](./audit-trail.md)); geben Sie ihn niemals an den Aufrufer
zurück – das wäre ein Informationsleck.

## Konfiguration pro Aufruf {#per-call-configuration}

Einige der integrierten Richtlinien nehmen Parameter entgegen, die spezifisch
für die jeweilige Prüfung sind. `@Auth({ policies })` löst **Richtliniennamen als
Strings** gegen die `PolicyEngine`-Registry auf – Inline-Richtlinienobjekte
werden nicht akzeptiert. Registrieren Sie die parametrisierte Factory daher
einmalig beim Bootstrap und referenzieren Sie sie anschließend über den von der
Factory generierten Namen:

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

Jede Factory leitet ihr `name`-Attribut deterministisch aus ihren Argumenten ab
(siehe den Quellcode von `BuiltInPolicies`), sodass die registrierte Instanz
und die `@Auth`-Referenz synchron bleiben.

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) — die einfachere, rein berechtigungsbasierte
  Prüfung, die etwa 80 % der Anwendungsfälle abdeckt.
- [Benutzerspezifische Überschreibungen](./overrides.md) — additive Gewährungen
  zusätzlich zu rollenbasierten Berechtigungen.
- [Audit-Trail](./audit-trail.md) — jede Richtlinienentscheidung wird zusammen
  mit dem Ablehnungsgrund im Audit-Log protokolliert.
