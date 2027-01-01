---
sidebar_position: 6
id: "it/titan/identifiers"
slug: "/it/docs/titan/identifiers"
title: "Identificatori"
description: "Quale generatore di ID scegliere e perché quello predefinito è ordinato per tempo."
locale: "it"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Identificatori {#identifiers}

`@omnitron-dev/titan/utils` mette a disposizione otto generatori di ID. Differiscono per le garanzie che offrono, e queste differenze contano soprattutto quando l'ID diventa una chiave di database.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — il valore predefinito per le righe salvate {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 conforme a RFC 9562: un timestamp in millisecondi a 48 bit, 4 bit di versione, un contatore a 12 bit, 2 bit di variante e 62 bit di casualità (128 bit in totale). Ne derivano due proprietà, entrambe preziose.

**È ordinato per tempo di creazione come stringa.** `01a07bd1-66a7-7c7a-…` — le prime cifre esadecimali rappresentano il timestamp, quindi l'ordine lessicografico coincide con quello cronologico. Un B-tree indicizzato su questo valore accoda i nuovi elementi su un unico lato anziché scrivere in pagine casuali: è la differenza tra una pagina foglia calda e un indice frammentato. Una chiave primaria UUIDv4 rinuncia a questa località senza alcun vantaggio.

**È monotonico all'interno di un processo.** Nello stesso millisecondo, il contatore si incrementa (4096 valori per ms). In caso di overflow del contatore, il timestamp avanza di un'unità invece di ripetersi: l'ordinamento regge anche sotto un burst più veloce del clock.

Misurato, non dedotto: 20 000 chiamate consecutive risultano già ordinate, senza duplicati.

La casualità proviene da `node:crypto`, prelevata da un pool di 640 byte ricaricato ogni ~64 ID: in un burst si paga una sola syscall invece di sessantaquattro.

`generateUuid()` è un alias di questa funzione. Preferisci il nome esplicito: per la maggior parte delle persone `Uuid` da solo significa «v4», mentre qui la versione è il punto centrale.

## Gli altri generatori {#the-rest}

| Funzione                     | Formato                        | Utilizzo                                                 |
| ---------------------------- | ------------------------------ | -------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (da un v7)     | una risoluzione DI — anch'esso ordinato per tempo        |
| `generateConnectionId()`     | `conn_` + 16 hex               | una connessione di trasporto                             |
| `generateTraceId()`          | 32 hex                         | trace-id W3C Trace Context                               |
| `generateSpanId()`           | 16 hex                         | span-id W3C Trace Context                                |
| `generateLockValue()`        | 32 hex                         | il valore di fencing di un lock distribuito              |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex           | qualsiasi altro elemento che richieda un tag leggibile   |

Le lunghezze di trace e span non sono una scelta stilistica: W3C Trace Context le fissa rispettivamente a 16 e 8 byte, quindi qualsiasi valore di lunghezza diversa viene rifiutato da ogni consumer dell'header.

`generateLockValue()` è intenzionalmente casuale anziché ordinato per tempo. Al momento del rilascio, il valore del lock viene confrontato per uguaglianza: lo scopo è che nessuno possa indovinarlo o ricostruirlo, e l'ordinamento sarebbe un invito a provarci.

## Come scegliere {#choosing}

Usa `generateUuidV7()` per tutto ciò che finisce in una tabella. Usa un ID esadecimale con prefisso per gli elementi che vivono in memoria o in una riga di log, dove poter riconoscere a colpo d'occhio di che entità si tratta aiuta chi legge. Usa gli helper per trace e span esclusivamente per il relativo protocollo.

Per ID URL-safe più brevi di un UUID — un link di condivisione, un handle pubblico — consulta [`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caratteri in base36 contro i 36 di un UUID, senza trattini da sottoporre a escape o che si perdono con un doppio clic.

Ciò a cui si rinuncia è l'ordinamento, ed è bene essere precisi sul perché. Un cuid incorpora *effettivamente* un timestamp in base36, ma preceduto da una lettera iniziale casuale, quindi gli ID consecutivi non risultano ordinati cronologicamente. Misurato: 5 000 ID consecutivi risultano non ordinati, mentre 20 000 UUIDv7 risultano già ordinati.

Si rinuncia anche al *formato*: una colonna `uuid` in Postgres e tutti gli strumenti che riconoscono tale struttura.

In sintesi: cuid quando l'ID viene letto o digitato da una persona, `generateUuidV7()` quando è una chiave.
