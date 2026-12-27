---
sidebar_position: 3
id: "de/titan/di/scopes"
slug: "/de/docs/titan/di/scopes"
title: "Gültigkeitsbereiche (Scopes)"
description: "Transient, Singleton, Scoped, Request – wie Nexus entscheidet, wann eine Instanz wiederverwendet wird."
locale: "de"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# Gültigkeitsbereiche (Scopes) {#scopes}

Ein Scope ist die Antwort des Containers auf die Frage: „Wann erzeuge ich eine neue Instanz?“
Nexus kennt vier Scopes:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Scope         | Neue Instanz pro …                                 | Verwendung für                                       |
| ------------- | -------------------------------------------------- | ---------------------------------------------------- |
| `Singleton`   | Container (eine für die gesamte Anwendung)         | Zustandslose Services, Infrastruktur (Logger, DB-Pool) |
| `Transient`   | `resolve()`-Aufruf (jedes Mal)                     | Leichtgewichtige Value-Objekte, Builder              |
| `Scoped`      | Child-Container-Scope                              | Feature-spezifischer Zustand, Request-bewusste Factories |
| `Request`     | Request-Scope                                      | Request-bezogene Daten – aktueller Benutzer, Request-ID |

`Singleton` ist der Standardwert.

## Singleton {#singleton}

Eine einzige Instanz für die gesamte Lebensdauer des Containers. Der Container
speichert das Ergebnis des ersten `resolve()`-Aufrufs im Cache und gibt es bei jedem
weiteren Aufruf zurück.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Verwenden für**: zustandslose Services, Services mit gemeinsam genutzter
Infrastruktur (Pool, Client, Registry), Services mit aufwendiger
Instanziierung.

**Vermeiden für**: Services, die einen Request-bezogenen Zustand halten (aktueller Benutzer,
Transaktions-Handle). Verwenden Sie stattdessen `Request`.

## Transient {#transient}

Bei jedem Auflösen des Tokens durch den Container wird eine neue Instanz erstellt.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Verwenden für**: leichtgewichtige Value-Objekte (Builder, Formatter,
kurzlebige Berechnungshelfer), bei denen die Instanziierung günstig ist.

**Vermeiden für**: Services, die Ressourcen belegen (Datei-Handles,
Sockets, große Caches). Jede Instanz verursacht ein Ressourcenleck, sofern sie nicht explizit
freigegeben wird.

## Scoped {#scoped}

Eine Instanz pro Child-Container-Scope. Wird verwendet, um den Zustand für ein
Feature oder einen Request-Handler zu isolieren.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Im Titan-Alltag überschneidet sich `Scoped` mit der Kapselung auf
Modulebene; in der Regel erreichen Sie dieselbe Isolation, indem Sie
den Provider in dem Modul deklarieren, das den Scope besitzt, und ihn
nicht exportieren.

## Request {#request}

Eine Instanz pro Request-Scope. Der Container erstellt pro Request
(typischerweise pro Netron-Aufruf) einen Child-Scope; Provider im `Request`-Scope
leben genau so lange wie dieser Scope.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Verwenden für**:
- Speichern des aktuellen Benutzers (gesetzt durch Auth-Middleware, gelesen von
  der Geschäftslogik).
- Weitergeben von Trace-Kontext über Handler hinweg innerhalb eines Requests.
- Request-bezogene Transaktions-Handles in DB-Modulen.

**Vermeiden für**: gemeinsam genutzte Infrastruktur. Ein Datenbank-Pool im
`Request`-Scope würde pro Request eine neue Verbindung öffnen – genau das, was der
Pool verhindern soll.

## Mischen von Scopes – die Regel „enger in weiter“ {#mixing-scopes--the-narrower-into-wider-rule}

Ein Provider mit weiterem Scope **darf nicht** von einem Provider mit engerem Scope
abhängen. Dies führt zu einem `ScopeMismatchError`:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Warum: Ein Singleton lebt während der gesamten Laufzeit der Anwendung. Wenn er ein
Objekt mit Request-Scope referenziert, überlebt dieses Objekt seinen Scope. Nachfolgende
Requests sehen veraltete Daten.

Die Lösung: Injizieren Sie eine *Factory*, die den engeren Scope bei Bedarf
auflöst, oder verwenden Sie `Lazy` (siehe [Tokens](./tokens.md)).

## Lebensdauer nach Scope {#lifetime-by-scope}

| Scope         | Erstellt                      | Freigegeben                                         |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | Erste Auflösung               | `container.dispose()`                               |
| `Transient`   | Jede Auflösung                | Nie (Verantwortung des Aufrufers)                   |
| `Scoped`      | Erste Auflösung im Scope      | Freigabe des Child-Scopes                           |
| `Request`     | Erste Auflösung im Request    | Ende des Requests                                   |

`Transient`-Instanzen werden vom Container nicht nachverfolgt. Wenn sie
Ressourcen halten, muss der Aufrufer sie selbst freigeben.

## Anti-Patterns {#anti-patterns}

- **`Singleton` für Request-bezogenen Zustand.** Ein häufiger Fehler; meist
  behoben, indem der Zustand in einen Service gekapselt wird, der einen
  Kontext mit `Request`-Scope injiziert.
- **`Transient` für ressourcenhaltende Services.** Jede Instanz
  verursacht ein Leck. Verwenden Sie `Singleton` oder explizites Pooling.
- **`Request` für zustandslose Berechnungshelfer.** Verschwendung – eine neue
  Instanz pro Request ohne jeden Vorteil.
