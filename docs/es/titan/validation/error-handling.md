---
sidebar_position: 3
id: "es/titan/validation/error-handling"
slug: "/es/docs/titan/validation/error-handling"
title: "Manejo de errores de validación"
description: "Qué ven los clientes cuando falla la validación y cómo darle forma."
locale: "es"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Manejo de errores de validación {#validation-error-handling}

Los fallos de validación adoptan una de dos estructuras de error según la capa que se haya ejecutado:

- **La validación automática de entrada `@Contract` de Netron RPC (`validateMethodInput`)**
  lanza un `TitanError` con `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` y `details.fields` rellenado **únicamente**
  cuando `NODE_ENV === 'development'` (los detalles mínimos en producción evitan
  exponer el esquema).
- **`ValidationEngine` / `ValidationMiddleware` (que envuelven explícitamente `@Validate`
  o `@Contract`)** lanzan `ValidationError` (estado `422`) con errores estructurados
  por campo.

Esta página cubre ambas estructuras de error y cómo personalizar los mensajes
de validación visibles para el cliente.

## Estructura de error predeterminada {#default-error-shape}

### Fallo automático de RPC de Netron en `@Contract` (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Cuando el despachador RPC integrado de Netron rechaza un argumento `input`
inválido de `@Contract`, los clientes reciben un `TitanError` (`400`) en lugar de `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `ValidationError` (`422`) de `@omnitron-dev/titan/errors` y `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

El `ValidationError` canónico (de `@omnitron-dev/titan/errors`)
extiende `TitanError`, por lo que incluye `code` / `httpStatus` / `details`
como cualquier otro error. Las incidencias de validación residen en `details.errors` y
la ubicación de cada incidencia es una **`path` en formato de cadena separada por puntos**:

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
> difiere: en ese caso, `code` es la cadena `'VALIDATION_ERROR'`,
> `statusCode` es `422` y su `toJSON()` emite `{ code, message,
> errors }`. Ambos exponen las incidencias bajo un arreglo `errors`, no
> `fields`.

El código de estado `422` sigue la convención REST para «sintácticamente válido pero
semánticamente incorrecto». Para solicitudes que no se pueden analizar en absoluto (msgpack
malformado, servicio desconocido), el framework utiliza `400`.

## En el lado del cliente {#on-the-client-side}

Comprueba tanto `ValidationError` (`422`, cuando tu servicio lanza un
`ValidationError` canónico o se envuelve con `ValidationMiddleware`) como
`ErrorCode.INVALID_ARGUMENT` (`400`, cuando la comprobación automática `@Contract` de
Netron rechaza una llamada):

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
`@omnitron-dev/titan/errors` (o `TitanError` desde la comprobación automática `@Contract`
de Netron), Netron serializa el `TitanError` y lo rehidrata en
pares binarios (y lo asigna a estado HTTP + cuerpo JSON en HTTP), preservando
`code`, `httpStatus` y `details`.

:::caution{title="Trampa de doble clase en el mismo proceso"}
Al capturar errores de validación **en el mismo proceso** desde `ValidationEngine` o
`ValidationMiddleware` (envolviendo `@Validate` / `@Contract`), el objeto lanzado
es el `ValidationError` ligero de `@omnitron-dev/titan/validation` —
**no** la subclase de `TitanError` de `@omnitron-dev/titan/errors`. Comprobar
`e instanceof ValidationError` contra la clase de `/errors` devuelve `false`
en el mismo proceso; importa el `ValidationError` correspondiente desde
`@omnitron-dev/titan/validation` o verifica
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Errores estructurados por campo {#structured-field-errors}

Cada entrada en `validationErrors` (reflejada en `details.errors`):

| Campo      | Tipo       | Significado                                                   |
| ---------- | ---------- | ------------------------------------------------------------- |
| `path`     | `string`   | Ruta separada por puntos al campo incorrecto (`'address.zip'`) |
| `message`  | `string`   | Mensaje legible para humanos (de Zod o sobrescrito)           |
| `code`     | `string`   | Código de incidencia de Zod (`invalid_format`, `too_small`)   |
| `expected` | `unknown?` | Qué se esperaba (cuando corresponda)                          |
| `received` | `unknown?` | Qué se recibió (cuando corresponda)                           |

`path` se construye uniendo la ruta de la incidencia de Zod con `.`, por lo que los
campos anidados se leen como `'address.zip'`. Los formularios del frontend pueden usarla directamente:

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

## Conversión a formatos para el cliente {#translating-to-client-formats}

El `ValidationError` canónico dispone de métodos auxiliares para formatos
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

(`getSimpleFormat` / `getDetailedFormat` también son las opciones adecuadas para
incluir en el cuerpo de una respuesta API.)

## Errores de validación frente a errores de dominio {#validation-vs-domain-errors}

Hay dos categorías de errores fáciles de confundir:

- **`ValidationError`** — la entrada no coincide con el esquema. Estado
  422. El cliente debe corregir la entrada.
- **Un error de conflicto / dominio** — la entrada coincide con el esquema pero
  no puede aplicarse (el correo electrónico ya está en uso, el pedido ya fue enviado).
  Estado 409, lanzado mediante `Errors.conflict(...)` (un `TitanError` con
  `ErrorCode.CONFLICT`) o un `DomainError`. El cliente debe reintentar con
  otra entrada o mostrar un mensaje de dominio.

Usa el adecuado. Lanzar `ValidationError` para «el correo electrónico ya está
en uso» le indica al cliente «tu correo electrónico está malformado», lo cual es incorrecto.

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
  rendimiento del validador precompilado y duplica el
  esquema. Usa `@Validate` o `@Contract`.
- **Devolver errores de validación como valores de éxito.** Una respuesta 200
  con un arreglo `errors` obliga al cliente a comprobar tanto el estado HTTP
  como el cuerpo. Lanza el error y deja que el framework señale el fallo.

→ Volver a [Resumen de validación](./overview.md).

## Cargas HTTP rechazadas {#rejected-http-uploads}

El transporte HTTP nativo de Node devuelve un `413` correlacionado antes de invocar un
servicio cuando la longitud declarada o el cuerpo en streaming supera
`maxRequestSize`. Descarta la entrada restante sin retener sus fragmentos.
Cerrar el socket inmediatamente después de enviar el rechazo puede restablecer una carga
aún en curso, haciendo que el cliente vea `EPIPE` o `ECONNRESET` en lugar del
resultado HTTP. Por ello, el transporte permite que tanto la respuesta como la solicitud
finalicen antes de un cierre solicitado.

Las cargas rechazadas siguen acotadas por `requestTimeout`; si la ejecución ordinaria
de solicitudes ha deshabilitado explícitamente ese tiempo de espera, el valor predeterminado
normal de 30 segundos sigue limitando la eliminación de un cuerpo rechazado. Un cliente que
nunca complete la carga no puede mantener viva indefinidamente esa solicitud rechazada. Los
límites de admisión y la validación del servicio permanecen independientes.
