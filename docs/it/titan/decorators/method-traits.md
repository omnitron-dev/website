---
sidebar_position: 3
id: "it/titan/decorators/method-traits"
slug: "/it/docs/titan/decorators/method-traits"
title: "Trait dei metodi"
description: "Comporre più decoratori su un singolo metodo: ordine, semantica e stack comuni."
locale: "it"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Trait dei metodi {#method-traits}

Un "trait di metodo" è una funzionalità trasversale applicata tramite decoratore.
La maggior parte dei metodi ne ha uno o nessuno; alcuni metodi ne combinano diversi in sequenza.

## Due modi per esprimere la stessa cosa {#two-ways-to-express-the-same-thing}

`@Public(options)` accetta gli stessi metadati che `@Auth`, `@RateLimit` e
`@Cache` impostano singolarmente (non esiste un decoratore `@Audit`; `audit` e
`prefetch` esistono solo come chiavi di metadati all'interno di `@Public(options)`).

> **Nota sull'applicazione a runtime:** Netron applica `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` e `holds` durante il dispatch. `@RateLimit`, `@Cache`,
> `audit` e `prefetch` da `@omnitron-dev/titan/decorators` memorizzano soltanto
> metadati Reflect: Netron **non** applica limiti di frequenza né caching delle risposte
> a partire da essi. Applica i rate limit tramite `TransportRequestLimiter`, middleware HTTP
> o `@omnitron-dev/titan-ratelimit`, e usa `@omnitron-dev/titan-cache` per la
> cache condivisa.

### Inline (decoratore singolo): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Composto (decoratori impilati): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Scegli uno stile per progetto. La forma inline è più concisa; quella composta si legge dall'alto verso il basso
e si raggruppa facilmente.

## La regola dell'ordine (in fase di composizione) {#the-order-rule-when-composing}

I decoratori di metadati (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
chiamano soltanto `Reflect.defineMetadata(...)`: riordinarli **non** modifica
l'ordine di esecuzione alla chiamata, che è controllato dalla pipeline fissa delle richieste di Netron
(ammissione del trasporto → autenticazione/autorizzazione → validazione →
invocazione del metodo).

Gli interceptor di wrapping (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` e i decoratori personalizzati creati con `createMethodInterceptor`)
sostituiscono `descriptor.value`: TypeScript applica i decoratori dal basso verso l'alto, quindi il
wrapper più esterno viene eseguito **per primo** all'ingresso della chiamata e **per ultimo** al ritorno.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Stack comuni {#common-stacks}

### Endpoint pubblico di lettura {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Endpoint autenticato di scrittura {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Applica i budget di frequenza per trasporto o per client con `TransportRequestLimiter` o
  `@omnitron-dev/titan-ratelimit`.
- L'autenticazione verifica lo scope richiesto prima che l'handler venga eseguito.

### Endpoint riservato agli amministratori {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Nessun rate limit: le operazioni di amministrazione sono intenzionali e poco frequenti.
Nessuna cache: le operazioni di amministrazione devono essere sempre eseguite.

### Metodo interno (non RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

I metodi interni usano `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (tutti
esportati da `@omnitron-dev/titan/decorators`), non `@Public` o `@Auth`,
che si applicano al confine RPC.

## Combinare i decoratori del ciclo di vita {#combining-lifecycle-decorators}

`@PostConstruct` e `@PreDestroy` contrassegnano i metodi per le fasi del ciclo di vita.
**Non** si compongono con i trait di metodo: il metodo contrassegnato viene
eseguito durante il ciclo di vita, non come wrapper di una chiamata ordinaria.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Se hai bisogno di memoizzazione durante il ciclo di vita, estrai un
helper memoizzato:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Trait personalizzati tramite `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Se hai bisogno di un trait non coperto da quelli integrati, scrivine uno tuo:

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

`@Auth`, `@RateLimit` e `@Cache` sono **solo decoratori di metodo**: applicarli
a una classe fa fallire la compilazione TypeScript e scrive metadati che il reader dei metodi di Netron
non consulta mai. I valori predefiniti a livello di servizio vanno su `@Service(...)`
(ad esempio `transports`) o nei middleware di Netron, mentre l'autorizzazione per singolo metodo
va direttamente su ciascun metodo `@Public()`:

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

## Anti-pattern {#anti-patterns}

- **Applicare `@Auth` o `@RateLimit` a una classe.** Entrambi sono decoratori
  esclusivi per i metodi; applica `@Auth` su ogni metodo `@Public()` protetto.
- **Affidarsi a `@RateLimit` / `@Cache` basati solo su metadati per l'applicazione effettiva.**
  Nessuno dei due viene eseguito a runtime in Netron; usa invece `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` e `@omnitron-dev/titan-cache`.
- **Supporre che l'ordine di dichiarazione dei decoratori riordini la pipeline di Netron.**
  I decoratori di metadati (`@Public`, `@Auth`, `@Validate`) non eseguono wrapping sul metodo;
  solo i wrapper `createMethodInterceptor` si impilano in base all'ordine.
- **Condividere `@Memoize` per istanza tra principal autenticati diversi.**
  `@Memoize` genera le chiavi esclusivamente sugli argomenti serializzati: non usarlo mai su metodi
  i cui risultati variano in base all'identità del chiamante senza includere il principal nella
  chiave.

→ Torna a [Decoratori](./index.md).
