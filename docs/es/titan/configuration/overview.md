---
sidebar_position: 1
id: "es/titan/configuration/overview"
slug: "/es/docs/titan/configuration/overview"
title: "Configuración"
description: "Configuración por capas, validada y recargable en caliente para aplicaciones Titan."
locale: "es"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c6d85656dab426b0"
---

# Configuración {#configuration}

`ConfigModule` es uno de los servicios principales que se cargan automáticamente con cada
aplicación Titan (junto con `LoggerModule` y el singleton `Netron` de `NETRON_TOKEN`).
Desactívalo con `disableCoreModules: true` si necesitas proporcionar el tuyo propio.

Este es el punto de entrada. Más detalles en:

- [Fuentes](./sources.md) — archivos, env, argv, objetos, remotas.
- [Validación](./validation.md) — configuración verificada por esquema al arranque.
- [Recarga en caliente](./hot-reload.md) — `ConfigWatcherService` y el callback `onChange`.

## El modelo mental {#the-mental-model}

La configuración funciona **por capas**: múltiples fuentes se combinan en un único
objeto tipado. Las fuentes posteriores sobrescriben a las anteriores. Opcionalmente
se valida frente a un esquema de Zod.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` también acepta `defaults` (valores predeterminados en línea de forma abreviada),
`cache: { enabled, ttl }`, `global` y `environment`. Para una configuración asíncrona usa
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, y
para subárboles tipados de funcionalidades usa `ConfigModule.forFeature(name, schema)`.

> **Tres salvedades de `ConfigModule` en `v0.4.46`:**
> - `defaults` se **ignora siempre que también se proporcione `sources`** — si pasas
>   `sources`, coloca `{ type: 'object', data: defaults }` al principio de `sources`
>   en su lugar.
> - `ConfigModule.forRootAsync({ imports })` **no** adjunta `imports` al
>   `DynamicModule` devuelto — importa los módulos que necesita `inject` directamente en
>   tu módulo raíz o módulo de funcionalidad.
> - `ConfigModule.forFeature(name, schema)` registra su proveedor de fábrica asíncrona
>   validado bajo `createToken(\`Config:${name}\`)` (de
>   `@omnitron-dev/titan/nexus`), así que inyecta ese token para recibir el fragmento tipado.

## Lectura de la configuración {#reading-config}

### A través de `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` devuelve el valor en la ruta con puntos usando el
genérico `<T>` proporcionado por quien llama (**no** se tipa automáticamente desde el
esquema de Zod a nivel de módulo). Usa `getTyped<T>(schema, path?)` (o
`ConfigModule.forFeature(name, schema)`) cuando quieras validación de Zod,
tipos de retorno inferidos y la aplicación de valores `.default()` / `.prefault()` de Zod.

### A través de decoradores {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` de `@omnitron-dev/titan/module/config` es un decorador de parámetro
abreviado para `@Inject(CONFIG_SERVICE_TOKEN)` — inyecta la
**instancia de `ConfigService`**, no un objeto de configuración sin procesar. (Nota:
`@omnitron-dev/titan/decorators` exporta un decorador `@InjectConfig(path)` distinto
respaldado por el almacén de configuración interno de Nexus.)

:::warning{title="Decoradores de configuración solo de metadatos en `v0.4.46`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` y `@ConfigProvider` (un decorador de método) de
`@omnitron-dev/titan/module/config` son stubs solo de metadatos en `v0.4.46` y
**no** están conectados a `ConfigModule`, `ConfigService` ni a Nexus DI (`@Config`
lee `this.__configService`, que nada asigna, por lo que siempre se evalúa como
`undefined`). Inyecta siempre `ConfigService` mediante `@Inject(CONFIG_SERVICE_TOKEN)`
(o `@InjectConfig()`) y suscríbete a los cambios con `config.onChange(...)`.
:::

## Por qué validar al arranque {#why-validate-at-boot}

Tener un esquema tipado para tu configuración implica que:

- **Los errores de configuración fallan al inicio**, no en la primera llamada
  que necesita el valor incorrecto.
- **Lecturas tipadas de subárboles** — `config.getTyped(CacheConfigSchema, 'cache')`
  y `ConfigModule.forFeature('cache', CacheConfigSchema)` devuelven el
  tipo inferido de Zod con los valores predeterminados aplicados.
- **La documentación vive en el esquema** — quienes leen el código saben qué configuración
  acepta la aplicación leyendo el esquema de Zod.

## Cuándo usar cada enfoque {#when-to-use-what}

| Enfoque | Cuándo |
| -------- | ------ |
| `ConfigService.get(path, default?)` | Lectura de claves individuales o rutas de claves dinámicas |
| `ConfigService.getTyped(schema, path?)` | Lecturas de subárboles validadas y tipadas con valores predeterminados de Zod aplicados |
| `ConfigModule.forFeature(name, schema)` | Proveer un fragmento validado de configuración de funcionalidad a un módulo |
| Constantes en tiempo de compilación | Valores en tiempo de compilación que no cambian según el entorno |

Para valores que cambian según el entorno, usa **siempre** configuración —
escribir `localhost:5432` directamente en el código te ata a un único despliegue.

## Sigue leyendo {#read-on}

- [Fuentes](./sources.md) — cada tipo de fuente y lo que acepta.
- [Validación](./validation.md) — patrones de esquemas y manejo de
  errores.
- [Recarga en caliente](./hot-reload.md) — `ConfigWatcherService` y el
  callback `ConfigService.onChange()`.
