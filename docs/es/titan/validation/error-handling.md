---
sidebar_position: 3
id: "es/titan/validation/error-handling"
slug: "/es/docs/titan/validation/error-handling"
title: "Manejo de errores de validación"
description: "Qué ven los clientes cuando falla la validación y cómo darle forma."
locale: "es"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Manejo de errores de validación {#validation-error-handling}

Cuando la validación falla, el framework lanza un `ValidationError`. El
cliente recibe la misma clase con la misma carga útil a través de la red.
Esta página explica qué contiene el error y cómo personalizar su
estructura para el cliente.

## Estructura predeterminada del error {#default-error-shape}

El `ValidationError` canónico (de `@omnitron-dev/titan/errors`)
extiende `TitanError`, por lo que incluye `code` / `httpStatus` / `details`
como cualquier otro error. Los problemas de validación se encuentran en
`details.errors`, y la ubicación de cada problema es un **`path` como cadena
separada por puntos**:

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
> `@omnitron-dev/titan/validation` (utilizado por `ValidationEngine`)
> es diferente: allí, `code` es la cadena `'VALIDATION_ERROR'` y
> `statusCode` es `422`, y su método `toJSON()` emite `{ code, message,
> errors }`. Ambos exponen los problemas bajo un arreglo `errors`, no
> `fields`.

El código de estado `422` sigue la convención REST para "sintácticamente
válido, pero semánticamente incorrecto". Para las solicitudes que no se
pueden analizar en absoluto (msgpack malformado, servicio desconocido), el
framework utiliza `400`.

## En el lado del cliente {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

El error se conserva a través de la red: Netron serializa el
`TitanError` y lo rehidrata como la misma clase (la jerarquía se
comparte mediante `@omnitron-dev/netron-protocol`), de modo que `code`,
`httpStatus` y `details` se mantienen intactos.

## Errores de campo estructurados {#structured-field-errors}

Cada entrada en `validationErrors` (reflejada en `details.errors`):

| Campo      | Tipo       | Significado                                                   |
| ---------- | ---------- | ------------------------------------------------------------- |
| `path`     | `string`   | Ruta con puntos hacia el campo inválido (`'address.zip'`)     |
| `message`  | `string`   | Mensaje legible para humanos (de Zod o personalizado)         |
| `code`     | `string`   | Código de problema de Zod (`invalid_format`, `too_small`)     |
| `expected` | `unknown?` | Lo que se esperaba (cuando aplica)                            |
| `received` | `unknown?` | Lo que se recibió (cuando aplica)                             |

`path` se construye uniendo la ruta del problema de Zod con `.`, por lo
que los campos anidados se ven como `'address.zip'`. Los formularios del
frontend pueden usarlo directamente:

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

O globalmente mediante un mapa de errores personalizado:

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

(`getSimpleFormat` / `getDetailedFormat` también son los formatos adecuados
para incluir en el cuerpo de una respuesta de API.)

## Errores de validación frente a errores de dominio {#validation-vs-domain-errors}

Hay dos categorías de errores fáciles de confundir:

- **`ValidationError`**: la entrada no coincide con el esquema. Estado
  422. El cliente debe corregir la entrada.
- **Un error de conflicto o de dominio**: la entrada coincide con el
  esquema, pero no se puede aplicar (el correo electrónico ya está en uso,
  el pedido ya fue enviado). Estado 409, lanzado mediante
  `Errors.conflict(...)` (un `TitanError` con `ErrorCode.CONFLICT`) o un
  `DomainError`. El cliente debe reintentar con una entrada diferente o
  mostrar un mensaje de dominio.

Utilice el adecuado. Lanzar `ValidationError` para "el correo electrónico
ya está en uso" le indica al cliente "su correo electrónico tiene un formato
incorrecto", lo cual es erróneo.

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
  rendimiento del validador precompilado y duplica el esquema. Use
  `@Validate` o `@Contract`.
- **Devolver errores de validación como valores exitosos.** Una respuesta 200
  con un arreglo `errors` obliga al cliente a comprobar tanto el estado HTTP
  como el cuerpo. Lance el error y deje que el framework señale el fallo.

→ Volver a [Resumen de validación](./overview.md).

## Cargas HTTP rechazadas {#rejected-http-uploads}

El transporte HTTP nativo de Node devuelve un `413` correlacionado antes de
invocar un servicio cuando la longitud declarada o el cuerpo transmitido en
streaming supera `maxRequestSize`. Descarta la entrada restante sin retener
sus fragmentos. Cerrar el socket inmediatamente después de enviar el rechazo
puede restablecer una carga aún en curso, lo que provoca que el cliente vea
`EPIPE` o `ECONNRESET` en lugar del resultado HTTP. Por lo tanto, el transporte
permite que las direcciones de respuesta y solicitud finalicen antes de
ejecutar un cierre solicitado.

Las cargas rechazadas siguen limitadas por `requestTimeout`; si la ejecución
ordinaria de la solicitud ha deshabilitado explícitamente ese tiempo de espera,
el valor predeterminado normal de 30 segundos sigue limitando el descarte de
un cuerpo rechazado. Un cliente que nunca completa la carga no puede mantener
esa solicitud rechazada activa indefinidamente. Los límites de admisión y la
validación del servicio permanecen independientes.
