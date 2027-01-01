---
sidebar_position: 2
id: "pt-br/utilities/common"
slug: "/pt-br/docs/utilities/common"
title: "Utilitários comuns"
description: "Predicados de tipo, auxiliares de promise, ferramentas para objetos e estruturas de dados."
locale: "pt-br"
canonicalId: "utilities/common"
canonicalSha256: "eb8905af6dc7fc37"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Uma biblioteca focada de utilitários em TypeScript. Predicados de tipo em tempo
de execução, auxiliares de ciclo de vida de promises, formatação limitada de
erros, ferramentas ergonômicas para objetos e pequenas estruturas de dados de
alto desempenho. Funciona em Node.js, Bun e Deno.

Verificado em `packages/common/src/`.

## Módulos {#modules}

| Módulo | Superfície |
| ------ | ---------- |
| `predicates` | Mais de 50 predicados de tipo em tempo de execução (`isString`, `isPlainObject`, `isPromise`, …) + sinalizadores de plataforma |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — formatação limitada de erros incluindo causas `AggregateError` (para ocultação de credenciais, use `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Omissão de propriedades profunda / baseada em caminho / baseada em predicado |
| `entries` | `entries` / `keys` / `values` tipados |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Fila FIFO ilimitada O(1) |
| `timed-map` | Map com TTL (entradas com expiração automática) |
| `p-limit` | Limitador de concorrência de promises (`pLimit`, `limitFunction`) |
| `decimal` | Aritmética decimal sem perda de precisão |

## Predicados de tipo {#type-predicates}

Mais de 50 auxiliares de predicado em tempo de execução que retornam `boolean`
(nota: apenas `isBigInt`, `isAsyncGenerator` e `Array.isArray` declaram
estreitamento por type-guard `is X` do TypeScript na `v0.4.45`; os demais
predicados retornam `boolean` simples):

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

Além de sinalizadores de plataforma (definidos uma única vez na importação):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Auxiliares de promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Chamar `delay(ms)` sem `value` resolve `Promise<T | undefined>` em TypeScript;
passar um `value` explícito seleciona a sobrecarga estrita `Promise<T>`.

### `defer()` — promise controlada externamente {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Use `defer<T>()` quando um callback liquida uma promise que outra parte da
aplicação aguarda. O manipulador fornece `promise`, `resolve` e `reject`
imediatamente.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Envolve uma promise; rejeita com `Error('Timeout of 5000ms exceeded')` se ela
não for liquidada a tempo. As opções são `{ unref?, signal? }` — `signal`
permite que código externo aborte antecipadamente (rejeita com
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

Backoff exponencial (`backoffBase * backoffExponent^(attempt-1)`), `timeout`
opcional por tentativa e `match` para restringir quais erros disparam uma nova
tentativa (strings, RegExps ou classes de erro). Passe apenas um número para
definir `max` com os valores padrão para o restante. Em uma tentativa bem-sucedida,
`report` é executado fora do bloco `try` de repetição, para que um observador que
lance uma exceção após o commit seja propagado diretamente ao chamador sem
reexecutar o callback concluído.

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

Chamadas que compartilham o mesmo objeto executam em ordem de chegada; objetos
diferentes permanecem independentes. A próxima operação executa mesmo quando sua
predecessora é rejeitada. Isso coordena instâncias mutáveis de bibliotecas dentro
de um único runtime JavaScript, como usado pelo Lumen e pelo Prism para uma
engine Mermaid compartilhada. Não aguarde outra chamada exclusiva para esse
mesmo objeto dentro de sua própria operação: a fila não é reentrante. Ela não
fornece bloqueio entre processos nem reversão transacional.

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

## Ferramentas para objetos {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

O predicado recebe `(key, value, object)`. A remoção por caminho pontilhado
exige o sinalizador `{ path: true }` no terceiro argumento; sem ele, uma string
é tratada como um nome de chave exato.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

As opções são `{ enumOnly = true, followProto = false, all = false }`. Elas
operam em objetos simples (chaves de string próprias ou do protótipo) — elas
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
fila **ilimitada**: não há argumento de capacidade nem descarte automático;
controle o tamanho usando `shift()` conforme consome os itens.

### `TimedMap<K, V>` — mapa com expiração automática {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

O construtor é `new TimedMap(timeoutMs = 1000, callback?)`; ao expirar, a chave
é excluída por padrão — observe que fornecer um `callback(key)` personalizado
**substitui** a exclusão padrão (chame `map.delete(key)` dentro do seu callback
se você ainda quiser a remoção). Também expõe `has`, `delete`, `clear`, `size`,
`forEach`, `entries` e `values`. Cada entrada possui seu próprio `setTimeout` —
não há varredura compartilhada de GC nem `.dispose()`. Passe `(callback, timeout)`
por chave para `set()` para substituir o padrão.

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

### `Decimal` — aritmética decimal sem perda de precisão {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Construa por meio dos métodos estáticos `Decimal.from(value, precision?)` /
`Decimal.zero()` (o construtor é privado). Métodos: `add`, `subtract`,
`multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`,
`negate`, comparações (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`),
`round`/`floor`/`ceil(decimalPlaces)` e `toString` / `toNumber` / `toBigInt`.

Para dinheiro / moeda. Nunca confie em `Number` para isso.

#### Os auxiliares independentes {#the-standalone-helpers}

O módulo também exporta 33 funções de entrada e saída em string para matemática
de precisão fixa. Elas compõem toda a superfície, listada por completo em vez
de apenas por amostragem, porque uma lista incompleta de auxiliares monetários é
um convite para escrever a 32ª manualmente. Cada uma aceita um argumento final
`precision` com padrão `DEFAULT_PRECISION` (12).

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

**Observe o par singular/plural.** `multiplyDecimal` recebe um `number`;
`multiplyDecimals` recebe uma `string` decimal. O mesmo vale para
`divideDecimal` / `divideDecimals`. Uma letra de diferença e um segundo
argumento diferente — o compilador detecta uma troca, um `any` não.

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

| Unidades cripto | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Validação | |
| --- | --- |
| `isValidDecimal(v)` | apenas formato |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | retorna `{ valid, error? }`; `allowZero` tem padrão `true`, `allowNegative` tem padrão `false` |

**Os resultados são preenchidos com zeros até a precisão**, não aparados:
`percentOf('100', '2.5')` é `'2.500000000000'`, não `'2.5'`. Compare usando
`compareDecimals` ou `isZero`, nunca com `===` contra um literal digitado à mão.

Os conversores de unidade são a exceção — eles respondem na própria precisão da
moeda, então `satoshisToBtc(100000000n)` é `'1.00000000'` (8 casas), não 12.

Eles retornam `bigint` na direção atômica propositalmente: satoshis e piconeros
excedem `Number.MAX_SAFE_INTEGER` em valores altos, então um `number` ali é a
mesma armadilha com perda de precisão que `Decimal` existe para evitar.

## Identidade nativa de processos {#native-process-identity}

O ponto de entrada exclusivo para Node `@omnitron-dev/common/process-identity`
combina uma identidade de boot do host com o nascimento nativo do processo.
As verificações de propriedade do Omnitron e a recuperação de publicação do
Lumen usam a mesma implementação. A raiz segura para navegadores não carrega
sondas nativas de processo.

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

`readProcessLifetime(pid)` retorna `alive` com uma identidade opaca, `dead`
quando a observação nativa comprova a ausência do PID ou `unknown` quando não
consegue estabelecer nenhum dos dois. As comparações retornam `same`,
`different` ou `unknown`. Nunca interprete uma observação `unknown` como
permissão para assumir os recursos de outro processo.

O Linux usa o UUID de boot do kernel e os ticks de início do processo. O macOS
usa o UUID da sessão de boot e o nascimento nativo do processo em UTC. Nascimentos
legados em horário local não podem comprovar a substituição de um processo apenas
por um timestamp alterado. Essas sondas ainda não oferecem suporte ao Windows.
O mesmo subcaminho também exporta auxiliares de boot do host e do macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` e
`formatDarwinProcessLifetime`. Mantenha decisões de política, limpeza e ciclo
de vida no chamador.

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

`arrify` é a que você mais vai usar — unificando argumentos "único ou vários"
em um array consistente.

## Uso em toda a stack {#use-across-the-stack}

- Os hooks de ciclo de vida do Titan usam `delay` para drenagem graciosa.
- O middleware do Netron usa `retry` para erros transitórios.
- O daemon do Omnitron usa `TimedMap` para o cache de tokens.
- `titan-cache` traz seu próprio LRU, mas usa `TimedMap` para estruturas auxiliares.
- `titan-events` usa `defer` para o padrão requisição/resposta.

## Veja também {#see-also}

- [eventemitter](./eventemitter.md) — utilitário irmão, padrões de emissão assíncrona
- [cuid](./cuid.md) — geração de IDs
- [msgpack](./msgpack.md) — formato de transmissão
