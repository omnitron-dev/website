---
sidebar_position: 3
id: "es/titan/configuration/validation"
slug: "/es/docs/titan/configuration/validation"
title: "Validación de configuración"
description: "Configuración verificada por esquema: falla en el arranque, no a las 3 de la mañana."
locale: "es"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Validación de configuración {#configuration-validation}

Un esquema tipado para tu configuración es la mejora de fiabilidad más
económica que puedes adoptar. Una configuración errónea se convierte en un
fallo al iniciar en lugar de un colapso en tiempo de ejecución horas después.

## Definir un esquema {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) en un objeto anidado descarta los valores predeterminados internos"}

En zod 4, `.default(v)` es un valor predeterminado de **salida**: cuando la
clave está ausente, `v` se devuelve tal cual, sin ser analizado. Por lo tanto,
`z.object({ tier: …default('memory') }).default({})` produce `{}`: los valores
predeterminados internos nunca se ejecutan y `config.cache.tier` es `undefined`,
mientras que el esquema se lee como si no pudiera serlo. TypeScript lo rechaza
(el valor predeterminado debe satisfacer el tipo de salida), lo cual conviene no
omitir mediante una conversión de tipo.

`.prefault({})` es el valor predeterminado de **entrada**: el valor se analiza,
por lo que los valores predeterminados internos se aplican y obtienes
`{ tier: 'memory', ttlMs: 60000 }`. Escribir el objeto completo — `.default({ tier: 'memory', ttlMs: 60_000 })` — también funciona, a costa de declarar cada valor predeterminado dos veces.
:::

Conéctalo. **`validateOnStartup` es obligatorio**: no tiene valor
predeterminado, por lo que un esquema por sí solo no es analizado por nada y una
configuración no válida se carga en silencio:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Qué ocurre en el arranque {#what-happens-at-boot}

1. Las fuentes se cargan y se fusionan en un objeto de configuración candidato.
2. El candidato se analiza contra el esquema.
3. Si tiene éxito: el resultado tipado se congela y se expone mediante
   `ConfigService`.
4. Si falla: `ConfigService.initialize()` lanza
   `Errors.badRequest('Configuration validation failed', { errors })`,
   que se manifiesta como un `TitanError` con código `BAD_REQUEST`. No existe
   una clase `ConfigValidationError`.

Cada campo no válido se incluye en `details.errors`, una entrada por cada
incidencia de Zod:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` es la ruta de la incidencia de Zod unida con `.`, por lo que un campo
anidado se lee como `database.url`. Usa esto para fallar rápido en CI: una
configuración que no valida en local tampoco validará en producción.

Esto solo se ejecuta cuando tanto `validateOnStartup` como `schema` están
establecidos, como se muestra arriba.

## Valores predeterminados {#defaults}

Los valores predeterminados a nivel de esquema (`z.number().default(60_000)`) se
aplican cuando ninguna fuente proporciona el valor. Este es el lugar adecuado
para un «valor predeterminado razonable para desarrollo»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

No pongas aquí valores predeterminados de producción; deben provenir de
`production.yaml` para que sean explícitos.

## Coerción {#coercion}

`@omnitron-dev/titan/validation` expone Zod con la coerción habilitada para
fuentes de variables de entorno. Un campo `z.number()` puede leer su valor
desde la cadena `"3000"` y convertirlo. Lo mismo aplica para booleanos y
fechas.

Para un análisis más estricto (la fuente debe proporcionar el tipo correcto),
usa `z.number().strict()`, etc.

## Validación por sección {#per-section-validation}

Puedes validar solo una parte de la configuración sin cargar todo el esquema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` analiza el valor en `path` (o toda la
configuración cuando se omite `path`) y lanza una excepción si no coincide.

Útil en módulos dinámicos cuyas opciones son un subárbol de la configuración
global.

## Tipos con marca para mayor seguridad {#branded-types-for-safety}

Para valores que nunca deberían convertirse entre sí por accidente (p. ej., URL
frente a cadenas simples), usa `.brand` de Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` y `string` ahora son tipos distintos; no puedes pasar una cadena
simple donde se espera un `DatabaseUrl`. Detecta errores del tipo «olvidé leer
la clave de configuración correcta» a nivel de tipos.

## Antipatrones {#anti-patterns}

- **`z.unknown()` por todas partes.** Anula el propósito. Usa tipos
  específicos; si un valor puede tener una de varias formas, usa una unión.
- **Validar en código en lugar de en el esquema.** Una comprobación en tiempo de
  ejecución en `onInit` está bien para invariantes derivadas del estado (el
  esquema de la base de datos coincide con mi código), pero no para la forma de
  la configuración; para eso está el esquema.
- **Opcional frente a valor predeterminado para valores de producción.** Usa
  valores predeterminados para comodidades de desarrollo. Los valores de
  producción deben ser obligatorios para que la falta de uno haga fallar el
  arranque.
