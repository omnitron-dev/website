---
sidebar_position: 6
id: "es/titan/identifiers"
slug: "/es/docs/titan/identifiers"
title: "Identificadores"
description: "Qué generador de ID usar en cada caso y por qué el predeterminado está ordenado por tiempo."
locale: "es"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Identificadores {#identifiers}

`@omnitron-dev/titan/utils` incluye ocho generadores de ID. Difieren en lo que
garantizan, y esas diferencias importan sobre todo cuando el ID se convierte en una clave de base de datos.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — el valor predeterminado para filas almacenadas {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 según la especificación RFC 9562: una marca de tiempo en milisegundos de 48 bits, una versión de 4 bits, un
contador de 12 bits, una variante de 2 bits y 62 bits de aleatoriedad (128 bits en total). De aquí se derivan dos
propiedades, y ambas resultan muy útiles.

**Se ordena por tiempo de creación como cadena de texto.** `01a07bd1-66a7-7c7a-…` — el prefijo
hexadecimal es la marca de tiempo, por lo que el orden lexicográfico coincide con el orden cronológico. Un árbol B
indexado por este valor añade al final de un extremo en lugar de escribir en páginas aleatorias, lo cual marca la
diferencia entre una página hoja caliente y un índice disperso. Una clave primaria UUIDv4
desperdicia esa localidad sin motivo.

**Es monótono dentro de un mismo proceso.** En el mismo milisegundo, el contador se incrementa
(4096 por ms). Si el contador se desborda, la marca de tiempo avanza en uno en lugar de
repetirse, de modo que el orden se mantiene incluso bajo ráfagas más rápidas que el reloj.

Medido, no inferido: 20 000 llamadas consecutivas salen ya ordenadas, sin
duplicados.

La aleatoriedad proviene de `node:crypto`, extraída de un pool de 640 bytes que se rellena
cada ~64 ID, por lo que una ráfaga paga una sola llamada al sistema en lugar de sesenta y cuatro.

`generateUuid()` es un alias de este generador. Es preferible usar el nombre explícito: `Uuid`
a secas suele interpretarse como «v4» para la mayoría de las personas, y la versión es precisamente lo fundamental.

## El resto {#the-rest}

| Función                      | Formato                        | Para                                                       |
| ---------------------------- | ------------------------------ | ---------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (de un v7)     | una resolución de DI — también ordenada por tiempo         |
| `generateConnectionId()`     | `conn_` + 16 hex               | una conexión de transporte                                 |
| `generateTraceId()`          | 32 hex                         | trace-id de W3C Trace Context                              |
| `generateSpanId()`           | 16 hex                         | span-id de W3C Trace Context                               |
| `generateLockValue()`        | 32 hex                         | el valor de aislamiento (fencing) de un bloqueo distribuido |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex           | cualquier otra cosa que requiera una etiqueta legible      |

Las longitudes de trace y span no son una elección de estilo: W3C Trace Context las fija
en 16 y 8 bytes, por lo que cualquier consumidor de la cabecera rechazará un valor de otra longitud.

`generateLockValue()` es aleatorio en lugar de ordenado por tiempo de forma intencionada. Un valor de bloqueo
se compara por igualdad al liberarse; la idea es que nadie pueda
adivinarlo ni reconstruirlo, y ordenarlo sería una invitación a intentarlo.

## Cómo elegir {#choosing}

Usa `generateUuidV7()` para cualquier dato que termine en una tabla. Usa un ID hexadecimal con prefijo
para elementos que viven en memoria o en una línea de registro, donde a una persona que lo lee
le resulta útil ver qué tipo de elemento es. Usa los helpers de trace y span
únicamente para su protocolo.

Para ID aptos para URL y más cortos que un UUID —un enlace para compartir, un identificador público—, consulta
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caracteres en base36 frente a
los 36 de un UUID, sin guiones que escapar o perder al hacer doble clic.

Lo que se pierde es el orden, y conviene ser preciso sobre el motivo. Un cuid
SÍ incorpora una marca de tiempo en base36, pero detrás de una letra inicial aleatoria, de modo que
los ID consecutivos no se ordenan cronológicamente. Medido: 5 000 seguidos salen
desordenados, mientras que 20 000 UUIDv7 salen ya ordenados.

También se pierde el *formato*: una columna `uuid` en Postgres y todas las herramientas que
reconocen esa estructura.

Así que: cuid cuando el ID lo vaya a leer o escribir una persona, y `generateUuidV7()` cuando
sea una clave.
