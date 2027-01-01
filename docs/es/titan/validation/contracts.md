---
sidebar_position: 2
id: "es/titan/validation/contracts"
slug: "/es/docs/titan/validation/contracts"
title: "Contratos"
description: "Contratos de métodos: vinculan esquemas de entrada y salida en una única declaración."
locale: "es"
canonicalId: "titan/validation/contracts"
canonicalSha256: "f54ad809f9515db2"
---

# Contratos {#contracts}

Un `Contract` agrupa los esquemas de entrada/salida por método (además de metadatos opcionales) para todo un servicio. `@Contract` lo aplica a la **clase** del servicio, asignando cada nombre de método a su `{ input, output, … }`.

## Estructura básica {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="El orden de los decoradores importa en WebSocket / TCP / Unix"}
TypeScript ejecuta los decoradores de clase de abajo hacia arriba, y `@Contract` se fusiona con los metadatos de `'netron:service'` solo cuando `'netron:service'` ya existe. Colocar `@Contract(...)` **debajo** de `@Service(...)` permite que `@Service` sobrescriba `'netron:service'` con `contract: undefined`: HTTP recurre a `'validation:contract'`, pero WebSocket, TCP y Unix (`RemotePeer`) leen únicamente `stub.definition.meta` y omitirán la validación de forma silenciosa. Coloca siempre `@Contract(...)` **encima** de `@Service(...)` o pasa `@Service({ name, version, contract })`.
:::

Cada `MethodContract` puede declarar `input`, `output`,
`errors` (un `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) y una extensión `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
La aplicación en tiempo de ejecución se divide en dos capas en `v0.4.46`:

1. **Validación automática de entrada en Netron RPC (`validateMethodInput`).** En cada
   llamada RPC entrante por HTTP, WebSocket, TCP y Unix, Netron analiza el primer
   argumento contra el esquema `input` del método antes de invocar al manejador.
   Los fallos lanzan `TitanError` con `ErrorCode.INVALID_ARGUMENT` (estado `400`,
   con `details.fields` incluido solo cuando `NODE_ENV === 'development'`).
   Netron **no** ejecuta validación de `output` ni de `stream` automáticamente.
2. **Aplicación completa de `ValidationMiddleware` (`applyToInstance` / `wrapService`).**
   Envolver una instancia de servicio con
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (o `wrapService(instance, UsersContract)`) de
   `@omnitron-dev/titan/validation` aplica la validación de `input`, `output` y
   fragmentos de `stream` (y `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
   aplica los decoradores `@Validate` a nivel de método), lanzando `ValidationError`
   (estado `422`) en caso de fallo.
3. **Exposición de metadatos en el lado del servidor.** `@Contract` almacena el contrato en
   `validation:contract` y lo fusiona en `netron:service` para el despacho en el
   servidor y la generación de OpenAPI HTTP. Dado que los esquemas Zod no son
   serializables con msgpack, `publicServiceMetadata` elimina explícitamente `contract`
   antes de enviar las definiciones de servicio por el cable binario de Netron.

## Por qué contratos y no solo esquemas {#why-contracts-not-just-schemas}

Un `@Validate(mc)` a nivel de método registra metadatos para `ValidationMiddleware` en
un método concreto. Un `@Contract` a nivel de clase añade:

- **Validación automática de entrada en Netron RPC.** Conectada directamente en el despacho HTTP,
  WebSocket, TCP y Unix sin envolver la instancia manualmente.
- **Un único objeto de contrato para todo el servicio.** Define el
  `input`/`output` de cada método en un solo mapa, impórtalo y reutilízalo en el cliente.
- **Validación de salida opcional con `ValidationMiddleware`.** Al envolver mediante
  `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (o `wrapService(instance, contract)`), detecta errores del tipo "devolví `undefined`
  cuando prometí un `User`" antes de que el valor salga del servicio.
- **Metadatos de OpenAPI e introspección en el servidor.** Almacenados en la definición
  del servicio en el lado del servidor (eliminados de las definiciones binarias por cable de Netron,
  ya que los esquemas Zod no son serializables con msgpack).
- **Versionado.** Un contrato incluye metadatos, entre ellos `version`,
  junto con la versión del servicio.
- **Esquemas de error por estado.** El mapa `errors` de un `MethodContract`
  vincula un esquema Zod a cada estado HTTP que el método puede devolver.

## Versionado {#versioning}

La `version` de un contrato reside en sus metadatos, de forma independiente a la
versión del servicio:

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

Antes de desplegar o revertir un cambio de esquema de respuesta entre lectores y
proveedores desplegados de forma independiente, comprueba el orden de despliegue con
`checkResponseCompatibility({ current, next })` de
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
no puedan mutar las muestras de prueba; un esquema que rechaza las muestras de su propia versión lanza un error
de inmediato. Usa `result.rollout` y `result.rollback` en las puertas de publicación para
confirmar si deben desplegarse primero los lectores o los proveedores, o si un cambio está
`blocked` y requiere una expansión en varios pasos.

## Plantillas de contrato predefinidas {#predefined-contract-templates}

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

Para un contrato totalmente personalizado también existe un `contractBuilder()` fluido:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Esquemas de error por estado {#per-status-error-schemas}

Un `MethodContract` puede declarar la carga útil de error para cada estado (el
campo `errors` es `Record<number, ZodSchema>` — estado HTTP → esquema de carga
útil):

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
el esquema para ese método y estado y analiza `payload` contra él,
de modo que una carga útil de error mal formada falle rápidamente en el origen:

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
no coincida con el esquema genera un error en tiempo de compilación.

## Cuándo usar `@Validate` frente a `@Contract` {#when-to-use-validate-vs-contract}

Ambos decoradores comparten la **misma estructura `MethodContract`** — `@Validate`
acepta un `MethodContract` y `@Contract` acepta un mapa de ellos. En `v0.4.46`,
sin embargo, solo **`@Contract`** a nivel de clase se aplica automáticamente mediante Netron
RPC (únicamente para `input`); **`@Validate`** a nivel de método, `@ValidateInput`,
`@ValidateOutput` y las comprobaciones de `output`/`stream` requieren envolver con
`new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
`wrapService` / `wrapMethod`).

| Usa `@Validate(mc)` (método) cuando …               | Usa `@Contract(c)` (clase) cuando …              |
| --------------------------------------------------- | ------------------------------------------------ |
| Envuelves el servicio con `ValidationMiddleware`    | Quieres validación automática de entrada en Netron RPC |
| Quieres anotar un único método en su sitio          | Quieres un único contrato que cubra muchos métodos |
| El esquema es local a ese método                    | Quieres un contrato único, reutilizable y versionado |
| También necesitas validación de `output` o `stream` | Quieres metadatos OpenAPI HTTP en el servidor    |

`@Validate` es el decorador de método por método; `@Contract` es el
decorador de clase para todo el servicio. Cuando se ejecuta `ValidationMiddleware` y ambos están
presentes, `@Validate` a nivel de método prevalece para ese método (el middleware
comprueba `validation:method` antes que el contrato de clase). Los alias de conveniencia
`@ValidateInput(schema)` y `@ValidateOutput(schema)` envuelven `@Validate`
para los casos de solo entrada / solo salida.

## Validación de salida {#output-validation}

Cuando un `MethodContract` declara `output` **y** el servicio está envuelto con
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(o `wrapService(instance, contract)`), el valor de retorno se valida (tanto en desarrollo
como en producción; el despacho Netron RPC en sí valida únicamente `input`). El coste es
pequeño pero distinto de cero (~1µs por objeto). No existe ningún campo integrado de activación
por entorno en el contrato; contrólalo tú mismo (por ejemplo, omitiendo `output` fuera de desarrollo,
o mediante `options`) si el perfilado muestra que importa. La validación de salida detecta errores
que, de otro modo, se enviarían como respuestas incompatibles en la red.

## Antipatrones {#anti-patterns}

- **Esquema en línea en cada método.** Define los esquemas una sola vez (en un
  archivo `schemas.ts`) e impórtalos. Los esquemas en línea provocan divergencias
  entre servidor y cliente.
- **Validar las salidas de todos los métodos.** Reserva los esquemas de salida para
  los métodos `@Public`. Los métodos internos están tipados por TypeScript;
  la validación en tiempo de ejecución allí añade sobrecarga sin beneficio.
