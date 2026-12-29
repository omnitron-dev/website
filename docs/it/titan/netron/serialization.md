---
sidebar_position: 7
id: "it/titan/netron/serialization"
slug: "/it/docs/titan/netron/serialization"
title: "Serializzazione"
description: "msgpack come formato wire — tipi, codec personalizzati, quando sovrascriverli."
locale: "it"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# Serializzazione {#serialization}

Netron codifica argomenti, risultati ed errori RPC con `@omnitron-dev/msgpack`.
I valori semplici usano i formati wire MessagePack. I tipi JavaScript e i riferimenti
ai servizi Netron usano codici di estensione concordati da entrambi i peer. Titan e il
client browser di Netron configurano gli stessi contratti wire per questi valori.
[MessagePack e compatibilità wire](../../utilities/msgpack.md#spec-compliance)

## Cosa gestisce nativamente il serializzatore {#what-the-serializer-handles-natively}

| Tipo                | Formato wire                               |
| ------------------- | ------------------------------------------ |
| `null` | nil |
| `undefined` | estensione 0, contenente un byte zero |
| `boolean`           | true / false                               |
| `number`            | int (8/16/32/64) o float (32/64)           |
| `string`            | utf-8 con prefisso di lunghezza            |
| `Buffer` | bin (byte grezzi) |
| Oggetti semplici    | map                                        |
| Array               | array                                      |

Tutto il resto — `Date`, `BigInt`, `Map`, `Set`, classi personalizzate —
viene gestito tramite *tipi registrati* (di seguito).

## Tipi registrati inclusi in Titan {#registered-types-titan-ships}

Un tipo registrato ("estensione") è un codice a singolo byte abbinato a una
callback `encode`/`decode`. I codici occupano un singolo byte, `0..127`, e la
mappa di registrazione (`registerCommonTypesFor` in `packages/msgpack/src/index.ts`) suddivide
l'intervallo in questo modo:

- **`119..126`** — tipi della libreria standard / runtime (le registrazioni
  dei tipi comuni).
- **`110..118`** — riservato (`TitanError` è registrato qui, a
  `110`, dal layer wire di Titan).
- **`100..109`** — wiring interno dei proxy e degli stream di Netron.
- **`1..99`** — libero per i propri tipi personalizzati.

I tipi comuni registrati da
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Tipo    | Codice | Formato wire                                                            |
| ------- | ------ | ----------------------------------------------------------------------- |
| `Long`  | `119`  | flag unsigned + int a 64 bit (il pacchetto `long`)                      |
| `BigInt`| `120`  | codificato come stringa decimale                                        |
| `RegExp`| `121`  | `source` + `flags`                                                      |
| `Set`   | `123`  | prefisso di dimensione + ciascun valore                                 |
| `Map`   | `124`  | prefisso di dimensione + ciascuna coppia `key`, `value`                 |
| `Date`  | `125`  | millisecondi epoch come `UInt64` (non ISO)                              |
| `Error` | `126`  | id std-error + `name` / `stack` / `message` + campi propri personalizzati |

(`122` è riservato e inutilizzato.)

Il layer wire di Titan
(`packages/titan/src/netron/packet/serializer.ts`) registra i rimanenti:

| Tipo              | Codice | Note                                                            |
| ----------------- | ------ | --------------------------------------------------------------- |
| `TitanError`      | `110`  | Errore strutturato completo, preserva classe + codice           |
| `Definition`      | `109`  | Metadati di definizione del servizio (interno)                  |
| `Reference`       | `108`  | Riferimento al servizio (wiring proxy interno)                  |
| `StreamReference` | `107`  | Handle dello stream (interno; vedi [Streaming](./streaming.md)) |

`TitanError` (codice `110`) è ciò che permette agli errori tipizzati di attraversare il
wire intatti. Viene registrato **prima** dei tipi comuni
(`packages/titan/src/netron/packet/serializer.ts`) proprio affinché il suo handler venga controllato prima
dell'handler generico `Error` (`126`) — `TitanError` estende `Error`, quindi deve
prevalere il codec più specifico. In fase di decodifica ricostruisce l'errore
corrispondente con il relativo `code`, `message`, i campi di tracing, la catena `cause` ed
eventuali campi specifici della sottoclasse (`serviceId`, `requiredPermission`,
`retryAfter`, …). Gli stack trace sono **omessi sul wire per impostazione predefinita**
(`includeStackTraces` in `packages/titan/src/netron/packet/serializer.ts`, policy di sicurezza T#38) per evitare di esporre
percorsi interni del server; gli strumenti di sviluppo possono ispezionarli o abilitarli tramite
`getSerializerErrorOptions()` e
`setSerializerErrorOptions({ includeStackTraces: true })`.

## Tipi personalizzati {#custom-types}

Per i tipi di dominio che desideri inviare come tali (preservando l'identità della
classe sul ricevente), registra un tipo sul `serializer` condiviso.
La firma è **posizionale**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` deve essere compreso tra
`0..127`, altrimenti `register` lancia un `RangeError`; scegline uno nella
fascia utente **`1..99`**, poiché `100..126` sono riservati (vedi le tabelle
sopra). La callback `encode` è `(value, buf) => void` e la callback
`decode` restituisce il valore ricostruito. `buf` è
un `SmartBuffer`: scrivi i campi con `serializer.encode(field, buf)` e
rileggili, nello **stesso ordine**, con `serializer.decode(buf)`
(oppure usa direttamente le primitive tipizzate del buffer, come fa il codec
integrato `Date` con `writeUInt64BE`/`readUInt64BE`).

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

Entrambi i peer devono concordare sul codice di estensione, nonché sull'ordine e sulla codifica
dei relativi campi. Ciascun peer può associare il codice al proprio costruttore. Se lo registra solo un lato,
o se i codici differiscono, il ricevente non può ricostruire il valore.

## Quando NON usare un codec personalizzato {#when-not-to-use-a-custom-codec}

- **Per dati in formato JSON.** Oggetti semplici e array vengono serializzati
  nativamente. Un codec personalizzato per `User` o `Order` aggiunge overhead
  senza cambiare la semantica.
- **Per tipi usati una sola volta.** I codec personalizzati sono infrastruttura. Se solo
  un metodo usa un tipo, invia semplicemente un oggetto semplice e ricostruiscilo
  dall'altra parte.
- **Quando i peer si aggiornano in modo indipendente.** Un ricevente lancia un errore su un codice
  di estensione sconosciuto. Introduci il lettore prima di inviare una nuova estensione.

## Limiti del payload {#payload-limits}

Il limite predefinito dei pacchetti è **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` in `netron/packet/index.ts`), sovrascrivibile per
trasporto tramite l'opzione `maxPacketSize` (`maxPacketSize` in `netron/transport/types.ts`). Viene
verificato all'interno di `decodePacket` **prima** che venga eseguito il decoder msgpack
(`decodePacket` nello stesso file), in modo che un frame troppo grande non possa forzare
un'allocazione temporanea equivalente e mandare in OOM l'host. Oltre il limite, la decodifica lancia un
`TitanError` con codice `PAYLOAD_TOO_LARGE` (HTTP 413). TCP inoltre
rifiuta in base alla lunghezza *dichiarata* prima di leggere il body
(`TcpTransport`).

Ciascun trasporto ha anche un proprio limite per body/frame sovrapposto a questo: il
trasporto HTTP limita i body delle richieste (predefinito **10 MB**; l'opzione pubblica
`maxRequestSize` accetta sia un `number` in byte sia una stringa leggibile come
`'10mb'` — `transport/types.ts`), mentre WebSocket ha il proprio parametro numerico
`maxPayload` (`websocket/types.ts`). Non esiste alcuna opzione
`maxPayloadBytes`.

Per trasferimenti più grandi (caricamento di file, dati massivi), usa:

- **Metodi in streaming** — producono chunk tramite `yield` invece di un unico grande array.
- **Trasferimento out-of-band** — passa un URL o una chiave di storage su Netron;
  scarica/carica i byte tramite un percorso HTTP separato.

## Fedeltà dei tipi nel round-trip {#round-trip-type-fidelity}

I codec comuni codificano un `Date` come millisecondi epoch, un `BigInt` come cifre
decimali e una `Map` come conteggio delle coppie seguito da chiavi e valori codificati.
`undefined` ha una propria estensione. Un campo impostato su `undefined` rimane presente
dopo la decodifica ed è distinguibile da un campo mancante o da `null`.

Usa record semplici per i dati applicativi. Una classe personalizzata richiede un codec
registrato per ricreare un'istanza. I valori di funzione e i grafi ciclici non possono essere
trasferiti come record ordinari.

## Prestazioni {#performance}

Misura i costi di codifica e decodifica su richieste e risposte rappresentative.
Se una risposta contiene campi inutilizzati, proietta il risultato prima di codificarlo.
Per collezioni che superano il limite dei pacchetti del trasporto, restituisci uno stream.
[Benchmark del pacchetto](../../utilities/msgpack.md#performance)

## Anti-pattern {#anti-patterns}

- **Inviare intere righe del DB.** Il fetch del repository restituisce una riga con
  tutte le colonne; al client ne servono tre. Proietta su una struttura più
  compatta sul server.
- **ID stringa come `BigInt`.** La codifica `BigInt` di msgpack è una
  conversione in stringa in entrambe le direzioni. Se il valore rientra in un `Number`
  (entro `Number.isSafeInteger`), usa `number`; se è un ID DB a 64 bit, usa `string`.
- **Codificare gli errori come oggetti semplici.** Rimuove l'identità della classe. Usa
  sottoclassi di `TitanError`; il codec del framework le preserva.
