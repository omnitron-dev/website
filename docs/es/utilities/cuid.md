---
sidebar_position: 3
id: "es/utilities/cuid"
slug: "/es/docs/utilities/cuid"
title: "Utilidad cuid"
description: "Identificadores únicos seguros para URL y resistentes a colisiones para sistemas distribuidos."
locale: "es"
canonicalId: "utilities/cuid"
canonicalSha256: "1c5d9eff80b031da"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generador rápido de identificadores únicos resistentes a colisiones. Seguro para
URL, opaco y sin ordenación, adecuado para sistemas distribuidos donde se
requiere generación de IDs sin coordinación.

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

- `cuid()` — genera un ID (16 caracteres de forma predeterminada).
- `isCuid(id)` — comprobación rápida de validez (primer carácter `a-z`, el resto `[a-z0-9]`, longitud de 2 a 32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — devuelve un
  closure que genera IDs con una longitud, huella o semilla de contador
  personalizadas. Mantén `length` dentro de `2..32` si los IDs generados se
  validarán con `isCuid()` (los valores superiores a `32` superan la longitud
  máxima de `isCuid()`).

## Propiedades {#properties}

| Propiedad | Valor |
| --------- | ----- |
| Longitud | 16 caracteres (predeterminado; configurable mediante `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (seguro para URL, insensible a mayúsculas y minúsculas) |
| Basado en tiempo | Sí — `Date.now()` + un contador por proceso alimentan el hash, pero la salida es un resumen SHA3-512, **no** un prefijo temporal literal |
| Resistente a colisiones | Hash de marca de tiempo + sal por llamada + contador monótono + huella por proceso |
| Predecible | No — salida de hash con sal |
| Velocidad | ~3 millones de IDs/s en CPUs modernas |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

El primer carácter es una letra aleatoria `a–z`; el resto es un resumen
SHA3-512 en base36 de la marca de tiempo, una sal por llamada, un contador
monótono y una huella por proceso. **No** existe ninguna subcadena literal de
tiempo o contador que se pueda extraer analizando el ID; los IDs no siguen
ningún orden.

## Cuándo usar cuid {#when-to-use-cuid}

- **Claves primarias distribuidas** — genera en el cliente, envía al servidor,
  sin viajes de ida y vuelta de coordinación.
- **IDs públicos** — lo suficientemente cortos para URLs, lo suficientemente
  opacos para no filtrar información de orden o escala.
- **Identificadores opacos sin coordinación** — genera en cualquier lugar sin
  un asignador central y sin filtrar recuentos de filas ni orden de inserción.

## Cuándo NO usar cuid {#when-not-to-use-cuid}

- **Aleatoriedad criptográfica** — cuid es resistente a colisiones, pero no
  criptográficamente aleatorio. Para tokens de sesión o claves de API, usa
  `crypto.randomBytes`.
- **Claves ordenables léxicamente por tiempo** — la salida es un hash con sal,
  no un prefijo temporal ordenable. Ordenar por cuid **no** produce un orden
  cronológico. Usa un esquema snowflake/ULID si lo necesitas.
- **IDs numéricos** — cuid es una cadena de texto. Si necesitas claves
  primarias enteras, usa un esquema de tipo snowflake.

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

El cliente genera una clave y reintenta en caso de error de red usando la
misma clave; el servidor deduplica la operación.

### Valor predeterminado en base de datos {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` no depende de `@omnitron-dev/cuid`; su asistente
integrado de IDs de base de datos es `UUID_V7_DEFAULT` de PostgreSQL (`uuid_v7()`)
junto con `generateUuidV7()` de `@omnitron-dev/titan/utils`. Genera valores
`cuid()` explícitamente en el código de aplicación cuando quieras
identificadores de texto cortos y seguros para URL.

## Rendimiento {#performance}

| Escenario | Rendimiento |
| --------- | ----------- |
| CPU moderna en un solo hilo | ~3 millones de IDs/s |
| Dentro de un bucle intensivo (sin E/S) | ~5 millones+ de IDs/s |
| Entre procesos (reinicios del contador por proceso) | lineal, sin contención |

El generador no mantiene estado desde la perspectiva de quien lo invoca: no
hay contención de bloqueos entre llamadas.

## Dónde se usa en el stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — identificadores de correlación y de
  solicitud en el lado del cliente (el consumidor interno del paquete en `v0.4.48`).
- **Código de aplicación** — IDs seguros para URL y fáciles de compartir
  (más cortos que un UUID de 36 caracteres). Los paquetes del lado del servidor
  de Titan/Omnitron usan `generateUuidV7()` de `@omnitron-dev/titan/utils` o
  UUIDs de `node:crypto` para filas almacenadas e IDs internos en lugar de
  depender de `@omnitron-dev/cuid`.

## Véase también {#see-also}

- [common](./common.md) — utilidad hermana (predicados, promesas, …)
- [titan-database](../titan/modules/database.mdx) — claves primarias de base de datos (usa `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa criptográfica cuando la resistencia a colisiones no es suficiente
