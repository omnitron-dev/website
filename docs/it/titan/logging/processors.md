---
sidebar_position: 3
id: "it/titan/logging/processors"
slug: "/it/docs/titan/logging/processors"
title: "Processor di log"
description: "La pipeline ILogProcessor (trasformazione / scarto, ereditata dai child logger) e come si integra con il redact nativo di Pino."
locale: "it"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# Processor di log {#log-processors}

Leggi prima questo: **i processor costituiscono una pipeline funzionale sull'hot path.**
Ogni `ILogProcessor` registrato viene eseguito su ogni riga di log — tramite
l'hook `logMethod` di Pino, che viene ereditato dal logger root **e**
da tutti i child logger. Ogni processor **trasforma** il record
(restituendo l'oggetto modificato) oppure **scarta** completamente il log
(restituendo `null`/`undefined`). La redazione dispone di due percorsi operativi:
l'opzione nativa `redact` di Pino (consigliata per la semplice redazione basata
su path) e `RedactionProcessor` (per logiche arbitrarie di trasformazione/scarto).

## Come viene eseguita la pipeline {#how-the-pipeline-runs}

`LoggerService` installa la pipeline come hook `logMethod` di Pino quando
costruisce il logger root
(l'hook `logMethod` in `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Poiché
l'hook risiede sul logger root, **ogni child logger lo eredita** —
i processor si applicano ovunque, non solo sul logger root.

Per ogni chiamata di log, il servizio costruisce il record visto dai processor,
esegue ciascun processor in ordine e quindi scarta il log oppure inoltra
i campi (eventualmente trasformati) a Pino
(`LoggerService.runProcessors`). La struttura del record è:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Al termine della pipeline, `level`/`time`/`msg` vengono rimossi prima della chiamata
perché sono **gestiti da Pino** — Pino riemette i propri valori
(in `runProcessors`). Un `Error` di primo livello viene preservato come
oggetto originale in modo che continui ad applicarsi il serializzatore nativo
degli errori di Pino (anch'esso in `runProcessors`).

**Fast path.** Senza processor registrati, l'hook si riduce a un singolo
controllo sulla lunghezza e a un passthrough (l'early return `processors.length === 0`
nell'hook), quindi il caso comune mantiene l'overhead nativo di Pino — zero costi aggiuntivi.

**Registrazione dinamica.** L'elenco dei processor viene letto **per riferimento
a ogni log**, quindi `LoggerService.addProcessor()` dopo l'inizializzazione ha effetto
dalla riga di log successiva (`LoggerService.addProcessor`, con l'elenco letto all'interno di
`runProcessors`). È inoltre possibile effettuare la registrazione all'avvio tramite
`LoggerModule.forRoot({ processors })`.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## L'interfaccia `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Un processor è costituito da un singolo metodo `process(log)` che restituisce
un oggetto di log trasformato, oppure `null`/`undefined` per scartare il record
(l'interfaccia `ILogProcessor` in `logger.types.ts`). I processor vengono eseguiti
in ordine di registrazione; il primo che restituisce `null`/`undefined` cortocircuita
i successivi e non emette nulla (`runProcessors`).

## Redazione {#redaction}

La redazione dispone di due percorsi operativi — scegli in base alle tue esigenze:

- **Opzione `redact` (consigliata per la semplice redazione basata su path).**
  La redazione nativa di Pino, configurata tramite l'opzione del modulo, viene
  eseguita all'interno della serializzazione di Pino sull'hot path. È ottimizzata
  per Pino e supporta le wildcard `*` e la notazione a parentesi quadre. Vedi sotto.
- **Un processor (per logiche arbitrarie di trasformazione/scarto).** Usa la
  pipeline `ILogProcessor` quando hai bisogno di redazione condizionale,
  logiche tra più campi, valori calcolati o scarto dei log. Il
  `RedactionProcessor` incluso (sotto) rappresenta il caso semplice.

### `redact` (nativo di Pino) {#redact-pino-native}

Imposta l'opzione di modulo `redact`. `LoggerService` la inoltra direttamente a
Pino quando costruisce il logger root (`redact` in `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Si tratta della redazione nativa di Pino, pertanto:

- Utilizza la **sintassi dei path di Pino**, incluse le wildcard `*` e la
  notazione a parentesi quadre (`headers["x-api-key"]`).
- I valori corrispondenti vengono sostituiti con `[Redacted]` per impostazione
  predefinita; Pino supporta anche la censura con un valore personalizzato o la
  rimozione completa delle chiavi tramite la forma ad oggetto (`{ paths, censor, remove }`).
- Viene eseguita all'interno della serializzazione di Pino, sull'hot path effettivo,
  per ogni riga di log — inclusi i child logger.

Puoi anche fornire l'elenco tramite `ConfigService` sotto la chiave
`logger.redact`, che `LoggerService` legge all'avvio
(in `LoggerService.getConfiguration`). **Imposta l'elenco per singola applicazione** — per
impostazione predefinita Titan non redige nulla (`redact: config.redact || []` in
`LoggerService.initialize`), perché ciò che è considerato sensibile dipende dal
progetto.

> **La redazione è una difesa in profondità, non un controllo primario.** Intercetta
> un campo che sfugge accidentalmente; non è una licenza per registrare segreti nei log.
> Non inserire affatto credenziali in una chiamata di log.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` è esportato e implementa `ILogProcessor`. Il suo
costruttore accetta un argomento **posizionale** `string[]` di path separati da punti
(non un oggetto di opzioni), e `process()` attraversa ciascun path sostituendo la
foglia corrispondente con la stringa letterale `'[REDACTED]'`. I path sono
esclusivamente segmenti letterali separati da punti — **nessun supporto alle wildcard `*`**
in questa classe (sorgente: `RedactionProcessor` in `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Registrato tramite `forRoot({ processors })`, **esegue** effettivamente la redazione
dei log — viene eseguito sull'hot path come qualsiasi altro processor. Preferisci
l'opzione `redact` di Pino per la semplice redazione basata su path (è ottimizzata
per Pino e supporta wildcard e valori di censura personalizzati); ricorri al processor
quando hai bisogno della maggiore potenza della pipeline dei processor (logica
condizionale, scarto).

## Altri meccanismi di shaping {#other-shaping-mechanisms}

- **Per arricchire** ogni riga con campi statici, puoi anche usare `base`
  (`forRoot({ base: { region, version } })`) oppure `setContext(...)`,
  entrambi i quali confluiscono nei binding di Pino — una soluzione più leggera di
  un processor quando il campo è costante.
- **Per aggiungere contesto per singola richiesta** (trace ID, user ID), associa un **child
  logger** — consulta [Child Logger](./child-loggers.md). È il modo
  idiomatico per allegare campi legati allo scope.
- **Per filtrare per livello**, imposta il livello (`forRoot({ level })` o
  `setLevel`); Pino scarta i record sotto soglia prima della serializzazione —
  più economico di un processor che scarta per un semplice taglio per livello.

## Output formattato (pretty) {#pretty-output}

L'output leggibile per lo sviluppo è responsabilità di Pino, non dei processor. Consulta
[Panoramica del logging](./overview.md) per la gestione del pretty-print del modulo
(tramite pino-pretty) e per come viene selezionato il formato JSON rispetto al formato pretty.

## Anti-pattern {#anti-patterns}

- **Un processor che scarta quando basterebbe un taglio per livello.** Per sopprimere
  un intero livello, imposta `level` — Pino scarta i record sotto soglia prima
  della serializzazione, risultando più economico rispetto all'esecuzione di un processor che restituisce `null`.
- **Operazioni pesanti in `process()`.** Viene eseguito su ogni riga di log (dopo
  il filtro di livello). Mantienilo leggero; demanda l'invio oneroso a un
  [transport](./transports.md), che viene eseguito fuori dall'hot path.
- **La redazione come unica protezione per la privacy.** È una difesa in profondità.
  Evita proprio di registrare segreti nei log.
- **Un processor per un campo costante.** Un valore statico appartiene a
  `base` o `setContext`; un valore legato allo scope appartiene a un child logger,
  non a una trasformazione globale.
