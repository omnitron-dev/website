---
sidebar_position: 6
id: "it/titan/identifiers"
slug: "/it/docs/titan/identifiers"
title: "Identificatori"
description: "Quale generatore di ID scegliere e perché quello predefinito è ordinato temporalmente."
locale: "it"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Identificatori {#identifiers}

`@omnitron-dev/titan/utils` include otto generatori di ID. Si differenziano per le garanzie
che offrono, e queste differenze contano soprattutto quando l'ID diventa una chiave di database.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — la scelta predefinita per le righe archiviate {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 conforme a RFC 9562: un timestamp in millisecondi a 48 bit, poi un contatore a 12 bit,
infine 74 bit di casualità. Ne derivano due proprietà, entrambe preziose.

**Si ordina per data di creazione come stringa.** `01a07bd1-66a7-7c7a-…` — la parte esadecimale
iniziale è il timestamp, quindi l'ordine lessicografico coincide con quello cronologico. Un B-tree
indicizzato su questo valore accoda i nuovi elementi su un lato anziché scrivere in pagine casuali,
il che fa la differenza tra una pagina foglia calda e un indice frammentato. Una chiave primaria
UUIDv4 rinuncia a questa località senza alcun vantaggio.

**È monotono all'interno di un processo.** All'interno dello stesso millisecondo, il contatore si
incrementa (4096 per ms). In caso di overflow del contatore, il timestamp avanza di un'unità invece
di ripetersi — quindi l'ordinamento rimane valido anche sotto un picco di richieste più veloce
del clock.

Misurato, non dedotto: 20 000 chiamate consecutive risultano già ordinate, senza
duplicati.

La casualità proviene da `node:crypto`, estratta da un pool di 640 byte ricaricato
ogni ~64 ID, così un picco di traffico paga una sola syscall anziché sessantaquattro.

`generateUuid()` è un alias per questa funzione. Preferisci il nome esplicito — `Uuid`
da solo suona come "v4" per la maggior parte delle persone, mentre la versione è proprio il punto fondamentale.

## Gli altri {#the-rest}

| Funzione                    | Formato                        | Uso                                                    |
| --------------------------- | ------------------------------ | ------------------------------------------------------ |
| `generateResolutionId()`    | `res_` + 32 hex (da un v7)     | una risoluzione DI — anch'essa ordinata nel tempo      |
| `generateConnectionId()`    | `conn_` + 16 hex               | una connessione di trasporto                           |
| `generateTraceId()`         | 32 hex                         | trace-id di W3C Trace Context                          |
| `generateSpanId()`          | 16 hex                         | span-id di W3C Trace Context                           |
| `generateLockValue()`       | 32 hex                         | il valore di fencing di un lock distribuito            |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | qualsiasi altra entità che richieda un tag leggibile   |

Le lunghezze di trace e span non sono una scelta stilistica: W3C Trace Context le fissa
a 16 e 8 byte, quindi un valore di qualsiasi altra lunghezza viene rifiutato da ogni consumer
dell'header.

`generateLockValue()` è casuale anziché ordinato nel tempo di proposito. Il valore di un lock
viene confrontato per uguaglianza al momento del rilascio — l'obiettivo è che nessuno possa
indovinarlo o ricostruirlo, e l'ordinamento sarebbe un invito a provarci.

## Come scegliere {#choosing}

Usa `generateUuidV7()` per tutto ciò che finisce in una tabella. Usa un ID esadecimale con prefisso
per elementi che vivono in memoria o in una riga di log, dove un essere umano che li legge
trae vantaggio dal vedere di che tipo di oggetto si tratta. Usa gli helper per trace e span
solo per il rispettivo protocollo.

Per ID URL-safe più corti di un UUID — un link di condivisione, un handle pubblico — consulta
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caratteri base36 contro i
36 di un UUID, senza trattini da sottoporre a escaping o da perdere con un doppio clic.

Ciò a cui rinunci è l'ordinamento, e vale la pena essere precisi sul perché. Un cuid
*incorpora* davvero un timestamp in base36 — ma dietro una lettera iniziale casuale, quindi
gli ID consecutivi non si ordinano cronologicamente. Misurato: 5 000 generati di fila risultano
non ordinati, mentre 20 000 UUIDv7 risultano già ordinati.

Rinunci anche al *formato*: una colonna `uuid` in Postgres e ogni strumento che
riconosce tale struttura.

Quindi: cuid dove l'ID viene letto o digitato da una persona, `generateUuidV7()` dove
funge da chiave.
