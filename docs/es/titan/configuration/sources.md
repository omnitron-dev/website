---
sidebar_position: 2
id: "es/titan/configuration/sources"
slug: "/es/docs/titan/configuration/sources"
title: "Fuentes de configuración"
description: "Archivos, variables de entorno, argv, objetos, origen remoto — todas las formas de cargar configuración."
locale: "es"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Fuentes de configuración {#configuration-sources}

Una fuente produce un objeto de configuración parcial. Varias fuentes se fusionan;
la unión es lo que ve tu aplicación.

Las formas siguientes son la unión `ConfigSource` real de
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Cinco tipos de fuentes integrados {#five-built-in-source-types}

### Archivo — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Lee un archivo al iniciar. El formato se detecta automáticamente a partir de la extensión si
no se especifica `format`.

> El tipo `format` acepta `'toml' | 'ini'`, pero el
> `ConfigLoaderService` actual solo analiza `json`, `yaml`, `env` y
> `properties` — pasar `toml`/`ini` lanza un error en tiempo de carga. Usa uno
> de los formatos compatibles hasta que llegue el soporte del cargador.

#### Qué perdona `optional` {#what-optional-forgives}

`optional: true` significa que el archivo puede estar AUSENTE. No significa que el archivo pueda
ser INCORRECTO.

Una ruta inexistente devuelve `{}` y el arranque continúa, que es el propósito de la
opción — un archivo `config/local.yaml` ignorado por git que la mayoría de las máquinas no tienen. Pero
un archivo que EXISTE y no puede usarse — contenido imposible de analizar, un
`format` no compatible, una ruta que no se puede leer — lanza un error, sea `optional` o no.

La línea se traza donde el cargador ya la traza: la comprobación de existencia. Un
error tipográfico en un archivo YAML opcional solía omitirse con la misma facilidad que uno ausente,
por lo que la aplicación arrancaba con los valores predeterminados sin nada que indicara que el archivo que
se le indicó leer había sido ignorado. Ese es el fallo que `optional` menos puede
permitirse, porque el operador que escribió el archivo cree que está en vigor.

Ambos casos se distinguen en el código — el cargador marca el error como `malformed`
— en lugar de coincidir con el texto de un mensaje, por lo que esto no cambia aunque cambie la
redacción.

### Variables de entorno {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Las variables de entorno que coinciden con `prefix` se convierten en claves de configuración. `APP_DATABASE__URL`
se convierte en `database.url` cuando `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Lee las banderas de línea de comandos.

### Objeto en línea {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Observa `data` (no `value`). Un objeto literal; útil para valores predeterminados
que no justifican un archivo.

### HTTP remoto {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Obtiene la configuración una vez por cada `load()` / `reload()` (**no** realiza sondeo
periódico). `ConfigLoaderService.loadRemote()` usa por defecto `timeout: 5_000`
ms y `retry: 3` intentos con retroceso exponencial de 200 ms–2 s + fluctuación en errores
`5xx`, `408`, `429`, `AbortError` y errores de red transitorios.

## Orden de las fuentes {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Las fuentes se fusionan en el orden indicado (fusión profunda — la última prevalece por
clave hoja):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

También puedes asignar un valor explícito de `priority` en la base `IConfigSource`
cuando el orden natural resulta incómodo.

## Disposición convencional de fuentes {#conventional-source-layout}

Un patrón habitual:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — guardado en git, valores predeterminados sensatos.
- `local.yaml` — ignorado por git, anulaciones del desarrollador.
- Variables de entorno `APP_*` — secretos de producción, parámetros dinámicos de infraestructura.

Los archivos específicos de entorno (`production.yaml`, etc.) pueden cargarse
añadiendo una fuente adicional cuyo `path` se calcula al iniciar a partir de la
detección de entorno de tu aplicación.

## Fuentes personalizadas {#custom-sources}

Proporciona tu propio cargador extendiendo `ConfigLoaderService` o
implementando `IConfigSource` más un adaptador de registro. Ambos se exportan desde
`@omnitron-dev/titan/module/config`.

## Antipatrones {#anti-patterns}

- **Secretos en archivos confirmados en git.** `config/default.yaml`
  no debe contener secretos de producción. Usa variables de entorno o un gestor de
  secretos.
- **Rutas de configuración dinámicas desde la entrada del usuario.** Es una vulnerabilidad
  de inyección de configuración. Usa solo rutas estáticas o valores de fuentes
  confiables.
- **Configuración monolítica grande.** Un `default.yaml` de 500 líneas es difícil de
  razonar. Divídelo en archivos por dominio y cárgalos
  individualmente.
