---
sidebar_position: 8
id: "it/titan/di/circular-dependencies"
slug: "/it/docs/titan/di/circular-dependencies"
title: "Dipendenze circolari"
description: "Rileva, diagnostica e interrompi i cicli nel grafo DI."
locale: "it"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Dipendenze circolari {#circular-dependencies}

Una dipendenza circolare è un ciclo nel grafo dei costruttori: il costruttore di A richiede B, il costruttore di B richiede A. Il container non può istanziare nessuno dei due senza che l'altro sia già stato costruito. Nexus rileva questa situazione e lancia `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Cosa viene mostrato {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Il messaggio (generato dal formattatore di errori azionabili di Nexus) elenca ogni nodo del ciclo, in ordine, e propone le possibili soluzioni: estrarre un servizio condiviso, usare l'iniezione lazy, passare all'iniezione su proprietà oppure usare `forwardRef()`.

## Perché i cicli sono problematici {#why-cycles-are-bad}

Oltre al fatto che "il container non riesce a svolgere il proprio lavoro":

- **L'ordine di costruzione è indefinito.** Se sia A che B potessero essere costruiti in un qualche ordine, tale ordine si rifletterebbe nella semantica a runtime. I test passerebbero con un ordine e fallirebbero con un altro.
- **Il refactoring diventa fragile.** Sposti un metodo da A a B e il ciclo si chiude all'improvviso. La build si rompe e nessuno capisce perché.
- **Segnale di debolezza architetturale.** Due moduli con una dipendenza reciproca condividono solitamente un concetto comune di cui entrambi hanno bisogno. Estrarlo è quasi sempre la scelta giusta.

## Tre modi per interrompere un ciclo {#three-ways-to-break-a-cycle}

### 1. Estrai il concetto condiviso {#1-extract-the-shared-concept}

La maggior parte dei cicli nasconde un terzo concetto che dovrebbe costituire un modulo a sé stante.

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

Questa è la soluzione più pulita. Il terzo concetto è di solito una "directory", un "registry", un "context" o il "core" del dominio.

### 2. Inverti la dipendenza {#2-invert-the-dependency}

Se A e B hanno effettivamente bisogno l'uno dell'altro a runtime, ristruttura il codice in modo che la dipendenza nei costruttori sia unidirezionale:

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

### 3. Risoluzione lazy con `@Lazy` o `resolveLazy` {#3-lazy-resolution-with-forwardref}

Usa il **decoratore di proprietà** `@Lazy(() => Token)` da `@omnitron-dev/titan/decorators` (oppure `container.resolveLazy(token)`) per posticipare la risoluzione del provider fino al primo accesso alla proprietà:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` è riservato esclusivamente agli `imports` dei moduli.** In Nexus,
> `forwardRef(() => OtherModule)` restituisce la funzione freccia stessa e viene
> risolto solo dal module loader all'interno di `@Module({ imports: [...] })`.
> Passare `forwardRef(() => AuthService)` a `@Inject(...)` registra la funzione
> freccia come token DI letterale e provoca un errore `DependencyNotFoundError` a
> runtime. Per i cicli tra provider, usa invece `@Lazy(() => AuthService)` su una proprietà
> oppure `container.resolveLazy(token)` (abbinato a `createLazyToken`).

Usa la risoluzione lazy con parsimonia: nasconde il cablaggio e rende il grafo delle dipendenze più difficile da seguire rispetto all'estrazione di un servizio condiviso.

## Cicli tra moduli vs cicli tra provider {#cycles-between-modules-vs-cycles-between-providers}

| Errore                             | Dove                           | Rilevamento                      |
| ---------------------------------- | ------------------------------ | -------------------------------- |
| Ciclo di importazione tra moduli   | `@Module({ imports: [...] })`  | Discovery dei moduli (all'avvio) |
| Ciclo nei costruttori dei provider | Firme dei costruttori          | Analisi del grafo del container  |

Entrambi lanciano un'eccezione all'avvio. Entrambi indicano il ciclo. Entrambi prevedono le stesse tre soluzioni.

## Evitare i cicli in fase di progettazione {#avoiding-cycles-in-design}

### Organizza i moduli a livelli {#layer-your-modules}

Suddividi i moduli in livelli: core (nessuna dipendenza di dominio), domain (dipende da core), feature (dipende da domain). Un ciclo indica una violazione della separazione a livelli.

| Livello | Moduli di esempio | Direzione delle dipendenze |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain e core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infrastruttura condivisa |

I livelli inferiori possono essere importati dai livelli superiori, mai il contrario.

### Tipi di dominio in un modulo dedicato {#domain-types-in-their-own-module}

Se sia `UsersModule` che `OrdersModule` hanno bisogno del tipo `User`, inserisci il tipo in un `UsersTypesModule` (oppure in un file condiviso `domain/users.types` che esporta solo i tipi e nessun provider). Entrambi i moduli importeranno i tipi senza dipendere dall'implementazione.

## Diagnosticare un ciclo in un grafo complesso {#diagnosing-a-cycle-in-a-large-graph}

Quando il percorso del ciclo è lungo, usa [DevTools](./devtools.md) per renderizzare l'intero grafo del container e individuare visivamente il ciclo.
