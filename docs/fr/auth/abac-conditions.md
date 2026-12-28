---
sidebar_position: 3
id: "fr/auth/abac-conditions"
slug: "/fr/docs/auth/abac-conditions"
title: "Conditions ABAC"
description: "Évaluez les politiques d'accès contextuelles (plages horaires, règles IP, limites de débit, indicateurs de fonctionnalité et prédicats personnalisés) avec PolicyEngine et @Auth."
locale: "fr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Conditions ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` et `@Auth({ policies })`
sont implémentés et appliqués dans `@omnitron-dev/titan/netron/auth`. Lorsqu'une
vérification rôle + permission ne suffit pas — quand l'accès dépend aussi du
**moment**, du **lieu** ou de **l'ancienneté de l'authentification** de
l'appelant — enregistrez une politique ABAC intégrée ou personnalisée auprès du
`PolicyEngine`.

Une `PolicyDefinition` est une fonction nommée, asynchrone et sans effet de bord
qui reçoit l'`ExecutionContext` de la requête et retourne une `PolicyDecision`.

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
| `requireAuth()`                                   | Rejeter les appelants anonymes                                 |
| `requireRole(role)`                               | Rôle unique requis                                             |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combiner plusieurs rôles                                       |
| `requirePermission(perm)`                         | Permission unique requise (compatible avec les jokers)         |
| `requireAnyPermission([…])`                       | Au moins une parmi                                             |
| `requirePermissionPattern(pattern)`               | Faire correspondre les permissions de l'appelant à un motif glob/regex |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Plage horaire quotidienne (`cacheable: false`)                 |
| `requireBusinessHours(config)`                    | Plage de jours et d'heures ouvrés (`cacheable: false`)         |
| `requireIP([…])` / `blockIP([…])`                 | Listes d'autorisation (`ip:whitelist:...`) / de blocage (`ip:blacklist:...`) IP |
| `requireIPRange(cidr)`                            | Autoriser les appelants appartenant à un bloc CIDR             |
| `requireAttribute(path, value)`                   | Correspondance sur un chemin pointé arbitraire dans `ExecutionContext` (par ex. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Portée (scope) OAuth2/OIDC                                     |
| `rateLimit(maxRequests, windowMs)`                | Limite de débit en mémoire par appelant (`cacheable: false`)   |
| `requireRateLimit(logger, config)`                | Limite de débit configurable adossée à un logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invariant multi-locataire : locataire de l'acteur === locataire de la ressource |
| `requireEnvironment(env)`                         | Autoriser uniquement dans un environnement de déploiement spécifique |
| `requireFeatureFlag(flag, enabled?)`              | Conditionner par un indicateur de fonctionnalité (`feature:<flag>:<enabled>`) |

## Politiques personnalisées {#custom-policies}

Une politique personnalisée est un simple objet — enregistrez-la auprès du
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

## Composition {#composition}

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

> **Définissez `cacheable: false` sur les politiques personnalisées sensibles au temps et au débit.**
> `PolicyEngine` met en cache les décisions de politique pendant 60 secondes par défaut,
> sauf si `policy.cacheable === false`. Les fabriques intégrées de plage horaire et de
> limite de débit définissent automatiquement `cacheable: false` ; l'omettre sur une
> politique personnalisée d'authentification MFA renforcée ou limitée dans le temps
> laisserait une vérification expirée continuer à passer pendant jusqu'à 60 s.

Le moteur court-circuite dès la première branche décisive — AND
échoue dès qu'une feuille refuse, OR réussit dès qu'une feuille
autorise.

## Sémantique d'échec {#failure-semantics}

`PolicyDecision.reason` est enregistré dans le journal d'audit avec
la décision `false` afin que l'opérateur voie quelle barrière a refusé
l'accès et pourquoi. Affichez ce motif aux administrateurs via la même
interface de journal d'audit (voir [Journal d'audit](./audit-trail.md)) ;
ne le renvoyez jamais à l'appelant — cela constituerait une fuite d'information.

## Configuration par appel {#per-call-configuration}

Quelques-unes des politiques intégrées prennent des paramètres propres à la barrière.
`@Auth({ policies })` résout des **chaînes de nom de politique** dans le registre du
`PolicyEngine` — il n'accepte pas d'objets de politique en ligne — donc enregistrez
la fabrique paramétrée une fois au démarrage, puis référencez-la par le nom que
la fabrique génère :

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
arguments (voir les sources de `BuiltInPolicies`), de sorte que l'instance
enregistrée et la référence `@Auth` restent synchronisées.

## Voir aussi {#see-also}

- [Permissions](./permissions.md) — le contrôle plus simple basé uniquement
  sur les permissions, qui couvre environ 80 % des cas.
- [Dérogations par utilisateur](./overrides.md) — attributions additives en
  complément des permissions dérivées des rôles.
- [Journal d'audit](./audit-trail.md) — chaque décision de politique est
  journalisée dans l'audit avec le motif de refus.
