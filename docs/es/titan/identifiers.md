---
sidebar_position: 6
id: "es/titan/identifiers"
slug: "/es/docs/titan/identifiers"
title: "Identificadores"
description: "Qué generador de ID utilizar y por qué el predeterminado está ordenado por tiempo."
locale: "es"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Identificadores {#identifiers}

`@omnitron-dev/titan/utils` incluye ocho generadores de ID. Se diferencian en lo que
garantizan, y las diferencias importan sobre todo cuando el ID se convierte en una
clave de base de datos.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — el valor predeterminado para filas almacenadas {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 según RFC 9562: una marca de tiempo en milisegundos de 48 bits, una
versión de 4 bits, un contador de 12 bits, una variante de 2 bits y 62 bits de
aleatoriedad (128 bits en total). De esto se derivan dos propiedades, y vale la
pena tener ambas.

**Se ordena por tiempo de creación como una cadena.** `01a07bd1-66a7-7c7a-…` —
el hexadecimal inicial es la marca de tiempo, por lo que el orden léxico es orden
cronológico. Un B-tree indexado sobre él añade entradas por un extremo en lugar
de escribir en páginas aleatorias, lo cual es la diferencia entre una página hoja
caliente y un índice disperso. Una clave primaria UUIDv4 renuncia a esa localidad
a cambio de nada.

**Es monótono dentro de un proceso.** En el mismo milisegundo, el contador se
incrementa (4096 por ms). Al desbordarse el contador, la marca de tiempo avanza
en uno en lugar de repetirse — así que el orden se mantiene incluso bajo una
ráfaga más rápida que el reloj.

Medido, no inferido: 20 000 llamadas consecutivas salen ya ordenadas, sin
duplicados.

La aleatoriedad proviene de `node:crypto`, extraída de un grupo de 640 bytes que
se rellena cada ~64 ID, por lo que una ráfaga paga una sola llamada al sistema
en lugar de sesenta y cuatro.

`generateUuid()` es un alias para este generador. Prefiere el nombre explícito —
`Uuid` por sí solo se interpreta como «v4» para la mayoría de las personas, y la
versión es justamente el punto clave.

## El resto {#the-rest}

| Función                     | Formato                        | Uso                                                    |
| --------------------------- | ------------------------------ | ------------------------------------------------------ |
| `generateResolutionId()`    | `res_` + 32 hex (de un v7)     | una resolución de DI — también ordenada por tiempo     |
| `generateConnectionId()`    | `conn_` + 16 hex               | una conexión de transporte                             |
| `generateTraceId()`         | 32 hex                         | trace-id de W3C Trace Context                          |
| `generateSpanId()`          | 16 hex                         | span-id de W3C Trace Context                           |
| `generateLockValue()`       | 32 hex                         | el valor de cercado de un bloqueo distribuido          |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | cualquier otra cosa que requiera una etiqueta legible  |

Las longitudes de trace y span no son una elección de estilo: W3C Trace Context
las fija en 16 y 8 bytes, por lo que cualquier consumidor de la cabecera rechaza
un valor de otra longitud.

`generateLockValue()` es aleatorio en lugar de ordenado por tiempo de forma
intencionada. Un valor de bloqueo se compara por igualdad al liberarse — la idea
es que nadie pueda adivinarlo ni reconstruirlo, y ordenarlo sería una invitación
a intentarlo.

## Cómo elegir {#choosing}

Usa `generateUuidV7()` para cualquier dato que termine en una tabla. Usa un ID
hexadecimal con prefijo para elementos que viven en memoria o en una línea de
registro, donde a una persona que lo lee le resulta útil ver qué tipo de
elemento es. Usa los helpers de trace y span únicamente para su protocolo.

Para IDs seguros para URL más cortos que un UUID — un enlace para compartir, un
identificador público — consulta [`@omnitron-dev/cuid`](../utilities/cuid.md):
16 caracteres en base36 frente a los 36 de un UUID, sin guiones que escapar ni
que se pierdan al hacer doble clic.

Lo que sacrificas es el ordenamiento, y vale la pena ser exacto sobre el motivo.
`cuid()` introduce `Date.now()` (junto con una sal, un contador y una huella del
host) en SHA3-512 y emite una letra inicial aleatoria seguida de un segmento en
base36 de ese resumen hash — no se incrusta ninguna subcadena de marca de tiempo
en el ID, por lo que los IDs consecutivos no se ordenan cronológicamente.
Medido: 5 000 seguidos salen desordenados, mientras que 20 000 UUIDv7 salen ya
ordenados.

También sacrificas el *formato*: una columna `uuid` en Postgres y todas las
herramientas que reconocen esa forma.

Así que: cuid donde el ID sea leído o escrito por una persona,
`generateUuidV7()` donde sea una clave.
