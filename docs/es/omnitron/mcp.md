---
sidebar_position: 15
id: "es/omnitron/mcp"
slug: "/es/docs/omnitron/mcp"
title: "MCP + Base de conocimiento"
description: "Integración de agentes de IA mediante Model Context Protocol — base de conocimiento y herramientas de gestión."
locale: "es"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + base de conocimiento {#mcp-knowledge-base}

Omnitron incluye un servidor Model Context Protocol que expone
**dos superficies** a los agentes de IA (Claude, asistentes de IDE, bots de CI,
agentes de revisión de código):

1. **Base de conocimiento** — búsqueda semántica y de texto completo en todo el
   código base, además de acceso estructurado a superficies de API, módulos,
   patrones y errores frecuentes.
2. **Plano de gestión** — aplicaciones, infraestructura, monitorización, secretos,
   copias de seguridad, despliegues y pipelines mediante el catálogo de herramientas MCP implementado. Las operaciones exclusivas de CLI siguen siendo exclusivas de CLI.

Verificado con `apps/omnitron/src/mcp/` y
`apps/omnitron/src/commands/kb.ts`.

El servidor de gestión actual sobre stdio se conecta a través del socket Unix administrativo del propietario del daemon. Solo es adecuado para un host de agente local de confianza. Filtrar las herramientas visibles en ese host no equivale a una delegación del lado del servidor. Consulta [Agentes y operaciones delegadas](./agents.md) antes de integrar un agente en una Console multiusuario.

## Iniciar el servidor {#starting-the-server}

```bash
omnitron kb mcp
```

Eso es todo. El servidor se ejecuta sobre stdio (el formato de transmisión MCP) y
sigue funcionando hasta que el cliente cierra el flujo. La configuración del host
de agente suele conectarlo así:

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
| `kb.*` | KB indexada (`omnitron kb index`) | "Ejecuta primero `omnitron kb index`" |
| `apps.*` | Daemon en ejecución | "Ejecuta `omnitron up` para iniciar el daemon" |
| `infra.*` | Daemon en ejecución | (igual) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon en ejecución | (igual) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon en ejecución | (igual) |

Cuando una dependencia no está disponible, los nombres de herramientas correspondientes permanecen visibles como stubs **UNAVAILABLE**. Llamar a una devuelve un error que explica cómo iniciar el daemon o indexar la KB. Los datos faltantes no se presentan como un resultado vacío exitoso.

## Herramientas de KB {#kb-tools}

| Herramienta | Propósito |
| ---- | ------- |
| `kb.query` | Búsqueda híbrida semántica y de texto completo sobre el conocimiento del código. Preguntas abiertas. |
| `kb.get_api` | Superficie de API de una clase / interfaz / tipo — firmas, decoradores, miembros, herencia |
| `kb.get_module` | Información del módulo: resumen, especificaciones, dependencias, dependientes, errores frecuentes |
| `kb.repo_map` | Mapa de arquitectura comprimido (2-5K tokens). **Empieza aquí para orientarte.** |
| `kb.get_pattern` | Un patrón de desarrollo con nombre y código |
| `kb.list_patterns` | Todos los patrones disponibles |
| `kb.get_gotchas` | Errores conocidos y advertencias críticas (esencial antes de modificar código desconocido) |
| `kb.search_symbols` | Buscar clases / interfaces / tipos por nombre o tipo |
| `kb.dependencies` | Grafo de dependencias de un módulo — dependencias directas + dependientes |
| `kb.index` | Iniciar una reindexación (incremental o completa) desde el agente |
| `kb.status` | Estado del índice, conteos de entradas y marca de tiempo de la última indexación |

Los agentes suelen empezar con `kb.repo_map` (orientarse), luego
`kb.query` (buscar) y después `kb.get_api` (verificar la firma) antes de
hacer cambios.

## Herramientas de gestión — aplicaciones {#management-tools--apps}

| Herramienta | Efecto |
| ---- | ------ |
| `apps.list` | Inventario de aplicaciones gestionadas |
| `apps.start` | Iniciar una aplicación por nombre |
| `apps.stop` | Detener una aplicación (cierre ordenado + forzado opcional) |
| `apps.restart` | Detener + iniciar |
| `apps.status` | Resumen general del daemon |
| `apps.logs` | Seguir los registros recientes (líneas + nivel + grep) |
| `apps.scale` | Redimensionar el grupo explícito `process` en `name` a `count` instancias hasta el reinicio |
| `apps.inspect` | Diagnóstico profundo de una aplicación |

`apps.scale` requiere los tres campos: `name`, `process` y un entero positivo
`count`. Solo modifica un grupo declarado existente; las aplicaciones clásicas y
los singletons lo rechazan. El `ProcessInfoDto.processes` devuelto contiene el tamaño
observado del grupo seleccionado. La configuración no cambia, el reinicio restaura su
tamaño inicial y el escalado automático puede ajustarlo posteriormente. El propietario actual
debe admitir `processPoolResize@1`; una actualización solo del backend no actualiza
ese propietario. Si se desconoce el resultado de una RPC, inspecciona el proceso antes de reintentar.

## Herramientas de gestión — infraestructura {#management-tools--infra}

| Herramienta | Efecto |
| ---- | ------ |
| `infra.status` | Estado completo de la infraestructura: contenedores, imágenes, puertos, salud |
| `infra.containers` | Inventario de contenedores gestionados |
| `infra.connection` | Host / puerto / credenciales resueltos para un servicio lógico |
| `infra.start` / `infra.stop` | Iniciar o detener un contenedor gestionado |
| `infra.logs` | Ver los registros recientes de un contenedor |
| `infra.log_stats` | Contadores de ingesta de registros (almacenados, descartados, en búfer) |

> No existe `infra.psql` ni `infra.redis`. Ambos figuraban aquí
> y ambos llamaban a RPCs que no existen; no hay ningún servicio que
> ejecute una sentencia SQL arbitraria o un comando de Redis, y añadir
> uno accesible para quien interactúe con el agente es una decisión del
> operador, no un vacío por cubrir. Usa `omnitron infra psql` en
> el host, donde el radio de impacto se limita a la persona que lo escribe.
>
> El aprovisionamiento (`infra.up` / `infra.down`) también es exclusivo de CLI:
> inicia y detiene contenedores para todo un stack, lo cual no conviene
> entregar por defecto a un agente.

## Herramientas de gestión — monitorización {#management-tools--monitoring}

| Herramienta | Efecto |
| ---- | ------ |
| `monitoring.snapshot` | Métricas acotadas, resumen de alertas y evidencia de pérdida de ingesta; las fuentes parciales son explícitas |
| `metrics.series` | Nombres explícitos de aplicaciones/métricas y una ventana histórica acotada |
| `alerts.active` | Leer hasta 100 alertas activas sin reconocerlas |
| `health.check` | Sondas activas para una aplicación, o para toda la plataforma si se omite `app` |
| `metrics.get` | Instantánea agregada de métricas |
| `metrics.app` | Métricas por aplicación |
| `logs.query` | Registros almacenados. El filtro de texto completo es `search`; pagina con `limit` / `offset` |
| `logs.tail` | Las entradas más recientes, de la más antigua a la más nueva — consulta periódica en casi tiempo real |
| `logs.stats` | Conteos exactos de registros almacenados; puede escanear un archivo grande, así que evita consultas frecuentes |

## Herramientas de gestión — plano de control {#management-tools--control-plane}

| Herramienta | Efecto |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo de vida del stack |
| `project.list` / `project.scan` / `project.apps` | Registro de proyectos |
| `secret.list` / `secret.get` / `secret.set` | Gestión de secretos |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Copias de seguridad de bases de datos |
| `deploy.history` | Registros heredados retenidos de operaciones de aplicaciones; despliega mediante `stack.start` con un `release` explícito |
| `fleet.status` / `fleet.summary` | Nodos de la flota y conteos |
| `k8s.pods` / `k8s.scale` | Pods de Kubernetes + escalado |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | Automatización Xec de administrador; ejecutar requiere `expectedRevision` de la definición revisada |

No se ofrecen, y de forma deliberada: `stack.create` (la creación de stacks es
`omnitron stack create`, y hacerlo mal deja infraestructura
huérfana), `deploy.build`, `cluster.status`,
`fleet.health` y las dos herramientas `webapp.*` — la consola se
gestiona mediante un comando de CLI que ejecuta Docker localmente, sin ningún
servicio detrás.

Usa la respuesta registrada de `tools/list` como catálogo en vivo. Depende de los servicios del daemon y de la KB disponibles para este proceso. Los manejadores tipados llaman a métodos RPC existentes en lugar de asumir que cada comando de CLI tiene un endpoint de servicio.

Consulta [evidencia de monitorización acotada](./observability.md#bounded-queries-and-agent-evidence) y [automatización Xec](./automation.md) para conocer los límites, la autoridad y el comportamiento de cancelación.

## Ciclo de vida del índice de KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

El índice reside en `~/.omnitron/kb.db` (SurrealKV). Esquema:

- **Symbols** — clases, interfaces, tipos, funciones, enumeraciones
- **Modules** — paquetes con resumen, dependencias y errores frecuentes
- **Patterns** — recetas canónicas de desarrollo
- **Gotchas** — errores conocidos por módulo
- **Docs** — markdown de formato largo indexado junto con los símbolos

La búsqueda híbrida combina:
- Texto completo BM25 sobre nombres + documentación
- Embeddings semánticos (cuando están disponibles) para consultas del tipo
  «pregunta abierta»

Ambos índices se actualizan durante `omnitron kb index`.

## Estrategia de indexación para un monorepo {#indexing-strategy-for-a-monorepo}

La reindexación es incremental por defecto (con caché de manifiesto), por lo que un
simple `omnitron kb index` tras un lote de ediciones resulta económico — intégralo
en un hook pre-commit o ejecútalo manualmente cuando hayas cambiado
superficies públicas. Para lecturas de CI / producción:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La reindexación completa es idempotente y acotada — normalmente tarda minutos
incluso en códigos base grandes.

La variable de entorno `OMNITRON_ROOT` selecciona la raíz indexada (por defecto `cwd`).
Útil cuando se ejecuta el servidor MCP desde fuera del directorio del proyecto.

## Creación de herramientas (extender MCP) {#tool-authoring-extend-mcp}

Las herramientas residen en `apps/omnitron/src/mcp/tool-groups/`. Cada
grupo exporta una fábrica:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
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
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Regístrala en el comando `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

La interfaz de definición de herramientas es `IMcpToolDef` (en
`apps/omnitron/src/mcp/types.ts`); las fábricas de grupo existentes
(`createKbTools`, `createAppsTools`, …) reciben el cliente o servicio
correspondiente como un `any` de tipado laxo. Los manejadores devuelven un objeto
o cadena sin procesar — `McpBridge` le aplica `JSON.stringify` y lo envuelve
en el sobre `{ content: [...] }`; no construyas ese sobre manualmente
o provocarás una doble codificación.

El campo `description` es **lo que lee el agente para decidir
si llama a la herramienta**. Hazlo específico.

## Buenas prácticas para herramientas invocables por agentes {#best-practices-for-agent-callable-tools}

- **Operaciones atómicas.** Una herramienta, un resultado — no agrupes
  «desplegar + escalar + reiniciar» en una sola herramienta.
- **Idempotencia siempre que sea posible.** Los agentes reintentan ante fallos
  transitorios; las herramientas no idempotentes provocan errores de doble ejecución.
- **Esquemas de entrada estrictos.** Esquema JSON con restricciones `required` y
  `enum` — reduce los modos de fallo del agente.
- **Errores descriptivos.** Cuando una herramienta falle, devuelve un mensaje
  claro para que el agente pueda recuperarse (por ejemplo, «App not found.
  Available: api, worker, scheduler.»).
- **Patrón de lectura antes de escritura.** Expón un `list` / `status` por
  cada `do` — los agentes comprueban antes de actuar.
- **Limita los efectos secundarios peligrosos.** Las herramientas que destruyen datos
  (`infra.down --volumes`, `backup.restore`) deben exigir
  indicadores de confirmación explícitos.

## Modelo de autenticación {#auth-model}

El servidor MCP **hereda la confianza del socket Unix local**. El comando
`kb mcp` no recibe indicadores de conexión — siempre construye un
cliente local del daemon (`createDaemonClient()`) que se comunica con
`~/.omnitron/daemon.sock`. Si el proceso del agente puede alcanzar ese
socket, se ejecuta como administrador (el mismo modelo que la CLI). Un proceso
distinto ejecutándose como otro usuario del SO → daemon distinto →
alcance distinto.

> **Hoy no existe transporte MCP remoto/TCP.** `kb mcp` no tiene
> la opción `--daemon-url` ni `--token`; el servidor no puede apuntar a un
> daemon remoto. Para operar un host remoto, ejecuta el servidor MCP **en
> ese host** (mediante una sesión SSH o dentro de su contenedor) de modo que
> alcance el socket local allí, y limita el acceso a nivel de SO del agente
> en consecuencia.

Ajusta la potencia del agente a su alcance esperado. Dado que el acceso al socket
local equivale en la práctica a administrador, el control más sólido es *dónde*
ejecutas el servidor MCP y *qué* daemon de host puede alcanzar.

## Flujos de trabajo habituales de agentes {#common-agent-workflows}

### «¿Qué hace X?» {#what-does-x-do}

1. `kb.repo_map` → orientarse
2. `kb.query "X"` → encontrar entradas relevantes
3. `kb.get_api "X"` o `kb.get_module "X"` → detalles
4. El agente responde a partir de los resultados

### «¿Está sana la plataforma?» {#is-the-platform-healthy}

1. `apps.status` → resumen del daemon
2. `health.check` → salud compuesta
3. `metrics.get` → agregado de CPU/memoria
4. `apps.logs` → filtro de errores recientes
5. El agente resume

### «Corrige este despliegue fallido» {#fix-this-failing-deploy}

1. `deploy.status <runId>` → qué falló
2. `apps.logs <appName> --level error --grep deploy` → contexto
3. `kb.get_gotchas <appName>` → problemas conocidos
4. `apps.inspect <appName>` → estado en vivo
5. El agente propone una corrección; el operador confirma

### «Crea la estructura inicial de una nueva aplicación» {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → plantilla canónica
2. `kb.get_module "<related-app>"` → ejemplo similar
3. El agente genera los archivos; el operador revisa

## Costo y latencia {#cost-and-latency}

- **Las llamadas a herramientas** hacia el daemon son prácticamente gratuitas (RPC por socket Unix).
- **Las consultas a la KB** con búsqueda semántica cargan modelos de embeddings: el arranque en frío añade 1-2 s; las consultas posteriores tardan menos de un segundo.
- **El servidor MCP en sí** es ligero (~50-100 MB residentes).

Ejecútalo como un proceso complementario de larga duración junto a tu sesión de agente; reiniciarlo en cada prompt añade una latencia perceptible.

## Antipatrones {#anti-patterns}

- **Ejecutar el servidor MCP junto al socket de un daemon de producción** sin evaluarlo. El acceso por socket local es de administrador: mantén el servidor en hosts de desarrollo o staging, o protege las herramientas destructivas tras la confirmación del operador, ya que actualmente no existe alcance de roles por token para la superficie MCP.
- **Omitir `kb index`** en CI antes de una revisión de código basada en MCP. Una KB desactualizada hace que los agentes se equivoquen con total seguridad.
- **Herramientas que realizan múltiples acciones de forma atómica.** El agente no puede reintentar éxitos parciales; el daemon termina con un estado aplicado a medias.
- **Herramientas que mutan sin listar primero.** Los agentes funcionan mejor cuando pueden ver el estado actual antes de actuar.
- **Herramientas genéricas de "ejecutar SQL" / "ejecutar comando".** Tienen un radio de impacto amplio, son difíciles de auditar y difíciles de usar correctamente para el agente. Las herramientas específicas y acotadas al dominio son mejores.

## Véase también {#see-also}

- [CLI / Base de conocimiento](./cli.md#knowledge-base-mcp)
- [Configuración](./configuration.md) — configuración del daemon
- [Daemon / Flujo de autenticación](./daemon.md#auth-flow) — modelo de confianza por socket Unix local
- [Buenas prácticas](./best-practices.md)
