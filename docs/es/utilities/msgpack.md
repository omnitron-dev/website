---
sidebar_position: 5
id: "es/utilities/msgpack"
slug: "/es/docs/utilities/msgpack"
title: "Serialización msgpack"
description: "Codifica valores RPC binarios, registra tipos de JavaScript y lee tramas MessagePack."
locale: "es"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron utiliza este paquete para codificar argumentos y resultados de RPC. El serializador predeterminado gestiona datos planos y proporciona códecs de extensión para valores de JavaScript como `Date`, `Map`, `Set` y `BigInt`.

## Elección de un formato de transmisión {#why-messagepack-not-json}

Usa MessagePack cuando un par espere cargas útiles binarias o cuando ambos pares compartan códecs de extensión. JSON resulta conveniente para configuraciones legibles por humanos, registros y clientes HTTP. En límites entre distintos lenguajes, acuerda con el otro extremo la representación de fechas, enteros y valores de extensión.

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

| Tipo | ID de ext. | Notas |
| ---- | ---------- | ----- |
| `Error` (incl. subclases) | 126 | name + stack + message + campos propios personalizados |
| `Date` | 125 | época en ms uint64 |
| `Map<K, V>` | 124 | Las claves pueden ser de cualquier tipo codificable |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Patrón (source) + banderas (flags) |
| `BigInt` | 120 | Precisión arbitraria (codificado como cadena) |
| `Long` | 119 | Enteros de 64 bits mediante la biblioteca `long` |
| `Buffer` | formato bin | Entrada binaria para el codificador. El decodificador también lee bytes codificados desde una vista `Uint8Array`. |

Registrados por `registerCommonTypesFor()` en el `serializer` predeterminado en el momento de la importación, por lo que `encode`/`decode` los gestionan de forma inmediata.

## Extensiones personalizadas {#custom-extensions}

Registra tu propio tipo en un `Serializer` con un identificador único. Los tipos de usuario utilizan **1–99** (100–109 están reservados para Netron, 110–118 para tipos internos y 119–126 para los tipos integrados anteriores; el rango válido es 0–127). El callback `encode` **escribe en el búfer proporcionado**; `decode` lee de él:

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

Un `new Serializer()` básico comienza vacío; llama a `registerCommonTypesFor` si también necesitas los tipos nativos. El receptor necesita el mismo registro para decodificar el tipo correctamente.

## Lectura de un mensaje {#safe-decoding--trydecode}

`tryDecode` lee el primer valor. Devuelve `null` ante una entrada incompleta o un error de decodificación. Utiliza `decode` cuando necesites el error correspondiente a una trama completa. Quien realiza la llamada conserva la propiedad del búfer de entrada entre llamadas.

En `main`, `bytesConsumed` es la longitud del primer valor codificado. Quien llama puede conservar los bytes restantes para su siguiente lectura. Este ejemplo utiliza dos mensajes completos para que el límite sea visible.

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

Con la versión `0.4.12` de npm, proporciona a `tryDecode` una trama completa cada vez. Esa versión informa la longitud del búfer suministrado. En `main`, los helpers de nivel superior también respetan el desplazamiento de lectura actual de un `SmartBuffer`. Usa `serializer.decode(cursor)` para avanzar el cursor a medida que lees.

## Medición del rendimiento {#performance}

Evalúa el rendimiento sobre la carga útil y el entorno de ejecución que despliegas. Una solicitud RPC corta, una colección grande y una extensión registrada ejercitan rutas distintas. El paquete compara la codificación y la decodificación por separado. Desde una copia de Omni compilada, ejecuta

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Las mediciones de decodificación en `main` utilizan entrada precodificada. Registra la versión de Node, la carga de trabajo y el tamaño de salida al comparar dos revisiones.

## Ida y vuelta de errores {#error-round-trips}

`Error` (y sus subclases estándar) se codifican mediante el manejador integrado del tipo de extensión 126: `name`, `message`, `stack` y cualquier campo **propio** personalizado se conservan:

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

La cadena `stack` del lado del servidor se conserva, lo cual resulta útil para la depuración distribuida. Ten en cuenta que el constructor se compara con una pequeña tabla de clases de error **integradas** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); una clase personalizada `class FooError extends Error` conserva sus datos y `.name` en el viaje de ida y vuelta, pero se decodifica como un `Error` simple, no como `FooError`. No existe un método `registerError` en `Serializer`.

## SmartBuffer {#smartbuffer}

Constructor interno de búfer con crecimiento automático, exportado desde la subruta `./smart-buffer`:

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

Proporciona métodos tipados `writeXxx` / `readXxx` (UInt8/Int8, 16/32 bits BE, 64 bits BE mediante `long`, float/double), además de `toBuffer()`, `getRemainingBuffer()` y los constructores estáticos `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Crece automáticamente; no requiere dimensionamiento previo.

## Superficie de la API {#api-surface}

| Exportación | Uso |
| --- | --- |
| `encode(value)` | Codifica un valor con el serializador predeterminado compartido. |
| `decode(bytes)` | Lee un valor o lanza un error de decodificación. |
| `tryDecode(bytes)` | Lee un valor y su longitud consumida, o devuelve `null`. Consulta [Lectura de un mensaje](#safe-decoding--trydecode) para conocer el entramado específico según la versión. |
| `serializer` | Accede al serializador compartido y a sus extensiones registradas. |
| `Serializer` | Crea un registro de códecs independiente con esta exportación con nombre. |
| `registerCommonTypesFor(instance)` | Registra las extensiones comunes de JavaScript del paquete en una instancia. |
| `SmartBuffer` | Construye o lee secuencias de bytes. Importar desde `@omnitron-dev/msgpack/smart-buffer`. |

## Dónde se utiliza {#where-its-used-in-the-stack}

El serializador de paquetes de Netron en Titan y el cliente de navegador de Netron configuran cada uno un `Serializer` con los códecs que comparten sus pares. La capa de paquetes también define referencias de servicio y errores tipados. [Serialización en Netron](../titan/netron/serialization.md)

## Compatibilidad de formato de transmisión {#spec-compliance}

Los objetos planos codifican sus propias claves de cadena enumerables. En `main`, hasta 15 pares usan `fixmap`, de 16 a 65.535 usan `map16` y los objetos más grandes usan `map32`. Las pruebas bidireccionales cubren 65.535, 65.536 y 70.000 pares con `@msgpack/msgpack`. Cada par de Omnitron que envíe o reciba un mapa con más de 65.535 pares necesita la corrección de `main`. [Formatos de mapa de MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Un `Map` de JavaScript utiliza la extensión 124 y conserva los tipos de sus claves. Los pares que utilicen otra implementación necesitan códecs coincidentes para los valores de extensión de Omnitron.

## Cuándo usarlo frente a JSON {#when-to-use-vs-json}

| Usar MessagePack | Usar JSON |
| ---------------- | --------- |
| RPC donde los tipos deben conservarse en el viaje de ida y vuelta | APIs HTTP depurables desde el navegador |
| Almacenamiento donde importa el tamaño | Archivos de configuración |
| Cargas útiles con gran peso binario | Registros legibles por humanos |
| Interoperabilidad entre lenguajes preservando la estructura | Estándares web (REST, GraphQL) |

Para el propio Omnitron: MessagePack para la transmisión en red, JSON para la capa de configuración e inspección humana.

## Véase también {#see-also}

- [Transportes de Netron](../frontend/netron/transports.md) — lo utiliza como formato de transmisión predeterminado
- [common](./common.md) — utilidad hermana
- [eventemitter](./eventemitter.md) — se utiliza junto con este en titan-events
