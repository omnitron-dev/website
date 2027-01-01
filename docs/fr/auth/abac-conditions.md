---
sidebar_position: 3
id: "fr/auth/abac-conditions"
slug: "/fr/docs/auth/abac-conditions"
title: "Conditions ABAC"
description: "Évaluez des politiques d'accès contextuelles (plages horaires, règles IP, limites de débit, drapeaux de fonctionnalités et prédicats personnalisés) avec PolicyEngine et @Auth."
locale: "fr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# Conditions ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` et `@Auth({ policies })`
sont implémentés et appliqués dans `@omnitron-dev/titan/netron/auth`. Lorsqu'une
vérification de rôle et de permission ne suffit pas — lorsque l'accès dépend
également du **moment**, du **lieu** ou de **l'ancienneté de l'authentification**
de l'appelant — enregistrez une politique ABAC intégrée ou personnalisée auprès
du `PolicyEngine`.

Une `PolicyDefinition` est une fonction nommée, asynchrone et sans effet de bord
qui prend l'`ExecutionContext` de la requête et retourne une `PolicyDecision`.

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

## Politiques intégrées {#built-in-policies}

`BuiltInPolicies` fournit les modèles courants :

| Fabrique                                         | Nom de politique généré / objectif                             |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Rejeter les appelants anonymes                                 |
| `requireRole(role)`                              | Un seul rôle requis                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combiner plusieurs rôles                                       |
| `requirePermission(perm)`                        | Une seule permission requise (compatible avec les jokers)      |
| `requireAnyPermission([…])`                      | Au moins une parmi la liste                                    |
| `requirePermissionPattern(pattern)`              | Faire correspondre les permissions de l'appelant à un motif glob/regex |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Plage horaire dans la journée (`cacheable: false`)             |
| `requireBusinessHours(config)`                   | Plage de jours et d'heures ouvrables (`cacheable: false`)      |
| `requireIP([…])` / `blockIP([…])`                | Listes d'autorisation (`ip:whitelist:...`) et de blocage (`ip:blacklist:...`) d'adresses IP |
| `requireIPRange(cidr)`                           | Autoriser les appelants appartenant à un bloc CIDR             |
| `requireAttribute(path, value)`                  | Correspondance arbitraire sur un chemin pointé dans l'`ExecutionContext` (par exemple `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Scope OAuth2/OIDC                                              |
| `rateLimit(maxRequests, windowMs)`               | Limite de débit en mémoire par appelant (`cacheable: false`)   |
| `requireRateLimit(logger, config)`               | Limite de débit configurable adossée à un logger (`cacheable: false`) |
| `requireTenantIsolation()`                       | Invariant multi-locataire : locataire de l'acteur === locataire de la ressource |
| `requireEnvironment(env)`                        | Autoriser uniquement dans un environnement de déploiement spécifique |
| `requireFeatureFlag(flag, enabled?)`             | Conditionner l'accès à un drapeau de fonctionnalité (`feature:<flag>:<enabled>`) |

## Politiques personnalisées {#custom-policies}

Une politique personnalisée est un simple objet — enregistrez-la sur le
PolicyEngine et référencez-la par son nom depuis `@Auth` :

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

## Composition {#composition}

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

> **Définissez `cacheable: false` sur les politiques personnalisées sensibles au temps et au débit.**
> `PolicyEngine` met en cache les décisions de politique pendant 60 secondes par défaut, sauf si
> `policy.cacheable === false`. Les fabriques intégrées de plages horaires et de limitation de débit
> définissent `cacheable: false` automatiquement ; l'omettre sur une politique personnalisée
> d'authentification MFA renforcée ou limitée dans le temps permettrait à une vérification expirée
> de continuer à réussir pendant jusqu'à 60 s.

`or` / `evaluateAny` court-circuite séquentiellement dès qu'une branche autorise l'accès ;
`and` / `evaluateAll` exécute toutes les branches de manière concurrente via `Promise.all` (il ne
court-circuite **pas**).

## Sémantique d'échec {#failure-semantics}

`enforceMethodAuthorization` construit une `TitanError` (`ErrorCode.FORBIDDEN`)
dont le `message` est `PolicyDecision.reason || 'Access denied by policy'`, et
le transport HTTP sérialise ce message directement dans la réponse JSON HTTP `403`.
Gardez `PolicyDecision.reason` générique et sûr pour les appelants — n'incluez jamais
de diagnostics internes, d'horodatages, de seuils secrets ou d'état de compte dans
`reason`. Placez les détails réservés aux opérateurs dans `PolicyDecision.metadata`
et dans votre journal d'audit (voir [Piste d'audit](./audit-trail.md)).

## Configuration par appel {#per-call-configuration}

Certaines politiques intégrées acceptent des paramètres propres au point de contrôle.
`@Auth({ policies })` résout des **chaînes de noms de politiques** dans le
registre du `PolicyEngine` — il n'accepte pas d'objets de politique en ligne —
enregistrez donc la fabrique paramétrée une fois au démarrage, puis
référencez-la par le nom généré par la fabrique :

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

Chaque fabrique dérive son `name` de manière déterministe à partir de ses
arguments (voir le code source de `BuiltInPolicies`), afin que l'instance
enregistrée et la référence `@Auth` restent synchronisées.

## Voir aussi {#see-also}

- [Permissions](./permissions.md) — le contrôle plus simple basé uniquement
  sur les permissions, qui couvre environ 80 % des cas.
- [Dérogations par utilisateur](./overrides.md) — attributions additives en
  complément des permissions dérivées des rôles.
- [Piste d'audit](./audit-trail.md) — chaque décision de politique est
  journalisée dans l'audit avec le motif de refus.
