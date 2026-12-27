---
sidebar_position: 1
id: "it/utilities/index"
slug: "/it/docs/utilities"
title: "Panoramica"
description: "Scegli un'utilità per promise, ID, eventi, dati binari o una knowledge base ricercabile."
locale: "it"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Utilità {#utilities}

Questi pacchetti possono essere installati singolarmente e condividono la versione di rilascio di Omnitron. Scegli quello più adatto alla tua applicazione.

| Attività | Pacchetto | Cosa offre |
| --- | --- | --- |
| Coordinare lavoro asincrono | [Common](./common.md) | Helper per promise, concorrenza limitata, predicati di tipo e strutture dati |
| Generare un identificatore sicuro per URL | [Cuid](./cuid.md) | ID stringa resistenti alle collisioni |
| Inviare un evento all'interno di un processo | [EventEmitter](./eventemitter.md) | Listener con modalità parallela, seriale e di riduzione |
| Codificare un valore per l'archiviazione o il trasporto | [MessagePack](./msgpack.md) | Serializzazione binaria con estensioni registrate per tipi aggiuntivi |
| Indicizzare una codebase per la ricerca | [KB](./kb.md) | Estrazione dei sorgenti, indicizzazione e query |

## Dove vengono utilizzate {#where-theyre-used}

Titan Events utilizza EventEmitter per il proprio event bus. Il serializzatore di pacchetti di Netron utilizza MessagePack per l'RPC binario. La CLI di Omnitron espone la ricerca e l'indicizzazione KB agli agenti tramite `omnitron kb mcp`.

## Utilizzo autonomo {#standalone-use}

Per serializzare e deserializzare un valore in un progetto Node.js, installa il codec e importa le sue due operazioni.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

Il gestore dei pacchetti installa le dipendenze di runtime del codec, incluso Common. L'[indice dei pacchetti](../reference/packages.md) elenca gli altri pacchetti della piattaforma e i relativi ruoli.
