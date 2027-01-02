---
sidebar_position: 3
id: "pt-br/utilities/cuid"
slug: "/pt-br/docs/utilities/cuid"
title: "Identificadores únicos cuid"
description: "IDs únicos seguros para URL e resistentes a colisões para sistemas distribuídos."
locale: "pt-br"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Gerador de identificadores únicos rápido e resistente a colisões. Seguro para
URL, opaco e não ordenado, adequado para sistemas distribuídos onde a geração
de IDs sem coordenação é necessária.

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
- `isCuid(id)` — verificação rápida de validade (primeiro caractere `a-z`, restante `[a-z0-9]`, comprimento entre 2 e 32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — retorna uma
  closure que gera IDs com comprimento, fingerprint e semente de contador
  personalizados. Mantenha `length` entre `2..32` se os IDs gerados forem
  validados com `isCuid()` (valores acima de `32` excedem o comprimento máximo
  aceito por `isCuid()`).

## Propriedades {#properties}

| Propriedade | Valor |
| -------- | ----- |
| Comprimento | 16 caracteres (padrão; configurável via `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (seguro para URL, insensível a maiúsculas/minúsculas) |
| Baseado em tempo | Sim — `Date.now()` + um contador por processo alimentam o hash, mas a saída é um resumo SHA3-512, **não** um prefixo literal de tempo |
| Resistente a colisões | Hash de tempo + salt por chamada + contador monotônico + fingerprint por processo |
| Previsível | Não — saída de hash com salt |
| Velocidade | ~3M IDs/seg em CPUs modernas |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

O primeiro caractere é uma letra aleatória `a–z`; o restante é um resumo
SHA3-512 em base36 do timestamp, um salt por chamada, um contador monotônico e
um fingerprint por processo. **Não** há nenhuma substring literal de tempo ou
contador que você possa extrair de volta — os IDs são totalmente não ordenados.

## Quando usar cuid {#when-to-use-cuid}

- **Chaves primárias distribuídas** — gere no cliente e envie ao
  servidor sem viagens de ida e volta para coordenação.
- **IDs expostos publicamente** — curtos o suficiente para URLs e opacos o
  bastante para não vazar informações de ordenação ou escala.
- **Identificadores opacos e sem coordenação** — gere em qualquer lugar sem
  um alocador central e sem revelar a contagem de linhas ou a ordem de
  inserção.

## Quando NÃO usar cuid {#when-not-to-use-cuid}

- **Aleatoriedade criptográfica** — o cuid é resistente a colisões, mas não é
  criptograficamente aleatório. Para tokens de sessão ou chaves de API, use
  `crypto.randomBytes`.
- **Chaves ordenáveis lexicograficamente por tempo** — a saída é um hash com
  salt, não um prefixo temporal ordenável. Ordenar por cuid **não** resulta em
  ordem cronológica. Use um esquema snowflake/ULID se precisar disso.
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

O cliente gera uma chave e, em caso de erro de rede, tenta novamente usando a
mesma chave — o servidor realiza a deduplicação.

### Padrão de banco de dados {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

A maioria dos repositórios define colunas de ID com cuid como padrão; você quase
nunca precisa gerá-los manualmente para inserções.

## Desempenho {#performance}

| Cenário | Vazão |
| -------- | ---------- |
| CPU moderna em thread única | ~3M IDs/seg |
| Dentro de um hot loop (sem I/O) | ~5M+ IDs/seg |
| Entre processos (contadores por processo reiniciam) | linear, sem contenção |

O gerador é stateless do ponto de vista do chamador — sem contenção de locks
entre chamadas.

## Onde é usado na stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — identificadores de correlação e de
  requisição no lado do cliente (consumidor interno do pacote na `v0.4.48`).
- **Código de aplicação** — IDs seguros para URL e fáceis de compartilhar (mais
  curtos do que um UUID de 36 caracteres). Os pacotes Titan/Omnitron no servidor
  usam `generateUuidV7()` de `@omnitron-dev/titan/utils` ou UUIDs de
  `node:crypto` para linhas armazenadas e IDs internos em vez de depender de
  `@omnitron-dev/cuid`.

## Veja também {#see-also}

- [common](./common.md) — utilitário irmão (predicados, promises, …)
- [titan-database](../titan/modules/database.mdx) — caso de uso principal para o cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa criptográfica quando a resistência a colisões não é suficiente
