---
sidebar_position: 3
id: "pt-br/utilities/cuid"
slug: "/pt-br/docs/utilities/cuid"
title: "Utilitário cuid"
description: "IDs únicos seguros para URL e resistentes a colisões para sistemas distribuídos."
locale: "pt-br"
canonicalId: "utilities/cuid"
canonicalSha256: "7a3d8289f3574e9e"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Gerador de identificadores únicos rápido e resistente a colisões. Seguro para URLs,
opaco e não ordenado, adequado para sistemas distribuídos nos quais
a geração de IDs sem coordenação é necessária.

Verificado em `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — gera um ID (16 caracteres por padrão).
- `isCuid(id)` — verificação rápida de validade (primeiro caractere `a-z`, restante `[a-z0-9]`, comprimento de 2 a 32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — retorna uma closure
  que gera IDs com comprimento / fingerprint / semente de contador personalizados. Mantenha `length`
  entre `2..32` se os IDs gerados forem validados com `isCuid()` (valores
  acima de `32` excedem o comprimento máximo de `isCuid()`).

## Propriedades {#properties}

| Propriedade | Valor |
| ----------- | ----- |
| Comprimento | 16 caracteres (padrão; configurável via `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (seguro para URLs, insensível a maiúsculas e minúsculas) |
| Baseado em tempo | Sim — `Date.now()` + um contador por processo alimentam o hash, mas a saída é um resumo SHA3-512, **não** um prefixo literal de tempo |
| Resistente a colisões | Hash de tempo + salt por chamada + contador monotônico + fingerprint por processo |
| Previsível | Não — saída de hash com salt |
| Velocidade | ~3M de IDs/s em CPUs modernas |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

O primeiro caractere é uma letra aleatória `a–z`; o restante é um resumo
SHA3-512 em base36 do timestamp, um salt por chamada, um contador monotônico e um
fingerprint por processo. **Não** há nenhuma substring literal de tempo/contador que você possa
extrair de volta — os IDs são completamente não ordenados.

## Quando usar o cuid {#when-to-use-cuid}

- **Chaves primárias distribuídas** — gere no cliente, envie para
  o servidor, sem ida e volta de coordenação.
- **IDs expostos publicamente** — curtos o suficiente para URLs, opacos o suficiente
  para não vazar informações de ordenação ou escala.
- **Identificadores opacos e sem coordenação** — gere em qualquer lugar
  sem um alocador central e sem vazar contagens de linhas ou
  ordem de inserção.

## Quando NÃO usar o cuid {#when-not-to-use-cuid}

- **Aleatoriedade criptográfica** — o cuid é resistente a colisões, mas
  não é criptograficamente aleatório. Para tokens de sessão / chaves de API,
  use `crypto.randomBytes`.
- **Chaves ordenáveis lexicograficamente por tempo** — a saída é um hash com salt,
  não um prefixo de tempo ordenável. Ordenar por cuid **não** produz
  ordem cronológica. Use um esquema snowflake/ULID se você precisar disso.
- **IDs numéricos** — o cuid é uma string. Se você precisar de chaves
  primárias inteiras, use um esquema no estilo snowflake.

## Exemplos {#examples}

### Gerar IDs para entidades {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### IDs de requisição {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Chaves de idempotência {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

O cliente gera uma chave, tenta novamente em caso de erro de rede usando a
mesma chave — o servidor faz a deduplicação.

### Padrão de banco de dados {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` não depende de `@omnitron-dev/cuid` — seu
auxiliar integrado de ID de banco de dados é `UUID_V7_DEFAULT` do PostgreSQL (`uuid_v7()`)
pareado com `generateUuidV7()` de `@omnitron-dev/titan/utils`. Gere
valores `cuid()` explicitamente no código da aplicação quando quiser identificadores
de string curtos e seguros para URLs.

## Desempenho {#performance}

| Cenário | Taxa de transferência |
| ------- | --------------------- |
| CPU moderna em thread única | ~3M de IDs/s |
| Em hot loop (sem E/S) | ~5M+ de IDs/s |
| Entre processos (contadores por processo são reiniciados) | linear, sem contenção |

O gerador é stateless do ponto de vista do chamador — sem
contenção de bloqueio entre chamadas.

## Onde é usado na stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — identificadores de correlação e de requisição
  no lado do cliente (o consumidor interno do pacote na `v0.4.51`).
- **Código da aplicação** — IDs seguros para URLs e compartilháveis por humanos (menores que um
  UUID de 36 caracteres). Pacotes Titan/Omnitron no lado do servidor usam `generateUuidV7()` de
  `@omnitron-dev/titan/utils` ou UUIDs de `node:crypto` para linhas armazenadas e
  IDs internos em vez de depender de `@omnitron-dev/cuid`.

## Veja também {#see-also}

- [common](./common.md) — utilitário irmão (predicados, promises, …)
- [titan-database](../titan/modules/database.mdx) — chaves primárias de banco de dados (usa `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa criptográfica quando a resistência a colisões não é suficiente
