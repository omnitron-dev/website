---
sidebar_position: 8
id: "es/omnitron/infrastructure"
slug: "/es/docs/omnitron/infrastructure"
title: "Infraestructura"
description: "Aprovisionamiento declarativo de Postgres / Redis / S3 / contenedores personalizados."
locale: "es"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Infraestructura {#infrastructure}

Omnitron trata la infraestructura como **dependencias declarativas de
tus aplicaciones**. Una aplicación declara lo que necesita (una base de datos Postgres,
una instancia de Redis, un demonio de blockchain personalizado, cualquier cosa). El
stack propietario aprovisiona los servicios faltantes, resuelve los parámetros de conexión y
los inyecta al iniciar la aplicación. Una asignación de nodo o un stack gestionado externamente usa
ajustes de conexión explícitos sin aprovisionar otra copia de esos servicios.

Usa el [espacio de trabajo de topología](./topology.md) para inspeccionar ubicaciones y enlaces.
La reparación entre nodos, la ubicación consciente de los recursos y la recuperación de datos siguen el
[diseño del plano de control](./resilient-control-plane.md); aprovisionar un contenedor por sí solo
no implementa esas garantías.

Verificado frente a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servicio orquestador
- `service-resolver.ts` — selecciona el proveedor adecuado por stack
- `container-runtime.ts` — proveedor de Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexiones bare-metal
- `config-normalizer.ts` — validación de esquema
- `host-ingress.service.ts` — ciclo de vida de entrada compartida del host
- `host-ingress-config.ts` — configuración de puerta de enlace del host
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

La capa de ecosistema indica «ejecutamos Postgres en el puerto 5432 con estas
bases de datos»; la capa de aplicación indica «necesito acceso a la base de datos `main`
con estas variables de entorno». El resolvedor conecta ambas capas
entre sí.

## Propiedad de la infraestructura {#infrastructure-ownership}

El descubrimiento de dependencias responde qué necesita una aplicación. No otorga a cada
nodo permiso para aprovisionar esa dependencia ni ejecutar sus migraciones. El campo
`infrastructureOwnership` de un stack declara esa responsabilidad:

| Modo | Responsabilidad |
| --- | --- |
| `stack` (predeterminado) | El stack combina los requisitos descubiertos con las declaraciones de infraestructura, aprovisiona los servicios y es propietario de sus migraciones |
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
las migraciones. La asignación generada conserva la configuración resuelta de la aplicación
y su enlace de origen explícito. Esto rige las etapas de aprovisionamiento y migración
de Omnitron; los hooks de inicio propios de la aplicación siguen obedeciendo la configuración propia de la aplicación
y deben respetar la misma política de propiedad.

Los modos no propietarios se aplican únicamente a las asignaciones locales de aplicaciones, no al stack
remoto/clúster del controlador. Rechazan las declaraciones de infraestructura a nivel de stack y
`serviceOverrides`, e ignoran los valores predeterminados del ecosistema pertenecientes a otros stacks;
proporciona las conexiones de la aplicación explícitamente. Un stack propietario
aún puede usar sobrescrituras externas por servicio cuando solo algunas dependencias
son externas. Los diagnósticos de propiedad distinguen estos casos de un demonio de Docker
no disponible. La disponibilidad externa sigue siendo **desconocida** hasta que la accesibilidad del endpoint,
las credenciales y el esquema se verifiquen mediante las comprobaciones adecuadas; omitir el aprovisionamiento
no es prueba de que una base de datos esté lista.

Una actualización de propiedad puede liberar monitores en proceso obsoletos cuando un stack pasa a ser
no propietario. No detiene ni elimina contenedores, no altera volúmenes ni ejecuta migraciones.
Una asignación heredada con `managedOrigin` pero sin modo de propiedad explícito falla
de forma segura hasta que se migre. Una configuración generada antigua sin enlazar no puede identificarse
a partir de su nombre; necesita un enlace de origen auditado y un tiempo de ejecución compatible. El nuevo
generador no corrige retroactivamente los nodos en ejecución.

Una detención de mantenimiento con `--keep-infrastructure` también conserva una política
de preservación duradera. El inicio con preservación revisado vuelve a comprobar los recursos nativos existentes
sin aprovisionar ni volver a ejecutar la configuración y las migraciones. Los inicios simples
y el inicio automático no pueden eludir esa política. Sigue la [revisión de inicio con preservación](./cli.md#restart-with-preserved-infrastructure)
al reanudar la versión retenida; elige la reconciliación revisada por separado
solo cuando esos cambios sean intencionales.

## La disponibilidad incluye la configuración obligatoria de servicios {#readiness-includes-required-service-setup}

Un contenedor en ejecución, una sonda de salud nativa exitosa y una configuración de servicio completada
son hechos independientes. Omnitron conserva los tres. Un preajuste con `postProvision` debe
finalizar con éxito antes de que la infraestructura esté lista. La creación de bases de datos PostgreSQL
y extensiones requeridas, y la creación de buckets de MinIO con el acceso anónimo
deshabilitado, son configuraciones obligatorias. El éxito parcial no permite que el stack informe
que está listo; el diagnóstico identifica la declaración fallida.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` para ver el estado de la configuración y el motivo. Console muestra la misma evidencia
en Contenedores e infraestructura del stack. La columna de salud de Docker sigue siendo el resultado de la sonda
nativa; puede decir `healthy` junto a una configuración fallida. `pending` significa que la configuración no
se ha completado, `ready` confirma la finalización para la generación de contenedor observada
y `failed` incluye su motivo. Una observación de configuración ausente **no está verificada**;
un demonio más antiguo o un listado únicamente nativo no puede demostrar que la configuración tuvo éxito. Cuando el
demonio local no está disponible, el comando `infra status` sin ámbito etiqueta los datos únicamente nativos.

Sin `--stack`, el inventario cubre esta máquina. Con `--stack example/dev`,
el controlador resuelve el proyecto y el stack públicos, y luego selecciona los contenedores locales
por sus etiquetas de propiedad registradas. Para un stack remoto o de clúster, la respuesta
proviene de sus nodos. Un nodo que informa cero servicios se identifica por separado
de uno que no informó su inventario. Una cobertura incompleta por nodo devuelve
un código de salida distinto de cero y conserva las filas de los nodos que respondieron. Si el controlador
no puede resolver el stack solicitado, el comando informa del fallo.

La configuración fallida se reintenta con retroceso acotado mientras la salud nativa lo permita. Esto
no reinicia un contenedor por lo demás saludable. Una nueva identidad de contenedor, hora de reinicio
o declaraciones de configuración modificadas invalidan la confirmación anterior. El traspaso del backend
conserva las observaciones; el sondeo nativo no puede borrar una configuración fallida. Un
backend más antiguo no aplica estos nuevos diagnósticos de configuración tras una reversión.

Los hooks de preajustes personalizados deben ser idempotentes y lanzar un error ante cualquier fallo en un paso obligatorio.
Las extensiones de PostgreSQL deben existir en la imagen seleccionada. Los reintentos de configuración de MinIO restauran
`anonymous=none` incluso para un bucket creado por una configuración más antigua. Los errores de configuración
usan diagnósticos de Titan y redactan las credenciales de servicio conocidas antes de limitar el texto.
Un resultado de disponibilidad de infraestructura no certifica las migraciones de esquema de la aplicación,
los servicios externos ni la salud integral de la aplicación; esos tienen comprobaciones separadas.

La comprobación de regresión nativa `node test/runtime/preset-readiness.mjs dist` (desde
`apps/omnitron` después de compilar) requiere imágenes de preajuste de PostgreSQL y MinIO en caché.
Crea únicamente contenedores privados sin red ni puertos publicados, con CPU/memoria acotadas
y datos respaldados en memoria, y elimina exactamente esos contenedores después.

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

- **Abreviatura de preajuste** — `{ preset: 'postgres', config?: {...} }`. El
  registro de preajustes se expande a un `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` directo para
  servicios personalizados.

### Preajustes integrados {#built-in-presets}

| Preajuste | Tipo | Puertos predeterminados | Notas |
| --------- | ---- | ----------------------- | ----- |
| `postgres` | base de datos | `5432` | Extensiones, bases de datos y versión configurables |
| `redis` | caché | `6379` | Política maxmemory configurable |
| `minio` | almacenamiento | `9000` (API), `9001` (consola) | Buckets, cuota, público/privado |
| `openresty` | puerta de enlace | `8080` | Monta `configDir`, Lua recargable en caliente |
| `tor` | demonio | configurable | Soporte para servicios ocultos |

Los preajustes están versionados: subir la versión de omnitron puede cambiar
los valores predeterminados de los preajustes, pero cada proyecto fija su propia configuración de ecosistema.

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

Todavía funciona por compatibilidad hacia atrás, pero el mapa unificado
`services: { ... }` es la forma canónica en adelante.

## Capa de aplicación — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

En el `config/default.json` de cada aplicación:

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
| `"database": { "dialect": "mysql" }` | Sugerencia de dialecto (la arquitectura de preajustes admite alternativas; hoy solo `postgres` viene integrado) |
| `"redis": true` | Asigna automáticamente un índice de BD de Redis en el contenedor Redis compartido; inyecta `REDIS_URL` |
| `"s3": true` | Bucket predeterminado en el MinIO compartido (compilado a partir del Dockerfile de MinIO incluido, salvo que se fije mediante `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nombre y cuota |

`database.dedicated` y `redis.dedicated` existen en la interfaz de TypeScript para compatibilidad futura, pero el resolvedor **no los lee** — cada aplicación en un stack comparte un contenedor de PostgreSQL (bases de datos separadas) y un contenedor de Redis (índices de BD separados). Usa un stack separado o un host `serviceOverrides.external` explícito cuando una aplicación requiera un servidor aislado.

### Infraestructura personalizada {#custom-infrastructure}

Para aplicaciones que necesitan infraestructura más allá de los preajustes, declara un
`IServiceRequirement` completo bajo `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — el formato universal {#iservicerequirement--the-universal-shape}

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

| Plantilla | Resuelve a |
| --------- | ---------- |
| `${host}` | Nombre de host / IP resuelto por el aprovisionador |
| `${port:<name>}` | Puerto resuelto para el puerto nombrado |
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

`networkMode` permite que una sola declaración aprovisione de forma diferente según el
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
de la aplicación hasta que cada servicio con `critical: true` esté saludable. Los servicios
no críticos se gestionan de forma best-effort.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — deshabilita el aprovisionamiento y apunta a un
  servidor existente.
- `docker: { ... }` — sobrescribe la configuración de Docker.
- `bareMetal: { ... }` — sobrescribe la configuración bare-metal.
- `startupTimeout?: number` — sobrescribe el plazo límite de disponibilidad al inicio (ms).
- `disabled: true` — omite este servicio por completo para este stack.

Las sobrescrituras también pueden tener ámbito por aplicación usando claves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Proveedor Docker {#docker-provider}

Docker es el valor predeterminado para los stacks `dev` / `test`. El proveedor:

1. Descarga la imagen (si no está disponible localmente).
2. Crea la red de contenedores si falta.
3. Inicia el contenedor con los puertos, volúmenes y variables de entorno declarados.
4. Consulta periódicamente el healthcheck de Docker hasta que esté saludable (o hasta `startupTimeout`).
5. Informa `ContainerState` al resolvedor.

El ciclo de vida de los contenedores se reconcilia: el proveedor
verifica periódicamente que los servicios declarados coincidan con los contenedores
en ejecución. Los contenedores con desviaciones se reinician; los huérfanos se eliminan.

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

Nótese que `volumes` es un **mapa** (`name → path | spec`), no un arreglo,
y las variables de entorno del contenedor usan `environment` (no `env`). No existe ningún
campo `privileged` / `capabilities`.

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

Los tamaños de memoria utilizan las unidades binarias de Docker. Un límite o reserva
de RAM positivo debe ser de al menos 6 MiB; una reserva no puede superar un límite estricto distinto de cero. La
reserva es un objetivo flexible, no un tope estricto. Un valor cero en memoria o CPU elimina ese
límite; no configura swap. Los valores de CPU deben ser finitos, no negativos y
exactamente representables en nano-CPU. Un tamaño de memoria compartida igual a cero selecciona el valor
predeterminado de Docker. Cuando está presente, `docker.shmSize` de nivel superior sobrescribe
`docker.resources.shmSize`.

La validación se ejecuta antes de crear redes, volúmenes o contenedores. Tras la creación,
Omnitron comprueba la configuración real `HostConfig` de Docker, incluidas las anulaciones de cuota de CPU;
una etiqueta de especificación deseada por sí sola no prueba que los límites se estén aplicando. Esta misma
observación participa en la reconciliación de infraestructura y en la adopción del traspaso.

**Despliegues existentes:** versiones anteriores podían conservar declaraciones de recursos
sin pasarlas a Docker. Ahora la reconciliación informa que esos contenedores
requieren recreación, incluidos los servicios con estado. Inspeccione el plan, los
volúmenes con nombre, las fijaciones de imagen y los límites reales antes de una ventana de mantenimiento. Un
traspaso de backend debe rechazar la infraestructura que no coincida en lugar de aceptarla silenciosamente;
se esperan ID de contenedor de reemplazo cuando se requiere recreación. Los
volúmenes con nombre existentes se reutilizan, pero el reemplazo del contenedor interrumpe el servicio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Los volúmenes con nombre se crean bajo demanda y sobreviven a los reinicios
de contenedores. Los montajes bind leen literalmente desde las rutas del host.

## Proveedor bare-metal {#bare-metal-provider}

Para stacks `prod` (o donde no desee usar Docker), declare
indicaciones de aprovisionamiento bare-metal. Estas indican a Omnitron cómo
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

Para un host externo que no administre, prefiera un
`serviceOverride` de stack con `external: { host, ports }` (véase más abajo):
esto desactiva el aprovisionamiento y simplemente conecta el enlace.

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

Aquí no hay capa de descubrimiento de servicios (ningún proveedor `consul` / `k8s`):
la configuración bare-metal describe la instalación y la disposición en disco.
Los endpoints externos activos se conectan mediante `serviceOverrides.external`.

### Seguimiento de paquetes del host {#tracking-host-packages}

Declare las dependencias del host bajo la variante bare-metal que las consume. Por ejemplo, un servicio que utiliza un proxy Tor del sistema puede seguir la versión estable correspondiente a la distribución del host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

El repositorio HTTPS opcional selecciona su canal binario `<VERSION_CODENAME>/main`. Configúrelo en el nodo con una clave `Signed-By` con ámbito restringido. Sin un repositorio, la política APT del host selecciona el candidato. Una dependencia de systemd como `Requires=tor@default.service` ordena los servicios y no impone ninguna restricción de versión de paquete.

`omnitron infra inspect <project>/<stack>` lee los índices locales e informa las versiones instaladas y candidatas, las retenciones de paquetes y las discrepancias de origen. Los administradores pueden consultar la misma evidencia en **Stacks → Diagnose → Inspect hosts** en Console. El aprovisionamiento del stack actualiza las listas de paquetes en un directorio de estado APT privado sin privilegios `0700` antes de resolver versiones. La vista previa enumera cualquier nueva dependencia transitiva. El aprovisionamiento vuelve a comprobar la selección y rechaza eliminaciones, degradaciones de versión, cambios en otros paquetes instalados o un conjunto de dependencias modificado. Los scripts de mantenedor del paquete pueden reiniciar servicios, así que revise una actualización en vivo dentro de una ventana de mantenimiento. Las comprobaciones de paquetes se ejecutan durante la inspección y el aprovisionamiento. Configure un mantenimiento programado de parches en el host cuando necesite actualizaciones entre despliegues.

Para servicios bare-metal distribuidos como archivos comprimidos verificados en lugar de paquetes de distribución, declare `binaryRelease` (`name`, `version`, `executables` y `archives[arch]` por arquitectura con `url`, `sha256` y `directory` opcional). El aprovisionamiento verifica el resumen criptográfico del archivo y extrae los ejecutables en `/opt/omnitron/binaries/<name>/<version>` utilizando el verificador Python 3.9+ del host.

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

`omnitron infra status` / `omnitron infra ps` imprimen esta información.

La salud corresponde a una sonda actual de Docker únicamente mientras el contenedor está en estado `running`. Un contenedor detenido,
pausado o reiniciándose informa su estado de ciclo de vida y `health: none`;
la sonda guardada por Docker de su ejecución anterior no se reutiliza como veredicto actual.
`startedAt` y `healthCheck` (`{ completedAt, exitCode }`) se completan en
`IStackInfraStatus['services'][name]` solo cuando el contenedor está en `running`,
`exitCode` es un entero seguro y la comparación con precisión de nanosegundos confirma
`completedAt >= startedAt`: las sondas de una encarnación anterior del contenedor se
descartan incluso dentro del mismo milisegundo. `healthCheck` es metadato de diagnóstico
de la última sonda nativa completada (distinta del estado agregado `health`, y puede
repetirse entre consultas mientras no se haya completado ninguna sonda más reciente). La admisión de preservación
y `doctor` (`infra.health-probe`) exigen sondas nativas recientes:
la cadena agregada `healthy` de Docker ya no es suficiente si la última sonda completada
para el par actual `(containerId, startedAt)` falta, está obsoleta (más antigua de
60 segundos de forma predeterminada o `interval + timeout`) o falló (`exitCode !== 0` o
`failingStreak > 0`); la comprobación previa de preservación informa `probe-pending` cuando una sonda obsoleta
o fallida corresponde a una generación de contenedor sin cambios que por lo demás está saludable
(lo que permite que la aceptación posterior al inicio espere dentro de su plazo de observación) y
bloquea con `probe-unverified` cuando no se puede establecer evidencia de la sonda.
Los fallos de salida, las finalizaciones por OOM y sus motivos siguen disponibles en `error`. Esta misma
lectura alimenta la CLI, Console (**Not ready**) y la topología.

Tras un reinicio local del demonio de Docker, los contenedores retenidos con política `always`/`unless-stopped`
que salieron con código `255` se recuperan automáticamente cuando un contenedor hermano se reinició
en un plazo de dos minutos, y una puerta de enlace de checkout recargada verifica sus árboles montados
y bytes Lua frente a los workers de reemplazo (use `omnitron stack revalidate --checkout-restart`
o `xec update revalidate` para enlazar backends anteriores).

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

Tras volver a leer la configuración de un proyecto, iniciar su stack detenido o
con fallos resuelve nuevamente la declaración de infraestructura actual. El gestor
local y el nodo receptor aplican este plan a través de la misma ruta de
aprovisionamiento. Se reutiliza un observador existente; su primera declaración no
es una caché permanente. Iniciar un stack que ya está en ejecución sigue siendo
idempotente y no despliega cambios de configuración.

Una imagen, entorno, montaje, comando o comprobación de estado nativa modificada
pasa por la reconciliación normal de especificaciones. Solo se recrean los
contenedores afectados; los servicios sin cambios conservan sus identidades nativas.
Los volúmenes con nombre permanecen en su lugar. Cambiar la configuración de la base
de datos o del bucket invalida su resultado de disponibilidad anterior incluso si
la especificación del contenedor no ha cambiado, y la configuración requerida debe
completarse correctamente de nuevo. El reemplazo del contenedor puede interrumpir el
servicio afectado: planifica esa interrupción y verifica la compatibilidad de datos
y esquemas antes de aplicar una declaración modificada.

El candidato completo se resuelve antes de reemplazar la definición anterior. Los
barridos de estado anteriores, la reconciliación nativa y la limpieza de endpoints se
drenan primero. El aprovisionamiento concurrente, la detención, la actualización de
propiedad o el traspaso del backend no pueden confirmar silenciosamente una operación
en conflicto para el mismo stack. Un reintento fallido conserva el observador y el
estado deseado aceptado para su diagnóstico y reintento. Una resolución no válida deja
intacta la definición anterior.

Eliminar una declaración libera su observador; **no** elimina ese contenedor ni sus
datos. La eliminación explícita sigue requiriendo la ruta habitual de detención
revisada para los recursos que pertenecen al stack. La actualización de propiedad solo
para monitorización también permanece separada: no puede cambiar la especificación de
un contenedor retenido.

Ejecuta `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
desde `apps/omnitron` después de compilar para probar la reconfiguración nativa, el
reintento idempotente y la detención/inicio revisados con un centinela de volumen
retenido. El fixture utiliza dos contenedores aislados a partir de `alpine:3.24` en
caché, no publica puertos y elimina únicamente sus propios contenedores y el volumen
temporal tras la verificación.

### Un contenedor que detuviste vuelve a aparecer {#a-container-you-stopped-comes-back}

Esta es la situación con la que los operadores se encuentran primero y es fácil
confundirla con otra cosa. **Un servicio declarado que no está en ejecución vuelve a
iniciarse en un ciclo** — hasta 30 segundos después de haberlo detenido, `docker stop`
parece haberse revertido. El daemon registra `Service not running — auto-restarting`.

Conviene saberlo antes de intentar reproducir una interrupción contra la
infraestructura: `docker stop sample-dev-redis` dura solo hasta el siguiente ciclo de
reconciliación, en lugar de mantener el servicio caído. El propio `RestartCount` del
contenedor permanece en `0` — Docker no lo hizo — mientras que `StartedAt` cambia,
que es cómo se distingue esto de una política de reinicio de Docker. Para mantener
un servicio detenido, deténlo mediante `omnitron infra down` (que es una intención
declarada, no una desviación que el reconciliador corrija), o ejecuta un contenedor
desechable que el daemon no gestione.

### Cuándo deja de intentarlo {#when-it-stops-trying}

Un reinicio fallido entra en retroceso exponencial: 30 segundos, duplicándose hasta un
límite máximo de 15 minutos. La recuperación de un contenedor en ejecución **no
saludable** utiliza el mismo retardo y cuenta cada intento de recreación, incluida
una creación exitosa cuyo nuevo contenedor aún no ha pasado a estar saludable.
`starting`, un estado de salud desconocido y una llamada `create` exitosa no
establecen la recuperación. Un contenedor en ejecución observado como `healthy` (o que
no declara ninguna sonda nativa), sin configuraciones requeridas fallidas, borra el
retardo. El retroceso permanece visible en el registro de diagnóstico del daemon.

La recuperación de un estado no saludable requiere todo lo siguiente:

- Sondas de Docker distintas, completadas y fallidas para el mismo ID de contenedor
  completo y `StartedAt`; volver a leer un resultado en caché no cuenta como otro
  fallo.
- Al menos 60 segundos desde la primera observación válida de esa encarnación no
  saludable, con un nuevo fallo en el plazo límite o después de este.
- Una última sonda con una antigüedad no mayor a 60 segundos, sin fecha en el futuro
  ni anterior al inicio actual del contenedor. La evidencia nativa faltante o no
  válida deja el contenedor en su lugar y registra por qué la recuperación está
  esperando.
- Un retardo de reintento expirado y una inspección nativa reciente inmediatamente
  antes de la eliminación. Un contenedor recuperado, reiniciado o reemplazado cancela
  esa decisión.

El estado propio `restarting` de Docker se deja a su política de reinicio nativa. La
recuperación automática de salud y el aprovisionamiento ordinario utilizan el mismo
bloqueo de mutación por contenedor, y ambos se drenan antes de traspasar la propiedad
de monitorización. Solo puede eliminarse el ID nativo exacto con etiquetas de
asignación de Omnitron coincidentes. La salida del comando de la sonda se excluye de
`healthCheck`; los metadatos contienen solo la hora de finalización y el código de
salida, por lo que la salida del comando no puede filtrarse a través de este campo de
diagnóstico.

El traspaso del backend conserva la evidencia nativa de fallos y los retardos de
reintento. Importar una instantánea más antigua inicia una nueva ventana de
confirmación: los recuentos históricos de sondeos no pueden demostrar fallos distintos.
Una reversión a un backend anterior restaura la política de recuperación de esa
versión; no conserva las garantías de seguridad más recientes.

Para verificar las marcas de tiempo reales de las sondas de Docker y el tiempo de
gracia transcurrido, ejecuta `node test/runtime/native-health-recovery.mjs dist` desde
`apps/omnitron` después de compilar. Utiliza una imagen `alpine:3.24` en caché en un
contenedor desechable con 0.25 CPU, 32 MiB de memoria, sin red, puertos ni volúmenes.
Observa el fallo real y la recuperación durante al menos 60 segundos, y luego elimina
únicamente su propio contenedor.

## Limpiador de endpoints fantasma {#phantom-endpoint-janitor}

Las aplicaciones que fallan o se eliminan dejan inyecciones de entorno obsoletas en
el almacén de estado. El limpiador fantasma barre estos elementos:

- Los endpoints referenciados únicamente por aplicaciones eliminadas → se marcan como
  fantasma.
- Los endpoints fantasma más antiguos que la ventana de retención se eliminan del
  almacén de estado.
- Los contenedores de Docker subyacentes no se eliminan a menos que se solicite
  explícitamente (el operador podría querer conservar los datos).

## Secretos en la infraestructura {#secrets-in-infrastructure}

Declarados mediante `secrets` por servicio:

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

La cadena anterior a `:` es el nombre lógico usado en las plantillas;
`{ secret: 'X' }` hace referencia a una clave en el almacén cifrado de secretos del
daemon (`omnitron secret set X ...`). Los secretos se resuelven **en el momento de la
inyección** — nunca se escriben en disco.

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
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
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

Cuatro tipos de sonda — `http`, `tcp`, `command` y `jsonrpc` (para daemons JSON-RPC
2.0 y nodos RPC). La puerta de infraestructura los utiliza para decidir cuándo liberar
la puerta de inicio para las aplicaciones dependientes.

### Sondas JSON-RPC acotadas y cuentas privadas de sonda {#bounded-jsonrpc-probes}

Las comprobaciones de estado JSON-RPC conservan su comando `CMD-SHELL` existente y su
`containerSpecHash` a menos que optes por `boundedProbe: true` (un `docker.healthCheck`
explícito siempre tiene prioridad). Alternar `boundedProbe` cambia la comprobación de
estado inmutable de Docker y requiere el reemplazo revisado del contenedor en ambas
direcciones (`--infrastructure preserve` rechaza discrepancias de especificación):

- **Tiempos de espera presupuestados y flags seguros de `curl`:** Requiere un
  `timeout >= 2ms` externo de Docker (por defecto `'10s'`). Omnitron asigna el tiempo
  total de transferencia al 80% del timeout de Docker y el tiempo de espera de
  conexión a la mitad de eso hasta `2s` (mín. `1ms`; p. ej., `10s` → `2s` de
  conexión, `8s` `--max-time`) y ejecuta `curl -q -sf --globoff --noproxy '*'`
  (deshabilitando `.curlrc`, proxies y expansión de URL). Sin `requireResult`,
  reemplaza el shell externo con `exec curl ... --output /dev/null`.
- **Validación estricta de JSON-RPC 2.0 (`requireResult: true`):** Requiere
  `boundedProbe: true`, `curl` 8.4+ y `jq` dentro del contenedor. Limita el tamaño de
  la respuesta con `--max-filesize 65536` (64 KiB) y verifica que el código de salida
  de curl sea `0`, HTTP `200`, y un único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, sin campo `error`, `has("result")`, `.result != null` — `false` y
  `0` son válidos — y números finitos). Si falta `jq`, la sonda falla; el cuerpo y los
  errores de análisis se descartan para que la salida de la sonda no pueda filtrarse.
- **Perfil estricto de streaming (`resultProfile: 'strict-v1'`):** Endurecimiento
  opcional que requiere `boundedProbe: true`, `requireResult: true`, un
  `timeout >= 1s` externo de Docker, `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+
  (`--stream`), `timeout` de GNU coreutils (señalización por grupo de procesos sin
  `--foreground`) y un `init` de contenedor que recoja los procesos descendientes
  finalizados. `curl` recibe el 70% del timeout de Docker (`--max-filesize 65536`),
  un watchdog independiente `LC_ALL=C timeout --signal=KILL` al 80% termina todo el
  grupo de procesos (incluido un parser `jq` bloqueado), y `jq -ne --stream` rechaza
  campos duplicados en la envoltura de nivel superior (incluidas escrituras escapadas y
  valores de objeto disjuntos), profundidad de anidamiento `> 64`, y números no
  finitos o NaN antes de que `jq` pueda colapsarlos. Omitir `resultProfile` conserva
  byte a byte los comandos generados existentes.
- **Credenciales de sonda aprovisionadas desde bóveda (`probeNetrcFile` / `probeNetrcAuth`):**
  Aprovisiona o rota credenciales con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que escribe `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` en un
  directorio `0700`). Monta el **directorio padre** en modo de solo lectura
  (`readonly: true`, nunca un montaje directo de archivo, que fija el inodo anterior
  entre rotaciones atómicas) en `docker.volumes`, luego establece
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, y omite `auth` en línea.
  Los daemons autenticados por cookies requieren un `command` personalizado o
  `docker.healthCheck`.

## Integración de gateway de API {#api-gateway-integration}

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
`GATEWAY_UPSTREAM_TRANSPORT=unix` al enrutar hacia sockets de dominio Unix locales;
Omnitron solo abre reglas condicionales de firewall TCP en el host cuando los
upstreams TCP lo requieren.

## Ingreso público propiedad del host {#host-owned-public-ingress}

En hosts Linux de producción multiinquilino, `OmnitronInfra` es propietario de un único
contenedor público de OpenResty, independiente de los stacks de aplicaciones y de los reinicios del daemon.
Lleva etiquetas dedicadas `omnitron.host-ingress.*` y omite deliberadamente
`omnitron.managed` y las etiquetas de proyecto y stack para que el desmontaje de stacks y un
`infra down` ordinario nunca lo seleccionen. El estado y las instantáneas privadas e inmutables de certificados
residen en `~/.omnitron/host-ingress` (realice copias de seguridad con permisos restrictivos);
la publicación utiliza `--pull never` contra una imagen fijada mediante un digest `@sha256:...`,
un bloqueo `flock` de Linux y límites acotados de contenedor (`1` worker, `1` CPU,
`256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure el host una sola vez (los ajustes son inmutables tras la configuración; el
listener de control se enlaza únicamente a `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` y `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
o `{ "mode": "direct", "trustedCidrs": [] }`). Los hosts HTTP desconocidos y los
SNI TLS desconocidos son rechazados.

Las aplicaciones publican rutas mediante generaciones compare-and-swap indexadas por la
tupla completa de propietario `(project, stack, app)` (`expectedGeneration: null` solo en
la primera publicación; los upstreams están restringidos a los literales `127.0.0.1` o
`::1`; `maxBodyBytes` tiene como valor predeterminado `16 MiB` con límites de `1–128 MiB`):

| Comando | Efecto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Estado de solo lectura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Comprobación de admisión de solo lectura (propiedad, puertos reservados, esquema, coincidencia de SAN/clave del certificado; informa `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Preparación inmutable + `nginx -t` real sin mutar `current` (`nativeConfigValidated: true`, devuelve `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicación atómica mediante enlace simbólico + confirmación de generación por loopback (admite `preparedOwnerRevision` y `takeover` heredado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Elimina un propietario `(project, stack, app)` manteniendo intactos a los demás inquilinos |
| `omnitron --json infra ingress restore <manifest>` | Revierte un propietario a `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sin afectar a otros inquilinos |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Revierte la transferencia inicial de origen heredado de secuencia 1 antes de que se incorpore un segundo inquilino |
| `omnitron --json infra ingress recover` | Completa o revierte un diario de publicación o takeover interrumpido tras un fallo inesperado |

Para poner un inquilino en mantenimiento durante un despliegue sin perturbar
a los demás inquilinos, conserve sus dominios, TLS y `reservedPorts` y reemplace sus
ubicaciones con `[{ "path": "/", "deny": 503 }]` (devuelve `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Para la migración inicial desde un origen en red del host
propiedad de la aplicación, proporcione un descriptor `takeover` (`containerId`, `containerName`,
`expectedLabels` y una sonda DER de hoja fijada `certificateSha256`) en la primera
ejecución de `validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastrea
al predecesor verificado bajo `retainedIngress`. Ahora, un `stack stop` completo puede
finalizar la eliminación del proyecto original una vez retiradas sus rutas,
verificando la generación de servicio posterior, el proxy de host activo y la identidad
del predecesor retirado mientras bloquea la recreación automática durante una detención
incompleta. Consulte [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Raíces de almacenamiento y reservas por lotes {#storage-roots-and-batch-reservations}

Los trabajos de larga duración que hacen crecer volúmenes locales o almacenamiento de objetos MinIO pueden coordinar la capacidad mediante reservas en SQLite propiedad del controlador en lugar de competir por el espacio libre en disco. Guarde las identidades de sistema de archivos locales de la instancia (`device` + `inode`) para imágenes de VM, almacenamiento de respaldo y directorios scratch con
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(los valores iniciales pueden establecerse mediante `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` y `OMNITRON_STORAGE_SCRATCH_ROOT`, persistidos
bajo `SavedDaemonConfig.storageRoots` y nunca expuestos en los ajustes RPC del demonio).
En un demonio maestro administrado con raíces de almacenamiento virtuales configuradas, estas mismas
raíces también activan la [protección de reserva de métricas del controlador](./observability.md#metric-persistence-and-confirmation).

Tres subrutas públicas exponen los asistentes compartidos de admisión, presupuesto y vinculación de workers de confianza:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, además de los tipos
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — reserva el
  crecimiento pico entre dispositivos compartidos, límites por punto de montaje y raíces de VM/respaldo/scratch
  (contabilizando un crecimiento de `2x` en `minio-data`), envía cada lote frente a
  una observación reciente (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) y conserva los tickets pendientes entre
  reinicios del controlador. Pase `observedSettlement: true` en `StorageBatch` para
  exigir igualdad exacta del ticket en `submitStorage`/`settleStorage` y una observación reciente
  posterior a la escritura (`settleStorage({ ticket, outcome, snapshot })`)
  que coincida con el propietario y la topología actuales antes de liberar capacidad (si un controlador
  heredado omite `observedSettlement: true` en la concesión devuelta,
  `runStorageBatch` cancela la reserva no enviada y devuelve
  `{ state: 'reconcile', batch }` en lugar de recurrir a una escritura
  desprotegida). Los lotes versionados envían `jobVersion` y `withdrawalDigest` de 64 caracteres hexadecimales en
  `reserveStorage` (requiriendo `snapshot.readyDecline === true` cuando
  `withdrawalDigest` está establecido) y verifican `outstandingVersionDigest`,
  `withdrawalDigest` y `outstandingTopology` mediante `storageStatus` después tanto de
  `reserveStorage` como de `submitStorage` antes de reclamar/ejecutar o liquidar;
  cuando `withdrawalDigest` está establecido, los rechazos de capacidad (`paused_capacity` incluidos
  `insufficient` / `expired`), la ausencia de `observedSettlement: true` en la
  concesión devuelta o la expiración del ticket previa al envío retienen la reserva y
  devuelven `{ state: 'reconcile', batch }` hasta que `declineReady` verifica
  la retirada y avanza la revisión.
  Antes de preparar el reinicio del entorno de ejecución, la retención de rollback o el traspaso del backend,
  `OmnitronDaemon` llama a `StorageAdmission.assertDrained()` y rechaza el traspaso
  mientras quede cualquier retención de almacenamiento sin liquidar. Tras una respuesta perdida, concilie mediante
  `OmnitronInfra.storageStatus` antes de volver a liquidar o enviar.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcula la
  reserva por sistema de archivos (1/64 de la capacidad acotado entre 1 y 8 GiB) y el margen
  de escritura de MinIO (mínimo de 1% más 1 GiB para partes de tamaño desconocido o `2x` para partes de tamaño conocido),
  y expone `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`)
  emitido por `omnitron --json backend install` cuando las comprobaciones de reserva rechazan antes de
  crear una copia. **Containers → Check space** en Console y
  `omnitron doctor --volumes-only` leen estos mismos márgenes.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — inicia un
  **nuevo** `BootstrapProcess` instalado dedicado de instancia única dentro del
  proceso propietario de confianza y vincula un único `StorageExecutor` de reclamo único a la
  instancia de Titan instalada sin unirse a un worker existente ni descubrir
  ejecutores desde exportaciones de worker o configuración. Valida un objeto estricto de opciones
  de 9 claves (`bootstrapPath` como el punto de entrada activo original, `processName`,
  `definitionName` opcional cuando un alias de lanzamiento difiere de `defineSystem().name`,
  constructor exacto de `root`, `InstalledRuntimeContext` verificado en vivo con
  `entry.mode === 'bootstrap'`, `executor` de reclamo único, `approval` no nulo,
  `recoveryId` opcional y una comprobación de actividad/concesión `current()` invocada en cada
  límite de arranque). Rechaza standby, `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, grupos multiinstancia o la ausencia de un
  hook `afterCreate`. Ejecuta `executor.prepareAttachment(app, root, approval,
  recoveryId)` antes de `afterCreate(app, ModuleClass)`, invoca siempre `cancel()`
  en `finally` y espera `attached` cuando `{ staged: true }`, mantiene abierto el ejecutor
  únicamente cuando se confirma `attached === true` y garantiza un desmontaje idempotente
  con cierre único ante rechazo, fallo o `shutdown()`.

### Trabajos de almacenamiento de confianza y diario local acotado {#trusted-storage-jobs}

Para planificadores de confianza que deben sobrevivir a caídas de workers sin ejecutar dos veces
ni liberar prematuramente la capacidad reservada, combine `openStorageJournal` con
`bindStorageJob` (véase
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **Fijación de políticas (`StorageJobPolicy`) y verificación previa de cobertura (`doctor --storage-job`)**:
  fija `project`, `stack`, `job`, `expectedOwner`, hasta `32` destinos únicos
  `(service, role)` (`role` en `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` de 64 caracteres hexadecimales, `startedAt`, `mount` absoluto,
  `maxBytes` positivo) y `maxScratchBytes` opcional. Cualquier fijación `'postgres-data'` requiere
  una fijación correspondiente `'postgres-wal'` para el mismo `service` (y viceversa). Ejecute
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, propiedad del
  invocador, sin enlaces ni permisos de escritura para grupo/otros; mutuamente excluyente con
  `--compare-volumes`) para verificar la cobertura de la política frente a una llamada a
  `OmnitronInfra.observeStorage()` sin reservar espacio ni enviar escrituras
  (`data.jobCoverage` con ordinales de destino basados en 1, `'scratch'`,
  `writeVerified: false` y el hallazgo `infra.storage-job` si la cobertura es incompleta).
- **Invariantes del entorno de ejecución y del sistema de archivos (`openStorageJournal`)**: carga
  `node:sqlite` de forma diferida y requiere **POSIX + `node:sqlite` con
  `enableDefensive` y `StatementSync.prototype.iterate`** (línea base probada:
  **Node.js 24.13.0**). La ruta del diario debe ser una ruta canónica sin enlaces simbólicos
  dentro de un directorio `0700` propiedad de `process.getuid()`, con un archivo de enlace único `0600`
  (se recomienda `umask 077`) y una `integrityKey` estable de 32 bytes
  almacenada fuera de SQLite (puesta a cero en `close()`). Pase
  `create: true` **una sola vez** durante el aprovisionamiento y omítalo en arranques ordinarios.
  Todos los metadatos y registros por ranura tienen relleno de ancho fijo y están sellados con HMAC-SHA256
  de modo que las actualizaciones terminales nunca hagan crecer la base de datos al límite de capacidad y no aparezcan en disco
  identificadores de negocio, propietarios, puntos de montaje ni hashes en texto plano.
- **Capacidad acotada (`StorageJournalFullError`)**: `maxEntries` tiene un valor predeterminado de
  `1024` ID de ciclo de vida completo (incluidas entradas liquidadas y revertidas).
  `store.capacity()` informa `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — con `maxEntries = 1024`,
  `maxDatabaseBytes` es `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` es `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) y
  `quotaBytes` es `25.75 MiB`. Agotar el presupuesto de ID o la cuota del sistema de archivos
  lanza `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Ejecución, retirada y recuperación vallada**: llame a `store.approve(approval)`
  únicamente para una operación autorizada no vista previamente, persista el
  `StorageJobKey` devuelto y ejecute `jobs.run(key.id)`. `run(id)` utiliza
  `observedSettlement: true`, verifica el propietario actual, la versión del trabajo persistida,
  la prueba de retirada y la topología de almacenamiento antes de la ejecución, y devuelve
  `{ state: 'reconcile', batch }` ante cualquier resultado incierto. Tras un reinicio,
  vuelva a abrir el diario sin `create: true`, verifique
  `store.matchesApproval(reconstructed, savedKey)` y llame a
  `jobs.reconcile(savedKey.id)` — `reconcile` nunca reserva, envía ni
  ejecuta trabajo nuevo y nunca llama a `approve()`.
  - **`StorageApproval.evidence` y consulta de solo lectura de obligaciones/reclamos**: adjunte
    `evidence: { proofSha256, review }` opcional (ambos SHA-256 hexadecimales en minúsculas de 64 caracteres)
    para vincular las aprobaciones al esquema `'storage-job/2'` (`+192` bytes reservados de ranura,
    requeridos literalmente en `matchesApproval`; las aprobaciones heredadas siguen siendo
    `'storage-job/1'`). Utilice `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) para inspeccionar un `StorageObligation`
    evidenciado sin resolver (incluidas reservas expiradas pero pendientes) sin
    emitir, reclamar, enviar ni liquidar, y `store.readClaim(key,
    approval)` para obtener una instantánea local `{ deadlineMs, dispatched }` incluso después de que el
    propietario cierre el ticket (la expiración nunca borra un reclamo, y ninguno de los dos valores
    demuestra la confirmación de la aplicación).
  - **`store.declineReady(options: StorageDeclineOptions)`**: realiza la transición atómica
    de una entrada `'ready'` no reclamada a `'withdrawn'` (`StorageJobEntry['state']`),
    envía `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`,
    y devuelve `true` solo después de confirmar que el controlador registró `declined`
    en `revision + 1` sin recibo de aplicación (`StorageJobJournal.withdrawalDigest?`
    proporciona el resumen de la prueba). La ausencia de acuse de recibo mantiene la obligación abierta.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: liquidación de emergencia
    de un solo intento para un trabajo versionado, enviado, expirado y con confirmación probada
    tras la pérdida inesperada del propietario bajo una concesión de ejecución `successor`
    estrictamente más nueva (época superior e idéntico resumen de política raíz).
    Requiere que `readFence(key)` devuelva un `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` de 64 caracteres hexadecimales), dos observaciones
    recientes tras la expiración del ticket bajo `successor`, topología de almacenamiento sin cambios
    y registra un piso duradero `minimumEpoch` en el libro de registro.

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

## Vinculaciones de infraestructura retenidas {#retained-infrastructure-bindings}

Al migrar una pila desde infraestructura heredada propiedad del host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
se ejecuta sobre el socket Unix local como un protocolo explícito de custodio mediante
sellado bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efecto |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime la identidad de clave pública del custodio para el sellado bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprueba un ticket revisado de vinculación heredada frente al resumen exacto de su declaración |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sella o aplica una cápsula de vinculación aprobada a un nuevo archivo de salida |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket de vinculación aprobado previamente |

## Superficie de la CLI {#cli-surface}

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona toda la infraestructura |
| `omnitron infra down` | Detiene y elimina los contenedores independientes propios según sus ID de Docker observados. Sus volúmenes se conservan. La opción heredada `--volumes` devuelve un error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario del host local o los contenedores observados y la configuración del stack seleccionado |
| `omnitron infra logs [service] [-f] [-n N]` | Consulta los registros del contenedor |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre la shell de PostgreSQL del stack local o ejecuta una consulta SQL una vez. El comando devuelve el código de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre la shell de Redis del stack local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisa, ejecuta o inspecciona migraciones para un stack registrado (incluidas las migraciones de lanzamiento local preparadas con `--release --ledger`) o ejecuta scripts de migración independientes del espacio de trabajo en orden de dependencias. Consulta [Migraciones de base de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Vuelve a crear los contenedores independientes propios y reutiliza sus volúmenes existentes. |

Cuando varios stacks tienen el mismo servicio en un mismo host, selecciona explícitamente el stack propietario. La CLI hace coincidir las etiquetas de proyecto y stack y abre el contenedor inspeccionado por su ID. Si falta la base de datos de aplicación en ese ámbito, el comando finaliza con un error. Para un stack remoto, abre una terminal en su nodo y ejecuta el comando allí.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referencia completa: [CLI / Infraestructura](./cli.md#infrastructure).

## Modos de fallo {#failure-modes}

| Síntoma | Causa | Solución |
| ------- | ----- | -------- |
| La aplicación queda bloqueada en "waiting for infrastructure" | Servicio crítico en mal estado o con tiempo de espera agotado | Ejecuta `omnitron infra status` para comprobarlo; aumenta `startupTimeout` |
| `omnitron infra up` informa una colisión de puertos | Dos stacks compiten por el mismo puerto | Usa `portOffsets` en la configuración del stack |
| El reconciliador recrea continuamente un contenedor | La imagen cambió pero la caché está desactualizada | Ejecuta `docker pull` o `omnitron infra reset` |
| Variables de entorno fantasma en la aplicación | No se limpió la declaración de un servicio antiguo | El recolector de elementos fantasma lo gestiona automáticamente; vuelve a ejecutar tras la ventana de retención |
| La comprobación de estado pasa pero la aplicación no puede conectarse | Firewall de red o discordancia de red de Docker | Verifica que el contenedor esté en la red correcta; revisa `omnitron infra logs <service>` |

## Antipatrones {#anti-patterns}

- **Codificar `DATABASE_URL` de forma fija en el código de la aplicación.** Todo el propósito del
  subsistema es inyectarla. Lee `process.env.DATABASE_URL`.
- **Omitir `critical: true` en servicios esenciales.** Sin esto,
  la aplicación arranca antes de que la base de datos esté lista y falla
  de forma abrupta. El valor predeterminado es `true`; déjalo así.
- **Compartir una instancia de `redis` entre desarrollo y staging sin desplazamientos
  de base de datos.** Los espacios de claves colisionan. Usa `portOffsets` y
  `redisDbOffset`.
- **Usar el reinicio del contenedor para limpiar una base de datos.** El reinicio conserva los volúmenes con nombre. Usa el procedimiento de mantenimiento revisado propio de la base de datos para modificar su contenido.
- **Incluir secretos como literales en las plantillas de variables de entorno.** Usa la
  plantilla `${secret:X}`; el daemon los descifra en el momento de la inyección.
- **Omitir el resolvedor para escribir Docker Compose manualmente.**
  Las desviaciones respecto a `omnitron.config.ts` provocan un ciclo constante de recreación en el reconciliador.

## Preparación antes del aprovisionamiento {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** antes de
iniciar un entorno. Esto es una observación, no una ejecución en seco de
los hooks de la aplicación. Resuelve el plan de infraestructura local usando el mismo
resolvedor que el aprovisionamiento, sin reservar puertos ni registrar un nuevo propietario.

Los requisitos de base de datos y buckets inferidos automáticamente se conservan ante
anulaciones explícitas de puertos o credenciales. Las declaraciones en conflicto para el mismo
contenedor rechazan el plan en lugar de elegir silenciosamente la especificación de la primera aplicación.
Un preajuste de servicio no válido hace que la resolución falle en lugar de recurrir a un plan
heredado diferente. Consulta los [informes de preparación de la Console](./console.md#stacks) para ver la cobertura y
los [códigos de salida de la CLI](./cli.md#stack-management) para la automatización.

## Véase también {#see-also}

- [Configuración](./configuration.md) — donde reside `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referencia de servicios](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitectura](./architecture.md#infrastructure-subsystem) — dónde encaja esto
