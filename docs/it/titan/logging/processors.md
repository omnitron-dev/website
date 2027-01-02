---
sidebar_position: 3
id: "it/titan/logging/processors"
slug: "/it/docs/titan/logging/processors"
title: "Processor di log"
description: "La pipeline ILogProcessor (trasformazione / scarto, ereditata dai logger figli) e il suo rapporto con l'opzione nativa redact di Pino."
locale: "it"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Processor di log {#log-processors}

Leggi prima questo: **i processor costituiscono una pipeline funzionale sull'hot path.**
Ogni `ILogProcessor` registrato viene eseguito su ogni riga di log — tramite
l'hook `logMethod` di Pino, che viene ereditato dal logger root **e**
da tutti i logger figli. Ciascun processor **trasforma** il record
(restituendo l'oggetto modificato) oppure **scarta** completamente il log (restituendo
`null`/`undefined`). L'oscuramento dei dati dispone di due percorsi operativi: l'opzione nativa
`redact` di Pino (consigliata per l'oscuramento di percorsi semplici) e un
`RedactionProcessor` (per logiche arbitrarie di trasformazione o scarto).

## Come viene eseguita la pipeline {#how-the-pipeline-runs}

`LoggerService` installa la pipeline come hook `logMethod` di Pino quando
costruisce il logger root
(l'hook `logMethod` in `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Poiché
l'hook risiede sul logger root, **ogni logger figlio lo eredita** —
i processor si applicano ovunque, non solo sul logger root.

Per ogni chiamata di log, il servizio costruisce il record visibile ai processor,
esegue ciascun processor in ordine e poi scarta il log oppure inoltra
nuovamente a Pino i campi (eventualmente trasformati)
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
oggetto originale in modo che continui ad applicarsi il serializzatore nativo degli errori di Pino
(sempre in `runProcessors`).

**Percorso rapido.** Quando non ci sono processor registrati, l'hook si riduce a un singolo
controllo della lunghezza e a un passthrough (il ritorno anticipato `processors.length === 0` nell'hook), quindi nel
caso comune mantiene l'overhead nativo di Pino — a costo aggiuntivo zero.

**Registrazione dinamica.** L'elenco dei processor viene letto **per riferimento a
ogni log**, pertanto `LoggerService.addProcessor()` dopo l'inizializzazione ha effetto
già dalla riga di log successiva (`LoggerService.addProcessor`, con l'elenco utilizzato all'interno di
`runProcessors`). È inoltre possibile registrare i processor all'avvio tramite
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

Un processor è costituito da un singolo metodo `process(log)` che restituisce un
oggetto di log trasformato, oppure `null`/`undefined` per scartare il record
(l'interfaccia `ILogProcessor` in `logger.types.ts`). I processor vengono eseguiti nell'ordine di registrazione; il
primo che restituisce `null`/`undefined` interrompe la catena per i successivi e
non emette nulla (`runProcessors`).

## Oscuramento {#redaction}

L'oscuramento dei dati prevede due percorsi operativi — scegli in base alle tue esigenze:

- **Opzione `redact` (consigliata per l'oscuramento di percorsi semplici).** È il
  meccanismo di oscuramento proprio di Pino, configurato sull'opzione del modulo, che viene eseguito all'interno della
  serializzazione di Pino sull'hot path. È ottimizzato per Pino e supporta
  i caratteri jolly `*` e la notazione a parentesi quadre. Vedi sotto.
- **Un processor (per logiche arbitrarie di trasformazione/scarto).** Usa la
  pipeline `ILogProcessor` quando hai bisogno di oscuramento condizionale,
  logica trasversale tra campi, valori calcolati o scarto dei record. Il
  `RedactionProcessor` incluso (sotto) rappresenta il caso semplice.

### `redact` (nativo di Pino) {#redact-pino-native}

Imposta l'opzione `redact` del modulo. `LoggerService` la inoltra direttamente a
Pino quando costruisce il logger root (`redact` in `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Si tratta dell'oscuramento nativo di Pino, quindi:

- Utilizza la **sintassi dei percorsi di Pino**, inclusi i caratteri jolly `*` e la notazione
  a parentesi quadre (`headers["x-api-key"]`).
- I valori corrispondenti vengono sostituiti con `[Redacted]` per impostazione predefinita. In
  `ILoggerModuleOptions`, `redact` è tipizzato come `string[]` — usa un `ILogProcessor`
  personalizzato se ti serve una censura personalizzata o la rimozione della chiave (passare la forma a oggetto
  `{ paths, censor, remove }` di Pino richiede un cast di tipo esplicito).
- Viene eseguito all'interno della serializzazione di Pino, direttamente sull'hot path, per
  ogni riga di log — inclusi i logger figli.

Puoi inoltre fornire l'elenco tramite `ConfigService` sotto la
chiave `logger.redact`, che `LoggerService` legge all'avvio
(in `LoggerService.getConfiguration`). **Imposta l'elenco per ciascuna app** — Titan non oscura
nulla per impostazione predefinita (`redact: config.redact || []` in
`LoggerService.initialize`), poiché ciò che è considerato sensibile dipende
dal singolo progetto.

> **L'oscuramento è una misura di difesa in profondità, non un controllo primario.** Intercetta
> un campo che dovesse sfuggire, ma non è un'autorizzazione a registrare segreti nei log.
> Non inserire credenziali nelle chiamate di log fin dall'inizio.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` è esportato e implementa `ILogProcessor`. Il suo
costruttore accetta un argomento **posizionale** `string[]` di percorsi separati da punti (non un
oggetto di opzioni), e `process()` attraversa ciascun percorso sostituendo la
foglia corrispondente con la stringa letterale `'[REDACTED]'`. I percorsi sono esclusivamente
segmenti letterali separati da punti — **nessun supporto ai caratteri jolly `*`** in questa classe
(sorgente: `RedactionProcessor` in `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Registrato tramite `forRoot({ processors })`, **esegue effettivamente** l'oscuramento dei log —
gira sull'hot path come qualsiasi altro processor. Preferisci l'opzione `redact`
di Pino per il semplice oscuramento basato su percorsi (è ottimizzata per Pino e supporta
caratteri jolly / censura personalizzata); ricorri al processor quando hai bisogno della
potenza aggiuntiva della pipeline dei processor (logica condizionale, scarto).

## Altri meccanismi di modellazione {#other-shaping-mechanisms}

- **Per arricchire** ogni riga con campi statici, puoi usare anche `base`
  (`forRoot({ base: { region, version } })`) oppure `setContext(...)`,
  entrambi i quali confluiscono nei binding di Pino — con meno boilerplate rispetto a un
  processor quando il campo è costante.
- **Per aggiungere un contesto per richiesta** (ID di traccia, ID utente), associa un **logger
  figlio** — vedi [Logger figli](./child-loggers.md). È il modo
  idiomatico per collegare campi legati allo scope.
- **Per filtrare per livello**, imposta il livello (`forRoot({ level })` o
  `setLevel`); Pino scarta i record sotto soglia prima della serializzazione —
  soluzione più economica rispetto a un processor che scarta i record per un puro taglio di livello.

## Output formattato {#pretty-output}

L'output leggibile per lo sviluppo è responsabilità di Pino, non dei processor. Vedi
[Panoramica sul logging](./overview.md) per la gestione del pretty-print del modulo
(tramite pino-pretty) e per come viene selezionato JSON rispetto a pretty.

## Anti-pattern {#anti-patterns}

- **Un processor che scarta i record quando basterebbe un taglio per livello.** Per sopprimere un
  intero livello, imposta `level` — Pino scarta i record sotto soglia prima
  di serializzare, risultando più economico rispetto all'esecuzione di un processor che restituisce `null`.
- **Lavoro pesante in `process()`.** Viene eseguito su ogni riga di log (dopo il
  filtro di livello). Mantienilo leggero; delega l'invio oneroso a un
  [transport](./transports.md), che viene eseguito fuori dall'hot path.
- **Usare l'oscuramento come unica protezione della privacy.** È una difesa in profondità.
  Non registrare segreti nei log fin dall'inizio.
- **Un processor per un campo costante.** Un valore statico va inserito in
  `base` o `setContext`; un valore legato allo scope appartiene a un logger figlio,
  non a una trasformazione globale.
