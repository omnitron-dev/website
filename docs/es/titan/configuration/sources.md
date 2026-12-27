---
sidebar_position: 2
id: "es/titan/configuration/sources"
slug: "/es/docs/titan/configuration/sources"
title: "Fuentes de configuración"
description: "Archivos, variables de entorno, argv, objetos y fuentes remotas: todas las formas de cargar configuración."
locale: "es"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Fuentes de configuración {#configuration-sources}

Una fuente produce un objeto de configuración parcial. Las múltiples fuentes se fusionan;
la unión resultante es lo que ve tu aplicación.

Las estructuras siguientes corresponden a la unión `ConfigSource` real de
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
> `properties`; pasar `toml`/`ini` lanza una excepción en tiempo de carga. Utiliza uno
> de los formatos compatibles hasta que se incorpore el soporte en el cargador.

#### Qué tolera `optional` {#what-optional-forgives}

`optional: true` significa que el archivo puede estar AUSENTE. No significa que el archivo pueda
ser INCORRECTO.

Una ruta ausente devuelve `{}` y el arranque continúa, que es precisamente el propósito de la
opción: un archivo `config/local.yaml` ignorado por git que la mayoría de las máquinas no tienen. Sin embargo,
un archivo que EXISTE y no se puede utilizar —contenido imposible de analizar, un `format`
no compatible, una ruta que no se puede leer— lanza una excepción, sea `optional` o no.

El límite se traza donde ya lo traza el cargador: la comprobación de existencia. Antes, un
error tipográfico en un archivo YAML opcional se omitía con la misma facilidad que un archivo inexistente,
por lo que la aplicación arrancaba con los valores predeterminados sin nada que indicara que el archivo que
se le ordenó leer había sido ignorado. Ese es el fallo que `optional` menos puede
permitirse, porque el operador que escribió el archivo cree que está surtiendo efecto.

Ambos casos se distinguen en el código —el cargador marca el error como `malformed`—
en lugar de comparar el texto de un mensaje, por lo que este comportamiento no cambia aunque
cambie la redacción.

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

Lee las banderas de la línea de comandos.

### Objeto en línea {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Ten en cuenta que usa `data` (no `value`). Un objeto literal; útil para valores predeterminados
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

Obtiene la configuración desde una URL. La reobtención periódica depende de la
implementación; consulta el código fuente de `ConfigLoaderService` para conocer el
comportamiento actual.

## Orden de las fuentes {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Las fuentes se fusionan en el orden indicado (fusión profunda — la posterior prevalece en cada
clave hoja):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

También puedes asignar un campo `priority` explícito en `IConfigSource` base
cuando el orden natural resulte incómodo.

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

- `default.yaml` — registrado en git, valores predeterminados sensatos.
- `local.yaml` — ignorado por git, sobrescrituras del desarrollador.
- Variables de entorno `APP_*` — secretos de producción, parámetros dinámicos de infraestructura.

Los archivos específicos de entorno (`production.yaml`, etc.) pueden cargarse
añadiendo una fuente adicional cuya propiedad `path` se calcula al iniciar a partir de
la detección de entorno de tu aplicación.

## Fuentes personalizadas {#custom-sources}

Proporciona tu propio cargador extendiendo `ConfigLoaderService` o
implementando `IConfigSource` junto con un adaptador de registro. La interfaz de fuente
y el cargador se encuentran en
`@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Antipatrones {#anti-patterns}

- **Secretos en archivos confirmados en git.** `config/default.yaml`
  no debe contener secretos de producción. Utiliza variables de entorno o un gestor de
  secretos.
- **Rutas de configuración dinámicas provenientes de entradas del usuario.** Constituye una vulnerabilidad de
  inyección de configuración. Usa únicamente rutas estáticas o valores de fuentes
  de confianza.
- **Configuración monolítica grande.** Un archivo `default.yaml` de 500 líneas es difícil de
  comprender. Divídelo en archivos por dominio y cárgalos
  individualmente.
