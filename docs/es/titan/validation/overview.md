---
sidebar_position: 1
id: "es/titan/validation/overview"
slug: "/es/docs/titan/validation/overview"
title: "Validación"
description: "Validación de entradas basada en esquemas en el límite del servicio."
locale: "es"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Validación {#validation}

El trabajo de un servicio es confiar en sus entradas. Para ello, el framework
necesita conocer la *forma* que se supone que deben tener las entradas. El sistema
de validación de Titan utiliza esquemas Zod en el límite del servicio:
declarativo, rápido y con seguridad de tipos.

## Qué valida Titan {#what-titan-validates}

Por defecto, **solo lo que le pidas**. Titan no valida automáticamente
cada parámetro —eso obligaría a cada método a tener un esquema incluso
cuando el sistema de tipos ya te da esa garantía.

Dónde compensa validar:

| Límite                                                           | Validar  |
| ---------------------------------------------------------------- | -------- |
| Método `@Public` llamado desde un cliente de Netron              | Sí       |
| Método interno llamado desde otro `@Service` en el mismo proceso | Opcional |
| Auxiliar privado dentro de una clase                             | No       |
| Parámetros del constructor                                       | No       |

La regla general: valida en los *límites de confianza*. Un método `@Public`
es el límite de confianza canónico; lo que cruza la red no es confiable
hasta que se haya analizado frente a un esquema.

## El ejemplo mínimo {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` valida el **primer argumento** del método frente a
`input`. Existen abreviaturas como `@ValidateInput(schema, options?)` y
`@ValidateOutput(schema, options?)` para los casos comunes.

El cuerpo de `create` solo se ejecuta si la entrada supera la validación. Si
no es así, quien realiza la llamada recibe un `ValidationError` tipado con los
mensajes de error por campo del esquema.

## Cómo se ejecuta la validación {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

La validación ocurre **antes** del cuerpo del método, como parte del
despacho de llamadas de Netron:

1. El transporte recibe bytes.
2. msgpack decodifica los bytes en el objeto de argumentos de la llamada.
3. `@Validate({ input })` (o un `@Contract` a nivel de clase) ejecuta el
   esquema sobre el primer argumento del método.
4. En caso de éxito: el valor analizado (y posiblemente transformado) reemplaza
   la entrada sin procesar. El cuerpo del método se ejecuta con el valor confiable.
5. En caso de fallo: se devuelve un `ValidationError` al cliente. El
   cuerpo del método no se ejecuta.

El esquema se **precompila** en el momento de aplicar el decorador, no en cada llamada.
La sobrecarga de validación por llamada es de microsegundos para esquemas típicos.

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

El tipo de TypeScript `z.infer<typeof OrderSchema>` es el tipo que ve
el cuerpo de tu método.

## Opciones del resultado de validación {#validation-result-options}

El comportamiento se controla mediante las `options` del contrato
(`ValidationOptions`). El campo `mode` decide cómo se tratan las claves
desconocidas:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Otras opciones de `ValidationOptions` incluyen `abortEarly`, `coerce`,
`errorFormat` (`'simple' | 'detailed'`), `errorMap` y
`cacheValidators`. El valor predeterminado exacto depende del esquema (un
`z.object` simple descarta las claves desconocidas a menos que se aplique `.strict()`/`.passthrough()`);
para APIs en producción, sé explícito.

## Sigue leyendo {#read-on}

| Página                                            | Cuándo leer                                                  |
| ------------------------------------------------- | ------------------------------------------------------------ |
| [Contratos](./contracts.md)                       | Esquemas de entrada y salida por método como contratos       |
| [Manejo de errores](./error-handling.md)          | Qué ven los clientes cuando falla la validación              |
