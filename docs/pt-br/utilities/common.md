---
sidebar_position: 2
id: "pt-br/utilities/common"
slug: "/pt-br/docs/utilities/common"
title: "Utilitários comuns"
description: "Predicados de tipo, auxiliares de promise, ferramentas de objeto e estruturas de dados."
locale: "pt-br"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Uma biblioteca focada de utilitários TypeScript. Predicados de tipo com
narrowing adequado, auxiliares de ciclo de vida de promises, formatação
limitada de erros, ferramentas ergonômicas de objetos e pequenas estruturas de
dados de alto desempenho. Funciona em Node.js, Bun e Deno.

Verificado em `packages/common/src/`.

## Módulos {#modules}

| Módulo | Superfície |
| ------ | ------- |
| `predicates` | Mais de 50 predicados de tipo (`isString`, `isPlainObject`, `isPromise`, …) + flags de plataforma |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — formatação limitada de erros com ocultação de credenciais, incluindo causas de `AggregateError` |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Omissão de propriedades profunda / baseada em caminho / baseada em predicado |
| `entries` | `entries` / `keys` / `values` tipados |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Fila FIFO O(1) ilimitada |
| `timed-map` | Map com TTL (entradas com expiração automática) |
| `p-limit` | Limitador de concorrência para promises |
| `decimal` | Aritmética decimal sem perdas |

## Predicados de tipo {#type-predicates}

Mais de 50 predicados com tipos de retorno `is X` adequados que fazem narrowing:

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

Além de flags de plataforma (definidas uma vez na importação):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Auxiliares de promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — promise controlada externamente {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Use `defer<T>()` quando um callback resolve uma promise que outra parte da aplicação aguarda. O handle fornece `promise`, `resolve` e `reject` imediatamente.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Envolve uma promise; rejeita com `Error('Timeout of 5000ms exceeded')`
se ela não for resolvida ou rejeitada a tempo. As opções são `{ unref?, signal? }` —
`signal` permite que código externo aborte antecipadamente (rejeita com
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

Backoff exponencial (`backoffBase * backoffExponent^(attempt-1)`),
`timeout` opcional por tentativa e `match` para restringir quais
erros acionam uma nova tentativa (strings, RegExps ou classes de erro). Passe um
número simples para definir `max` com os valores padrão para o restante.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` para objetos — preserva as chaves.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Chamadas que compartilham o mesmo objeto executam em ordem de chegada; objetos diferentes permanecem
independentes. A próxima operação é executada mesmo quando sua predecessora é rejeitada. Isso
coordena instâncias mutáveis de bibliotecas dentro de um único runtime JavaScript, conforme usado pelo
Lumen e pelo Prism para um motor Mermaid compartilhado. Não aguarde outra chamada exclusiva
para esse mesmo objeto dentro da própria operação: a fila não é reentrante. Ela não
fornece bloqueio entre processos nem rollback de transação.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Fazem a ponte entre callbacks no estilo Node ↔ promises.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Ferramentas de objeto {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

O predicado recebe `(key, value, object)`. A remoção por caminho com pontos
exige a flag `{ path: true }` no terceiro argumento; sem ela, uma string é
tratada como um nome de chave exato.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

As opções são `{ enumOnly = true, followProto = false, all = false }`.
Essas funções operam em objetos simples (chaves de string próprias/do protótipo) — elas
**não** iteram sobre entradas de `Map`/`Set`.

## Estruturas de dados {#data-structures}

### `ListBuffer<T>` — fila FIFO O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Baseada em uma lista simplesmente encadeada — sem realocação de array. É uma
fila **ilimitada**: não há argumento de capacidade nem remoção automática
de itens; controle o tamanho usando `shift()` conforme consome os elementos.

### `TimedMap<K, V>` — mapa com expiração automática {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

O construtor é `new TimedMap(timeoutMs?, callback?)`; ao expirar, a
chave é removida (ou `callback(key)` é executado, se fornecido). Cada entrada tem
seu próprio `setTimeout` — não há varredura compartilhada de GC nem `.dispose()`.
Passe `(callback, timeout)` por chave para `set()` a fim de sobrescrever o padrão.

### `pLimit(n)` — limitador de concorrência {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — aritmética decimal sem perdas {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Construa por meio dos métodos estáticos `Decimal.from(value, precision?)` /
`Decimal.zero()` (o construtor é privado). Métodos: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, comparações (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
e `toString` / `toNumber` / `toBigInt`.

Para dinheiro / moeda. Nunca confie em `Number` para isso.

#### Os auxiliares autônomos {#the-standalone-helpers}

O módulo também exporta 33 funções que recebem e retornam strings para cálculos
de precisão fixa. Elas compõem toda a superfície, listadas por completo em vez de apenas exemplificadas, porque uma
lista incompleta de auxiliares monetários é um convite para escrever a 32ª função
manualmente. Cada uma delas aceita um argumento final `precision` com valor padrão
`DEFAULT_PRECISION` (12).

| Aritmética | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | ambos os operandos são strings |
| `multiplyDecimal(a, multiplier: number)` | multiplica por um número simples |
| `multiplyDecimals(a, b: string)` | multiplica duas strings decimais |
| `divideDecimal(a, divisor: number)` | divide por um número simples; lança erro em 0 |
| `divideDecimals(a, b: string)` | divide duas strings decimais |
| `sumDecimals(values: string[])` | soma um array |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Atenção ao par singular/plural.** `multiplyDecimal` recebe um `number`;
`multiplyDecimals` recebe uma `string` decimal. O mesmo vale para `divideDecimal` /
`divideDecimals`. Uma letra de diferença e um segundo argumento distinto — o
compilador detecta uma troca, um `any` não.

| Comparação | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Arredondamento e formatação | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normaliza para a precisão |
| `parseDecimal(v: string \| number)` | aceita um número na fronteira |

| Unidades de criptomoedas | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validação | |
| --- | --- |
| `isValidDecimal(v)` | apenas formato |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | retorna `{ valid, error? }`; `allowZero` tem padrão true, `allowNegative` false |

**Os resultados são preenchidos até a precisão**, e não truncados: `percentOf('100', '2.5')`
é `'2.500000000000'`, e não `'2.5'`. Compare com `compareDecimals` ou
`isZero`, nunca com `===` contra um literal digitado manualmente.

Os conversores de unidade são a exceção — eles respondem na precisão própria da moeda,
portanto `satoshisToBtc(100000000n)` é `'1.00000000'` (8 casas), e não 12.

Eles retornam `bigint` na direção atômica propositalmente: satoshis e piconeros
excedem `Number.MAX_SAFE_INTEGER` para quantias grandes, logo um `number` ali representa a
mesma armadilha de perda de precisão que `Decimal` existe para evitar.

## Identidade nativa de processo {#native-process-identity}

A entrada exclusiva para Node `@omnitron-dev/common/process-identity` combina uma identidade
de inicialização do host com o nascimento nativo do processo. Verificações de propriedade do Omnitron e a recuperação
de publicação do Lumen usam a mesma implementação. A raiz segura para navegadores não
carrega sondas nativas de processo.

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

`readProcessLifetime(pid)` retorna `alive` com uma identidade opaca, `dead` quando
a observação nativa prova que o PID está ausente, ou `unknown` quando não consegue estabelecer
nenhum dos dois. As comparações retornam `same`, `different` ou `unknown`. Nunca interprete uma
observação `unknown` como permissão para assumir os recursos de outro processo.

O Linux usa o UUID de inicialização do kernel e os ticks de início do processo. O macOS usa o UUID da sessão
de inicialização e o nascimento nativo do processo em UTC. Nascimentos legados em hora local não conseguem provar
uma substituição de processo apenas a partir de um timestamp alterado. Essas sondas ainda não
oferecem suporte ao Windows. O mesmo subcaminho também exporta auxiliares de inicialização do host e do macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` e
`formatDarwinProcessLifetime`. Mantenha decisões de política, limpeza e ciclo de vida no
chamador.

## Primitivas {#primitives}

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

`arrify` é a que você mais vai usar — unificando
argumentos "único ou múltiplos" em um array consistente.

## Uso em toda a stack {#use-across-the-stack}

- Os hooks de ciclo de vida do Titan usam `delay` para drenagem graciosa.
- O middleware do Netron usa `retry` para erros transitórios.
- O daemon do Omnitron usa `TimedMap` para o cache de tokens.
- `titan-cache` inclui seu próprio LRU, mas usa `TimedMap` para
  estruturas auxiliares.
- `titan-events` usa `defer` para o padrão requisição/resposta.

## Veja também {#see-also}

- [eventemitter](./eventemitter.md) — utilitário irmão, padrões de emissão assíncrona
- [cuid](./cuid.md) — geração de IDs
- [msgpack](./msgpack.md) — formato de transmissão
