---
sidebar_position: 3
id: "it/titan/decorators/method-traits"
slug: "/it/docs/titan/decorators/method-traits"
title: "Tratti dei metodi"
description: "Composizione di decoratori su un singolo metodo — ordine, semantica, stack comuni."
locale: "it"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Tratti dei metodi {#method-traits}

Un "method trait" (tratto di metodo) è una funzionalità trasversale applicata tramite decoratore.
La maggior parte dei metodi ha un solo tratto o nessuno; alcuni metodi ne impilano diversi.

## Due modi per esprimere la stessa cosa {#two-ways-to-express-the-same-thing}

`@Public(options)` accetta la stessa configurazione che `@Auth`,
`@RateLimit`, `@Cache` e `@Audit` impostano singolarmente. I due stili
sono equivalenti.

### Inline (singolo decoratore): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Composto (decoratori impilati): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Scegli uno stile per progetto. Quello inline è più conciso; quello composto si legge dall'alto verso il basso
e si raggruppa facilmente.

## La regola dell'ordine (in fase di composizione) {#the-order-rule-when-composing}

I decoratori vengono valutati **dall'esterno verso l'interno** al momento della dichiarazione; vengono eseguiti
**dall'interno verso l'esterno** al momento della chiamata.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` viene eseguito per primo, poi `@RateLimit`, poi `@Auth`, quindi `@Public`
finalizza il dispatch. L'ordine a runtime è fondamentale per stack come
"validazione prima del rate-limit", così le richieste malformate non consumano il budget
di richieste.

## Stack comuni {#common-stacks}

### Endpoint pubblico di lettura {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Cache più esterna — i cache hit saltano tutto il resto.
- Rate-limit prima della validazione.

### Endpoint autenticato di scrittura {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Il rate limit si applica a *tutti* i chiamanti (autenticati o meno).
- Auth impone uno scope.

### Endpoint solo per amministratori {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Nessun rate limit — le operazioni di amministrazione sono intenzionali e poco frequenti.
Nessuna cache — le operazioni di amministrazione dovrebbero sempre essere eseguite.

### Metodo interno (non RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

I metodi interni usano `@Retry`, `@Memoize`, `@Timeout` (da
`/decorators/utility.ts`), ecc. — ma non `@Public`, `@Auth` o
`@RateLimit`, che hanno senso solo al margine della rete.

## Combinazione con i decoratori del ciclo di vita {#combining-lifecycle-decorators}

`@PostConstruct` e `@PreDestroy` contrassegnano i metodi per le fasi del ciclo di vita.
**Non** si impilano con i tratti dei metodi — il metodo contrassegnato viene
eseguito durante il ciclo di vita, non come wrapper per una chiamata regolare.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Se hai bisogno della memoizzazione nelle operazioni del ciclo di vita, estrai l'helper
memoizzato:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Tratti personalizzati tramite `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Se hai bisogno di un tratto non coperto da quelli integrati, scrivine uno tuo:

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

Utilizzo:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Gli interceptor personalizzati si impilano dall'interno verso l'esterno insieme a quelli integrati.

## Livello di classe vs livello di metodo {#class-level-vs-method-level}

Molti tratti supportano anche l'applicazione a livello di classe — si applicano a
ogni metodo `@Public` della classe:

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

I decoratori a livello di metodo **sovrascrivono** quelli a livello di classe per quel
metodo.

## Anti-pattern {#anti-patterns}

- **Cache all'esterno di un metodo protetto da autenticazione.** I cache hit saltano il controllo
  di autenticazione — chiunque possa scaldare la cache può leggerne il contenuto. Metti
  `@Auth` all'esterno di `@Cache`, oppure usa la cache per singolo utente con un `keyGenerator`
  che includa l'identità dell'utente.
- **Rate limit all'interno dell'autenticazione.** Gli utenti malintenzionati non autenticati colpiscono il tuo backend di autenticazione
  alla massima frequenza. Applica il rate-limit *prima* dell'autenticazione (oppure applica
  il rate-limit a livello di classe in modo che copra tutti i metodi).
- **Validazione dopo il rate limit su endpoint economici.** Le richieste malformate
  dovrebbero essere rifiutate prima di consumare il budget di richieste —
  `@Validate` va posizionato all'interno (eseguito per primo).
- **Impilamento di decoratori simili.** `@Cache` e `@Memoize` insieme
  mettono in cache la stessa chiamata due volte. Scegline uno — `@Cache` per la cache condivisa,
  `@Memoize` per la cache per singola istanza.

→ Torna a [Decoratori](./index.md).
