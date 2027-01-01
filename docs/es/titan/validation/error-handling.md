---
sidebar_position: 3
id: "es/titan/validation/error-handling"
slug: "/es/docs/titan/validation/error-handling"
title: "Manejo de errores de validación"
description: "Qué ven los clientes cuando falla la validación y cómo darle forma."
locale: "es"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Manejo de errores de validación {#validation-error-handling}

Los fallos de validación adoptan una de dos formas de error según la capa que se haya ejecutado:

- **La validación automática de entrada `@Contract` de Netron RPC (`validateMethodInput`)**
  lanza un `TitanError` con `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` y `details.fields` rellenado **solo**
  cuando `NODE_ENV === 'development'` (los detalles mínimos en producción evitan
  la exposición del esquema).
- **`ValidationEngine` / `ValidationMiddleware` (que envuelven explícitamente `@Validate`
  o `@Contract`)** lanzan `ValidationError` (estado `422`) con errores
  estructurados por campo.

Esta página cubre ambas formas de error y cómo personalizar los mensajes de
validación orientados al cliente.

## Forma de error predeterminada {#default-error-shape}

### Fallo automático de `@Contract` en Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Cuando el despachador RPC integrado de Netron rechaza un argumento `input` de
`@Contract` inválido, los clientes reciben un `TitanError` (`400`) en lugar de
`ValidationError` (`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `ValidationError` (`422`) de `@omnitron-dev/titan/errors` y `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

El `ValidationError` canónico (de `@omnitron-dev/titan/errors`)
extiende `TitanError`, por lo que transporta `code` / `httpStatus` / `details`
como cualquier otro. Los problemas de validación viven en `details.errors`, y
la ubicación de cada problema es un **`path` de cadena separada por puntos**:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> El `ValidationError` ligero de
> `@omnitron-dev/titan/validation` (usado por `ValidationEngine`)
> difiere: allí, `code` es la cadena `'VALIDATION_ERROR'` y
> `statusCode` es `422`, y su `toJSON()` emite `{ code, message,
> errors }`. Ambos exponen los problemas bajo un arreglo `errors`, no
> `fields`.

El código de estado `422` sigue la convención REST para «sintácticamente válido
pero semánticamente incorrecto». Para las solicitudes que ni siquiera pueden
analizarse (msgpack malformado, servicio desconocido), el framework usa `400`.

## En el lado del cliente {#on-the-client-side}

Comprueba tanto `ValidationError` (`422`, cuando tu servicio lanza un
`ValidationError` canónico o se envuelve con `ValidationMiddleware`) como
`ErrorCode.INVALID_ARGUMENT` (`400`, cuando la comprobación automática de
entrada `@Contract` de Netron rechaza una llamada):

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Cuando un servicio lanza el `ValidationError` canónico de
`@omnitron-dev/titan/errors` (o `TitanError` desde la comprobación automática
`@Contract` de Netron), Netron serializa el `TitanError` y lo rehidrata en
pares binarios (y lo mapea a estado HTTP + cuerpo JSON en HTTP), preservando
`code`, `httpStatus` y `details`.

:::caution{title="Trampa de doble clase en proceso"}
Al capturar errores de validación **en proceso** desde `ValidationEngine` o
`ValidationMiddleware` (envolviendo `@Validate` / `@Contract`), el objeto lanzado
es el `ValidationError` ligero de `@omnitron-dev/titan/validation`,
**no** la subclase de `TitanError` de `@omnitron-dev/titan/errors`. Probar
`e instanceof ValidationError` contra la clase de `/errors` devuelve `false`
en proceso; importa el `ValidationError` correspondiente desde
`@omnitron-dev/titan/validation` o comprueba
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Errores estructurados por campo {#structured-field-errors}

Cada entrada en `validationErrors` (reflejada en `details.errors`):

| Campo      | Tipo       | Significado                                              |
| ---------- | ---------- | -------------------------------------------------------- |
| `path`     | `string`   | Ruta con puntos hacia el campo erróneo (`'address.zip'`) |
| `message`  | `string`   | Mensaje legible para humanos (de Zod o sobrescrito)      |
| `code`     | `string`   | Código de problema de Zod (`invalid_format`, `too_small`)|
| `expected` | `unknown?` | Lo que se esperaba (cuando corresponda)                  |
| `received` | `unknown?` | Lo que se recibió (cuando corresponda)                   |

`path` se construye uniendo la ruta del problema de Zod con `.`, de modo que los
campos anidados se leen como `'address.zip'`. Los formularios del frontend pueden
usarlo directamente:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Personalización de mensajes {#customising-messages}

Mensajes por campo mediante Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

O de forma global mediante un mapa de errores personalizado:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## Traducción a formatos de cliente {#translating-to-client-formats}

El `ValidationError` canónico tiene métodos auxiliares para formatos
comunes y consultas por campo:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` también son los elementos adecuados
para incluir en el cuerpo de una respuesta de API.)

## Errores de validación frente a errores de dominio {#validation-vs-domain-errors}

Hay dos categorías de error fáciles de confundir:

- **`ValidationError`** — la entrada no coincide con el esquema. Estado
  422. El cliente debe corregir la entrada.
- **Un error de conflicto / dominio** — la entrada coincide con el esquema pero
  no puede aplicarse (el correo electrónico ya está en uso, el pedido ya se
  envió). Estado 409, lanzado mediante `Errors.conflict(...)` (un `TitanError` con
  `ErrorCode.CONFLICT`) o un `DomainError`. El cliente debe reintentar con
  una entrada diferente o mostrar un mensaje de dominio.

Usa el adecuado. Lanzar `ValidationError` para «el correo electrónico ya está
en uso» le dice al cliente «tu correo electrónico está malformado», lo cual es
incorrecto.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Antipatrones {#anti-patterns}

- **Capturar `ValidationError` y volver a lanzarlo como `Error`.** Elimina
  el detalle estructurado; el cliente ve un 500 opaco.
- **Validar manualmente en el cuerpo del método.** Anula la ganancia de
  rendimiento del validador precompilado y duplica el esquema. Usa
  `@Validate` o `@Contract`.
- **Devolver errores de validación como valores de éxito.** Una respuesta 200
  con un arreglo `errors` obliga al cliente a comprobar tanto el estado HTTP
  como el cuerpo. Lanza el error; deja que el framework señale el fallo.

→ Volver a [Descripción general de validación](./overview.md).

## Cargas HTTP rechazadas {#rejected-http-uploads}

El transporte HTTP nativo de Node devuelve un `413` correlacionado antes de
invocar un servicio cuando la longitud declarada o el cuerpo transmitido
superan `maxRequestSize`. Descarta la entrada restante sin retener sus
fragmentos. Cerrar el socket inmediatamente después de enviar el rechazo puede
reiniciar una carga que sigue en curso, haciendo que el cliente vea `EPIPE` o
`ECONNRESET` en lugar del resultado HTTP. Por lo tanto, el transporte permite
que las direcciones de respuesta y solicitud finalicen antes de un cierre
solicitado.

Las cargas rechazadas siguen limitadas por `requestTimeout`; si la ejecución
ordinaria de solicitudes ha desactivado explícitamente ese tiempo de espera,
el valor predeterminado normal de 30 segundos sigue limitando la eliminación
de un cuerpo rechazado. Un cliente que nunca complete la carga no puede
mantener viva indefinidamente esa solicitud rechazada. Los límites de admisión
y la validación del servicio permanecen independientes.
