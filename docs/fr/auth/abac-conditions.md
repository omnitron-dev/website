---
sidebar_position: 3
id: "fr/auth/abac-conditions"
slug: "/fr/docs/auth/abac-conditions"
title: "Conditions ABAC"
description: "Évaluez des politiques d'accès contextuelles (plages horaires, règles IP, limitation de débit, indicateurs de fonctionnalité et prédicats personnalisés) avec PolicyEngine et @Auth."
locale: "fr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Conditions ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` et `@Auth({ policies })`
sont implémentés et appliqués dans `@omnitron-dev/titan/netron/auth`. Lorsqu'une
vérification basée uniquement sur les rôles et les permissions ne suffit plus —
lorsque l'accès dépend également du **moment**, du **lieu** ou de la **récence
de l'authentification** de l'appelant — enregistrez une politique ABAC intégrée
ou personnalisée dans `PolicyEngine`.

Une `PolicyDefinition` est une fonction asynchrone nommée et sans effet de bord
qui reçoit le `ExecutionContext` de la requête et retourne une `PolicyDecision`.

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
| `requireRole(role)`                              | Rôle unique requis                                             |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combiner plusieurs rôles                                       |
| `requirePermission(perm)`                        | Permission unique requise (prend en charge les caractères génériques) |
| `requireAnyPermission([…])`                      | Au moins une permission parmi la liste                         |
| `requirePermissionPattern(pattern)`              | Faire correspondre les permissions de l'appelant à un motif glob/regex |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Plage horaire journalière (`cacheable: false`)                 |
| `requireBusinessHours(config)`                   | Plage de jours et d'heures ouvrés (`cacheable: false`)         |
| `requireIP([…])` / `blockIP([…])`                | Listes d'autorisation (`ip:whitelist:...`) / de blocage (`ip:blacklist:...`) d'IP |
| `requireIPRange(cidr)`                           | Autoriser les appelants appartenant à une plage CIDR           |
| `requireAttribute(path, value)`                  | Correspondance sur un chemin pointé arbitraire dans `ExecutionContext` (par ex. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Portée OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`               | Limitation de débit en mémoire par appelant (`cacheable: false`) |
| `requireRateLimit(logger, config)`               | Limitation de débit configurable adossée à un logger (`cacheable: false`) |
| `requireTenantIsolation()`                       | Invariant multi-locataire : le locataire de l'acteur === le locataire de la ressource |
| `requireEnvironment(env)`                        | Autoriser uniquement dans un environnement de déploiement spécifique |
| `requireFeatureFlag(flag, enabled?)`             | Conditionner à un indicateur de fonctionnalité (`feature:<flag>:<enabled>`) |

## Politiques personnalisées {#custom-policies}

Une politique personnalisée est un simple objet — enregistrez-la dans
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
> `PolicyEngine` met en cache les décisions de politique pendant 60 secondes par défaut, sauf si
> `policy.cacheable === false`. Les fabriques intégrées de plage horaire et de limitation de débit
> définissent `cacheable: false` automatiquement ; l'omettre sur une politique personnalisée
> d'authentification multifacteur renforcée ou limitée dans le temps laisserait passer une vérification expirée pendant jusqu'à 60 s.

Le moteur court-circuite dès la première branche décisive — AND
échoue dès qu'une feuille refuse, OR réussit dès qu'une feuille
autorise.

## Sémantique d'échec {#failure-semantics}

`enforceMethodAuthorization` construit une `TitanError` (`ErrorCode.FORBIDDEN`)
dont le `message` est `PolicyDecision.reason || 'Access denied by policy'`, et
le transport HTTP sérialise ce message directement dans la réponse JSON HTTP `403`.
Veillez à ce que `PolicyDecision.reason` reste générique et sûr pour les appelants — ne placez jamais
de diagnostics internes, d'horodatages, de seuils secrets ou d'états de compte dans
`reason`. Placez les détails réservés aux opérateurs dans `PolicyDecision.metadata` et dans votre
journal d'audit (voir [Piste d'audit](./audit-trail.md)).

## Configuration par appel {#per-call-configuration}

Certaines politiques intégrées acceptent des paramètres propres au contrôle d'accès.
`@Auth({ policies })` résout des **chaînes de noms de politiques** dans le registre
de `PolicyEngine` — il n'accepte pas d'objets de politique en ligne — donc enregistrez
la fabrique paramétrée une seule fois au démarrage, puis référencez-la par le nom que la fabrique génère :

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
arguments (voir le code source de `BuiltInPolicies`), de sorte que l'instance
enregistrée et la référence `@Auth` restent synchronisées.

## Voir aussi {#see-also}

- [Permissions](./permissions.md) — le contrôle plus simple basé uniquement
  sur les permissions, qui couvre environ 80 % des cas.
- [Dérogations par utilisateur](./overrides.md) — des droits supplémentaires ajoutés
  aux permissions dérivées des rôles.
- [Piste d'audit](./audit-trail.md) — chaque décision de politique est
  journalisée dans l'audit avec la raison du refus.
