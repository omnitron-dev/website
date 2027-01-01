---
sidebar_position: 2
id: "es/titan/validation/contracts"
slug: "/es/docs/titan/validation/contracts"
title: "Contratos"
description: "Contratos de métodos: vincula esquemas de entrada y salida en una única declaración."
locale: "es"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Contratos {#contracts}

Un `Contract` agrupa los esquemas de entrada y salida por método (además de
metadatos opcionales) para todo un servicio. `@Contract` lo aplica a la
**clase** del servicio, asignando cada nombre de método a su `{ input, output, … }`.

## Estructura básica {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Cada `MethodContract` puede declarar `input`, `output`,
`errors` (un `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) y una extensión `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Esto es lo que ocurre cuando se aplica el contrato — el `ValidationMiddleware`
envuelve cada método cuyo contrato declara un `input` o un `output`
(`src/validation/validation-middleware.ts`):

1. **Validación de entrada.** El primer argumento se analiza frente al
   `input` del método antes de ejecutar el cuerpo del método. Si falla, lanza
   `ValidationError` (estado 422).
2. **Validación de salida.** El valor de retorno se analiza frente a
   `output` después de ejecutar el cuerpo del método. Si falla, lanza el mismo
   `ValidationError` — la validación de salida sigue exactamente la misma ruta
   `validateAsync` que la entrada. En un método `stream`, cada elemento emitido
   se valida frente a `output`.
3. **Exposición de metadatos.** El decorador almacena el contrato en los
   metadatos de reflexión (`validation:contract`) y lo fusiona con los
   metadatos `netron:service` del servicio, para que los clientes (y la consola
   de Omnitron) puedan inspeccionarlo.

## Por qué usar contratos y no solo esquemas {#why-contracts-not-just-schemas}

Un `@Validate(mc)` a nivel de método valida un único método directamente en su
definición. Un `@Contract` a nivel de clase añade:

- **Un único objeto de contrato para todo el servicio.** Define el
  `input`/`output` de cada método en un solo mapa, impórtalo y reutilízalo en el cliente.
- **Validación de salida en el límite del servicio.** Detecta errores del tipo
  "devolví `undefined` cuando prometí un `User`" antes de que el valor salga
  del servicio. (Se ejecuta tanto en desarrollo como en producción; consulta más abajo.)
- **Introspección del formato de intercambio.** Dado que el contrato se almacena en los
  metadatos del servicio, la consola de Omnitron puede representarlo para cualquier
  servicio registrado.
- **Versionado.** Un contrato incluye metadatos, entre ellos `version`,
  junto con la versión del servicio.
- **Esquemas de error por estado.** El mapa `errors` de un `MethodContract`
  vincula un esquema Zod a cada estado HTTP que el método puede devolver.

## Versionado {#versioning}

La propiedad `version` de un contrato reside en sus metadatos, de forma
independiente a la versión del servicio:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Compatibilidad de despliegue de respuestas (`checkResponseCompatibility`) {#response-rollout-compatibility}

Antes de desplegar o revertir un cambio en el esquema de respuesta entre
lectores y proveedores desplegados de forma independiente, comprueba el orden de despliegue con
`checkResponseCompatibility({ current, next })` desde
`@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`,
`ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Cada muestra se clona mediante `structuredClone` antes de la validación para que los esquemas
no puedan mutar los datos de prueba; un esquema que rechace las muestras de su propia versión lanza un error
de inmediato. Usa `result.rollout` y `result.rollback` en las puertas de lanzamiento para
confirmar si deben desplegarse primero los lectores o los proveedores, o si un cambio está en estado
`blocked` y requiere una expansión en varios pasos.

## Plantillas de contratos predefinidas {#predefined-contract-templates}

El espacio de nombres `Contracts` incluye estructuras listas para usar:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Para un contrato totalmente personalizado también existe una interfaz fluida `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Esquemas de error por código de estado {#per-status-error-schemas}

Un `MethodContract` puede declarar la carga útil de error para cada estado (el
campo `errors` es `Record<number, ZodSchema>` — estado HTTP → esquema de la
carga útil):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Estos esquemas son *contratos tipados para los errores que emites*, no un
interceptor automático. Lanza un error validado por contrato con
`ContractError.create(contract, method, status, payload)` — busca
el esquema para ese método y estado y analiza `payload` frente a él,
de modo que una carga útil de error mal formada falla de inmediato en el origen:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

El tipo estático de `payload` se infiere del contrato mediante
`ContractTypes.Errors`, por lo que un estado no listado o una carga útil que
no coincida con el esquema produce un error en tiempo de compilación.

## Cuándo usar `@Validate` frente a `@Contract` {#when-to-use-validate-vs-contract}

Ambos decoradores comparten la **misma estructura `MethodContract`** — `@Validate`
recibe un `MethodContract` y `@Contract` recibe un mapa de ellos. Por lo tanto, la
elección no trata sobre *qué características de validación* obtienes (ambos admiten
`input`, `output`, `errors`, `stream`, `options`), sino sobre *dónde
reside el esquema* y si quieres un único objeto de contrato con nombre, versionado e
inspeccionable.

| Usa `@Validate(mc)` (método) cuando …                   | Usa `@Contract(c)` (clase) cuando …                    |
| ------------------------------------------------------- | ------------------------------------------------------ |
| Quieres anotar un único método en su sitio              | Quieres un solo contrato que cubra muchos métodos      |
| El esquema es local a ese método                        | Quieres un único objeto de contrato reutilizable       |
| No necesitas un contrato con nombre ni versionado       | El contrato es estable y merece ser versionado         |
| La superficie del contrato es pequeña o puntual         | Los clientes y la consola deben inspeccionar toda la API |

`@Validate` es el decorador por método; `@Contract` es el
decorador de clase para todo el servicio. Cuando ambos están presentes, el
`@Validate` a nivel de método prevalece para ese método (el middleware comprueba
`validation:method` antes que el contrato de la clase). Los alias de conveniencia
`@ValidateInput(schema)` y `@ValidateOutput(schema)` envuelven `@Validate`
para validar únicamente la entrada o únicamente la salida.

## Validación de salida {#output-validation}

Cuando un `MethodContract` declara `output`, el valor de retorno se
valida (tanto en desarrollo como en producción). El coste es pequeño pero no nulo
(~1µs por objeto). No existe un campo integrado de activación por entorno
en el contrato; contrólalo tú mismo (por ejemplo, omitiendo `output` fuera de desarrollo o
mediante `options`) si el perfilado muestra que resulta relevante. La validación de salida
detecta errores que de otro modo se enviarían como respuestas incompatibles con el formato de intercambio.

## Antipatrones {#anti-patterns}

- **Esquemas en línea en cada método.** Define los esquemas una sola vez (en un
  archivo `schemas.ts`) e impórtalos. Los esquemas en línea provocan divergencias
  entre servidor y cliente.
- **Validar la salida de todos los métodos.** Reserva los esquemas de salida para
  los métodos `@Public`. Los métodos internos están tipados por TypeScript;
  la validación en tiempo de ejecución allí supone una sobrecarga sin beneficio alguno.
