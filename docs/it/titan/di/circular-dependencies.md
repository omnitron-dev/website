---
sidebar_position: 8
id: "it/titan/di/circular-dependencies"
slug: "/it/docs/titan/di/circular-dependencies"
title: "Dipendenze circolari"
description: "Rileva, diagnostica e interrompi i cicli nel grafo DI."
locale: "it"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Dipendenze circolari {#circular-dependencies}

Una dipendenza circolare è un ciclo nel grafo dei costruttori: il
costruttore di A richiede B, il costruttore di B richiede A. Il container
non può costruire nessuno dei due senza che l'altro sia già stato
costruito. Nexus rileva questa condizione e lancia
`CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Cosa viene mostrato {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Il messaggio (generato dal formattatore di errori azionabili di Nexus)
elenca in ordine ogni nodo del ciclo e propone le possibili soluzioni:
estrarre un servizio condiviso, usare la lazy injection, passare alla
property injection oppure usare `forwardRef()`.

## Perché i cicli sono problematici {#why-cycles-are-bad}

Oltre al fatto che "il container non può svolgere il proprio lavoro":

- **L'ordine di costruzione è indefinito.** Se A e B potessero essere
  costruiti in un ordine qualsiasi, quell'ordine influenzerebbe la
  semantica a runtime. I test passano con un ordine e falliscono con
  un altro.
- **Il refactoring diventa fragile.** Un metodo viene spostato da A a B
  e il ciclo si chiude improvvisamente. La build si rompe e nessuno sa
  il perché.
- **Sintomo di un problema architetturale.** Due moduli che dipendono
  l'uno dall'altro hanno di solito un concetto condiviso che entrambi
  devono conoscere. Estrarlo è quasi sempre la scelta giusta.

## Tre modi per interrompere un ciclo {#three-ways-to-break-a-cycle}

### 1. Estrarre il concetto condiviso {#1-extract-the-shared-concept}

La maggior parte dei cicli nasconde un terzo concetto che dovrebbe
essere un modulo a sé stante.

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

Questa è la soluzione più pulita. Il terzo concetto è solitamente una
"directory", un "registry", un "context" o un "core" del dominio.

### 2. Invertire la dipendenza {#2-invert-the-dependency}

Se A e B hanno davvero bisogno l'uno dell'altro a runtime, ristruttura
il codice in modo che la dipendenza del costruttore sia unidirezionale:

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

### 3. Risoluzione lazy con `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` rinvia la risoluzione del riferimento fino al primo
utilizzo, interrompendo il ciclo al momento della costruzione:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Il container risolve `AuthService` quando viene effettuato il primo
*accesso* al campo, non quando viene costruito `UsersService`. Usalo
con moderazione: nasconde i collegamenti tra le dipendenze e chi
leggerà il codice in futuro farà fatica a tracciare il grafo.

I lazy token (`createLazyToken`) hanno lo stesso scopo con un'API
diversa.

## Cicli tra moduli vs cicli tra provider {#cycles-between-modules-vs-cycles-between-providers}

| Errore                            | Dove                           | Rilevamento                         |
| --------------------------------- | ------------------------------ | ----------------------------------- |
| Ciclo di importazione tra moduli  | `@Module({ imports: [...] })`  | Discovery dei moduli (fase di boot) |
| Ciclo tra costruttori di provider | Firme dei costruttori          | Analisi del grafo del container     |

Entrambi lanciano un'eccezione al boot. Entrambi indicano il ciclo.
Entrambi si risolvono con le stesse tre soluzioni.

## Evitare i cicli in fase di progettazione {#avoiding-cycles-in-design}

### Suddividi i moduli in livelli {#layer-your-modules}

Organizza i moduli in livelli: core (nessuna dipendenza di dominio),
domain (dipende da core), feature (dipende da domain). Un ciclo
indica una violazione dei livelli.

| Livello | Moduli di esempio | Direzione delle dipendenze |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain e core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infrastruttura condivisa |

I livelli inferiori possono essere importati dai livelli superiori, mai
il contrario.

### Tipi di dominio in un modulo dedicato {#domain-types-in-their-own-module}

Se sia `UsersModule` sia `OrdersModule` necessitano di un tipo `User`,
inserisci il tipo in un `UsersTypesModule` (o in un file condiviso
`domain/users.types` che esporta solo i tipi ma nessun provider).
Entrambi i moduli importano i tipi senza dipendere dall'implementazione.

## Diagnosticare un ciclo in un grafo di grandi dimensioni {#diagnosing-a-cycle-in-a-large-graph}

Quando il percorso del ciclo è lungo, usa [DevTools](./devtools.md) per
visualizzare l'intero grafo del container e individuare visivamente il
ciclo.
