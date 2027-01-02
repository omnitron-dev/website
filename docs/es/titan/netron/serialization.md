---
sidebar_position: 7
id: "es/titan/netron/serialization"
slug: "/es/docs/titan/netron/serialization"
title: "Serialización"
description: "msgpack como formato de transmisión: tipos, códecs personalizados y cuándo sobrescribirlos."
locale: "es"
canonicalId: "titan/netron/serialization"
canonicalSha256: "93fdfaa74af8c505"
---

# Serialización {#serialization}

Netron codifica los argumentos, resultados y errores de RPC con `@omnitron-dev/msgpack`.
Los valores simples utilizan los formatos de transmisión de MessagePack. Los tipos de JavaScript y las referencias a servicios de Netron utilizan códigos de extensión acordados por ambos pares. Titan y el cliente de navegador de Netron configuran los mismos contratos de transmisión para estos valores.
[MessagePack y compatibilidad de transmisión](../../utilities/msgpack.md#spec-compliance)

## Lo que el serializador maneja de forma nativa {#what-the-serializer-handles-natively}

| Tipo                | Forma de transmisión                   |
| ------------------- | -------------------------------------- |
| `null`              | nil                                    |
| `undefined`         | extensión 0, que contiene un byte cero |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) o float (32/64)       |
| `string`            | utf-8 con prefijo de longitud          |
| `Buffer`            | bin (bytes sin procesar)               |
| Objetos simples     | map                                    |
| Arreglos            | array                                  |

Cualquier otro tipo — `Date`, `BigInt`, `Map`, `Set`, clases personalizadas —
se maneja mediante *tipos registrados* (a continuación).

## Tipos registrados incluidos en Titan {#registered-types-titan-ships}

Un tipo registrado (de «extensión») es un código de un solo byte emparejado con una función callback `encode`/`decode`. Los códigos son de un solo byte, `0..127`, y el mapa de registro (`registerCommonTypesFor` en `packages/msgpack/src/index.ts`) divide el rango de esta manera:

- **`119..126`** — tipos de la biblioteca estándar / del entorno de ejecución (los registros de tipos comunes).
- **`110..118`** — reservados (`TitanError` está registrado aquí, en el `110`, por la capa de transmisión de Titan).
- **`100..109`** — cableado interno de proxy/flujos de Netron.
- **`1..99`** — libres para tus propios tipos personalizados.

Los tipos comunes registrados por
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Tipo     | Código | Forma de transmisión                                                               |
| -------- | ------ | ---------------------------------------------------------------------------------- |
| `Long`   | `119`  | indicador sin signo + entero de 64 bits (el paquete `long`)                        |
| `BigInt` | `120`  | codificado como una cadena decimal                                                 |
| `RegExp` | `121`  | `source` + `flags`                                                                 |
| `Set`    | `123`  | prefijo de tamaño + cada valor                                                     |
| `Map`    | `124`  | prefijo de tamaño + cada `key`, `value`                                            |
| `Date`   | `125`  | milisegundos de época como `UInt64` (no ISO)                                       |
| `Error`  | `126`  | id de error estándar + `name` / `stack` / `message` + campos propios personalizados |

(`122` está reservado y sin usar.)

La capa de transmisión de Titan
(`packages/titan/src/netron/packet/serializer.ts`) registra el resto:

| Tipo              | Código | Notas                                                                   |
| ----------------- | ------ | ----------------------------------------------------------------------- |
| `TitanError`      | `110`  | Error estructurado completo, preservando clase + código                 |
| `Definition`      | `109`  | Metadatos de definición de servicio (interno)                           |
| `Reference`       | `108`  | Referencia de servicio (cableado de proxy interno)                      |
| `StreamReference` | `107`  | Identificador de flujo (interno; consulta [Streaming](./streaming.md)) |

`TitanError` (código `110`) es lo que permite que los errores tipados viajen intactos por la red. Se registra **antes** que los tipos comunes
(`packages/titan/src/netron/packet/serializer.ts`) precisamente para que su manejador se evalúe antes que el
manejador genérico de `Error` (`126`): `TitanError` extiende `Error`, por lo que el
códec más específico debe prevalecer. Al decodificar, reconstruye el error
correspondiente con su `code`, `message`, campos de trazabilidad, cadena `cause` y
cualquier campo específico de la subclase (`serviceId`, `requiredPermission`,
`retryAfter`, …). Las trazas de pila se **omiten en la transmisión de forma predeterminada**
(`includeStackTraces` en `packages/titan/src/netron/packet/serializer.ts`, política de seguridad T#38) para evitar filtrar
rutas internas del servidor. Los helpers internos `getSerializerErrorOptions()` y
`setSerializerErrorOptions({ includeStackTraces: true })` existen en
`netron/packet/serializer.ts` para diagnósticos internos y no se reexportan
desde `@omnitron-dev/titan/netron` en `v0.4.48`.

## Tipos personalizados {#custom-types}

Para los tipos de dominio que quieras enviar como tales (preservando la
identidad de clase en el receptor), registra un tipo en el `serializer` compartido.
La firma es **posicional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` debe estar en
`0..127` o `register` lanzará un `RangeError`; elige uno dentro del
rango de usuario **`1..99`**, ya que `100..126` están reservados (consulta las tablas
anteriores). El callback `encode` es `(value, buf) => void` y el
callback `decode` devuelve el valor reconstruido. `buf` es
un `SmartBuffer`: escribe los campos con `serializer.encode(field, buf)` y
vuelve a leerlos, en el **mismo orden**, con `serializer.decode(buf)`
(o usa directamente las primitivas tipadas del búfer, como hace el códec
integrado de `Date` con `writeUInt64BE`/`readUInt64BE`).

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

Ambos pares deben coincidir en el código de extensión, así como en el orden y la codificación de
sus campos. Cada par puede vincular el código a su propio constructor. Si solo un lado lo registra,
o los códigos difieren, el receptor no podrá reconstruir el valor.

## Cuándo NO usar un códec personalizado {#when-not-to-use-a-custom-codec}

- **Para datos con estructura JSON.** Los objetos simples y los arreglos se serializan
  de forma nativa. Un códec personalizado para `User` u `Order` añade sobrecarga
  sin cambiar la semántica.
- **Para tipos de uso único.** Los códecs personalizados son infraestructura. Si solo
  un método usa un tipo, simplemente envía un objeto simple y reconstrúyelo
  en el otro extremo.
- **Cuando los pares se actualizan de forma independiente.** Un receptor lanza un error ante un
  código de extensión desconocido. Introduce el lector antes de enviar una nueva extensión.

## Límites de carga útil {#payload-limits}

El límite predeterminado de paquete es de **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` en `netron/packet/index.ts`), sobrescribible por
transporte mediante la opción `maxPacketSize` (`maxPacketSize` en `netron/transport/types.ts`). Se
verifica dentro de `decodePacket` **antes** de que se ejecute el decodificador msgpack
(`decodePacket` en el mismo archivo), de modo que una trama sobredimensionada no pueda forzar una
asignación temporal equivalente y provocar un OOM en el host. Por encima del límite, la decodificación lanza un
`TitanError` con el código `PAYLOAD_TOO_LARGE` (HTTP 413). TCP además
rechaza según la longitud *declarada* antes de leer el cuerpo
(`TcpTransport`).

Cada transporte también tiene su propio límite de cuerpo/trama superpuesto: el
transporte HTTP limita los cuerpos de solicitud (por defecto **10 MB**; la opción
pública `maxRequestSize` acepta tanto un `number` de bytes como una cadena legible como
`'10mb'` — `transport/types.ts`), y WebSocket tiene su propia opción numérica
`maxPayload` (`websocket/types.ts`). No existe la opción `maxPayloadBytes`.

Para transferencias más grandes (subida de archivos, datos masivos), utiliza:

- **Métodos de transmisión (streaming)** — producen fragmentos en lugar de un gran arreglo.
- **Transferencia fuera de banda** — pasa una URL o clave de almacenamiento a través de Netron;
  obtén o sube los bytes por una ruta HTTP separada.

## Fidelidad de tipos en ida y vuelta {#round-trip-type-fidelity}

Los códecs comunes codifican un `Date` como milisegundos de época, un `BigInt` como dígitos
decimales y un `Map` como un conteo de pares seguido de las claves y los valores codificados.
`undefined` tiene su propia extensión. Un campo establecido en `undefined` permanece presente
después de la decodificación y se distingue de un campo ausente o `null`.

Usa registros simples para los datos de la aplicación. Una clase personalizada necesita un códec
registrado para volver a crear una instancia. Los valores de función y los grafos cíclicos no pueden
transferirse como registros ordinarios.

## Rendimiento {#performance}

Mide los costos de codificación y decodificación en solicitudes y respuestas representativas.
Si una respuesta contiene campos sin usar, proyecta el resultado antes de codificarlo.
Para colecciones que superen el límite de paquete del transporte, devuelve un flujo (stream).
[Benchmarks del paquete](../../utilities/msgpack.md#performance)

## Antipatrones {#anti-patterns}

- **Enviar filas completas de la base de datos.** La consulta del repositorio devuelve una fila con
  todas las columnas; el cliente solo necesita tres de ellas. Proyecta hacia una forma
  más pequeña en el servidor.
- **IDs en cadena como `BigInt`.** La codificación `BigInt` de msgpack realiza una
  conversión a cadena en ambos sentidos. Si el valor cabe en un `Number`
  (dentro de `Number.isSafeInteger`), usa `number`; si es un ID de BD de 64 bits, usa `string`.
- **Codificar errores como objetos simples.** Elimina la identidad de clase. Usa
  subclases de `TitanError`; el códec del framework las preserva.
