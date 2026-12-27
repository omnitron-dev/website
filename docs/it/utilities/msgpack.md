---
sidebar_position: 5
id: "it/utilities/msgpack"
slug: "/it/docs/utilities/msgpack"
title: "Codifica msgpack"
description: "Codifica valori RPC binari, registra tipi JavaScript e leggi frame MessagePack."
locale: "it"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron utilizza questo pacchetto per codificare argomenti e risultati RPC. Il serializzatore predefinito gestisce dati semplici e fornisce codec di estensione per valori JavaScript come `Date`, `Map`, `Set` e `BigInt`.

## Scelta del formato di trasmissione {#why-messagepack-not-json}

Usa MessagePack quando un peer si aspetta payload binari o quando entrambi i peer condividono i codec di estensione. JSON è pratico per configurazioni leggibili, log e client HTTP. Oltre i confini tra linguaggi diversi, concorda con l'altro endpoint la rappresentazione di date, interi e valori di estensione.

## Avvio rapido {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

Il serializzatore predefinito registra i tipi di estensione usati in questo esempio.

## Tipi nativi integrati {#built-in-native-types}

| Tipo | ID estensione | Note |
| ---- | ------------- | ---- |
| `Error` (incl. sottoclassi) | 126 | nome + stack + messaggio + proprietà proprie personalizzate |
| `Date` | 125 | epoch in ms uint64 |
| `Map<K, V>` | 124 | Le chiavi possono essere di qualsiasi tipo codificabile |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Sorgente + flag |
| `BigInt` | 120 | Precisione arbitraria (codificato come stringa) |
| `Long` | 119 | Interi a 64 bit tramite la libreria `long` |
| `Buffer` | formato bin | Input binario per il codificatore. Il decodificatore legge i byte codificati anche da una vista `Uint8Array`. |

Registrati da `registerCommonTypesFor()` sul `serializer` predefinito al momento dell'importazione, quindi `encode`/`decode` li gestiscono fin da subito.

## Estensioni personalizzate {#custom-extensions}

Registra il tuo tipo su un `Serializer` con un ID univoco. I tipi utente usano **1–99** (100–109 sono riservati a Netron, 110–118 ai tipi interni, 119–126 ai tipi integrati visti sopra; l'intervallo valido è 0–127). La callback `encode` **scrive nel buffer fornito**; `decode` legge da esso:

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

Un `new Serializer()` vuoto non ha codec registrati — chiama `registerCommonTypesFor` se ti servono anche i tipi nativi. Il ricevente necessita della stessa registrazione per decodificare correttamente il tipo.

## Lettura di un messaggio {#safe-decoding--trydecode}

`tryDecode` legge il primo valore. Restituisce `null` in caso di input incompleto o di errore di decodifica. Usa `decode` quando ti serve l'errore per un frame completo. Il chiamante mantiene la proprietà del buffer di input tra una chiamata e l'altra.

Su `main`, `bytesConsumed` è la lunghezza del primo valore codificato. Un chiamante può conservare i byte rimanenti per la lettura successiva. Questo esempio usa due messaggi completi in modo che il confine sia visibile.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

Con la versione npm `0.4.12`, passa a `tryDecode` un frame completo alla volta. Quella versione segnala la lunghezza del buffer fornito. Su `main` gli helper di livello superiore rispettano anche l'offset di lettura corrente di un `SmartBuffer`. Usa `serializer.decode(cursor)` per far avanzare il cursore durante la lettura.

## Misurazione delle prestazioni {#performance}

Esegui benchmark sul payload e sul runtime che distribuisci in produzione. Una richiesta RPC breve, una collezione grande e un'estensione registrata esercitano percorsi diversi. Il pacchetto confronta separatamente codifica e decodifica. Da un checkout compilato di Omni esegui

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Le misurazioni di decodifica su `main` utilizzano input pre-codificato. Annota la versione di Node, il carico di lavoro e la dimensione dell'output quando confronti due revisioni.

## Round-trip degli errori {#error-round-trips}

Gli oggetti `Error` (e le relative sottoclassi standard) vengono codificati dal gestore integrato del tipo di estensione 126 — `name`, `message`, `stack` e qualsiasi campo **proprio** personalizzato vengono tutti preservati:

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

La stringa dello stack lato server viene preservata — utile per il debug distribuito. Nota che il costruttore viene confrontato con una piccola tabella di classi di errore **integrate** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); una classe personalizzata `class FooError extends Error` conserva i propri dati e `.name` nel round-trip, ma viene decodificata come un normale `Error`, non come `FooError`. Non esiste alcun metodo `registerError` su `Serializer`.

## SmartBuffer {#smartbuffer}

Costruttore di buffer interno a crescita automatica, esportato dal sottopercorso `./smart-buffer`:

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

Fornisce metodi tipizzati `writeXxx` / `readXxx` (UInt8/Int8, 16/32 bit BE, 64 bit BE tramite `long`, float/double) oltre a `toBuffer()`, `getRemainingBuffer()` e i costruttori statici `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Cresce automaticamente; non è necessario alcun dimensionamento preventivo.

## Superficie API {#api-surface}

| Esportazione | Utilizzo |
| --- | --- |
| `encode(value)` | Codifica un valore con il serializzatore predefinito condiviso. |
| `decode(bytes)` | Legge un valore o solleva un errore di decodifica. |
| `tryDecode(bytes)` | Legge un valore e la lunghezza consumata, oppure restituisce `null`. Vedi [Lettura di un messaggio](#safe-decoding--trydecode) per il framing specifico della release. |
| `serializer` | Accede al serializzatore condiviso e alle sue estensioni registrate. |
| `Serializer` | Crea un registro di codec indipendente con questa esportazione con nome. |
| `registerCommonTypesFor(instance)` | Registra le estensioni JavaScript comuni del pacchetto su un'istanza. |
| `SmartBuffer` | Costruisce o legge sequenze di byte. Importa da `@omnitron-dev/msgpack/smart-buffer`. |

## Dove viene utilizzato {#where-its-used-in-the-stack}

Il serializzatore di pacchetti Netron di Titan e il client browser Netron configurano ciascuno un `Serializer` con i codec condivisi dai rispettivi peer. Il livello pacchetti definisce inoltre i riferimenti ai servizi e gli errori tipizzati. [Serializzazione Netron](../titan/netron/serialization.md)

## Compatibilità di trasmissione {#spec-compliance}

Gli oggetti semplici codificano le proprie chiavi stringa enumerabili. Su `main`, fino a 15 coppie usano `fixmap`, da 16 a 65.535 usano `map16` e gli oggetti più grandi usano `map32`. I test bidirezionali coprono 65.535, 65.536 e 70.000 coppie con `@msgpack/msgpack`. Ogni peer Omnitron che invia o riceve una mappa con più di 65.535 coppie necessita della correzione presente su `main`. [Formati map di MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Una `Map` JavaScript utilizza l'estensione 124 e preserva i tipi delle proprie chiavi. I peer che usano un'altra implementazione necessitano di codec corrispondenti per i valori di estensione di Omnitron.

## Quando usarlo rispetto a JSON {#when-to-use-vs-json}

| Usa MessagePack | Usa JSON |
| --------------- | -------- |
| RPC in cui i tipi devono essere preservati nel round-trip | API HTTP di cui effettuare il debug nel browser |
| Archiviazione in cui la dimensione è importante | File di configurazione |
| Payload ricchi di dati binari | Log leggibili |
| Struttura preservata tra linguaggi diversi | Standard web (REST, GraphQL) |

Per Omnitron stesso: MessagePack per il trasporto in rete, JSON per la configurazione e il livello di ispezione umana.

## Vedi anche {#see-also}

- [Trasporti Netron](../frontend/netron/transports.md) — utilizza questo formato come predefinito per la trasmissione
- [common](./common.md) — utility correlata
- [eventemitter](./eventemitter.md) — utilizzato insieme in titan-events
