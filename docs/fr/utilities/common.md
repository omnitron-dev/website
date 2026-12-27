---
sidebar_position: 2
id: "fr/utilities/common"
slug: "/fr/docs/utilities/common"
title: "Commun"
description: "Prédicats de type, assistants de promesses, outils pour objets, structures de données."
locale: "fr"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Une bibliothèque d'utilitaires TypeScript ciblée. Des prédicats de type avec un
affinage précis, des assistants pour le cycle de vie des promesses, des outils
ergonomiques pour les objets et de petites structures de données performantes.
Fonctionne sous Node.js et Bun.

Vérifié par rapport à `packages/common/src/`.

## Modules {#modules}

| Module | Surface |
| ------ | ------- |
| `predicates` | Plus de 50 prédicats de type (`isString`, `isPlainObject`, `isPromise`, …) + indicateurs de plateforme |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `callbackify` |
| `omit` | Omission de propriétés en profondeur / par chemin / par prédicat |
| `entries` | `entries` / `keys` / `values` typés |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | File FIFO non bornée en O(1) |
| `timed-map` | Map à TTL (entrées à expiration automatique) |
| `p-limit` | Limiteur de concurrence pour promesses |
| `decimal` | Arithmétique décimale sans perte |

## Prédicats de type {#type-predicates}

Plus de 50 prédicats avec des types de retour `is X` appropriés qui affinent le typage :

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

Plus des indicateurs de plateforme (définis une seule fois à l'importation) :

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Assistants de promesses {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — promesse contrôlée de l'extérieur {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Utilisez `defer<T>()` lorsqu'un rappel résout ou rejette une promesse attendue par une autre partie de l'application. Le descripteur fournit immédiatement `promise`, `resolve` et `reject`.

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
si elle ne se stabilise pas à temps. Les options sont `{ unref?, signal? }` —
`signal` permet au code externe d'annuler de manière anticipée (rejette avec
`Error('Timeout aborted')`).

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
`timeout` optionnel par tentative, et `match` pour restreindre les erreurs
qui déclenchent une nouvelle tentative (chaînes, RegExp ou classes d'erreur).
Passez un simple nombre pour définir `max` avec les valeurs par défaut pour le reste.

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

Les appels partageant le même objet s'exécutent dans l'ordre d'arrivée ; les objets différents
restent indépendants. L'opération suivante s'exécute même lorsque la précédente échoue.
Cela permet de coordonner des instances de bibliothèques mutables au sein d'un même runtime
JavaScript, comme le font Lumen et Prism pour un moteur Mermaid partagé. N'attendez pas un
autre appel exclusif pour ce même objet depuis l'intérieur de son opération : la file n'est
pas réentrante. Cela ne fournit ni verrouillage inter-processus ni annulation de transaction.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Fait le pont entre les rappels de style Node ↔ les promesses.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Outils pour objets {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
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
Elles opèrent sur des objets simples (clés de type chaîne propres ou du prototype) —
elles n'itèrent **pas** sur les entrées de `Map`/`Set`.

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

S'appuie sur une liste simplement chaînée — aucune réallocation de tableau. Il s'agit
d'une file **non bornée** : il n'y a ni argument de capacité ni éviction automatique ;
maîtrisez sa taille en appelant `shift()` au fur et à mesure de la consommation.

### `TimedMap<K, V>` — map à expiration automatique {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Le constructeur est `new TimedMap(timeoutMs?, callback?)` ; à l'expiration, la
clé est supprimée (ou `callback(key)` est exécuté s'il est fourni). Chaque entrée
possède son propre `setTimeout` — il n'y a ni balayage GC partagé ni `.dispose()`.
Passez un couple `(callback, timeout)` par clé à `set()` pour remplacer la valeur par défaut.

### `pLimit(n)` — limiteur de concurrence {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — arithmétique décimale sans perte {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Instanciez via les méthodes statiques `Decimal.from(value, precision?)` /
`Decimal.zero()` (le constructeur est privé). Méthodes : `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, comparaisons (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
et `toString` / `toNumber` / `toBigInt`.

Pour l'argent et les devises. Ne faites jamais confiance à `Number` pour cela.

#### Les assistants autonomes {#the-standalone-helpers}

Le module exporte également 31 fonctions à entrée et sortie de type chaîne pour les
calculs à précision fixe. Elles constituent l'ensemble de l'API, listées exhaustivement
plutôt qu'échantillonnées, car une liste incomplète d'assistants monétaires incite à
écrire une trente-deuxième fonction à la main. Chacune accepte un dernier argument
`precision` valant par défaut `DEFAULT_PRECISION` (12).

| Arithmétique | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | les deux opérandes sont des chaînes |
| `multiplyDecimal(a, multiplier: number)` | met à l'échelle avec un simple nombre |
| `multiplyDecimals(a, b: string)` | multiplie deux chaînes décimales |
| `divideDecimal(a, divisor: number)` | divise par un simple nombre ; lève une exception sur 0 |
| `divideDecimals(a, b: string)` | divise deux chaînes décimales |
| `sumDecimals(values: string[])` | somme un tableau |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Attention à la paire singulier/pluriel.** `multiplyDecimal` accepte un `number` ;
`multiplyDecimals` accepte une `string` décimale. Même chose pour `divideDecimal` /
`divideDecimals`. Une seule lettre d'écart et un second argument différent — le
compilateur détecte une inversion, un `any` non.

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
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| Validation | |
| --- | --- |
| `isValidDecimal(v)` | format uniquement |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | retourne `{ valid, error? }` ; `allowZero` vaut vrai par défaut, `allowNegative` vaut faux |

**Les résultats sont complétés jusqu'à la précision**, et non tronqués : `percentOf('100', '2.5')`
vaut `'2.500000000000'`, et non `'2.5'`. Comparez avec `compareDecimals` ou
`isZero`, jamais avec `===` contre un littéral saisi à la main.

Les convertisseurs d'unités font exception — ils répondent dans la précision propre
à leur monnaie, donc `satoshisToBtc(100000000n)` vaut `'1.00000000'` (8 décimales), et non 12.

Ils retournent volontairement un `bigint` dans le sens atomique : les satoshis et les
piconeros dépassent `Number.MAX_SAFE_INTEGER` pour les grands montants, donc un `number` à cet
endroit constituerait le même piège avec perte de précision que `Decimal` vise à éviter.

## Identité native des processus {#native-process-identity}

Le point d'entrée `@omnitron-dev/common/process-identity`, réservé à Node, combine l'identifiant
de démarrage de l'hôte avec la naissance native du processus. Les vérifications de propriété
d'Omnitron et la reprise de publication de Lumen utilisent la même implémentation. La racine
compatible navigateur ne charge pas les sondes natives de processus.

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

`readProcessLifetime(pid)` retourne `alive` avec une identité opaque, `dead` lorsque
l'observation native prouve l'absence du PID, ou `unknown` lorsqu'elle ne peut établir ni l'un
ni l'autre. Les comparaisons retournent `same`, `different` ou `unknown`. N'interprétez jamais une
observation `unknown` comme une autorisation de récupérer les ressources d'un autre processus.

Linux utilise l'UUID de démarrage du noyau et les ticks de démarrage du processus. macOS utilise
l'UUID de session de démarrage et la naissance native du processus en UTC. Les anciennes naissances
en heure locale ne peuvent pas prouver un remplacement de processus à partir d'un simple changement
d'horodatage. Ces sondes ne prennent pas encore en charge Windows. Conservez les décisions de
politique, de nettoyage et de cycle de vie dans l'appelant.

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

`arrify` est celle que vous utiliserez le plus souvent — elle unifie les arguments
« un-ou-plusieurs » en un tableau cohérent.

## Utilisation dans la pile {#use-across-the-stack}

- Les hooks de cycle de vie de Titan utilisent `delay` pour un drainage gracieux.
- Le middleware de Netron utilise `retry` pour les erreurs transitoires.
- Le daemon d'Omnitron utilise `TimedMap` pour le cache de jetons.
- `titan-cache` embarque son propre LRU mais utilise `TimedMap` pour les
  structures auxiliaires.
- `titan-events` utilise `defer` pour le modèle requête/réponse.

## Voir aussi {#see-also}

- [eventemitter](./eventemitter.md) — utilitaire frère, modèles d'émission asynchrone
- [cuid](./cuid.md) — génération d'identifiants
- [msgpack](./msgpack.md) — format de sérialisation réseau
