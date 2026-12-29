---
sidebar_position: 2
id: "pt-br/utilities/common"
slug: "/pt-br/docs/utilities/common"
title: "Comum"
description: "Predicados de tipo, auxiliares de Promise, ferramentas de objeto e estruturas de dados."
locale: "pt-br"
canonicalId: "utilities/common"
canonicalSha256: "a36640d98587398b"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Uma biblioteca objetiva de utilitários TypeScript. Predicados de tipo em tempo de execução,
auxiliares para o ciclo de vida de promises, formatação limitada de erros, ferramentas ergonômicas
para objetos e pequenas estruturas de dados de alto desempenho. Funciona em Node.js,
Bun e Deno.

Verificado em relação a `packages/common/src/`.

## Módulos {#modules}

| Módulo | Superfície |
| ------ | ---------- |
| `predicates` | Mais de 50 predicados de tipo em tempo de execução (`isString`, `isPlainObject`, `isPromise`, …) + flags de plataforma |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — formatação limitada de erros, incluindo causas de `AggregateError` (para mascaramento de credenciais, use `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Omissão de propriedades em profundidade, por caminho ou por predicado |
| `entries` | `entries` / `keys` / `values` tipados |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Fila FIFO ilimitada O(1) |
| `timed-map` | Map com TTL (entradas com expiração automática) |
| `p-limit` | Limitador de concorrência para promises (`pLimit`, `limitFunction`) |
| `decimal` | Aritmética decimal sem perdas |

## Predicados de tipo {#type-predicates}

Mais de 50 auxiliares de predicado em tempo de execução que retornam `boolean` (observação: apenas `isBigInt`,
`isAsyncGenerator` e `Array.isArray` declaram refinamento de tipo TypeScript `is X` (type guard)
em `v0.4.43`; os demais predicados retornam `boolean` simples):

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

Além de flags de plataforma (definidas uma única vez na importação):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Auxiliares de Promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — Promise controlada externamente {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Use `defer<T>()` quando um callback conclui uma promise que outra parte da aplicação está aguardando. O objeto retornado disponibiliza `promise`, `resolve` e `reject` imediatamente.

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
se ela não for concluída a tempo. As opções são `{ unref?, signal? }` —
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
erros disparam uma nova tentativa (strings, RegExps ou classes de erro). Passe um
número simples para definir `max` usando os padrões para o restante.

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

Chamadas que compartilham o mesmo objeto são executadas na ordem de chegada; objetos diferentes permanecem
independentes. A próxima operação é executada mesmo quando a anterior é rejeitada. Isso
coordena instâncias mutáveis de bibliotecas dentro de um mesmo runtime JavaScript, como usado por
Lumen e Prism para um mecanismo Mermaid compartilhado. Não aguarde outra chamada exclusiva
para esse mesmo objeto de dentro da própria operação: a fila não é reentrante. Isso
não fornece bloqueio entre processos nem reversão de transação (rollback).

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Fazem a ponte entre callbacks no estilo Node ↔ promises.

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

## Ferramentas de objeto {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

O predicado recebe `(key, value, object)`. A remoção por caminho com pontos
exige a flag `{ path: true }` no terceiro argumento; sem ela, uma string é
tratada como o nome exato de uma chave.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

As opções são `{ enumOnly = true, followProto = false, all = false }`.
Essas funções operam sobre objetos simples (chaves string próprias ou do protótipo) — elas
**não** iteram entradas de `Map`/`Set`.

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
fila **ilimitada**: não há argumento de capacidade nem descarte
automático; controle seu tamanho chamando `shift()` conforme consome os itens.

### `TimedMap<K, V>` — mapa com expiração automática {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

O construtor é `new TimedMap(timeoutMs = 1000, callback?)`; ao expirar, a
chave é removida por padrão — observe que fornecer um `callback(key)` personalizado
**substitui** a remoção padrão (chame `map.delete(key)` dentro do seu callback se
você ainda quiser remover a entrada). Também expõe `has`, `delete`, `clear`, `size`,
`forEach`, `entries` e `values`. Cada entrada tem
seu próprio `setTimeout` — não há varredura compartilhada de coleta de lixo nem `.dispose()`.
Passe `(callback, timeout)` por chave para `set()` a fim de sobrescrever o padrão.

### `pLimit(n)` / `limitFunction(fn, opts)` — limitador de concorrência {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

A `PLimitFunction` retornada também expõe `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` e `map(items, fn)`. `limitFunction(fn, { concurrency })`
envolve diretamente uma única função assíncrona.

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
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
e `toString` / `toNumber` / `toBigInt`.

Para dinheiro e moedas. Nunca confie em `Number` para esses casos.

#### Os auxiliares independentes {#the-standalone-helpers}

O módulo também exporta 33 funções que recebem e retornam strings para cálculos de
precisão fixa. Essa é toda a superfície da API, listada na íntegra em vez de por
amostragem, porque uma lista incompleta de funções auxiliares financeiras é um convite
para implementar mais uma por conta própria. Cada uma aceita um argumento final
`precision`, cujo padrão é `DEFAULT_PRECISION` (12).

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
compilador captura uma troca, mas `any` não.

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
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | retorna `{ valid, error? }`; `allowZero` tem valor padrão verdadeiro e `allowNegative` tem valor padrão falso |

**Os resultados são preenchidos até a precisão**, não aparados: `percentOf('100', '2.5')`
é `'2.500000000000'`, não `'2.5'`. Compare com `compareDecimals` ou
`isZero`, nunca com `===` contra um literal digitado manualmente.

Os conversores de unidade são a exceção — eles respondem na precisão da própria
moeda, portanto `satoshisToBtc(100000000n)` é `'1.00000000'` (8 casas decimais), não 12.

Eles retornam `bigint` na direção atômica de propósito: satoshis e piconeros
excedem `Number.MAX_SAFE_INTEGER` em grandes quantias, de modo que um `number` ali cairia na
mesma armadilha de perda de precisão que `Decimal` existe para evitar.

## Identidade nativa de processo {#native-process-identity}

O ponto de entrada exclusivo para Node `@omnitron-dev/common/process-identity` combina a identidade de inicialização do host
com o instante nativo de criação do processo. As verificações de propriedade do Omnitron e a recuperação
de publicação do Lumen usam a mesma implementação. A raiz segura para navegador não
carrega sondagens nativas de processo.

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

`readProcessLifetime(pid)` retorna `alive` com uma identidade opaca, `dead` quando a
observação nativa comprova que o PID está ausente, ou `unknown` quando não consegue estabelecer
nenhuma das duas condições. As comparações retornam `same`, `different` ou `unknown`. Nunca interprete uma
observação desconhecida como permissão para assumir os recursos de outro processo.

O Linux usa o UUID de inicialização do kernel e os ticks de início do processo. O macOS usa o UUID da
sessão de inicialização e o instante nativo de criação do processo em UTC. Registros legados de criação em horário local não conseguem comprovar
a substituição de um processo apenas pela mudança de timestamp. Essas sondagens ainda não
oferecem suporte ao Windows. O mesmo subcaminho também exporta auxiliares de inicialização do host e de macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` e
`formatDarwinProcessLifetime`. Mantenha as decisões de política, limpeza e ciclo de vida no
código chamador.

## Primitivos {#primitives}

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

`arrify` é o que você mais vai usar — unificando
argumentos do tipo "único ou vários" em um array consistente.

## Uso em toda a stack {#use-across-the-stack}

- Os hooks de ciclo de vida do Titan usam `delay` para drenagem graciosa (graceful drain).
- O middleware do Netron usa `retry` para erros transitórios.
- O daemon do Omnitron usa `TimedMap` para o cache de tokens.
- `titan-cache` traz seu próprio LRU, mas usa `TimedMap` para
  estruturas auxiliares.
- `titan-events` usa `defer` para o padrão requisição/resposta.

## Veja também {#see-also}

- [eventemitter](./eventemitter.md) — utilitário irmão, padrões de emissão assíncrona
- [cuid](./cuid.md) — geração de IDs
- [msgpack](./msgpack.md) — formato de transmissão
