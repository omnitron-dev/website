---
sidebar_position: 8
id: "de/titan/di/circular-dependencies"
slug: "/de/docs/titan/di/circular-dependencies"
title: "Zirkuläre Abhängigkeiten"
description: "Zyklen im DI-Graphen erkennen, diagnostizieren und auflösen."
locale: "de"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Zirkuläre Abhängigkeiten {#circular-dependencies}

Eine zirkuläre Abhängigkeit ist ein Zyklus im Konstruktorgraphen: Der
Konstruktor von A benötigt B, der Konstruktor von B benötigt A. Der Container
kann keinen der beiden konstruieren, ohne dass der jeweils andere bereits
konstruiert ist. Nexus erkennt dies und wirft einen `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Was Sie sehen {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Die Meldung (erzeugt vom Actionable-Error-Formatter von Nexus) nennt jeden
Knoten im Zyklus der Reihe nach und listet Lösungsmöglichkeiten auf – einen
gemeinsamen Service extrahieren, Lazy Injection verwenden, auf Property
Injection wechseln oder `forwardRef()` nutzen.

## Warum Zyklen problematisch sind {#why-cycles-are-bad}

Über „Der Container kann seine Aufgabe nicht erfüllen“ hinaus:

- **Die Konstruktionsreihenfolge ist undefiniert.** Wenn sowohl A als auch B in
  irgendeiner Reihenfolge konstruiert werden könnten, sickert diese Reihenfolge
  in die Runtime-Semantik durch. Tests bestehen in einer Reihenfolge und
  schlagen in einer anderen fehl.
- **Refactoring wird fragil.** Eine Methode wird von A nach B verschoben und
  der Zyklus schließt sich plötzlich. Der Build schlägt fehl und niemand weiß,
  warum.
- **Architektonischer Smell.** Zwei Module, die gegenseitig voneinander
  abhängen, teilen sich meist ein gemeinsames Konzept, das beide kennen
  müssen. Dieses zu extrahieren ist fast immer der richtige Schritt.

## Drei Wege, einen Zyklus aufzubrechen {#three-ways-to-break-a-cycle}

### 1. Gemeinsames Konzept extrahieren {#1-extract-the-shared-concept}

Hinter den meisten Zyklen verbirgt sich ein drittes Konzept, das ein eigenes
Modul sein sollte.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

Dies ist die sauberste Lösung. Das dritte Konzept ist meist ein
„Directory“, eine „Registry“, ein „Context“ oder ein „Core“ der Domäne.

### 2. Abhängigkeit umkehren {#2-invert-the-dependency}

Wenn A und B einander zur Runtime wirklich benötigen, strukturieren Sie sie so
um, dass die Konstruktorabhängigkeit nur in eine Richtung verläuft:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Verzögerte Auflösung mit `@Lazy` oder `resolveLazy` {#3-lazy-resolution-with-forwardref}

Verwenden Sie den **Property-Decorator** `@Lazy(() => Token)` aus
`@omnitron-dev/titan/decorators` (oder `container.resolveLazy(token)`), um die
Auflösung des Providers bis zum ersten Zugriff auf die Eigenschaft zu
verzögern:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` ist ausschließlich für Modul-`imports` gedacht.** In Nexus
> gibt `forwardRef(() => OtherModule)` die Arrow-Funktion selbst zurück und wird
> nur vom Modul-Loader innerhalb von `@Module({ imports: [...] })` entpackt.
> Die Übergabe von `forwardRef(() => AuthService)` an `@Inject(...)`
> registriert die Arrow-Funktion als literales DI-Token und schlägt zur
> Runtime mit `DependencyNotFoundError` fehl. Verwenden Sie stattdessen
> `@Lazy(() => AuthService)` für eine Eigenschaft oder
> `container.resolveLazy(token)` (in Kombination mit `createLazyToken`) bei
> Provider-Zyklen.

Setzen Sie die verzögerte Auflösung sparsam ein – sie verbirgt die Verdrahtung
und macht den Abhängigkeitsgraphen schwerer nachvollziehbar als das Extrahieren
eines gemeinsamen Services.

## Zyklen zwischen Modulen vs. Zyklen zwischen Providern {#cycles-between-modules-vs-cycles-between-providers}

| Fehler                       | Ort                            | Erkennung                              |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Modul-Importzyklus           | `@Module({ imports: [...] })`  | Modul-Erkennung (Boot-Zeit)            |
| Provider-Konstruktorzyklus   | Konstruktorsignaturen          | Analyse des Container-Graphen          |

Beide werfen beim Booten einen Fehler. Beide benennen den Zyklus. Für beide
gelten dieselben drei Lösungen.

## Zyklen im Design vermeiden {#avoiding-cycles-in-design}

### Module in Schichten strukturieren {#layer-your-modules}

Ordnen Sie Module in Schichten ein: Core (keine Domänen-Abhängigkeiten), Domain
(hängt von Core ab), Feature (hängt von Domain ab). Ein Zyklus deutet auf eine
Schichtenverletzung hin.

| Schicht | Beispielmodule | Abhängigkeitsrichtung |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain und Core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Gemeinsame Infrastruktur |

Untere Schichten können von höheren Schichten importiert werden, niemals
umgekehrt.

### Domänentypen in einem eigenen Modul {#domain-types-in-their-own-module}

Wenn sowohl `UsersModule` als auch `OrdersModule` einen `User`-Typ benötigen,
legen Sie diesen Typ in einem `UsersTypesModule` (oder einer gemeinsamen Datei
`domain/users.types`, die Typen, aber keine Provider exportiert) ab. Beide
Module importieren die Typen, ohne von der Implementierung abzuhängen.

## Einen Zyklus in einem großen Graphen diagnostizieren {#diagnosing-a-cycle-in-a-large-graph}

Wenn der Zykluspfad lang ist, nutzen Sie die [DevTools](./devtools.md), um den
vollständigen Container-Graphen darzustellen und den Zyklus visuell zu
lokalisieren.
