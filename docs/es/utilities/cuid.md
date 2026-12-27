---
sidebar_position: 3
id: "es/utilities/cuid"
slug: "/es/docs/utilities/cuid"
title: "Identificadores cuid"
description: "ID únicos seguros para URL y resistentes a colisiones para sistemas distribuidos."
locale: "es"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generador de identificadores únicos rápido y resistente a colisiones. Seguro para URL,
ordenable de forma monótona y adecuado para sistemas distribuidos donde se requiere
la generación de ID sin coordinación.

Verificado respecto a `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — genera un ID (16 caracteres por defecto).
- `isCuid(id)` — comprobación rápida de validez (primer carácter `a-z`, resto `[a-z0-9]`, longitud de 2 a 32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — devuelve un closure
  que genera ID con una longitud, huella digital o semilla de contador personalizada.

## Propiedades {#properties}

| Propiedad | Valor |
| --------- | ----- |
| Longitud | 16 caracteres (por defecto; configurable mediante `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (seguro para URL, insensible a mayúsculas y minúsculas) |
| Basado en tiempo | Sí — `Date.now()` + un contador por proceso alimentan el hash, pero la salida es un resumen SHA3-512, **no** un prefijo temporal literal |
| Resistente a colisiones | Hash de tiempo + sal por llamada + contador monótono + huella digital por proceso |
| Predecible | No — salida de hash con sal |
| Velocidad | ~3M IDs/seg en CPU modernas |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

El primer carácter es una letra aleatoria `a–z`; el resto es un resumen
SHA3-512 en base36 de la marca de tiempo, una sal por llamada, un contador monótono y una
huella digital por proceso. **No** existe ninguna subcadena literal de tiempo o contador que puedas
volver a extraer: la capacidad de ordenación es aproximada, no léxica.

## Cuándo usar cuid {#when-to-use-cuid}

- **Claves primarias distribuidas** — genera en el cliente y envía al
  servidor sin viaje de ida y vuelta de coordinación.
- **ID orientados al público** — lo suficientemente cortos para URL y lo bastante opacos
  como para no filtrar información de orden o escala.
- **Identificadores opacos sin coordinación** — genera en cualquier lugar
  sin un asignador central y sin exponer recuentos de filas ni
  orden de inserción.

## Cuándo NO usar cuid {#when-not-to-use-cuid}

- **Aleatoriedad criptográfica** — cuid es resistente a colisiones, pero
  no criptográficamente aleatorio. Para tokens de sesión o claves de API,
  usa `crypto.randomBytes`.
- **Claves ordenables léxicamente por tiempo** — la salida es un hash con sal,
  no un prefijo temporal ordenable. Ordenar por cuid **no** proporciona
  orden cronológico. Usa un esquema snowflake/ULID si necesitas eso.
- **ID numéricos** — cuid es una cadena de texto. Si necesitas claves primarias
  enteras, usa un esquema de estilo snowflake.

## Ejemplos {#examples}

### Generar ID para entidades {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### ID de solicitud {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Claves de idempotencia {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

El cliente genera una clave y reintenta en caso de error de red usando la
misma clave; el servidor realiza la deduplicación.

### Valor predeterminado en base de datos {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

La mayoría de los repositorios usan cuid por defecto para las columnas de ID; casi nunca
tienes que generarlos manualmente para las inserciones.

## Rendimiento {#performance}

| Escenario | Rendimiento |
| --------- | ----------- |
| CPU moderna en un solo hilo | ~3M IDs/seg |
| En bucle intensivo (sin E/S) | ~5M+ IDs/seg |
| Entre procesos (reinicios de contador por proceso) | lineal, sin contención |

El generador no tiene estado desde la perspectiva del llamador: no hay
contención de bloqueos entre llamadas.

## Dónde se utiliza en el stack {#where-its-used-in-the-stack}

- **`titan-database`** — valor predeterminado para claves primarias de repositorios.
- **Omnitron** — ID internos de solicitud, ID de proceso e ID de ejecución.
- **`titan-pm`** — ID de grupos de workers.
- **`titan-events`** — ID de mensajes.

## Véase también {#see-also}

- [common](./common.md) — utilidad hermana (predicados, promesas, …)
- [titan-database](../titan/modules/database.mdx) — caso de uso principal para cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa criptográfica cuando la resistencia a colisiones no es suficiente
