---
sidebar_position: 3
id: "de/titan/decorators/method-traits"
slug: "/de/docs/titan/decorators/method-traits"
title: "Methoden-Traits"
description: "Kombination von Dekoratoren auf einer einzelnen Methode – Reihenfolge, Semantik, gängige Stacks."
locale: "de"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Methoden-Traits {#method-traits}

Ein „Methoden-Trait“ ist ein Querschnittsanliegen (Cross-Cutting Concern), das per Dekorator angewendet wird.
Die meisten Methoden haben einen oder gar keinen Trait; manche kombinieren mehrere davon.

## Zwei Möglichkeiten, dasselbe auszudrücken {#two-ways-to-express-the-same-thing}

`@Public(options)` akzeptiert dieselben Metadaten, die `@Auth`, `@RateLimit` und
`@Cache` einzeln setzen (es gibt keinen `@Audit`-Dekorator; `audit` und
`prefetch` existieren ausschließlich als Metadatenschlüssel innerhalb von `@Public(options)`).

> **Hinweis zur Runtime-Durchsetzung:** Netron setzt `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` und `holds` während des Dispatchings durch. `@RateLimit`, `@Cache`,
> `audit` und `prefetch` aus `@omnitron-dev/titan/decorators` speichern lediglich
> Reflect-Metadaten – Netron erzwingt daraus **weder** Rate-Limits **noch** Response-Caching.
> Setzen Sie Rate-Limits über `TransportRequestLimiter`, eine HTTP-Middleware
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

### Zusammengesetzt (gestapelte Dekoratoren): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Wählen Sie pro Projekt einen Stil. Inline ist kompakter; die zusammengesetzte Schreibweise
lässt sich von oben nach unten lesen und einfach gruppieren.

## Die Reihenfolgeregel (bei Kombinationen) {#the-order-rule-when-composing}

Metadaten-Dekoratoren (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
rufen lediglich `Reflect.defineMetadata(...)` auf – eine Umordnung ändert **nicht** die
Ausführungsreihenfolge zur Aufrufzeit, die durch die feste Request-Pipeline von Netron
gesteuert wird (Transport-Zulassung → Authentifizierung/Autorisierung →
Eingabevalidierung über `@Contract` auf Klassenebene → Methodenaufruf). Beachten Sie, dass `@Validate` nur ausgeführt wird, wenn es über
`new ValidationMiddleware(new ValidationEngine())` eingebunden ist; für die automatische Netron-RPC-Eingabevalidierung
fügen Sie ein `@Contract` auf Klassenebene oberhalb von `@Service` hinzu.

Umschließende Interceptoren (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` sowie benutzerdefinierte `createMethodInterceptor`-Dekoratoren)
ersetzen `descriptor.value`: TypeScript wendet Dekoratoren von unten nach oben an, sodass der
äußerste Wrapper beim Aufrufeintritt **zuerst** und bei der Rückgabe **zuletzt** ausgeführt wird.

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
die an der RPC-Grenze greifen.

## Kombination mit Lifecycle-Dekoratoren {#combining-lifecycle-decorators}

`@PostConstruct` und `@PreDestroy` kennzeichnen Methoden für Lifecycle-Phasen.
Sie lassen sich **nicht** mit Methoden-Traits stapeln – die markierte Methode wird
während des Lifecycles ausgeführt, nicht als Wrapper für einen regulären Aufruf.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Wenn Sie Memoisierung innerhalb von Lifecycle-Aufgaben benötigen, lagern Sie die memoisierte
Hilfsmethode aus:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Benutzerdefinierte Traits über `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Wenn Sie einen Trait benötigen, den die integrierten Dekoratoren nicht abdecken, schreiben Sie Ihren eigenen:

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

Benutzerdefinierte Interceptoren werden zusammen mit den integrierten von innen nach außen gestapelt.

## Klassenebene vs. Methodenebene {#class-level-vs-method-level}

`@Auth`, `@RateLimit` und `@Cache` sind **reine Methodendekoratoren** – ihre Anwendung
auf eine Klasse führt zu einem TypeScript-Kompilierungsfehler und schreibt Metadaten, die der
Methoden-Reader von Netron niemals abruft. Service-weite Standardwerte gehören in `@Service(...)`
(zum Beispiel `transports` oder `contract`) oder in eine Netron-Middleware, während die
methodenspezifische Autorisierung direkt auf jede `@Public()`-Methode gehört.

> **Unterschiedliche Typen bei Transport-Optionen:** `@Service({ transports })` erwartet
> `ITransport[]`-**Instanzen** (das Übergeben von Strings löst bei der Dekorierung der Klasse
> einen `BadRequest`-Fehler aus), wohingegen `@Public({ transports })` `string[]`-Transportnamen
> erwartet.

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

## Anti-Patterns {#anti-patterns}

- **Anwenden von `@Auth` oder `@RateLimit` auf eine Klasse.** Beide sind reine
  Methodendekoratoren; platzieren Sie `@Auth` auf jeder geschützten `@Public()`-Methode.
- **Sich für die Durchsetzung auf reine Metadaten-Dekoratoren wie `@RateLimit` / `@Cache` verlassen.**
  Keiner von beiden wird zur Runtime in Netron ausgeführt; verwenden Sie stattdessen
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` und `@omnitron-dev/titan-cache`.
- **Annehmen, dass die Deklarationsreihenfolge der Dekoratoren die Pipeline von Netron neu ordnet.**
  Metadaten-Dekoratoren (`@Public`, `@Auth`, `@Validate`) umschließen die Methode nicht;
  nur `createMethodInterceptor`-Wrapper werden entsprechend ihrer Reihenfolge gestapelt.
- **Instanzbezogenes `@Memoize` über authentifizierte Principals hinweg teilen.**
  `@Memoize` bildet den Schlüssel ausschließlich über serialisierte Argumente – verwenden Sie es niemals
  bei Methoden, deren Ergebnisse von der Identität des Aufrufers abhängen, ohne den Principal in den
  Schlüssel aufzunehmen.

→ Zurück zu [Dekoratoren](./index.md).
