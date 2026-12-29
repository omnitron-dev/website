---
sidebar_position: 5
id: "es/utilities/msgpack"
slug: "/es/docs/utilities/msgpack"
title: "Serialización msgpack"
description: "Codifica valores RPC binarios, registra tipos de JavaScript y lee tramas de MessagePack."
locale: "es"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron utiliza este paquete para codificar argumentos y resultados de RPC. El serializador
predeterminado maneja datos simples y proporciona códecs de extensión para valores de
JavaScript como `Date`, `Map`, `Set` y `BigInt`.

## Elección del formato de transmisión {#why-messagepack-not-json}

Utiliza MessagePack cuando un par espere cargas útiles binarias o ambos pares compartan
códecs de extensión. JSON es conveniente para configuración legible por humanos, registros
y clientes HTTP. En una frontera entre distintos lenguajes, acuerda la representación
de fechas, enteros y valores de extensión con el otro extremo.

## Inicio rápido {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

El serializador predeterminado registra los tipos de extensión utilizados en este ejemplo.

## Tipos nativos integrados {#built-in-native-types}

| Tipo | Id. de extensión | Notas |
| ---- | ---------------- | ----- |
| `Error` (incl. subclases) | 126 | nombre + pila + mensaje + campos propios personalizados |
| `Date` | 125 | época en ms (uint64) |
| `Map<K, V>` | 124 | Las claves pueden ser de cualquier tipo codificable |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Patrón fuente + banderas |
| `BigInt` | 120 | Precisión arbitraria (codificado como cadena) |
| `Long` | 119 | Enteros de 64 bits mediante la biblioteca `long` |
| `Buffer` | formato bin | Entrada binaria para el codificador. El decodificador también lee bytes codificados desde una vista `Uint8Array`. |

Registrados mediante `registerCommonTypesFor()` en el `serializer` predeterminado
en el momento de la importación, por lo que `encode`/`decode` los manejan de forma inmediata.

## Extensiones personalizadas {#custom-extensions}

Registra tu propio tipo en un `Serializer` con un identificador único. Los tipos
de usuario usan **1–99** (100–109 están reservados para Netron, 110–118 para
tipos internos y 119–126 para los tipos integrados anteriores; el rango válido es
0–127). La función de callback `encode` **escribe en el búfer proporcionado**;
`decode` lee de él:

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

Un `new Serializer()` vacío no incluye extensiones: llama a `registerCommonTypesFor`
si también necesitas los tipos nativos. Para valores que requieran una comprobación mediante
predicado personalizado en lugar de un constructor de clase, usa `serializer.registerEncoder(id, check, encode)`
junto con `serializer.registerDecoder(id, decode)`. El receptor necesita el mismo registro para decodificar el tipo correctamente.

## Lectura de un mensaje {#safe-decoding--trydecode}

`tryDecode` lee el primer valor y devuelve `{ value, bytesConsumed }`, donde
`bytesConsumed` es la longitud exacta en bytes de ese valor codificado. Devuelve
`null` si la entrada está incompleta o si se produce un error de decodificación. Usa `decode` cuando necesites el
error lanzado para una trama completa. El invocador conserva la propiedad del búfer de entrada entre
llamadas y puede cortar los bytes restantes con `subarray(message.bytesConsumed)`.
Este ejemplo utiliza dos mensajes completos para que el límite sea visible.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

Las funciones auxiliares de nivel superior `decode` y `tryDecode` también respetan el
desplazamiento de lectura actual de un `SmartBuffer`. Usa `serializer.decode(cursor)` cuando quieras avanzar
el cursor de `SmartBuffer` directamente mientras lees.

## Medición del rendimiento {#performance}

Evalúa el rendimiento con la carga útil y el entorno de ejecución que despliegues. Una solicitud RPC corta, una
colección grande y una extensión registrada ejercitan rutas distintas. El paquete
compara la codificación y la decodificación por separado. Desde un repositorio Omni compilado, ejecuta

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Las mediciones de decodificación utilizan entrada precodificada. Registra la versión de Node,
la carga de trabajo y el tamaño de salida al comparar dos revisiones.

## Ida y vuelta de errores {#error-round-trips}

`Error` (y sus subclases estándar) se codifican mediante el manejador integrado del
tipo de extensión 126: `name`, `message`, `stack` y cualquier campo
**propio** personalizado sobreviven al proceso:

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

La cadena de la pila del lado del servidor se conserva, lo cual resulta útil para la
depuración distribuida. Ten en cuenta que el constructor se compara contra una pequeña tabla de
clases de error **integradas** (`Error`, `TypeError`, `RangeError`,
`SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); una clase personalizada
`class FooError extends Error` conserva sus datos y su `.name` en el viaje de ida y vuelta, pero se
decodifica de nuevo como un `Error` simple, no como `FooError`. No existe ningún método
`registerError` en `Serializer`.

## SmartBuffer {#smartbuffer}

Constructor de búfer interno de crecimiento automático, exportado desde la
subruta `./smart-buffer`:

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

Proporciona métodos tipados `writeXxx` / `readXxx` (UInt8/Int8,
BE de 16/32 bits, BE de 64 bits mediante `long`, float/double), utilidades de cursor y búfer
(`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
`toBuffer()`, `getRemainingBuffer()` y los constructores estáticos `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()`. Crece automáticamente; no requiere
dimensionamiento previo.

## Superficie de la API {#api-surface}

| Exportación | Uso |
| --- | --- |
| `encode(value)` | Codifica un valor con el serializador predeterminado compartido. |
| `decode(bytes)` | Lee un valor o lanza un error de decodificación. |
| `tryDecode(bytes)` | Lee un valor y su `bytesConsumed` exacto, o devuelve `null`. Consulta [Lectura de un mensaje](#safe-decoding--trydecode). |
| `serializer` | Accede al serializador compartido y a sus extensiones registradas. |
| `Serializer` | Crea un registro de códecs independiente con esta exportación con nombre. |
| `registerCommonTypesFor(instance)` | Registra las extensiones comunes de JavaScript del paquete en una instancia. |
| `SmartBuffer` | Construye o lee secuencias de bytes. Impórtalo desde `@omnitron-dev/msgpack/smart-buffer`. |

## Dónde se utiliza {#where-its-used-in-the-stack}

El serializador de paquetes Netron de Titan y el cliente de navegador Netron configuran cada uno un
`Serializer` con los códecs que comparten sus pares. La capa de paquetes también define
referencias de servicio y errores tipados. [Serialización en Netron](../titan/netron/serialization.md)

## Compatibilidad de transmisión {#spec-compliance}

Los objetos simples codifican sus propias claves de cadena enumerables: hasta 15 pares usan
`fixmap`, de 16 a 65.535 usan `map16`, y los objetos más grandes usan `map32`.
Las pruebas bidireccionales cubren 65.535, 65.536 y 70.000 pares con
`@msgpack/msgpack`. [Formatos de mapa de MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Un `Map` de JavaScript utiliza la extensión 124 y conserva los tipos de sus claves.
Los pares que utilicen otra implementación necesitan códecs equivalentes para los valores de
extensión de Omnitron.

## Cuándo usarlo frente a JSON {#when-to-use-vs-json}

| Usa MessagePack | Usa JSON |
| --------------- | -------- |
| RPC donde los tipos deben conservarse en el viaje de ida y vuelta | APIs HTTP depurables desde el navegador |
| Almacenamiento donde el tamaño importa | Archivos de configuración |
| Cargas útiles con gran contenido binario | Registros legibles por humanos |
| Intercambio entre lenguajes preservando la estructura | Estándares web (REST, GraphQL) |

Para el propio Omnitron: MessagePack para la capa de transmisión y JSON para la
capa de configuración e inspección humana.

## Véase también {#see-also}

- [Transportes de Netron](../frontend/netron/transports.md) — utiliza este formato como formato de transmisión predeterminado
- [common](./common.md) — utilidad relacionada
- [eventemitter](./eventemitter.md) — se utilizan juntos en titan-events
