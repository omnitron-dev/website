---
sidebar_position: 2
id: "es/titan/validation/contracts"
slug: "/es/docs/titan/validation/contracts"
title: "Contratos"
description: "Contratos de métodos: vincula esquemas de entrada y salida en una única declaración."
locale: "es"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Contratos {#contracts}

Un `Contract` agrupa esquemas de entrada y salida por método (además de
metadatos opcionales) para todo un servicio. `@Contract` lo aplica a la
**clase** del servicio, asignando a cada nombre de método su
`{ input, output, … }`.

## Forma básica {#basic-shape}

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
Lo que ocurre cuando se aplica el contrato —el `ValidationMiddleware`
envuelve cada método cuyo contrato declara un `input` o un `output`
(`src/validation/validation-middleware.ts`)— es lo siguiente:

1. **Validación de entrada.** El primer argumento se analiza frente al
   `input` del método antes de que se ejecute el cuerpo del método. Los
   fallos lanzan `ValidationError` (estado 422).
2. **Validación de salida.** El valor de retorno se analiza frente a
   `output` después de que se ejecute el cuerpo del método. Los fallos
   lanzan el mismo `ValidationError`: la validación de salida sigue la
   misma ruta `validateAsync` que la de entrada. Para un método `stream`,
   cada elemento emitido se valida frente a `output`.
3. **Exposición de metadatos.** El decorador almacena el contrato en los
   metadatos de reflexión (`validation:contract`) y lo fusiona con los
   metadatos `netron:service` del servicio, de modo que los clientes (y
   la consola de Omnitron) puedan inspeccionarlo.

## Por qué contratos y no solo esquemas {#why-contracts-not-just-schemas}

Un `@Validate(mc)` a nivel de método valida un método en su lugar. Un
`@Contract` a nivel de clase añade:

- **Un único objeto de contrato para todo el servicio.** Define el
  `input`/`output` de cada método en un único mapa, impórtalo y
  reutilízalo en el cliente.
- **Validación de salida en la frontera.** Detecta errores del tipo
  «devolví `undefined` cuando prometí un `User`» antes de que el valor
  salga del servicio. (Se ejecuta tanto en desarrollo como en
  producción; consulta más abajo.)
- **Introspección del formato en tránsito.** Como el contrato se
  almacena en los metadatos del servicio, la consola de Omnitron puede
  renderizarlo para cualquier servicio registrado.
- **Versionado.** Un contrato incluye metadatos, incluido `version`,
  junto con la versión del servicio.
- **Esquemas de error por estado.** El mapa `errors` de un
  `MethodContract` vincula un esquema Zod a cada estado HTTP que puede
  devolver el método.

## Versionado {#versioning}

El campo `version` de un contrato reside en sus metadatos, de forma
independiente de la versión del servicio:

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

## Plantillas de contrato predefinidas {#predefined-contract-templates}

El espacio de nombres `Contracts` incluye formas listas para usar:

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

Para un contrato totalmente personalizado también existe un
`contractBuilder()` fluido:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Esquemas de error por estado {#per-status-error-schemas}

Un `MethodContract` puede declarar la carga útil de error para cada
estado (el campo `errors` es `Record<number, ZodSchema>`: estado HTTP →
esquema de carga útil):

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

Estos esquemas son *contratos tipados para los errores que emites*, no
un interceptor automático. Lanza un error validado por contrato con
`ContractError.create(contract, method, status, payload)`: busca el
esquema para ese método y estado y analiza `payload` frente a él, de
modo que una carga útil de error mal formada falla rápido en el origen:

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

El tipo estático de `payload` se infiere a partir del contrato mediante
`ContractTypes.Errors`, por lo que un estado no listado o una carga útil
que no coincida con el esquema constituye un error en tiempo de
compilación.

## Cuándo usar `@Validate` frente a `@Contract` {#when-to-use-validate-vs-contract}

Ambos decoradores usan la **misma forma `MethodContract`**: `@Validate`
recibe un `MethodContract` y `@Contract` recibe un mapa de ellos. Por
lo tanto, la elección no tiene que ver con *qué funcionalidades de
validación* obtienes (ambos admiten `input`, `output`, `errors`,
`stream`, `options`), sino con *dónde reside el esquema* y si quieres un
único objeto de contrato con nombre, versionado e inspeccionable.

| Usa `@Validate(mc)` (método) cuando …               | Usa `@Contract(c)` (clase) cuando …                       |
| --------------------------------------------------- | --------------------------------------------------------- |
| Quieres anotar un método directamente               | Quieres un único contrato que cubra muchos métodos        |
| El esquema es local a ese método                    | Quieres un único objeto de contrato reutilizable          |
| No necesitas un contrato con nombre o versionado    | El contrato es estable y merece ser versionado            |
| La superficie del contrato es pequeña / puntual     | Los clientes o la consola deben inspeccionar toda la API  |

`@Validate` es el decorador de método por método; `@Contract` es el
decorador de clase para todo el servicio. Cuando ambos están presentes,
el `@Validate` a nivel de método prevalece para ese método (el middleware
comprueba `validation:method` antes que el contrato de la clase). Los
alias de conveniencia `@ValidateInput(schema)` y
`@ValidateOutput(schema)` envuelven a `@Validate` cuando únicamente se
requiere validar la entrada o la salida.

## Validación de salida {#output-validation}

Cuando un `MethodContract` declara `output`, el valor de retorno se
valida (tanto en desarrollo como en producción). El coste es pequeño
pero distinto de cero (~1µs por objeto). El contrato no incluye un campo
integrado para activarlo o desactivarlo por entorno; restríngelo tú
mismo (por ejemplo, omitiendo `output` fuera de desarrollo o mediante
`options`) si el perfilado muestra que importa. La validación de salida
detecta errores que de otro modo se enviarían como respuestas
incompatibles en tránsito.

## Antipatrones {#anti-patterns}

- **Esquema en línea en cada método.** Define los esquemas una vez (en
  un archivo `schemas.ts`) e impórtalos. Los esquemas en línea provocan
  desviaciones entre servidor y cliente.
- **Validar las salidas de cada método.** Reserva los esquemas de
  salida para los métodos `@Public`. Los métodos internos están tipados
  por TypeScript; la validación en tiempo de ejecución ahí supone una
  sobrecarga sin beneficio.
