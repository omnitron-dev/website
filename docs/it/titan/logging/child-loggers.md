---
sidebar_position: 4
id: "it/titan/logging/child-loggers"
slug: "/it/docs/titan/logging/child-loggers"
title: "Logger figli"
description: "Associa il contesto a un'istanza di logger — servizio, richiesta, trace."
locale: "it"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Logger figli {#child-loggers}

Un logger figlio è un logger a cui è associato del contesto aggiuntivo. Ogni riga di log scritta tramite il figlio riporta automaticamente i campi associati.

È il modo corretto per aggiungere campi per singola chiamata o per singola richiesta senza ripeterli in ogni punto di chiamata.

## Creare un figlio {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Il figlio mantiene i campi associati per sempre. Passalo agli helper, ad altri servizi o agli handler delle code — ogni riga di log emessa tramite esso avrà lo stesso contesto.

## Associazione per servizio {#per-service-binding-automatic}

Inietta `ILogger` tramite `LOGGER_TOKEN` (non `LoggerService`, che è la factory di `ILoggerModule` che espone `create`, `child`, `setLevel` e `logger`) e associa una sola volta un figlio di servizio nel costruttore — non esiste alcuna associazione automatica del nome della classe:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Associazione per chiamata tramite contesto di invocazione e trace {#per-call-binding-via-context}

All'interno di qualsiasi handler `@Public()` di Netron, leggi il contesto di chiamata attivo da `getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) e lo span attivo da `currentTrace()` (`@omnitron-dev/titan/tracing`) per creare un logger figlio per singola richiesta:

| Campo           | Sorgente                                |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Attraverso confini asincroni {#across-async-boundaries}

I logger figli attraversano i confini asincroni in background *passando il riferimento*. Se avvii un'attività in background al di fuori del ciclo di vita della richiesta, cattura il figlio associato e passalo all'interno:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Per catene di chiamate dall'aspetto sincrono all'interno di una singola richiesta, `currentTrace()` e `getCurrentInvocationContext()` si propagano automaticamente tramite `AsyncLocalStorage`.

## Non eseguire log con il logger radice non associato {#dont-pass-the-parent-logger}

Un errore comune consiste nell'eseguire log direttamente sul root `ILogger` senza associare i campi del servizio o della richiesta — le voci risultanti non contengono né `service`, né `requestId` né `userId`, rallentando l'analisi degli incidenti. Associa un figlio di servizio nel costruttore e deriva un figlio di richiesta tramite `getCurrentInvocationContext()` e `currentTrace()` al punto di ingresso.

## Prestazioni {#performance}

Creare un figlio è economico (è una copia superficiale dei campi associati del genitore). Eseguire log tramite un figlio ha lo stesso costo dell'eseguire log tramite il genitore.

Un pattern comune nei cicli stretti:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Il figlio viene creato una sola volta; ogni log ha un costo normale.

## Anti-pattern {#anti-patterns}

- **Ricreare lo stesso figlio statico a ogni chiamata.** Associa `this.log = logger.child({ service: 'X' })` una sola volta nel costruttore anziché ricostruirlo a ogni chiamata di metodo.
- **Mutare i campi associati dopo l'associazione.** I campi dei logger figli sono congelati alla creazione. Per cambiare contesto, crea un nuovo figlio.
- **Eseguire log tramite `console.log`.** Aggira il framework — nessun contesto, nessun livello, nessun routing dei transport. Usa sempre il logger iniettato.

→ Torna alla [Panoramica sul Logging](./overview.md).
