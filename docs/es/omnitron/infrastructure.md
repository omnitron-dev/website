---
sidebar_position: 8
id: "es/omnitron/infrastructure"
slug: "/es/docs/omnitron/infrastructure"
title: "Infraestructura"
description: "Aprovisionamiento declarativo de Postgres / Redis / S3 / contenedores personalizados."
locale: "es"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Infraestructura {#infrastructure}

Omnitron trata la infraestructura como **dependencias declarativas de
tus aplicaciones**. Una aplicación declara lo que necesita (una base de datos Postgres,
una instancia de Redis, un demonio de blockchain personalizado, cualquier cosa). El
stack propietario aprovisiona los servicios faltantes, resuelve los parámetros de conexión y
los inyecta al iniciar la aplicación. Una asignación de nodo o un stack gestionado externamente utiliza
ajustes de conexión explícitos sin aprovisionar otra copia de esos servicios.

Usa el [espacio de trabajo de topología](./topology.md) para inspeccionar ubicaciones y vinculaciones.
La reparación entre nodos, la ubicación consciente de recursos y la recuperación de datos siguen el
[diseño del plano de control](./resilient-control-plane.md); aprovisionar un contenedor por sí solo
no implementa esas garantías.

Verificado contra `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servicio orquestador
- `service-resolver.ts` — elige el proveedor adecuado por stack
- `container-runtime.ts` — proveedor de Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexiones bare-metal
- `config-normalizer.ts` — validación de esquemas
- `host-ingress.service.ts` — ciclo de vida de ingress compartido del host
- `host-ingress-config.ts` — configuración de gateway del host
- `infrastructure-gate.ts` — barrera de disponibilidad (bloquea el inicio de la app hasta que las dependencias estén saludables)
- `phantom-endpoint-janitor.ts` — limpia resoluciones muertas
- `presets/` — preajustes integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de entorno de ejecución del proveedor
- `types.ts` — tipos públicos
:::

## Dos capas de declaración {#two-layers-of-declaration}

| Capa | Qué declaras | Dónde |
| ----- | ---------------- | ----- |
| **Ecosistema** | Qué servicios existen para todo el proyecto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicación** | Qué necesita esta aplicación específica | `config/default.json` → `omnitron: { ... }` |

La capa de ecosistema indica "ejecutamos Postgres en el puerto 5432 con estas
bases de datos"; la capa de aplicación indica "necesito acceso a la base de datos `main`
con estas variables de entorno". El resolvedor conecta ambas
partes.

## Propiedad de la infraestructura {#infrastructure-ownership}

El descubrimiento de dependencias responde qué necesita una aplicación. No otorga a cada
nodo permiso para aprovisionar esa dependencia ni ejecutar sus migraciones. El campo
`infrastructureOwnership` de un stack declara esa responsabilidad:

| Modo | Responsabilidad |
| --- | --- |
| `stack` (predeterminado) | El stack fusiona los requisitos descubiertos con las declaraciones de infraestructura, aprovisiona los servicios y es propietario de sus migraciones |
| `controller` | Una asignación de nodo local generada inicia aplicaciones usando ajustes de conexión proporcionados por el controlador; su `managedOrigin` identifica el proyecto/stack de origen |
| `external` | El stack inicia aplicaciones contra servicios existentes configurados explícitamente; un operador externo es propietario del aprovisionamiento y las migraciones |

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
contenedores `sample/deployed`, sustituir endpoints predeterminados de base de datos/Redis ni volver a ejecutar
migraciones. La asignación generada conserva la configuración resuelta de la aplicación
y su vinculación explícita de origen. Esto rige las etapas de aprovisionamiento y migración
de Omnitron; los hooks de inicio propiedad de la aplicación siguen obedeciendo la configuración propia
de la aplicación y deben respetar la misma política de propiedad.

Los modos sin propiedad aplican únicamente a las asignaciones locales de aplicaciones, no al stack
remoto/de clúster del controlador. Rechazan declaraciones de infraestructura a nivel de stack y
`serviceOverrides`, e ignoran valores predeterminados del ecosistema pertenecientes a otros stacks;
proporciona las conexiones de la aplicación explícitamente. Un stack propietario
aún puede usar sobrescrituras externas por servicio cuando solo algunas dependencias
son externas. Los diagnósticos de propiedad distinguen estos casos de un demonio de Docker
no disponible. La disponibilidad externa permanece como **desconocida** hasta que la accesibilidad del endpoint,
las credenciales y el esquema se verifiquen mediante comprobaciones adecuadas; omitir el aprovisionamiento
no es prueba de que una base de datos esté lista.

Una actualización de propiedad puede liberar monitores obsoletos en proceso cuando un stack pasa a ser
no propietario. No detiene ni elimina contenedores, no altera volúmenes ni ejecuta migraciones.
Una asignación heredada con `managedOrigin` pero sin modo de propiedad explícito falla
en cerrado hasta que se migre. Una configuración generada antigua sin vinculación no puede identificarse
por su nombre; necesita una vinculación de origen auditada y un entorno de ejecución compatible. El nuevo
generador no corrige retroactivamente los nodos en ejecución.

Una detención de mantenimiento con `--keep-infrastructure` también conserva una política duradera
de preservación. El inicio de preservación revisado vuelve a comprobar los recursos nativos existentes
sin aprovisionar ni volver a ejecutar la configuración inicial ni las migraciones. Los inicios simples
y el inicio automático no pueden omitir esa política. Sigue la [revisión de inicio con preservación](./cli.md#restart-with-preserved-infrastructure)
al reanudar la versión retenida; elige la reconciliación revisada por separado
únicamente cuando esos cambios sean intencionales.

## La disponibilidad incluye la configuración requerida del servicio {#readiness-includes-required-service-setup}

Un contenedor en ejecución, una sonda de salud nativa exitosa y una configuración de servicio completada
son hechos distintos. Omnitron conserva los tres. Un preajuste con `postProvision` debe
finalizar con éxito antes de que la infraestructura pase a estar lista. La creación de bases de datos PostgreSQL
y extensiones requeridas, así como la creación de buckets de MinIO con el acceso anónimo
deshabilitado, son configuraciones obligatorias. El éxito parcial no permite que el stack informe que está
listo; el diagnóstico identifica la declaración fallida.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` para ver el estado de la configuración y su motivo. Console muestra la misma evidencia
en Containers y en infraestructura de stack. La columna de salud de Docker sigue siendo el resultado de la sonda
nativa; puede decir `healthy` junto a una configuración fallida. `pending` significa que la configuración no
se ha completado, `ready` confirma la finalización para la generación de contenedor observada
y `failed` incluye su motivo. Una observación de configuración ausente es **no verificada**;
un demonio antiguo o un listado únicamente nativo no puede demostrar que la configuración tuvo éxito. Cuando el
demonio local no está disponible, `infra status` sin ámbito etiqueta los datos únicamente nativos.

Sin `--stack`, el inventario cubre esta máquina. Con `--stack example/dev`,
el controlador resuelve el proyecto y el stack públicos, y luego selecciona los contenedores locales
mediante sus etiquetas de propiedad registradas. Para un stack remoto o de clúster, la respuesta
proviene de sus nodos. Un nodo que informa cero servicios se identifica por separado
de uno que no informó su inventario. La cobertura incompleta por nodo devuelve
un código de salida distinto de cero y conserva las filas de los nodos que respondieron. Si el controlador
no puede resolver el stack solicitado, el comando informa el fallo.

Una configuración fallida se reintenta con retroceso acotado mientras la salud nativa lo permita. Esto
no reinicia un contenedor que por lo demás está saludable. Una nueva identidad de contenedor, hora de reinicio
o declaraciones de configuración modificadas invalidan la confirmación anterior. El traspaso del backend
conserva las observaciones; el sondeo nativo no puede borrar una configuración fallida. Un
backend anterior no aplica estos nuevos diagnósticos de configuración tras una reversión.

Los hooks de preajustes personalizados deben ser idempotentes y lanzar un error ante cualquier fallo de un paso requerido.
Las extensiones de PostgreSQL deben existir en la imagen seleccionada. Los reintentos de configuración de MinIO restauran
`anonymous=none` incluso para un bucket creado por una configuración anterior. Los errores de configuración
usan diagnósticos de Titan y censuran credenciales de servicio conocidas antes de limitar el texto.
Un resultado de disponibilidad de infraestructura no certifica migraciones de esquemas de aplicación,
servicios externos ni la salud de extremo a extremo de la aplicación; esos tienen comprobaciones separadas.

La comprobación de regresión nativa `node test/runtime/preset-readiness.mjs dist` (desde
`apps/omnitron` después de compilar) requiere imágenes en caché de los preajustes de PostgreSQL y MinIO.
Crea únicamente contenedores privados sin red ni puertos publicados, con CPU/memoria acotadas
y datos respaldados en memoria, y elimina esos contenedores exactos después.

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

- **Forma abreviada de preajuste** — `{ preset: 'postgres', config?: {...} }`. El
  registro de preajustes se expande a un `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` directo para
  servicios personalizados.

### Preajustes integrados {#built-in-presets}

| Preajuste | Tipo | Puertos predeterminados | Notas |
| ------ | ---- | ------------- | ----- |
| `postgres` | base de datos | `5432` | Extensiones, bases de datos y versión configurables |
| `redis` | caché | `6379` | Política maxmemory configurable |
| `minio` | almacenamiento | `9000` (API), `9001` (consola) | Buckets, cuota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua recargable en caliente |
| `tor` | demonio | configurable | Soporte de servicios ocultos |

Los preajustes están versionados: subir la versión de omnitron puede cambiar
los valores predeterminados de los preajustes, pero cada proyecto fija su propia configuración de ecosistema.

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

Todavía funciona por compatibilidad hacia atrás, pero el mapa unificado
`services: { ... }` es la forma canónica de ahora en adelante.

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

El resolvedor fusiona esto con la declaración a nivel de ecosistema
y produce la inyección de variables de entorno por aplicación.

### Booleanos abreviados {#shorthand-booleans}

| Declaración | Efecto |
| ----------- | ------ |
| `"database": true` | Crea automáticamente una base de datos para esta app en el Postgres compartido; inyecta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Sugerencia de dialecto (la arquitectura de preajustes admite alternativas; hoy solo `postgres` viene integrado) |
| `"redis": true` | Asigna automáticamente un índice de BD Redis en el contenedor Redis compartido; inyecta `REDIS_URL` |
| `"s3": true` | Bucket predeterminado en el MinIO compartido (compilado a partir del Dockerfile de MinIO incluido salvo que se fije mediante `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nombre y cuota |

`database.dedicated` y `redis.dedicated` existen en la interfaz TypeScript para compatibilidad futura pero **no son leídos** por el resolvedor — cada aplicación en un stack comparte un contenedor PostgreSQL (bases de datos separadas) y un contenedor Redis (índices de BD separados). Usa un stack separado o un host `serviceOverrides.external` explícito cuando una aplicación requiera un servidor aislado.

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
| -------- | ----------- |
| `${host}` | Nombre de host / IP resuelto por el aprovisionador |
| `${port:<name>}` | Puerto resuelto para el puerto con nombre |
| `${secret:<name>}` | Valor secreto descifrado en tiempo de ejecución |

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

La aplicación recibe un literal `SEARCH_URL=http://localhost:9200` y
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
resolvedor elige la variante coincidente. Cuando una sobrescritura de stack cambia
`networkMode` en un servicio que ya declara un `networkMode` predeterminado, se requiere una
variante declarada para el aprovisionador activo (`docker` o `bareMetal`), y cada campo de comando o plantilla presente en el bloque base
(`command`/`entrypoint` para Docker; `unitTemplate`/`configTemplate`/`installCommand`
para bare-metal) debe ser proporcionado explícitamente por la variante o sobrescritura en lugar
de heredar silenciosamente el comando de la red original.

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

La **puerta de infraestructura** (`infrastructure-gate.ts`) bloquea el inicio de la
aplicación hasta que cada servicio `critical: true` esté saludable. Los servicios no críticos
son de mejor esfuerzo.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — deshabilita el aprovisionamiento y apunta a un servidor existente.
- `docker: { ... }` — sobrescribe la configuración de Docker.
- `bareMetal: { ... }` — sobrescribe la configuración de bare-metal.
- `startupTimeout?: number` — sobrescribe el plazo límite de disponibilidad en el arranque (ms).
- `critical?: true` — promueve un servicio opcional a obligatorio para este stack; una sobrescritura con alcance de aplicación (`app/service`) no puede relajar un `critical: true` compartido.
- `internalProbeAuth?: 'basic' | 'digest'` — fuerza [sondas de salud JSON-RPC acotadas](#bounded-jsonrpc-probes) con un volumen dedicado de solo lectura `probe-netrc` montado en `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, sin `jsonrpc.auth` en línea). Las sobrescrituras con alcance de aplicación no pueden alterar un `internalProbeAuth` compartido.
- `disabled: true` — omite este servicio por completo para este stack.

Las sobrescrituras también pueden tener alcance de aplicación usando claves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Proveedor de Docker {#docker-provider}

Docker es el valor predeterminado para los stacks `dev` / `test`. El proveedor:

1. Descarga la imagen (si no está en local).
2. Crea la red de contenedores si no existe.
3. Inicia el contenedor con los puertos, volúmenes y variables de entorno declarados.
4. Sondea el healthcheck de Docker hasta que esté saludable (o hasta `startupTimeout`).
5. Informa el `ContainerState` al resolvedor.

El ciclo de vida de los contenedores se reconcilia: el proveedor verifica periódicamente que los servicios declarados coincidan con los contenedores en ejecución. Los contenedores desviados se reinician y los huérfanos se eliminan.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Tenga en cuenta que `volumes` es un **mapa** (`name → path | spec`), no un arreglo, y las variables de entorno del contenedor se configuran en `environment` (no `env`). No existe ningún campo `privileged` ni `capabilities`.

#### Grupos de servicios internos aislados {#isolated-internal-service-groups}

Establecer `docker.network: { name: '<group>', internal: true }` incorpora un servicio a un puente de Docker aislado y local al stack llamado `omni-internal-<sha256([project, stack, group])>` con etiquetas de propiedad (`omnitron.network-group`, `omnitron.network-id`). Se rechaza la unión a un grupo interno de redes ordinarias e IDs de red de Docker abreviados. Los servicios internos aplican un endurecimiento estricto:

- **Sin reinicios desatendidos ni escalada de privilegios:** `restart` toma por defecto y requiere `'no'` (y el reinicio desatendido preservado ante código de salida 255 está deshabilitado), `critical` no puede ser `false`, se prohíben `extraHosts`, montajes de `docker.sock`, espacios de nombres del host y escaladas de privilegios, y los listeners publicados son únicamente de loopback (`127.0.0.1`).
- **Publicación explícita de puertos (`publishPorts`):** restringe los listeners de loopback a una lista no vacía de puertos con nombre distintos. Las plantillas de entorno de la aplicación `${port:<name>}` solo pueden hacer referencia a puertos publicados, las comprobaciones de salud del contenedor siguen usando los puertos internos del contenedor y las sobrescrituras con alcance de aplicación no pueden eliminar ni ampliar una lista `publishPorts` compartida.
- **Fijación privada de volúmenes sin privilegios (rootless):** los nuevos volúmenes con nombre se asignan únicamente en un motor Docker rootless local (`name=rootless`) a partir de directorios `_data` vacíos, registran `omnitron.volume-owner`, un UUIDv4 nuevo en `omnitron.volume-creation` y un recibo SHA-256 `omnitron.internal-volumes` que se transfiere solo entre recreaciones verificadas de predecesores.
- **Observación de workers:** el controlador propaga `managedServiceGroups` a las asignaciones de nodos, fija las identidades de contenedor, proceso y endpoint antes del lanzamiento, fuerza `critical: true` en los procesos supervisados de esa aplicación y expone `RUNTIME_CONTEXT.observeInternalGroup(group)` (que devuelve `workersReady: true` solo cuando se confirma que todos los workers y su release de lanzamiento están en línea). Consulte [Orchestrator — observación de servicios internos](./orchestrator.md#internal-service-group-observation).

### Límites de recursos de contenedores {#container-resource-limits}

`docker.resources` se aplica a contenedores de servicios y aplicaciones Docker a través del mismo asignador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Los tamaños de memoria usan las unidades binarias de Docker. Un límite o reserva positiva de RAM debe ser de al menos 6 MiB; una reserva no puede superar un límite estricto distinto de cero. La reserva es un objetivo flexible, no un tope estricto. Un valor de cero en memoria o CPU elimina ese límite; no configura swap. Los valores de CPU deben ser finitos, no negativos y exactamente representables en nano CPUs. Un tamaño de memoria compartida de cero selecciona el valor predeterminado de Docker. Cuando está presente, `docker.shmSize` de nivel superior sobrescribe `docker.resources.shmSize`.

La validación se ejecuta antes de crear redes, volúmenes o contenedores. Tras la creación, Omnitron comprueba el `HostConfig` real de Docker, incluidas las sobrescrituras de cuota de CPU; una etiqueta de especificación deseada por sí sola no prueba que los límites se estén aplicando. La misma observación participa en la reconciliación de infraestructura y en la adopción del traspaso (handoff).

**Despliegues existentes:** versiones anteriores podían conservar declaraciones de recursos sin pasarlas a Docker. La reconciliación ahora informa que esos contenedores requieren recreación, incluidos los servicios con estado. Inspeccione el plan, los volúmenes con nombre, las fijaciones de imágenes y los límites reales antes de una ventana de mantenimiento. Un traspaso de backend debe rechazar la infraestructura que no coincida en lugar de aceptarla silenciosamente; cuando se requiere recreación, se esperan IDs de contenedor de reemplazo. Los volúmenes con nombre existentes se reutilizan, pero el reemplazo del contenedor interrumpe el servicio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Los volúmenes con nombre se crean bajo demanda y sobreviven a los reinicios del contenedor. Los montajes bind leen literalmente desde las rutas del host.

## Proveedor de bare-metal {#bare-metal-provider}

Para stacks `prod` (o donde no desee usar Docker), declare sugerencias de aprovisionamiento bare-metal. Estas indican a Omnitron cómo instalar, localizar y validar el servicio en el host de destino:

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

Para un host externo que no administre, prefiera un `serviceOverride` del stack con `external: { host, ports }` (véase más abajo): eso deshabilita el aprovisionamiento y simplemente conecta el servicio.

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

Aquí no hay capa de descubrimiento de servicios (ningún proveedor `consul` / `k8s`): la configuración bare-metal describe la instalación y la disposición en disco. Los endpoints externos activos se conectan mediante `serviceOverrides.external`.

### Seguimiento de paquetes del host {#tracking-host-packages}

Declare las dependencias del host bajo la variante bare-metal que las consume. Por ejemplo, un servicio que utiliza un proxy Tor del sistema puede seguir la versión estable para la distribución del host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

El repositorio HTTPS opcional selecciona su canal binario `<VERSION_CODENAME>/main`. Configúrelo en el nodo con una clave `Signed-By` acotada. Sin un repositorio, la política APT del host selecciona el candidato. Una dependencia de systemd como `Requires=tor@default.service` ordena los servicios y no impone ninguna restricción de versión de paquete.

`omnitron infra inspect <project>/<stack>` lee los índices locales e informa las versiones instaladas y candidatas, las retenciones de paquetes y las discrepancias de origen. Los administradores pueden consultar la misma evidencia en **Stacks → Diagnose → Inspect hosts** en Console. El aprovisionamiento del stack actualiza las listas de paquetes en un directorio de estado de APT privado sin privilegios `0700` antes de resolver versiones. La vista previa enumera cualquier nueva dependencia transitiva. El aprovisionamiento vuelve a comprobar la selección y rechaza eliminaciones, degradaciones de versión, cambios en otros paquetes instalados o un conjunto de dependencias modificado. Los scripts de mantenedores de paquetes pueden reiniciar servicios, por lo que conviene revisar una actualización en vivo dentro de una ventana de mantenimiento. Las comprobaciones de paquetes se ejecutan durante la inspección y el aprovisionamiento. Configure un mantenimiento programado de parches en el host cuando necesite actualizaciones entre despliegues.

Para servicios bare-metal distribuidos como archivos comprimidos verificados en lugar de paquetes de distribución, declare `binaryRelease` (`name`, `version`, `executables` y `archives[arch]` por arquitectura con `url`, `sha256` y el campo opcional `directory`). El aprovisionamiento verifica el resumen criptográfico del archivo y extrae los ejecutables en `/opt/omnitron/binaries/<name>/<version>` utilizando el verificador Python 3.9+ del host.

El ajuste preestablecido `tor` de Docker tiene un ciclo de vida de paquetes independiente. Su punto de entrada de Alpine 3.24 resuelve Tor desde la rama estable al arrancar, incluso cuando el contenedor ya tiene un paquete instalado. Los procesos en ejecución conservan sus binarios actuales hasta que se reinician. Inspeccione el proxy del sistema y la puerta de enlace onion por separado.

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` imprimen esto.

La salud corresponde a una sonda actual de Docker únicamente mientras el contenedor está en `running`. Un contenedor detenido, pausado o reiniciándose informa su estado de ciclo de vida y `health: none`; la sonda guardada por Docker de su ejecución anterior no se reutiliza como veredicto actual. `startedAt` y `healthCheck` (`{ completedAt, exitCode }`) se rellenan en `IStackInfraStatus['services'][name]` solo cuando el contenedor está en `running`, `exitCode` es un entero seguro y la comparación con precisión de nanosegundos confirma `completedAt >= startedAt`: las sondas de una encarnación anterior del contenedor se descartan incluso dentro del mismo milisegundo. `healthCheck` es metadato de diagnóstico de la última sonda nativa completada (distinto del `health` agregado, y puede repetirse entre sondeos mientras no se haya completado ninguna sonda más reciente). La admisión de preservación y `doctor` (`infra.health-probe`) exigen sondas nativas recientes: la cadena agregada `healthy` de Docker ya no basta si la última sonda completada para el `(containerId, startedAt)` actual falta, está obsoleta (más de 60 segundos por defecto o `interval + timeout`) o falló (`exitCode !== 0` o `failingStreak > 0`); la comprobación previa de preservación informa `probe-pending` cuando una sonda obsoleta o fallida recae sobre una generación de contenedor sin cambios y por lo demás saludable (permitiendo que la aceptación posterior al arranque espere dentro de su plazo límite de observación) y bloquea con `probe-unverified` cuando no puede establecerse evidencia de la sonda. Los fallos de salida, las finalizaciones por OOM y sus motivos siguen disponibles en `error`. La misma lectura alimenta la CLI, Console (**Not ready**) y la topología.

Tras un reinicio del demonio local de Docker, los contenedores retenidos con `always`/`unless-stopped` que finalizaron con código `255` se recuperan automáticamente cuando un contenedor hermano se reinició en un plazo de dos minutos, y una puerta de enlace de checkout recargada verifica sus árboles montados y bytes de Lua frente a los workers de reemplazo (use `omnitron stack revalidate --checkout-restart` o `xec update revalidate` para conectar backends más antiguos).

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
con fallos vuelve a resolver la declaración de infraestructura actual. El gestor
local y el nodo receptor aplican este plan mediante la misma ruta de
aprovisionamiento. Un observador existente se reutiliza; su primera declaración
no constituye una caché permanente. Iniciar un stack que ya está en ejecución
sigue siendo idempotente y no despliega cambios de configuración.

Una imagen, entorno, montaje, comando o comprobación de estado nativa modificados
pasan por la reconciliación normal de especificaciones. Solo se vuelven a crear
los contenedores afectados; los servicios sin cambios conservan sus identidades
nativas. Los volúmenes con nombre permanecen en su lugar. Cambiar la configuración
de una base de datos o de un bucket invalida su resultado de disponibilidad previo
incluso si la especificación del contenedor no ha cambiado, y la configuración
obligatoria debe completarse con éxito de nuevo. El reemplazo de contenedores
puede interrumpir el servicio afectado: planifique esa interrupción y verifique la
compatibilidad de datos y esquemas antes de aplicar una declaración modificada.

El candidato completo se resuelve antes de reemplazar la definición anterior. Los
barridos de estado previos, la reconciliación nativa y la limpieza de endpoints se
drenan primero. El aprovisionamiento concurrente, la detención, la actualización
de propiedad o el traspaso de backend no pueden confirmar silenciosamente una
operación en conflicto para el mismo stack. Un reintento fallido conserva el
observador y el estado deseado aceptado para su diagnóstico y reintento. Una
resolución no válida deja intacta la definición anterior.

Eliminar una declaración libera a su observador; **no** elimina ese contenedor ni
sus datos. La eliminación explícita sigue requiriendo la ruta ordinaria revisada
de detención para los recursos propiedad del stack. La actualización de propiedad
solo para monitorización también permanece separada: no puede cambiar la
especificación de un contenedor retenido.

Ejecute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
desde `apps/omnitron` después de compilar para probar la reconfiguración nativa, el
reintento idempotente y la detención/inicio revisados con un volumen centinela
retenido. El entorno de prueba utiliza dos contenedores aislados a partir de
`alpine:3.24` en caché, no publica puertos y elimina únicamente sus propios
contenedores y su volumen temporal tras la verificación.

### Un contenedor que detuvo vuelve a aparecer {#a-container-you-stopped-comes-back}

Esta es la rama con la que los operadores se encuentran primero y es fácil
confundirla con otra cosa. **Un servicio declarado que no está en ejecución se
vuelve a iniciar en el plazo de un ciclo** — hasta 30 segundos después de
detenerlo, `docker stop` parece haberse revertido. El daemon registra
`Service not running — auto-restarting`.

Conviene saberlo antes de intentar reproducir una caída en la infraestructura:
`docker stop sample-dev-redis` solo dura hasta el siguiente ciclo de
reconciliación, en lugar de mantener el servicio detenido. El propio `RestartCount`
del contenedor permanece en `0` —no lo hizo Docker— mientras que `StartedAt`
avanza, que es la forma de distinguirlo de una política de reinicio de Docker.
Para mantener un servicio detenido, deténgalo mediante `omnitron infra down` (que
representa una intención declarada, no una desviación que el reconciliador
corrija), o ejecute un contenedor desechable que el daemon no gestione.

### Cuándo deja de intentarlo {#when-it-stops-trying}

Un reinicio fallido entra en retroceso exponencial: 30 segundos, duplicándose
hasta un límite máximo de 15 minutos. La recuperación de un contenedor en
ejecución en estado **unhealthy** utiliza el mismo retardo y contabiliza cada
intento de recreación, incluida una creación exitosa cuyo nuevo contenedor no
haya pasado a estar saludable. `starting`, un estado de salud desconocido y una
llamada de creación exitosa no constituyen recuperación. Un contenedor en
ejecución observado como `healthy` (o que no declare ninguna sonda nativa), sin
configuraciones obligatorias fallidas, restablece el retardo. El retroceso
permanece visible en el registro de diagnóstico del daemon.

La recuperación de un estado unhealthy requiere todo lo siguiente:

- Sondas Docker completadas y fallidas distintas para el mismo ID completo de
  contenedor y `StartedAt`; volver a leer un resultado en caché no cuenta como
  otro fallo.
- Al menos 60 segundos desde la primera observación válida de esa instancia
  unhealthy, con un nuevo fallo en el plazo límite o después de él.
- Una última sonda con una antigüedad no superior a 60 segundos, sin fecha en el
  futuro ni anterior al inicio actual del contenedor. La evidencia nativa ausente
  o no válida deja el contenedor en su lugar y registra por qué la recuperación
  está en espera.
- Un retardo de reintento vencido y una inspección nativa reciente inmediatamente
  antes de la eliminación. Un contenedor recuperado, reiniciado o reemplazado
  cancela esa decisión.

El estado `restarting` propio de Docker se deja a su política de reinicio nativa.
La recuperación automática de salud y el aprovisionamiento ordinario utilizan el
mismo bloqueo de mutación por contenedor, y ambos se drenan antes de traspasar la
propiedad de monitorización. Solo puede eliminarse el ID nativo exacto con
etiquetas de asignación de Omnitron coincidentes. La salida del comando de la
sonda se excluye de `healthCheck`; los metadatos contienen únicamente la hora de
finalización y el código de salida, de modo que la salida del comando no pueda
filtrarse a través de este campo de diagnóstico.

El traspaso de backend conserva la evidencia de fallos nativa y los retardos de
reintento. Importar una instantánea anterior inicia una nueva ventana de
confirmación: los recuentos históricos de sondeo no pueden demostrar fallos
distintos. Una reversión a un backend anterior restaura la política de
recuperación de esa versión; no conserva las garantías de seguridad más
recientes.

Para verificar las marcas de tiempo reales de las sondas de Docker y el periodo
de gracia transcurrido, ejecute `node test/runtime/native-health-recovery.mjs dist`
desde `apps/omnitron` después de compilar. Utiliza una imagen `alpine:3.24` en
caché en un único contenedor desechable con 0.25 CPU, 32 MiB de memoria, sin red,
puertos ni volúmenes. Observa el fallo real y la recuperación durante al menos 60
segundos y, a continuación, elimina únicamente su propio contenedor.

## Limpiador de endpoints fantasma {#phantom-endpoint-janitor}

Las aplicaciones que fallan o se eliminan dejan inyecciones de entorno
obsoletas en el almacén de estado. El limpiador de elementos fantasma las barre:

- Los endpoints referenciados únicamente por aplicaciones eliminadas → se marcan
  como fantasma.
- Los endpoints fantasma más antiguos que la ventana de retención se eliminan
  del almacén de estado.
- Los contenedores Docker subyacentes no se eliminan a menos que se solicite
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

La cadena anterior a `:` es el nombre lógico utilizado en las plantillas;
`{ secret: 'X' }` hace referencia a una clave en el almacén cifrado de secretos
del daemon (`omnitron secret set X ...`). Los secretos se resuelven **en el
momento de la inyección** — nunca se escriben en disco.

## Comprobaciones de estado por servicio {#health-checks-per-service}

Una comprobación de estado es un único par discriminado `{ type, target }`, no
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

Cuatro tipos de sonda: `http`, `tcp`, `command` y `jsonrpc` (para daemons
JSON-RPC 2.0 y nodos RPC). La puerta de infraestructura los utiliza para decidir
cuándo liberar la barrera de inicio para las aplicaciones dependientes.

### Sondas JSON-RPC acotadas y cuentas privadas de sonda {#bounded-jsonrpc-probes}

Las comprobaciones de estado JSON-RPC conservan su comando `CMD-SHELL` existente
y su `containerSpecHash` a menos que active `boundedProbe: true` (un
`docker.healthCheck` explícito siempre tiene prioridad). Activar o desactivar
`boundedProbe` modifica la comprobación de estado inmutable de Docker y requiere
un reemplazo revisado del contenedor en ambos sentidos (`--infrastructure preserve`
rechaza las discrepancias de especificación):

- **Tiempos de espera presupuestados y flags seguros de `curl`:** Requiere un
  `timeout >= 2ms` externo de Docker (por defecto `'10s'`). Omnitron asigna el
  tiempo total de transferencia al 80 % del tiempo de espera de Docker y el
  tiempo de espera de conexión a la mitad de ese valor hasta `2s` (mínimo `1ms`;
  p. ej., `10s` → `2s` de conexión, `8s` de `--max-time`) y ejecuta
  `curl -q -sf --globoff --noproxy '*'` (desactivando `.curlrc`, proxies y
  expansión de URL). Sin `requireResult`, reemplaza el shell externo con
  `exec curl ... --output /dev/null`.
- **Validación estricta de JSON-RPC 2.0 (`requireResult: true`):** Requiere
  `boundedProbe: true`, `curl` 8.4+ y `jq` dentro del contenedor. Limita el
  tamaño de la respuesta a `--max-filesize 65536` (64 KiB) y verifica la salida
  `0` de curl, HTTP `200` y un único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, sin campo `error`, `has("result")`, `.result != null` —
  `false` y `0` son válidos — y números finitos). La ausencia de `jq` hace
  fallar la sonda; el cuerpo y los errores de análisis se descartan para que la
  salida de la sonda no pueda filtrarse.
- **Perfil estricto de streaming (`resultProfile: 'strict-v1'`):** Endurecimiento
  opcional que requiere `boundedProbe: true`, `requireResult: true`, un
  `timeout >= 1s` externo de Docker, `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+
  (`--stream`), `timeout` de GNU coreutils (señalización de grupo de procesos sin
  `--foreground`) y un init de contenedor que recoja los descendientes
  finalizados. `curl` recibe el 70 % del tiempo de espera de Docker
  (`--max-filesize 65536`), un vigilante independiente `LC_ALL=C timeout
  --signal=KILL` al 80 % finaliza todo el grupo de procesos (incluido un
  analizador `jq` bloqueado), y `jq -ne --stream` rechaza campos duplicados en la
  envolvente de nivel superior (incluidas escrituras escapadas y valores de objeto
  disjuntos), una profundidad de anidamiento `> 64` y números no finitos/NaN
  antes de que `jq` pueda colapsarlos. Omitir `resultProfile` conserva byte a
  byte los comandos generados existentes.
- **Credenciales de sonda aprovisionadas desde la bóveda (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Aprovisione o rote credenciales con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que escribe `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` en un
  directorio `0700`). Monte el **directorio padre** en modo de solo lectura
  (`readonly: true`, nunca un enlace directo a archivo, lo que fija el inodo
  antiguo entre rotaciones atómicas) en `docker.volumes`, luego establezca
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` y omita `auth` en
  línea. En grupos de servicios aislados, establecer la anulación de stack
  `internalProbeAuth: 'basic' | 'digest'` aplica automáticamente
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` y un
  volumen dedicado de solo lectura `probe-netrc` montado en
  `/run/probe/health.netrc` (rellenado desde el inodo local fijado de
  `health.netrc` tras la creación del contenedor sin escribir credenciales en
  digests ni recibos; `jsonrpc.auth` en línea está prohibido). Los daemons
  autenticados mediante cookies requieren un `command` o `docker.healthCheck`
  personalizado.

## Integración de API gateway {#api-gateway-integration}

Cuando se configura `gateway` (predefinido o personalizado), Omnitron materializa
una configuración de OpenResty a partir de su `configDir` más mapas de upstream
autogenerados (renderizados por `gateway-render.ts` y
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

Esto significa que el proceso de su aplicación puede cambiar de puerto y la
configuración de nginx escrita por el operador no cambia: el mapa de upstream
generado siempre apunta a la ubicación actual. Establezca
`GATEWAY_UPSTREAM_TRANSPORT=unix` al enrutar hacia sockets locales de dominio
Unix; Omnitron solo abre reglas condicionales de cortafuegos TCP del host cuando
los upstreams TCP las requieren.

## Ingress público propiedad del host {#host-owned-public-ingress}

En hosts Linux de producción multiinquilino, `OmnitronInfra` posee un contenedor público de OpenResty de forma independiente a los stacks de aplicaciones y los reinicios del daemon. Lleva etiquetas dedicadas `omnitron.host-ingress.*` y omite deliberadamente `omnitron.managed` y las etiquetas de proyecto y stack, de modo que el desmontaje de stacks y el comando ordinario `infra down` nunca lo seleccionen. El estado y las instantáneas privadas e inmutables de certificados residen en `~/.omnitron/host-ingress` (realiza copias de seguridad con permisos restrictivos); la publicación utiliza `--pull never` frente a una imagen fijada mediante un resumen `@sha256:...`, un bloqueo `flock` de Linux y límites acotados de contenedor (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configura el host una sola vez (los ajustes son inmutables tras la configuración; el listener de control se vincula únicamente a `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` y `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` o `{ "mode": "direct", "trustedCidrs": [] }`). Se rechazan los hosts HTTP desconocidos y los TLS SNI desconocidos.

Las aplicaciones publican rutas mediante generaciones compare-and-swap indexadas por la tupla completa de propietario `(project, stack, app)` (`expectedGeneration: null` solo en la primera publicación; los upstreams están restringidos a los literales `127.0.0.1` o `::1`; `maxBodyBytes` tiene un valor predeterminado de `16 MiB` con límites de `1–128 MiB`):

| Comando | Efecto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Estado de solo lectura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Comprobación de admisión de solo lectura (propiedad, puertos reservados, esquema, coincidencia de SAN y clave del certificado; informa `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Preparación inmutable y ejecución real de `nginx -t` sin mutar `current` (`nativeConfigValidated: true`, devuelve `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicación atómica mediante enlace simbólico y confirmación de generación por loopback (admite `preparedOwnerRevision` y el `takeover` inicial heredado) |
| `omnitron --json infra ingress remove <manifest>` | Elimina un propietario `(project, stack, app)` manteniendo intactos a los demás inquilinos |
| `omnitron --json infra ingress restore <manifest>` | Revierte un propietario a `fromGeneration`, protegido por `expectedGeneration` + `expectedOwnerRevision`, sin afectar a otros inquilinos |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Revierte el traspaso inicial de origen heredado de secuencia 1 antes de que se una un segundo inquilino |
| `omnitron --json infra ingress recover` | Completa o revierte un diario de publicación o traspaso interrumpido tras un fallo |

Para poner a un inquilino en modo de mantenimiento durante un despliegue sin perturbar a los demás inquilinos, conserva sus dominios, TLS y `reservedPorts` y reemplaza sus ubicaciones por `[{ "path": "/", "deny": 503 }]` (devuelve `503`, `Retry-After: 60`, `Cache-Control: no-store`). Para la migración inicial desde un origen en red de host propiedad de la aplicación, proporciona un descriptor `takeover` (`containerId`, `containerName`, `expectedLabels` y una sonda DER de certificado hoja fijada mediante `certificateSha256`) en el primer `validate`/`apply`; `stack start --infrastructure preserve --dry-run` realiza el seguimiento del predecesor verificado bajo `retainedIngress`. Un `stack stop` completo ahora puede terminar de eliminar el proyecto original una vez retiradas sus rutas, verificando la generación posterior en servicio, el proxy de host activo y la identidad del predecesor retirado, mientras bloquea la recreación automática durante una detención incompleta. Consulta [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Raíces de almacenamiento y reservas por lotes {#storage-roots-and-batch-reservations}

Los trabajos de larga duración que hacen crecer volúmenes locales o almacenamiento de objetos MinIO pueden coordinar la capacidad mediante reservas en SQLite propiedad del controlador, en lugar de competir por el espacio libre en disco. Guarda las identidades del sistema de archivos locales de la instancia (`device` + `inode`) para las imágenes de VM, el almacenamiento de respaldo y los directorios temporales (scratch) con `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (los valores iniciales pueden inicializarse mediante `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` y `OMNITRON_STORAGE_SCRATCH_ROOT`, se persisten bajo `SavedDaemonConfig.storageRoots` y nunca se exponen en los ajustes del daemon RPC). En un daemon maestro gestionado con raíces de almacenamiento virtuales configuradas, estas mismas raíces también activan la [protección de reserva de métricas del controlador](./observability.md#metric-persistence-and-confirmation).

Tres subrutas públicas exponen los helpers compartidos de admisión, presupuesto y acoplamiento de workers de confianza:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`, `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`, `StorageJournalFullError`, además de los tipos `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`, `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`, `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`, `StorageCommitReceipt`, `StorageCommitReadOptions`, `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — reserva el crecimiento pico entre dispositivos compartidos, límites por punto de montaje y raíces VM/backing/scratch (teniendo en cuenta un crecimiento de `2x` en `minio-data`), envía cada lote frente a una observación reciente (`OmnitronInfra.observeStorage`, `storageStatus`, `guardStorageDecline`, `guardStorageRecovery`, `readStorageRecovery`, `reserveStorage`, `submitStorage`, `settleStorage`, `acknowledgeStorageCommit`) y conserva los tickets pendientes entre reinicios del controlador. Pasa `observedSettlement: true` en `StorageBatch` para exigir una igualdad profunda exacta del ticket (`isDeepStrictEqual`) en `submitStorage`/`settleStorage`, una recomprobación completa de **cada** retención activa antes del despacho (fallando si alguna retención mutó mientras se ejecutaba la observación reciente) y una observación reciente posterior a la escritura (`settleStorage({ ticket, outcome, snapshot })`) que coincida con el propietario y la topología actuales antes de liberar capacidad (si un controlador heredado omite `observedSettlement: true` en la concesión devuelta, `runStorageBatch` cancela la reserva no enviada y devuelve `{ state: 'reconcile', batch }` en lugar de recurrir a una escritura sin protección). Llama a `readStorageHeadroom(authority, policy, observation)` (pasando opcionalmente un cuarto argumento `peak: StoragePeak`) para calcular el margen base pasivo verificado por el propietario (`StorageHeadroom`) o el margen combinado de pico planificado (`StoragePeakHeadroom`, incluidos `requiredBytes`, `deficitBytes` y `fitsPeak`) usando exactamente el mismo modelo de presupuesto de pool que la admisión, sin actualizar el inventario ni reservar espacio (`storageStatus({ ...scope, headroom: snapshotId })` vincula `StorageStatus.headroom` con la instantánea retenida por el propietario y la línea base de retenciones activas). Usa `storageTopology(snapshot)` y `storageSuccessor(previous, successor)` para inspeccionar claves de topología y validar épocas de ejecución más recientes entre cambios de instancia. Los lotes versionados envían `jobVersion` de 64 caracteres hexadecimales y `withdrawalDigest` en `reserveStorage` (exigiendo `snapshot.readyDecline === true` cuando `withdrawalDigest` está establecido) y verifican `outstandingVersionDigest`, `withdrawalDigest` y `outstandingTopology` mediante `storageStatus` tanto después de `reserveStorage` como después de `submitStorage` antes de reclamar/ejecutar o liquidar; cuando `withdrawalDigest` está establecido, los rechazos de capacidad (`paused_capacity`, incluidos `insufficient` / `expired`), la ausencia de `observedSettlement: true` en la concesión devuelta o la expiración del ticket previa al despacho conservan la reserva y devuelven `{ state: 'reconcile', batch }` hasta que `declineReady` verifique la retirada y haga avanzar la revisión. Antes de la preparación del reinicio del entorno de ejecución, la retención de reversión o el traspaso del backend, `OmnitronDaemon` llama a `StorageAdmission.assertDrained()` y rechaza el traspaso mientras permanezca sin liquidar cualquier retención de almacenamiento, guardia activa de declive o recuperación, o liquidación `retainCommit` sin confirmar (`commits.pending`). Tras una respuesta perdida, concilia mediante `OmnitronInfra.storageStatus` antes de volver a liquidar o enviar.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcula la reserva por sistema de archivos (1/64 de la capacidad acotada entre 1 y 8 GiB) y el margen de escritura de MinIO (un mínimo del 1 % más 1 GiB para partes de tamaño desconocido o `2x` para partes de tamaño conocido), y expone `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`), emitido por `omnitron --json backend install` cuando las comprobaciones de reserva rechazan la operación antes de crear una copia. **Containers → Check space** en Console y `omnitron doctor --volumes-only` leen estos mismos márgenes.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`, `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — inicia un **nuevo** `BootstrapProcess` instalado dedicado de instancia única dentro del proceso propietario de confianza y acopla un `StorageExecutor` de reclamo único a la instancia instalada de Titan sin unirse a un worker existente ni descubrir ejecutores desde exportaciones de workers o configuración. Valida un objeto estricto de opciones de 9 claves (`bootstrapPath` como la entrada activa original, `processName`, `definitionName` opcional cuando un alias de lanzamiento difiere de `defineSystem().name`, constructor exacto `root`, `InstalledRuntimeContext` verificado en vivo con `entry.mode === 'bootstrap'`, `executor` de reclamo único, `approval` no nulo ni indefinido, `recoveryId` opcional y una comprobación de actividad/concesión `current()` invocada en cada límite de arranque). Rechaza el modo standby, `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, pools multiinstancia o la ausencia de un hook `afterCreate`. Ejecuta `executor.prepareAttachment(app, root, approval, recoveryId)` antes de `afterCreate(app, ModuleClass)`, invoca siempre `cancel()` en `finally` y espera `attached` cuando `{ staged: true }`, mantiene el ejecutor abierto únicamente cuando se confirma `attached === true` y garantiza un desmontaje idempotente de cierre único ante rechazo, fallo o `shutdown()`.

### Trabajos de almacenamiento confiables y diario local acotado {#trusted-storage-jobs}

Para los planificadores confiables que deben sobrevivir a caídas de workers sin
ejecutarse dos veces ni liberar la capacidad reservada prematuramente, combine
`openStorageJournal` con `bindStorageJob` (consulte
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Fijación de políticas (`StorageJobPolicy`) y verificación previa de cobertura (`doctor --storage-job`)**:
  fija `project`, `stack`, `job`, `expectedOwner`, hasta `32` destinos únicos
  `(service, role)` (`role` en `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` hexadecimal de 64 caracteres, `startedAt`, `mount`
  absoluto, `maxBytes` positivo) y `maxScratchBytes` opcional. Cualquier fijación de
  `'postgres-data'` requiere una fijación coincidente de `'postgres-wal'` para el mismo
  `service` (y viceversa). Ejecute
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, propiedad del
  invocador, sin enlaces ni permisos de escritura para grupo/otros; mutuamente excluyente con
  `--compare-volumes`) para verificar la cobertura de la política frente a una llamada a
  `OmnitronInfra.observeStorage()` sin reservar espacio ni enviar escrituras
  (`data.jobCoverage` con ordinales de destino basados en 1, `'scratch'`,
  `writeVerified: false` y hallazgo `infra.storage-job` en caso de cobertura incompleta).
- **Invariantes del entorno de ejecución y del sistema de archivos (`openStorageJournal`)**:
  carga `node:sqlite` de forma diferida y requiere **POSIX + `node:sqlite` con
  `enableDefensive` y `StatementSync.prototype.iterate`** (referencia probada:
  **Node.js 24.13.0**). La ruta del diario debe ser una ruta canónica sin enlaces
  simbólicos dentro de un directorio `0700` cuyo propietario sea `process.getuid()`, con
  un archivo de enlace único `0600` (se recomienda `umask 077`) y una `integrityKey`
  estable de 32 bytes almacenada fuera de SQLite (puesta a cero en `close()`). Pase
  `create: true` **una sola vez** durante el aprovisionamiento y omítalo en los arranques
  ordinarios. Todos los metadatos y registros por ranura tienen relleno de ancho fijo y
  están sellados con HMAC-SHA256, de modo que las actualizaciones terminales nunca hagan
  crecer la base de datos al límite de su capacidad y no aparezcan en disco
  identificadores de negocio, propietarios, puntos de montaje ni hashes en texto plano.
- **Capacidad acotada (`StorageJournalFullError`)**: `maxEntries` tiene un valor
  predeterminado de `1024` identificadores de por vida (incluidas las entradas
  liquidadas y revertidas). `store.capacity()` informa `{ limit, used, remaining,
  maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — con `maxEntries = 1024`,
  `maxDatabaseBytes` es `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` es `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) y
  `quotaBytes` es `25.75 MiB`. Agotar el presupuesto de identificadores o la cuota del
  sistema de archivos lanza `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Ejecución, retirada y recuperación con cercado (fencing)**: llame a
  `store.approve(approval)` solo para una operación autorizada no vista previamente,
  persista la `StorageJobKey` devuelta y ejecute `jobs.run(key.id)`. `run(id)` utiliza
  `observedSettlement: true`, verifica el propietario actual, la versión persistida del
  trabajo, la prueba de retirada y la topología de almacenamiento antes de la ejecución, y
  devuelve `{ state: 'reconcile', batch }` ante cualquier resultado incierto. Tras un
  reinicio, vuelva a abrir el diario sin `create: true`, verifique
  `store.matchesApproval(reconstructed, savedKey)` y llame a
  `jobs.reconcile(savedKey.id)` — `reconcile` nunca reserva, envía ni ejecuta trabajo
  nuevo y nunca llama a `approve()`.
  - **`StorageApproval.evidence` y consulta de solo lectura de obligaciones/reclamos**:
    adjunte el campo opcional `evidence: { proofSha256, review }` (ambos SHA-256
    hexadecimales de 64 caracteres en minúsculas) para vincular las aprobaciones al esquema
    `'storage-job/2'` (`+192` bytes de ranura reservados, requeridos textualmente en
    `matchesApproval`; las aprobaciones heredadas siguen siendo `'storage-job/1'`). Use
    `store.readObligation(id, authority)` (`authority`: `storageStatus` + `observeStorage`)
    para inspeccionar una `StorageObligation` evidenciada sin resolver (incluidas las
    reservas vencidas pero aún pendientes) sin emitir, reclamar, enviar ni liquidar, y
    `store.readClaim(key, approval)` para obtener una instantánea local
    `{ deadlineMs, dispatched }` incluso después de que el propietario cierre el ticket
    (el vencimiento nunca borra un reclamo, y ninguno de los dos valores demuestra la
    confirmación de la aplicación).
  - **Guardas de rechazo previo a la aprobación (`OmnitronInfra.guardStorageDecline` y `TrustedJournal.declineUnapproved`):**
    al rechazar un candidato antes de que se confirme `approve()`, adquiera una exclusión
    duradera de espacio de nombres mediante `guardStorageDecline` (`StorageDeclineGuard`,
    vinculada a `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology`
    y `guardBinding` SHA-256), bloqueando `reserve`, `submit`, `declineReady` y el traspaso
    de propietario hasta que se libere con `result: 'declined-unapproved' | 'approval-won'`
    y `receiptDigest` (o se reclame bajo `recovery: { successor, fenceDigest }`). En el
    diario local, `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (escribiendo el estado terminal `'storage-job/declined-unapproved/1'` en la misma ranura
    del diario para competir atómicamente con `approve()`) y
    `store.readUnapprovedDecline(input)` registran y confirman los rechazos previos a la
    aprobación frente a respuestas perdidas.
  - **`store.declineReady(options: StorageDeclineOptions)`**: realiza la transición
    atómica de una entrada `'ready'` no reclamada a `'withdrawn'` (`StorageJobEntry['state']`),
    verifica `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`),
    exige que el `measuredAt` de la observación de retirada sea estrictamente mayor que
    `sampledAfterMs` (reloj del propietario), vincula cualquier guarda previa
    `approval-won` mediante `release?: Readonly<StorageDeclineRelease>`, envía
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`
    y devuelve `true` solo tras confirmar que el controlador registró `declined` en
    `revision + 1` sin recibo de aplicación (`StorageJobJournal.withdrawalDigest?`
    proporciona el resumen de prueba). La falta de acuse de recibo mantiene abierta la
    obligación.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` y asignación exclusiva de sesión de recuperación (`guardStorageRecovery` / `readStorageRecovery`)**:
    liquidación de emergencia de un solo intento para un trabajo versionado, enviado,
    vencido y con confirmación demostrada tras una pérdida inesperada del propietario bajo
    una concesión de ejecución `successor` estrictamente más reciente (época superior e
    idéntico resumen de política raíz). Requiere que `readFence(key)` devuelva un
    `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` hexadecimal de
    64 caracteres, más `permitDigest` cuando se asignó una sesión de recuperación), dos
    observaciones recientes tras el vencimiento del ticket bajo `successor`, una topología
    de almacenamiento sin cambios, y registra un límite inferior duradero `minimumEpoch` en
    el libro mayor. Cuando se crea la sesión receptora durante la recuperación, persista un
    nuevo UUIDv4 y el `StorageRecoveryPermit` completo (incluidos `effectDigest` SHA-256 en
    minúsculas y `sessionDigest` de precisión completa) antes de llamar a
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`, confirme
    `state: 'assigned'` y `storageRecoveryDigest(permit)` mediante
    `readStorageRecovery(permit)`, vincule `permitDigest` en `readFence(key)` y pase
    `permit` a `store.recoverCommitted` (requiriendo una observación estrictamente
    posterior a `recoveryAcquiredMs`), confirme `state: 'settled'`, persista en el receptor
    y luego libere con `{ action: 'release', permit, recovery, snapshot }` utilizando una
    observación reciente posterior a la liquidación hasta que `readStorageRecovery(permit)`
    informe `state: 'released'`. Mientras una guarda de recuperación esté activa, la
    admisión, las guardas de rechazo, `declineReady` (se retiene `declineCheck`) y el
    traspaso de propietario permanecen bloqueados, y los lectores de recuperación
    concurrentes permanecen pasivos.
  - **Recibos de confirmación retenidos (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    habilítelo en un diario **nuevo** estableciendo `retainCommit: true` tanto en
    `StorageJobPolicy` como en `openStorageJournal` (cambia el sello de la política y la
    versión del trabajo; requiere `snapshot.commitReceipts === true` y
    `StorageApproval.evidence` con `proofSha256` + `review`). El controlador reserva 1 de
    **256** ranuras de confirmación compartidas entre retenciones en curso y liquidaciones
    sin acuse de recibo (`paused_capacity` con `reason: 'busy'`, `resource: 'commit limit'`
    cuando está lleno, sin desalojo; la reversión o cancelación libera la ranura, mientras
    que una confirmación ordinaria la reemplaza atómicamente con el resumen de liquidación
    y bloquea `assertDrained()` hasta que se acuse recibo). Incluso después de que comience
    un lote posterior o tras la caída de un propietario (con una concesión `successor`
    explícita), `store.readCommitted({ key, approval, authority, successor? })` realiza dos
    comprobaciones pasivas `storageStatus` de clave exacta (sin mutar la última muestra de
    capacidad) más dos comprobaciones independientes `readReceipt`, y devuelve `{ key,
    outcome: 'committed', settledRevision, successor?, proofSha256, review }`. Confirme
    primero la transacción local de la aplicación y luego llame a
    `authority.acknowledgeStorageCommit(receipt)` en serie (repitiendo solo el último ACK
    exacto por ámbito tras una respuesta perdida).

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
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) se
ejecuta sobre el socket Unix local como un protocolo de custodio explícito utilizando
sellado bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efecto |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime la identidad de clave pública del custodio para el sellado bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprueba un ticket de enlace heredado revisado frente a su resumen de declaración exacto |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sella o aplica una cápsula de enlace aprobada a un nuevo archivo de salida |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket de enlace previamente aprobado |

## Superficie CLI {#cli-surface}

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona toda la infraestructura |
| `omnitron infra down` | Detiene y elimina los contenedores independientes propios por sus ID de Docker observados. Sus volúmenes se conservan. La marca heredada `--volumes` devuelve un error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario del host local o configuración y contenedores observados del stack seleccionado |
| `omnitron infra logs [service] [-f] [-n N]` | Muestra en tiempo real los registros del contenedor |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre la consola PostgreSQL del stack local o ejecuta SQL una vez. El comando devuelve el estado de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre la consola Redis del stack local o ejecuta un comando Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisa, ejecuta o inspecciona migraciones para un stack registrado (incluidas las migraciones de lanzamiento locales preparadas con `--release --ledger`) o ejecuta scripts de migración independientes del espacio de trabajo en orden de dependencia. Consulte [Migraciones de bases de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrea los contenedores independientes propios y reutiliza sus volúmenes existentes. |

Cuando varios stacks tienen el mismo servicio en un host, seleccione explícitamente el stack propietario. La CLI hace coincidir las etiquetas de proyecto y stack y abre el contenedor inspeccionado por su ID. Si falta una base de datos de aplicación dentro del ámbito, el comando finaliza con un error. Para un stack remoto, abra una terminal en su nodo y ejecute el comando allí.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referencia completa: [CLI / Infraestructura](./cli.md#infrastructure).

## Modos de fallo {#failure-modes}

| Síntoma | Causa | Solución |
| ------- | ----- | --- |
| La aplicación queda bloqueada en "waiting for infrastructure" | Servicio crítico en mal estado o con tiempo de espera agotado | `omnitron infra status` para comprobar; aumenta `startupTimeout` |
| `omnitron infra up` informa una colisión de puertos | Dos stacks compiten por el mismo puerto | Usa `portOffsets` en la configuración del stack |
| El reconciliador sigue recreando un contenedor | La imagen cambió, pero la caché está obsoleta | `docker pull` u `omnitron infra reset` |
| Variables de entorno fantasma en la aplicación | Declaración de servicio antigua sin limpiar | El limpiador fantasma lo gestiona automáticamente; vuelve a ejecutar tras la ventana de retención |
| La comprobación de estado pasa, pero la aplicación no puede conectarse | Firewall de red o discrepancia en la red de Docker | Verifica que el contenedor esté en la red correcta; revisa `omnitron infra logs <service>` |

## Antipatrones {#anti-patterns}

- **Codificar `DATABASE_URL` de forma fija en el código de la aplicación.** El propósito del subsistema es inyectarla. Lee `process.env.DATABASE_URL`.
- **Omitir `critical: true` en servicios esenciales.** Sin esto, la aplicación se inicia antes de que la base de datos esté lista y falla de forma abrupta. El valor predeterminado es `true`; déjalo así.
- **Compartir una instancia de `redis` entre desarrollo y staging sin desplazamientos de BD.** Los espacios de claves colisionan. Usa `portOffsets` y `redisDbOffset`.
- **Usar el reinicio del contenedor para limpiar una base de datos.** El reinicio conserva los volúmenes con nombre. Usa el procedimiento de mantenimiento revisado propio de la base de datos para modificar su contenido.
- **Incrustar secretos en plantillas de entorno como literales.** Usa la plantilla `${secret:X}`; el daemon los descifra en el momento de la inyección.
- **Omitir el resolvedor para escribir Docker Compose manualmente.** Las divergencias respecto a `omnitron.config.ts` provocan reinicios continuos en el reconciliador.

## Preparación antes del aprovisionamiento {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** antes de iniciar un entorno. Esto es una observación, no una ejecución en seco de los hooks de la aplicación. Resuelve el plan de infraestructura local utilizando el mismo resolvedor que el aprovisionamiento, sin reservar puertos ni registrar un nuevo propietario.

Los requisitos de bases de datos y buckets inferidos automáticamente se conservan ante anulaciones explícitas de puertos o credenciales. Las declaraciones en conflicto para el mismo contenedor rechazan el plan en lugar de elegir silenciosamente la especificación de la primera aplicación. Un preset de servicio no válido falla en la resolución en lugar de recurrir a un plan heredado diferente. Consulta [Informes de preparación de la consola](./console.md#stacks) para conocer la cobertura y [Códigos de salida de la CLI](./cli.md#stack-management) para la automatización.

## Véase también {#see-also}

- [Configuración](./configuration.md) — donde reside `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referencia de servicios](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitectura](./architecture.md#infrastructure-subsystem) — dónde encaja esto
