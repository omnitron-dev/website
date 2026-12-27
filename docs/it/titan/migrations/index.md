---
sidebar_position: 1
id: "it/titan/migrations/index"
slug: "/it/docs/titan/migrations"
title: "Guide alla migrazione"
description: "Sposta un servizio esistente su Titan — un aspetto alla volta."
locale: "it"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Guide alla migrazione {#migration-guides}

Provieni da un altro framework o da uno stack Node personalizzato? Queste
guide illustrano i punti di partenza più comuni e mostrano come appare
l'equivalente in Titan.

Il consiglio valido per tutte è: **migra un aspetto alla volta**. Non
cercare di convertire l'intera codebase a Titan in un'unica PR. Inizia
da uno di questi punti:

- Un nuovo modulo di funzionalità — scrivilo in stile Titan; tutto il resto
  rimane dov'è.
- Un singolo aspetto esistente (autenticazione, metriche, scheduling) —
  sostituisci solo quello, lasciando intatta la logica di business.
- Il livello di bootstrap — sposta l'entry point dell'applicazione in
  `Application.create` di Titan; mantieni i servizi esistenti come
  provider `@Injectable`.

## Guide {#guides}

| Origine                                           | Cosa mantieni, cosa sostituisci                                |
| ------------------------------------------------- | -------------------------------------------------------------- |
| [Da NestJS](./from-nestjs.md)                     | La maggior parte dei concetti ha una corrispondenza 1:1; le differenze riguardano i nomi dei decorator, `Netron` per RPC e il ciclo di vita |
| [Da Express / Fastify puro](./from-express.md)    | Aggiungi struttura: sistema di moduli, container DI, ciclo di vita, RPC tipizzate |
| [Da prom-client](./from-prom-client.md)           | Sostituisci solo il livello delle metriche — mantieni tutto il resto |

## Pattern comuni indipendentemente dall'origine {#common-patterns-regardless-of-source}

### Strangler fig — modulo per modulo {#strangler-fig--module-by-module}

La strategia di migrazione più sicura è il pattern **strangler fig**:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

A ogni checkpoint, l'app si avvia, i test passano e la produzione resta attiva.

### Bridging in fase di avvio {#boot-time-bridging}

Se la tua applicazione legacy ha un proprio bootstrap, incapsulala con
`Application.create({ providers: [...] })` di Titan:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Il codice legacy continua a funzionare; i nuovi moduli Titan possono usare
`@Inject` al suo interno; puoi migrare con i tuoi tempi.

### Ponti bidirezionali {#two-way-bridges}

Un servizio Titan può chiamare una funzione legacy; una funzione legacy può
chiamare un servizio Titan tramite il container. Usalo per migrare in modo
incrementale senza duplicare la logica.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Test durante la migrazione {#testing-during-migration}

Esegui il nuovo codice sotto gli stessi test di integrazione del codice
legacy. Se riesci a sostituire le implementazioni nella DI, puoi:

1. Eseguire i test sull'implementazione legacy — verdi.
2. Cambiare il binding DI sull'implementazione Titan — rieseguire i
   test — verdi.
3. Eliminare il codice legacy.

In questo modo individui immediatamente eventuali divergenze comportamentali.

## Vedi anche {#see-also}

- [Best practice / Strutturazione dei servizi](../best-practices/structuring-services.md) — dove si collocano i servizi in stile Titan
- [Sistema di moduli / Definizione dei moduli](../modules-system/defining-modules.md) — la nuova unità di composizione
- [Testing](../testing/overview.md) — come verificare la migrazione
