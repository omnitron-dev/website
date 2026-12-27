---
sidebar_position: 6
id: "es/titan/identifiers"
slug: "/es/docs/titan/identifiers"
title: "Identificadores"
description: "Qué generador de ID usar en cada caso y por qué el predeterminado se ordena por tiempo."
locale: "es"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Identificadores {#identifiers}

`@omnitron-dev/titan/utils` incluye ocho generadores de ID. Difieren en lo que garantizan, y las diferencias importan especialmente cuando el ID se convierte en una clave de base de datos.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — el valor predeterminado para filas almacenadas {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 conforme al RFC 9562: una marca de tiempo en milisegundos de 48 bits, seguida de un contador de 12 bits y 74 bits de aleatoriedad. De esto se derivan dos propiedades, y ambas resultan muy valiosas.

**Se ordena por tiempo de creación como cadena de texto.** `01a07bd1-66a7-7c7a-…` — el prefijo hexadecimal es la marca de tiempo, por lo que el orden lexicográfico coincide con el orden cronológico. Un árbol B indexado con este valor añade registros en un extremo en lugar de escribir en páginas aleatorias, lo cual marca la diferencia entre una página hoja activa y un índice disperso. Una clave primaria UUIDv4 renuncia a esa localidad sin obtener nada a cambio.

**Es monótono dentro de un mismo proceso.** En el mismo milisegundo, el contador se incrementa (4096 por ms). Si el contador se desborda, la marca de tiempo avanza en uno en lugar de repetirse, por lo que el orden se mantiene incluso ante una ráfaga más rápida que el reloj.

Medido, no inferido: 20 000 llamadas consecutivas salen ya ordenadas y sin duplicados.

La aleatoriedad proviene de `node:crypto`, extraída de un pool de 640 bytes que se rellena cada ~64 ID, de modo que una ráfaga paga una sola llamada al sistema en lugar de sesenta y cuatro.

`generateUuid()` es un alias de este generador. Prefiere el nombre explícito: `Uuid` por sí solo suele interpretarse como «v4», y la versión es precisamente lo fundamental.

## El resto {#the-rest}

| Función                     | Formato                         | Para                                                    |
| --------------------------- | ------------------------------- | ------------------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 hex (de un v7)      | una resolución de DI — también ordenada por tiempo      |
| `generateConnectionId()`    | `conn_` + 16 hex                | una conexión de transporte                              |
| `generateTraceId()`         | 32 hex                          | trace-id de W3C Trace Context                           |
| `generateSpanId()`          | 16 hex                          | span-id de W3C Trace Context                            |
| `generateLockValue()`       | 32 hex                          | el valor de *fencing* de un bloqueo distribuido         |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex            | cualquier otro elemento que requiera una etiqueta legible |

Las longitudes de traza y span no son una elección de estilo: W3C Trace Context las fija en 16 y 8 bytes, de modo que cualquier consumidor de la cabecera rechazará un valor con otra longitud.

`generateLockValue()` es aleatorio en lugar de ordenado por tiempo de forma intencionada. Un valor de bloqueo se compara por igualdad al liberarlo: el objetivo es que nadie pueda adivinarlo ni reconstruirlo, y el orden sería una invitación a intentarlo.

## Cómo elegir {#choosing}

Usa `generateUuidV7()` para todo lo que acabe en una tabla. Usa un ID hexadecimal con prefijo para elementos que viven en memoria o en una línea de registro, donde a una persona que lo lee le resulta útil ver qué tipo de entidad es. Usa los helpers de traza y span únicamente para su protocolo.

Para IDs aptos para URL y más cortos que un UUID —un enlace compartido, un identificador público—, consulta [`@omnitron-dev/cuid`](../utilities/cuid.md): 16 caracteres en base36 frente a los 36 de un UUID, sin guiones que escapar ni perder al hacer doble clic.

Lo que se pierde es el ordenamiento, y conviene ser preciso sobre el motivo. Un cuid SÍ incluye una marca de tiempo en base36, pero detrás de una letra inicial aleatoria, por lo que los IDs consecutivos no se ordenan cronológicamente. Medido: 5 000 seguidos salen desordenados, mientras que 20 000 UUIDv7 salen ya ordenados.

También se pierde el *formato*: una columna `uuid` en Postgres y todas las herramientas que reconocen esa estructura.

En resumen: cuid cuando una persona vaya a leer o escribir el ID; `generateUuidV7()` cuando sea una clave.
