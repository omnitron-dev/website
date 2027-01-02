---
sidebar_position: 6
id: "pt-br/titan/identifiers"
slug: "/pt-br/docs/titan/identifiers"
title: "Identificadores"
description: "Qual gerador de ID usar e por que o padrão é ordenado por tempo."
locale: "pt-br"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Identificadores {#identifiers}

`@omnitron-dev/titan/utils` inclui oito geradores de ID. Eles diferem no que
garantem, e as diferenças importam mais onde o ID se torna uma chave de banco de dados.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — o padrão para linhas armazenadas {#generateuuidv7--the-default-for-stored-rows}

Um UUIDv7 conforme a RFC 9562: um timestamp de 48 bits em milissegundos, uma versão de 4 bits, um
contador de 12 bits, uma variante de 2 bits e 62 bits de aleatoriedade (128 bits no total). Duas
propriedades decorrem disso, e vale a pena ter ambas.

**Ele ordena por horário de criação como uma string.** `01a07bd1-66a7-7c7a-…` — o prefixo
hexadecimal é o timestamp, portanto a ordem lexicográfica é a ordem cronológica. Uma árvore B (B-tree)
indexada por ele anexa em um dos lados em vez de gravar em páginas aleatórias, o que faz a
diferença entre uma página-folha quente e um índice fragmentado. Uma chave primária UUIDv4
abre mão dessa localidade por nada.

**Ele é monotônico dentro de um processo.** No mesmo milissegundo, o contador é incrementado
(4096 por ms). Em caso de estouro do contador, o timestamp avança em um em vez de
se repetir — mantendo a ordenação mesmo sob uma rajada mais rápida que o relógio.

Medido, não inferido: 20 000 chamadas consecutivas saem já ordenadas, sem
duplicatas.

A aleatoriedade vem de `node:crypto`, extraída de um pool de 640 bytes reabastecido
a cada ~64 IDs, de modo que uma rajada paga uma syscall em vez de sessenta e quatro.

`generateUuid()` é um alias para esta função. Prefira o nome explícito — `Uuid`
sozinho soa como "v4" para a maioria das pessoas, e a versão é justamente o ponto principal.

## Os demais {#the-rest}

| Função                      | Formato                         | Para                                                |
| --------------------------- | ------------------------------- | --------------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 hex (de um v7)      | uma resolução de DI — também ordenada por tempo     |
| `generateConnectionId()`    | `conn_` + 16 hex                | uma conexão de transporte                           |
| `generateTraceId()`         | 32 hex                          | trace-id do W3C Trace Context                       |
| `generateSpanId()`          | 16 hex                          | span-id do W3C Trace Context                        |
| `generateLockValue()`       | 32 hex                          | o valor de cercamento de um bloqueio distribuído    |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex            | qualquer outra coisa que precise de uma tag legível |

As larguras de trace e span não são uma escolha de estilo: o W3C Trace Context as fixa
em 16 e 8 bytes, portanto um valor de qualquer outro comprimento é rejeitado por todos os consumidores
do cabeçalho.

`generateLockValue()` é aleatório em vez de ordenado por tempo de propósito. Um valor de
bloqueio (lock) é comparado por igualdade na liberação — o objetivo é que ninguém consiga
adivinhá-lo ou reconstruí-lo, e a ordenação seria um convite para tentar.

## Como escolher {#choosing}

Use `generateUuidV7()` para qualquer coisa que vá parar em uma tabela. Use um ID hexadecimal com prefixo
para coisas que vivem em memória ou em uma linha de log, onde um humano lendo o registro
se beneficia de enxergar que tipo de coisa ele é. Use os auxiliares de trace e span
apenas para o protocolo deles.

Para IDs seguros para URL mais curtos que um UUID — um link de compartilhamento, um identificador público — veja
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caracteres base36 contra os
36 de um UUID, sem hifens para escapar ou perder em um clique duplo.

O que você perde é a ordenação, e vale ser exato sobre o porquê. `cuid()`
alimenta `Date.now()` (junto com um salt, contador e impressão digital do host) no
SHA3-512 e emite uma letra inicial aleatória seguida de uma fatia em base36 desse
resumo de hash — nenhuma substring de timestamp é incorporada ao ID, portanto IDs consecutivos
não ficam em ordem cronológica. Medido: 5 000 seguidos saem
fora de ordem, enquanto 20 000 UUIDv7 saem já ordenados.

Você também perde o *formato*: uma coluna `uuid` no Postgres e toda ferramenta que
reconhece essa estrutura.

Portanto: cuid onde o ID é lido ou digitado por uma pessoa, `generateUuidV7()` onde ele
é uma chave.
