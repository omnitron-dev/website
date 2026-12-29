---
sidebar_position: 5
id: "it/utilities/msgpack"
slug: "/it/docs/utilities/msgpack"
title: "Pacchetto msgpack"
description: "Codifica valori RPC binari, registra tipi JavaScript e leggi frame MessagePack."
locale: "it"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron utilizza questo pacchetto per codificare gli argomenti e i risultati RPC. Il serializzatore predefinito gestisce i dati semplici e fornisce codec di estensione per valori JavaScript come `Date`, `Map`, `Set` e `BigInt`.

## Scegliere un formato di trasmissione {#why-messagepack-not-json}

Usa MessagePack quando un peer si aspetta payload binari oppure quando entrambi i peer condividono i codec di estensione. JSON è comodo per configurazioni leggibili, log e client HTTP. Oltre i confini tra linguaggi diversi, concorda con l'altro endpoint la rappresentazione di date, interi e valori di estensione.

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

Il serializzatore predefinito registra i tipi di estensione utilizzati in questo esempio.

## Tipi nativi integrati {#built-in-native-types}

| Tipo | ID est. | Note |
| ---- | ------ | ----- |
| `Error` (incl. sottoclassi) | 126 | nome + stack + messaggio + proprietà proprie personalizzate |
| `Date` | 125 | epoch uint64 in ms |
| `Map<K, V>` | 124 | Le chiavi possono essere qualsiasi tipo codificabile |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Sorgente + flag |
| `BigInt` | 120 | Precisione arbitraria (codificata come stringa) |
| `Long` | 119 | Interi a 64 bit tramite la libreria `long` |
| `Buffer` | formato bin | Input binario per il codificatore. Il decodificatore legge anche i byte codificati da una vista `Uint8Array`. |

Registrati da `registerCommonTypesFor()` sul `serializer` predefinito al momento dell'importazione, in modo che `encode`/`decode` li gestiscano automaticamente.

## Estensioni personalizzate {#custom-extensions}

Registra il tuo tipo su un `Serializer` con un ID univoco. I tipi utente utilizzano l'intervallo **1–99** (100–109 sono riservati a Netron, 110–118 ai tipi interni, 119–126 ai tipi integrati visti sopra; l'intervallo valido è 0–127). La callback `encode` **scrive nel buffer fornito**; `decode` legge da esso:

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

Un'istanza `new Serializer()` semplice parte vuota: chiama `registerCommonTypesFor` se hai bisogno anche dei tipi nativi. Per i valori che richiedono una verifica tramite predicato personalizzato invece di un costruttore di classe, usa `serializer.registerEncoder(id, check, encode)` abbinato a `serializer.registerDecoder(id, decode)`. Il ricevente necessita della stessa registrazione per decodificare correttamente il tipo.

## Lettura di un messaggio {#safe-decoding--trydecode}

`tryDecode` legge il primo valore e restituisce `{ value, bytesConsumed }` dove `bytesConsumed` è la lunghezza esatta in byte di quel valore codificato. Restituisce `null` in caso di input incompleto o errore di decodifica. Usa `decode` quando hai bisogno dell'errore sollevato per un frame completo. Il chiamante mantiene la proprietà del buffer di input tra una chiamata e l'altra e può estrarre i byte rimanenti con `subarray(message.bytesConsumed)`. Questo esempio utilizza due messaggi completi in modo che il confine sia visibile.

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

Gli helper di primo livello `decode` e `tryDecode` rispettano anche l'offset di lettura corrente di uno `SmartBuffer`. Usa `serializer.decode(cursor)` quando desideri far avanzare sul posto il cursore dello `SmartBuffer` durante la lettura.

## Misurazione delle prestazioni {#performance}

Esegui il benchmark sul payload e sul runtime che distribuisci in produzione. Una richiesta RPC breve, una collezione di grandi dimensioni e un'estensione registrata esercitano percorsi diversi. Il pacchetto confronta codifica e decodifica separatamente. Da un checkout Omni compilato esegui

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Le misurazioni di decodifica utilizzano input pre-codificati. Annota la versione di Node, il carico di lavoro e la dimensione dell'output quando confronti due revisioni.

## Round-trip degli errori {#error-round-trips}

`Error` (e le sue sottoclassi standard) vengono codificati dal gestore integrato per il tipo di estensione 126: `name`, `message`, `stack` e qualsiasi campo **proprio** personalizzato vengono tutti preservati:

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

La stringa dello stack lato server viene preservata, il che è utile per il debug distribuito. Nota che il costruttore viene confrontato con una piccola tabella di classi di errore **integrate** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); una classe personalizzata `class FooError extends Error` mantiene i propri dati e `.name` nel round-trip, ma viene decodificata come un normale `Error`, non come `FooError`. Non esiste un metodo `registerError` su `Serializer`.

## SmartBuffer {#smartbuffer}

Builder di buffer interno a crescita automatica, esportato dal sottopercorso `./smart-buffer`:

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

Fornisce metodi tipizzati `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bit BE, 64-bit BE tramite `long`, float/double), helper per cursore/buffer (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()` e i costruttori statici `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Cresce automaticamente; non è necessario alcun dimensionamento preventivo.

## Superficie API {#api-surface}

| Export | Utilizzo |
| --- | --- |
| `encode(value)` | Codifica un valore con il serializzatore predefinito condiviso. |
| `decode(bytes)` | Legge un valore oppure solleva un errore di decodifica. |
| `tryDecode(bytes)` | Legge un valore e il suo `bytesConsumed` esatto, oppure restituisce `null`. Vedi [Lettura di un messaggio](#safe-decoding--trydecode). |
| `serializer` | Accede al serializzatore condiviso e alle relative estensioni registrate. |
| `Serializer` | Crea un registro di codec indipendente con questo export con nome. |
| `registerCommonTypesFor(instance)` | Registra su un'istanza le estensioni JavaScript comuni del pacchetto. |
| `SmartBuffer` | Costruisce o legge sequenze di byte. Importa da `@omnitron-dev/msgpack/smart-buffer`. |

## Dove viene utilizzato {#where-its-used-in-the-stack}

Il serializzatore di pacchetti Netron di Titan e il client browser Netron configurano ciascuno un `Serializer` con i codec condivisi dai rispettivi peer. Il livello dei pacchetti definisce inoltre riferimenti ai servizi ed errori tipizzati. [Serializzazione Netron](../titan/netron/serialization.md)

## Compatibilità con il formato wire {#spec-compliance}

Gli oggetti semplici codificano le proprie chiavi stringa enumerabili: fino a 15 coppie usano `fixmap`, da 16 a 65.535 usano `map16` e gli oggetti più grandi usano `map32`. I test bidirezionali coprono 65.535, 65.536 e 70.000 coppie con `@msgpack/msgpack`. [Formati map di MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Una `Map` JavaScript utilizza l'estensione 124 e preserva i tipi delle sue chiavi. I peer che utilizzano un'altra implementazione necessitano di codec corrispondenti per i valori di estensione di Omnitron.

## Quando usarlo rispetto a JSON {#when-to-use-vs-json}

| Usa MessagePack | Usa JSON |
| --------------- | -------- |
| RPC in cui i tipi devono essere preservati nel round-trip | API HTTP ispezionabili dal browser |
| Archiviazione in cui la dimensione è importante | File di configurazione |
| Payload prevalentemente binari | Log leggibili |
| Scambio cross-linguaggio con preservazione della struttura | Standard web (REST, GraphQL) |

Per Omnitron stesso: MessagePack per il trasporto wire, JSON per il livello di configurazione e ispezione umana.

## Vedi anche {#see-also}

- [Trasporti Netron](../frontend/netron/transports.md) — usa questo pacchetto come formato wire predefinito
- [common](./common.md) — utilità correlata
- [eventemitter](./eventemitter.md) — usata insieme in titan-events
