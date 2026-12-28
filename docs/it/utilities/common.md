---
sidebar_position: 2
id: "it/utilities/common"
slug: "/it/docs/utilities/common"
title: "Utilità comuni"
description: "Predicati di tipo, helper per le promise, strumenti per oggetti e strutture dati."
locale: "it"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Una libreria di utilità TypeScript mirata. Predicati di tipo con narrowing
accurato, helper per il ciclo di vita delle promise, formattazione limitata degli
errori, strumenti ergonomici per oggetti e piccole strutture dati ad alte
prestazioni. Funziona in Node.js, Bun e Deno.

Verificato rispetto a `packages/common/src/`.

## Moduli {#modules}

| Modulo | Superficie API |
| ------ | -------------- |
| `predicates` | 50+ predicati di tipo (`isString`, `isPlainObject`, `isPromise`, …) + flag di piattaforma |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — formattazione limitata degli errori con oscuramento delle credenziali, incluse le cause di `AggregateError` |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Rimozione di proprietà profonda / basata su percorso / basata su predicato |
| `entries` | `entries` / `keys` / `values` tipizzati |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Coda FIFO illimitata O(1) |
| `timed-map` | Map con TTL (voci con scadenza automatica) |
| `p-limit` | Limitatore di concorrenza per promise |
| `decimal` | Aritmetica decimale senza perdita di precisione |

## Predicati di tipo {#type-predicates}

Oltre 50 predicati con tipi di ritorno `is X` corretti per il type narrowing:

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function process(value: unknown) {
  if (isString(value))     return value.toUpperCase();   // ← narrowed to string
  if (isPlainObject(value)) return Object.keys(value);   // ← narrowed to object
  if (isPromise(value))    return value.then(handle);    // ← narrowed to Promise
  return value;
}
```

Inoltre, flag di piattaforma (impostati una sola volta all'importazione):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Helper per le promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — promise controllata esternamente {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Usa `defer<T>()` quando una callback risolve o rifiuta una promise attesa da un'altra parte dell'applicazione. L'handle fornisce immediatamente `promise`, `resolve` e `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Avvolge una promise; viene rifiutata con `Error('Timeout of 5000ms exceeded')`
se non si risolve o rifiuta in tempo. Le opzioni sono `{ unref?, signal? }` —
`signal` consente al codice esterno di interrompere anticipatamente l'operazione
(rifiuta con `Error('Timeout aborted')`).

### `retry(callback, opts | max)` {#retrycallback-opts--max}

```typescript
import { retry } from '@omnitron-dev/common';

const data = await retry(
  ({ current }) => fetch(url).then(r => r.json()),   // callback gets { current } attempt no.
  {
    max:             5,           // max attempts
    timeout:         8_000,       // per-attempt timeout (ms), optional
    backoffBase:     500,         // base delay (ms), default 100
    backoffExponent: 2,           // multiplier, default 1.1
    match:           [NetworkError, /ECONN/],  // only retry matching errors
    name:            'fetchJson',
    report:          (msg, opts, err) => log(msg),
  },
);

// Shorthand — just a max attempt count:
await retry(() => doThing(), 3);
```

Backoff esponenziale (`backoffBase * backoffExponent^(attempt-1)`),
`timeout` opzionale per singolo tentativo e `match` per limitare quali
errori attivano un nuovo tentativo (stringhe, RegExp o classi di errore). Passa
un semplice numero per impostare `max` mantenendo i valori predefiniti per il resto.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` per oggetti — preserva le chiavi.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Le chiamate che condividono lo stesso oggetto vengono eseguite in ordine di arrivo;
oggetti diversi restano indipendenti. L'operazione successiva viene eseguita anche
quando la precedente viene rifiutata. Questo meccanismo coordina istanze mutabili
di libreria all'interno di un singolo runtime JavaScript, come utilizzato da Lumen
e Prism per un motore Mermaid condiviso. Non attendere un'altra chiamata esclusiva
per lo stesso oggetto dall'interno della sua operazione: la coda non è rientrante.
Non fornisce né locking tra processi né rollback delle transazioni.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Collega callback in stile Node ↔ promise.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Strumenti per oggetti {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Il predicato riceve `(key, value, object)`. La rimozione tramite percorso puntato
richiede il flag `{ path: true }` come terzo argomento; senza di esso, una stringa
viene trattata come il nome esatto di una chiave.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Le opzioni sono `{ enumOnly = true, followProto = false, all = false }`.
Operano su oggetti semplici (chiavi stringa proprie o del prototipo) — **non**
iterano le voci di `Map`/`Set`.

## Strutture dati {#data-structures}

### `ListBuffer<T>` — coda FIFO O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Basata su una lista concatenata singola — nessuna riallocazione di array. È una
coda **illimitata**: non esiste un argomento di capacità né un'espulsione
automatica; gestiscine la dimensione chiamando `shift()` man mano che consumi gli elementi.

### `TimedMap<K, V>` — mappa a scadenza automatica {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Il costruttore è `new TimedMap(timeoutMs?, callback?)`; alla scadenza la chiave
viene eliminata (oppure viene eseguita `callback(key)` se fornita). Ogni voce ha
il proprio `setTimeout` — non esiste una scansione GC condivisa né un `.dispose()`.
Passa `(callback, timeout)` a `set()` per singola chiave per sovrascrivere il
comportamento predefinito.

### `pLimit(n)` — limitatore di concorrenza {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — aritmetica decimale senza perdita di precisione {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Si istanzia tramite i metodi statici `Decimal.from(value, precision?)` /
`Decimal.zero()` (il costruttore è privato). Metodi: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, confronti (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
e `toString` / `toNumber` / `toBigInt`.

Pensato per importi monetari e valute. Non fidarti mai di `Number` per questi valori.

#### Gli helper standalone {#the-standalone-helpers}

Il modulo esporta inoltre 33 funzioni con input e output in formato stringa per
calcoli a precisione fissa. Rappresentano l'intera API esposta, elencata
integralmente anziché per campioni, perché un elenco incompleto di helper monetari
è un invito a scriverne un trentaduesimo a mano. Ciascuna accetta un argomento
finale `precision` che per impostazione predefinita vale `DEFAULT_PRECISION` (12).

| Aritmetica | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | entrambi gli operandi sono stringhe |
| `multiplyDecimal(a, multiplier: number)` | scala per un numero semplice |
| `multiplyDecimals(a, b: string)` | moltiplica due stringhe decimali |
| `divideDecimal(a, divisor: number)` | divide per un numero semplice; lancia un'eccezione per 0 |
| `divideDecimals(a, b: string)` | divide due stringhe decimali |
| `sumDecimals(values: string[])` | somma un array |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Fai attenzione alle coppie singolare/plurale.** `multiplyDecimal` accetta un `number`;
`multiplyDecimals` accetta una `string` decimale. Lo stesso vale per `divideDecimal` /
`divideDecimals`. Una sola lettera di differenza e un diverso secondo argomento: il
compilatore rileva uno scambio, `any` no.

| Confronto | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Arrotondamento e formattazione | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalizza alla precisione |
| `parseDecimal(v: string \| number)` | accetta un numero al confine |

| Unità cripto | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validazione | |
| --- | --- |
| `isValidDecimal(v)` | solo formato |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | restituisce `{ valid, error? }`; `allowZero` è true per impostazione predefinita, `allowNegative` è false |

**I risultati vengono completati con zeri fino alla precisione**, non troncati:
`percentOf('100', '2.5')` produce `'2.500000000000'`, non `'2.5'`. Confronta
usando `compareDecimals` o `isZero`, mai con `===` rispetto a un letterale scritto a mano.

I convertitori di unità fanno eccezione: restituiscono la precisione propria
della rispettiva valuta, quindi `satoshisToBtc(100000000n)` è `'1.00000000'` (8 cifre decimali), non 12.

Restituiscono intenzionalmente `bigint` nella direzione atomica: satoshi e piconero
superano `Number.MAX_SAFE_INTEGER` per importi elevati, quindi usare un `number` in
quel contesto rappresenterebbe la stessa trappola con perdita di precisione che `Decimal` è nato per evitare.

## Identità nativa del processo {#native-process-identity}

L'entry point solo per Node `@omnitron-dev/common/process-identity` combina
l'identità di avvio dell'host con l'istante di nascita nativo del processo. I
controlli di proprietà di Omnitron e il ripristino della pubblicazione di Lumen
utilizzano la stessa implementazione. La root compatibile con il browser non carica
probe nativi dei processi.

```typescript
import {
  readProcessLifetime,
  compareProcessLifetimes,
} from '@omnitron-dev/common/process-identity';

const before = readProcessLifetime(process.pid);
const after = readProcessLifetime(process.pid);
if (before.state === 'alive' && after.state === 'alive') {
  console.log(compareProcessLifetimes(before.identity, after.identity));
}
```

`readProcessLifetime(pid)` restituisce `alive` con un'identità opaca, `dead`
quando l'osservazione nativa dimostra l'assenza del PID, oppure `unknown` quando
non riesce a stabilire nessuna delle due condizioni. I confronti restituiscono `same`,
`different` o `unknown`. Non interpretare mai un'osservazione sconosciuta come
permesso di appropriarsi delle risorse di un altro processo.

Linux utilizza l'UUID di boot del kernel e i tick di avvio del processo. macOS
utilizza l'UUID della sessione di boot e l'istante di nascita nativo del processo
in UTC. Le date di nascita legacy in ora locale non possono dimostrare la
sostituzione di un processo basandosi soltanto su un timestamp modificato. Questi
probe non supportano ancora Windows. Lo stesso subpath esporta anche helper per
l'avvio dell'host e per macOS: `readHostBootIdentity`, `isStableHostBootIdentity`,
`provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity`
e `formatDarwinProcessLifetime`. Mantieni nel chiamante le decisioni di policy,
pulizia e ciclo di vita.

## Primitive {#primitives}

```typescript
import { noop, identity, truly, falsely, arrify } from '@omnitron-dev/common';

noop();                                  // returns undefined
identity(x);                              // returns x
truly();                                  // returns true
falsely();                                // returns false
arrify(value);                            // [value] if not array, else value
arrify(null);                             // []
arrify([1, 2]);                          // [1, 2]
```

`arrify` è quella a cui ricorrerai più spesso — normalizza argomenti
"singolo-o-multipli" in un array coerente.

## Utilizzo nello stack {#use-across-the-stack}

- Gli hook del ciclo di vita di Titan utilizzano `delay` per lo svuotamento controllato (graceful drain).
- Il middleware di Netron utilizza `retry` per gli errori transitori.
- Il daemon di Omnitron utilizza `TimedMap` per la cache dei token.
- `titan-cache` integra la propria LRU ma utilizza `TimedMap` per le strutture ausiliarie.
- `titan-events` utilizza `defer` per il pattern richiesta/risposta.

## Vedi anche {#see-also}

- [eventemitter](./eventemitter.md) — utility gemella, pattern di emissione asincroni
- [cuid](./cuid.md) — generazione di ID
- [msgpack](./msgpack.md) — formato wire
