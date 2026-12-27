---
sidebar_position: 3
id: "de/titan/decorators/method-traits"
slug: "/de/docs/titan/decorators/method-traits"
title: "Methoden-Traits"
description: "Kombination von Decorators auf einer einzelnen Methode – Reihenfolge, Semantik, gängige Stacks."
locale: "de"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Methoden-Traits {#method-traits}

Ein „Methoden-Trait“ ist ein Querschnittsaspekt (Cross-Cutting Concern), der über einen Decorator angewendet wird.
Die meisten Methoden haben einen oder keinen Trait; einige Methoden kombinieren mehrere.

## Zwei Möglichkeiten, dasselbe auszudrücken {#two-ways-to-express-the-same-thing}

`@Public(options)` akzeptiert dieselbe Konfiguration, die `@Auth`,
`@RateLimit`, `@Cache` und `@Audit` einzeln festlegen. Beide Stile
sind gleichwertig.

### Inline (einzelner Decorator): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Zusammengesetzt (gestapelte Decorators): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Wählen Sie pro Projekt einen Stil. Inline ist kompakter; zusammengesetzt liest sich von oben nach unten
und lässt sich leicht gruppieren.

## Die Reihenfolgeregel (bei der Kombination) {#the-order-rule-when-composing}

Decorators werden bei der Deklaration **von außen nach innen** ausgewertet; zur Aufrufzeit werden sie
**von innen nach außen** ausgeführt.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` wird zuerst ausgeführt, dann `@RateLimit`, dann `@Auth`, und anschließend schließt `@Public`
den Dispatch ab. Die Ausführungsreihenfolge zur Runtime ist entscheidend für Stacks wie
„Validierung vor Rate-Limit“, damit fehlerhafte Anfragen kein Rate-Budget verbrauchen.

## Gängige Stacks {#common-stacks}

### Öffentlicher Lese-Endpunkt {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Cache ganz außen – Cache-Treffer überspringen alles Weitere.
- Rate-Limit vor der Validierung.

### Authentifizierter Schreib-Endpunkt {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Das Rate-Limit gilt für *alle* Aufrufer (ob authentifiziert oder nicht).
- Auth erzwingt einen Scope.

### Endpunkt nur für Admins {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Kein Rate-Limit – Admin-Operationen erfolgen gezielt und selten.
Kein Cache – Admin-Operationen sollten immer ausgeführt werden.

### Interne Methode (kein RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Interne Methoden verwenden `@Retry`, `@Memoize`, `@Timeout` (aus
`/decorators/utility.ts`) usw. – jedoch nicht `@Public`, `@Auth` oder
`@RateLimit`, die nur am Netzwerkrand (Network Edge) sinnvoll sind.

## Lifecycle-Decorators kombinieren {#combining-lifecycle-decorators}

`@PostConstruct` und `@PreDestroy` markieren Methoden für Lifecycle-Phasen.
Sie werden **nicht** mit Methoden-Traits gestapelt – die markierte Methode wird
während des Lifecycles ausgeführt und nicht als Wrapper für einen regulären Aufruf.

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

Wenn Sie einen Trait benötigen, den die integrierten Decorators nicht abdecken, schreiben Sie Ihren eigenen:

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

Viele Traits unterstützen auch die Anwendung auf Klassenebene – sie gelten dann für
jede `@Public`-Methode der Klasse:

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

Decorators auf Methodenebene **überschreiben** die der Klassenebene für diese
jeweilige Methode.

## Anti-Patterns {#anti-patterns}

- **Cache außerhalb einer durch Auth geschützten Methode.** Cache-Treffer überspringen die Auth-Prüfung –
  jeder, der den Cache aufwärmen kann, kann dessen Inhalt lesen. Platzieren Sie
  `@Auth` außerhalb von `@Cache` oder cachen Sie pro Benutzer mit einem `keyGenerator`,
  der die Benutzeridentität einschließt.
- **Rate-Limit innerhalb von Auth.** Nicht authentifizierte Angreifer treffen Ihr Auth-Backend
  mit voller Rate. Wenden Sie das Rate-Limit *vor* Auth an (oder wenden Sie es
  auf Klassenebene an, sodass es alle Methoden abdeckt).
- **Validierung nach dem Rate-Limit bei günstigen Endpunkten.** Fehlerhafte
  Anfragen sollten abgelehnt werden, bevor sie Rate-Budget verbrauchen –
  `@Validate` gehört nach innen (wird zuerst ausgeführt).
- **Stapeln ähnlicher Decorators.** `@Cache` und `@Memoize` zusammen
  cachen denselben Aufruf doppelt. Entscheiden Sie sich für einen – `@Cache` für gemeinsam genutztes Caching,
  `@Memoize` für Caching pro Instanz.

→ Zurück zu [Decorators](./index.md).
