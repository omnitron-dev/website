---
sidebar_position: 8
id: "es/omnitron/infrastructure"
slug: "/es/docs/omnitron/infrastructure"
title: "Infraestructura"
description: "Aprovisionamiento declarativo de Postgres / Redis / S3 / contenedores personalizados."
locale: "es"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# Infraestructura {#infrastructure}

Omnitron trata la infraestructura como **dependencias declarativas de
tus aplicaciones**. Una aplicación declara lo que necesita (una base de datos Postgres,
una instancia de Redis, un daemon de blockchain personalizado, cualquier cosa). El
stack propietario aprovisiona los servicios faltantes, resuelve los parámetros de conexión y
los inyecta al iniciar la aplicación. Una asignación de nodo o un stack gestionado externamente utiliza
ajustes de conexión explícitos sin aprovisionar otra copia de esos servicios.

Usa el [espacio de trabajo de topología](./topology.md) para inspeccionar ubicaciones y enlaces.
La reparación entre nodos, la ubicación consciente de los recursos y la recuperación de datos siguen el
[diseño del plano de control](./resilient-control-plane.md); aprovisionar un contenedor por sí solo
no implementa esas garantías.

Verificado contra `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servicio orquestador
- `service-resolver.ts` — selecciona el proveedor adecuado por stack
- `container-runtime.ts` — proveedor de Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexiones bare-metal
- `config-normalizer.ts` — validación de esquemas
- `host-ingress.service.ts` — ciclo de vida de entrada compartida del host
- `host-ingress-config.ts` — configuración de la puerta de enlace del host
- `infrastructure-gate.ts` — barrera de disponibilidad (bloquea el inicio de la aplicación hasta que las dependencias estén saludables)
- `phantom-endpoint-janitor.ts` — limpia las resoluciones muertas
- `presets/` — presets integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de entorno de ejecución del proveedor
- `types.ts` — tipos públicos
:::

## Dos capas de declaración {#two-layers-of-declaration}

| Capa | Qué declaras | Dónde |
| ---- | ------------ | ----- |
| **Ecosistema** | Qué servicios existen para todo el proyecto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicación** | Qué necesita esta aplicación específica | `config/default.json` → `omnitron: { ... }` |

La capa de ecosistema indica "ejecutamos Postgres en el puerto 5432 con estas
bases de datos"; la capa de aplicación indica "necesito acceso a la base de datos `main`
con estas variables de entorno". El resolvedor conecta ambas
capas.

## Propiedad de la infraestructura {#infrastructure-ownership}

El descubrimiento de dependencias responde qué necesita una aplicación. No otorga a cada
nodo permiso para aprovisionar esa dependencia ni ejecutar sus migraciones. El campo
`infrastructureOwnership` de un stack declara esa responsabilidad:

| Modo | Responsabilidad |
| --- | --- |
| `stack` (predeterminado) | El stack combina los requisitos descubiertos con las declaraciones de infraestructura, aprovisiona servicios y es propietario de sus migraciones |
| `controller` | Una asignación de nodo local generada inicia las aplicaciones usando ajustes de conexión proporcionados por el controlador; su `managedOrigin` identifica el proyecto/stack de origen |
| `external` | El stack inicia las aplicaciones contra servicios existentes configurados explícitamente; un operador externo es propietario del aprovisionamiento y las migraciones |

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
y su enlace explícito de origen. Esto rige las etapas de aprovisionamiento y migración de Omnitron;
los hooks de inicio propios de la aplicación siguen su propia
configuración y deben respetar la misma política de propiedad.

Los modos sin propiedad se aplican solo a las asignaciones locales de aplicaciones, no al
stack remoto/de clúster del controlador. Rechazan declaraciones de infraestructura a nivel de stack y
`serviceOverrides`, e ignoran valores predeterminados del ecosistema que pertenecen a otros stacks;
proporciona las conexiones de la aplicación de forma explícita. Un stack propietario
aún puede usar anulaciones externas por servicio cuando solo algunas dependencias
son externas. Los diagnósticos de propiedad distinguen estos casos de un daemon de Docker
no disponible. La disponibilidad externa permanece **desconocida** hasta que la accesibilidad del endpoint,
las credenciales y el esquema se verifiquen mediante las comprobaciones adecuadas; omitir el aprovisionamiento
no es prueba de que una base de datos esté lista.

Una actualización de propiedad puede liberar monitores obsoletos en proceso cuando un stack deja de ser
propietario. No detiene ni elimina contenedores, no altera volúmenes ni ejecuta migraciones.
Una asignación heredada con `managedOrigin` pero sin modo de propiedad explícito falla
de forma segura (fail-closed) hasta ser migrada. Una configuración generada anterior sin enlazar no puede identificarse
a partir de su nombre; necesita un enlace de origen auditado y un entorno de ejecución compatible. El nuevo
generador no corrige retroactivamente los nodos en ejecución.

Una detención por mantenimiento con `--keep-infrastructure` también conserva una política
de preservación duradera. El inicio con preservación revisado vuelve a comprobar los recursos nativos
existentes sin aprovisionar ni volver a ejecutar la configuración inicial y las migraciones. Los inicios simples
y el autoinicio no pueden eludir esa política. Sigue la [revisión de inicio con preservación](./cli.md#restart-with-preserved-infrastructure)
al reanudar la versión retenida; elige una reconciliación revisada por separado
únicamente cuando esos cambios sean intencionales.

## La disponibilidad incluye la configuración obligatoria del servicio {#readiness-includes-required-service-setup}

Un contenedor en ejecución, una sonda de salud nativa exitosa y una configuración del servicio completada
son hechos independientes. Omnitron conserva los tres. Un preset con `postProvision` debe
finalizar correctamente antes de que la infraestructura esté lista. La creación de bases de datos PostgreSQL
y extensiones obligatorias, así como la creación de buckets de MinIO con el acceso anónimo
deshabilitado, son configuraciones obligatorias. El éxito parcial no permite que el stack informe
estar listo; el diagnóstico identifica la declaración fallida.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` para ver el estado de la configuración y el motivo. Console muestra la misma evidencia
en Contenedores e infraestructura del stack. La columna de salud de Docker sigue siendo el resultado de la
sonda nativa; puede decir `healthy` junto a una configuración fallida. `pending` significa que la configuración no
ha finalizado, `ready` confirma la finalización para la generación de contenedor observada
y `failed` incluye su motivo. Una observación de configuración ausente **no está verificada**;
un daemon anterior o una lista solo nativa no pueden probar que la configuración haya tenido éxito. Cuando el
daemon local no está disponible, el comando `infra status` sin ámbito etiqueta los datos solo nativos.

Sin `--stack`, el inventario cubre esta máquina. Con `--stack example/dev`,
el controlador resuelve el proyecto y el stack públicos, y luego selecciona los contenedores locales
por sus etiquetas de propiedad registradas. Para un stack remoto o de clúster, la respuesta
proviene de sus nodos. Un nodo que informa cero servicios se identifica por separado
de uno que no informó su inventario. Una cobertura incompleta por nodo devuelve
un código de salida distinto de cero y conserva las filas de los nodos que respondieron. Si el controlador
no puede resolver el stack solicitado, el comando informa el fallo.

Una configuración fallida se reintenta con retroceso acotado mientras la salud nativa lo permita. Esto
no reinicia un contenedor que por lo demás está saludable. Una nueva identidad de contenedor, hora de reinicio
o declaraciones de configuración modificadas invalidan la confirmación anterior. El traspaso del backend
conserva las observaciones; el sondeo nativo no puede borrar una configuración fallida. Un
backend anterior no aplica estos nuevos diagnósticos de configuración después de una reversión.

Los hooks de presets personalizados deben ser idempotentes y lanzar un error ante cualquier fallo en un paso obligatorio.
Las extensiones de PostgreSQL deben existir en la imagen seleccionada. Los reintentos de configuración de MinIO restauran
`anonymous=none` incluso para un bucket creado por una configuración anterior. Los errores de configuración
utilizan diagnósticos de Titan y redactan las credenciales de servicio conocidas antes de limitar el texto.
Un resultado de disponibilidad de infraestructura no certifica las migraciones de esquema de la aplicación,
los servicios externos ni la salud integral de la aplicación; estos tienen comprobaciones separadas.

La comprobación nativa de regresión `node test/runtime/preset-readiness.mjs dist` (desde
`apps/omnitron` después de compilar) requiere imágenes de preset de PostgreSQL y MinIO en caché.
Crea únicamente contenedores privados sin red ni puertos publicados, con
CPU/memoria acotadas y datos respaldados en memoria, y elimina esos contenedores exactos después.

## Capa de ecosistema — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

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

Dos formas admitidas por entrada:

- **Forma abreviada de preset** — `{ preset: 'postgres', config?: {...} }`. El
  registro de presets se expande a un `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` directo para
  servicios personalizados.

### Presets integrados {#built-in-presets}

| Preset | Tipo | Puertos predeterminados | Notas |
| ------ | ---- | ----------------------- | ----- |
| `postgres` | base de datos | `5432` | Extensiones, bases de datos y versión configurables |
| `redis` | caché | `6379` | Política `maxmemory` configurable |
| `minio` | almacenamiento | `9000` (API), `9001` (consola) | Buckets, cuota, público/privado |
| `openresty` | puerta de enlace | `8080` | Monta `configDir`, Lua recargable en caliente |
| `tor` | daemon | configurable | Soporte para servicio oculto |

Los presets están versionados: incrementar la versión de omnitron puede cambiar
los valores predeterminados de los presets, pero cada proyecto fija su propia configuración de ecosistema.

### Forma heredada {#legacy-shape}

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

Aún funciona por compatibilidad con versiones anteriores, pero el mapa unificado
`services: { ... }` es la forma canónica en adelante.

## Capa de aplicación — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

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

El resolvedor combina esto con la declaración a nivel de ecosistema
y produce la inyección de variables de entorno por aplicación.

### Booleanos abreviados {#shorthand-booleans}

| Declaración | Efecto |
| ----------- | ------ |
| `"database": true` | Crea automáticamente una base de datos para esta aplicación en el Postgres compartido; inyecta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Indicación de dialecto (la arquitectura de presets admite alternativas; hoy solo se incluye `postgres` de forma integrada) |
| `"redis": true` | Asigna automáticamente un índice de BD de Redis en el contenedor de Redis compartido; inyecta `REDIS_URL` |
| `"s3": true` | Bucket predeterminado en el MinIO compartido (compilado a partir del Dockerfile de MinIO incluido, a menos que se fije mediante `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nombre y cuota |

`database.dedicated` y `redis.dedicated` existen en la interfaz de TypeScript para compatibilidad futura, pero el resolvedor **no los lee**: cada aplicación en un stack comparte un contenedor de PostgreSQL (bases de datos separadas) y un contenedor de Redis (índices de BD separados). Usa un stack separado o un host `serviceOverrides.external` explícito cuando una aplicación requiera un servidor aislado.

### Infraestructura personalizada {#custom-infrastructure}

Para aplicaciones que necesitan infraestructura más allá de los presets, declara un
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
| `${port:<name>}` | Puerto resuelto para el puerto con nombre |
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

`networkMode` permite que una declaración aprovisione de forma diferente según el
entorno:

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
resolvedor elige la variante coincidente.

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

La **barrera de infraestructura** (`infrastructure-gate.ts`) bloquea el inicio
de la aplicación hasta que cada servicio con `critical: true` esté saludable. Los servicios no críticos
son de mejor esfuerzo.

## Anulaciones a nivel de stack {#stack-level-overrides}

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

- `external: { host, ports }` — deshabilita el aprovisionamiento y apunta a un
  servidor existente.
- `docker: { ... }` — anula la configuración de Docker.
- `bareMetal: { ... }` — anula la configuración de bare-metal.
- `disabled: true` — omite este servicio por completo para este stack.

Las anulaciones también pueden tener ámbito de aplicación usando claves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Proveedor Docker {#docker-provider}

Docker es el proveedor predeterminado para stacks `dev` / `test`. El proveedor:

1. Descarga la imagen (si no está en local).
2. Crea la red de contenedores si no existe.
3. Inicia el contenedor con los puertos / volúmenes / variables de entorno declarados.
4. Consulta el healthcheck de Docker hasta que esté saludable (o hasta `startupTimeout`).
5. Informa el `ContainerState` al resolver.

El ciclo de vida del contenedor se reconcilia: el proveedor verifica periódicamente que los servicios declarados coincidan con los contenedores en ejecución. Los contenedores con desviación se reinician; los huérfanos se eliminan.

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

Tenga en cuenta que `volumes` es un **mapa** (`name → path | spec`), no un array, y las variables de entorno del contenedor están en `environment` (no en `env`). No existe ningún campo `privileged` / `capabilities`.

### Límites de recursos de contenedores {#container-resource-limits}

`docker.resources` se aplica a contenedores de servicios y aplicaciones Docker mediante el mismo asignador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Los tamaños de memoria utilizan las unidades binarias de Docker. Un límite estricto o reserva de RAM positiva debe ser de al menos 6 MiB; una reserva no puede superar un límite estricto distinto de cero. La reserva es un objetivo flexible, no un tope estricto. Un valor de memoria o CPU de cero elimina ese límite; no configura swap. Los valores de CPU deben ser finitos, no negativos y representables exactamente en nano-CPU. Un tamaño de memoria compartida de cero selecciona el valor predeterminado de Docker. Cuando está presente, `docker.shmSize` en el nivel superior sobrescribe `docker.resources.shmSize`.

La validación se ejecuta antes de crear redes, volúmenes o contenedores. Tras la creación, Omnitron comprueba el `HostConfig` real de Docker, incluidas las anulaciones de cuota de CPU; una etiqueta con la especificación deseada por sí sola no prueba que los límites se estén aplicando. La misma observación participa en la reconciliación de infraestructura y en la adopción del traspaso.

**Despliegues existentes:** versiones anteriores podían conservar declaraciones de recursos sin pasarlas a Docker. La reconciliación ahora informa esos contenedores como pendientes de recreación, incluidos los servicios con estado. Inspeccione el plan, los volúmenes con nombre, las fijaciones de imágenes y los límites reales antes de una ventana de mantenimiento. Un traspaso de backend debe rechazar la infraestructura que no coincida en lugar de aceptarla silenciosamente; es esperable que cambien los ID de los contenedores de reemplazo cuando se requiere recreación. Los volúmenes con nombre existentes se reutilizan, pero el reemplazo del contenedor interrumpe el servicio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Los volúmenes con nombre se crean bajo demanda y sobreviven a los reinicios del contenedor. Los montajes bind leen literalmente desde las rutas del host.

## Proveedor bare-metal {#bare-metal-provider}

Para stacks `prod` (o donde no desee usar Docker), declare sugerencias de aprovisionamiento bare-metal. Estas indican a Omnitron cómo instalar / localizar / validar el servicio en el host de destino:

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

Para un host externo que no administre, prefiera un `serviceOverride` de stack con `external: { host, ports }` (véase más abajo): eso deshabilita el aprovisionamiento y solo conecta el enlace.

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

Aquí no hay una capa de descubrimiento de servicios (sin proveedor `consul` / `k8s`): la configuración bare-metal describe la instalación y la disposición en disco. Los endpoints externos activos se conectan mediante `serviceOverrides.external`.

### Seguimiento de paquetes del host {#tracking-host-packages}

Declare las dependencias del host bajo la variante bare-metal que las consume. Por ejemplo, un servicio que utiliza un proxy Tor del sistema puede seguir la versión estable de la distribución del host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

El repositorio HTTPS opcional selecciona su canal binario `<VERSION_CODENAME>/main`. Configúrelo en el nodo con una clave `Signed-By` con alcance limitado. Sin un repositorio, la política APT del host selecciona el candidato. Una dependencia de systemd como `Requires=tor@default.service` ordena los servicios y no impone ninguna restricción de versión de paquete.

`omnitron infra inspect <project>/<stack>` lee los índices locales e informa las versiones instaladas y candidatas, los bloqueos de paquetes y las discrepancias de origen. Los administradores pueden consultar la misma evidencia en **Stacks → Diagnose → Inspect hosts** en Console. El aprovisionamiento del stack actualiza las listas de paquetes en un directorio de estado de APT privado y sin privilegios `0700` antes de resolver versiones. La vista previa enumera cualquier nueva dependencia transitiva. El aprovisionamiento vuelve a comprobar la selección y rechaza eliminaciones, degradaciones de versión, cambios en otros paquetes instalados o un conjunto de dependencias modificado. Los scripts de mantenedor de los paquetes pueden reiniciar servicios, por lo que debe revisar una actualización en vivo dentro de una ventana de mantenimiento. Las comprobaciones de paquetes se ejecutan durante la inspección y el aprovisionamiento. Configure mantenimiento programado de parches en el host cuando necesite actualizaciones entre despliegues.

Para servicios bare-metal distribuidos como archivos verificados en lugar de paquetes de la distribución, declare `binaryRelease` (`name`, `version`, `executables` y `archives[arch]` por arquitectura con `url`, `sha256` y `directory` opcional). El aprovisionamiento verifica el resumen del archivo y extrae los ejecutables en `/opt/omnitron/binaries/<name>/<version>` usando el verificador de Python 3.9+ del host.

El preset `tor` de Docker tiene un ciclo de vida de paquetes independiente. Su punto de entrada de Alpine 3.24 resuelve Tor desde la rama estable al iniciar, incluso cuando el contenedor ya tiene un paquete instalado. Los procesos en ejecución conservan sus binarios actuales hasta que se reinician. Inspeccione el proxy del sistema y la puerta de enlace onion de forma independiente.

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

`omnitron infra status` / `omnitron infra ps` imprimen esto.

La salud es una sonda actual de Docker únicamente mientras el contenedor está en estado `running`. Un contenedor detenido, pausado o reiniciándose informa su estado de ciclo de vida y `health: none`; la sonda guardada de Docker de su ejecución anterior no se reutiliza como veredicto actual. `startedAt` y `healthCheck` (`{ completedAt, exitCode }`) se completan en `IStackInfraStatus['services'][name]` solo cuando el contenedor está en `running`, `exitCode` es un entero seguro y la comparación con precisión de nanosegundos confirma `completedAt >= startedAt`: las sondas de una encarnación anterior del contenedor se descartan incluso dentro del mismo milisegundo. `healthCheck` es metadato de diagnóstico de la última sonda nativa completada (distinto de `health` agregado, y puede repetirse entre sondeos mientras no se haya completado ninguna sonda más reciente). La admisión de preservación y `doctor` (`infra.health-probe`) exigen sondas nativas recientes: la cadena agregada `healthy` de Docker ya no es suficiente si la última sonda completada para el par `(containerId, startedAt)` actual falta, está obsoleta (más de 60 segundos por defecto o `interval + timeout`) o falló (`exitCode !== 0` o `failingStreak > 0`); la verificación previa de preservación bloquea con `probe-unverified`. Los fallos de salida, las terminaciones por OOM y sus motivos siguen disponibles en `error`. La misma lectura alimenta a la CLI, a Console (**Not ready**) y a la topología.

Tras un reinicio local del daemon de Docker, los contenedores `always`/`unless-stopped` retenidos que salieron con el código `255` se recuperan automáticamente cuando un contenedor hermano se reinició en los dos minutos anteriores, y una puerta de enlace de checkout recargada verifica sus árboles montados y bytes de Lua frente a los workers de reemplazo (use `omnitron stack revalidate --checkout-restart` o `xec update revalidate` para tender un puente con backends antiguos).

## Bucle de reconciliación {#reconcile-loop}

Un conciliador periódico se ejecuta dentro del daemon:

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

Una imagen, entorno, montaje, comando o verificación de estado nativa modificados
pasan por la reconciliación normal de especificaciones. Solo se recrean los
contenedores afectados; los servicios sin cambios conservan sus identidades
nativas. Los volúmenes con nombre permanecen en su lugar. Cambiar la
configuración de una base de datos o un bucket invalida su resultado de
preparación anterior incluso si la especificación del contenedor no ha cambiado,
y la configuración requerida debe completarse con éxito nuevamente. El reemplazo
del contenedor puede interrumpir el servicio afectado: planifica esa interrupción
y verifica la compatibilidad de datos y esquemas antes de aplicar una
declaración modificada.

El candidato completo se resuelve antes de reemplazar la definición anterior.
Los barridos de estado anteriores, la reconciliación nativa y la limpieza de
endpoints se drenan primero. El aprovisionamiento concurrente, la detención, la
actualización de propiedad o la transferencia de backend no pueden confirmar
silenciosamente una operación en conflicto para el mismo stack. Un reintento
fallido conserva el observador y el estado deseado aceptado para diagnóstico y
reintento. Una resolución inválida deja intacta la definición anterior.

Eliminar una declaración libera su observador; **no** elimina ese contenedor ni
sus datos. La eliminación explícita sigue requiriendo la ruta habitual de
detención revisada para los recursos que pertenecen al stack. La actualización de
propiedad solo para monitorización también permanece separada: no puede cambiar
la especificación de un contenedor retenido.

Ejecuta `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
desde `apps/omnitron` después de compilar para probar la reconfiguración nativa, el
reintento idempotente y la detención/inicio revisados con un volumen centinela
retenido. El entorno de prueba utiliza dos contenedores aislados a partir de
`alpine:3.24` en caché, no publica puertos y elimina únicamente sus propios
contenedores y el volumen temporal después de la verificación.

### Un contenedor que detuviste vuelve a aparecer {#a-container-you-stopped-comes-back}

Esta es la rama con la que los operadores se encuentran primero y es fácil
confundirla con otra cosa. **Un servicio declarado que no está en ejecución vuelve
a iniciarse dentro de un ciclo** — hasta 30 segundos después de haberlo detenido,
`docker stop` parece haberse revertido. El daemon registra
`Service not running — auto-restarting`.

Conviene saberlo antes de intentar reproducir una caída en la infraestructura:
`docker stop sample-dev-redis` solo dura hasta el siguiente ciclo de
reconciliación, en lugar de mantener el servicio detenido. El propio
`RestartCount` del contenedor permanece en `0` — Docker no lo hizo — mientras que
`StartedAt` avanza, que es como puedes distinguirlo de una política de reinicio
de Docker. Para mantener un servicio detenido, páralo mediante `omnitron infra down`
(que es una intención declarada, no una desviación que el reconciliador corrija),
o ejecuta un contenedor desechable que el daemon no gestione.

### Cuándo deja de intentarlo {#when-it-stops-trying}

Un reinicio fallido entra en retroceso exponencial (*backoff*): 30 segundos,
duplicándose hasta un límite de 15 minutos. La recuperación de un contenedor en
ejecución con estado **no saludable** (*unhealthy*) utiliza el mismo retardo y
contabiliza cada intento de recreación, incluida una creación exitosa cuyo nuevo
contenedor no haya llegado a estar saludable. `starting`, un estado de salud
desconocido y una llamada de creación exitosa no establecen la recuperación. Un
contenedor en ejecución observado como `healthy` (o que no declare ninguna sonda
nativa), sin configuraciones requeridas fallidas, borra el retardo. El retroceso
exponencial permanece visible en el registro de diagnóstico del daemon.

La recuperación de un estado no saludable requiere todo lo siguiente:

- Sondas de Docker completadas y fallidas diferentes para el mismo ID de
  contenedor completo y `StartedAt`; volver a leer un resultado en caché no
  cuenta como otro fallo.
- Al menos 60 segundos desde la primera observación válida de esa instancia no
  saludable, con un nuevo fallo en o después del plazo límite.
- Una última sonda con una antigüedad no mayor a 60 segundos, sin fecha en el
  futuro ni anterior al inicio actual del contenedor. La evidencia nativa
  faltante o inválida deja el contenedor en su lugar y registra por qué la
  recuperación está esperando.
- Un retardo de reintento expirado y una inspección nativa reciente
  inmediatamente antes de la eliminación. Un contenedor recuperado, reiniciado o
  reemplazado cancela esa decisión.

El estado `restarting` propio de Docker se deja a su política de reinicio nativa.
La recuperación automática de estado y el aprovisionamiento ordinario utilizan el
mismo bloqueo de mutación por contenedor, y ambos se drenan antes de transferir
la propiedad de monitorización. Solo se puede eliminar el ID nativo exacto con
etiquetas de asignación de Omnitron coincidentes. La salida del comando de la
sonda se excluye de `healthCheck`; los metadatos solo contienen la hora de
finalización y el código de salida, de modo que la salida del comando no pueda
filtrarse a través de este campo de diagnóstico.

La transferencia de backend conserva la evidencia de fallos nativa y los retardos
de reintento. Importar una instantánea anterior inicia una nueva ventana de
confirmación: los recuentos históricos de sondeo no pueden demostrar fallos
distintos. Una reversión a un backend anterior restaura la política de
recuperación de esa versión; no conserva las garantías de seguridad más
recientes.

Para verificar las marcas de tiempo reales de las sondas de Docker y el período
de gracia transcurrido, ejecuta `node test/runtime/native-health-recovery.mjs dist`
desde `apps/omnitron` después de compilar. Utiliza una imagen `alpine:3.24` en
caché en un contenedor desechable con 0.25 CPU, 32 MiB de memoria y sin red,
puertos ni volúmenes. Observa el fallo real y la recuperación durante al menos 60
segundos, y luego elimina únicamente su propio contenedor.

## Limpiador de endpoints fantasma {#phantom-endpoint-janitor}

Las aplicaciones que fallan o se eliminan dejan inyecciones de variables de
entorno obsoletas en el almacén de estado. El limpiador de endpoints fantasma
barre estas entradas:

- Los endpoints referenciados únicamente por aplicaciones eliminadas → se marcan
  como fantasma.
- Los endpoints fantasma más antiguos que la ventana de retención se eliminan
  del almacén de estado.
- Los contenedores Docker subyacentes no se eliminan a menos que se solicite
  explícitamente (es posible que el operador quiera conservar los datos).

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
`{ secret: 'X' }` hace referencia a una clave en el almacén cifrado de secretos
del daemon (`omnitron secret set X ...`). Los secretos se resuelven **en el momento
de la inyección** — nunca se escriben en disco.

## Verificaciones de estado por servicio {#health-checks-per-service}

Una verificación de estado es un único par discriminado `{ type, target }`, no
un conjunto de bloques de sonda anidados:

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
    auth?: { user: string; password: string };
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
JSON-RPC 2.0 y nodos RPC). La compuerta de infraestructura los utiliza para
decidir cuándo liberar la compuerta de inicio para las aplicaciones dependientes.

### Sondas JSON-RPC acotadas y cuentas privadas de sonda {#bounded-jsonrpc-probes}

Las verificaciones de estado JSON-RPC conservan su comando `CMD-SHELL` existente
y su `containerSpecHash` a menos que actives `boundedProbe: true` (un
`docker.healthCheck` explícito siempre tiene prioridad). Alternar `boundedProbe`
cambia la verificación de estado inmutable de Docker y requiere un reemplazo
revisado del contenedor en ambas direcciones (`--infrastructure preserve` rechaza
las discrepancias de especificación):

- **Tiempos de espera presupuestados y flags seguros de `curl`:** Requiere un
  `timeout >= 2ms` externo de Docker (por defecto `'10s'`). Omnitron presupuesta
  el tiempo total de transferencia al 80 % del tiempo de espera de Docker y el
  tiempo de espera de conexión a la mitad de ese valor hasta un máximo de `2s`
  (mínimo `1ms`; p. ej., `10s` → `2s` de conexión, `8s` de `--max-time`) y
  ejecuta `curl -q -sf --globoff --noproxy '*'` (deshabilitando `.curlrc`, proxies
  y expansión de URL). Sin `requireResult`, reemplaza el shell externo con
  `exec curl ... --output /dev/null`.
- **Validación estricta de JSON-RPC 2.0 (`requireResult: true`):** Requiere
  `boundedProbe: true`, `curl` 8.4+ y `jq` dentro del contenedor. Limita el
  tamaño de la respuesta con `--max-filesize 65536` (64 KiB) y verifica que la
  salida de curl sea `0`, HTTP `200`, y un único objeto JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, sin campo `error`, `has("result")`,
  `.result != null` — `false` y `0` son válidos — y números finitos). La ausencia
  de `jq` hace que la sonda falle; el cuerpo y los errores de análisis se
  descartan para que la salida de la sonda no pueda filtrarse.
- **Credenciales de sonda aprovisionadas desde la bóveda (`probeNetrcFile` / `probeNetrcAuth`):**
  Aprovisiona o rota las credenciales con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que escribe `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` en un
  directorio `0700`). Monta el **directorio padre** en modo de solo lectura
  (`readonly: true`, nunca un enlace directo al archivo, lo que fijaría el inodo
  anterior entre rotaciones atómicas) en `docker.volumes`, luego establece
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` y omite `auth` en
  línea. Los daemons autenticados mediante cookies requieren un `command`
  personalizado o `docker.healthCheck`.

## Integración con el API gateway {#api-gateway-integration}

Cuando `gateway` está configurado (predefinido o personalizado), Omnitron
materializa una configuración de OpenResty a partir de tu `configDir` más mapas
de upstream autogenerados. El archivo `gateway-generator.ts` se encarga de esto.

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
configuración de nginx escrita por el operador no cambia: el mapa de upstream
generado siempre apunta a la ubicación actual. Establece
`GATEWAY_UPSTREAM_TRANSPORT=unix` al enrutar hacia sockets de dominio Unix
locales; Omnitron solo abre reglas condicionales de firewall TCP en el host cuando
los upstreams TCP lo requieren.

## Ingress público propiedad del host {#host-owned-public-ingress}

Para hosts Linux de producción multi-tenant, `OmnitronInfra` gestiona un único contenedor público de OpenResty de forma independiente a los stacks de aplicaciones y a los reinicios del daemon. Este incluye etiquetas dedicadas `omnitron.host-ingress.*` y omite deliberadamente `omnitron.managed` y las etiquetas de proyecto y stack para que el desmontaje de stacks y un `infra down` ordinario nunca lo seleccionen. El estado y las instantáneas privadas e inmutables de certificados residen en `~/.omnitron/host-ingress` (haz copias de seguridad con permisos restrictivos); la publicación utiliza `--pull never` frente a una imagen fijada mediante el digest `@sha256:...`, un bloqueo `flock` de Linux y límites acotados de contenedor (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PID, `64 MiB` de tmpfs).

Configura el host una sola vez (los ajustes son inmutables tras la configuración; el listener de control escucha únicamente en `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` y `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` o `{ "mode": "direct", "trustedCidrs": [] }`). Los hosts HTTP desconocidos y los SNI TLS desconocidos se rechazan.

Las aplicaciones publican rutas mediante generaciones compare-and-swap indexadas por la tupla completa de propietario `(project, stack, app)` (`expectedGeneration: null` solo en la primera publicación; los upstreams están restringidos a las direcciones literales `127.0.0.1` o `::1`; `maxBodyBytes` toma `16 MiB` por defecto con límites de `1–128 MiB`):

| Comando | Efecto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Estado de solo lectura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Comprobación de admisión de solo lectura (propiedad, puertos reservados, esquema, coincidencia de SAN/clave de certificado; informa `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Preparación inmutable + `nginx -t` real sin mutar `current` (`nativeConfigValidated: true`, devuelve `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicación atómica de enlace simbólico + confirmación de generación por loopback (admite `preparedOwnerRevision` y el `takeover` heredado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Elimina un propietario `(project, stack, app)` manteniendo intactos a los demás tenants |
| `omnitron --json infra ingress restore <manifest>` | Revierte un propietario a `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sin afectar a otros tenants |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Revierte el traspaso inicial heredado de secuencia 1 del origen antes de que se una un segundo tenant |
| `omnitron --json infra ingress recover` | Completa o revierte una publicación interrumpida o un diario de `takeover` tras un fallo |

Para poner un tenant en mantenimiento durante un despliegue sin perturbar a los demás tenants, conserva sus dominios, TLS y `reservedPorts`, y sustituye sus ubicaciones por `[{ "path": "/", "deny": 503 }]` (sirve `503`, `Retry-After: 60`, `Cache-Control: no-store`). Para la migración inicial desde un origen en red del host propiedad de la aplicación, proporciona un descriptor `takeover` (`containerId`, `containerName`, `expectedLabels` y una sonda fijada del DER hoja `certificateSha256`) en el primer `validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastrea al predecesor verificado bajo `retainedIngress`. Un `stack stop` completo ahora puede terminar de eliminar el proyecto original después de que se hayan retirado sus rutas, verificando la generación de servicio posterior, el proxy activo del host y la identidad del predecesor retirado, mientras bloquea la recreación automática durante una detención incompleta. Consulta [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md).

## Raíces de almacenamiento y reservas por lotes {#storage-roots-and-batch-reservations}

Los trabajos de larga duración que hacen crecer volúmenes locales o almacenamiento de objetos MinIO pueden coordinar la capacidad mediante reservas SQLite propiedad del controlador en lugar de competir por espacio libre en disco. Guarda las identidades locales de la instancia del sistema de archivos (`device` + `inode`) para imágenes de VM, almacenamiento de respaldo y directorios temporales (`scratch`) con `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (los valores iniciales pueden establecerse mediante `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` y `OMNITRON_STORAGE_SCRATCH_ROOT`, se persisten bajo `SavedDaemonConfig.storageRoots` y nunca se exponen en la configuración RPC del daemon).

Dos subrutas públicas exponen los auxiliares compartidos de admisión y presupuesto:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — reserva el crecimiento pico entre dispositivos compartidos, límites por montaje y raíces de VM/respaldo/scratch (contabilizando un crecimiento `2x` en `minio-data`), envía cada lote frente a una observación reciente (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) y conserva los tickets pendientes entre reinicios del controlador. Tras una respuesta perdida, concilia mediante `OmnitronInfra.storageStatus` antes de liquidar o volver a enviar.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — calcula la reserva por sistema de archivos (1/64 de la capacidad acotada a 1–8 GiB) y el margen de escritura de MinIO (un mínimo del 1% más 1 GiB para partes de tamaño desconocido o `2x` para partes de tamaño conocido). En Console, **Containers → Check space** y `omnitron doctor --volumes-only` leen estos mismos márgenes.

## Vinculaciones de infraestructura retenidas {#retained-infrastructure-bindings}

Al migrar un stack desde infraestructura heredada propiedad del host (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) se ejecuta sobre el socket Unix local como un protocolo explícito de custodio que utiliza sellado bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efecto |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime la identidad de clave pública del custodio para el sellado bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprueba un ticket de vinculación heredada revisado frente al digest exacto de su declaración |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sella o aplica una cápsula de vinculación aprobada a un nuevo archivo de salida |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket de vinculación aprobado previamente |

## Superficie de la CLI {#cli-surface}

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona toda la infraestructura |
| `omnitron infra down` | Detiene y elimina los contenedores independientes propios según sus ID de Docker observados. Sus volúmenes se conservan. El flag heredado `--volumes` devuelve un error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario del host local o contenedores observados y configuración del stack seleccionado |
| `omnitron infra logs [service] [-f] [-n N]` | Sigue los registros (logs) del contenedor |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre la shell PostgreSQL del stack local o ejecuta SQL una vez. El comando devuelve el código de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre la shell Redis del stack local o ejecuta un comando Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--dry-run]` | Resuelve y ejecuta los scripts de migración de paquetes del workspace en orden de dependencias. Usa `--dry-run` para inspeccionar los paquetes. |
| `omnitron infra reset --yes` | Recrea los contenedores independientes propios y reutiliza sus volúmenes existentes. |

Cuando varios stacks tienen el mismo servicio en un host, selecciona explícitamente el stack propietario. La CLI coincide con las etiquetas de proyecto y stack y abre el contenedor inspeccionado por su ID. Si falta la base de datos con ámbito de aplicación, el comando termina con un error. Para un stack remoto, abre una terminal en su nodo y ejecuta el comando allí.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referencia completa: [CLI / Infraestructura](./cli.md#infrastructure).

## Modos de fallo {#failure-modes}

| Síntoma | Causa | Solución |
| ------- | ----- | -------- |
| Aplicación bloqueada en «waiting for infrastructure» | Servicio crítico no saludable o con tiempo de espera agotado | Ejecuta `omnitron infra status` para comprobar; aumenta `startupTimeout` |
| `omnitron infra up` informa colisión de puertos | Dos stacks compiten por el mismo puerto | Usa `portOffsets` en los ajustes del stack |
| El reconciliador recrea continuamente un contenedor | La imagen cambió, pero la caché está obsoleta | Ejecuta `docker pull` o `omnitron infra reset` |
| Variables de entorno fantasma en la aplicación | Declaración de servicio antigua no limpiada | El limpiador fantasma lo gestiona automáticamente; vuelve a ejecutar tras la ventana de retención |
| El health check pasa, pero la aplicación no puede conectar | Firewall de red o discordancia de red Docker | Verifica que el contenedor esté en la red correcta; revisa `omnitron infra logs <service>` |

## Antipatrones {#anti-patterns}

- **Fijar `DATABASE_URL` en el código de la aplicación.** Todo el propósito del subsistema es inyectarla. Lee `process.env.DATABASE_URL`.
- **Omitir `critical: true` en servicios esenciales.** Sin esto, la aplicación arranca antes de que la base de datos esté lista y falla de golpe. El valor predeterminado es `true`; déjalo así.
- **Compartir una instancia de `redis` entre desarrollo y staging sin desplazamientos de BD.** Los espacios de claves colisionan. Usa `portOffsets` y `redisDbOffset`.
- **Usar el reinicio de contenedor para vaciar una base de datos.** El reinicio conserva los volúmenes con nombre. Usa el procedimiento de mantenimiento revisado propio de la base de datos para modificar su contenido.
- **Incrustar secretos en las plantillas de entorno como literales.** Usa la plantilla `${secret:X}`; el daemon descifra en el momento de la inyección.
- **Omitir el resolvedor para escribir Docker Compose a mano.** Las divergencias respecto a `omnitron.config.ts` provocan oscilaciones constantes en el reconciliador.

## Preparación antes del aprovisionamiento {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** antes de iniciar un entorno. Se trata de una observación, no de una ejecución simulada (dry-run) de los hooks de la aplicación. Resuelve el plan de infraestructura local utilizando el mismo resolvedor que el aprovisionamiento, sin reservar puertos ni registrar un nuevo propietario.

Los requisitos de base de datos y buckets inferidos automáticamente sobreviven a las anulaciones explícitas de puertos o credenciales. Las declaraciones en conflicto para el mismo contenedor rechazan el plan en lugar de elegir silenciosamente la especificación de la primera aplicación. Un preset de servicio no válido hace fallar la resolución en lugar de recurrir a un plan heredado diferente. Consulta [Informes de preparación de Console](./console.md#stacks) para conocer la cobertura y [Códigos de salida de la CLI](./cli.md#stack-management) para automatización.

## Véase también {#see-also}

- [Configuración](./configuration.md) — dónde vive `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referencia de servicios](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitectura](./architecture.md#infrastructure-subsystem) — dónde encaja esto
