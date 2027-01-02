---
sidebar_position: 2
id: "fr/utilities/common"
slug: "/fr/docs/utilities/common"
title: "Utilitaires communs"
description: "Prédicats de type, assistants de promesses, outils pour objets, structures de données."
locale: "fr"
canonicalId: "utilities/common"
canonicalSha256: "94eb8cfbb20ba4de"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Une bibliothèque utilitaire TypeScript ciblée. Prédicats de type à l'exécution,
assistants de cycle de vie de promesses, formatage borné des erreurs, outils
ergonomiques pour objets et petites structures de données haute performance.
Fonctionne dans Node.js, Bun et Deno.

Vérifié par rapport à `packages/common/src/`.

## Modules {#modules}

| Module | Surface |
| ------ | ------- |
| `predicates` | Plus de 50 prédicats de type à l'exécution (`isString`, `isPlainObject`, `isPromise`, …) + indicateurs de plateforme |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions` : `maxDepth = 5`, `maxErrors = 10`) — formatage borné des erreurs incluant les causes `AggregateError` (pour le masquage des identifiants, utilisez `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Suppression de propriétés en profondeur / par chemin / par prédicat |
| `entries` | `entries` / `keys` / `values` typés |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | File FIFO non bornée en O(1) |
| `timed-map` | Map à TTL (entrées à expiration automatique) |
| `p-limit` | Limiteur de concurrence de promesses (`pLimit`, `limitFunction`) |
| `decimal` | Arithmétique décimale sans perte |

## Prédicats de type {#type-predicates}

Plus de 50 fonctions de prédicat à l'exécution retournant `boolean` (remarque :
seuls `isBigInt`, `isAsyncGenerator` et `Array.isArray` déclarent un affinage
de garde de type TypeScript `is X` dans `v0.4.51` ; les autres prédicats
retournent un simple `boolean`) :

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

Ainsi que des indicateurs de plateforme (définis une fois à l'importation) :

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Assistants de promesses {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Appeler `delay(ms)` sans `value` résout `Promise<T | undefined>` en
TypeScript ; passer une `value` explicite sélectionne la surcharge stricte
`Promise<T>`.

### `defer()` — promesse contrôlée de l'extérieur {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Utilisez `defer<T>()` lorsqu'un callback règle une promesse qu'une autre partie
de l'application attend. Le descripteur fournit immédiatement `promise`,
`resolve` et `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Enveloppe une promesse ; rejette avec `Error('Timeout of 5000ms exceeded')`
si elle ne se règle pas à temps. Les options sont `{ unref?, signal? }` —
`signal` permet à du code externe d'interrompre de manière anticipée (rejette
avec `Error('Timeout aborted')`).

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

Temporisation exponentielle (`backoffBase * backoffExponent^(attempt-1)`),
`timeout` optionnel par tentative et `match` pour restreindre quelles erreurs
déclenchent une nouvelle tentative (chaînes, RegExp ou classes d'erreur). Passez
un nombre nu pour définir `max` avec les valeurs par défaut pour le reste. Lors
d'une tentative réussie, `report` s'exécute en dehors du bloc `try` de réessai
afin qu'un observateur qui lève une exception après validation remonte
directement à l'appelant sans rejouer le callback terminé.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` pour les objets — préserve les clés.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Les appels partageant le même objet s'exécutent dans l'ordre d'arrivée ; des
objets différents restent indépendants. L'opération suivante s'exécute même
lorsque la précédente est rejetée. Cela coordonne des instances de bibliothèque
mutables au sein d'un même runtime JavaScript, comme l'utilisent Lumen et Prism
pour un moteur Mermaid partagé. N'attendez pas avec `await` un autre appel
exclusif pour ce même objet depuis l'intérieur de son opération : la file n'est
pas réentrante. Elle ne fournit ni verrouillage inter-processus ni annulation
transactionnelle.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Fait le pont entre les callbacks de style Node et les promesses.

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

## Outils pour objets {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Le prédicat reçoit `(key, value, object)`. La suppression par chemin pointé
nécessite l'indicateur `{ path: true }` en troisième argument ; sans lui, une
chaîne est traitée comme un nom de clé exact.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Les options sont `{ enumOnly = true, followProto = false, all = false }`.
Ces fonctions opèrent sur des objets simples (clés de chaîne propres ou du
prototype) — elles n'itèrent **pas** sur les entrées de `Map`/`Set`.

## Structures de données {#data-structures}

### `ListBuffer<T>` — file FIFO en O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Adossée à une liste simplement chaînée — aucune réallocation de tableau. C'est
une file **non bornée** : il n'y a ni argument de capacité ni éviction
automatique ; régulez sa taille en appelant `shift()` au fur et à mesure de la
consommation.

### `TimedMap<K, V>` — table à expiration automatique {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Le constructeur est `new TimedMap(timeoutMs = 1000, callback?)` ; à l'expiration,
la clé est supprimée par défaut — notez que fournir un `callback(key)`
personnalisé **remplace** la suppression par défaut (appelez `map.delete(key)`
dans votre callback si vous souhaitez toujours la suppression). Expose également
`has`, `delete`, `clear`, `size`, `forEach`, `entries` et `values`. Chaque
entrée dispose de son propre `setTimeout` — il n'y a pas de balayage GC partagé
ni de `.dispose()`. Passez `(callback, timeout)` par clé à `set()` pour
remplacer le comportement par défaut.

### `pLimit(n)` / `limitFunction(fn, opts)` — limiteur de concurrence {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

La fonction `PLimitFunction` retournée expose également `activeCount`,
`pendingCount`, `concurrency`, `clearQueue()` et `map(items, fn)`.
`limitFunction(fn, { concurrency })` enveloppe directement une seule fonction
asynchrone.

### `Decimal` — arithmétique décimale sans perte {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Construisez via les méthodes statiques `Decimal.from(value, precision?)` /
`Decimal.zero()` (le constructeur est privé). Méthodes : `add`, `subtract`,
`multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`,
`negate`, comparaisons (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`),
`round`/`floor`/`ceil(decimalPlaces)`, et `toString` / `toNumber` / `toBigInt`.

Pour la monnaie et les devises. Ne faites jamais confiance à `Number` pour cela.

#### Les fonctions autonomes {#the-standalone-helpers}

Le module exporte également 33 fonctions prenant et retournant des chaînes pour
les calculs à précision fixe. Elles constituent l'intégralité de la surface,
listée plutôt qu'échantillonnée, car une liste incomplète d'assistants
monétaires est une invitation à en écrire une trente-deuxième à la main.
Chacune accepte un dernier argument `precision` dont la valeur par défaut est
`DEFAULT_PRECISION` (12).

| Arithmétique | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | les deux opérandes sont des chaînes |
| `multiplyDecimal(a, multiplier: number)` | mise à l'échelle par un nombre ordinaire |
| `multiplyDecimals(a, b: string)` | multiplie deux chaînes décimales |
| `divideDecimal(a, divisor: number)` | divise par un nombre ordinaire ; lève une erreur sur 0 |
| `divideDecimals(a, b: string)` | divise deux chaînes décimales |
| `sumDecimals(values: string[])` | somme un tableau |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Attention à la paire singulier/pluriel.** `multiplyDecimal` prend un `number` ;
`multiplyDecimals` prend une `string` décimale. Même chose pour `divideDecimal` /
`divideDecimals`. Une seule lettre d'écart et un second argument différent — le
compilateur détecte une inversion, mais un `any` ne le fait pas.

| Comparaison | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Arrondi et formatage | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalise à la précision |
| `parseDecimal(v: string \| number)` | accepte un nombre à la frontière |

| Unités crypto | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → chaîne | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → chaîne | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validation | |
| --- | --- |
| `isValidDecimal(v)` | format uniquement |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | retourne `{ valid, error? }` ; `allowZero` vaut true par défaut, `allowNegative` false |

**Les résultats sont complétés à la précision**, et non tronqués :
`percentOf('100', '2.5')` donne `'2.500000000000'`, et non `'2.5'`. Comparez
avec `compareDecimals` ou `isZero`, jamais avec `===` contre un littéral que
vous avez saisi à la main.

Les convertisseurs d'unités font exception — ils répondent dans la précision
propre à leur devise, ainsi `satoshisToBtc(100000000n)` vaut `'1.00000000'`
(8 décimales), et non 12.

Ils retournent délibérément un `bigint` dans le sens atomique : les satoshis
et les piconeros dépassent `Number.MAX_SAFE_INTEGER` pour les montants élevés,
donc un `number` à cet endroit représente le même piège avec perte de précision
que `Decimal` vise justement à éviter.

## Identité native des processus {#native-process-identity}

Le point d'entrée Node uniquement `@omnitron-dev/common/process-identity`
combine une identité de démarrage de l'hôte avec la naissance native du
processus. Les vérifications de propriété d'Omnitron et la reprise de
publication de Lumen utilisent la même implémentation. La racine compatible
navigateur ne charge pas les sondes natives de processus.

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

`readProcessLifetime(pid)` retourne `alive` avec une identité opaque, `dead`
lorsque l'observation native prouve l'absence du PID, ou `unknown` lorsqu'elle
ne peut établir ni l'un ni l'autre. Les comparaisons retournent `same`,
`different` ou `unknown`. N'interprétez jamais une observation inconnue comme
une autorisation de vous approprier les ressources d'un autre processus.

Linux utilise l'UUID de démarrage du noyau et les ticks de démarrage du
processus. macOS utilise l'UUID de session de démarrage et la naissance native
du processus en UTC. Les anciennes naissances en heure locale ne peuvent pas
prouver un remplacement de processus à partir d'un seul horodatage modifié. Ces
sondes ne prennent pas encore en charge Windows. Le même sous-chemin exporte
également des assistants de démarrage de l'hôte et macOS :
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` et
`formatDarwinProcessLifetime`. Laissez les décisions de politique, de nettoyage
et de cycle de vie à l'appelant.

## Primitives {#primitives}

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

`arrify` est celle que vous utiliserez le plus souvent — pour unifier des
arguments « un ou plusieurs » en un tableau cohérent.

## Utilisation dans l'ensemble de la pile {#use-across-the-stack}

- **Titan Netron** utilise `TimedMap` (caches de jetons et de politiques),
  `describeError` et `isAsyncGenerator`.
- **`@omnitron-dev/msgpack`** utilise `isBuffer` et `isPlainObject`.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`** et **Omnitron**
  utilisent `pLimit` pour une concurrence bornée.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`** et **Omnitron**
  utilisent `runExclusive` pour les sections critiques asynchrones sérialisées.
- **`@omnitron-dev/titan-notifications`** utilise `defer` et `delay`.
- **Omnitron** utilise `@omnitron-dev/common/process-identity` pour les
  vérifications d'identité de processus au niveau du système d'exploitation.

## Voir aussi {#see-also}

- [eventemitter](./eventemitter.md) — utilitaire frère, modèles d'émission asynchrone
- [cuid](./cuid.md) — génération d'identifiants
- [msgpack](./msgpack.md) — format filaire
