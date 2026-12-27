---
sidebar_position: 8
id: "es/omnitron/infrastructure"
slug: "/es/docs/omnitron/infrastructure"
title: "Infraestructura"
description: "Aprovisionamiento declarativo de Postgres / Redis / S3 / contenedores personalizados."
locale: "es"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Infraestructura {#infrastructure}

Omnitron trata la infraestructura como **dependencias declarativas de
tus aplicaciones**. Una aplicación declara lo que necesita (una base de datos Postgres,
una instancia de Redis, un demonio de blockchain personalizado, cualquier cosa). El
stack propietario aprovisiona los servicios faltantes, resuelve los parámetros de conexión y
los inyecta al iniciar la aplicación. Una asignación de nodo o un stack gestionado externamente utiliza
ajustes de conexión explícitos sin aprovisionar otra copia de esos servicios.

Usa el [espacio de trabajo de topología](./topology.md) para inspeccionar ubicaciones y enlaces.
La reparación entre nodos, la ubicación consciente de los recursos y la recuperación de datos siguen el
[diseño del plano de control](./resilient-control-plane.md); aprovisionar un contenedor por sí solo
no implementa esas garantías.

Verificado respecto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servicio orquestador
- `service-resolver.ts` — elige el proveedor adecuado por stack
- `container-runtime.ts` — proveedor de Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexiones bare-metal
- `config-normalizer.ts` — validación de esquema
- `host-ingress.service.ts` — ciclo de vida de ingress de host compartido
- `host-ingress-config.ts` — configuración de gateway de host
- `infrastructure-gate.ts` — barrera de disponibilidad (bloquea el inicio de la aplicación hasta que las dependencias estén saludables)
- `phantom-endpoint-janitor.ts` — limpieza de resoluciones muertas
- `presets/` — presets integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de tiempo de ejecución de proveedores
- `types.ts` — tipos públicos
:::

## Dos capas de declaración {#two-layers-of-declaration}

| Capa | Qué declaras | Dónde |
| ---- | ------------ | ----- |
| **Ecosistema** | Qué servicios existen para todo el proyecto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicación** | Qué necesita esta aplicación específica | `config/default.json` → `omnitron: { ... }` |

La capa de ecosistema dice "ejecutamos Postgres en el puerto 5432 con estas
bases de datos"; la capa de aplicación dice "necesito acceso a la base de datos `main`
con estas variables de entorno". El resolvedor conecta ambas.

## Propiedad de la infraestructura {#infrastructure-ownership}

El descubrimiento de dependencias responde qué necesita una aplicación. No otorga a cada
nodo permiso para aprovisionar esa dependencia ni para ejecutar sus migraciones. El campo
`infrastructureOwnership` de un stack declara esa responsabilidad:

| Modo | Responsabilidad |
| --- | --- |
| `stack` (predeterminado) | El stack combina los requisitos descubiertos con las declaraciones de infraestructura, aprovisiona los servicios y es propietario de sus migraciones |
| `controller` | Una asignación de nodo local generada inicia las aplicaciones usando ajustes de conexión proporcionados por el controlador; su `managedOrigin` identifica el proyecto/stack de origen |
| `external` | El stack inicia las aplicaciones contra servicios existentes configurados explícitamente; un operador externo es propietario del aprovisionamiento y de las migraciones |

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
contenedores `sample/deployed`, sustituir endpoints predeterminados de base de datos o Redis ni volver a ejecutar
migraciones. La asignación generada conserva la configuración resuelta de la aplicación
y su enlace de origen explícito. Esto rige las etapas de aprovisionamiento y migración
de Omnitron; los hooks de inicio propios de la aplicación siguen su propia
configuración y deben respetar la misma política de propiedad.

Los modos no propietarios se aplican únicamente a las asignaciones locales de aplicaciones, no al stack
remoto o de clúster del controlador. Rechazan las declaraciones de infraestructura a nivel de stack y
`serviceOverrides`, e ignoran los valores predeterminados del ecosistema que pertenecen a otros stacks;
proporciona explícitamente las conexiones de la aplicación. Un stack propietario
aún puede usar anulaciones externas por servicio cuando solo algunas dependencias
son externas. Los diagnósticos de propiedad distinguen estos casos de un demonio de
Docker no disponible. La disponibilidad externa permanece como **desconocida** hasta que se verifiquen la accesibilidad del endpoint,
las credenciales y el esquema mediante las comprobaciones adecuadas; omitir el aprovisionamiento
no es prueba de que una base de datos esté lista.

Una actualización de propiedad puede liberar monitores obsoletos en proceso cuando un stack pasa a ser
no propietario. No detiene ni elimina contenedores, no altera volúmenes ni ejecuta migraciones.
Una asignación heredada con `managedOrigin` pero sin un modo de propiedad explícito falla
de forma cerrada hasta que se migre. Una configuración generada antigua sin enlazar no puede identificarse
por su nombre; necesita un enlace de origen auditado y un entorno de ejecución compatible. El nuevo
generador no corrige retroactivamente los nodos en ejecución.

Una detención de mantenimiento con `--keep-infrastructure` también conserva una política
de preservación duradera. El inicio con preservación revisado vuelve a comprobar los recursos nativos
existentes sin aprovisionar ni volver a ejecutar la configuración ni las migraciones. Los inicios simples
y el inicio automático no pueden eludir esa política. Sigue la [revisión de inicio con preservación](./cli.md#restart-with-preserved-infrastructure)
al reanudar la versión retenida; elige una reconciliación revisada por separado
únicamente cuando esos cambios sean intencionados.

## La disponibilidad incluye la configuración de servicio requerida {#readiness-includes-required-service-setup}

Un contenedor en ejecución, una sonda de salud nativa exitosa y una configuración de servicio completada
son hechos independientes. Omnitron conserva los tres. Un preset con `postProvision` debe
finalizar correctamente antes de que la infraestructura pase a estar lista. La creación de bases de datos PostgreSQL
y las extensiones requeridas, así como la creación de buckets de MinIO con el acceso anónimo
deshabilitado, son configuraciones obligatorias. Un éxito parcial no permite que el stack informe que está
listo; el diagnóstico identifica la declaración fallida.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` para ver el estado de la configuración y el motivo. Console muestra la misma evidencia
en Contenedores e infraestructura del stack. La columna de salud de Docker sigue siendo el resultado de la sonda
nativa; puede indicar `healthy` junto a una configuración fallida. `pending` significa que la configuración no
ha finalizado, `ready` confirma la finalización para la generación de contenedor observada
y `failed` incluye su motivo. Una observación de configuración ausente se considera **no verificada**;
un demonio más antiguo o una lista solo nativa no pueden demostrar que la configuración tuvo éxito. Cuando el
demonio local no está disponible, `infra status` sin ámbito etiqueta los datos solo nativos.

Sin `--stack`, el inventario cubre esta máquina. Con `--stack example/dev`,
el controlador resuelve el proyecto y el stack públicos, y luego selecciona los contenedores locales
según sus etiquetas de propiedad registradas. Para un stack remoto o de clúster, la respuesta
proviene de sus nodos. Un nodo que informa cero servicios se identifica por separado
de uno que no informó su inventario. Una cobertura incompleta por nodo devuelve
un código de salida distinto de cero y conserva las filas de los nodos que sí respondieron. Si el controlador
no puede resolver el stack solicitado, el comando informa el fallo.

La configuración fallida se reintenta con backoff acotado mientras la salud nativa lo permita. Esto
no reinicia un contenedor que por lo demás está saludable. Una nueva identidad de contenedor, una hora de reinicio
o declaraciones de configuración modificadas invalidan la confirmación anterior. El traspaso del backend
conserva las observaciones; el sondeo nativo no puede borrar una configuración fallida. Un
backend más antiguo no aplica estos nuevos diagnósticos de configuración tras una reversión.

Los hooks de presets personalizados deben ser idempotentes y lanzar una excepción ante cualquier fallo en un paso obligatorio.
Las extensiones de PostgreSQL deben existir en la imagen seleccionada. Los reintentos de configuración de MinIO restauran
`anonymous=none` incluso para un bucket creado por una configuración anterior. Los errores de configuración
usan diagnósticos de Titan y censuran las credenciales de servicio conocidas antes de limitar el texto.
Un resultado de disponibilidad de infraestructura no certifica migraciones de esquema de la aplicación,
servicios externos ni el estado integral de la aplicación; estos tienen comprobaciones independientes.

La comprobación de regresión nativa `node test/runtime/preset-readiness.mjs dist` (desde
`apps/omnitron` después de compilar) requiere imágenes de presets de PostgreSQL y MinIO en caché.
Crea únicamente contenedores privados sin red ni puertos publicados, con CPU/memoria
acotadas y datos respaldados en memoria, y elimina exactamente esos contenedores después.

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

Se admiten dos formas por entrada:

- **Abreviatura de preset** — `{ preset: 'postgres', config?: {...} }`. El
  registro de presets se expande a un `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` directo para
  servicios personalizados.

### Presets integrados {#built-in-presets}

| Preset | Tipo | Puertos predeterminados | Notas |
| ------ | ---- | ----------------------- | ----- |
| `postgres` | base de datos | `5432` | Extensiones, bases de datos y versión configurables |
| `redis` | caché | `6379` | Política `maxmemory` configurable |
| `minio` | almacenamiento | `9000` (API), `9001` (consola) | Buckets, cuota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua recargable en caliente |
| `tor` | demonio | configurable | Soporte de servicios ocultos |

Los presets están versionados: incrementar la versión de omnitron puede cambiar los
valores predeterminados de los presets, pero cada proyecto fija su propia configuración de ecosistema.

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
y genera la inyección de variables de entorno por aplicación.

### Booleanos abreviados {#shorthand-booleans}

| Declaración | Efecto |
| ----------- | ------ |
| `"database": true` | Crea automáticamente una base de datos para esta aplicación en el Postgres compartido; inyecta `DATABASE_URL` |
| `"database": { "dedicated": true }` | Aprovisiona un contenedor Postgres dedicado |
| `"database": { "dialect": "mysql" }` | Sugerencia de dialecto (la arquitectura de presets admite alternativas; hoy solo `postgres` viene integrado) |
| `"redis": true` | Asigna automáticamente un índice de BD de Redis; inyecta `REDIS_URL` |
| `"redis": { "dedicated": true }` | Contenedor Redis dedicado |
| `"s3": true` | Bucket predeterminado en el MinIO compartido |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nombre y cuota |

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

`networkMode` permite que una misma declaración aprovisione de forma diferente según el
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

La **barrera de infraestructura** (`infrastructure-gate.ts`) bloquea el inicio de la aplicación
hasta que cada servicio con `critical: true` esté saludable. Los servicios no críticos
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
- `bareMetal: { ... }` — anula la configuración bare-metal.
- `disabled: true` — omite por completo este servicio para este stack.

Las anulaciones también pueden tener ámbito de aplicación usando claves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Proveedor Docker {#docker-provider}

Docker es el valor predeterminado para stacks `dev` / `test`. El proveedor:

1. Descarga la imagen (si no está disponible localmente).
2. Crea la red de contenedores si no existe.
3. Inicia el contenedor con los puertos, volúmenes y variables de entorno declarados.
4. Consulta periódicamente el healthcheck de Docker hasta que esté saludable (o hasta `startupTimeout`).
5. Informa `ContainerState` al resolvedor.

El ciclo de vida de los contenedores se reconcilia: el proveedor verifica
periódicamente que los servicios declarados coincidan con los contenedores en
ejecución. Los contenedores con desviación se reinician; los huérfanos se eliminan.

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

Ten en cuenta que `volumes` es un **mapa** (`name → path | spec`), no un arreglo,
y el entorno del contenedor es `environment` (no `env`). No existe ningún campo
`privileged` ni `capabilities`.

### Límites de recursos de contenedores {#container-resource-limits}

`docker.resources` se aplica a los contenedores de servicio y a las aplicaciones Docker mediante
el mismo asignador:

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
reserva es un objetivo flexible, no un tope estricto. Un valor cero en memoria o CPU elimina ese
límite; no configura swap. Los valores de CPU deben ser finitos, no negativos y
exactamente representables en nano CPUs. Un tamaño de memoria compartida cero selecciona el valor
predeterminado de Docker. `docker.shmSize` en el nivel superior, cuando está presente, anula
`docker.resources.shmSize`.

La validación se ejecuta antes de crear redes, volúmenes o contenedores. Tras la creación,
Omnitron comprueba el `HostConfig` real de Docker, incluidas las anulaciones de cuota de CPU;
una etiqueta de especificación deseada por sí sola no prueba que los límites estén aplicados. La misma
observación participa en la reconciliación de infraestructura y en la adopción del traspaso.

**Despliegues existentes:** versiones anteriores podían conservar declaraciones de recursos
sin pasarlas a Docker. La reconciliación ahora informa que esos contenedores
requieren recreación, incluidos los servicios con estado. Inspecciona el plan, los volúmenes con
nombre, las fijaciones de imagen y los límites reales antes de una ventana de mantenimiento. Un traspaso
de backend debe rechazar la infraestructura que no coincida en lugar de aceptarla silenciosamente;
se esperan nuevos IDs de contenedor de reemplazo cuando se requiere recreación. Los volúmenes con nombre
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
contenedor. Los montajes bind leen literalmente desde las rutas del host.

## Proveedor bare-metal {#bare-metal-provider}

Para stacks `prod` (o donde no desees usar Docker), declara
sugerencias de aprovisionamiento bare-metal. Estas indican a Omnitron cómo
instalar, localizar y validar el servicio en el host de destino:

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

Para un host externo que no administras, prefiere un
`serviceOverride` del stack con `external: { host, ports }` (véase más abajo);
esto desactiva el aprovisionamiento y simplemente conecta el enlace.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Aquí no existe capa de descubrimiento de servicios (no hay proveedor `consul` / `k8s`):
la configuración bare-metal describe la instalación y la disposición en disco.
Los endpoints externos activos se conectan mediante `serviceOverrides.external`.

### Seguimiento de paquetes del host {#tracking-host-packages}

Declara las dependencias del host bajo la variante bare-metal que las consume. Por ejemplo, un servicio que utiliza un proxy Tor del sistema puede seguir la versión estable para la distribución del host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

El repositorio HTTPS opcional selecciona su canal binario `<VERSION_CODENAME>/main`. Configúralo en el nodo con una clave `Signed-By` con ámbito restringido. Sin repositorio, la política APT del host selecciona el candidato. Una dependencia de systemd como `Requires=tor@default.service` ordena los servicios y no conlleva ninguna restricción de versión de paquete.

`omnitron infra inspect <project>/<stack>` lee los índices locales e informa las versiones instaladas y candidatas, las retenciones de paquetes y las discrepancias de origen. Los administradores pueden consultar la misma evidencia en **Stacks → Diagnose → Inspect hosts** en Console. El aprovisionamiento del stack actualiza los índices antes de resolver las versiones. La vista previa enumera cualquier nueva dependencia transitiva. El aprovisionamiento comprueba de nuevo la selección y rechaza eliminaciones, degradaciones de versión, cambios en otros paquetes instalados o un conjunto de dependencias modificado. Los scripts de los mantenedores de paquetes pueden reiniciar servicios, por lo que conviene revisar una actualización en vivo dentro de una ventana de mantenimiento. Las comprobaciones de paquetes se ejecutan en la inspección y en el aprovisionamiento. Configura el mantenimiento programado de parches en el host cuando necesites actualizaciones entre despliegues.

El preset Docker `tor` tiene un ciclo de vida de paquetes independiente. Su punto de entrada Alpine 3.24 resuelve Tor desde la rama estable al arrancar, incluso cuando el contenedor ya tiene un paquete instalado. Los procesos en ejecución conservan sus binarios actuales hasta que se reinician. Inspecciona el proxy del sistema y la pasarela onion de forma independiente.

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
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` imprimen esta información.

El estado de salud es una sonda actual de Docker únicamente mientras el contenedor está en `running`. Un contenedor detenido,
pausado o reiniciándose informa su estado de ciclo de vida y `health: none`;
la sonda guardada por Docker de su ejecución anterior no se reutiliza como veredicto actual.
Los fallos de salida, las terminaciones por OOM y sus motivos permanecen disponibles en `error`. La misma
lectura alimenta a la CLI, Console y la topología.

## Bucle de reconciliación {#reconcile-loop}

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

Tras volver a leer la configuración de un proyecto, iniciar su stack detenido o fallido
resuelve de nuevo la declaración de infraestructura actual. El gestor local y
el nodo receptor aplican este plan a través de la misma ruta de aprovisionamiento. Se reutiliza
un observador existente; su primera declaración no es una caché permanente. Iniciar un
stack que ya está en ejecución sigue siendo idempotente y no despliega cambios de configuración.

Una imagen, entorno, montaje, comando o comprobación de salud nativa modificados pasan por la
reconciliación normal de especificaciones. Solo se recrean los contenedores afectados;
los servicios sin cambios conservan sus identidades nativas. Los volúmenes con nombre permanecen intactos.
Cambiar la configuración de la base de datos o del bucket invalida su resultado de disponibilidad previo incluso
si la especificación del contenedor no ha cambiado, y la configuración requerida debe completarse con éxito de nuevo.
El reemplazo del contenedor puede interrumpir el servicio afectado: planifica esa interrupción
y verifica la compatibilidad de datos y esquemas antes de aplicar una declaración modificada.

El candidato completo se resuelve antes de reemplazar la definición anterior.
Los barridos de salud previos, la reconciliación nativa y la limpieza de endpoints se drenan primero.
El aprovisionamiento, la detención, la actualización de propiedad o el traspaso de backend concurrentes no pueden
confirmar silenciosamente una operación en conflicto para el mismo stack. Un reintento fallido conserva el
observador y el estado deseado aceptado para diagnóstico y reintento. Una resolución inválida
deja intacta la definición anterior.

Eliminar una declaración libera su observador; **no** elimina ese
contenedor ni sus datos. La eliminación explícita sigue requiriendo la ruta ordinaria de detención
revisada para los recursos propiedad del stack. La actualización de propiedad solo para monitorización también
permanece separada: no puede cambiar la especificación de un contenedor retenido.

Ejecuta `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
desde `apps/omnitron` después de compilar para ejercitar la reconfiguración nativa, el reintento
idempotente y la detención/inicio revisados con un centinela de volumen retenido. El fixture usa
dos contenedores aislados de `alpine:3.24` en caché, no publica puertos y elimina
únicamente sus propios contenedores y su volumen temporal tras la verificación.

### Un contenedor que detuviste vuelve a iniciarse {#a-container-you-stopped-comes-back}

Esta es la situación con la que los operadores se encuentran primero y es fácil confundirla con
otra cosa. **Un servicio declarado que no está en ejecución se vuelve a iniciar
en un solo ciclo**; hasta 30 segundos después de haberlo detenido, `docker stop`
parece deshacerse. El daemon registra `Service not running — auto-restarting`.

Conviene saberlo antes de intentar reproducir una caída en la
infraestructura: `docker stop sample-dev-redis` solo dura hasta el siguiente
ciclo de reconciliación, en lugar de mantener el servicio caído. El `RestartCount` propio del contenedor
permanece en `0` —Docker no lo hizo— mientras que `StartedAt` cambia, que es como puedes
distinguirlo de una política de reinicio de Docker. Para mantener un servicio detenido, deténlo
mediante `omnitron infra down` (lo cual es una intención declarada, no una desviación que el
reconciliador corrija), o ejecuta un contenedor desechable que el daemon no gestione.

### Cuándo deja de intentarlo {#when-it-stops-trying}

Un reinicio fallido entra en retroceso exponencial: 30 segundos, duplicándose hasta un techo
de 15 minutos. La recuperación de un contenedor en ejecución **no saludable** utiliza el mismo retardo
y contabiliza cada intento de recreación, incluida una creación exitosa cuyo nuevo
contenedor aún no haya pasado a estar saludable. `starting`, un estado de salud desconocido y una
llamada de creación exitosa no establecen recuperación. Un contenedor en ejecución observado como `healthy`
(o que no declara sonda nativa), sin configuraciones requeridas fallidas, borra el retardo.
El retroceso permanece visible en el registro de diagnóstico del daemon.

La recuperación por estado no saludable requiere todo lo siguiente:

- Distintas sondas de Docker completadas y fallidas para el mismo ID de contenedor completo y
  `StartedAt`; volver a leer un resultado en caché no cuenta como otro fallo.
- Al menos 60 segundos desde la primera observación válida de esa encarnación no saludable,
  con un nuevo fallo en el plazo límite o después de este.
- Una última sonda con una antigüedad no mayor a 60 segundos, sin fecha en el futuro ni anterior al
  inicio actual del contenedor. La evidencia nativa faltante o inválida deja el
  contenedor en su lugar y registra por qué la recuperación está esperando.
- Un retardo de reintento vencido y una inspección nativa reciente inmediatamente antes de la
  eliminación. Un contenedor recuperado, reiniciado o reemplazado cancela esa decisión.

El estado propio `restarting` de Docker se deja a su política de reinicio nativa. La recuperación automática
de salud y el aprovisionamiento ordinario usan el mismo bloqueo de mutación por contenedor,
y ambos se drenan antes de traspasar la propiedad de monitorización. Solo puede eliminarse el
ID nativo exacto con etiquetas de asignación de Omnitron coincidentes. La salida del comando de sonda
se excluye de `healthCheck`; los metadatos contienen únicamente la hora de finalización
y el código de salida, de modo que la salida del comando no pueda filtrarse a través de este campo de diagnóstico.

El traspaso de backend conserva la evidencia de fallos nativos y los retardos de reintento. Importar una
instantánea más antigua inicia una nueva ventana de confirmación: los recuentos históricos de sondeo no pueden
demostrar fallos distintos. Una reversión a un backend anterior restaura la política de
recuperación de esa versión; no conserva las garantías de seguridad más recientes.

Para verificar las marcas de tiempo reales de las sondas de Docker y el periodo de gracia transcurrido, ejecuta
`node test/runtime/native-health-recovery.mjs dist` desde `apps/omnitron` después de
compilar. Utiliza una imagen `alpine:3.24` en caché en un contenedor desechable con
0.25 CPU, 32 MiB de memoria, sin red, puertos ni volúmenes. Observa el fallo y la
recuperación reales durante al menos 60 segundos y luego elimina únicamente su propio contenedor.

## Limpiador de endpoints fantasma {#phantom-endpoint-janitor}

Las aplicaciones que fallan o se eliminan dejan inyecciones de variables de entorno obsoletas
en el almacén de estado. El limpiador de elementos fantasma barre estos residuos:

- Endpoints referenciados únicamente por aplicaciones eliminadas → marcados como fantasma.
- Los endpoints fantasma más antiguos que la ventana de retención se eliminan
  del almacén de estado.
- Los contenedores Docker subyacentes no se eliminan a menos que se solicite
  explícitamente (el operador podría querer conservar los datos).

## Secretos en infraestructura {#secrets-in-infrastructure}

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
`{ secret: 'X' }` hace referencia a una clave en el almacén cifrado de secretos del daemon
(`omnitron secret set X ...`). Los secretos se resuelven
**en el momento de la inyección** — nunca se escriben en disco.

## Comprobaciones de salud por servicio {#health-checks-per-service}

Una comprobación de salud es un único par discriminado `{ type, target }`,
no un conjunto de bloques de sonda anidados:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Cuatro tipos de sonda: `http`, `tcp`, `command` y `jsonrpc` (el
último para daemons de blockchain). La compuerta de infraestructura los usa
para decidir cuándo liberar la compuerta de inicio para las aplicaciones dependientes.

## Integración con API gateway {#api-gateway-integration}

Cuando `gateway` está configurado (preajuste o personalizado), Omnitron
materializa una configuración de OpenResty a partir de su `configDir` más
mapas de upstream autogenerados. El archivo `gateway-generator.ts` se encarga de esto.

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

Esto significa que el proceso de su aplicación puede cambiar de puerto sin que la
configuración de nginx escrita por el operador cambie — el mapa de upstream generado
siempre apunta a la ubicación actual.

## Superficie CLI {#cli-surface}

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona toda la infraestructura |
| `omnitron infra down` | Detiene y elimina los contenedores independientes propios según sus ID de Docker observados. Sus volúmenes se conservan. El indicador heredado `--volumes` devuelve un error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario del host local o contenedores observados y configuración de la pila seleccionada |
| `omnitron infra logs [service] [-f] [-n N]` | Consulta los registros del contenedor |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre la shell de PostgreSQL de la pila local o ejecuta SQL una vez. El comando devuelve el estado de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre la shell de Redis de la pila local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--dry-run]` | Resuelve y ejecuta los scripts de migración de paquetes del espacio de trabajo en orden de dependencias. Use `--dry-run` para inspeccionar los paquetes. |
| `omnitron infra reset --yes` | Recrea los contenedores independientes propios y reutiliza sus volúmenes existentes. |

Cuando varias pilas tienen el mismo servicio en un mismo host, seleccione explícitamente la pila propietaria. La CLI busca coincidencias con las etiquetas de proyecto y pila y abre el contenedor inspeccionado por su ID. Si falta la base de datos de aplicación en el ámbito especificado, el comando finaliza con un error. Para una pila remota, abra una terminal en su nodo y ejecute el comando allí.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referencia completa: [CLI / Infraestructura](./cli.md#infrastructure).

## Modos de fallo {#failure-modes}

| Síntoma | Causa | Solución |
| ------- | ----- | -------- |
| La aplicación se queda atascada en "waiting for infrastructure" | Servicio crítico en estado no saludable o con tiempo de espera agotado | `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` informa una colisión de puertos | Dos pilas compitiendo por el mismo puerto | Use `portOffsets` en la configuración de la pila |
| El reconciliador sigue recreando un contenedor | La imagen cambió pero la caché está obsoleta | `docker pull` o `omnitron infra reset` |
| Variables de entorno fantasma en la aplicación | Declaración de servicio antigua no limpiada | El limpiador de variables fantasma lo gestiona automáticamente; vuelva a ejecutarlo tras la ventana de retención |
| La comprobación de estado pasa pero la aplicación no puede conectarse | Cortafuegos de red / discrepancia de red Docker | Verifique que el contenedor esté en la red correcta; revise `omnitron infra logs <service>` |

## Antipatrones {#anti-patterns}

- **Codificar de forma fija `DATABASE_URL` en el código de la aplicación.** Todo el propósito
  del subsistema es inyectarla. Lea `process.env.DATABASE_URL`.
- **Omitir `critical: true` en servicios esenciales.** Sin esto,
  la aplicación arranca antes de que la base de datos esté lista y falla
  abruptamente. El valor predeterminado es `true`; déjelo así.
- **Compartir una instancia de `redis` entre desarrollo y staging sin desplazamientos
  de base de datos.** Los espacios de claves colisionan. Use `portOffsets` y
  `redisDbOffset`.
- **Usar el reinicio del contenedor para limpiar una base de datos.** El reinicio conserva los volúmenes con nombre. Use el procedimiento de mantenimiento revisado propio de la base de datos para cambiar su contenido.
- **Incrustar secretos en plantillas de entorno como literales.** Use la
  plantilla `${secret:X}`; el daemon los descifra en el momento de la inyección.
- **Omitir el resolvedor para escribir Docker compose manualmente.**
  Las desviaciones respecto a `omnitron.config.ts` provocan un ciclo continuo de recreación en el reconciliador.

## Preparación antes del aprovisionamiento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` o **Pilas → Diagnosticar** antes
de iniciar un entorno. Esto es una observación, no una ejecución de prueba de los
hooks de aplicación. Resuelve el plan de infraestructura local usando el mismo
resolvedor que el aprovisionamiento, sin reservar puertos ni registrar un nuevo propietario.

Los requisitos de bases de datos y buckets inferidos automáticamente sobreviven a las anulaciones explícitas de puertos
o credenciales. Las declaraciones en conflicto para el mismo contenedor rechazan
el plan en lugar de elegir silenciosamente la especificación de la primera aplicación.
Un preajuste de servicio no válido hace que la resolución falle en lugar de recurrir a un plan
heredado diferente. Consulte [Informes de preparación de Console](./console.md#stacks) para ver la cobertura y
[Códigos de salida de la CLI](./cli.md#stack-management) para la automatización.

## Véase también {#see-also}

- [Configuración](./configuration.md) — donde reside `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referencia de servicios](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitectura](./architecture.md#infrastructure-subsystem) — dónde encaja esto
