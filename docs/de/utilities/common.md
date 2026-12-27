---
sidebar_position: 2
id: "de/utilities/common"
slug: "/de/docs/utilities/common"
title: "Allgemeine Hilfsfunktionen"
description: "Typ-Prädikate, Promise-Hilfsfunktionen, Objekt-Werkzeuge, Datenstrukturen."
locale: "de"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Eine fokussierte TypeScript-Utility-Bibliothek. Typ-Prädikate mit sauberem
Narrowing, Hilfsfunktionen für den Promise-Lebenszyklus, ergonomische Objekt-Werkzeuge
und kompakte, hochperformante Datenstrukturen. Funktioniert in Node.js und Bun.

Verifiziert gegen `packages/common/src/`.

## Module {#modules}

| Modul | Funktionsumfang |
| ------ | ------- |
| `predicates` | Über 50 Typ-Prädikate (`isString`, `isPlainObject`, `isPromise`, …) + Plattform-Flags |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `callbackify` |
| `omit` | Tiefes, pfadbasiertes und prädikatbasiertes Entfernen von Eigenschaften |
| `entries` | Typisiertes `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Unbegrenzte FIFO-Queue mit O(1)-Komplexität |
| `timed-map` | TTL-Map (automatisch ablaufende Einträge) |
| `p-limit` | Concurrency-Limiter für Promises |
| `decimal` | Verlustfreie Dezimalarithmetik |

## Typ-Prädikate {#type-predicates}

Über 50 Prädikate mit präzisen `is X`-Rückgabetypen für Type-Narrowing:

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

Zusätzlich Plattform-Flags (einmalig beim Import gesetzt):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise-Hilfsfunktionen {#promise-helpers}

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

Verwenden Sie `defer<T>()`, wenn ein Callback ein Promise abschließt, auf das ein anderer Teil der Anwendung wartet. Das Handle stellt `promise`, `resolve` und `reject` sofort bereit.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Umschließt ein Promise und lehnt es mit `Error('Timeout of 5000ms exceeded')` ab,
wenn es nicht rechtzeitig abgeschlossen wird. Die Optionen sind `{ unref?, signal? }` —
über `signal` kann externer Code vorzeitig abbrechen (lehnt mit
`Error('Timeout aborted')` ab).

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

Exponentielles Backoff (`backoffBase * backoffExponent^(attempt-1)`),
optionales `timeout` pro Versuch und `match`, um einzuschränken, welche
Fehler einen erneuten Versuch auslösen (Strings, RegExps oder Fehlerklassen). Übergeben Sie eine
einfache Zahl, um `max` mit Standardwerten für alle übrigen Optionen festzulegen.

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

Aufrufe, die dasselbe Objekt teilen, laufen in der Reihenfolge ihres Eintreffens; unterschiedliche Objekte bleiben
unabhängig. Die nächste Operation läuft auch dann, wenn ihr Vorgänger abgelehnt wird. Dies
koordiniert veränderliche Bibliotheksinstanzen innerhalb einer einzigen JavaScript-Runtime, wie es von
Lumen und Prism für eine gemeinsam genutzte Mermaid-Engine verwendet wird. Warten Sie innerhalb einer Operation nicht auf einen weiteren exklusiven Aufruf
für dasselbe Objekt: Die Queue ist nicht reentrant. Sie bietet weder eine prozessübergreifende Sperrung noch ein Transaktions-Rollback.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Schlägt die Brücke zwischen Node-typischen Callbacks ↔ Promises.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Objekt-Werkzeuge {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Das Prädikat erhält `(key, value, object)`. Das Entfernen über Punkt-Pfade
erfordert das Flag `{ path: true }` als drittes Argument; ohne dieses Flag wird ein String
als exakter Schlüsselname behandelt.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Die Optionen sind `{ enumOnly = true, followProto = false, all = false }`.
Diese Funktionen arbeiten auf einfachen Objekten (eigene/Prototyp-String-Schlüssel) — sie iterieren
**nicht** über `Map`-/`Set`-Einträge.

## Datenstrukturen {#data-structures}

### `ListBuffer<T>` — O(1)-FIFO-Queue {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Basiert auf einer einfach verketteten Liste — ohne Array-Neuzuweisung. Es handelt sich um eine
**unbegrenzte** Queue: Es gibt kein Kapazitätsargument und keine automatische
Verdrängung (Eviction); Sie steuern die Größe, indem Sie beim Konsumieren per `shift()` entnehmen.

### `TimedMap<K, V>` — Map mit automatischem Ablauf {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Der Konstruktor lautet `new TimedMap(timeoutMs?, callback?)`; bei Ablauf wird der
Schlüssel gelöscht (oder `callback(key)` wird ausgeführt, falls angegeben). Jeder Eintrag hat
ein eigenes `setTimeout` — es gibt keinen gemeinsamen GC-Sweep und kein `.dispose()`.
Übergeben Sie `(callback, timeout)` pro Schlüssel an `set()`, um den Standardwert zu überschreiben.

### `pLimit(n)` — Nebenläufigkeitsbegrenzung {#plimitn--concurrency-limiter}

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

Erstellung über die statischen Methoden `Decimal.from(value, precision?)` /
`Decimal.zero()` (der Konstruktor ist privat). Methoden: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, Vergleiche (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
sowie `toString` / `toNumber` / `toBigInt`.

Für Geld- und Währungsbeträge. Vertrauen Sie dafür niemals auf `Number`.

#### Die eigenständigen Hilfsfunktionen {#the-standalone-helpers}

Das Modul exportiert außerdem 31 String-in-/String-out-Funktionen für Berechnungen mit fester Präzision.
Sie stellen die gesamte Schnittstelle dar und werden vollständig aufgeführt statt nur beispielhaft erwähnt, da eine
unvollständige Liste von Geldbetrags-Hilfsfunktionen förmlich dazu einlädt, eine zweiunddreißigste Funktion von Hand zu schreiben. Jede Funktion akzeptiert ein abschließendes `precision`-Argument, das standardmäßig auf
`DEFAULT_PRECISION` (12) gesetzt ist.

| Arithmetik | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | beide Operanden sind Strings |
| `multiplyDecimal(a, multiplier: number)` | mit einer einfachen Zahl skalieren |
| `multiplyDecimals(a, b: string)` | zwei Dezimal-Strings multiplizieren |
| `divideDecimal(a, divisor: number)` | durch eine einfache Zahl teilen; wirft bei 0 |
| `divideDecimals(a, b: string)` | zwei Dezimal-Strings teilen |
| `sumDecimals(values: string[])` | ein Array summieren |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Achten Sie auf das Singular-/Plural-Paar.** `multiplyDecimal` nimmt ein `number`;
`multiplyDecimals` nimmt einen Dezimal-`string`. Dasselbe gilt für `divideDecimal` /
`divideDecimals`. Ein einziger Buchstabe Unterschied und ein anderer Typ beim zweiten Argument — der
Compiler fängt eine Verwechslung ab, ein `any` hingegen nicht.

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
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| Validierung | |
| --- | --- |
| `isValidDecimal(v)` | nur Formatprüfung |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | gibt `{ valid, error? }` zurück; `allowZero` ist standardmäßig true, `allowNegative` false |

**Ergebnisse werden auf die Präzision aufgefüllt**, nicht gekürzt: `percentOf('100', '2.5')`
ergibt `'2.500000000000'`, nicht `'2.5'`. Vergleichen Sie mit `compareDecimals` oder
`isZero`, niemals mit `===` gegen ein von Hand geschriebenes Literal.

Die Einheitenumrechner sind die Ausnahme — sie antworten in der eigenen Präzision ihrer jeweiligen Coin,
sodass `satoshisToBtc(100000000n)` den Wert `'1.00000000'` (8 Stellen) zurückgibt, nicht 12.

In Richtung der atomaren Einheiten geben sie bewusst `bigint` zurück: Satoshis und Piconeros
überschreiten bei größeren Beträgen `Number.MAX_SAFE_INTEGER`, sodass ein `number` dort genau dieselbe
verlustbehaftete Falle wäre, zu deren Vermeidung `Decimal` existiert.

## Native Prozessidentität {#native-process-identity}

Der reine Node-Einstiegspunkt `@omnitron-dev/common/process-identity` kombiniert eine Host-Boot-Identität
mit dem nativen Prozess-Startzeitpunkt. Die Eigentumsprüfungen von Omnitron und die Publikationswiederherstellung von Lumen
verwenden dieselbe Implementierung. Der browser-sichere Root-Einstiegspunkt lädt
keine nativen Prozessabfragen.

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

`readProcessLifetime(pid)` gibt `alive` mit einer opaken Identität zurück, `dead`, wenn
die native Beobachtung das Fehlen der PID beweist, oder `unknown`, wenn keines von beiden eindeutig festgestellt werden kann.
Vergleiche geben `same`, `different` oder `unknown` zurück. Interpretieren Sie eine
Beobachtung vom Typ `unknown` niemals als Erlaubnis, die Ressourcen eines anderen Prozesses zu übernehmen.

Linux verwendet die Kernel-Boot-UUID und Prozess-Start-Ticks. macOS verwendet die Boot-Session-UUID
und den nativen UTC-Prozess-Startzeitpunkt. Ältere Startzeitpunkte in Lokalzeit können einen
Prozesswechsel nicht allein anhand eines geänderten Zeitstempels beweisen. Diese Abfragen unterstützen
Windows noch nicht. Belassen Sie Richtlinien-, Bereinigungs- und Lebenszyklusentscheidungen beim Aufrufer.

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

`arrify` ist die Funktion, zu der Sie am häufigsten greifen werden — sie führt
„einzeln-oder-viele“-Argumente zu einem konsistenten Array zusammen.

## Einsatz im gesamten Stack {#use-across-the-stack}

- Die Lifecycle-Hooks von Titan verwenden `delay` für einen geordneten Drain.
- Die Middleware von Netron verwendet `retry` für transiente Fehler.
- Der Daemon von Omnitron verwendet `TimedMap` für den Token-Cache.
- `titan-cache` bringt sein eigenes LRU mit, verwendet aber `TimedMap` für
  Hilfsstrukturen.
- `titan-events` verwendet `defer` für das Request/Response-Muster.

## Siehe auch {#see-also}

- [eventemitter](./eventemitter.md) — verwandtes Hilfsmodul, asynchrone Event-Emission-Muster
- [cuid](./cuid.md) — ID-Generierung
- [msgpack](./msgpack.md) — Wire-Format
