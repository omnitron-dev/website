---
sidebar_position: 3
id: "de/titan/decorators/method-traits"
slug: "/de/docs/titan/decorators/method-traits"
title: "Methoden-Traits"
description: "Dekoratoren auf einer einzelnen Methode kombinieren – Reihenfolge, Semantik, gängige Stacks."
locale: "de"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Methoden-Traits {#method-traits}

Ein „Methoden-Trait“ ist ein Querschnittsaspekt (Cross-Cutting Concern), der über einen Dekorator angewendet wird.
Die meisten Methoden besitzen ein Trait oder gar keines; manche Methoden kombinieren mehrere davon.

## Zwei Wege, dasselbe auszudrücken {#two-ways-to-express-the-same-thing}

`@Public(options)` akzeptiert dieselben Metadaten, die `@Auth`, `@RateLimit` und
`@Cache` einzeln setzen (es gibt keinen `@Audit`-Dekorator; `audit` und
`prefetch` existieren nur als Metadatenschlüssel innerhalb von `@Public(options)`).

> **Hinweis zur Runtime-Durchsetzung:** Netron setzt `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` und `holds` während des Dispatch durch. `@RateLimit`, `@Cache`,
> `audit` und `prefetch` aus `@omnitron-dev/titan/decorators` speichern lediglich
> Reflect-Metadaten – Netron erzwingt daraus **keine** Rate-Limits oder ein Response-Caching.
> Setzen Sie Rate-Limits über `TransportRequestLimiter`, HTTP-Middleware
> oder `@omnitron-dev/titan-ratelimit` durch und verwenden Sie `@omnitron-dev/titan-cache` für
> gemeinsames Caching.

### Inline (einzelner Dekorator): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Kombiniert (gestapelte Dekoratoren): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Wählen Sie einen Stil pro Projekt. Inline ist kompakter; die kombinierte Variante liest sich von oben nach unten
und lässt sich leicht gruppieren.

## Die Reihenfolgeregel (beim Kombinieren) {#the-order-rule-when-composing}

Metadaten-Dekoratoren (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
rufen lediglich `Reflect.defineMetadata(...)` auf – eine Umordnung ändert **nicht**
die Ausführungsreihenfolge zur Aufrufzeit, da diese durch die feste Request-Pipeline
von Netron gesteuert wird (Transport-Zulassung → Authentifizierung/Autorisierung → Validierung →
Methodenaufruf).

Umhüllende Interceptoren (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` und eigene `createMethodInterceptor`-Dekoratoren)
ersetzen `descriptor.value`: TypeScript wendet Dekoratoren von unten nach oben an, sodass der
äußerste Wrapper beim Eintritt in den Aufruf **zuerst** und bei der Rückkehr **zuletzt** ausgeführt wird.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Gängige Stacks {#common-stacks}

### Öffentlicher Lese-Endpunkt {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Authentifizierter Schreib-Endpunkt {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Setzen Sie Transport- bzw. Client-bezogene Rate-Budgets mit `TransportRequestLimiter` oder
  `@omnitron-dev/titan-ratelimit` durch.
- Auth erzwingt den erforderlichen Scope, bevor der Handler ausgeführt wird.

### Endpunkt nur für Administratoren {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Kein Rate-Limit – Admin-Operationen erfolgen bewusst und selten.
Kein Cache – Admin-Operationen sollten immer ausgeführt werden.

### Interne Methode (kein RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Interne Methoden verwenden `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (alle
aus `@omnitron-dev/titan/decorators` exportiert) – nicht `@Public` oder `@Auth`,
da diese an der RPC-Grenze greifen.

## Lebenszyklus-Dekoratoren kombinieren {#combining-lifecycle-decorators}

`@PostConstruct` und `@PreDestroy` markieren Methoden für Lebenszyklusphasen.
Sie lassen sich **nicht** mit Methoden-Traits stapeln – die markierte Methode wird
während des Lebenszyklus ausgeführt und nicht als Wrapper für einen regulären Aufruf.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Wenn Sie bei Lebenszyklus-Aufgaben Memoisierung benötigen, lagern Sie den memoisierten
Helper aus:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Eigene Traits über `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Wenn Sie ein Trait benötigen, das von den integrierten nicht abgedeckt wird, schreiben Sie Ihr eigenes:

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

Verwendung:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Eigene Interceptoren werden zusammen mit den integrierten von innen nach außen gestapelt.

## Klassenebene vs. Methodenebene {#class-level-vs-method-level}

`@Auth`, `@RateLimit` und `@Cache` sind **ausschließlich Methoden-Dekoratoren** – ihre
Anwendung auf eine Klasse lässt die TypeScript-Kompilierung fehlschlagen und schreibt Metadaten, die Netrons
Methoden-Reader niemals ausliest. Serviceweite Standardwerte gehören an `@Service(...)`
(zum Beispiel `transports`) oder in Netron-Middleware, während die methodenbezogene
Autorisierung direkt an jeder `@Public()`-Methode angebracht wird:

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

## Anti-Patterns {#anti-patterns}

- **`@Auth` oder `@RateLimit` auf eine Klasse anwenden.** Beide sind reine
  Methoden-Dekoratoren; platzieren Sie `@Auth` an jeder geschützten `@Public()`-Methode.
- **Sich zur Durchsetzung auf reine Metadaten-Dekoratoren wie `@RateLimit` / `@Cache` verlassen.**
  Keiner von beiden wird zur Runtime in Netron ausgeführt; verwenden Sie stattdessen `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` und `@omnitron-dev/titan-cache`.
- **Annehmen, die Deklarationsreihenfolge der Dekoratoren ändere Netrons Pipeline.**
  Metadaten-Dekoratoren (`@Public`, `@Auth`, `@Validate`) umhüllen die Methode nicht;
  nur `createMethodInterceptor`-Wrapper werden anhand ihrer Reihenfolge gestapelt.
- **Instanzbezogenes `@Memoize` über mehrere authentifizierte Principals hinweg teilen.**
  `@Memoize` bildet den Schlüssel ausschließlich aus serialisierten Argumenten – verwenden Sie es niemals bei Methoden,
  deren Ergebnisse je nach Identität des Aufrufers variieren, ohne den Principal in den
  Schlüssel aufzunehmen.

→ Zurück zu [Dekoratoren](./index.md).
