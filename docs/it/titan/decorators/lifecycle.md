---
sidebar_position: 2
id: "it/titan/decorators/lifecycle"
slug: "/it/docs/titan/decorators/lifecycle"
title: "Decoratori del ciclo di vita"
description: "PostConstruct, PreDestroy — e quando preferire le interfacce."
locale: "it"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Decoratori del ciclo di vita {#lifecycle-decorators}

Le operazioni del ciclo di vita possono essere dichiarate in due modi: implementando le interfacce `OnInit` / `OnDestroy` (esportate da `@omnitron-dev/titan` e `@omnitron-dev/titan/application`) e `OnStart` / `OnStop` (esportate da `@omnitron-dev/titan/application`, non dall'entry point radice), oppure decorando i metodi con `@PostConstruct` / `@PreDestroy`.

Il framework li tratta in modo identico. Scegli in base all'intento.

## `@PostConstruct()` {#postconstruct}

Viene eseguito dopo che il container ha costruito l'istanza, nella fase `onInit` ordinata in base alle dipendenze. Equivale a implementare `OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Più metodi `@PostConstruct` su una stessa classe vengono eseguiti nell'ordine di dichiarazione.

## `@PreDestroy()` {#predestroy}

Viene eseguito durante lo spegnimento, nella fase `onDestroy`. Equivale a implementare `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Più metodi `@PreDestroy` su una stessa classe vengono eseguiti nell'ordine di dichiarazione. (È l'ordine di rilascio *tra istanze/moduli* a essere invertito — i dipendenti vengono dismessi prima delle relative dipendenze — non quello dei diversi metodi `@PreDestroy` all'interno di una singola classe.)

## Quando preferire la forma con interfacce {#when-to-prefer-the-interface-form}

La forma con interfacce (`implements OnInit`) è consigliata per:

- **Operazioni del ciclo di vita a scopo singolo** — un metodo per fase, con una firma imposta dal type system.
- **API pubblica** — la classe dichiara la partecipazione al ciclo di vita nella propria firma di tipo, rendendola esplicita a chi legge il codice.
- **Supporto degli strumenti** — gli IDE e il framework possono rilevare l'interfaccia e offrire un completamento automatico e correzioni rapide migliori.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **I provider non eseguono `onStart` / `onStop`:** Nexus DI invoca solo `onInit()` / `initialize()` / `@PostConstruct` e `dispose()` / `onDestroy()` / `@PreDestroy` sui provider `@Service` e `@Injectable`. Inserisci `onStart` / `onStop` nelle classi `@Module` (`IModule`) oppure registrali tramite `app.onStart()` / `app.onStop()`.

## Quando preferire i decoratori {#when-to-prefer-decorators}

La forma con decoratori è utile quando:

- **Esistono più metodi del ciclo di vita dello stesso tipo** — vuoi che due operazioni avvengano in `onInit`, separate per leggibilità:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Pattern mixin** — una classe base necessita di un comportamento legato al ciclo di vita senza costringere le sottoclassi a implementare un'interfaccia.

## Mappatura alle fasi del ciclo di vita {#mapping-to-lifecycle-phases}

| Decoratore        | Interfaccia equivalente | Proprietario | Fase |
| ----------------- | -------------------- | ----- | ----- |
| `@PostConstruct`  | `OnInit.onInit()`    | Provider (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Classi `@Module` e `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Classi `@Module` e `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Provider (`@Injectable` / `@Service`) | `onDestroy` |

Non esiste alcun equivalente con decoratore per `onStart` / `onStop` perché tali hook appartengono alle classi `@Module` (`IModule`) e ad `Application` (`app.onStart` / `app.onStop`), non ai singoli provider DI. Implementa `IModule` sulla classe del modulo oppure registra gli hook `app.onStart()` / `app.onStop()`.

## Anti-pattern {#anti-patterns}

- **Mescolare decoratori e interfacce sulla stessa classe.** Per la fase di inizializzazione i due approcci *non* sono cumulativi: se una classe ha almeno un metodo `@PostConstruct`, il container esegue quelli e **salta** `onInit()`. Non fare affidamento sull'esecuzione di entrambi: scegli un solo stile per classe.
- **Decoratori del ciclo di vita su metodi privati.** Funzionano, ma l'intento risulta poco chiaro. Le operazioni del ciclo di vita fanno parte del contratto pubblico della classe, anche se il metodo è privato.
- **Operazioni del ciclo di vita in metodi normali.** Chiamare `await this.warmCache()` da un costruttore o da una `setImmediate` differita aggira le garanzie di ordinamento del framework. Usa l'hook appropriato.
