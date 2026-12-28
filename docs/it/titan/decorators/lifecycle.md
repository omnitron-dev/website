---
sidebar_position: 2
id: "it/titan/decorators/lifecycle"
slug: "/it/docs/titan/decorators/lifecycle"
title: "Decoratori del ciclo di vita"
description: "PostConstruct, PreDestroy — e quando preferire le interfacce."
locale: "it"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Decoratori del ciclo di vita {#lifecycle-decorators}

Le operazioni del ciclo di vita possono essere dichiarate in due modi: implementando le interfacce `OnInit` / `OnDestroy` (esportate da `@omnitron-dev/titan` e `@omnitron-dev/titan/application`) e `OnStart` / `OnStop` (esportate da `@omnitron-dev/titan/application`, non dall'entry point radice), oppure decorando i metodi con `@PostConstruct` / `@PreDestroy`.

Il framework li tratta allo stesso modo. Scegli in base all'intento.

## `@PostConstruct()` {#postconstruct}

Viene eseguito dopo che il container ha costruito l'istanza, nella fase `onInit` ordinata per dipendenze. Equivale a implementare `OnInit.onInit()`.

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

Più metodi `@PostConstruct` su una stessa classe vengono eseguiti in ordine di dichiarazione.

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

Più metodi `@PreDestroy` su una stessa classe vengono eseguiti in ordine di dichiarazione. (È l'ordine di rilascio *tra istanze/moduli* a essere invertito — i componenti dipendenti vengono smontati prima delle loro dipendenze — non i vari metodi `@PreDestroy` all'interno di una singola classe.)

## Quando preferire la forma basata su interfaccia {#when-to-prefer-the-interface-form}

La forma basata su interfaccia (`implements OnInit`) è consigliata per:

- **Operazioni di ciclo di vita con un unico scopo** — un metodo per fase, con una firma imposta dal type system.
- **API pubblica** — la classe dichiara la partecipazione al ciclo di vita nella propria firma di tipo, rendendola esplicita a chi legge.
- **Supporto degli strumenti** — IDE e framework possono rilevare l'interfaccia e offrire un completamento automatico e correzioni rapide migliori.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## Quando preferire i decoratori {#when-to-prefer-decorators}

La forma con decoratori è utile quando:

- **Più metodi di ciclo di vita dello stesso tipo** — vuoi che accadano due cose durante `onInit`, separate per leggibilità:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Pattern mixin** — una classe base desidera avere un comportamento di ciclo di vita senza costringere le sottoclassi a implementare un'interfaccia.

## Mappatura sulle fasi del ciclo di vita {#mapping-to-lifecycle-phases}

| Decoratore        | Interfaccia equivalente | Fase        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Non esiste un decoratore equivalente per `onStart` / `onStop` perché la distinzione tra `onInit`/`onStart` e `onStop`/`onDestroy` è semanticamente importante: il framework vuole che tu scelga in base alla fase e l'interfaccia impone questa scelta.

Per le operazioni di `onStart` / `onStop`, implementa l'interfaccia.

## Anti-pattern {#anti-patterns}

- **Mescolare decoratori e interfacce sulla stessa classe.** Per la fase di inizializzazione i due meccanismi *non* si sommano: se una classe ha almeno un metodo `@PostConstruct`, il container esegue quelli e **salta** `onInit()`. Non fare affidamento sul fatto che vengano eseguiti entrambi: scegli un solo stile per classe.
- **Decoratori del ciclo di vita su metodi privati.** Funzionano, ma l'intento non è chiaro. Le operazioni del ciclo di vita fanno parte del contratto pubblico della classe, anche se il metodo è privato.
- **Operazioni del ciclo di vita in metodi normali.** Chiamare `await this.warmCache()` da un costruttore o da una `setImmediate` differita aggira le garanzie di ordinamento del framework. Usa l'hook appropriato.
