---
sidebar_position: 3
id: "fr/titan/decorators/method-traits"
slug: "/fr/docs/titan/decorators/method-traits"
title: "Traits de méthode"
description: "Composer des décorateurs sur une même méthode — ordre, sémantique et piles courantes."
locale: "fr"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Traits de méthode {#method-traits}

Un « trait de méthode » est une préoccupation transversale appliquée via un décorateur.
La plupart des méthodes n'ont qu'un seul trait ou aucun ; certaines en empilent plusieurs.

## Deux façons d'exprimer la même chose {#two-ways-to-express-the-same-thing}

`@Public(options)` accepte les mêmes métadonnées que celles définies
individuellement par `@Auth`, `@RateLimit` et `@Cache` (il n'existe pas de
décorateur `@Audit` ; `audit` et `prefetch` n'existent qu'en tant que clés de
métadonnées dans `@Public(options)`).

> **Note sur l'application à l'exécution :** Netron applique `@Auth` /
> `@Public({ auth })`, `transports`, `readonly` et `holds` lors du dispatch.
> `@RateLimit`, `@Cache`, `audit` et `prefetch` provenant de
> `@omnitron-dev/titan/decorators` ne font que stocker des métadonnées
> Reflect — Netron n'applique **pas** de limitation de débit ni de mise en
> cache des réponses à partir de celles-ci. Appliquez la limitation de débit
> via `TransportRequestLimiter`, un middleware HTTP ou
> `@omnitron-dev/titan-ratelimit`, et utilisez `@omnitron-dev/titan-cache` pour
> le cache partagé.

### En ligne (décorateur unique) : {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Composé (décorateurs empilés) : {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Choisissez un style par projet. La forme en ligne est plus concise ; la forme
composée se lit de haut en bas et se regroupe facilement.

## La règle d'ordre (lors de la composition) {#the-order-rule-when-composing}

Les décorateurs de métadonnées (`@Public`, `@Auth`, `@Validate`, `@RateLimit`,
`@Cache`) ne font qu'appeler `Reflect.defineMetadata(...)` — les réordonner ne
modifie **pas** l'ordre d'exécution lors de l'appel, qui est contrôlé par le
pipeline de requêtes fixe de Netron (admission du transport →
authentification/autorisation → validation → invocation de la méthode).

Les intercepteurs englobants (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`,
`@Log`, `@Monitor`, `@Deprecated` et les décorateurs personnalisés issus de
`createMethodInterceptor`) remplacent `descriptor.value` : TypeScript applique
les décorateurs de bas en haut, de sorte que l'enveloppe la plus externe
s'exécute en **premier** à l'entrée de l'appel et en **dernier** au retour.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Piles courantes {#common-stacks}

### Point de terminaison public en lecture {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Point de terminaison authentifié en écriture {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Appliquez des budgets de débit par transport ou par client avec
  `TransportRequestLimiter` ou `@omnitron-dev/titan-ratelimit`.
- L'authentification applique le scope requis avant l'exécution du
  gestionnaire.

### Point de terminaison réservé aux administrateurs {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Pas de limitation de débit — les opérations d'administration sont délibérées
et peu fréquentes.
Pas de cache — les opérations d'administration doivent toujours s'exécuter.

### Méthode interne (non RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Les méthodes internes utilisent `@Retry`, `@Retryable`, `@Memoize`, `@Timeout`
(tous exportés depuis `@omnitron-dev/titan/decorators`) — et non `@Public` ou
`@Auth`, qui s'appliquent à la frontière RPC.

## Combiner les décorateurs de cycle de vie {#combining-lifecycle-decorators}

`@PostConstruct` et `@PreDestroy` marquent des méthodes pour les phases du
cycle de vie. Ils ne se cumulent **pas** avec les traits de méthode — la
méthode marquée est exécutée pendant le cycle de vie, et non comme enveloppe
d'un appel normal.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Si vous avez besoin de mémoïsation lors des opérations de cycle de vie,
extrayez la fonction utilitaire mémoïsée :

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Traits personnalisés via `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Si vous avez besoin d'un trait non couvert par ceux intégrés, écrivez le vôtre :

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

Les intercepteurs personnalisés s'empilent de l'intérieur vers l'extérieur avec ceux intégrés.

## Niveau classe vs niveau méthode {#class-level-vs-method-level}

`@Auth`, `@RateLimit` et `@Cache` sont **uniquement des décorateurs de
méthode** — les appliquer à une classe fait échouer la compilation TypeScript
et écrit des métadonnées que le lecteur de méthodes de Netron ne consulte
jamais. Les valeurs par défaut à l'échelle du service doivent figurer sur
`@Service(...)` (par exemple `transports`) ou dans un middleware Netron,
tandis que l'autorisation par méthode se place directement sur chaque méthode
`@Public()` :

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Anti-patrons {#anti-patterns}

- **Appliquer `@Auth` ou `@RateLimit` à une classe.** Tous deux sont des
  décorateurs réservés aux méthodes ; placez `@Auth` sur chaque méthode
  `@Public()` protégée.
- **Compter sur `@RateLimit` / `@Cache` (métadonnées seules) pour l'application.**
  Aucun des deux ne s'exécute à l'exécution dans Netron ; utilisez plutôt
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` et
  `@omnitron-dev/titan-cache`.
- **Supposer que l'ordre de déclaration des décorateurs réordonne le pipeline de Netron.**
  Les décorateurs de métadonnées (`@Public`, `@Auth`, `@Validate`) n'enveloppent
  pas la méthode ; seules les enveloppes `createMethodInterceptor` s'empilent
  selon l'ordre.
- **Partager un `@Memoize` par instance entre des identités authentifiées différentes.**
  `@Memoize` indexe uniquement sur les arguments sérialisés — ne l'utilisez
  jamais sur des méthodes dont les résultats varient selon l'identité de
  l'appelant sans inclure cette identité dans la clé.

→ Retour aux [Décorateurs](./index.md).
