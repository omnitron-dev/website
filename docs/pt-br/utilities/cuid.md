---
sidebar_position: 3
id: "pt-br/utilities/cuid"
slug: "/pt-br/docs/utilities/cuid"
title: "Utilitário cuid"
description: "IDs únicos seguros para URL e resistentes a colisões para sistemas distribuídos."
locale: "pt-br"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Gerador de identificadores únicos rápido e resistente a colisões. Seguro para URLs,
opaco e não ordenado, adequado para sistemas distribuídos onde é necessária
a geração de IDs sem coordenação.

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

- `cuid()` — gera um ID (padrão de 16 caracteres).
- `isCuid(id)` — verificação barata de validade (primeiro caractere `a-z`, restante `[a-z0-9]`, comprimento de 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — retorna uma closure
  que gera IDs com comprimento, fingerprint ou semente de contador personalizados. Mantenha `length`
  entre `2..32` se os IDs gerados forem validados com `isCuid()` (valores
  acima de `32` excedem o comprimento máximo de `isCuid()`).

## Propriedades {#properties}

| Propriedade | Valor |
| ----------- | ----- |
| Comprimento | 16 caracteres (padrão; configurável via `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (seguro para URLs, insensível a maiúsculas/minúsculas) |
| Baseado em tempo | Sim — `Date.now()` + um contador por processo alimentam o hash, mas a saída é um resumo SHA3-512, **não** um prefixo literal de tempo |
| Resistente a colisões | Hash de tempo + salt por chamada + contador monotônico + fingerprint por processo |
| Previsível | Não — saída de hash com salt |
| Velocidade | ~3M IDs/s em CPUs modernas |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

O primeiro caractere é uma letra aleatória `a–z`; o restante é um resumo
SHA3-512 em base36 do timestamp, de um salt por chamada, de um contador monotônico e de um
fingerprint por processo. **Não** existe nenhuma substring literal de tempo ou contador que você possa
extrair de volta — os IDs são completamente não ordenados.

## Quando usar cuid {#when-to-use-cuid}

- **Chaves primárias distribuídas** — gere no cliente, envie ao
  servidor, sem ida e volta de coordenação.
- **IDs públicos** — curtos o suficiente para URLs e opacos o bastante
  para não vazar informações de ordenação ou escala.
- **Identificadores opacos e sem coordenação** — gere em qualquer lugar
  sem um alocador central e sem expor contagens de linhas ou
  ordem de inserção.

## Quando NÃO usar cuid {#when-not-to-use-cuid}

- **Aleatoriedade criptográfica** — o cuid é resistente a colisões, mas
  não é criptograficamente aleatório. Para tokens de sessão ou chaves de API,
  use `crypto.randomBytes`.
- **Chaves ordenáveis lexicograficamente por tempo** — a saída é um hash com salt,
  não um prefixo temporal ordenável. Ordenar por cuid **não** produz
  ordem cronológica. Use um esquema snowflake/ULID se você precisar disso.
- **IDs numéricos** — o cuid é uma string. Se você precisa de chaves
  primárias inteiras, use um esquema estilo snowflake.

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

O cliente gera uma chave e tenta novamente em caso de erro de rede usando a
mesma chave — o servidor remove duplicatas.

### Padrão de banco de dados {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

A maioria dos repositórios define colunas de ID como cuid por padrão; você quase nunca
os gera manualmente para inserções.

## Desempenho {#performance}

| Cenário | Taxa de transferência |
| ------- | --------------------- |
| CPU moderna em thread única | ~3M IDs/s |
| Dentro de loop intenso (sem I/O) | ~5M+ IDs/s |
| Entre processos (contador por processo reinicia) | linear, sem contenção |

O gerador é stateless do ponto de vista do chamador — sem
contenção de bloqueios entre chamadas.

## Onde é usado na stack {#where-its-used-in-the-stack}

- **`titan-database`** — padrão para chaves primárias de repositórios.
- **Omnitron** — IDs internos de requisição, IDs de processo, IDs de execução.
- **`titan-pm`** — IDs de pool de workers.
- **`titan-events`** — IDs de mensagens.

## Veja também {#see-also}

- [common](./common.md) — utilitário irmão (predicados, promises, …)
- [titan-database](../titan/modules/database.mdx) — principal caso de uso do cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa criptográfica quando a resistência a colisões não for suficiente
