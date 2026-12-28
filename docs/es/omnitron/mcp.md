---
sidebar_position: 15
id: "es/omnitron/mcp"
slug: "/es/docs/omnitron/mcp"
title: "MCP + Base de conocimiento"
description: "Integración de agentes de IA mediante Model Context Protocol — kb + herramientas de gestión."
locale: "es"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + base de conocimiento {#mcp-knowledge-base}

Omnitron incluye un servidor de Model Context Protocol que expone
**dos superficies** a los agentes de IA (Claude, asistentes de IDE, bots de CI,
agentes de revisión de código):

1. **Base de conocimiento** — búsqueda semántica + de texto completo en toda la
   base de código, además de acceso estructurado a superficies de API, módulos,
   patrones y errores comunes (gotchas).
2. **Plano de gestión** — aplicaciones, infraestructura, monitorización, secretos,
   copias de seguridad, despliegues y pipelines a través del catálogo de herramientas MCP implementado. Las operaciones exclusivas de CLI siguen siendo exclusivas de CLI.

Verificado contra `apps/omnitron/src/mcp/` y
`apps/omnitron/src/commands/kb.ts`.

El servidor de gestión stdio actual se conecta a través del socket Unix administrativo del propietario del daemon. Solo es adecuado para un host de agente local de confianza. Filtrar herramientas visibles en ese host no constituye delegación del lado del servidor. Consulta [Agentes y operaciones delegadas](./agents.md) antes de integrar un agente en una Console multiusuario.

## Iniciar el servidor {#starting-the-server}

```bash
omnitron kb mcp
```

Eso es todo. El servidor se ejecuta sobre stdio (el formato de transmisión de MCP) y
permanece en ejecución hasta que el cliente cierra el flujo. La configuración del host
del agente suele conectarlo de la siguiente manera:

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
| --------------------- | -------- | ------------------------- |
| `kb.*` | KB indexada (`omnitron kb index`) | "Ejecuta `omnitron kb index` primero" |
| `apps.*` | Daemon en ejecución | "Ejecuta `omnitron up` para iniciar el daemon" |
| `infra.*` | Daemon en ejecución | (lo mismo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon en ejecución | (lo mismo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon en ejecución | (lo mismo) |

Cuando una dependencia no está disponible, los nombres de herramientas correspondientes permanecen visibles como stubs **UNAVAILABLE**. Al invocar una, devuelve un error que explica cómo iniciar el daemon o indexar la KB. Los datos faltantes no se presentan como un resultado vacío exitoso.

## Herramientas de KB {#kb-tools}

| Herramienta | Propósito |
| ----------- | --------- |
| `kb.query` | Búsqueda híbrida semántica + de texto completo sobre el conocimiento del código. Preguntas abiertas. |
| `kb.get_api` | Superficie de API de una clase / interfaz / tipo — firmas, decoradores, miembros, herencia |
| `kb.get_module` | Información del módulo: resumen, especificaciones, dependencias, dependientes, errores comunes |
| `kb.repo_map` | Mapa de arquitectura comprimido (2-5K tokens). **Empieza aquí para orientarte.** |
| `kb.get_pattern` | Un patrón de desarrollo con nombre junto con su código |
| `kb.list_patterns` | Todos los patrones disponibles |
| `kb.get_gotchas` | Trampas conocidas y advertencias críticas (esencial antes de modificar código desconocido) |
| `kb.search_symbols` | Buscar clases / interfaces / tipos por nombre o tipo |
| `kb.dependencies` | Grafo de dependencias de un módulo — dependencias directas + dependientes |
| `kb.index` | Lanzar una reindexación (incremental o completa) desde el agente |
| `kb.status` | Estado del índice, recuento de entradas, marca de tiempo de la última indexación |

Los agentes suelen comenzar con `kb.repo_map` (orientarse), luego
`kb.query` (encontrar) y después `kb.get_api` (verificar firma) antes de
realizar cambios.

## Herramientas de gestión — aplicaciones {#management-tools--apps}

| Herramienta | Efecto |
| ----------- | ------ |
| `apps.list` | Inventario de aplicaciones gestionadas |
| `apps.start` | Iniciar una aplicación por nombre |
| `apps.stop` | Detener una aplicación (cierre ordenado + forzado opcional) |
| `apps.restart` | Detener + iniciar |
| `apps.status` | Resumen general del daemon |
| `apps.logs` | Seguir los últimos registros (líneas + nivel + grep) |
| `apps.scale` | Redimensionar el grupo explícito `process` en `name` a `count` instancias hasta el reinicio |
| `apps.inspect` | Diagnóstico profundo de una aplicación |

`apps.scale` requiere los tres campos: `name`, `process` y un entero positivo
`count`. Solo modifica un grupo declarado existente; las aplicaciones clásicas y
los singletons lo rechazan. El valor devuelto `ProcessInfoDto.processes` contiene el tamaño observado del grupo
seleccionado. La configuración permanece sin cambios, el reinicio restaura su
tamaño inicial y el escalado automático puede ajustarlo posteriormente. El propietario actual
debe admitir `processPoolResize@1`; una actualización solo del backend no actualiza
ese propietario. Si el resultado de una RPC es desconocido, inspecciona el proceso antes de reintentar.

## Herramientas de gestión — infraestructura {#management-tools--infra}

| Herramienta | Efecto |
| ----------- | ------ |
| `infra.status` | Estado completo de la infraestructura: contenedores, imágenes, puertos, estado de salud |
| `infra.containers` | Inventario de contenedores gestionados |
| `infra.connection` | Host / puerto / credenciales resueltos para un servicio lógico |
| `infra.start` / `infra.stop` | Iniciar o detener un contenedor gestionado |
| `infra.logs` | Seguir los últimos registros de un contenedor |
| `infra.log_stats` | Contadores de ingesta de registros (almacenados, descartados, en búfer) |

> No existe `infra.psql` ni `infra.redis`. Ambos figuraban aquí
> y ambos invocaban RPC que no existen; no hay ningún servicio que
> ejecute una sentencia SQL arbitraria o un comando de Redis, y añadir
> uno accesible por quienquiera con quien hable el agente es una decisión del
> operador más que una carencia por cubrir. Usa `omnitron infra psql` en
> el host, donde el radio de impacto corresponde a la persona que lo escribe.
>
> El aprovisionamiento (`infra.up` / `infra.down`) también es exclusivo de CLI:
> inicia y detiene contenedores para todo un stack, lo cual no es
> algo que deba entregarse a un agente de forma predeterminada.

## Herramientas de gestión — monitorización {#management-tools--monitoring}

| Herramienta | Efecto |
| ----------- | ------ |
| `monitoring.snapshot` | Métricas acotadas, resumen de alertas y evidencia de pérdida de ingesta; las fuentes parciales son explícitas |
| `metrics.series` | Nombres explícitos de aplicaciones/métricas y una ventana histórica acotada |
| `alerts.active` | Leer hasta 100 alertas activas sin confirmarlas |
| `health.check` | Sondeos activos para una aplicación, o toda la plataforma cuando se omite `app` |
| `metrics.get` | Instantánea de métricas agregadas |
| `metrics.app` | Métricas por aplicación |
| `logs.query` | Registros almacenados. El filtro de texto completo es `search`; pagina con `limit` / `offset` |
| `logs.tail` | Las entradas más recientes, de la más antigua a la más reciente — sondear para tiempo casi real |
| `logs.stats` | Recuentos exactos de registros almacenados; puede escanear un archivo grande, así que evita sondeos frecuentes |

## Herramientas de gestión — plano de control {#management-tools--control-plane}

| Herramienta | Efecto |
| ----------- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo de vida del stack |
| `project.list` / `project.scan` / `project.apps` | Registro de proyectos |
| `secret.list` / `secret.get` / `secret.set` | Gestión de secretos |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Copia de seguridad de bases de datos |
| `deploy.history` | Registros heredados de operaciones de aplicaciones conservados; despliega mediante `stack.start` con un `release` explícito |
| `fleet.status` / `fleet.summary` | Nodos y recuentos de la flota |
| `k8s.pods` / `k8s.scale` | Pods de Kubernetes + escalado |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatización Xec de administrador; `pipeline.run` y `pipeline.prepare` requieren `expectedRevision` de la definición revisada |

No se ofrecen, de forma deliberada: `stack.create` (la creación de stacks se hace con
`omnitron stack create`, y hacerlo mal deja infraestructura huérfana),
`deploy.build`, `cluster.status`,
`fleet.health` y las dos herramientas `webapp.*` — la consola se
gestiona mediante un comando CLI que ejecuta Docker localmente, sin ningún
servicio detrás.

Utiliza la respuesta registrada de `tools/list` como catálogo en vivo. Depende de los servicios del daemon y de KB disponibles para este proceso. Los manejadores tipados invocan métodos RPC existentes en lugar de asumir que cada comando CLI tiene un endpoint de servicio.

Consulta [evidencia de monitorización acotada](./observability.md#bounded-queries-and-agent-evidence) y [automatización con Xec](./automation.md) para conocer los límites, la autoridad y el comportamiento de cancelación.

## Ciclo de vida del índice de KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

El índice reside en `~/.omnitron/kb.db` (SurrealKV). Esquema:

- **Symbols** — clases, interfaces, tipos, funciones, enums
- **Modules** — paquetes con resumen, dependencias, errores comunes
- **Patterns** — recetas de desarrollo canónicas
- **Gotchas** — trampas conocidas por módulo
- **Docs** — markdown extenso indexado junto con los símbolos

La búsqueda híbrida combina:
- Texto completo BM25 en nombres + documentos
- Embeddings semánticos (cuando están disponibles) para consultas de tipo «pregunta abierta»

Ambos índices se actualizan durante `omnitron kb index`.

## Estrategia de indexación para un monorepo {#indexing-strategy-for-a-monorepo}

La reindexación es incremental de forma predeterminada (almacenada en caché mediante manifiesto), por lo que un
simple `omnitron kb index` tras un lote de ediciones es económico — conéctalo
a un hook pre-commit o ejecútalo manualmente cuando hayas cambiado
superficies públicas. Para lecturas de CI / producción:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La reindexación completa es idempotente y acotada — normalmente tarda minutos
incluso en bases de código grandes.

La variable de entorno `OMNITRON_ROOT` selecciona la raíz indexada (por defecto `cwd`).
Es útil al ejecutar el servidor MCP desde fuera del directorio del
proyecto.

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
(`createKbTools`, `createAppsTools`, …) reciben el cliente/servicio
relevante como un `any` de tipado flexible. Los manejadores devuelven un
objeto o cadena sin procesar — `McpBridge` le aplica `JSON.stringify` y lo envuelve
en el sobre `{ content: [...] }`; no construyas ese sobre
por tu cuenta o lo codificarás por partida doble.

El campo `description` es **lo que lee el agente para decidir
si invocar la herramienta**. Hazlo específico.

## Buenas prácticas para herramientas invocables por agentes {#best-practices-for-agent-callable-tools}

- **Operaciones atómicas.** Una herramienta, un resultado — no agrupes
  «desplegar + escalar + reiniciar» en una sola herramienta.
- **Idempotentes siempre que sea posible.** Los agentes reintentan ante fallos
  transitorios; las herramientas no idempotentes provocan errores de doble ejecución.
- **Esquemas de entrada estrictos.** Esquema JSON con restricciones `required` y
  `enum` — reduce los modos de fallo del agente.
- **Errores descriptivos.** Cuando falle una herramienta, devuelve un mensaje
  claro para que el agente pueda recuperarse (p. ej., "App not found.
  Available: api, worker, scheduler.").
- **Patrón leer-luego-escribir.** Expón un `list` / `status` para
  cada `do` — los agentes verifican antes de actuar.
- **Limita los efectos secundarios peligrosos.** Las herramientas que mutan o sobrescriben
  datos persistentes (`backup.restore`, `stack.stop`) deben requerir
  banderas de confirmación explícitas o resúmenes (digests) revisados.

## Modelo de autenticación {#auth-model}

El servidor MCP **hereda la confianza del socket Unix local**. El
comando `kb mcp` no acepta banderas de conexión — siempre construye un
cliente de daemon local (`createDaemonClient()`) que se comunica con
`~/.omnitron/daemon.sock`. Si el proceso del agente puede alcanzar ese
socket, se ejecuta como administrador (el mismo modelo que la CLI). Un proceso distinto
que se ejecute como un usuario de SO distinto → daemon distinto →
alcance distinto.

> **Hoy no existe transporte MCP remoto/TCP.** `kb mcp` no tiene
> opción `--daemon-url` ni `--token`; el servidor no puede apuntar a un
> daemon remoto. Para controlar un host remoto, ejecuta el servidor MCP **en
> ese host** (a través de una sesión SSH o dentro de su contenedor) de modo que
> alcance allí el socket local, y acota el acceso a nivel de SO del agente
> en consecuencia.

Ajusta la capacidad del agente al alcance esperado. Dado que el acceso al socket local
es en la práctica administrativo, el control más sólido es *dónde*
ejecutas el servidor MCP y *qué* daemon de qué host puede alcanzar.

## Flujos de trabajo comunes de agentes {#common-agent-workflows}

### "¿Qué hace X?" {#what-does-x-do}

1. `kb.repo_map` → orientarse
2. `kb.query "X"` → encontrar entradas relevantes
3. `kb.get_api "X"` o `kb.get_module "X"` → detalles
4. El agente responde a partir de los resultados

### "¿Está saludable la plataforma?" {#is-the-platform-healthy}

1. `apps.status` → vista general del daemon
2. `health.check` → salud compuesta
3. `metrics.get` → agregado de CPU/memoria
4. `apps.logs` → filtro de errores recientes
5. El agente resume

### "Corregir este despliegue que falla" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (y `stack.status` para el estado del stack en vivo) → qué falló
2. `apps.logs <appName> --level error --grep deploy` → contexto
3. `kb.get_gotchas <appName>` → problemas conocidos
4. `apps.inspect <appName>` → estado en vivo
5. El agente propone una corrección; el operador confirma

### "Generar la estructura de una nueva aplicación" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → plantilla inicial canónica
2. `kb.get_module "<related-app>"` → ejemplo similar
3. El agente genera los archivos; el operador revisa

## Costo y latencia {#cost-and-latency}

- **Las llamadas a herramientas** hacia el daemon son prácticamente gratuitas (RPC por socket Unix).
- **Las consultas a la KB** con búsqueda semántica cargan modelos de embeddings — el arranque en frío añade 1-2s; las consultas posteriores tardan menos de un segundo.
- **El propio servidor MCP** es ligero (~50-100 MB residentes).

Ejecútalo como un acompañante de larga duración para tu sesión de agente; reiniciarlo en cada prompt añade una latencia perceptible.

## Antipatrones {#anti-patterns}

- **Ejecutar el servidor MCP junto a un socket de daemon de producción** sin considerarlo detenidamente. El acceso al socket local es de administrador — mantén el servidor en hosts de dev/staging, o protege las herramientas destructivas tras la confirmación del operador, ya que actualmente no existe alcance de roles por token para la superficie MCP.
- **Omitir `kb index`** en CI antes de una revisión de código basada en MCP. Una KB desactualizada hace que los agentes se equivoquen con total seguridad.
- **Herramientas que realizan múltiples acciones de forma atómica.** El agente no puede reintentar éxitos parciales; el daemon termina con un estado aplicado a medias.
- **Herramientas que mutan sin listar primero.** Los agentes trabajan mejor cuando pueden ver el estado actual antes de actuar.
- **Herramientas genéricas de "ejecutar SQL" / "ejecutar comando".** Amplio radio de impacto, difíciles de auditar y difíciles de usar correctamente para el agente. Las herramientas específicas de dominio y acotadas funcionan mejor.

## Véase también {#see-also}

- [CLI / Base de conocimiento](./cli.md#knowledge-base-mcp)
- [Configuración](./configuration.md) — configuración del daemon
- [Daemon / Flujo de autenticación](./daemon.md#auth-flow) — modelo de confianza de socket Unix local
- [Mejores prácticas](./best-practices.md)
