---
sidebar_position: 1
id: "es/titan/validation/overview"
slug: "/es/docs/titan/validation/overview"
title: "Validación"
description: "Validación de entradas basada en esquemas en el límite del servicio."
locale: "es"
canonicalId: "titan/validation/overview"
canonicalSha256: "0e58df2772ad7829"
---

# Validación {#validation}

El trabajo de un servicio es confiar en sus entradas. Para lograrlo, el framework
necesita conocer la *forma* que se supone que deben tener esas entradas. El sistema
de validación de Titan utiliza esquemas de Zod en el límite del servicio:
declarativo, rápido y con seguridad de tipos.

## Qué valida Titan {#what-titan-validates}

Por defecto, **solo lo que le pidas**. Titan no autovalida cada parámetro; eso
obligaría a que todos los métodos tuvieran un esquema incluso cuando el sistema
de tipos ya te ofrece esa garantía.

Dónde merece la pena validar:

| Límite                                                     | Validar  |
| ---------------------------------------------------------- | -------- |
| Método `@Public` llamado desde un cliente de Netron        | Sí       |
| Método interno llamado desde otro `@Service` en el mismo proceso | Opcional |
| Método auxiliar privado dentro de una clase                | No       |
| Parámetros del constructor                                 | No       |

La regla general: valida en los *límites de confianza*. Un método `@Public` es el
límite de confianza canónico; todo lo que cruza la red no es de confianza hasta
que se ha analizado frente a un esquema.

## El ejemplo mínimo {#the-minimal-example}

El despacho automático de RPC de Netron valida **los esquemas `input` declarados
mediante un `@Contract(...)` a nivel de clase** colocado **encima** de `@Service(...)`
(o pasado como `@Service({ name, version, contract })`):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Cuando la validación automática de entrada de `@Contract` falla en una llamada
RPC de Netron, el cuerpo del método no se ejecuta y Netron lanza un `TitanError`
con el código `INVALID_ARGUMENT` (`400`, con los detalles de los campos incluidos
únicamente cuando `NODE_ENV === 'development'` para evitar exponer el esquema).

### `@Validate` a nivel de método y `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Los decoradores de método `@Validate({ input?, output?, options? })`,
`@ValidateInput(schema, options?)` y `@ValidateOutput(schema, options?)`
registran metadatos de validación en el método, pero **el despacho RPC de Netron
no invoca `ValidationMiddleware` automáticamente en `v0.4.49`**. Para aplicar
`@Validate`, `@ValidateInput`, `@ValidateOutput` o la validación de `output` /
`stream` del contrato (que lanza `ValidationError`, estado `422`), instancia
`new ValidationMiddleware(new ValidationEngine())` desde
`@omnitron-dev/titan/validation` y llama a `applyToInstance(instance)` /
`wrapService(instance, contract)` (o a `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
para métodos que solo usan `@Validate`):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Cómo se ejecuta la validación {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Para el despacho automático de RPC de Netron:

1. El transporte recibe bytes.
2. msgpack decodifica en la lista de argumentos de la llamada.
3. Netron busca la entrada de `@Contract` a nivel de clase para el método
   (`validateMethodInput`) y analiza el primer argumento frente a `contract.input`.
4. Si tiene éxito: el valor analizado se pasa al cuerpo del método.
5. Si falla: Netron lanza `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`).
   El cuerpo del método no se ejecuta.

Si también quieres que se ejecuten los decoradores `@Validate`, los esquemas `output`
o la validación de fragmentos de `stream`, envuelve el servicio con
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(o `wrapService(instance, contract)` / `wrapMethod(...)`); ese envoltorio
valida antes y después del cuerpo del método y lanza `ValidationError` (`422`).
`ValidationEngine` almacena en caché los validadores compilados de forma
incondicional tras el primer uso.

## Qué puedes expresar {#what-you-can-express}

Zod te ofrece el conjunto completo de herramientas:

- Tipos primitivos (`string`, `number`, `boolean`, `date`).
- Tipos compuestos (`object`, `array`, `tuple`, `union`, `intersection`).
- Refinamientos (`min`, `max`, `regex`, `email`, predicados personalizados).
- Transformaciones (`trim`, `toLowerCase`, mapeos personalizados).
- Uniones discriminadas (`z.discriminatedUnion`).
- Esquemas recursivos (`z.lazy`).
- Tipos con marca (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

El tipo de TypeScript `z.infer<typeof OrderSchema>` es el tipo que ve el cuerpo
de tu método.

## Opciones de resultado de validación {#validation-result-options}

El comportamiento se controla mediante las `options` del contrato
(`ValidationOptions`). El campo `mode` decide cómo se tratan las claves
desconocidas:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Otros campos activos de `ValidationOptions` incluyen `abortEarly`, `coerce` y
`errorFormat` (`'simple' | 'detailed'`). En `v0.4.49`, `cacheValidators`,
`lazyCompilation` y `errorMap` por llamada existen en el tipo, pero no tienen
efecto en tiempo de ejecución: los validadores compilados se almacenan en caché
incondicionalmente y los mapas de errores personalizados deben registrarse de
forma global con `z.setErrorMap(...)`. El comportamiento exacto por defecto para
claves desconocidas depende del esquema (un `z.object` simple descarta las
claves desconocidas salvo que se aplique `.strict()` / `.passthrough()`); para
APIs en producción, sé explícito.

## Sigue leyendo {#read-on}

| Página                                            | Cuándo leerla                                        |
| ------------------------------------------------- | ---------------------------------------------------- |
| [Contratos](./contracts.md)                       | Esquemas de entrada y salida por método como contratos |
| [Manejo de errores](./error-handling.md)          | Qué ven los clientes cuando falla la validación      |
