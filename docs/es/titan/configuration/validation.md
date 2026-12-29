---
sidebar_position: 3
id: "es/titan/configuration/validation"
slug: "/es/docs/titan/configuration/validation"
title: "Validación de configuración"
description: "Configuración validada por esquema: falla en el arranque, no a las 3 AM."
locale: "es"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Validación de configuración {#configuration-validation}

Un esquema tipado para tu configuración es la mejora de fiabilidad más económica que puedes adoptar. Una configuración incorrecta se convierte en un fallo al inicio en lugar de una caída en tiempo de ejecución horas después.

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

:::warning{title=".default({}) en un objeto anidado omite los valores predeterminados internos"}

En Zod 4, `.default(v)` es un valor predeterminado de **salida**: cuando la clave está ausente, `v` se devuelve tal cual, sin analizarse. Por eso, `z.object({ tier: …default('memory') }).default({})` produce `{}`: los valores predeterminados internos nunca se ejecutan y `config.cache.tier` queda en `undefined`, aunque el esquema aparente que no puede serlo. TypeScript lo rechaza (el valor predeterminado debe satisfacer el tipo de salida), y conviene no eludirlo mediante una conversión de tipos.

`.prefault({})` es el valor predeterminado de **entrada**: el valor se analiza, por lo que se aplican los valores predeterminados internos y obtienes `{ tier: 'memory', ttlMs: 60000 }`. Escribir el objeto completo —`.default({ tier: 'memory', ttlMs: 60_000 })`— también funciona, a costa de declarar cada valor predeterminado dos veces.
:::

Conéctalo. **`validateOnStartup` es obligatorio** —no tiene valor predeterminado, por lo que un esquema por sí solo no es analizado por nada y una configuración inválida se carga en silencio:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Qué ocurre en el arranque {#what-happens-at-boot}

1. Las fuentes se cargan y se combinan en un objeto de configuración candidato.
2. Cuando tanto `validateOnStartup: true` como `schema` están establecidos, `ConfigService.onInit()` valida la configuración combinada frente al esquema (nota: `ConfigValidatorService` ejecuta `schema.parse(config)` para comprobar la validez y descarta la copia analizada —**no** congela `this.config` y **no** vuelve a escribir los valores de `.default()` / `.prefault({})` de Zod en el almacén sin procesar de `ConfigService`).
3. En caso de éxito: la configuración cargada se expone a través de `ConfigService` (usa `config.getTyped(AppConfigSchema)` o `ConfigModule.forFeature(name, schema)` para obtener el objeto analizado por Zod con los valores predeterminados del esquema aplicados).
4. En caso de fallo: `ConfigService.onInit()` lanza `Errors.badRequest('Configuration validation failed', { errors })`, que aparece como un `TitanError` con código `BAD_REQUEST`. No existe una clase `ConfigValidationError`.

Cada campo inválido se incluye en `details.errors`, con una entrada por cada problema de Zod:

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

`path` es la ruta del problema de Zod unida con `.`, de modo que un campo anidado se lee como `database.url`. Úsalo para fallar rápido en CI: una configuración que no valida en local tampoco validará en producción.

Esto solo se ejecuta cuando tanto `validateOnStartup` como `schema` están establecidos, como se mostró arriba.

## Valores predeterminados {#defaults}

Los valores predeterminados a nivel de esquema (`z.number().default(60_000)`) se aplican al leer mediante `config.getTyped(schema, path?)` o `ConfigModule.forFeature(name, schema)` (la validación al inicio por sí sola no vuelve a escribir los valores predeterminados de Zod en las consultas directas `config.get(...)`: pasa un argumento de respaldo a `config.get(path, fallback)` o usa `ConfigModule.forRoot({ defaults })` para consultas directas). Este es el lugar adecuado para un «valor predeterminado razonable para desarrollo»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

No pongas aquí valores predeterminados de producción; deben provenir de `production.yaml` para que sean explícitos.

## Coerción {#coercion}

`@omnitron-dev/titan/validation` reexporta el Zod estándar (`export { z } from 'zod'`) sin un envoltorio de coerción personalizado. En su lugar, `ConfigLoaderService.parseEnvValue()` preanaliza las cadenas de variables de entorno en booleanos (`true` / `false`), enteros/flotantes, `null` y arreglos/objetos JSON, de modo que un campo `z.number()` o `z.boolean()` recibe el tipo primitivo analizado desde una fuente `env`. Las fechas **no** se analizan automáticamente mediante `parseEnvValue()` (permanecen como cadenas a menos que tu esquema use `z.coerce.date()`).

## Validación por sección {#per-section-validation}

Puedes validar solo una porción de la configuración sin cargar todo el esquema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` analiza el valor en `path` (o toda la configuración cuando se omite `path`) y lanza una excepción si no coincide.

Resulta útil en módulos dinámicos cuyas opciones son un subárbol de la configuración global.

## Tipos con marca para mayor seguridad {#branded-types-for-safety}

Para valores que nunca deberían convertirse entre sí por accidente (por ejemplo, URL frente a cadenas simples), usa `.brand` de Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` y `string` son ahora tipos distintos; no puedes pasar una cadena simple donde se espera un `DatabaseUrl`. Detecta errores del tipo «olvidé leer la clave de configuración correcta» a nivel de tipos.

## Antipatrones {#anti-patterns}

- **`z.unknown()` en todas partes.** Anula el propósito. Usa tipos específicos; si un valor puede tener una de varias formas, usa una unión.
- **Validar en código en lugar de en el esquema.** Una comprobación en tiempo de ejecución en `onInit` está bien para invariantes derivadas del estado (que el esquema de la base de datos coincida con mi código), pero no para la forma de la configuración; para eso está el esquema.
- **Opcional frente a predeterminado para valores de producción.** Usa valores predeterminados para comodidades de desarrollo. Los valores de producción deben ser obligatorios para que la ausencia de uno haga fallar el arranque.
