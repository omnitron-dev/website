---
sidebar_position: 2
id: "de/utilities/common"
slug: "/de/docs/utilities/common"
title: "Allgemeine Hilfsfunktionen"
description: "Typprädikate, Promise-Hilfsfunktionen, Objekt-Werkzeuge und Datenstrukturen."
locale: "de"
canonicalId: "utilities/common"
canonicalSha256: "eb8905af6dc7fc37"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Eine fokussierte TypeScript-Utility-Bibliothek. Laufzeit-Typprädikate,
Hilfsfunktionen für den Promise-Lebenszyklus, begrenzte Fehlerformatierung, ergonomische
Objekt-Werkzeuge und kompakte Hochleistungs-Datenstrukturen. Läuft in Node.js,
Bun und Deno.

Verifiziert gegen `packages/common/src/`.

## Module {#modules}

| Modul | Funktionsumfang |
| ----- | --------------- |
| `predicates` | Über 50 Laufzeit-Typprädikate (`isString`, `isPlainObject`, `isPromise`, …) + Plattform-Flags |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — begrenzte Fehlerformatierung einschließlich `AggregateError`-Ursachen (für die Schwärzung von Zugangsdaten verwenden Sie `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Tiefes / pfadbasiertes / prädikatbasiertes Entfernen von Eigenschaften |
| `entries` | Typisierte `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Unbegrenzte FIFO-Warteschlange in O(1) |
| `timed-map` | TTL-Map (automatisch ablaufende Einträge) |
| `p-limit` | Concurrency-Limiter für Promises (`pLimit`, `limitFunction`) |
| `decimal` | Verlustfreie Dezimalarithmetik |

## Typprädikate {#type-predicates}

Über 50 Laufzeit-Prädikats-Hilfsfunktionen, die `boolean` zurückgeben (Hinweis: Nur `isBigInt`,
`isAsyncGenerator` und `Array.isArray` deklarieren in `v0.4.45` ein TypeScript-Type-Guard-Narrowing
mit `is X`; die übrigen Prädikate geben ein einfaches `boolean` zurück):

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function classify(value: unknown): string {
  if (isString(value))      return `string: ${(value as string).toUpperCase()}`;
  if (isPlainObject(value)) return `keys: ${Object.keys(value as Record<string, unknown>).join(',')}`;
  if (isPromise(value))     return 'promise';
  return 'other';
}
```

Dazu kommen Plattform-Flags (einmalig beim Import gesetzt):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Promise-Hilfsfunktionen {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Der Aufruf von `delay(ms)` ohne `value` löst in TypeScript zu `Promise<T | undefined>` auf;
die Übergabe eines expliziten `value` wählt die strikte Überladung `Promise<T>`.

### `defer()` – extern gesteuertes Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Verwenden Sie `defer<T>()`, wenn ein Callback ein Promise auflöst oder ablehnt, auf das ein anderer Teil der Anwendung wartet. Das Handle stellt `promise`, `resolve` und `reject` sofort bereit.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Umschließt ein Promise; wird mit `Error('Timeout of 5000ms exceeded')` abgelehnt,
wenn es nicht rechtzeitig abgeschlossen wird. Die Optionen sind `{ unref?, signal? }` —
`signal` ermöglicht externem Code einen vorzeitigen Abbruch (lehnt mit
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
einfache Zahl, um `max` mit Standardwerten für die übrigen Optionen festzulegen. Bei einem erfolgreichen Versuch
läuft `report` außerhalb des `try`-Blocks der Wiederholungsschleife, sodass ein Observer, der nach dem Commit einen Fehler wirft,
direkt an den Aufrufer durchgereicht wird, ohne den abgeschlossenen Callback erneut auszuführen.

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

Aufrufe, die dasselbe Objekt teilen, laufen in der Reihenfolge ihres Eintreffens; verschiedene Objekte bleiben
unabhängig. Die nächste Operation läuft auch dann, wenn ihr Vorgänger abgelehnt wird. Dies
koordiniert veränderliche Bibliotheksinstanzen innerhalb einer JavaScript-Runtime, wie es von
Lumen und Prism für eine gemeinsam genutzte Mermaid-Engine verwendet wird. Warten Sie innerhalb einer Operation nicht mit `await` auf einen weiteren exklusiven Aufruf
für dasselbe Objekt: Die Warteschlange ist nicht reentrant. Sie bietet weder prozessübergreifendes Locking noch ein Transaktions-Rollback.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Verbindet Node-Style-Callbacks ↔ Promises.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

// Unlike Node's util.promisify, common's promisify ignores `util.promisify.custom`:
// by default it resolves to the first callback result (`stdout` string).
const execAsync = promisify(exec);
const stdout = await execAsync('git log');

// Pass `{ multiArgs: true }` to receive `[stdout, stderr]`:
const execAll = promisify(exec, { multiArgs: true });
const [out, err] = await execAll('git log');
```

## Objekt-Werkzeuge {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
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

### `ListBuffer<T>` – O(1)-FIFO-Warteschlange {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Basiert auf einer einfach verketteten Liste — keine Array-Neuzuweisung. Es handelt sich um eine
**unbegrenzte** Warteschlange: Es gibt weder ein Kapazitätsargument noch eine automatische
Verdrängung; steuern Sie die Größe, indem Sie beim Verbrauchen `shift()` aufrufen.

### `TimedMap<K, V>` – automatisch ablaufende Map {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Der Konstruktor lautet `new TimedMap(timeoutMs = 1000, callback?)`; beim Ablauf wird der
Schlüssel standardmäßig gelöscht — beachten Sie, dass die Angabe eines benutzerdefinierten `callback(key)`
das Standardlöschen **ersetzt** (rufen Sie `map.delete(key)` innerhalb Ihres Callbacks auf, falls
Sie weiterhin eine Entfernung wünschen). Stellt außerdem `has`, `delete`, `clear`, `size`,
`forEach`, `entries` und `values` bereit. Jeder Eintrag hat
einen eigenen `setTimeout` — es gibt keinen gemeinsamen GC-Sweep und kein `.dispose()`.
Übergeben Sie `(callback, timeout)` pro Schlüssel an `set()`, um den Standard zu überschreiben.

### `pLimit(n)` / `limitFunction(fn, opts)` – Concurrency-Limiter {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Die zurückgegebene `PLimitFunction` stellt außerdem `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` und `map(items, fn)` bereit. `limitFunction(fn, { concurrency })`
umschließt eine einzelne asynchrone Funktion direkt.

### `Decimal` – verlustfreie Dezimalarithmetik {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Erzeugen Sie Instanzen über die statischen Methoden `Decimal.from(value, precision?)` /
`Decimal.zero()` (der Konstruktor ist privat). Methoden: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, Vergleiche (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
sowie `toString` / `toNumber` / `toBigInt`.

Für Geld / Währungen. Vertrauen Sie dafür niemals `Number`.

#### Die eigenständigen Hilfsfunktionen {#the-standalone-helpers}

Das Modul exportiert außerdem 33 String-in-/String-out-Funktionen für Berechnungen mit fester
Präzision. Sie bilden den vollständigen Funktionsumfang und werden hier komplett aufgelistet statt nur beispielhaft, da eine
unvollständige Liste von Geldberechnungs-Helfern dazu verleitet, eine zweiunddreißigste Funktion
von Hand zu schreiben. Jede Funktion akzeptiert ein abschließendes `precision`-Argument mit dem Standardwert
`DEFAULT_PRECISION` (12).

| Arithmetik | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | Beide Operanden sind Strings |
| `multiplyDecimal(a, multiplier: number)` | Mit einer einfachen Zahl skalieren |
| `multiplyDecimals(a, b: string)` | Zwei Dezimal-Strings multiplizieren |
| `divideDecimal(a, divisor: number)` | Durch eine einfache Zahl teilen; wirft bei 0 einen Fehler |
| `divideDecimals(a, b: string)` | Zwei Dezimal-Strings dividieren |
| `sumDecimals(values: string[])` | Ein Array summieren |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Achten Sie auf die Singular-/Plural-Paare.** `multiplyDecimal` erwartet ein `number`;
`multiplyDecimals` erwartet einen Dezimal-`string`. Dasselbe gilt für `divideDecimal` /
`divideDecimals`. Ein Buchstabe Unterschied und ein anderer zweiter Argumenttyp — der
Compiler erkennt eine Verwechslung, ein `any` hingegen nicht.

| Vergleich | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Rundung und Formatierung | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | Auf die Präzision normalisieren |
| `parseDecimal(v: string \| number)` | Akzeptiert eine Zahl an der Schnittstellengrenze |

| Krypto-Einheiten | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validierung | |
| --- | --- |
| `isValidDecimal(v)` | Nur Formatprüfung |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | Gibt `{ valid, error? }` zurück; `allowZero` ist standardmäßig `true`, `allowNegative` ist `false` |

**Ergebnisse werden auf die Präzision aufgefüllt**, nicht gekürzt: `percentOf('100', '2.5')`
ergibt `'2.500000000000'`, nicht `'2.5'`. Vergleichen Sie mit `compareDecimals` oder
`isZero`, niemals mit `===` gegen ein von Hand geschriebenes Literal.

Die Einheitenumrechner bilden die Ausnahme — sie antworten in der eigenen Präzision ihrer jeweiligen Coin,
sodass `satoshisToBtc(100000000n)` `'1.00000000'` (8 Nachkommastellen) ergibt, nicht 12.

Sie geben in atomarer Richtung absichtlich `bigint` zurück: Satoshis und Piconeros
überschreiten bei großen Beträgen `Number.MAX_SAFE_INTEGER`, sodass ein `number` dort genau dieselbe
verlustbehaftete Falle wäre, zu deren Vermeidung `Decimal` existiert.

## Native Prozessidentität {#native-process-identity}

Der reine Node-Einstiegspunkt `@omnitron-dev/common/process-identity` kombiniert eine Host-Boot-Identität
mit dem nativen Startzeitpunkt des Prozesses. Die Eigentümerprüfungen von Omnitron und die
Publikationswiederherstellung von Lumen verwenden dieselbe Implementierung. Der browser-sichere Root-Einstiegspunkt
lädt keine nativen Prozesssonden.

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

`readProcessLifetime(pid)` gibt `alive` mit einer opaken Identität zurück, `dead`, wenn die
native Beobachtung die Abwesenheit der PID beweist, oder `unknown`, wenn keines von beiden festgestellt werden kann.
Vergleiche geben `same`, `different` oder `unknown` zurück. Interpretieren Sie eine
unbekannte Beobachtung niemals als Erlaubnis, die Ressourcen eines anderen Prozesses zu übernehmen.

Linux verwendet die Kernel-Boot-UUID und die Prozess-Start-Ticks. macOS verwendet die Boot-Session-UUID
und den nativen UTC-Startzeitpunkt des Prozesses. Veraltete Startzeitpunkte in Lokalzeit können allein anhand eines
geänderten Zeitstempels keinen Prozesswechsel beweisen. Diese Sonden unterstützen
Windows noch nicht. Derselbe Subpfad exportiert außerdem Host-Boot- und macOS-Hilfsfunktionen:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` und
`formatDarwinProcessLifetime`. Belassen Sie Richtlinien-, Bereinigungs- und Lebenszyklusentscheidungen beim
Aufrufer.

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

`arrify` werden Sie am häufigsten nutzen — um
„Single-or-many“-Argumente in ein konsistentes Array zusammenzuführen.

## Verwendung im gesamten Stack {#use-across-the-stack}

- Die Lifecycle-Hooks von Titan verwenden `delay` für ein kontrolliertes Leerlaufen (graceful drain).
- Die Middleware von Netron verwendet `retry` für vorübergehende Fehler.
- Der Daemon von Omnitron verwendet `TimedMap` für den Token-Cache.
- `titan-cache` bringt eine eigene LRU-Struktur mit, verwendet aber `TimedMap` für
  Hilfsstrukturen.
- `titan-events` verwendet `defer` für das Request/Response-Muster.

## Siehe auch {#see-also}

- [eventemitter](./eventemitter.md) — verwandtes Utility, asynchrone Emissionsmuster
- [cuid](./cuid.md) — ID-Generierung
- [msgpack](./msgpack.md) — Wire-Format
