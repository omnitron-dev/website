---
sidebar_position: 1
id: "es/titan/configuration/overview"
slug: "/es/docs/titan/configuration/overview"
title: "Configuración"
description: "Configuración por capas, validada y recargable en caliente para aplicaciones Titan."
locale: "es"
canonicalId: "titan/configuration/overview"
canonicalSha256: "7df5436bad0c4410"
---

# Configuración {#configuration}

`ConfigModule` es uno de los dos módulos principales que se cargan automáticamente en toda aplicación Titan (el otro es `LoggerModule`). Desactívalo con `disableCoreModules: true` si necesitas proporcionar el tuyo.

Este es el punto de entrada. Más detalles en:

- [Fuentes](./sources.md) — archivos, env, argv, objetos, remoto.
- [Validación](./validation.md) — configuración verificada mediante esquemas al arrancar.
- [Recarga en caliente](./hot-reload.md) — `ConfigWatcherService` y el callback `onChange`.

## El modelo mental {#the-mental-model}

La configuración funciona **por capas**: múltiples fuentes se fusionan en un único objeto tipado. Las fuentes posteriores sobrescriben a las anteriores. De forma opcional, se valida contra un esquema Zod.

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

`ConfigModule.forRoot` también acepta `defaults` (valores predeterminados abreviados en línea), `cache: { enabled, ttl }`, `global` y `environment`. Para una configuración asíncrona, usa `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, y para subárboles tipados de funcionalidades, usa `ConfigModule.forFeature(name, schema)`.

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

`get<T>(path, default?)` devuelve el valor en la ruta separada por puntos utilizando el genérico `<T>` proporcionado por quien llama (**no** se tipa automáticamente a partir del esquema Zod a nivel de módulo). Usa `getTyped<T>(schema, path?)` (o `ConfigModule.forFeature(name, schema)`) cuando quieras validación con Zod, tipos de retorno inferidos y la aplicación de los valores `.default()` / `.prefault()` de Zod.

### A través de decoradores {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` de `@omnitron-dev/titan/module/config` es un decorador de parámetro abreviado para `@Inject(CONFIG_SERVICE_TOKEN)` — inyecta la **instancia de `ConfigService`**, no un objeto de configuración sin procesar. (Nota: `@omnitron-dev/titan/decorators` exporta un decorador `@InjectConfig(path)` distinto, respaldado por el almacén de configuración interno de Nexus).

:::warning{title="Decoradores de configuración solo de metadatos en `v0.4.45`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`, `@ConfigDefaults` y `@ConfigProvider` (un decorador de método) de `@omnitron-dev/titan/module/config` son stubs solo de metadatos en `v0.4.45` y **no** están conectados a `ConfigModule`, `ConfigService` ni a la inyección de dependencias de Nexus (`@Config` lee `this.__configService`, que nada establece, por lo que siempre evalúa a `undefined`). Inyecta siempre `ConfigService` mediante `@Inject(CONFIG_SERVICE_TOKEN)` (o `@InjectConfig()`) y suscríbete a los cambios con `config.onChange(...)`.
:::

## Por qué validar al arrancar {#why-validate-at-boot}

Un esquema tipado para tu configuración implica:

- **Los errores de configuración fallan al iniciar**, no en la primera llamada que necesita el valor incorrecto.
- **Lecturas de subárboles tipados** — `config.getTyped(CacheConfigSchema, 'cache')` y `ConfigModule.forFeature('cache', CacheConfigSchema)` devuelven el tipo Zod inferido con los valores predeterminados aplicados.
- **La documentación vive en el esquema** — los lectores saben qué configuración acepta la aplicación leyendo el esquema Zod.

## Cuándo usar cada opción {#when-to-use-what}

| Enfoque | Cuándo |
| ------- | ------ |
| `ConfigService.get(path, default?)` | Al leer claves individuales o rutas de claves dinámicas |
| `ConfigService.getTyped(schema, path?)` | Lecturas de subárboles tipados y validados con valores predeterminados de Zod aplicados |
| `ConfigModule.forFeature(name, schema)` | Al proporcionar un segmento validado de configuración de funcionalidad a un módulo |
| Constantes en tiempo de compilación | Valores en tiempo de compilación que no cambian según el entorno |

Para los valores que cambian según el entorno, usa **siempre** la configuración: dejar `localhost:5432` fijo en el código te ata a un único despliegue.

## Sigue leyendo {#read-on}

- [Fuentes](./sources.md) — cada tipo de fuente y lo que acepta.
- [Validación](./validation.md) — patrones de esquemas y manejo de errores.
- [Recarga en caliente](./hot-reload.md) — `ConfigWatcherService` y el callback `ConfigService.onChange()`.
