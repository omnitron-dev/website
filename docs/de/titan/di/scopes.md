---
sidebar_position: 3
id: "de/titan/di/scopes"
slug: "/de/docs/titan/di/scopes"
title: "Gültigkeitsbereiche (Scopes)"
description: "Transient, Singleton, Scoped, Request – wie Nexus entscheidet, wann eine Instanz wiederverwendet wird."
locale: "de"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Gültigkeitsbereiche (Scopes) {#scopes}

Ein Scope ist die Antwort des Containers auf die Frage: „Wann erstelle ich eine neue Instanz?“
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
| `Scoped`      | Child-Container-Scope                              | Feature-spezifischen Zustand, Request-bewusste Factories |
| `Request`     | Request-Scope                                      | Request-bezogene Daten – aktueller Benutzer, Request-ID |

`Singleton` ist der Standard. Die Scope-Rangfolge lautet: expliziter Provider-`scope` >
Klassen-Decorator-Metadaten > Registrierungsoptionen (`useValue` gibt immer seinen
übergebenen Wert zurück). Parallele asynchrone Auflösungen partitionieren laufende Promises nach
`(scopeId, registration)`, sodass unterschiedliche Scopes niemals ausstehende Promises teilen.

## Singleton {#singleton}

Eine Instanz für die gesamte Lebensdauer des Containers. Der Container cacht
das Ergebnis des ersten `resolve()`-Aufrufs und gibt es bei jedem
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

**Vermeiden für**: Services, die Request-spezifischen Zustand halten (aktueller Benutzer,
Transaktions-Handle). Verwenden Sie stattdessen `Request`.

## Transient {#transient}

Eine neue Instanz bei jedem Auflösen des Tokens durch den Container.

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
kurzlebige Rechner), deren Instanziierung kostengünstig ist.

**Vermeiden für**: Services, die Ressourcen allokieren (Datei-Handles,
Sockets, große Caches). Jede Instanz verursacht ein Speicherleck, sofern sie nicht explizit
freigegeben wird.

## Scoped {#scoped}

Eine Instanz pro Child-Container-Scope. Wird verwendet, um Zustand für ein
Feature oder einen Request-Handler zu isolieren.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Im alltäglichen Titan-Code überschneidet sich `Scoped` mit der Kapselung auf
Modulebene; dieselbe Isolation erreichen Sie in der Regel, indem Sie
den Provider in dem Modul deklarieren, zu dem der Scope gehört, und ihn nicht
exportieren.

## Request {#request}

Eine Instanz pro Request-Scope. Der Container erstellt pro Request
einen Child-Scope (typischerweise pro Netron-Aufruf); Provider im `Request`-Scope
leben genau so lange wie dieser Scope.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Verwenden für**:
- Halten des aktuellen Benutzers (gesetzt durch Auth-Middleware, gelesen durch die
  Geschäftslogik).
- Weiterreichen von Trace-Kontext über Handler hinweg innerhalb eines Requests.
- Request-spezifische Transaktions-Handles in DB-Modulen.

**Vermeiden für**: gemeinsam genutzte Infrastruktur. Ein `Request`-gescopeter
Datenbank-Pool würde pro Request eine neue Verbindung öffnen – genau das, was der
Pool verhindern soll.

## Scopes mischen – die „Narrower-into-Wider“-Regel {#mixing-scopes--the-narrower-into-wider-rule}

Ein Provider mit breiterem Scope **sollte nicht** von einem Provider mit engerem Scope
abhängen (zum Beispiel ein Singleton, das ein Request-gescopetes Objekt injiziert):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Warum: Ein Singleton lebt während der gesamten Laufzeit der Anwendung. Wenn es ein
Request-gescopetes Objekt erfasst, überlebt dieses Objekt seinen Scope und nachfolgende
Requests sehen veraltete Daten.

> **Hinweis zur Durchsetzung:** Obwohl `ScopeMismatchError` aus
> `@omnitron-dev/titan/nexus` exportiert wird, erkennt oder wirft der Container diesen Fehler zur
> Laufzeit derzeit **nicht**, wenn ein Singleton von einem Request-gescopeten Provider abhängt.
> Stellen Sie diese Grenze durch Code-Reviews und Tests sicher.

Die Lösung: Injizieren Sie eine *Factory*, die den engeren Scope bei
Bedarf auflöst, oder verwenden Sie `@Lazy` (siehe [Tokens](./tokens.md)).

## Lebensdauer nach Scope {#lifetime-by-scope}

| Scope         | Erstellt                      | Freigegeben                                         |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | Erste Auflösung               | `container.dispose()`                               |
| `Transient`   | Jede Auflösung                | Nie (Verantwortung des Aufrufers)                   |
| `Scoped`      | Erste Auflösung im Scope      | Freigabe des Child-Scopes                           |
| `Request`     | Erste Auflösung im Request    | Ende des Requests                                   |

`Transient`-Instanzen werden vom Container nicht nachverfolgt. Wenn sie
Ressourcen halten, muss der Aufrufer sie freigeben.

## Anti-Patterns {#anti-patterns}

- **`Singleton` für Request-spezifischen Zustand.** Ein häufiger Fehler; meist
  behoben, indem der Zustand in einen Service gekapselt wird, der einen
  `Request`-gescopeten Kontext injiziert.
- **`Transient` für ressourcenhaltende Services.** Jede Instanz
  verursacht ein Leck. Verwenden Sie `Singleton` oder explizites Pooling.
- **`Request` für zustandslose Rechner.** Verschwenderisch – eine neue
  Instanz pro Request ohne jeden Vorteil.
