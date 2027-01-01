---
sidebar_position: 6
id: "pt-br/titan/identifiers"
slug: "/pt-br/docs/titan/identifiers"
title: "Identificadores"
description: "Qual gerador de ID escolher e por que o padrão é ordenado por tempo."
locale: "pt-br"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Identificadores {#identifiers}

`@omnitron-dev/titan/utils` traz oito geradores de ID. Eles diferem no que
garantem, e as diferenças importam mais onde o ID se torna uma chave de banco de dados.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — o padrão para linhas armazenadas {#generateuuidv7--the-default-for-stored-rows}

Um UUIDv7 conforme a RFC 9562: um timestamp em milissegundos de 48 bits, uma versão de 4 bits, um
contador de 12 bits, uma variante de 2 bits e 62 bits de aleatoriedade (128 bits no total). Duas
propriedades decorrem disso, e vale a pena ter ambas.

**Ele ordena por tempo de criação como string.** `01a07bd1-66a7-7c7a-…` — o prefixo
hexadecimal é o timestamp, portanto a ordem lexical corresponde à ordem cronológica. Uma árvore B indexada
por ele anexa entradas em uma ponta em vez de gravar em páginas aleatórias, o que faz a
diferença entre uma página-folha quente e um índice fragmentado. Uma chave primária UUIDv4
abre mão dessa localidade sem nenhum benefício.

**Ele é monotônico dentro de um processo.** No mesmo milissegundo, o contador é incrementado
(4096 por ms). Em caso de estouro do contador, o timestamp avança em uma unidade em vez de
se repetir — mantendo a ordenação mesmo sob um pico mais rápido que o relógio.

Medido, não inferido: 20 000 chamadas consecutivas saem já ordenadas, sem
duplicatas.

A aleatoriedade vem de `node:crypto`, extraída de um pool de 640 bytes reabastecido
a cada ~64 IDs, de modo que um pico paga uma única chamada de sistema em vez de sessenta e quatro.

`generateUuid()` é um alias para este gerador. Prefira o nome explícito — `Uuid`
sozinho soa como "v4" para a maioria das pessoas, e a versão é justamente o ponto principal.

## Os demais {#the-rest}

| Função                      | Formato                        | Para                                            |
| --------------------------- | ------------------------------ | ----------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 hex (de um v7)     | uma resolução de DI — também ordenada por tempo |
| `generateConnectionId()`    | `conn_` + 16 hex               | uma conexão de transporte                       |
| `generateTraceId()`         | 32 hex                         | trace-id do W3C Trace Context                   |
| `generateSpanId()`          | 16 hex                         | span-id do W3C Trace Context                    |
| `generateLockValue()`       | 32 hex                         | o valor de fencing de uma trava distribuída     |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | qualquer outra coisa que precise de uma tag legível |

As larguras de trace e span não são uma escolha de estilo: o W3C Trace Context as fixa
em 16 e 8 bytes, portanto qualquer valor com outro comprimento é rejeitado por todos os consumidores
do cabeçalho.

`generateLockValue()` é aleatório em vez de ordenado por tempo propositalmente. O valor de uma trava
é comparado por igualdade ao liberá-la — o objetivo é que ninguém consiga
adivinhá-lo ou reconstruí-lo, e ordenação seria um convite para tentar.

## Escolhendo {#choosing}

Use `generateUuidV7()` para qualquer coisa que vá parar em uma tabela. Use um ID hexadecimal com prefixo
para itens que vivem em memória ou em uma linha de log, onde uma pessoa lendo
se beneficia ao enxergar de que tipo de coisa se trata. Use os helpers de trace e span
apenas para o protocolo deles.

Para IDs seguros para URL e mais curtos que um UUID — um link de compartilhamento, um identificador público — veja
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caracteres base36 contra os 36 de um
UUID, sem hífens para escapar ou perder em um duplo clique.

O que você abre mão é da ordenação, e vale ser exato sobre o porquê. Um cuid
DE FATO incorpora um timestamp em base36 — mas atrás de uma letra inicial aleatória, portanto
IDs consecutivos não são ordenados cronologicamente. Medido: 5 000 em sequência saem
fora de ordem, enquanto 20 000 UUIDv7s saem já ordenados.

Você também abre mão do *formato*: uma coluna `uuid` no Postgres e toda ferramenta que
reconhece essa estrutura.

Portanto: cuid onde o ID é lido ou digitado por uma pessoa, `generateUuidV7()` onde ele
é uma chave.
