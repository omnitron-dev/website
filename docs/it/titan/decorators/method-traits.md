---
sidebar_position: 3
id: "it/titan/decorators/method-traits"
slug: "/it/docs/titan/decorators/method-traits"
title: "Tratti dei metodi"
description: "Composizione di decoratori su un singolo metodo — ordine, semantica, stack comuni."
locale: "it"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Tratti dei metodi {#method-traits}

Un "tratto del metodo" (method trait) è una funzionalità trasversale applicata tramite decoratore. La maggior parte dei metodi ha un solo tratto o nessuno; alcuni metodi ne impilano diversi.

## Due modi per esprimere la stessa cosa {#two-ways-to-express-the-same-thing}

`@Public(options)` accetta gli stessi metadati impostati singolarmente da `@Auth`, `@RateLimit` e `@Cache` (non esiste un decoratore `@Audit`; `audit` e `prefetch` esistono solo come chiavi di metadati all'interno di `@Public(options)`).

> **Nota sull'applicazione a runtime:** Netron applica `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` e `holds` durante il dispatch. `@RateLimit`, `@Cache`,
> `audit` e `prefetch` di `@omnitron-dev/titan/decorators` memorizzano soltanto
> metadati Reflect — Netron **non** applica limiti di frequenza o caching delle
> risposte a partire da essi. Applica il rate limiting tramite
> `TransportRequestLimiter`, middleware HTTP o `@omnitron-dev/titan-ratelimit`, e
> usa `@omnitron-dev/titan-cache` per la cache condivisa.

### Inline (singolo decoratore): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Composizione (decoratori impilati): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Scegli uno stile per progetto. La forma inline è più concisa; la forma composta si legge dall'alto verso il basso e si raggruppa facilmente.

## La regola dell'ordine (in caso di composizione) {#the-order-rule-when-composing}

I decoratori di metadati (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
chiamano soltanto `Reflect.defineMetadata(...)` — riordinarli **non** modifica
l'ordine di esecuzione al momento della chiamata, che è controllato dalla
pipeline fissa delle richieste di Netron (ammissione del trasporto →
autenticazione/autorizzazione → validazione dell'input tramite `@Contract` a
livello di classe → invocazione del metodo). Ricorda che `@Validate` viene
eseguito solo quando è avvolto tramite
`new ValidationMiddleware(new ValidationEngine())`; per la validazione automatica
dell'input RPC in Netron, applica `@Contract` a livello di classe sopra
`@Service`.

Gli interceptor di wrapping (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`,
`@Log`, `@Monitor`, `@Deprecated` e i decoratori personalizzati creati con
`createMethodInterceptor`) sostituiscono `descriptor.value`: TypeScript applica i
decoratori dal basso verso l'alto, quindi il wrapper più esterno viene eseguito
**per primo** all'ingresso della chiamata e **per ultimo** al ritorno.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Stack comuni {#common-stacks}

### Endpoint di lettura pubblico {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Endpoint di scrittura autenticato {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Applica i budget di frequenza per trasporto/client con `TransportRequestLimiter`
  o `@omnitron-dev/titan-ratelimit`.
- L'autenticazione applica lo scope richiesto prima che l'handler venga eseguito.

### Endpoint riservato agli amministratori {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Nessun rate limit — le operazioni di amministrazione sono intenzionali e poco frequenti.
Nessuna cache — le operazioni di amministrazione devono essere sempre eseguite.

### Metodo interno (non RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

I metodi interni usano `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (tutti
esportati da `@omnitron-dev/titan/decorators`) — non `@Public` o `@Auth`,
che si applicano al confine RPC.

## Combinazione con i decoratori del ciclo di vita {#combining-lifecycle-decorators}

`@PostConstruct` e `@PreDestroy` contrassegnano i metodi per le fasi del ciclo di vita.
**Non** si impilano con i tratti dei metodi — il metodo contrassegnato viene
eseguito durante il ciclo di vita, non come wrapper di una chiamata normale.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Se hai bisogno della memoizzazione durante le operazioni del ciclo di vita, estrai un helper memoizzato:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Tratti personalizzati tramite `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Se ti serve un tratto non coperto da quelli integrati, scrivine uno tuo:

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

`@Auth`, `@RateLimit` e `@Cache` sono **solo decoratori di metodo** — applicarli
a una classe fa fallire la compilazione TypeScript e scrive metadati che il
lettore di metodi di Netron non consulta mai. I valori predefiniti a livello di
servizio vanno su `@Service(...)` (ad esempio `transports` o `contract`) oppure in
un middleware Netron, mentre l'autorizzazione per singolo metodo va direttamente su
ciascun metodo `@Public()`.

> **I tipi dell'opzione transport sono diversi:** `@Service({ transports })` accetta
> **istanze** `ITransport[]` (passare stringhe genera `BadRequest` al momento della
> decorazione della classe), mentre `@Public({ transports })` accetta nomi di
> trasporto `string[]`.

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

## Anti-pattern {#anti-patterns}

- **Applicare `@Auth` o `@RateLimit` a una classe.** Entrambi sono decoratori
  solo per metodi; inserisci `@Auth` su ogni metodo `@Public()` protetto.
- **Affidarsi ai decoratori di soli metadati `@RateLimit` / `@Cache` per l'applicazione a runtime.**
  Nessuno dei due viene eseguito a runtime in Netron; usa invece
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` e
  `@omnitron-dev/titan-cache`.
- **Presupporre che l'ordine di dichiarazione dei decoratori riordini la pipeline di Netron.**
  I decoratori di metadati (`@Public`, `@Auth`, `@Validate`) non eseguono il wrapping
  del metodo; solo i wrapper creati con `createMethodInterceptor` si impilano in base all'ordine.
- **Condividere `@Memoize` per istanza tra principal autenticati.**
  `@Memoize` genera la chiave esclusivamente sugli argomenti serializzati — non
  usarlo mai su metodi i cui risultati variano in base all'identità del chiamante
  senza includere il principal nella chiave.

→ Torna a [Decoratori](./index.md).
