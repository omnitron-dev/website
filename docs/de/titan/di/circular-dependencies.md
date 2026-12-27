---
sidebar_position: 8
id: "de/titan/di/circular-dependencies"
slug: "/de/docs/titan/di/circular-dependencies"
title: "Zirkuläre Abhängigkeiten"
description: "Zyklen im DI-Graphen erkennen, diagnostizieren und auflösen."
locale: "de"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Zirkuläre Abhängigkeiten {#circular-dependencies}

Eine zirkuläre Abhängigkeit ist ein Zyklus im Konstruktor-Graphen: Der Konstruktor von A benötigt B, der Konstruktor von B benötigt A. Der Container kann keine der beiden Klassen instanziieren, ohne dass die jeweils andere bereits konstruiert wurde. Nexus erkennt dies und wirft einen `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Was Sie sehen {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Die Meldung (erstellt durch den Actionable-Error-Formatter von Nexus) nennt jeden Knoten im Zyklus in der exakten Reihenfolge und listet Lösungsansätze auf – einen gemeinsamen Service extrahieren, Lazy Injection verwenden, auf Property Injection umstellen oder `forwardRef()` nutzen.

## Warum Zyklen problematisch sind {#why-cycles-are-bad}

Abgesehen davon, dass „der Container seine Aufgabe nicht erfüllen kann“:

- **Die Konstruktionsreihenfolge ist undefiniert.** Wenn sowohl A als auch B in einer bestimmten Reihenfolge konstruiert werden könnten, sickert diese Reihenfolge in die Runtime-Semantik durch. Tests laufen bei einer Reihenfolge erfolgreich durch und schlagen bei einer anderen fehl.
- **Refactoring wird fragil.** Eine Methode wandert von A nach B, und plötzlich schließt sich der Zyklus. Der Build schlägt fehl, und niemand weiß warum.
- **Architektonisches Warnsignal (Architectural Smell).** Zwei Module, die voneinander abhängen, teilen in der Regel ein gemeinsames Konzept, das beide kennen müssen. Dieses zu extrahieren ist fast immer der richtige Schritt.

## Drei Wege, einen Zyklus aufzulösen {#three-ways-to-break-a-cycle}

### 1. Das gemeinsame Konzept extrahieren {#1-extract-the-shared-concept}

Hinter den meisten Zyklen verbirgt sich ein drittes Konzept, das ein eigenes Modul sein sollte.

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

Dies ist die sauberste Lösung. Das dritte Konzept ist üblicherweise ein „Directory“, eine „Registry“, ein „Context“ oder der „Core“ der jeweiligen Domäne.

### 2. Die Abhängigkeit umkehren {#2-invert-the-dependency}

Wenn A und B einander zur Laufzeit wirklich gegenseitig benötigen, strukturieren Sie sie so um, dass die Konstruktor-Abhängigkeit nur in eine Richtung verläuft:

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

### 3. Verzögerte Auflösung mit `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` verzögert die Auflösung der Referenz bis zur ersten Verwendung und durchbricht damit den Zyklus zur Konstruktionszeit:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Der Container löst `AuthService` erst auf, wenn auf das Feld zum ersten Mal *zugegriffen* wird, und nicht bereits bei der Konstruktion von `UsersService`. Setzen Sie dies sparsam ein – es verbirgt die Verdrahtung, sodass künftige Leser den Graphen nur schwer nachvollziehen können.

Lazy-Tokens (`createLazyToken`) erfüllen denselben Zweck mit einer anderen API.

## Zyklen zwischen Modulen vs. Zyklen zwischen Providern {#cycles-between-modules-vs-cycles-between-providers}

| Fehler                       | Ort                            | Erkennung                              |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Modul-Import-Zyklus          | `@Module({ imports: [...] })`  | Modul-Erkennung (Boot-Zeit)            |
| Provider-Konstruktor-Zyklus  | Konstruktor-Signaturen         | Analyse des Container-Graphen          |

Beide werfen beim Boot-Vorgang einen Fehler. Beide benennen den Zyklus. Für beide gelten dieselben drei Lösungsansätze.

## Zyklen bereits beim Design vermeiden {#avoiding-cycles-in-design}

### Module in Schichten (Layer) gliedern {#layer-your-modules}

Ordnen Sie Module in Schichten ein: Core (keine Domänen-Abhängigkeiten), Domain (hängt von Core ab), Feature (hängt von Domain ab). Ein Zyklus deutet auf eine Schichtenverletzung hin.

| Schicht | Beispielmodule | Abhängigkeitsrichtung |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain und Core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Gemeinsame Infrastruktur |

Niedrigere Schichten dürfen von höheren Schichten importiert werden, niemals umgekehrt.

### Domänentypen in ein eigenes Modul auslagern {#domain-types-in-their-own-module}

Wenn sowohl `UsersModule` als auch `OrdersModule` einen Typ `User` benötigen, legen Sie diesen Typ in einem `UsersTypesModule` ab (oder in einer gemeinsamen Datei `domain/users.types`, die zwar Typen, aber keine Provider exportiert). Beide Module importieren dann die Typen, ohne von der jeweiligen Implementierung abzuhängen.

## Zyklen in einem großen Graphen diagnostizieren {#diagnosing-a-cycle-in-a-large-graph}

Wenn der Zykluspfad lang ist, nutzen Sie die [DevTools](./devtools.md), um den vollständigen Container-Graphen darzustellen und den Zyklus visuell zu lokalisieren.
