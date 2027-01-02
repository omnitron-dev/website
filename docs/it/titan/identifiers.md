---
sidebar_position: 6
id: "it/titan/identifiers"
slug: "/it/docs/titan/identifiers"
title: "Identificatori"
description: "Quale generatore di ID scegliere e perché quello predefinito è ordinato temporalmente."
locale: "it"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Identificatori {#identifiers}

`@omnitron-dev/titan/utils` offre otto generatori di ID. Si distinguono per ciò che
garantiscono, e le differenze contano soprattutto quando l'ID diventa una chiave di database.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — il valore predefinito per le righe salvate {#generateuuidv7--the-default-for-stored-rows}

È un UUIDv7 secondo RFC 9562: un timestamp in millisecondi a 48 bit, una versione a 4 bit, un
contatore a 12 bit, una variante a 2 bit e 62 bit di casualità (128 bit in totale). Ne derivano due
proprietà, ed entrambe sono preziose.

**Si ordina per data di creazione come stringa.** `01a07bd1-66a7-7c7a-…` — la parte esadecimale
iniziale è il timestamp, quindi l'ordine lessicografico coincide con l'ordine cronologico. Un B-tree indicizzato
su questo valore accoda i nuovi elementi su un lato anziché scrivere in pagine casuali: è la
differenza tra una pagina foglia calda e un indice frammentato. Una chiave primaria UUIDv4
rinuncia a questa località senza alcun vantaggio.

**È monotono all'interno di un processo.** Nello stesso millisecondo, il contatore si incrementa
(4096 per ms). In caso di overflow del contatore, il timestamp avanza di un'unità invece di
ripetersi: così l'ordinamento regge anche durante un picco più veloce dell'orologio di sistema.

Misurato, non dedotto: 20 000 chiamate consecutive producono risultati già ordinati, senza
duplicati.

La casualità proviene da `node:crypto`, prelevata da un pool di 640 byte ricaricato
ogni ~64 ID, così un burst paga una sola syscall anziché sessantaquattro.

`generateUuid()` è un alias di questa funzione. Preferisci il nome esplicito: per la maggior parte
degli sviluppatori `Uuid` da solo suona come «v4», mentre qui la versione è proprio il punto centrale.

## Gli altri {#the-rest}

| Funzione                     | Formato                 | Utilizzo                                                 |
| ---------------------------- | ----------------------- | -------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (da v7) | una risoluzione DI — ordinata anch'essa temporalmente    |
| `generateConnectionId()`     | `conn_` + 16 hex        | una connessione di trasporto                             |
| `generateTraceId()`          | 32 hex                  | trace-id per W3C Trace Context                           |
| `generateSpanId()`           | 16 hex                  | span-id per W3C Trace Context                            |
| `generateLockValue()`        | 32 hex                  | il valore di fencing di un lock distribuito              |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex    | qualsiasi altro elemento che richieda un tag leggibile   |

Le lunghezze di trace e span non sono una scelta stilistica: W3C Trace Context le fissa
a 16 e 8 byte, quindi un valore di qualsiasi altra lunghezza viene rifiutato da ogni consumer
dell'header.

`generateLockValue()` è volutamente casuale anziché ordinato temporalmente. Il valore di un lock
viene confrontato per uguaglianza al momento del rilascio: lo scopo è che nessuno possa
indovinarlo o ricostruirlo, e l'ordinamento sarebbe un invito a provarci.

## Come scegliere {#choosing}

Usa `generateUuidV7()` per tutto ciò che finisce in una tabella. Usa un ID esadecimale con prefisso
per ciò che vive in memoria o in una riga di log, dove chi legge
trae vantaggio dal riconoscere di che tipo di entità si tratti. Usa gli helper per trace e span
solo per il rispettivo protocollo.

Per ID adatti agli URL e più corti di un UUID — un link di condivisione, un handle pubblico — consulta
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caratteri in base36 contro i
36 di un UUID, senza trattini da sottoporre a escaping o da perdere con un doppio clic.

Ciò a cui rinunci è l'ordinamento, ed è bene essere precisi sul perché. `cuid()`
passa `Date.now()` (insieme a un salt, un contatore e al fingerprint dell'host) in
SHA3-512 ed emette una lettera iniziale casuale seguita da una porzione in base36 di quel
digest hash: nessuna sottostringa del timestamp è incorporata nell'ID, quindi gli ID consecutivi
non si ordinano cronologicamente. Misurato: 5 000 generati di fila escono
non ordinati, mentre 20 000 UUIDv7 escono già ordinati.

Rinunci anche al *formato*: una colonna `uuid` in Postgres e ogni strumento che
ne riconosce la struttura.

In sintesi: cuid dove l'ID viene letto o digitato da una persona, `generateUuidV7()` dove
è una chiave.
