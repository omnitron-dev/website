---
sidebar_position: 15
id: "es/omnitron/mcp"
slug: "/es/docs/omnitron/mcp"
title: "MCP + Base de conocimiento"
description: "Integración de agentes de IA mediante Model Context Protocol — herramientas de kb y gestión."
locale: "es"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + base de conocimiento {#mcp-knowledge-base}

Omnitron incluye un servidor de Model Context Protocol que expone
**dos superficies** a los agentes de IA (Claude, asistentes de IDE, bots de CI,
agentes de revisión de código):

1. **Base de conocimiento** — búsqueda semántica y de texto completo en todo
   el repositorio, además de acceso estructurado a superficies de API, módulos,
   patrones y errores frecuentes (*gotchas*).
2. **Plano de gestión** — aplicaciones, infraestructura, monitoreo, secretos,
   copias de seguridad, despliegues y pipelines mediante el catálogo de herramientas MCP implementado. Las operaciones exclusivas de la CLI siguen siendo exclusivas de la CLI.

Verificado respecto a `apps/omnitron/src/mcp/` y
`apps/omnitron/src/commands/kb.ts`.

El servidor de gestión actual sobre stdio se conecta a través del socket Unix administrativo del propietario del daemon. Solo es adecuado para un host de agente local de confianza. Filtrar las herramientas visibles en ese host no constituye delegación del lado del servidor. Consulta [Agentes y operaciones delegadas](./agents.md) antes de integrar un agente en una Console multiusuario.

## Iniciar el servidor {#starting-the-server}

```bash
omnitron kb mcp
```

Eso es todo. El servidor se ejecuta sobre stdio (el formato de transferencia de MCP) y
permanece en ejecución hasta que el cliente cierra el flujo. La configuración del host
del agente suele conectarlo así:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

La configuración exacta varía según el host (Claude Desktop, complementos de IDE,
agentes personalizados).

## Qué ve el agente {#what-the-agent-sees}

Dos superficies, registradas de forma condicional según lo que esté disponible:

| Grupo de herramientas | Requiere | Cuando no está disponible |
| ---------- | -------- | ---------------- |
| `kb.*` | KB indexada (`omnitron kb index`) | "Ejecuta `omnitron kb index` primero" |
| `apps.*` | Daemon en ejecución | "Ejecuta `omnitron up` para iniciar el daemon" |
| `infra.*` | Daemon en ejecución | (igual) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon en ejecución | (igual) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon en ejecución | (igual) |

Cuando una dependencia no está disponible, los nombres de herramientas correspondientes permanecen visibles como stubs **UNAVAILABLE**. Al invocar una, devuelve un error que explica cómo iniciar el daemon o indexar la KB. Los datos faltantes no se presentan como un resultado vacío exitoso.

## Herramientas de KB {#kb-tools}

| Herramienta | Propósito |
| ---- | ------- |
| `kb.query` | Búsqueda híbrida semántica y de texto completo sobre el conocimiento del código. Preguntas abiertas. |
| `kb.get_api` | Superficie de API de una clase / interfaz / tipo — firmas, decoradores, miembros, herencia |
| `kb.get_module` | Información de módulo: resumen, especificaciones, dependencias, dependientes, errores frecuentes |
| `kb.repo_map` | Mapa de arquitectura comprimido (2-5K tokens). **Empieza aquí para orientarte.** |
| `kb.get_pattern` | Un patrón de desarrollo con nombre y código |
| `kb.list_patterns` | Todos los patrones disponibles |
| `kb.get_gotchas` | Problemas conocidos y advertencias críticas (esencial antes de modificar código poco familiar) |
| `kb.search_symbols` | Buscar clases / interfaces / tipos por nombre o tipo |
| `kb.dependencies` | Grafo de dependencias de un módulo — dependencias directas y dependientes |
| `kb.index` | Disparar una reindexación (incremental o completa) desde el agente |
| `kb.status` | Estado del índice y conteo de entradas |

Los agentes suelen empezar con `kb.repo_map` (orientarse), luego
`kb.query` (encontrar) y después `kb.get_api` (verificar la firma) antes
de realizar cambios.

## Herramientas de gestión — aplicaciones {#management-tools--apps}

| Herramienta | Efecto |
| ---- | ------ |
| `apps.list` | Inventario de aplicaciones gestionadas |
| `apps.start` | Iniciar una aplicación por nombre |
| `apps.stop` | Detener una aplicación (cierre ordenado + forzado opcional) |
| `apps.restart` | Detener + iniciar |
| `apps.status` | Resumen global del daemon |
| `apps.logs` | Seguir los registros recientes (líneas + nivel + grep) |
| `apps.scale` | Redimensionar el pool explícito `process` en `name` a `count` instancias hasta el reinicio |
| `apps.inspect` | Diagnóstico detallado para una aplicación |

`apps.scale` requiere los tres campos: `name`, `process` y un entero positivo
`count`. Solo modifica un pool declarado existente; las aplicaciones clásicas y
los singletons lo rechazan. El valor devuelto `ProcessInfoDto.processes` contiene el tamaño
observado del pool seleccionado. La configuración permanece sin cambios, el reinicio restaura su
tamaño inicial y el escalado automático puede ajustarlo posteriormente. El propietario
actual debe admitir `processPoolResize@1`; una actualización solo del backend no actualiza
a ese propietario. Si el resultado de una RPC es desconocido, inspecciona el proceso antes de reintentar.

## Herramientas de gestión — infraestructura {#management-tools--infra}

| Herramienta | Efecto |
| ---- | ------ |
| `infra.status` | Estado completo de la infraestructura: contenedores, imágenes, puertos, salud |
| `infra.containers` | Inventario de contenedores gestionados |
| `infra.connection` | Host / puerto / credenciales resueltas para un servicio lógico |
| `infra.start` / `infra.stop` | Iniciar o detener un contenedor gestionado |
| `infra.logs` | Seguir los registros de un contenedor |
| `infra.log_stats` | Contadores de ingesta de registros (almacenados, descartados, en búfer) |

> No existen `infra.psql` ni `infra.redis`. Ambos figuraban aquí
> y ambos invocaban RPC que no existen; no hay ningún servicio que
> ejecute una sentencia SQL arbitraria o un comando de Redis, y añadir
> uno accesible por quienquiera con quien hable el agente es una decisión del
> operador y no un vacío por cubrir. Usa `omnitron infra psql` en
> el host, donde el radio de impacto corresponde a la persona que lo escribe.
>
> El aprovisionamiento (`infra.up` / `infra.down`) también es exclusivo de la CLI:
> inicia y detiene contenedores para un stack completo, lo cual no es
> algo que deba entregarse a un agente por defecto.

## Herramientas de gestión — monitoreo {#management-tools--monitoring}

| Herramienta | Efecto |
| ---- | ------ |
| `monitoring.snapshot` | Métricas acotadas, resumen de alertas y evidencia de pérdida de ingesta; las fuentes parciales son explícitas |
| `metrics.series` | Nombres explícitos de aplicaciones/métricas y una ventana histórica acotada |
| `alerts.active` | Leer hasta 100 alertas activas sin confirmarlas (*acknowledge*) |
| `health.check` | Sondeos activos para una aplicación, o toda la plataforma cuando se omite `app` |
| `metrics.get` | Instantánea agregada de métricas |
| `metrics.app` | Métricas por aplicación |
| `logs.query` | Registros almacenados. El filtro de texto completo es `search`; pagina con `limit` / `offset` |
| `logs.tail` | Las entradas más recientes, de la más antigua a la más reciente — consulta periódica para tiempo casi real |
| `logs.stats` | Conteos exactos de registros almacenados; puede escanear un archivo grande, así que evita consultas frecuentes |

## Herramientas de gestión — plano de control {#management-tools--control-plane}

| Herramienta | Efecto |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo de vida del stack |
| `project.list` / `project.scan` / `project.apps` | Registro de proyectos |
| `secret.list` / `secret.get` / `secret.set` | Gestión de secretos |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Copias de seguridad de base de datos |
| `deploy.history` | Registros heredados de operaciones de aplicaciones conservados; despliega mediante `stack.start` con un `release` explícito |
| `fleet.status` / `fleet.summary` | Nodos y conteos de la flota |
| `k8s.pods` / `k8s.scale` | Pods de Kubernetes + escalado |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatización Xec de administrador; `pipeline.run` y `pipeline.prepare` requieren `expectedRevision` de la definición revisada |

No se ofrecen, y de forma deliberada: `stack.create` (la creación de stacks es
`omnitron stack create`, y hacerlo mal deja infraestructura huérfana), `deploy.build`, `cluster.status`,
`fleet.health` y las dos herramientas `webapp.*` — la consola se
gestiona mediante un comando CLI que ejecuta Docker localmente, sin ningún
servicio detrás.

Usa la respuesta registrada de `tools/list` como catálogo en vivo. Depende de los servicios del daemon y de la KB disponibles para este proceso. Los manejadores tipados invocan métodos RPC existentes en lugar de asumir que cada comando CLI tiene un endpoint de servicio.

Consulta [evidencia de monitoreo acotada](./observability.md#bounded-queries-and-agent-evidence) y [automatización Xec](./automation.md) para conocer los límites, la autoridad y el comportamiento de cancelación.

## Ciclo de vida del índice KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

El índice reside en `~/.omnitron/kb.db` (SurrealKV). Esquema:

- **Símbolos** — clases, interfaces, tipos, funciones, enumeraciones
- **Módulos** — paquetes con resumen, dependencias y errores frecuentes
- **Patrones** — recetas canónicas de desarrollo
- **Gotchas** — problemas conocidos por módulo
- **Docs** — documentación extensa en Markdown indexada junto con los símbolos

La búsqueda híbrida combina:
- Texto completo BM25 sobre nombres + documentación
- Embeddings semánticos (cuando están disponibles) para consultas de tipo «pregunta abierta»

Ambos índices se actualizan durante `omnitron kb index`.

## Estrategia de indexación para un monorepo {#indexing-strategy-for-a-monorepo}

La reindexación es incremental por defecto (con caché de manifiesto), por lo que un
simple `omnitron kb index` tras un lote de ediciones es económico — intégralo
en un hook pre-commit o ejecútalo manualmente cuando hayas cambiado
superficies públicas. Para lecturas de CI / producción:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La reindexación completa es idempotente y acotada — normalmente tarda minutos
incluso en repositorios grandes.

La variable de entorno `OMNITRON_ROOT` selecciona la raíz indexada (por defecto `cwd`).
Útil cuando se ejecuta el servidor MCP desde fuera del directorio del
proyecto.

## Creación de herramientas (extender MCP) {#tool-authoring-extend-mcp}

Las herramientas se ubican en `apps/omnitron/src/mcp/tool-groups/`. Cada
grupo exporta una fábrica:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Regístrala en el comando `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

La interfaz de definición de herramientas es `IMcpToolDef` (en
`apps/omnitron/src/mcp/types.ts`). Las fábricas de grupos de herramientas del daemon
(`createAppsTools`, `createInfraTools`, `createMonitoringTools`,
`createManagementTools`) reciben un `DaemonClient` tipado y resuelven los servicios RPC
objetivo mediante `await client.service<T>(serviceName)` (solo `createKbTools` recibe
un `kbService: any` con tipado laxo). Los manejadores devuelven un objeto sin procesar
o una cadena — `McpBridge` le aplica `JSON.stringify` y lo envuelve
en el sobre `{ content: [...] }`; no construyas ese sobre
por tu cuenta o producirás una doble codificación.

El campo `description` es **lo que lee el agente para decidir
si invoca la herramienta**. Hazlo específico.

## Buenas prácticas para herramientas invocables por agentes {#best-practices-for-agent-callable-tools}

- **Operaciones atómicas.** Una herramienta, un resultado — no agrupes
  «deploy + scale + restart» en una sola herramienta.
- **Idempotentes siempre que sea posible.** Los agentes reintentan ante fallos
  transitorios; las herramientas no idempotentes provocan errores de doble ejecución.
- **Esquemas de entrada estrictos.** Esquema JSON con restricciones `required` y
  `enum` — reduce los modos de fallo del agente.
- **Errores descriptivos.** Cuando una herramienta falle, devuelve un mensaje
  claro para que el agente pueda recuperarse (por ejemplo, «App not found.
  Available: api, worker, scheduler.»).
- **Patrón leer antes de escribir.** Expón un `list` / `status` por cada
  `do` — los agentes verifican antes de actuar.
- **Limita los efectos secundarios peligrosos.** Las herramientas que mutan o sobrescriben
  datos persistentes (`backup.restore`, `stack.stop`) deben requerir
  indicadores de confirmación explícitos o resúmenes (*digests*) revisados.

## Modelo de autenticación {#auth-model}

El servidor MCP **hereda la confianza del socket Unix local**. El
comando `kb mcp` no acepta opciones de conexión — siempre construye un
cliente local del daemon (`createDaemonClient()`) que se comunica con
`~/.omnitron/daemon.sock`. Si el proceso del agente puede alcanzar ese
socket, se ejecuta como administrador (el mismo modelo que la CLI). Un proceso distinto
ejecutado como otro usuario del sistema operativo → otro daemon →
otro alcance.

> **Actualmente no existe transporte MCP remoto/TCP.** `kb mcp` no tiene
> opción `--daemon-url` ni `--token`; el servidor no puede apuntar a un
> daemon remoto. Para operar un host remoto, ejecuta el servidor MCP **en
> ese host** (mediante una sesión SSH o dentro de su contenedor) para que
> alcance allí el socket local, y limita el acceso a nivel de sistema operativo del agente
> en consecuencia.

Ajusta el poder del agente a su alcance esperado. Dado que el acceso al socket local
equivale en la práctica a administrador, el control más sólido es *dónde*
ejecutas el servidor MCP y el daemon de *qué* host puede alcanzar.

## Flujos de trabajo comunes de agentes {#common-agent-workflows}

### "¿Qué hace X?" {#what-does-x-do}

1. `kb.repo_map` → orientarse
2. `kb.query "X"` → encontrar entradas relevantes
3. `kb.get_api "X"` o `kb.get_module "X"` → detalles
4. El agente responde a partir de los resultados

### "¿Está saludable la plataforma?" {#is-the-platform-healthy}

1. `apps.status` → resumen del daemon
2. `health.check` → estado de salud compuesto
3. `metrics.get` → agregado de CPU/memoria
4. `apps.logs` → filtro de errores recientes
5. El agente resume

### "Corregir este despliegue fallido" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (y `stack.status` para el estado del stack en vivo) → qué falló
2. `apps.logs <appName> --level error --grep deploy` → contexto
3. `kb.get_gotchas <appName>` → problemas conocidos
4. `apps.inspect <appName>` → estado en vivo
5. El agente propone la solución; el operador confirma

### "Crear la estructura base de una nueva aplicación" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → estructura canónica
2. `kb.get_module "<related-app>"` → ejemplo similar
3. El agente genera los archivos; el operador revisa

## Costo y latencia {#cost-and-latency}

- Las **llamadas a herramientas** hacia el daemon son prácticamente gratuitas (RPC por socket Unix).
- Las **consultas a la KB** con búsqueda semántica cargan modelos de embeddings: el arranque en frío añade 1-2 s; las consultas posteriores toman menos de un segundo.
- **El servidor MCP en sí** es ligero (~50-100 MB residentes).

Ejecútalo como un proceso auxiliar de larga duración junto a tu sesión de agente; reiniciarlo en cada prompt añade una latencia notable.

## Antipatrones {#anti-patterns}

- **Ejecutar el servidor MCP junto a un socket de daemon en producción** sin considerarlo detenidamente. El acceso por socket local es administrativo: mantén el servidor en hosts de desarrollo o staging, o protege las herramientas destructivas tras la confirmación del operador, ya que actualmente no existe alcance de roles por token para la superficie MCP.
- **Omitir `kb index`** en CI antes de una revisión de código basada en MCP. Una KB desactualizada hace que los agentes se equivoquen con total seguridad.
- **Herramientas que realizan múltiples acciones de forma atómica.** El agente no puede reintentar éxitos parciales; el daemon termina con un estado aplicado a medias.
- **Herramientas que mutan sin listar primero.** Los agentes trabajan mejor cuando pueden ver el estado actual antes de actuar.
- **Herramientas genéricas de "ejecutar SQL" / "ejecutar comando".** Tienen un radio de impacto amplio, son difíciles de auditar y difíciles de usar correctamente para el agente. Las herramientas específicas de dominio y acotadas son superiores.

## Véase también {#see-also}

- [CLI / Base de conocimiento](./cli.md#knowledge-base-mcp)
- [Configuración](./configuration.md) — configuración del daemon
- [Daemon / Flujo de autenticación](./daemon.md#auth-flow) — modelo de confianza por socket Unix local
- [Buenas prácticas](./best-practices.md)
