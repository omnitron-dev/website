---
sidebar_position: 7
id: "it/titan/netron/serialization"
slug: "/it/docs/titan/netron/serialization"
title: "Serializzazione"
description: "msgpack come formato wire — tipi, codec personalizzati, quando eseguirne l'override."
locale: "it"
canonicalId: "titan/netron/serialization"
canonicalSha256: "8a1be0aaffcf5975"
---

# Serializzazione {#serialization}

Netron codifica argomenti, risultati ed errori RPC con `@omnitron-dev/msgpack`.
I valori semplici utilizzano i formati wire di MessagePack. I tipi JavaScript e i riferimenti
ai servizi Netron utilizzano codici di estensione concordati da entrambi i peer. Titan e il client
browser Netron configurano gli stessi contratti wire per questi valori.
[MessagePack e compatibilità wire](../../utilities/msgpack.md#spec-compliance)

## Cosa gestisce nativamente il serializzatore {#what-the-serializer-handles-natively}

| Tipo                | Forma wire                              |
| ------------------- | --------------------------------------- |
| `null` | nil |
| `undefined` | estensione 0, contenente un byte zero |
| `boolean`           | true / false                            |
| `number`            | int (8/16/32/64) o float (32/64)        |
| `string`            | utf-8 con prefisso di lunghezza         |
| `Buffer` | bin (byte grezzi) |
| Oggetti semplici    | map                                     |
| Array               | array                                   |

Tutto il resto — `Date`, `BigInt`, `Map`, `Set`, classi personalizzate —
viene gestito tramite *tipi registrati* (vedi sotto).

## Tipi registrati inclusi in Titan {#registered-types-titan-ships}

Un tipo registrato ("di estensione") è un codice a singolo byte associato a una
callback `encode`/`decode`. I codici sono un singolo byte, `0..127`, e la
mappa di registrazione (`registerCommonTypesFor` in `packages/msgpack/src/index.ts`) suddivide
l'intervallo in questo modo:

- **`119..126`** — tipi della libreria standard / di runtime (le registrazioni
  dei tipi comuni).
- **`110..118`** — riservati (`TitanError` è registrato qui, al codice
  `110`, dal livello wire di Titan).
- **`100..109`** — cablaggio interno proxy/stream di Netron.
- **`1..99`** — liberi per i propri tipi personalizzati.

I tipi comuni registrati da
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Tipo    | Codice | Forma wire                                                            |
| ------- | ------ | --------------------------------------------------------------------- |
| `Long`  | `119`  | flag unsigned + intero a 64 bit (il pacchetto `long`)                 |
| `BigInt`| `120`  | codificato come stringa decimale                                      |
| `RegExp`| `121`  | `source` + `flags`                                                    |
| `Set`   | `123`  | prefisso dimensione + ogni valore                                     |
| `Map`   | `124`  | prefisso dimensione + ogni `key`, `value`                             |
| `Date`  | `125`  | millisecondi epoch come `UInt64` (non ISO)                            |
| `Error` | `126`  | id errore standard + `name` / `stack` / `message` + propri campi custom |

(`122` è riservato e inutilizzato.)

Il livello wire di Titan
(`packages/titan/src/netron/packet/serializer.ts`) registra il resto:

| Tipo              | Codice | Note                                               |
| ----------------- | ------ | -------------------------------------------------- |
| `TitanError`      | `110`  | `TitanError` strutturato, che preserva `name`, `code`, `details` e campi propri (prototipo base `TitanError` alla decodifica) |
| `Definition`      | `109`  | Metadati di definizione del servizio (interno)     |
| `Reference`       | `108`  | Riferimento al servizio (cablaggio proxy interno)  |
| `StreamReference` | `107`  | Handle dello stream (interno; vedi [Streaming](./streaming.md)) |

`TitanError` (codice `110`) è ciò che permette agli errori tipizzati di viaggiare intatti
attraverso il wire. Viene registrato **prima** dei tipi comuni
(`packages/titan/src/netron/packet/serializer.ts`) proprio affinché il suo gestore venga controllato prima del
gestore generico `Error` (`126`) — `TitanError` estende `Error`, quindi il
codec più specifico deve prevalere. Alla decodifica ricostruisce un `TitanError` base
che trasporta `name`, `code`, `message` originali, i campi di tracing, la catena `cause`
e i campi enumerabili propri della sottoclasse (`serviceId`, `requiredPermission`,
`retryAfter`, …) — i prototipi `instanceof` delle sottoclassi non vengono ripristinati oltre il
wire, quindi i destinatari devono discriminare tramite `e.code` (o `e.name`). Gli stack trace sono **omessi sul wire per impostazione predefinita**
(`includeStackTraces` in `packages/titan/src/netron/packet/serializer.ts`, policy di sicurezza T#38) per evitare di esporre
percorsi interni del server. Gli helper interni `getSerializerErrorOptions()` e
`setSerializerErrorOptions({ includeStackTraces: true })` esistono in
`netron/packet/serializer.ts` per diagnostica interna e non sono riesportati
da `@omnitron-dev/titan/netron` nella versione `v0.4.48`.

## Tipi personalizzati {#custom-types}

Per i tipi di dominio che desideri inviare come tali (preservando l'identità della classe
sul destinatario), registra un tipo sul `serializer` condiviso.
La firma è **posizionale**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` deve essere compreso in
`0..127`, altrimenti `register` lancia un `RangeError`; scegline uno nella
fascia utente **`1..99`**, poiché `100..126` sono riservati (vedi le tabelle
sopra). La callback `encode` è `(value, buf) => void` e la callback
`decode` restituisce il valore ricostruito. `buf` è
uno `SmartBuffer`: scrivi i campi con `serializer.encode(field, buf)` e
rileggili, nello **stesso ordine**, con `serializer.decode(buf)`
(oppure usa direttamente le primitive tipizzate del buffer, come fa il codec integrato
per `Date` con `writeUInt64BE`/`readUInt64BE`).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Entrambi i peer devono concordare sul codice di estensione e sull'ordine e la codifica dei
suoi campi. Ciascun peer può associare il codice al proprio costruttore. Se solo un lato lo registra,
o se i codici differiscono, il destinatario non può ricostruire il valore.

## Quando NON usare un codec personalizzato {#when-not-to-use-a-custom-codec}

- **Per dati in formato JSON.** Gli oggetti semplici e gli array si serializzano
  nativamente. Un codec personalizzato per `User` o `Order` aggiunge overhead
  senza cambiare la semantica.
- **Per tipi usati una sola volta.** I codec personalizzati sono infrastruttura. Se un solo
  metodo utilizza un tipo, invia semplicemente un oggetto semplice e ricostruiscilo
  dall'altro lato.
- **Quando i peer si aggiornano indipendentemente.** Un destinatario lancia un'eccezione su un codice
  di estensione sconosciuto. Introduci il lettore prima di inviare una nuova estensione.

## Limiti del payload {#payload-limits}

Il limite predefinito del pacchetto è **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` in `netron/packet/index.ts`), sovrascrivibile per
trasporto tramite l'opzione `maxPacketSize` (`maxPacketSize` in `netron/transport/types.ts`). Viene
verificato all'interno di `decodePacket` **prima** che venga eseguito il decoder msgpack
(`decodePacket` nello stesso file), in modo che un frame sovradimensionato non possa forzare una
allocazione scratch corrispondente e mandare in OOM l'host. Oltre il limite, la decodifica lancia un
`TitanError` con codice `PAYLOAD_TOO_LARGE` (HTTP 413). TCP inoltre
rifiuta sulla lunghezza *dichiarata* prima di leggere il body
(`TcpTransport`).

Ciascun trasporto ha anche il proprio limite di body/frame stratificato sopra: il
trasporto HTTP limita i body delle richieste (predefinito **10 MB**; `TransportOptions.maxRequestSize`
è tipizzato come `string` di dimensione leggibile dall'uomo come `'10mb'`, `'512kb'` o
`'1024b'` in `transport/types.ts`, sebbene `server.ts` analizzi anche byte numerici
a runtime), e WebSocket ha il proprio parametro numerico
`maxPayload` (`websocket/types.ts`). Non esiste alcuna opzione `maxPayloadBytes`.

Per trasferimenti più grandi (caricamenti di file, dati in blocco), usa:

- **Metodi in streaming** — emetti chunk invece di un unico grande array.
- **Trasferimento out-of-band** — passa un URL o una chiave di archiviazione tramite Netron;
  scarica/carica i byte tramite un percorso HTTP separato.

## Fedeltà dei tipi nel round-trip {#round-trip-type-fidelity}

I codec comuni codificano una `Date` come millisecondi epoch, un `BigInt` come cifre
decimali e una `Map` come conteggio delle coppie seguito da chiavi e valori codificati.
`undefined` ha una propria estensione. Un campo impostato su `undefined` rimane presente
dopo la decodifica ed è distinguibile da un campo mancante o da `null`.

Usa record semplici per i dati applicativi. Una classe personalizzata richiede un codec
registrato per ricreare un'istanza. Valori funzione e grafi ciclici non possono essere
trasferiti come record ordinari.

## Prestazioni {#performance}

Misura i costi di codifica e decodifica su richieste e risposte rappresentative.
Se una risposta contiene campi inutilizzati, proietta il risultato prima di codificarlo.
Per collezioni che superano il limite di pacchetto del trasporto, restituisci uno stream.
[Benchmark del pacchetto](../../utilities/msgpack.md#performance)

## Anti-pattern {#anti-patterns}

- **Inviare intere righe del DB.** Il fetch dal repository restituisce una riga con
  tutte le colonne; il client ne necessita tre. Proietta verso una struttura più piccola
  sul server.
- **ID stringa come `BigInt`.** La codifica msgpack di `BigInt` è una
  conversione in stringa in entrambe le direzioni. Se il valore rientra in un `Number`
  (entro `Number.isSafeInteger`), usa `number`; se è un ID DB a 64 bit, usa `string`.
- **Codificare errori come oggetti semplici.** Rimuove la struttura di `TitanError`, `code`
  e `name`. Lancia `TitanError` (o le sue sottoclassi) in modo che il codec preservi
  `name`, `code`, `details` e i campi enumerabili propri (discrimina tramite `e.code`
  o `e.name` sul lato ricevente).
