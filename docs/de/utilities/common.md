---
sidebar_position: 2
id: "de/utilities/common"
slug: "/de/docs/utilities/common"
title: "Allgemeine Hilfsfunktionen"
description: "Typ-Prädikate, Promise-Helfer, Objektwerkzeuge, Datenstrukturen."
locale: "de"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Eine fokussierte TypeScript-Utility-Bibliothek. Typ-Prädikate mit sauberem Type Narrowing, Helfer für den Promise-Lebenszyklus, begrenzte Fehlerformatierung, ergonomische Objektwerkzeuge und kompakte, leistungsstarke Datenstrukturen. Läuft in Node.js, Bun und Deno.

Geprüft anhand von `packages/common/src/`.

## Module {#modules}

| Modul | Funktionsumfang |
| ------ | ------- |
| `predicates` | Über 50 Typ-Prädikate (`isString`, `isPlainObject`, `isPromise`, …) + Plattform-Flags |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — begrenzte, Zugangsdaten maskierende Fehlerformatierung einschließlich `AggregateError`-Ursachen |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Tiefes / pfadbasiertes / prädikatbasiertes Entfernen von Eigenschaften |
| `entries` | Typisierte `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Unbegrenzte FIFO-Warteschlange in O(1) |
| `timed-map` | TTL-Map (automatisch ablaufende Einträge) |
| `p-limit` | Parallelitätsbegrenzer für Promises |
| `decimal` | Verlustfreie Dezimalarithmetik |

## Typ-Prädikate {#type-predicates}

Über 50 Prädikate mit korrekten `is X`-Rückgabetypen für zuverlässiges Type Narrowing:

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

Zusätzliche Plattform-Flags (einmalig beim Import gesetzt):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise-Helfer {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — extern gesteuertes Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Verwenden Sie `defer<T>()`, wenn ein Callback ein Promise erfüllt oder ablehnt, auf das ein anderer Teil der Anwendung wartet. Das Handle stellt `promise`, `resolve` und `reject` sofort bereit.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Umschließt ein Promise und lehnt mit `Error('Timeout of 5000ms exceeded')` ab, wenn es nicht rechtzeitig abgeschlossen wird. Die Optionen sind `{ unref?, signal? }` — mit `signal` kann externer Code vorzeitig abbrechen (lehnt mit `Error('Timeout aborted')` ab).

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

Exponentielles Backoff (`backoffBase * backoffExponent^(attempt-1)`), optionales `timeout` pro Versuch und `match`, um einzugrenzen, welche Fehler einen erneuten Versuch auslösen (Strings, RegExps oder Fehlerklassen). Übergeben Sie eine einfache Zahl, um `max` mit Standardwerten für alle übrigen Optionen festzulegen.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` für Objekte — behält die Schlüssel bei.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Aufrufe, die sich dasselbe Objekt teilen, laufen in der Reihenfolge ihres Eintreffens; verschiedene Objekte bleiben unabhängig. Die nächste Operation wird auch dann ausgeführt, wenn ihr Vorgänger abgelehnt wird. Damit werden veränderliche Bibliotheksinstanzen innerhalb einer JavaScript-Runtime koordiniert, wie es Lumen und Prism für eine gemeinsame Mermaid-Engine verwenden. Warten Sie innerhalb der Operation nicht mit `await` auf einen weiteren exklusiven Aufruf für dasselbe Objekt: Die Warteschlange ist nicht reentrant. Sie bietet weder prozessübergreifendes Locking noch ein Transaktions-Rollback.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Brücke zwischen Callbacks im Node-Stil ↔ Promises.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Objektwerkzeuge {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Das Prädikat erhält `(key, value, object)`. Das Entfernen über Punkt-Pfade erfordert das Flag `{ path: true }` als drittes Argument; ohne dieses wird ein String als exakter Schlüsselname behandelt.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Die Optionen sind `{ enumOnly = true, followProto = false, all = false }`. Diese Funktionen arbeiten auf einfachen Objekten (eigene/Prototyp-String-Schlüssel) — sie iterieren **nicht** über Einträge von `Map`/`Set`.

## Datenstrukturen {#data-structures}

### `ListBuffer<T>` — FIFO-Warteschlange in O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Basiert auf einer einfach verketteten Liste — keine Array-Neuzuweisung. Es handelt sich um eine **unbegrenzte** Warteschlange: Es gibt weder ein Kapazitätsargument noch eine automatische Verdrängung; steuern Sie die Größe, indem Sie beim Verarbeiten mit `shift()` entnehmen.

### `TimedMap<K, V>` — automatisch ablaufende Map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Der Konstruktor lautet `new TimedMap(timeoutMs?, callback?)`; bei Ablauf wird der Schlüssel gelöscht (oder `callback(key)` ausgeführt, falls angegeben). Jeder Eintrag hat seinen eigenen `setTimeout` — es gibt keinen gemeinsamen GC-Sweep und kein `.dispose()`. Übergeben Sie `(callback, timeout)` pro Schlüssel an `set()`, um den Standard zu überschreiben.

### `pLimit(n)` — Parallelitätsbegrenzer {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — verlustfreie Dezimalarithmetik {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Erstellen Sie Instanzen über die statischen Methoden `Decimal.from(value, precision?)` / `Decimal.zero()` (der Konstruktor ist privat). Methoden: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, Vergleiche (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)` sowie `toString` / `toNumber` / `toBigInt`.

Für Geld- und Währungsbeträge. Verlassen Sie sich dafür niemals auf `Number`.

#### Die eigenständigen Hilfsfunktionen {#the-standalone-helpers}

Das Modul exportiert außerdem 33 String-in-/String-out-Funktionen für Festkomma-Arithmetik. Sie bilden die gesamte API-Oberfläche und werden vollständig aufgeführt statt nur beispielhaft erwähnt, weil eine unvollständige Liste von Geldbetrags-Helfern dazu verleitet, eine zweiunddreißigste Funktion von Hand zu schreiben. Jede Funktion akzeptiert als letztes Argument `precision` mit dem Standardwert `DEFAULT_PRECISION` (12).

| Arithmetik | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | beide Operanden sind Strings |
| `multiplyDecimal(a, multiplier: number)` | mit einer einfachen Zahl skalieren |
| `multiplyDecimals(a, b: string)` | zwei Dezimalstrings multiplizieren |
| `divideDecimal(a, divisor: number)` | durch eine einfache Zahl teilen; wirft bei 0 |
| `divideDecimals(a, b: string)` | zwei Dezimalstrings dividieren |
| `sumDecimals(values: string[])` | ein Array summieren |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Achten Sie auf das Singular-/Plural-Paar.** `multiplyDecimal` erwartet ein `number`; `multiplyDecimals` erwartet einen Dezimal-`string`. Dasselbe gilt für `divideDecimal` / `divideDecimals`. Ein Buchstabe Unterschied und ein anderer zweiter Argumenttyp — der Compiler fängt eine Verwechslung ab, ein `any` nicht.

| Vergleich | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Rundung und Formatierung | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | auf die Präzision normalisieren |
| `parseDecimal(v: string \| number)` | akzeptiert eine Zahl an der Systemgrenze |

| Krypto-Einheiten | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validierung | |
| --- | --- |
| `isValidDecimal(v)` | nur Formatprüfung |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | gibt `{ valid, error? }` zurück; `allowZero` ist standardmäßig true, `allowNegative` false |

**Ergebnisse werden auf die Präzision aufgefüllt**, nicht gekürzt: `percentOf('100', '2.5')` ergibt `'2.500000000000'`, nicht `'2.5'`. Vergleichen Sie mit `compareDecimals` oder `isZero`, niemals per `===` gegen ein von Hand eingetipptes Literal.

Die Einheitenumrechner sind die Ausnahme — sie liefern die eigene Präzision der jeweiligen Währung, sodass `satoshisToBtc(100000000n)` `'1.00000000'` (8 Nachkommastellen) ergibt, nicht 12.

In der atomaren Richtung geben sie bewusst `bigint` zurück: Satoshis und Piconeros überschreiten bei großen Beträgen `Number.MAX_SAFE_INTEGER`, sodass ein `number` dort dieselbe verlustbehaftete Falle wäre, die `Decimal` verhindern soll.

## Native Prozessidentität {#native-process-identity}

Der ausschließlich für Node gedachte Einstiegspunkt `@omnitron-dev/common/process-identity` kombiniert eine Host-Boot-Identität mit dem nativen Prozess-Startzeitpunkt. Eigentumsprüfungen in Omnitron und die Publikationswiederherstellung in Lumen nutzen dieselbe Implementierung. Der browser-sichere Root-Export lädt keine nativen Prozess-Probes.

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

`readProcessLifetime(pid)` gibt `alive` mit einer opaken Identität zurück, `dead`, wenn die native Beobachtung nachweist, dass die PID nicht existiert, oder `unknown`, wenn keines von beiden festgestellt werden kann. Vergleiche geben `same`, `different` oder `unknown` zurück. Interpretieren Sie ein unbekanntes Beobachtungsergebnis niemals als Erlaubnis, die Ressourcen eines anderen Prozesses zu übernehmen.

Linux verwendet die Kernel-Boot-UUID und Prozess-Start-Ticks. macOS verwendet die Boot-Session-UUID und den nativen UTC-Prozessstart. Ältere Startzeitpunkte in Lokalzeit können einen Prozesswechsel nicht allein anhand eines geänderten Zeitstempels nachweisen. Windows wird von diesen Probes noch nicht unterstützt. Derselbe Subpfad exportiert außerdem Hilfsfunktionen für den Host-Boot und macOS: `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` und `formatDarwinProcessLifetime`. Belassen Sie Richtlinien-, Bereinigungs- und Lebenszyklusentscheidungen beim Aufrufer.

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

`arrify` werden Sie am häufigsten verwenden — es führt Argumente nach dem Muster „einzeln oder mehrere“ zu einem einheitlichen Array zusammen.

## Einsatz im gesamten Stack {#use-across-the-stack}

- Die Lebenszyklus-Hooks von Titan nutzen `delay` für ein geordnetes Herunterfahren (Graceful Drain).
- Die Middleware von Netron nutzt `retry` für vorübergehende Fehler.
- Der Daemon von Omnitron nutzt `TimedMap` für den Token-Cache.
- `titan-cache` bringt seine eigene LRU-Implementierung mit, verwendet aber `TimedMap` für Hilfsstrukturen.
- `titan-events` nutzt `defer` für das Request/Response-Muster.

## Siehe auch {#see-also}

- [eventemitter](./eventemitter.md) — verwandtes Utility, asynchrone Emissionsmuster
- [cuid](./cuid.md) — ID-Generierung
- [msgpack](./msgpack.md) — Übertragungsformat (Wire-Format)
