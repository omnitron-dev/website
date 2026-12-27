---
sidebar_position: 3
id: "fr/titan/decorators/method-traits"
slug: "/fr/docs/titan/decorators/method-traits"
title: "Traits de méthode"
description: "Composer des décorateurs sur une même méthode — ordre, sémantique et piles courantes."
locale: "fr"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Traits de méthode {#method-traits}

Un « trait de méthode » est une préoccupation transversale appliquée par l'intermédiaire d'un décorateur.
La plupart des méthodes n'ont qu'un seul trait, voire aucun ; certaines en empilent plusieurs.

## Deux façons d'exprimer la même chose {#two-ways-to-express-the-same-thing}

`@Public(options)` accepte la même configuration que celle définie individuellement par `@Auth`,
`@RateLimit`, `@Cache` et `@Audit`. Les deux styles
sont équivalents.

### En ligne (décorateur unique) : {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Composé (décorateurs empilés) : {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Choisissez un style par projet. La forme en ligne est plus concise ; la forme composée se lit de haut en bas
et se regroupe facilement.

## La règle d'ordre (lors de la composition) {#the-order-rule-when-composing}

Les décorateurs sont évalués **de l'extérieur vers l'intérieur** lors de la déclaration ; ils s'exécutent
**de l'intérieur vers l'extérieur** au moment de l'appel.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` s'exécute en premier, puis `@RateLimit`, puis `@Auth`, et enfin `@Public`
finalise le routage. L'ordre d'exécution est déterminant pour des piles telles que
« valider avant de limiter le débit », afin que les requêtes malformées ne consomment pas
le quota de requêtes.

## Piles courantes {#common-stacks}

### Point de terminaison public en lecture {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Cache à l'extérieur — les succès de cache court-circuitent tout le reste.
- Limitation de débit avant la validation.

### Point de terminaison authentifié en écriture {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- La limitation de débit s'applique à *tous* les appelants (authentifiés ou non).
- L'authentification impose une portée (scope).

### Point de terminaison réservé aux administrateurs {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Aucune limitation de débit — les opérations d'administration sont délibérées et peu fréquentes.
Aucun cache — les opérations d'administration doivent toujours s'exécuter.

### Méthode interne (hors RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Les méthodes internes utilisent `@Retry`, `@Memoize`, `@Timeout` (depuis
`/decorators/utility.ts`), etc. — mais pas `@Public`, `@Auth` ni
`@RateLimit`, qui n'ont de sens qu'à la frontière réseau.

## Combiner les décorateurs de cycle de vie {#combining-lifecycle-decorators}

`@PostConstruct` et `@PreDestroy` marquent des méthodes pour les phases du cycle de vie.
Ils ne s'empilent **pas** avec les traits de méthode — la méthode marquée est
exécutée pendant le cycle de vie, et non comme enveloppe d'un appel classique.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Si vous avez besoin de mémoïsation dans le travail de cycle de vie, extrayez la fonction
auxiliaire mémoïsée :

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Traits personnalisés via `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Si vous avez besoin d'un trait que les décorateurs intégrés ne couvrent pas, écrivez le vôtre :

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Utilisation :

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Les intercepteurs personnalisés s'empilent de l'intérieur vers l'extérieur avec les décorateurs intégrés.

## Niveau classe vs niveau méthode {#class-level-vs-method-level}

De nombreux traits prennent également en charge l'application au niveau de la classe — ils s'appliquent à
chaque méthode `@Public` de la classe :

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Les décorateurs au niveau de la méthode **remplacent** ceux du niveau de la classe pour cette
méthode.

## Anti-modèles {#anti-patterns}

- **Cache à l'extérieur d'une méthode protégée par authentification.** Les succès de cache court-circuitent la vérification
  d'authentification — quiconque peut alimenter le cache peut en lire le contenu. Placez
  `@Auth` à l'extérieur de `@Cache`, ou mettez en cache par utilisateur avec un `keyGenerator`
  incluant l'identité de l'utilisateur.
- **Limitation de débit à l'intérieur de l'authentification.** Des utilisateurs malveillants non authentifiés sollicitent votre backend
  d'authentification à plein régime. Limitez le débit *avant* l'authentification (ou appliquez
  la limitation de débit au niveau de la classe pour couvrir toutes les méthodes).
- **Validation après la limitation de débit sur des points de terminaison peu coûteux.** Les requêtes
  malformées doivent être rejetées avant de consommer le quota de débit —
  `@Validate` doit se trouver à l'intérieur (exécuté en premier).
- **Empiler des décorateurs similaires.** Utiliser `@Cache` et `@Memoize` ensemble
  met deux fois en cache le même appel. Choisissez-en un seul — `@Cache` pour un cache partagé,
  `@Memoize` pour un cache par instance.

→ Retour à [Décorateurs](./index.md).
