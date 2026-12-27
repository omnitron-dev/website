---
sidebar_position: 3
id: "fr/auth/abac-conditions"
slug: "/fr/docs/auth/abac-conditions"
title: "Conditions ABAC"
description: "Proposition de conception pour l'évaluation de règles d'accès contextuelles telles que les plages horaires, les conditions réseau et l'authentification récente."
locale: "fr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Conditions ABAC {#abac-conditions}

:::caution{title="RFC de conception"}
Les conditions ABAC (plages horaires, IP, vérifications MFA récentes) font partie de la pile d'autorisation prévue. Aujourd'hui, Omnitron n'évalue pas les prédicats sur les attributs de requête ; les formes de politiques ci-dessous représentent la conception cible.
:::

Lorsqu'une vérification de rôle + permission ne suffit pas — lorsque l'accès dépend également du **moment**, du **lieu** ou de **l'ancienneté de l'authentification** de l'appelant — rédigez une politique ABAC.

Une `PolicyDefinition` est une fonction nommée, asynchrone et sans effet de bord qui prend l'`ExecutionContext` de la requête et retourne une `PolicyDecision`.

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

## Politiques intégrées {#built-in-policies}

`BuiltInPolicies` fournit les modèles courants :

| Fabrique                                         | Objectif                                                       |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rejeter les appelants anonymes                                 |
| `requireRole(role)`                               | Rôle unique requis                                             |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combiner plusieurs rôles                                       |
| `requirePermission(perm)`                         | Permission unique requise (prend en charge les jokers)         |
| `requireAnyPermission([…])`                       | Au moins une permission parmi la liste                         |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | Plage horaire dans la journée                                  |
| `requireIP([…])` / `blockIP([…])`                 | Listes d'IP autorisées / bloquées                              |
| `requireAttribute(path, value)`                   | Correspondance arbitraire par chemin pointé sur l'`ExecutionContext` (par ex. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Portée OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`                | Limitation de débit par appelant (la politique refuse en cas de dépassement) |
| `requireTenantIsolation()`                        | Invariant multi-tenant : tenant de l'acteur === tenant de la ressource |
| `requireEnvironment(env)`                         | Autoriser uniquement dans un environnement de déploiement spécifique |
| `requireFeatureFlag(flag, enabled?)`              | Protéger derrière un drapeau de fonctionnalité (feature flag)  |

## Politiques personnalisées {#custom-policies}

Une politique personnalisée est un simple objet — enregistrez-la dans le PolicyEngine et référencez-la par son nom depuis `@Auth` :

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

## Composition {#composition}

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

Le moteur court-circuite sur la première branche décisive : un ET échoue dès qu'une feuille refuse, un OU réussit dès qu'une feuille autorise.

## Sémantique d'échec {#failure-semantics}

`PolicyDecision.reason` est enregistré dans le journal d'audit avec la décision `false` afin que l'opérateur voie quelle règle a refusé l'accès et pourquoi. Affichez cette raison aux administrateurs via la même interface de journal d'audit (voir [Piste d'audit](./audit-trail.md)) ; ne la renvoyez jamais à l'appelant — cela constituerait une fuite d'informations.

## Configuration par appel {#per-call-configuration}

Quelques-unes des politiques intégrées acceptent des paramètres propres au contrôle visé. `@Auth({ policies })` résout des **chaînes de noms de politiques** dans le registre `PolicyEngine` — il n'accepte pas d'objets de politique en ligne — donc enregistrez la fabrique paramétrée une seule fois au démarrage, puis référencez-la par le nom généré par la fabrique :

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

Chaque fabrique dérive son `name` de manière déterministe à partir de ses arguments (voir le code source de `BuiltInPolicies`), afin que l'instance enregistrée et la référence `@Auth` restent synchronisées.

## Voir aussi {#see-also}

- [Permissions](./permissions.md) — le contrôle plus simple basé uniquement sur les permissions qui couvre environ 80 % des cas.
- [Dérogations par utilisateur](./overrides.md) — octrois additifs venant s'ajouter aux permissions dérivées des rôles.
- [Piste d'audit](./audit-trail.md) — chaque décision de politique est journalisée dans l'audit avec le motif de refus.
