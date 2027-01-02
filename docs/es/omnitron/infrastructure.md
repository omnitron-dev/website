---
sidebar_position: 8
id: "es/omnitron/infrastructure"
slug: "/es/docs/omnitron/infrastructure"
title: "Infraestructura"
description: "Aprovisionamiento declarativo de Postgres / Redis / S3 / contenedores personalizados."
locale: "es"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Infraestructura {#infrastructure}

Omnitron trata la infraestructura como **dependencias declarativas de
tus aplicaciones**. Una aplicación declara lo que necesita (una base de datos Postgres,
una instancia de Redis, un demonio de blockchain personalizado, lo que sea). El
stack propietario aprovisiona los servicios faltantes, resuelve los parámetros de conexión y
los inyecta al iniciar la aplicación. Una asignación de nodo o un stack gestionado externamente utiliza
ajustes de conexión explícitos sin aprovisionar otra copia de esos servicios.

Usa el [espacio de trabajo de topología](./topology.md) para inspeccionar ubicaciones y enlaces.
La reparación entre nodos, la ubicación consciente de los recursos y la recuperación de datos siguen el
[diseño del plano de control](./resilient-control-plane.md); aprovisionar un contenedor por sí solo
no implementa esas garantías.

Verificado frente a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servicio orquestador
- `service-resolver.ts` — elige el proveedor adecuado por stack
- `container-runtime.ts` — proveedor de Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexiones bare-metal
- `config-normalizer.ts` — validación de esquemas
- `host-ingress.service.ts` — ciclo de vida de entrada (ingress) compartida del host
- `host-ingress-config.ts` — configuración de la pasarela del host
- `infrastructure-gate.ts` — barrera de disponibilidad (bloquea el inicio de la aplicación hasta que las dependencias estén saludables)
- `phantom-endpoint-janitor.ts` — limpia resoluciones muertas
- `presets/` — preajustes integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de tiempo de ejecución de proveedores
- `types.ts` — tipos públicos
:::

## Dos capas de declaración {#two-layers-of-declaration}

| Capa | Qué declaras | Dónde |
| ---- | ------------ | ----- |
| **Ecosistema** | Qué servicios existen para todo el proyecto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicación** | Qué necesita esta aplicación específica | `config/default.json` → `omnitron: { ... }` |

La capa del ecosistema dice «ejecutamos Postgres en el puerto 5432 con estas
bases de datos»; la capa de la aplicación dice «necesito acceso a la base de datos
`main` con estas variables de entorno». El resolvedor conecta ambas
partes.

## Propiedad de la infraestructura {#infrastructure-ownership}

El descubrimiento de dependencias responde qué necesita una aplicación. No otorga a cada
nodo permiso para aprovisionar esa dependencia ni ejecutar sus migraciones. El campo
`infrastructureOwnership` de un stack declara esa responsabilidad:

| Modo | Responsabilidad |
| --- | --- |
| `stack` (predeterminado) | El stack combina los requisitos descubiertos con las declaraciones de infraestructura, aprovisiona los servicios y gestiona sus migraciones |
| `controller` | Una asignación de nodo local generada inicia las aplicaciones utilizando los ajustes de conexión suministrados por el controlador; su `managedOrigin` identifica el proyecto/stack de origen |
| `external` | El stack inicia las aplicaciones contra servicios existentes configurados explícitamente; un operador externo gestiona el aprovisionamiento y las migraciones |

Las asignaciones generadas incluyen ambos campos juntos:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

El controlador sigue siendo responsable de la infraestructura del stack de origen. Reiniciar
su asignación de nodo no debe reinterpretar los requisitos de la aplicación como nuevos
contenedores `sample/deployed`, sustituir los endpoints predeterminados de base de datos/Redis ni volver a ejecutar
migraciones. La asignación generada conserva la configuración resuelta de la aplicación
y su enlace de origen explícito. Esto rige las etapas de aprovisionamiento y migración de
Omnitron; los hooks de inicio propios de la aplicación siguen obedeciendo a la configuración
propia de la aplicación y deben respetar la misma política de propiedad.

Los modos no propietarios se aplican únicamente a las asignaciones locales de aplicaciones, no al stack
remoto/de clúster del controlador. Rechazan las declaraciones de infraestructura a nivel de stack y
`serviceOverrides`, e ignoran los valores predeterminados del ecosistema pertenecientes a otros stacks;
suministra las conexiones de la aplicación explícitamente. Un stack propietario
aún puede usar sobrescrituras externas por servicio cuando solo algunas dependencias
son externas. Los diagnósticos de propiedad distinguen estos casos de un demonio de Docker
no disponible. La disponibilidad externa permanece como **desconocida** hasta que la accesibilidad del endpoint,
las credenciales y el esquema se verifiquen mediante las comprobaciones apropiadas; omitir el aprovisionamiento
no es prueba de que una base de datos esté lista.

Una actualización de propiedad puede liberar monitores obsoletos en proceso cuando un stack pasa a ser
no propietario. No detiene ni elimina contenedores, no altera volúmenes ni ejecuta migraciones.
Una asignación heredada con `managedOrigin` pero sin modo de propiedad explícito falla
de forma cerrada hasta que se migre. Una configuración generada sin enlazar más antigua no puede identificarse
por su nombre; necesita un enlace de origen auditado y un entorno de ejecución compatible. El nuevo
generador no corrige retroactivamente los nodos en ejecución.

Una detención de mantenimiento con `--keep-infrastructure` también conserva una política de
preservación duradera. El inicio de preservación revisado vuelve a comprobar los recursos nativos
existentes sin aprovisionar ni volver a ejecutar la configuración inicial y las migraciones. Los inicios simples
y el inicio automático no pueden eludir esa política. Sigue la [revisión de inicio con preservación](./cli.md#restart-with-preserved-infrastructure)
al reanudar la versión retenida; elige una reconciliación revisada por separado
solo cuando esos cambios sean intencionales.

## La disponibilidad incluye la configuración requerida del servicio {#readiness-includes-required-service-setup}

Un contenedor en ejecución, una sonda de salud nativa exitosa y la configuración del servicio completada
son hechos separados. Omnitron conserva los tres. Un preajuste con `postProvision` debe
finalizar correctamente antes de que la infraestructura pase a estar lista. La creación de bases de datos PostgreSQL
y extensiones requeridas, así como la creación de buckets de MinIO con el acceso anónimo
deshabilitado, son configuraciones requeridas. El éxito parcial no permite que el stack informe
que está listo; el diagnóstico identifica la declaración fallida.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` para ver el estado de la configuración y su motivo. Console muestra la misma evidencia
en Contenedores e infraestructura del stack. La columna de salud de Docker sigue siendo el resultado de la sonda
nativa; puede decir `healthy` junto a una configuración fallida. `pending` significa que la configuración no ha
finalizado, `ready` confirma la finalización para la generación de contenedor observada
y `failed` incluye su motivo. Una observación de configuración ausente **no está verificada**;
un demonio más antiguo o un listado solo nativo no pueden demostrar que la configuración tuvo éxito. Cuando el
demonio local no está disponible, `infra status` sin ámbito etiqueta los datos solo nativos.

Sin `--stack`, el inventario cubre esta máquina. Con `--stack example/dev`,
el controlador resuelve el proyecto y el stack públicos, y luego selecciona los contenedores locales
mediante sus etiquetas de propiedad registradas. Para un stack remoto o de clúster, la respuesta
proviene de sus nodos. Un nodo que informa cero servicios se identifica por separado
de uno que no informó su inventario. La cobertura incompleta por nodo devuelve
un código de salida distinto de cero y conserva las filas de los nodos que respondieron. Si el controlador
no puede resolver el stack solicitado, el comando informa el fallo.

La configuración fallida se reintenta con retroceso acotado mientras la salud nativa lo permita. Esto
no reinicia un contenedor que por lo demás está saludable. Una nueva identidad de contenedor, una nueva hora de reinicio
o declaraciones de configuración modificadas invalidan la confirmación anterior. El traspaso del backend
conserva las observaciones; el sondeo nativo no puede borrar una configuración fallida. Un
backend más antiguo no aplica estos nuevos diagnósticos de configuración tras una reversión.

Los hooks de preajustes personalizados deben ser idempotentes y lanzar un error ante cualquier fallo en un paso requerido.
Las extensiones de PostgreSQL deben existir en la imagen seleccionada. Los reintentos de configuración de MinIO restauran
`anonymous=none` incluso para un bucket creado por una configuración más antigua. Los errores de configuración
usan diagnósticos de Titan y redactan las credenciales de servicio conocidas antes de limitar el texto.
Un resultado de disponibilidad de infraestructura no certifica las migraciones de esquema de la aplicación,
los servicios externos ni la salud integral de la aplicación; estos tienen comprobaciones separadas.

La comprobación nativa de regresión `node test/runtime/preset-readiness.mjs dist` (desde
`apps/omnitron` después de compilar) requiere imágenes de preajuste de PostgreSQL y MinIO en caché.
Crea únicamente contenedores privados sin red ni puertos publicados, con CPU/memoria acotadas
y datos respaldados en memoria, y elimina exactamente esos contenedores después.

## Capa del ecosistema — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Se admiten dos formas por entrada:

- **Forma abreviada de preajuste** — `{ preset: 'postgres', config?: {...} }`. El
  registro de preajustes se expande a un `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` directo para
  servicios personalizados.

### Preajustes integrados {#built-in-presets}

| Preajuste | Tipo | Puertos predeterminados | Notas |
| --------- | ---- | ----------------------- | ----- |
| `postgres` | base de datos | `5432` | Extensiones, bases de datos y versión configurables |
| `redis` | caché | `6379` | Política `maxmemory` configurable |
| `minio` | almacenamiento | `9000` (API), `9001` (consola) | Buckets, cuota, público/privado |
| `openresty` | pasarela | `8080` | Monta `configDir`, Lua recargable en caliente |
| `tor` | demonio | configurable | Soporte de servicios ocultos |

Los preajustes están versionados: incrementar la versión de omnitron puede cambiar
los valores predeterminados de los preajustes, pero cada proyecto fija su propia configuración del ecosistema.

### Formato heredado {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Sigue funcionando por compatibilidad hacia atrás, pero el mapa unificado
`services: { ... }` es la forma canónica de ahora en adelante.

## Capa de la aplicación — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

En el archivo `config/default.json` de cada aplicación:

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

El resolvedor combina esto con la declaración a nivel del ecosistema
y produce la inyección de variables de entorno por aplicación.

### Booleanos abreviados {#shorthand-booleans}

| Declaración | Efecto |
| ----------- | ------ |
| `"database": true` | Crea automáticamente una base de datos para esta aplicación en el Postgres compartido; inyecta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Sugerencia de dialecto (la arquitectura de preajustes admite alternativas; hoy en día solo `postgres` viene integrado) |
| `"redis": true` | Asigna automáticamente un índice de BD de Redis en el contenedor Redis compartido; inyecta `REDIS_URL` |
| `"s3": true` | Bucket predeterminado en el MinIO compartido (compilado desde el Dockerfile de MinIO incluido, salvo que se fije mediante `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nombre y cuota |

`database.dedicated` y `redis.dedicated` existen en la interfaz de TypeScript por compatibilidad futura, pero el resolvedor **no los lee**: todas las aplicaciones de un stack comparten un contenedor PostgreSQL (bases de datos separadas) y un contenedor Redis (índices de BD separados). Usa un stack separado o un host explícito en `serviceOverrides.external` cuando una aplicación requiera un servidor aislado.

### Infraestructura personalizada {#custom-infrastructure}

Para aplicaciones que necesitan infraestructura más allá de los preajustes, declara un
`IServiceRequirement` completo bajo `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — la forma universal {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Plantillas de variables de entorno {#env-variable-templating}

Los valores de `env` admiten tres marcadores de posición de plantilla:

| Plantilla | Se resuelve a |
| --------- | ------------- |
| `${host}` | Nombre de host / IP resuelto por el aprovisionador |
| `${port:<name>}` | Puerto resuelto para el puerto indicado |
| `${secret:<name>}` | Valor del secreto descifrado en tiempo de ejecución |

Ejemplo:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

La aplicación recibe literalmente `SEARCH_URL=http://localhost:9200` y
`SEARCH_API_KEY=<decrypted value>` al iniciar.

### Modos de red {#network-modes}

`networkMode` permite que una declaración aprovisione de forma diferente según
el entorno:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Establece `networkMode` a nivel de stack o mediante una variable de entorno; el
resolvedor selecciona la variante coincidente.

## Flujo de aprovisionamiento {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

La **barrera de infraestructura** (`infrastructure-gate.ts`) bloquea el inicio de la aplicación
hasta que cada servicio `critical: true` esté saludable. Los servicios no críticos
se gestionan según el mejor esfuerzo.

## Sobrescrituras a nivel de stack {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Forma de `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — desactiva el aprovisionamiento y apunta a un
  servidor existente.
- `docker: { ... }` — sobrescribe la configuración de Docker.
- `bareMetal: { ... }` — sobrescribe la configuración bare-metal.
- `startupTimeout?: number` — sobrescribe el plazo límite de disponibilidad al iniciar (ms).
- `disabled: true` — omite este servicio por completo para este stack.

Las sobrescrituras también pueden tener ámbito por aplicación usando claves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Proveedor Docker {#docker-provider}

Docker es el proveedor predeterminado para stacks de `dev` / `test`. El proveedor:

1. Descarga la imagen (si no está disponible localmente).
2. Crea la red de contenedores si no existe.
3. Inicia el contenedor con los puertos / volúmenes / variables de entorno declarados.
4. Consulta el healthcheck de Docker hasta que esté saludable (o hasta alcanzar `startupTimeout`).
5. Informa `ContainerState` al resolvedor.

El ciclo de vida de los contenedores se reconcilia: el proveedor verifica periódicamente que los servicios declarados coincidan con los contenedores en ejecución. Los contenedores con desviaciones se reinician; los huérfanos se eliminan.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Ten en cuenta que `volumes` es un **mapa** (`name → path | spec`), no un array,
y las variables de entorno del contenedor se configuran en `environment` (no en `env`).
No existe ningún campo `privileged` ni `capabilities`.

### Límites de recursos de contenedores {#container-resource-limits}

`docker.resources` se aplica a los contenedores de servicio y a las aplicaciones Docker
a través del mismo asignador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Los tamaños de memoria utilizan las unidades binarias de Docker. Un límite o reserva de RAM positivo
debe ser de al menos 6 MiB; una reserva no puede superar un límite estricto distinto de cero. La
reserva es un objetivo flexible, no un tope estricto. Un valor de cero en memoria o CPU elimina ese
límite; no configura swap. Los valores de CPU deben ser finitos, no negativos y
representables con exactitud en nano CPU. Un tamaño de memoria compartida igual a cero selecciona el
valor predeterminado de Docker. Cuando está presente, `docker.shmSize` en el nivel superior anula a
`docker.resources.shmSize`.

La validación se ejecuta antes de crear redes, volúmenes o contenedores. Tras la creación,
Omnitron comprueba el `HostConfig` real de Docker, incluidas las anulaciones de cuota de CPU;
una etiqueta de especificación deseada por sí sola no demuestra que los límites se estén aplicando. Esta misma
observación participa en la reconciliación de infraestructura y en la adopción del traspaso.

**Despliegues existentes:** versiones anteriores podían conservar las declaraciones de recursos
sin pasarlas a Docker. La reconciliación ahora informa que esos contenedores
requieren recreación, incluidos los servicios con estado. Inspecciona el plan, los volúmenes con
nombre, las fijaciones de imagen y los límites reales antes de una ventana de mantenimiento. Un traspaso de
backend debe rechazar la infraestructura que no coincida en lugar de aceptarla en silencio;
cuando se requiere recreación, se esperan IDs de contenedor de reemplazo. Los volúmenes con nombre
existentes se reutilizan, pero el reemplazo del contenedor interrumpe el servicio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Los volúmenes con nombre se crean bajo demanda y sobreviven a los reinicios del
contenedor. Los montajes bind leen directamente de las rutas del host tal cual se especifican.

## Proveedor bare-metal {#bare-metal-provider}

Para stacks de `prod` (o siempre que no quieras usar Docker), declara
sugerencias de aprovisionamiento bare-metal. Estas indican a Omnitron cómo
instalar / localizar / validar el servicio en el host de destino:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Para un host externo que no administras, es preferible usar un
`serviceOverride` de stack con `external: { host, ports }` (consulta más abajo):
eso deshabilita el aprovisionamiento y simplemente establece la conexión.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Aquí no hay ninguna capa de descubrimiento de servicios (no hay proveedor de `consul` ni de `k8s`):
la configuración bare-metal describe la instalación y la disposición en disco.
Los endpoints externos activos se conectan mediante `serviceOverrides.external`.

### Seguimiento de paquetes del host {#tracking-host-packages}

Declara las dependencias del host bajo la variante bare-metal que las consume. Por ejemplo, un servicio que utiliza un proxy Tor del sistema puede hacer seguimiento de la versión estable para la distribución del host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

El repositorio HTTPS opcional selecciona su canal binario `<VERSION_CODENAME>/main`. Configúralo en el nodo con una clave `Signed-By` de alcance limitado. Sin un repositorio, la política APT del host selecciona el candidato. Una dependencia de systemd como `Requires=tor@default.service` ordena los servicios y no impone ninguna restricción de versión de paquete.

`omnitron infra inspect <project>/<stack>` lee los índices locales e informa las versiones instaladas y candidatas, los paquetes retenidos y las discrepancias de origen. Los administradores pueden consultar la misma evidencia en Console bajo **Stacks → Diagnose → Inspect hosts**. El aprovisionamiento del stack actualiza las listas de paquetes en un directorio de estado APT privado `0700` sin privilegios antes de resolver versiones. La vista previa enumera cualquier nueva dependencia transitiva. El aprovisionamiento vuelve a comprobar la selección y rechaza eliminaciones, degradaciones de versión, cambios en otros paquetes instalados o un conjunto de dependencias modificado. Los scripts de mantenedor del paquete pueden reiniciar servicios, por lo que conviene revisar una actualización en vivo dentro de una ventana de mantenimiento. Las comprobaciones de paquetes se ejecutan durante la inspección y el aprovisionamiento. Configura un mantenimiento programado de parches en el host cuando necesites actualizaciones entre despliegues.

Para los servicios bare-metal distribuidos como archivos comprimidos verificados en lugar de paquetes de distribución, declara `binaryRelease` (`name`, `version`, `executables` y `archives[arch]` por arquitectura con `url`, `sha256` y el campo opcional `directory`). El aprovisionamiento verifica el resumen criptográfico del archivo y extrae los ejecutables en `/opt/omnitron/binaries/<name>/<version>` utilizando el verificador Python 3.9+ del host.

El preset `tor` de Docker tiene un ciclo de vida de paquetes independiente. Su punto de entrada en Alpine 3.24 resuelve Tor desde la rama estable al iniciar, incluso cuando el contenedor ya tiene un paquete instalado. Los procesos en ejecución mantienen sus binarios actuales hasta que se reinician. Inspecciona el proxy del sistema y la puerta de enlace onion de forma independiente.

## Estado del contenedor {#container-state}

El servicio RPC `OmnitronInfra` expone:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` muestran esta información.

El estado de salud corresponde a una sonda actual de Docker únicamente mientras el contenedor está en estado `running`. Un contenedor detenido,
pausado o en reinicio informa su estado de ciclo de vida y `health: none`;
la sonda guardada por Docker de su ejecución anterior no se reutiliza como veredicto actual.
`startedAt` y `healthCheck` (`{ completedAt, exitCode }`) se completan en
`IStackInfraStatus['services'][name]` solo cuando el contenedor está en `running`,
`exitCode` es un entero seguro y la comparación con precisión de nanosegundos confirma
`completedAt >= startedAt` — las sondas de una encarnación anterior del contenedor se
descartan incluso dentro del mismo milisegundo. `healthCheck` es metadato de diagnóstico
de la última sonda nativa completada (distinto del estado agregado `health`, y puede
repetirse entre sondeos mientras no se haya completado una sonda más reciente). La admisión de
preservación y `doctor` (`infra.health-probe`) exigen sondas nativas recientes:
la cadena agregada `healthy` de Docker ya no es suficiente si falta la última sonda
completada para el par `(containerId, startedAt)` actual, si está obsoleta (más antigua de
60 segundos de forma predeterminada o `interval + timeout`) o si falló (`exitCode !== 0` o
`failingStreak > 0`); la verificación previa de preservación bloquea la operación con `probe-unverified`.
Los fallos de salida, las terminaciones por OOM y sus motivos siguen estando disponibles en `error`. La misma
lectura alimenta la CLI, Console (**Not ready**) y la topología.

Tras un reinicio del daemon local de Docker, los contenedores retenidos con política `always`/`unless-stopped`
que salieron con el código `255` se recuperan automáticamente cuando un contenedor hermano se reinició
en los dos minutos previos, y una puerta de enlace de checkout recargada verifica sus árboles montados
y bytes Lua frente a los workers de reemplazo (usa `omnitron stack revalidate --checkout-restart`
o `xec update revalidate` para dar soporte a backends más antiguos).

## Bucle de conciliación {#reconcile-loop}

Un reconciliador periódico se ejecuta dentro del daemon:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

El reconciliador se ejecuta cada 30 s, además de bajo demanda (`omnitron infra up` /
`infra down`).

### Aplicación de declaraciones modificadas {#applying-changed-declarations}

Después de volver a leer la configuración de un proyecto, iniciar su stack detenido
o fallido resuelve nuevamente la declaración de infraestructura actual. El gestor
local y el nodo receptor aplican este plan a través de la misma ruta de
aprovisionamiento. Se reutiliza un observador existente; su primera declaración no
es una caché permanente. Iniciar un stack que ya está en ejecución sigue siendo
idempotente y no despliega cambios de configuración.

Una imagen, entorno, montaje, comando o comprobación de estado nativa modificados
pasan por la reconciliación normal de especificaciones. Solo se recrean los
contenedores afectados; los servicios sin cambios conservan sus identidades
nativas. Los volúmenes con nombre permanecen en su lugar. Cambiar la configuración
de una base de datos o de un bucket invalida su resultado previo de disponibilidad
incluso si la especificación del contenedor no ha cambiado, y la configuración
requerida debe completarse con éxito de nuevo. El reemplazo de contenedores puede
interrumpir el servicio afectado: planifica esa interrupción y verifique la
compatibilidad de datos y esquemas antes de aplicar una declaración modificada.

El candidato completo se resuelve antes de reemplazar la definición anterior. Los
barridos de estado previos, la reconciliación nativa y la limpieza de endpoints se
drenan primero. El aprovisionamiento concurrente, la detención, la actualización de
propiedad o el traspaso de backend no pueden confirmar silenciosamente una operación
en conflicto para el mismo stack. Un reintento fallido conserva el observador y el
estado deseado aceptado para su diagnóstico y reintento. Una resolución no válida
deja intacta la definición anterior.

Eliminar una declaración libera su observador; **no** elimina ese contenedor ni
sus datos. La eliminación explícita sigue requiriendo la ruta ordinaria de
detención revisada para los recursos propiedad del stack. La actualización de
propiedad únicamente para monitorización también permanece separada: no puede
cambiar la especificación de un contenedor retenido.

Ejecuta `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
desde `apps/omnitron` después de compilar para probar la reconfiguración nativa, el
reintento idempotente y la detención/inicio revisados con un centinela de volumen
retenido. El entorno de prueba utiliza dos contenedores aislados a partir de
`alpine:3.24` en caché, no publica puertos y elimina únicamente sus propios
contenedores y el volumen temporal después de la verificación.

### Un contenedor que detuviste vuelve {#a-container-you-stopped-comes-back}

Esta es la rama con la que primero se encuentran los operadores y es fácil
confundirla con otra cosa. **Un servicio declarado que no está en ejecución vuelve
a iniciarse en un tick** — hasta 30 segundos después de haberlo detenido,
`docker stop` parece haberse deshecho. El daemon registra
`Service not running — auto-restarting`.

Conviene saberlo antes de intentar reproducir una caída contra la infraestructura:
`docker stop sample-dev-redis` dura solo hasta el siguiente tick de reconciliación,
en lugar de mantener el servicio detenido. El propio `RestartCount` del contenedor
permanece en `0` — no lo hizo Docker — mientras que `StartedAt` cambia, que es
como se distingue de una política de reinicio de Docker. Para mantener un servicio
detenido, deténlo mediante `omnitron infra down` (que es una intención declarada,
no una desviación que el reconciliador corrija), o ejecuta un contenedor desechable
que el daemon no gestione.

### Cuándo deja de intentarlo {#when-it-stops-trying}

Un reinicio fallido entra en retroceso exponencial: 30 segundos, duplicándose hasta
un límite máximo de 15 minutos. La recuperación de un contenedor en ejecución
**no saludable** utiliza el mismo retardo y cuenta cada intento de recreación,
incluida una creación exitosa cuyo nuevo contenedor no haya pasado a estar
saludable. `starting`, un estado de salud desconocido y una llamada de creación
exitosa no establecen recuperación. Un contenedor en ejecución observado como
`healthy` (o que no declare ninguna sonda nativa), sin configuración requerida
fallida, restablece el retardo. El retroceso permanece visible en el registro de
diagnóstico del daemon.

La recuperación por estado no saludable requiere todo lo siguiente:

- Sondas de Docker completadas y fallidas diferentes para el mismo ID completo de
  contenedor y `StartedAt`; volver a leer un resultado en caché no cuenta como otro
  fallo.
- Al menos 60 segundos desde la primera observación válida de esa encarnación no
  saludable, con un nuevo fallo en el plazo límite o después de este.
- Una última sonda con una antigüedad no superior a 60 segundos, sin fecha futura
  ni anterior al inicio actual del contenedor. La falta de evidencia nativa o una
  evidencia no válida deja el contenedor en su lugar y registra por qué la
  recuperación está esperando.
- Un retardo de reintento expirado y una inspección nativa reciente inmediatamente
  antes de la eliminación. Un contenedor recuperado, reiniciado o reemplazado
  cancela esa decisión.

El propio estado `restarting` de Docker se deja a su política de reinicio nativa.
La recuperación automática de salud y el aprovisionamiento ordinario utilizan el
mismo bloqueo de mutación por contenedor, y ambos se drenan antes de traspasar la
propiedad de monitorización. Solo puede eliminarse el ID nativo exacto con
etiquetas de asignación de Omnitron coincidentes. La salida del comando de la
sonda se excluye de `healthCheck`; los metadatos contienen únicamente la hora de
finalización y el código de salida, por lo que la salida del comando no puede
filtrarse a través de este campo de diagnóstico.

El traspaso de backend conserva la evidencia nativa de fallos y los retardos de
reintento. Importar una instantánea anterior inicia una nueva ventana de
confirmación: los recuentos históricos de sondeo no pueden demostrar fallos
distintos. Una reversión a un backend anterior restaura la política de
recuperación de esa versión; no conserva las garantías de seguridad más recientes.

Para verificar las marcas de tiempo reales de las sondas de Docker y el tiempo de
gracia transcurrido, ejecuta `node test/runtime/native-health-recovery.mjs dist`
desde `apps/omnitron` después de compilar. Utiliza una imagen `alpine:3.24` en
caché en un contenedor desechable con 0.25 CPU, 32 MiB de memoria, sin red, puertos
ni volúmenes. Observa fallos y recuperaciones reales durante al menos 60 segundos y
luego elimina únicamente su propio contenedor.

## Limpiador de endpoints fantasma {#phantom-endpoint-janitor}

Las aplicaciones que fallan o se eliminan dejan atrás inyecciones de entorno
obsoletas en el almacén de estado. El limpiador de endpoints fantasma barre estas
entradas:

- Endpoints referenciados únicamente por aplicaciones eliminadas → marcados como
  fantasma.
- Los endpoints fantasma más antiguos que la ventana de retención se descartan del
  almacén de estado.
- Los contenedores de Docker subyacentes no se eliminan a menos que se solicite
  explícitamente (el operador podría querer conservar los datos).

## Secretos en la infraestructura {#secrets-in-infrastructure}

Se declaran mediante `secrets` por servicio:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

La cadena antes de `:` es el nombre lógico usado en las plantillas;
`{ secret: 'X' }` hace referencia a una clave en el almacén de secretos cifrado
del daemon (`omnitron secret set X ...`). Los secretos se resuelven **en el momento
de la inyección** — nunca se escriben en disco.

## Comprobaciones de estado por servicio {#health-checks-per-service}

Una comprobación de estado es un único par discriminado `{ type, target }`, no un
conjunto de bloques de sonda anidados:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Cuatro tipos de sonda — `http`, `tcp`, `command` y `jsonrpc` (para daemons
JSON-RPC 2.0 y nodos RPC). La puerta de infraestructura los utiliza para decidir
cuándo liberar la puerta de inicio para las aplicaciones dependientes.

### Sondas JSON-RPC acotadas y cuentas de sonda privadas {#bounded-jsonrpc-probes}

Las comprobaciones de estado JSON-RPC conservan su comando `CMD-SHELL` y
`containerSpecHash` existentes a menos que optes por `boundedProbe: true` (un
`docker.healthCheck` explícito siempre tiene prioridad). Alternar `boundedProbe`
cambia la comprobación de estado inmutable de Docker y requiere un reemplazo
revisado del contenedor en ambas direcciones (`--infrastructure preserve` rechaza
las discrepancias de especificación):

- **Tiempos de espera presupuestados y flags seguros de `curl`:** Requiere un
  `timeout >= 2ms` externo de Docker (por defecto `'10s'`). Omnitron asigna un
  presupuesto del 80 % del timeout de Docker para el tiempo total de transferencia y
  la mitad de eso hasta `2s` para el timeout de conexión (mín. `1ms`; p. ej.,
  `10s` → `2s` de conexión, `8s` `--max-time`) y ejecuta
  `curl -q -sf --globoff --noproxy '*'` (desactivando `.curlrc`, proxies y
  expansión de comodines en URL). Sin `requireResult`, reemplaza el shell externo
  con `exec curl ... --output /dev/null`.
- **Validación estricta de JSON-RPC 2.0 (`requireResult: true`):** Requiere
  `boundedProbe: true`, `curl` 8.4+ y `jq` dentro del contenedor. Limita el tamaño
  de la respuesta con `--max-filesize 65536` (64 KiB) y verifica la salida `0` de
  curl, HTTP `200` y un único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, sin campo `error`, `has("result")`, `.result != null` — `false`
  y `0` son válidos — y números finitos). La ausencia de `jq` hace fallar la
  sonda; el cuerpo y los errores de análisis se descartan para que la salida de la
  sonda no pueda filtrarse.
- **Credenciales de sonda aprovisionadas desde la bóveda (`probeNetrcFile` /
  `probeNetrcAuth`):** Aprovisiona o rota credenciales con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que escribe `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` en un
  directorio `0700`). Monta el **directorio padre** en modo de solo lectura
  (`readonly: true`, nunca un montaje directo de archivo, que fija el inodo antiguo
  entre rotaciones atómicas) en `docker.volumes`, luego establece
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, y omite `auth` en
  línea. Los daemons autenticados por cookies requieren un `command` o
  `docker.healthCheck` personalizado.

## Integración de API gateway {#api-gateway-integration}

Cuando `gateway` está configurado (preestablecido o personalizado), Omnitron
materializa una configuración de OpenResty a partir de tu `configDir` más mapas de
upstream generados automáticamente (renderizados por `gateway-render.ts` y
`presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Esto significa que el proceso de tu aplicación puede cambiar de puerto y la
configuración de nginx escrita por el operador no cambia — el mapa de upstream
generado siempre apunta a la ubicación actual. Establece
`GATEWAY_UPSTREAM_TRANSPORT=unix` al enrutar hacia sockets locales de dominio
Unix; Omnitron solo abre reglas condicionales de firewall TCP en el host cuando
los upstreams TCP las requieren.

## Ingress público propiedad del host {#host-owned-public-ingress}

Para hosts Linux de producción multiinquilino, `OmnitronInfra` gestiona un contenedor público de OpenResty de forma independiente a los stacks de aplicaciones y a los reinicios del daemon. Lleva etiquetas dedicadas `omnitron.host-ingress.*` y omite deliberadamente `omnitron.managed` y las etiquetas de proyecto y stack, de modo que el desmontaje de stacks y el comando `infra down` ordinario nunca lo seleccionen. El estado y las instantáneas privadas inmutables de certificados residen en `~/.omnitron/host-ingress` (realice copias de seguridad con permisos restrictivos); la publicación utiliza `--pull never` sobre una imagen fijada mediante resumen `@sha256:...`, un bloqueo `flock` de Linux y límites acotados del contenedor (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure el host una sola vez (los ajustes son inmutables tras la configuración; el listener de control se vincula únicamente a `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` y `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` o `{ "mode": "direct", "trustedCidrs": [] }`). Los hosts HTTP desconocidos y los SNI TLS desconocidos se rechazan.

Las aplicaciones publican rutas mediante generaciones compare-and-swap indexadas por la tupla completa de propietario `(project, stack, app)` (`expectedGeneration: null` únicamente en la primera publicación; los upstreams están restringidos a los literales `127.0.0.1` o `::1`; `maxBodyBytes` tiene un valor predeterminado de `16 MiB` con límites de `1–128 MiB`):

| Comando | Efecto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Estado de solo lectura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Comprobación de admisión de solo lectura (propiedad, puertos reservados, esquema, coincidencia de SAN/clave del certificado; informa `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Preparación inmutable + `nginx -t` real sin mutar `current` (`nativeConfigValidated: true`, devuelve `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicación atómica mediante enlace simbólico + confirmación de generación en loopback (admite `preparedOwnerRevision` y `takeover` heredado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Elimina un propietario `(project, stack, app)` manteniendo intactos a los demás inquilinos |
| `omnitron --json infra ingress restore <manifest>` | Revierte un propietario a `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sin afectar a otros inquilinos |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Revierte el traspaso inicial de origen heredado de secuencia 1 antes de que se una un segundo inquilino |
| `omnitron --json infra ingress recover` | Completa o revierte un diario de publicación o traspaso interrumpido tras un fallo |

Para poner a un inquilino en mantenimiento durante un despliegue sin perturbar a otros inquilinos, conserve sus dominios, TLS y `reservedPorts` y reemplace sus ubicaciones por `[{ "path": "/", "deny": 503 }]` (sirve `503`, `Retry-After: 60`, `Cache-Control: no-store`). Para la migración inicial desde un origen en red del host propiedad de la aplicación, proporcione un descriptor `takeover` (`containerId`, `containerName`, `expectedLabels` y sondeo DER de certificado hoja fijado `certificateSha256`) en la primera ejecución de `validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastrea al predecesor verificado bajo `retainedIngress`. Un `stack stop` completo ahora puede finalizar la eliminación del proyecto original tras retirar sus rutas, verificando la generación de servicio posterior, el proxy de host activo y la identidad del predecesor retirado, bloqueando al mismo tiempo la recreación automática durante una detención incompleta. Consulte [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Raíces de almacenamiento y reservas por lotes {#storage-roots-and-batch-reservations}

Los trabajos de larga duración que hacen crecer volúmenes locales o almacenamiento de objetos MinIO pueden coordinar la capacidad mediante reservas en SQLite propiedad del controlador en lugar de competir por el espacio libre en disco. Guarde las identidades del sistema de archivos locales de la instancia (`device` + `inode`) para imágenes de VM, almacenamiento de respaldo y directorios temporales con `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (los valores iniciales se pueden inicializar mediante `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` y `OMNITRON_STORAGE_SCRATCH_ROOT`, se persisten en `SavedDaemonConfig.storageRoots` y nunca se exponen en los ajustes RPC del daemon). En un daemon maestro gestionado con raíces de almacenamiento virtual configuradas, estas mismas raíces también activan la [protección de reserva de métricas del controlador](./observability.md#metric-persistence-and-confirmation).

Dos subrutas públicas exponen los auxiliares compartidos de admisión y presupuesto:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, además de los tipos
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`): reserva
  el crecimiento máximo entre dispositivos compartidos, límites por montaje y raíces
  de VM/respaldo/temporales (teniendo en cuenta un crecimiento `2x` en `minio-data`), envía cada lote frente
  a una observación reciente (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) y conserva los tickets pendientes entre
  reinicios del controlador. Pase `observedSettlement: true` en `StorageBatch` para
  exigir igualdad exacta del ticket en `submitStorage`/`settleStorage` y una
  observación reciente posterior a la escritura (`settleStorage({ ticket, outcome, snapshot })`)
  que coincida con el propietario y la topología actuales antes de liberar capacidad (si un controlador
  heredado omite `observedSettlement: true` en la concesión devuelta,
  `runStorageBatch` cancela la reserva no enviada y devuelve
  `{ state: 'reconcile', batch }` en lugar de recurrir a una escritura sin
  protección). Los lotes versionados envían `jobVersion` y `withdrawalDigest` hexadecimales de 64 caracteres en
  `reserveStorage` (exigiendo `snapshot.readyDecline === true` cuando
  `withdrawalDigest` está establecido) y verifican `outstandingVersionDigest`,
  `withdrawalDigest` y `outstandingTopology` mediante `storageStatus` tanto después de
  `reserveStorage` como después de `submitStorage` antes de reclamar/ejecutar o liquidar.
  Antes de la preparación de reinicio del entorno de ejecución, la retención de reversión o el traspaso de backend,
  `OmnitronDaemon` llama a `StorageAdmission.assertDrained()` y rechaza el traspaso
  mientras quede cualquier retención de almacenamiento sin liquidar. Tras una respuesta perdida, reconcilie mediante
  `OmnitronInfra.storageStatus` antes de volver a liquidar o enviar.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`): calcula la reserva por sistema de archivos
  (1/64 de la capacidad acotada a 1–8 GiB) y el margen de escritura de MinIO (mínimo del 1 % más
  1 GiB para partes de tamaño desconocido o `2x` para partes de tamaño conocido). En Console, **Containers →
  Check space** y `omnitron doctor --volumes-only` leen estos mismos márgenes.

### Trabajos de almacenamiento confiables y diario local acotado {#trusted-storage-jobs}

Para planificadores confiables que deban sobrevivir a fallos de workers sin ejecutar doblemente
ni liberar capacidad reservada de forma prematura, combine `openStorageJournal` con
`bindStorageJob` (consulte
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **Fijación de políticas (`StorageJobPolicy`)**: fija `project`, `stack`, `job`,
  `expectedOwner`, hasta `32` destinos `(service, role)` únicos (`role` en
  `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` hexadecimal de 64 caracteres,
  `startedAt`, `mount` absoluto, `maxBytes` positivo) y
  `maxScratchBytes` opcional. Cualquier fijación de `'postgres-data'` requiere una fijación
  correspondiente de `'postgres-wal'` para el mismo `service` (y viceversa).
- **Invariantes del entorno de ejecución y del sistema de archivos (`openStorageJournal`)**: carga
  `node:sqlite` de forma diferida y requiere **POSIX + `node:sqlite` con
  `enableDefensive` y `StatementSync.prototype.iterate`** (línea base probada:
  **Node.js 24.13.0**). La ruta del diario debe ser una ruta canónica sin enlaces simbólicos
  dentro de un directorio `0700` propiedad de `process.getuid()`, con un archivo de enlace único `0600`
  (se recomienda `umask 077`) y una clave estable `integrityKey` de 32 bytes
  almacenada fuera de SQLite (puesta a cero al llamar a `close()`). Pase
  `create: true` **una sola vez** durante el aprovisionamiento y omítalo en los arranques ordinarios.
  Todos los metadatos y registros por ranura tienen relleno de ancho fijo y están sellados con HMAC-SHA256
  de modo que las actualizaciones terminales nunca hagan crecer la base de datos al límite de capacidad y no
  aparezcan en disco IDs de negocio, propietarios, montajes ni hashes en texto plano.
- **Capacidad acotada (`StorageJournalFullError`)**: `maxEntries` tiene un valor predeterminado de
  `1024` IDs de ciclo de vida (incluidas las entradas liquidadas y revertidas).
  `store.capacity()` informa `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }`: con `maxEntries = 1024`,
  `maxDatabaseBytes` es `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` es `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) y
  `quotaBytes` es `25.75 MiB`. Agotar el presupuesto de IDs o la cuota del sistema de archivos
  lanza `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Ejecución, retiro y recuperación cercada**: llame a `store.approve(approval)`
  solo para una operación autorizada no vista previamente, persista la
  `StorageJobKey` devuelta y ejecute `jobs.run(key.id)`. `run(id)` utiliza
  `observedSettlement: true`, verifica el propietario actual, la versión del trabajo persistida,
  la prueba de retiro y la topología de almacenamiento antes de la ejecución, y devuelve
  `{ state: 'reconcile', batch }` ante cualquier resultado incierto. Tras un reinicio,
  vuelva a abrir el diario sin `create: true`, verifique
  `store.matchesApproval(reconstructed, savedKey)` y llame a
  `jobs.reconcile(savedKey.id)` — `reconcile` nunca reserva, envía ni
  ejecuta nuevo trabajo y nunca llama a `approve()`.
  - **`store.declineReady(options: StorageDeclineOptions)`**: realiza una transición atómica
    de una entrada `'ready'` no reclamada a `'withdrawn'` (`StorageJobEntry['state']`),
    envía `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    y devuelve `true` solo tras confirmar que el controlador registró `declined`
    en `revision + 1` sin recibo de aplicación (`StorageJobJournal.withdrawalDigest?`
    proporciona el resumen de prueba). Una confirmación ausente mantiene abierta la obligación.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: liquidación de emergencia
    de un solo intento para un trabajo versionado probado como confirmado, expirado y enviado
    tras una pérdida inesperada del propietario bajo una concesión de ejecución
    `successor` estrictamente más reciente (época superior e idéntico resumen de política raíz).
    Requiere que `readFence(key)` devuelva un `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` hexadecimal de 64 caracteres), dos observaciones recientes
    tras la expiración del ticket bajo `successor`, topología de almacenamiento sin cambios
    y registra un piso durable `minimumEpoch` en el libro mayor.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Enlaces de infraestructura retenidos {#retained-infrastructure-bindings}

Al migrar un stack desde infraestructura heredada propiedad del host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
se ejecuta a través del socket Unix local como un protocolo de custodio explícito mediante
sellado bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efecto |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime la identidad de clave pública del custodio para el sellado bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprueba un ticket de enlace heredado revisado frente a su resumen de declaración exacto |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sella o aplica una cápsula de enlace aprobada a un nuevo archivo de salida |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket de enlace aprobado previamente |

## Superficie de la CLI {#cli-surface}

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona toda la infraestructura |
| `omnitron infra down` | Detiene y elimina los contenedores independientes propios según sus ID de Docker observados. Sus volúmenes se conservan. El flag heredado `--volumes` devuelve un error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario del host local o contenedores observados y configuración del stack seleccionado |
| `omnitron infra logs [service] [-f] [-n N]` | Muestra en tiempo real los registros de los contenedores |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre el shell de PostgreSQL del stack local o ejecuta SQL una vez. El comando devuelve el código de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre el shell de Redis del stack local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisa, ejecuta o inspecciona migraciones para un stack registrado (incluidas las migraciones de lanzamiento locales preparadas con `--release --ledger`) o ejecuta scripts de migración independientes del espacio de trabajo en orden de dependencias. Consulta [Migraciones de bases de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrea los contenedores independientes propios y reutiliza sus volúmenes existentes. |

Cuando varios stacks tienen el mismo servicio en un mismo host, selecciona explícitamente el stack propietario. La CLI coincide con las etiquetas de proyecto y stack y abre el contenedor inspeccionado por su ID. Si falta una base de datos de aplicación con ámbito específico, el comando finaliza con un error. Para un stack remoto, abre una terminal en su nodo y ejecuta el comando allí.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referencia completa: [CLI / Infraestructura](./cli.md#infrastructure).

## Modos de fallo {#failure-modes}

| Síntoma | Causa | Solución |
| ------- | ----- | -------- |
| La aplicación queda bloqueada en "waiting for infrastructure" | Servicio crítico en estado no saludable o con tiempo de espera agotado | Ejecuta `omnitron infra status` para comprobarlo; aumenta `startupTimeout` |
| `omnitron infra up` informa una colisión de puertos | Dos stacks compiten por el mismo puerto | Usa `portOffsets` en la configuración del stack |
| El reconciliador recrea continuamente un contenedor | La imagen cambió pero la caché está obsoleta | Ejecuta `docker pull` o `omnitron infra reset` |
| Variables de entorno fantasma en la aplicación | Declaración de servicio antigua sin limpiar | El recolector fantasma lo gestiona automáticamente; vuelve a ejecutar tras la ventana de retención |
| La comprobación de estado pasa, pero la aplicación no puede conectarse | Firewall de red o discrepancia en la red de Docker | Verifica que el contenedor esté en la red correcta; revisa `omnitron infra logs <service>` |

## Antipatrones {#anti-patterns}

- **Codificar de forma fija `DATABASE_URL` en el código de la aplicación.** Todo el propósito
  del subsistema es inyectarla. Lee `process.env.DATABASE_URL`.
- **Omitir `critical: true` en servicios esenciales.** Sin esto,
  la aplicación se inicia antes de que la base de datos esté lista y falla
  de forma abrupta. El valor predeterminado es `true`; déjalo así.
- **Compartir una instancia de `redis` entre desarrollo y staging sin desplazamientos de
  base de datos.** Los espacios de claves colisionan. Usa `portOffsets` y
  `redisDbOffset`.
- **Usar el restablecimiento del contenedor para vaciar una base de datos.** El restablecimiento conserva los volúmenes con nombre. Usa el procedimiento de mantenimiento revisado propio de la base de datos para modificar su contenido.
- **Incrustar secretos en plantillas de entorno como literales.** Usa la
  plantilla `${secret:X}`; el demonio descifra en el momento de la inyección.
- **Omitir el resolvedor para escribir Docker Compose manualmente.**
  Las desviaciones respecto a `omnitron.config.ts` provocan oscilaciones continuas del reconciliador.

## Preparación antes del aprovisionamiento {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** antes de
iniciar un entorno. Se trata de una observación, no de una ejecución en seco de
los hooks de la aplicación. Resuelve el plan de infraestructura local utilizando el mismo
resolvedor que el aprovisionamiento, sin reservar puertos ni registrar un nuevo propietario.

Los requisitos de bases de datos y buckets inferidos automáticamente sobreviven a las sobrescrituras explícitas de
puertos o credenciales. Las declaraciones en conflicto para el mismo contenedor rechazan
el plan en lugar de elegir silenciosamente la especificación de la primera aplicación.
Un preajuste de servicio no válido hace fallar la resolución en lugar de recurrir a un plan
heredado diferente. Consulta [Informes de preparación en Console](./console.md#stacks) para ver la cobertura y
[Códigos de salida de la CLI](./cli.md#stack-management) para la automatización.

## Véase también {#see-also}

- [Configuración](./configuration.md) — donde reside `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referencia de servicios](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitectura](./architecture.md#infrastructure-subsystem) — dónde encaja esto
