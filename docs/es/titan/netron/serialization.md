---
sidebar_position: 7
id: "es/titan/netron/serialization"
slug: "/es/docs/titan/netron/serialization"
title: "Serialización"
description: "msgpack como formato de transmisión: tipos, códecs personalizados y cuándo sobrescribirlos."
locale: "es"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4f10decb33a7ba83"
---

# Serialización {#serialization}

Netron codifica argumentos, resultados y errores RPC con `@omnitron-dev/msgpack`.
Los valores simples usan formatos de transmisión MessagePack. Los tipos de JavaScript y las referencias de servicio de Netron
usan códigos de extensión acordados por ambos pares. Titan y el cliente de navegador de Netron
configuran los mismos contratos de transmisión para estos valores.
[MessagePack y compatibilidad de formato de transmisión](../../utilities/msgpack.md#spec-compliance)

## Qué maneja el serializador de forma nativa {#what-the-serializer-handles-natively}

| Tipo                | Forma de transmisión                   |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | extensión 0, que contiene un byte cero |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) o float (32/64)       |
| `string`            | utf-8 con prefijo de longitud          |
| `Buffer` | bin (bytes sin procesar) |
| Objetos simples     | map                                    |
| Arreglos            | array                                  |

Cualquier otra cosa —`Date`, `BigInt`, `Map`, `Set`, clases personalizadas—
se maneja mediante *tipos registrados* (a continuación).

## Tipos registrados que incluye Titan {#registered-types-titan-ships}

Un tipo registrado ("extensión") es un código de un solo byte emparejado con una
devolución de llamada `encode`/`decode`. Los códigos son de un solo byte, `0..127`, y el
mapa de registro (`registerCommonTypesFor` en `packages/msgpack/src/index.ts`) divide el
rango de esta manera:

- **`119..126`** — tipos de la biblioteca estándar / tiempo de ejecución (los registros de
  tipos comunes).
- **`110..118`** — reservados (`TitanError` se registra aquí, en el
  `110`, por la capa de transmisión de Titan).
- **`100..109`** — cableado interno de proxy/stream de Netron.
- **`1..99`** — libres para tus propios tipos personalizados.

Los tipos comunes registrados por
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Tipo    | Código | Forma de transmisión                                                                |
| ------- | ------ | ----------------------------------------------------------------------------------- |
| `Long`  | `119`  | indicador sin signo + entero de 64 bits (el paquete `long`)                         |
| `BigInt`| `120`  | codificado como una cadena decimal                                                  |
| `RegExp`| `121`  | `source` + `flags`                                                                  |
| `Set`   | `123`  | prefijo de tamaño + cada valor                                                      |
| `Map`   | `124`  | prefijo de tamaño + cada `key`, `value`                                             |
| `Date`  | `125`  | milisegundos de época como `UInt64` (no ISO)                                        |
| `Error` | `126`  | id de error estándar + `name` / `stack` / `message` + campos propios personalizados |

(`122` está reservado y no se usa.)

La capa de transmisión de Titan
(`packages/titan/src/netron/packet/serializer.ts`) registra el resto:

| Tipo              | Código | Notas                                                               |
| ----------------- | ------ | ------------------------------------------------------------------- |
| `TitanError`      | `110`  | `TitanError` estructurado, conservando `name`, `code`, `details` y campos propios (prototipo base `TitanError` al decodificar) |
| `Definition`      | `109`  | Metadatos de definición de servicio (interno)                       |
| `Reference`       | `108`  | Referencia de servicio (cableado interno de proxy)                  |
| `StreamReference` | `107`  | Identificador de stream (interno; consulta [Transmisión (streaming)](./streaming.md)) |

`TitanError` (código `110`) es lo que hace que los errores tipados viajen por la
red intactos. Se registra **antes** que los tipos comunes
(`packages/titan/src/netron/packet/serializer.ts`) precisamente para que su manejador se compruebe antes que el
manejador genérico `Error` (`126`) —`TitanError` extiende `Error`, por lo que el
códec más específico debe prevalecer. Al decodificar, reconstruye un `TitanError` base
que transporta los originales `name`, `code`, `message`, campos de rastreo, cadena `cause`
y campos propios enumerables de la subclase (`serviceId`, `requiredPermission`,
`retryAfter`, …) —los prototipos `instanceof` de subclases no se restauran a través de la
red, por lo que los receptores deben ramificar según `e.code` (o `e.name`). Los seguimientos de pila se **omiten en la transmisión de forma predeterminada**
(`includeStackTraces` en `packages/titan/src/netron/packet/serializer.ts`, política de seguridad T#38) para evitar filtrar
rutas internas del servidor. Los helpers internos `getSerializerErrorOptions()` y
`setSerializerErrorOptions({ includeStackTraces: true })` existen en
`netron/packet/serializer.ts` para diagnósticos internos, y no se reexportan
desde `@omnitron-dev/titan/netron` en `v0.4.49`.

## Tipos personalizados {#custom-types}

Para tipos de dominio que deseas enviar tal cual (conservando la identidad de clase
en el receptor), registra un tipo en el `serializer` compartido.
La firma es **posicional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` debe estar en
`0..127` o `register` lanza un `RangeError`; elige uno en la
banda de usuario **`1..99`**, ya que `100..126` están reservados (consulta las tablas
anteriores). La devolución de llamada `encode` es `(value, buf) => void` y la
devolución de llamada `decode` devuelve el valor reconstruido. `buf` es
un `SmartBuffer`: escribe campos con `serializer.encode(field, buf)` y
léelos de vuelta, en el **mismo orden**, con `serializer.decode(buf)`
(o usa directamente las primitivas tipadas del búfer, como hace el códec integrado
`Date` con `writeUInt64BE`/`readUInt64BE`).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Ambos pares deben acordar el código de extensión y el orden y codificación de
sus campos. Cada par puede vincular el código a su propio constructor. Si solo un lado lo registra,
o los códigos difieren, el receptor no puede reconstruir el valor.

## Cuándo NO usar un códec personalizado {#when-not-to-use-a-custom-codec}

- **Para datos con forma JSON.** Los objetos simples y los arreglos se serializan
  de forma nativa. Un códec personalizado para `User` u `Order` añade sobrecarga
  sin cambiar la semántica.
- **Para tipos de un solo uso.** Los códecs personalizados son infraestructura. Si solo
  un método usa un tipo, simplemente envía un objeto simple y reconstrúyelo
  en el otro lado.
- **Cuando los pares se actualizan de forma independiente.** Un receptor lanza un error ante un código
  de extensión desconocido. Introduce el lector antes de enviar una nueva extensión.

## Límites de carga útil {#payload-limits}

El límite predeterminado de paquete es **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` en `netron/packet/index.ts`), sobrescribible por
transporte mediante la opción `maxPacketSize` (`maxPacketSize` en `netron/transport/types.ts`). Se
comprueba dentro de `decodePacket` **antes** de que se ejecute el decodificador msgpack
(`decodePacket` en el mismo archivo), de modo que una trama demasiado grande no pueda forzar una asignación
temporal equivalente y agotar la memoria del host. Si se supera el límite, la decodificación lanza un
`TitanError` con código `PAYLOAD_TOO_LARGE` (HTTP 413). TCP adicionalmente
rechaza según la longitud *declarada* antes de leer el cuerpo
(`TcpTransport`).

Cada transporte también tiene su propio límite de cuerpo/trama aplicado encima: el
transporte HTTP limita los cuerpos de solicitud (predeterminado **10 MB**; `TransportOptions.maxRequestSize`
está tipado como un `string` de tamaño legible por humanos como `'10mb'`, `'512kb'`, o
`'1024b'` en `transport/types.ts`, aunque `server.ts` también analiza bytes numéricos
en tiempo de ejecución), y WebSocket tiene su propio `maxPayload` numérico
(`websocket/types.ts`). No existe ninguna opción `maxPayloadBytes`.

Para transferencias más grandes (carga de archivos, datos masivos), usa:

- **Métodos de streaming** — emiten fragmentos en lugar de un único arreglo grande.
- **Transferencia fuera de banda** — pasa una URL o clave de almacenamiento por Netron;
  descarga/carga bytes mediante una ruta HTTP separada.

## Fidelidad de tipos en ida y vuelta {#round-trip-type-fidelity}

Los códecs comunes codifican un `Date` como milisegundos de época, un `BigInt` como dígitos
decimales y un `Map` como un conteo de pares seguido de claves y valores codificados.
`undefined` tiene su propia extensión. Un campo establecido en `undefined` permanece presente
después de decodificar y se distingue de un campo faltante o de `null`.

Usa registros simples para los datos de la aplicación. Una clase personalizada necesita un códec
registrado para recrear una instancia. Los valores de función y los grafos cíclicos no pueden
transferirse como registros ordinarios.

## Rendimiento {#performance}

Mide los costos de codificación y decodificación en solicitudes y respuestas representativas.
Si una respuesta contiene campos sin usar, proyecta el resultado antes de codificarlo.
Para colecciones que excedan el límite de paquetes del transporte, devuelve un stream.
[Pruebas de rendimiento del paquete](../../utilities/msgpack.md#performance)

## Antipatrones {#anti-patterns}

- **Enviar filas completas de base de datos.** La consulta del repositorio devuelve una fila con
  todas las columnas; el cliente solo necesita tres de ellas. Proyecta a una forma más
  pequeña en el servidor.
- **IDs de cadena como `BigInt`.** La codificación `BigInt` de msgpack es una
  conversión a cadena en ambos sentidos. Si el valor cabe en un `Number`
  (dentro de `Number.isSafeInteger`), usa `number`; si es un ID de BD de 64 bits, usa `string`.
- **Codificar errores como objetos simples.** Elimina la estructura de `TitanError`, `code`
  y `name`. Lanza `TitanError` (o sus subclases) para que el códec conserve
  `name`, `code`, `details` y los campos propios enumerables (discrimina por `e.code`
  o `e.name` en el lado receptor).
