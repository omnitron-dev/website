---
sidebar_position: 4
id: "it/titan/logging/child-loggers"
slug: "/it/docs/titan/logging/child-loggers"
title: "Logger figli"
description: "Associa un contesto a un'istanza del logger — servizio, richiesta, trace."
locale: "it"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Logger figli {#child-loggers}

Un logger figlio è un logger con un contesto aggiuntivo associato. Ogni riga di log
scritta tramite il logger figlio include automaticamente i campi associati.

Questo è il modo corretto per aggiungere campi per singola chiamata o per singola
richiesta senza doverli ripetere in ogni punto di chiamata.

## Creazione di un logger figlio {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Il logger figlio conserva i campi associati per tutto il suo ciclo di vita. Passalo
alle funzioni helper, ad altri servizi o agli handler delle code: ogni riga di log
scritta attraverso di esso avrà lo stesso contesto.

## Binding per servizio (automatico) {#per-service-binding-automatic}

Ogni `LoggerService` iniettato in una classe `@Service` è automaticamente
un logger figlio associato a `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Non devi configurarlo manualmente: è il framework a collegarlo.

## Binding per chiamata tramite contesto {#per-call-binding-via-context}

Per le chiamate Netron, in `NetronContext` è disponibile un logger con scope
legato alla richiesta. È già associato a:

| Campo           | Origine                                         |
| --------------- | ----------------------------------------------- |
| `service`       | L'identificatore del servizio                   |
| `method`        | Il metodo chiamato                              |
| `traceId`       | Il contesto di trace                            |
| `spanId`        | Il contesto di trace                            |
| `requestId`     | Generato per ogni chiamata                      |
| `userId`        | Il contesto di autenticazione (se autenticato)  |

Usalo tramite `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Ogni riga di log emessa da questo metodo include il contesto della richiesta,
senza passaggi manuali.

## Attraverso i confini asincroni {#across-async-boundaries}

I logger figli attraversano i confini asincroni *passando il riferimento*. Non si
propagano automaticamente tramite `AsyncLocalStorage` (a differenza del contesto
di trace). Se avvii un'attività in background, passa il logger:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Per la propagazione attraverso catene di chiamate profonde in cui passare il
riferimento risulta scomodo, usa l'integrazione con il tracing: le righe di log
includono automaticamente `traceId` e `spanId` dal contesto di trace attivo.

## Non passare il logger padre {#dont-pass-the-parent-logger}

Un errore comune:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Inietta invece `@Context()` e usa `ctx.logger`. Il logger padre `this.logger`
non contiene alcun contesto per chiamata.

## Prestazioni {#performance}

Creare un logger figlio è un'operazione leggera (è una copia superficiale dei
campi associati al padre). Scrivere log tramite un logger figlio ha lo stesso
costo che farlo tramite il padre.

Un pattern comune nei cicli stretti:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Il logger figlio viene creato una sola volta; ogni operazione di log ha il costo normale.

## Anti-pattern {#anti-patterns}

- **Ricreare lo stesso logger figlio a ogni chiamata.** Se ti ritrovi a
  scrivere `this.logger.child({ service: 'X' })` ovunque, è proprio ciò che
  `@Context()` ti fornisce già.
- **Modificare i campi associati dopo il binding.** I campi dei logger figli
  sono congelati al momento della creazione. Per cambiare contesto, crea un
  nuovo logger figlio.
- **Registrare i log tramite `console.log`.** Aggira il framework: niente
  contesto, niente livello, niente instradamento dei transport. Usa sempre
  il logger iniettato.

→ Torna alla [Panoramica del logging](./overview.md).
