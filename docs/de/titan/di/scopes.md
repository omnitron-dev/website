---
sidebar_position: 3
id: "de/titan/di/scopes"
slug: "/de/docs/titan/di/scopes"
title: "Gültigkeitsbereiche"
description: "Transient, Singleton, Scoped, Request – wie Nexus entscheidet, wann eine Instanz wiederverwendet wird."
locale: "de"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Gültigkeitsbereiche {#scopes}

Ein Scope (Gültigkeitsbereich) ist die Antwort des Containers auf die Frage: „Wann erstelle ich eine neue Instanz?“
Nexus bietet vier davon:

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

| Scope         | Neue Instanz pro …                                 | Verwendung für                                           |
| ------------- | -------------------------------------------------- | -------------------------------------------------------- |
| `Singleton`   | Container (eine für die gesamte Anwendung)         | Zustandslose Services, Infrastruktur (Logger, DB-Pool)   |
| `Transient`   | `resolve()`-Aufruf (jedes Mal)                     | Leichtgewichtige Value-Objekte, Builder                  |
| `Scoped`      | Child-Container-Scope                              | Feature-spezifischer Zustand, Request-bewusste Factories |
| `Request`     | Request-Scope                                      | Request-bezogene Daten – aktueller Benutzer, Request-ID  |

`Singleton` ist der Standard.

## Singleton {#singleton}

Eine Instanz für die gesamte Lebensdauer des Containers. Der Container speichert
das Ergebnis des ersten `resolve()`-Aufrufs im Cache und gibt es bei jedem
nachfolgenden Aufruf zurück.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Verwendung für**: zustandslose Services, Services mit gemeinsam genutzter
Infrastruktur (Pool, Client, Registry), Services mit aufwendiger
Initialisierung.

**Vermeiden für**: Services mit Request-bezogenem Zustand (aktueller Benutzer,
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

**Verwendung für**: leichtgewichtige Value-Objekte (Builder, Formatter,
kurzlebige Rechner), bei denen die Instanziierung günstig ist.

**Vermeiden für**: Services, die Ressourcen belegen (Datei-Handles,
Sockets, große Caches). Jede Instanz verursacht ein Ressourcenleck, sofern sie nicht
explizit freigegeben wird.

## Scoped {#scoped}

Eine Instanz pro Child-Container-Scope. Wird verwendet, um den Zustand für ein
Feature oder einen Request-Handler zu isolieren.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Im alltäglichen Titan-Code überschneidet sich `Scoped` mit der Kapselung auf
Modulebene; in der Regel erreichen Sie dieselbe Isolation, indem Sie den
Provider in dem Modul deklarieren, dem der Scope gehört, und ihn nicht
exportieren.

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

**Verwendung für**:
- Halten des aktuellen Benutzers (von der Auth-Middleware gesetzt, von der
  Geschäftslogik gelesen).
- Weiterreichen des Trace-Kontexts über Handler hinweg innerhalb eines Requests.
- Request-bezogene Transaktions-Handles in DB-Modulen.

**Vermeiden für**: gemeinsam genutzte Infrastruktur. Ein `Request`-gescopeter
Datenbank-Pool würde pro Request eine neue Verbindung erstellen – genau das, was
der Pool verhindern soll.

## Scopes mischen – die Regel „Enger in Weiter“ {#mixing-scopes--the-narrower-into-wider-rule}

Ein Provider mit weiterem Scope **sollte nicht** von einem Provider mit engerem Scope
abhängen (zum Beispiel ein Singleton, das ein Request-gescopetes Objekt injiziert):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Warum: Ein Singleton lebt für die gesamte Anwendung. Wenn es ein
Request-gescopetes Objekt festhält, überlebt dieses Objekt seinen Scope und
nachfolgende Requests sehen veraltete Daten.

> **Hinweis zur Durchsetzung:** Obwohl `ScopeMismatchError` aus
> `@omnitron-dev/titan/nexus` exportiert wird, erkennt oder wirft der Container
> diesen Fehler zur Laufzeit derzeit **nicht**, wenn ein Singleton von einem
> Request-gescopeten Provider abhängt. Stellen Sie diese Grenze durch Code-Reviews
> und Tests sicher.

Die Lösung: Injizieren Sie eine *Factory*, die den engeren Scope bei Bedarf
auflöst, oder verwenden Sie `@Lazy` (siehe [Tokens](./tokens.md)).

## Lebensdauer nach Scope {#lifetime-by-scope}

| Scope         | Erstellt                      | Freigegeben                                         |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | Erstes Auflösen               | `container.dispose()`                               |
| `Transient`   | Jedes Auflösen                | Nie (Verantwortung des Aufrufers)                   |
| `Scoped`      | Erstes Auflösen im Scope      | Freigabe des Child-Scopes                           |
| `Request`     | Erstes Auflösen im Request    | Ende des Requests                                   |

`Transient`-Instanzen werden vom Container nicht nachverfolgt. Wenn sie
Ressourcen halten, muss der Aufrufer sie selbst freigeben.

## Anti-Patterns {#anti-patterns}

- **`Singleton` für Request-bezogenen Zustand.** Ein häufiger Fehler; lässt sich
  meist beheben, indem der Zustand in einen Service gekapselt wird, der einen
  `Request`-gescopeten Kontext injiziert.
- **`Transient` für ressourcenhaltende Services.** Jede Instanz verursacht ein
  Leak. Verwenden Sie `Singleton` oder explizites Pooling.
- **`Request` für zustandslose Rechner.** Verschwendung – eine neue Instanz
  pro Request ohne Mehrwert.
