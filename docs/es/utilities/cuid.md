---
sidebar_position: 3
id: "es/utilities/cuid"
slug: "/es/docs/utilities/cuid"
title: "Utilidad cuid"
description: "Identificadores únicos resistentes a colisiones y seguros para URL en sistemas distribuidos."
locale: "es"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generador de identificadores únicos rápido y resistente a colisiones. Seguro para
URL, opaco y sin ordenamiento, adecuado para sistemas distribuidos donde se
requiere generación de ID sin coordinación.

Verificado con `packages/cuid/src/`.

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
- `isCuid(id)` — comprobación económica de validez (primer carácter `a-z`, resto `[a-z0-9]`, longitud de 2 a 32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — devuelve un closure
  que genera IDs con una longitud, huella o semilla de contador personalizada. Mantén `length`
  dentro de `2..32` si los IDs generados se validarán con `isCuid()` (los valores
  superiores a `32` exceden la longitud máxima de `isCuid()`).

## Propiedades {#properties}

| Propiedad | Valor |
| --------- | ----- |
| Longitud | 16 caracteres (por defecto; configurable mediante `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (seguro para URL, insensible a mayúsculas y minúsculas) |
| Semilla temporal | Sí — `Date.now()` + un contador por proceso alimentan el hash, pero la salida es un resumen SHA3-512, **no** un prefijo temporal literal |
| Resistente a colisiones | Hash de tiempo + sal por llamada + contador monótono + huella por proceso |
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
huella por proceso. **No** existe ninguna subcadena literal de tiempo o contador que puedas
volver a extraer: los IDs carecen por completo de orden.

## Cuándo usar cuid {#when-to-use-cuid}

- **Claves primarias distribuidas** — genera en el cliente, envía al
  servidor, sin ida y vuelta de coordinación.
- **IDs públicos** — lo suficientemente cortos para URLs, lo suficientemente opacos
  para no filtrar información de orden o escala.
- **Identificadores opacos y sin coordinación** — genera en cualquier lugar
  sin un asignador central y sin exponer recuentos de filas ni
  orden de inserción.

## Cuándo NO usar cuid {#when-not-to-use-cuid}

- **Aleatoriedad criptográfica** — cuid es resistente a colisiones, pero
  no criptográficamente aleatorio. Para tokens de sesión o claves de API,
  usa `crypto.randomBytes`.
- **Claves ordenables léxicamente por tiempo** — la salida es un hash con sal,
  no un prefijo temporal ordenable. Ordenar por cuid **no** produce un
  orden cronológico. Usa un esquema snowflake/ULID si necesitas eso.
- **IDs numéricos** — cuid es una cadena de texto. Si necesitas claves
  primarias enteras, usa un esquema estilo snowflake.

## Ejemplos {#examples}

### Generar IDs para entidades {#generate-ids-for-entities}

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

### IDs de solicitud {#request-ids}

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

El cliente genera una clave y reintenta ante un error de red usando la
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

La mayoría de los repositorios asignan cuid por defecto a las columnas de ID; casi nunca
los generas manualmente para las inserciones.

## Rendimiento {#performance}

| Escenario | Rendimiento |
| --------- | ----------- |
| CPU moderna de un solo hilo | ~3M IDs/seg |
| Dentro de un bucle intensivo (sin E/S) | ~5M+ IDs/seg |
| Entre procesos (el contador por proceso se reinicia) | lineal, sin contención |

El generador no tiene estado desde la perspectiva del invocador: no hay
contención de bloqueos entre llamadas.

## Dónde se usa en el stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — identificadores de correlación y de solicitud
  en el lado del cliente (el consumidor interno del paquete en `v0.4.48`).
- **Código de aplicación** — IDs seguros para URL y fáciles de compartir por personas (más cortos que un
  UUID de 36 caracteres). Los paquetes de Titan/Omnitron del lado del servidor usan `generateUuidV7()` de
  `@omnitron-dev/titan/utils` o UUIDs de `node:crypto` para filas almacenadas e
  IDs internos en lugar de depender de `@omnitron-dev/cuid`.

## Véase también {#see-also}

- [common](./common.md) — utilidad hermana (predicados, promesas, …)
- [titan-database](../titan/modules/database.mdx) — caso de uso principal para cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa criptográfica cuando la resistencia a colisiones no es suficiente
