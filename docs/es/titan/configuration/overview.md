---
sidebar_position: 1
id: "es/titan/configuration/overview"
slug: "/es/docs/titan/configuration/overview"
title: "Configuración"
description: "Configuración por capas, validada y con recarga en caliente para aplicaciones Titan."
locale: "es"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Configuración {#configuration}

`ConfigModule` es uno de los dos módulos principales que se cargan automáticamente con cada
aplicación de Titan (el otro es `LoggerModule`). Desactívelo con
`disableCoreModules: true` si necesita proporcionar el suyo propio.

Este es el punto de entrada. Más detalles en:

- [Fuentes](./sources.md) — archivos, variables de entorno, argumentos, objetos, remoto.
- [Validación](./validation.md) — configuración verificada por esquema al iniciar.
- [Recarga en caliente](./hot-reload.md) — `ConfigWatcherService` y el callback `onChange`.

## El modelo mental {#the-mental-model}

La configuración funciona **por capas**: múltiples fuentes se fusionan en un único
objeto tipado. Las fuentes posteriores sobrescriben a las anteriores. Opcionalmente
se valida contra un esquema de Zod.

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
    // …
  }
}
```

`get<T>(path, default?)` devuelve el valor tipado en la ruta con puntos.
Se devuelve el valor predeterminado si falta la clave.

### A través de decoradores {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` inyecta un valor específico. `@InjectConfig()`
inyecta el objeto de configuración completo.

Decoradores de configuración adicionales:

| Decorador                  | Efecto                                                  |
| -------------------------- | ------------------------------------------------------- |
| `@ConfigSchema(schema)`    | Esquema de Zod a nivel de clase para el subárbol de configuración de esta clase |
| `@Configuration(prefix?)`  | Vincula una clase a un prefijo de configuración (rellena campos automáticamente) |
| `@ConfigWatch(path)`       | El método se ejecuta cuando cambia la ruta observada    |
| `@ConfigDefaults({...})`   | Proporciona valores predeterminados a nivel de clase    |
| `@ConfigProvider(name)`    | Marca una clase como un proveedor de configuración personalizado |

## Por qué validar al inicio {#why-validate-at-boot}

Un esquema tipado para su configuración significa que:

- **Una configuración incorrecta falla al iniciar**, no en la primera llamada
  que necesite el valor incorrecto.
- **Seguridad de tipos en el código**: `config.get('database.url')` devuelve el
  tipo del esquema, no `string | undefined`.
- **La documentación vive en el esquema**: los lectores saben qué configuración
  acepta la aplicación leyendo el esquema de Zod.

## Cuándo usar cada enfoque {#when-to-use-what}

| Enfoque                   | Cuándo                                              |
| ------------------------- | --------------------------------------------------- |
| `ConfigService.get(path)` | Leer múltiples claves no relacionadas; rutas de clave dinámicas |
| `@Config(path, default?)` | Una clase necesita uno o dos valores específicos    |
| `@Configuration(prefix)`  | Una clase es una *vista tipada* de un subárbol de configuración |
| Constantes de compilación | Valores de tiempo de compilación que no cambian según el entorno |

Para valores que cambian según el entorno, use **siempre** la configuración;
fijar `localhost:5432` en el código lo ata a un único despliegue.

## Siga leyendo {#read-on}

- [Fuentes](./sources.md) — cada tipo de fuente y lo que acepta.
- [Validación](./validation.md) — patrones de esquema y manejo de
  errores.
- [Recarga en caliente](./hot-reload.md) — `ConfigWatcherService` y el
  callback `ConfigService.onChange()`.
