---
sidebar_position: 6
id: "pt-br/titan/identifiers"
slug: "/pt-br/docs/titan/identifiers"
title: "Identificadores"
description: "Qual gerador de ID escolher e por que o padrão é ordenado por tempo."
locale: "pt-br"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Identificadores {#identifiers}

`@omnitron-dev/titan/utils` oferece oito geradores de ID. Eles diferem no que
garantem, e essas diferenças importam principalmente quando o ID se torna uma chave de banco de dados.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — o padrão para linhas armazenadas {#generateuuidv7--the-default-for-stored-rows}

Um UUIDv7 da RFC 9562: um timestamp de 48 bits em milissegundos, depois um contador de 12 bits e, em seguida,
74 bits de aleatoriedade. Duas propriedades decorrem disso, e vale a pena ter ambas.

**Ordena por tempo de criação como uma string.** `01a07bd1-66a7-7c7a-…` — os dígitos hexadecimais
iniciais são o timestamp, portanto a ordem lexical é a ordem cronológica. Uma árvore B indexada
por ele anexa entradas em uma única extremidade em vez de gravar em páginas aleatórias, o que faz a
diferença entre uma página-folha quente e um índice espalhado. Uma chave primária UUIDv4
abre mão dessa localidade sem ganhar nada em troca.

**É monotônico dentro de um processo.** No mesmo milissegundo, o contador é incrementado
(4096 por ms). Quando o contador estoura, o timestamp avança em uma unidade em vez de
repetir — assim, a ordenação se mantém mesmo sob um pico mais rápido que o relógio.

Medido, não inferido: 20 000 chamadas consecutivas saem já ordenadas, sem
duplicatas.

A aleatoriedade vem de `node:crypto`, extraída de um pool de 640 bytes reabastecido
a cada ~64 IDs, de modo que um pico paga uma syscall em vez de sessenta e quatro.

`generateUuid()` é um alias para este gerador. Prefira o nome explícito — `Uuid`
sozinho soa como "v4" para a maioria das pessoas, e a versão é justamente o ponto principal.

## Os demais {#the-rest}

| Função                      | Formato                        | Para                                               |
| --------------------------- | ------------------------------ | -------------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 hex (de um v7)     | uma resolução de DI — também ordenado por tempo    |
| `generateConnectionId()`    | `conn_` + 16 hex               | uma conexão de transporte                          |
| `generateTraceId()`         | 32 hex                         | trace-id do W3C Trace Context                      |
| `generateSpanId()`          | 16 hex                         | span-id do W3C Trace Context                       |
| `generateLockValue()`       | 32 hex                         | o valor de fencing de um lock distribuído          |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | qualquer outra coisa que precise de uma tag legível |

As larguras de trace e span não são uma escolha de estilo: o W3C Trace Context as fixa
em 16 e 8 bytes, portanto um valor de qualquer outro comprimento é rejeitado por todos os consumidores
do cabeçalho.

`generateLockValue()` é aleatório em vez de ordenado por tempo de propósito. Um valor de
lock é comparado por igualdade ao ser liberado — o objetivo é que ninguém consiga
adivinhá-lo ou reconstruí-lo, e a ordenação seria um convite para tentar.

## Como escolher {#choosing}

Use `generateUuidV7()` para qualquer coisa que vá parar em uma tabela. Use um ID hexadecimal com prefixo
para itens que vivem em memória ou em uma linha de log, onde um humano lendo se
beneficia de ver que tipo de coisa é aquela. Use os helpers de trace e span
apenas para o respectivo protocolo.

Para IDs seguros para URL e mais curtos que um UUID — um link de compartilhamento, um identificador público — veja
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caracteres em base36 contra os 36 de um
UUID, sem hifens para escapar ou perder em um clique duplo.

O que você perde é a ordenação, e vale ser exato sobre o porquê. Um cuid
*incorpora*, sim, um timestamp em base36 — mas atrás de uma letra inicial aleatória, portanto
IDs consecutivos não ordenam cronologicamente. Medido: 5 000 em sequência saem
fora de ordem, enquanto 20 000 UUIDv7s saem já ordenados.

Você também perde o *formato*: uma coluna `uuid` no Postgres e toda ferramenta que
reconhece esse formato.

Portanto: cuid onde o ID é lido ou digitado por uma pessoa, `generateUuidV7()` onde ele
é uma chave.
