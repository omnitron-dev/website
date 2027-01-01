---
sidebar_position: 3
id: "fr/titan/decorators/method-traits"
slug: "/fr/docs/titan/decorators/method-traits"
title: "Traits de méthode"
description: "Composition de décorateurs sur une même méthode : ordre, sémantique et piles courantes."
locale: "fr"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Traits de méthode {#method-traits}

Un « trait de méthode » est une préoccupation transversale appliquée via un décorateur.
La plupart des méthodes n'ont qu'un seul trait, voire aucun ; certaines en empilent plusieurs.

## Deux façons d'exprimer la même chose {#two-ways-to-express-the-same-thing}

`@Public(options)` accepte les mêmes métadonnées que celles définies individuellement par `@Auth`, `@RateLimit` et
`@Cache` (il n'existe pas de décorateur `@Audit` ; `audit` et
`prefetch` n'existent qu'en tant que clés de métadonnées dans `@Public(options)`).

> **Note sur l'application à l'exécution :** Netron applique `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` et `holds` lors de la répartition. `@RateLimit`, `@Cache`,
> `audit` et `prefetch` issus de `@omnitron-dev/titan/decorators` ne font que stocker
> des métadonnées Reflect — Netron n'applique **pas** la limitation de débit ni la mise en cache
> des réponses à partir de celles-ci. Appliquez la limitation de débit via `TransportRequestLimiter`, un middleware HTTP
> ou `@omnitron-dev/titan-ratelimit`, et utilisez `@omnitron-dev/titan-cache` pour
> la mise en cache partagée.

### En ligne (décorateur unique) : {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Composés (décorateurs empilés) : {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Choisissez un style par projet. La forme en ligne est plus concise ; la forme composée se lit de haut en bas
et se regroupe facilement.

## La règle d'ordre (lors de la composition) {#the-order-rule-when-composing}

Les décorateurs de métadonnées (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
appellent uniquement `Reflect.defineMetadata(...)` — les réordonner ne modifie **pas**
l'ordre d'exécution au moment de l'appel, qui est contrôlé par le pipeline de requêtes fixe de Netron
(admission du transport → authentification/autorisation → validation d'entrée
`@Contract` au niveau de la classe → invocation de la méthode). Gardez à l'esprit que `@Validate` ne s'exécute que lorsqu'il est enveloppé via
`new ValidationMiddleware(new ValidationEngine())` ; pour une validation automatique des entrées RPC Netron,
attachez un `@Contract` au niveau de la classe au-dessus de `@Service`.

Les intercepteurs englobants (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` et les décorateurs personnalisés `createMethodInterceptor`)
remplacent `descriptor.value` : TypeScript applique les décorateurs de bas en haut, de sorte que
l'enveloppe la plus externe s'exécute en **premier** à l'entrée de l'appel et en **dernier** au retour.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Piles courantes {#common-stacks}

### Point d'accès public en lecture {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Point d'accès authentifié en écriture {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Appliquez des budgets de débit par transport ou par client avec `TransportRequestLimiter` ou
  `@omnitron-dev/titan-ratelimit`.
- L'authentification applique la portée requise avant l'exécution du gestionnaire.

### Point d'accès réservé aux administrateurs {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Pas de limitation de débit — les opérations d'administration sont délibérées et peu fréquentes.
Pas de cache — les opérations d'administration doivent toujours s'exécuter.

### Méthode interne (hors RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Les méthodes internes utilisent `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (tous
exportés depuis `@omnitron-dev/titan/decorators`) — et non `@Public` ou `@Auth`,
qui s'appliquent à la frontière RPC.

## Combiner les décorateurs de cycle de vie {#combining-lifecycle-decorators}

`@PostConstruct` et `@PreDestroy` marquent des méthodes pour les phases du cycle de vie.
Ils ne s'empilent **pas** avec les traits de méthode — la méthode marquée est
exécutée pendant le cycle de vie, et non comme une enveloppe pour un appel classique.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Si vous avez besoin de mémoïsation lors des tâches de cycle de vie, extrayez l'assistant
mémoïsé :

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

`@Auth`, `@RateLimit` et `@Cache` sont **uniquement des décorateurs de méthode** — les appliquer
à une classe fait échouer la compilation TypeScript et écrit des métadonnées que le lecteur de
méthodes de Netron ne consulte jamais. Les valeurs par défaut à l'échelle du service appartiennent à `@Service(...)`
(par exemple `transports` ou `contract`) ou à un middleware Netron, tandis que
l'autorisation par méthode se place directement sur chaque méthode `@Public()`.

> **Les types d'options de transport diffèrent :** `@Service({ transports })` attend des
> **instances** `ITransport[]` (passer des chaînes de caractères lève une erreur `BadRequest` lors de la
> décoration de la classe), tandis que `@Public({ transports })` attend un tableau `string[]` de noms de
> transport.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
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

- **Appliquer `@Auth` ou `@RateLimit` à une classe.** Les deux sont uniquement des décorateurs
  de méthode ; placez `@Auth` sur chaque méthode `@Public()` protégée.
- **Compter sur `@RateLimit` / `@Cache` (uniquement déclaratifs via métadonnées) pour l'application à l'exécution.**
  Ni l'un ni l'autre ne s'exécute au moment de l'exécution dans Netron ; utilisez plutôt `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` et `@omnitron-dev/titan-cache`.
- **Supposer que l'ordre de déclaration des décorateurs réordonne le pipeline de Netron.**
  Les décorateurs de métadonnées (`@Public`, `@Auth`, `@Validate`) n'enveloppent pas la méthode ;
  seules les enveloppes `createMethodInterceptor` s'empilent selon l'ordre.
- **Partager un `@Memoize` par instance entre des principaux authentifiés.**
  `@Memoize` génère sa clé uniquement à partir des arguments sérialisés — ne l'utilisez jamais sur des méthodes
  dont les résultats varient selon l'identité de l'appelant sans inclure le principal dans la
  clé.

→ Retour aux [Décorateurs](./index.md).
