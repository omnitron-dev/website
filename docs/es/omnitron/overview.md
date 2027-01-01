---
sidebar_position: 1
id: "es/omnitron/overview"
slug: "/es/docs/omnitron/overview"
title: "Resumen de operaciones"
description: "Usa el supervisor para ejecutar proyectos, gestionar nodos, automatizar tareas y recuperar aplicaciones en infraestructura bajo tu control."
locale: "es"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# Operar con Omnitron {#operating-with-omnitron}

El supervisor de Omnitron gestiona proyectos, procesos, lanzamientos e infraestructura en máquinas bajo tu control. Su CLI, Console y las integraciones de agentes utilizan el mismo plano de control. Una aplicación de Titan también puede ejecutarse directamente bajo Node.js. [Responsabilidades del runtime y del supervisor](../foundations/titan-vs-omnitron.md)

En modo residente, el backend, el propietario y el guardián tienen funciones separadas. La [arquitectura ilustrada](./architecture.md) sigue un comando a través de ellos, explica los campos de ejecución de Console y muestra cómo los nodos forman una flota privada. La [guía de propiedad](../foundations/privacy.md) describe los límites de los datos.

El [registro permite lecturas públicas](../getting-started/package-registry.md#access). Para una instalación global, pasa el registro explícitamente.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Si ya tienes un controlador en ejecución, comienza con las [comprobaciones de estado de solo lectura](./cli.md#check-a-running-node). En una instalación nueva, revisa su configuración antes de ejecutar `omnitron up`. Iniciar el daemon también puede lanzar los stacks configurados.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Cuando la [consola web](./console.md) esté en ejecución, usa `omnitron webapp open` para abrirla. Para ver las nuevas entradas de registro en tiempo real, añade `--follow` al comando de logs.

## Qué obtienes {#what-you-get}

| Capa | Responsabilidad |
| ---- | --------------- |
| **CLI** | Un único punto de entrada `omnitron` para aplicaciones, stacks, despliegues, infraestructura, diagnósticos y actualizaciones del backend. |
| **Daemon** | Plano de control tipado de Netron con estado local duradero. El modo acoplado posee las aplicaciones directamente; el modo residente las mantiene en un propietario independiente. |
| **Orquestador** | Canalización de lanzamiento por aplicación: compilación de TS / carga de módulos / bifurcación de proceso / enlace de DI / inicio del ciclo de vida / observación de archivos en desarrollo |
| **Árbol de procesos** | Un proceso del sistema operativo por cada `IProcessEntry` que declares; ≥ 1 instancias por proceso; reinicio automático con retroceso exponencial |
| **Servicios** | RPC del daemon protegido por roles para autenticación, despliegue, inventario de flota, secretos, infraestructura y diagnósticos. La disponibilidad depende del rol del daemon. |
| **Agent Studio** | Conecta adaptadores a una sala de proyecto, asigna trabajo y conserva notas compartidas. [Trabajar con un equipo](./studio.md#team-room) |
| **Flows** | Previsualiza eventos, revisa una revisión del grafo e inspecciona sus entregas. [Construir un monitor de espacio en disco](./flows.md#disk-space) |
| **Webapp** | Consola de página única con React + Vite — misma superficie RPC; reside en `apps/omnitron/webapp/` |
| **Infraestructura** | Aprovisiona Postgres / Redis / compatible con S3 / contenedores personalizados mediante Docker (desarrollo) o hooks bare-metal (producción) |
| **MCP** | Superficie integrada de Model Context Protocol — permite que los agentes (asistentes de IDE, bots de CI) lean el estado y disparen operaciones |

## Cuándo usar Omnitron {#when-you-reach-for-omnitron}

- **Ejecutar un proyecto.** Registra un repositorio, elige sus aplicaciones y declara un stack para cada entorno. [Proyectos y stacks](./projects.md)
- **Gestionar un nodo o una flota.** Sigue un comando de ciclo de vida a través del backend y el propietario, y luego inspecciona el host que realmente lo ejecutó. [Arquitectura de nodos](./architecture.md)
- **Delegar o automatizar trabajo.** Asigna a un equipo de proyecto una tarea acotada en [Studio](./studio.md#team-room), o conecta un evento de host a un [flujo](./flows.md) revisado explícitamente.
- **Investigar un fallo.** [Rastrea una advertencia de salud en Console](./console.md#read-a-warning) y compara la aplicación con sus observaciones más recientes. [Diagnósticos operativos](./diagnostics.md)

## El modelo mental {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

El diagrama muestra el **modo residente**: el propietario conserva las aplicaciones mientras el guardián reemplaza al backend. En el modo acoplado predeterminado, el backend también posee el ciclo de vida de la aplicación. Pasar del modo acoplado al modo residente requiere un reinicio inicial de la aplicación; los traspasos posteriores a un backend compatible pueden preservar esos procesos. Consulta [reemplazo del backend](./backend-handoff.md).

Las invocaciones ordinarias de la CLI son clientes RPC de corta duración. Los comandos de seguimiento y observación mantienen su conexión o bucle de sondeo durante todo el tiempo que el operador lo necesite.

## Estructura del sistema de archivos {#filesystem-layout}

De forma predeterminada, Omnitron almacena sus archivos del plano de control en `~/.omnitron/`. `OMNITRON_HOME` selecciona otro directorio de instancia. Esta es una estructura representativa:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket privado de gestión
- `daemon.pid` — Identidad del proceso del backend
- `data/`
  - `daemon-state.db` — Registros, almacén de secretos cifrados (`state_kv`), intención de ejecución y estado persistido
  - `application-logs.sqlite` — Diario de entrega de registros de aplicaciones
  - `backend-logs.sqlite` — Diario de entrega de registros del backend
- `runtime/`
  - `releases/` — Runtimes del backend verificados e instalados
- `execution/` — Archivos de control del propietario residente y del guardián
- `secrets.enc` — Archivo heredado de importación de secretos de un solo uso (se migra a `daemon-state.db` y se desvincula en la primera carga)
- `logs/`
  - `omnitron.log` — Registro del backend
  - `omnitron.error.log` — Errores del backend
- `projects/` — Estado de proyectos y stacks, incluidos los archivos históricos de registros de aplicaciones
- `backups/` — Volcados de bases de datos y archivos de recursos capturados
:::

El almacén de estado actual es SQLite; `state.json` es únicamente una fuente de importación para instalaciones antiguas. Las copias de seguridad usan `backups/` bajo el `OMNITRON_HOME` seleccionado; no existe un ajuste independiente para el directorio de copias de seguridad. Las compilaciones de proyectos, los volúmenes de contenedores y las definiciones de servicios nativos tienen sus propias ubicaciones. La [guía de observabilidad](./observability.md#putting-it-together--what-the-daemon-stores) distingue el almacenamiento de consultas de los diarios de entrega y los archivos históricos de registros.

## Endpoints predeterminados {#default-endpoints}

| Plano | Endpoint | Propósito |
| ----- | -------- | --------- |
| Gestión | `unix://~/.omnitron/daemon.sock` (modo `0o600`, solo propietario) | CLI ↔ daemon — servicio `OmnitronDaemon` + el resto de los servicios integrados |
| TCP | `tcp://127.0.0.1:9700` de forma predeterminada | RPC del daemon autenticado; configura la dirección de enlace para acceso remoto |
| Console | `http://localhost:9800` de forma predeterminada | Interfaz de navegador; la publicación y los endpoints del backend siguen la puerta de enlace configurada |

El socket Unix es el **límite de confianza**: los permisos de archivo exclusivos para el propietario hacen que las llamadas locales de la CLI tengan autenticación implícita. TCP y HTTP requieren JWT.

## Un `omnitron.config.ts` mínimo {#a-minimal-omnitronconfigts}

El único archivo de configuración en la raíz del repositorio:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

El `bootstrap.ts` de cada aplicación exporta un `defineSystem(...)` que declara los **procesos** (un proceso del sistema operativo por cada `IProcessEntry`).

## Cómo se inicia una aplicación {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Cada `IProcessEntry` declarado en `defineSystem(...)` se convierte en exactamente un fork (o un pool cuando `instances > 1`). El proceso hijo importa **únicamente** el archivo de ese módulo —sin volver a cargar el bootstrap completo— para que las dependencias permanezcan aisladas por proceso.

## Multiproyecto / multistack {#multi-project--multi-stack}

Un **proyecto** posee uno o más **stacks**. Cada stack selecciona la configuración de la aplicación, la infraestructura y la ubicación para un entorno:

| Proyecto | Stack | Aplicaciones |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Los comandos orientados a stacks (`omnitron stack status <project> <stack>`) operan sobre ese stack. Los entornos pueden compartir un nodo o apuntar a nodos distintos; siguen siendo configuraciones del mismo proyecto. Consulta [proyectos y stacks](./projects.md) para ver los comandos de ubicación y ciclo de vida.

## Observabilidad integrada {#built-in-observability}

El supervisor captura el estado y la salida de los procesos. Las señales adicionales dependen de la instrumentación de la aplicación y de los recolectores configurados:

| Señal | Dónde |
| ----- | ----- |
| Salida de la aplicación y registros estructurados | Captura duradera y archivos rotados por aplicación; consulta [registros](./observability.md#logs) |
| Métricas por proceso | Agregadas por el daemon, expuestas vía RPC + texto de Prometheus |
| Sondas de salud | Comprobaciones proporcionadas por la aplicación y sondas de disponibilidad declaradas |
| Seguimiento de fallos | Conteo de reinicios, último error, estado de retroceso |
| Trazas distribuidas | Trazado de aplicación y recolectores configurados |

Tanto la CLI como la webapp leen estos datos a través del daemon; no hay que desplegar un agente de métricas independiente.

## Aplicación web (Omnitron Console) {#webapp-omnitron-console}

La consola es una SPA con React + Vite + MUI que reside en `apps/omnitron/webapp/` y se comunica con el daemon a través de `@omnitron-dev/prism/netron` (`createMultiBackendClient`). Te ofrece:

- Vista de proyecto + stack con tarjetas de estado por aplicación
- Flujos de registros en vivo con filtrado
- Gráficos de métricas (CPU / RSS / latencia del event-loop / latencia RPC)
- Sondas de salud e historial de reinicios
- Inventario de infraestructura (contenedores Docker)
- Vista de flota a través de daemons remotos

(Los secretos del almacén cifrado se gestionan mediante `omnitron secret` en la CLI o mediante MCP local, en lugar de usar un editor en el navegador.)

El paquete publicado incluye los recursos de Console. `omnitron webapp start` concilia la puerta de enlace de servicio; `omnitron webapp open` abre la dirección configurada. `omnitron webapp build` está pensado para una copia del código fuente. Para desarrollo, ejecuta `pnpm dev` en `apps/omnitron/webapp/` para iniciar un servidor de desarrollo de Vite con HMR.

→ Referencia completa de la aplicación web: [console](./console.md).

## Compatibilidad {#compatibility}

| Componente | Requisito |
| ---------- | --------- |
| Node.js | Usa un runtime compatible de la [referencia de compatibilidad](../reference/compatibility.md); las dependencias nativas están cualificadas para el Node y el SO de destino |
| SO | macOS, Linux. Windows funciona para la CLI y los comandos sin supervisor; el daemon asume sockets Unix |
| Docker | Requerido para los comandos `infra` (aprovisionamiento de Postgres / Redis / etc.) |
| Bun / Deno | Las aplicaciones pueden ejecutarse en Bun/Deno individualmente, pero el daemon espera Node |

## Próximos pasos {#where-to-go-next}

- **Análisis profundo de la arquitectura:** [Arquitectura](./architecture.md) — cada componente, cada plano, cada flujo de datos.
- **Referencia de la CLI:** [CLI](./cli.md) — cada comando, cada opción.
- **Funcionamiento interno del daemon:** [Daemon](./daemon.md) — PID, almacén de estado, planificador, ciclo de vida.
- **Orquestador:** [Orquestador](./orchestrator.md) — bootstrap, observador de archivos, resolvedor de dependencias.
- **Servicios RPC:** [Referencia de servicios](./services-reference.md) — todos los servicios integrados y sus métodos.
- **Interfaz de Console:** [Console](./console.md).
