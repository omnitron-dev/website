---
sidebar_position: 15
id: "es/omnitron/mcp"
slug: "/es/docs/omnitron/mcp"
title: "MCP + Base de conocimiento"
description: "Integración de agentes de IA mediante Model Context Protocol — kb + herramientas de gestión."
locale: "es"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + base de conocimiento {#mcp-knowledge-base}

Omnitron incluye un servidor de Model Context Protocol que expone
**dos superficies** a los agentes de IA (Claude, asistentes de IDE, bots de CI,
agentes de revisión de código):

1. **Base de conocimiento** — búsqueda semántica y de texto completo en todo el
   código base, además de acceso estructurado a superficies de API, módulos,
   patrones y errores comunes (gotchas).
2. **Plano de gestión** — aplicaciones, infraestructura, monitoreo, secretos,
   copias de seguridad, despliegues y pipelines a través del catálogo de herramientas MCP implementado. Las operaciones exclusivas de la CLI siguen siendo exclusivas de la CLI.

Verificado contra `apps/omnitron/src/mcp/` y
`apps/omnitron/src/commands/kb.ts`.

El servidor de gestión actual sobre stdio se conecta mediante el socket Unix administrativo del propietario del daemon. Solo es adecuado para un host de agente local de confianza. Filtrar las herramientas visibles en ese host no equivale a una delegación en el servidor. Consulta [Agentes y operaciones delegadas](./agents.md) antes de integrar un agente en una Console multiusuario.

## Iniciar el servidor {#starting-the-server}

```bash
omnitron kb mcp
```

Eso es todo. El servidor se ejecuta sobre stdio (el formato de transferencia de MCP) y
sigue en ejecución hasta que el cliente cierra el flujo. La configuración del host del agente
normalmente lo conecta así:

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
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon en ejecución | (lo mismo) |

Cuando una dependencia no está disponible, los nombres de las herramientas correspondientes permanecen visibles como stubs **UNAVAILABLE**. Llamar a una devuelve un error que explica cómo iniciar el daemon o indexar la KB. Los datos faltantes no se presentan como un resultado vacío exitoso.

## Herramientas de KB {#kb-tools}

| Herramienta | Propósito |
| ----------- | --------- |
| `kb.query` | Búsqueda híbrida semántica y de texto completo sobre el conocimiento del código. Preguntas abiertas. |
| `kb.get_api` | Superficie de API de una clase / interfaz / tipo — firmas, decoradores, miembros, herencia |
| `kb.get_module` | Información del módulo: resumen, especificaciones, dependencias, dependientes, errores comunes |
| `kb.repo_map` | Mapa de arquitectura comprimido (2-5K tokens). **Empieza aquí para orientarte.** |
| `kb.get_pattern` | Un patrón de desarrollo con nombre y su código |
| `kb.list_patterns` | Todos los patrones disponibles |
| `kb.get_gotchas` | Problemas conocidos y advertencias críticas (esencial antes de modificar código desconocido) |
| `kb.search_symbols` | Buscar clases / interfaces / tipos por nombre o tipo |
| `kb.dependencies` | Grafo de dependencias de un módulo — de qué depende y sus dependientes |
| `kb.index` | Disparar una reindexación (incremental o completa) desde el agente |
| `kb.status` | Estado del índice y conteo de entradas |

Los agentes suelen comenzar con `kb.repo_map` (orientarse), luego
`kb.query` (encontrar) y después `kb.get_api` (verificar la firma) antes de
realizar cambios.

## Herramientas de gestión — aplicaciones {#management-tools--apps}

| Herramienta | Efecto |
| ----------- | ------ |
| `apps.list` | Inventario de aplicaciones gestionadas |
| `apps.start` | Iniciar una aplicación por nombre |
| `apps.stop` | Detener una aplicación (cierre ordenado + opción forzada) |
| `apps.restart` | Detener + iniciar |
| `apps.status` | Vista general de todo el daemon |
| `apps.logs` | Seguir registros (líneas + nivel + grep) |
| `apps.scale` | Redimensionar el grupo `process` explícito en `name` a `count` instancias hasta el reinicio |
| `apps.inspect` | Diagnóstico profundo de una aplicación |

`apps.scale` requiere los tres campos: `name`, `process` y un entero positivo
`count`. Solo modifica un grupo declarado existente; las aplicaciones clásicas y
los singletons lo rechazan. El valor devuelto `ProcessInfoDto.processes` contiene el tamaño observado
del grupo seleccionado. La configuración permanece sin cambios, el reinicio restaura su
tamaño inicial y el escalado automático puede ajustarlo posteriormente. El propietario actual
debe soportar `processPoolResize@1`; una actualización solo del backend no actualiza
a ese propietario. Si el resultado de una RPC es desconocido, inspecciona el proceso antes de reintentar.

## Herramientas de gestión — infraestructura {#management-tools--infra}

| Herramienta | Efecto |
| ----------- | ------ |
| `infra.status` | Estado completo de la infraestructura: contenedores, imágenes, puertos, salud |
| `infra.containers` | Inventario de contenedores gestionados |
| `infra.connection` | Host / puerto / credenciales resueltas para un servicio lógico |
| `infra.start` / `infra.stop` | Iniciar o detener un contenedor gestionado |
| `infra.logs` | Seguir los registros de un contenedor |
| `infra.log_stats` | Contadores de ingesta de registros (almacenados, descartados, en búfer) |

> No existe `infra.psql` ni `infra.redis`. Ambos figuraban aquí
> y ambos invocaban RPC que no existen; no hay ningún servicio que
> ejecute una sentencia SQL o un comando de Redis arbitrario, y añadir
> uno accesible para quien hable con el agente es una decisión de
> operador más que un vacío por cubrir. Usa `omnitron infra psql` en
> el host, donde el radio de impacto corresponde a quien lo escribe.
>
> El aprovisionamiento (`infra.up` / `infra.down`) también es exclusivo de la CLI:
> inicia y detiene contenedores para todo un stack, algo que no
> conviene entregar a un agente de forma predeterminada.

## Herramientas de gestión — monitoreo {#management-tools--monitoring}

| Herramienta | Efecto |
| ----------- | ------ |
| `monitoring.snapshot` | Métricas acotadas, resumen de alertas y evidencia de pérdida de ingesta; las fuentes parciales son explícitas |
| `metrics.series` | Nombres explícitos de aplicaciones/métricas y una ventana histórica acotada |
| `alerts.active` | Leer hasta 100 alertas activas sin confirmarlas |
| `health.check` | Sondeos activos para una aplicación, o toda la plataforma cuando se omite `app` |
| `metrics.get` | Instantánea agregada de métricas |
| `metrics.app` | Métricas por aplicación |
| `logs.query` | Registros almacenados. El filtro de texto completo es `search`; pagina con `limit` / `offset` |
| `logs.tail` | Las entradas más recientes, de la más antigua a la más reciente — consulta periódicamente para tiempo casi real |
| `logs.stats` | Conteos exactos de registros almacenados; puede recorrer un archivo grande, así que evita consultarlo con frecuencia |

## Herramientas de gestión — plano de control {#management-tools--control-plane}

| Herramienta | Efecto |
| ----------- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo de vida del stack |
| `project.list` / `project.scan` / `project.apps` | Registro de proyectos |
| `secret.list` / `secret.get` / `secret.set` | Gestión de secretos |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Copia de seguridad de base de datos |
| `deploy.history` | Registros heredados retenidos de operaciones de aplicaciones; despliega mediante `stack.start` con un `release` explícito |
| `fleet.status` / `fleet.summary` | Nodos y conteos de la flota |
| `k8s.pods` / `k8s.scale` | Pods de Kubernetes + escalado |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatización Xec de administrador; `pipeline.run` y `pipeline.prepare` requieren `expectedRevision` de la definición revisada |

No se ofrecen, y de forma deliberada: `stack.create` (la creación de stacks es
`omnitron stack create`, y hacerlo mal deja infraestructura
huérfana), `deploy.build`, `cluster.status`,
`fleet.health` y las dos herramientas `webapp.*` — la consola es
gestionada por un comando de CLI que ejecuta Docker localmente, sin ningún
servicio detrás.

Usa la respuesta registrada de `tools/list` como el catálogo en vivo. Depende de los servicios del daemon y de la KB disponibles para este proceso. Los manejadores tipados llaman a métodos RPC existentes en lugar de asumir que cada comando de CLI tiene un endpoint de servicio.

Consulta [evidencia de monitoreo acotada](./observability.md#bounded-queries-and-agent-evidence) y [automatización con Xec](./automation.md) para conocer los límites, la autoridad y el comportamiento de cancelación.

## Ciclo de vida del índice de la KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

El índice reside en `~/.omnitron/kb.db` (SurrealKV). Esquema:

- **Símbolos** — clases, interfaces, tipos, funciones, enumeraciones
- **Módulos** — paquetes con resumen, dependencias y errores comunes
- **Patrones** — recetas canónicas de desarrollo
- **Errores comunes (Gotchas)** — trampas conocidas por módulo
- **Documentos** — markdown extenso indexado junto con los símbolos

La búsqueda híbrida combina:
- Texto completo BM25 sobre nombres + documentos
- Embeddings semánticos (cuando están disponibles) para un enfoque de "pregunta abierta"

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
incluso en códigos base grandes.

La variable de entorno `OMNITRON_ROOT` selecciona la raíz indexada (por defecto `cwd`).
Resulta útil al ejecutar el servidor MCP desde fuera del directorio del
proyecto.

## Creación de herramientas (extender MCP) {#tool-authoring-extend-mcp}

Las herramientas viven bajo `apps/omnitron/src/mcp/tool-groups/`. Cada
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
`apps/omnitron/src/mcp/types.ts`); las fábricas de grupos existentes
(`createKbTools`, `createAppsTools`, …) reciben todas el cliente o servicio
correspondiente como un `any` de tipado flexible. Los manejadores devuelven un
objeto o cadena sin procesar — `McpBridge` le aplica `JSON.stringify` y lo envuelve
en el sobre `{ content: [...] }`; no construyas ese sobre tú mismo o
producirás una doble codificación.

El campo `description` es **lo que lee el agente para decidir
si llama a la herramienta**. Hazlo específico.

## Mejores prácticas para herramientas invocables por agentes {#best-practices-for-agent-callable-tools}

- **Operaciones atómicas.** Una herramienta, un resultado — no agrupes
  "desplegar + escalar + reiniciar" en una sola herramienta.
- **Idempotentes cuando sea posible.** Los agentes reintentan ante fallos
  transitorios; las herramientas no idempotentes provocan errores de doble ejecución.
- **Esquemas de entrada estrictos.** Esquema JSON con restricciones `required` y
  `enum` — reduce los modos de fallo del agente.
- **Errores descriptivos.** Cuando una herramienta falla, devuelve un mensaje
  claro para que el agente pueda recuperarse (por ejemplo, "App not found.
  Available: api, worker, scheduler.").
- **Patrón de lectura antes de escritura.** Expón un `list` / `status` por
  cada `do` — los agentes verifican antes de actuar.
- **Limita los efectos secundarios peligrosos.** Las herramientas que mutan o sobrescriben
  datos persistentes (`backup.restore`, `stack.stop`) deben requerir
  banderas de confirmación explícitas o digests revisados.

## Modelo de autenticación {#auth-model}

El servidor MCP **hereda la confianza del socket Unix local**. El
comando `kb mcp` no acepta banderas de conexión — siempre construye un
cliente de daemon local (`createDaemonClient()`) que se comunica con
`~/.omnitron/daemon.sock`. Si el proceso del agente puede alcanzar ese
socket, se ejecuta como administrador (mismo modelo que la CLI). Otro
proceso ejecutándose como otro usuario del sistema operativo → otro daemon →
otro alcance.

> **Hoy no existe transporte MCP remoto/TCP.** `kb mcp` no tiene
> opción `--daemon-url` ni `--token`; el servidor no puede apuntar a un
> daemon remoto. Para controlar un host remoto, ejecuta el servidor MCP **en
> ese host** (mediante una sesión SSH o dentro de su contenedor) para que
> alcance allí el socket local, y acota en consecuencia el acceso del agente
> a nivel de sistema operativo.

Ajusta la capacidad del agente al alcance esperado. Como el acceso al socket local
equivale efectivamente a administrador, el control más fuerte es *dónde*
ejecutas el servidor MCP y el daemon de *qué* host puede alcanzar.

## Flujos de trabajo comunes de agentes {#common-agent-workflows}

### "¿Qué hace X?" {#what-does-x-do}

1. `kb.repo_map` → orientarse
2. `kb.query "X"` → encontrar entradas relevantes
3. `kb.get_api "X"` o `kb.get_module "X"` → detalles
4. El agente responde a partir de los resultados

### "¿Está saludable la plataforma?" {#is-the-platform-healthy}

1. `apps.status` → vista general del daemon
2. `health.check` → estado de salud compuesto
3. `metrics.get` → agregado de CPU/memoria
4. `apps.logs` → filtro de errores recientes
5. El agente elabora un resumen

### "Corregir este despliegue fallido" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (y `stack.status` para el estado en vivo del stack) → qué falló
2. `apps.logs <appName> --level error --grep deploy` → contexto
3. `kb.get_gotchas <appName>` → problemas conocidos
4. `apps.inspect <appName>` → estado en vivo
5. El agente propone una corrección; el operador confirma

### "Crear la estructura base de una nueva aplicación" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → estructura base canónica
2. `kb.get_module "<related-app>"` → ejemplo similar
3. El agente genera los archivos; el operador revisa

## Costo y latencia {#cost-and-latency}

- **Las llamadas a herramientas** hacia el daemon son prácticamente gratuitas (RPC sobre
  socket Unix).
- **Las consultas a la KB** con búsqueda semántica cargan modelos de embeddings —
  el arranque en frío añade 1-2 s; las consultas posteriores tardan menos de un segundo.
- **El servidor MCP en sí** es ligero (~50-100 MB de memoria residente).

Ejecútalo como un proceso auxiliar de larga duración junto con la sesión de tu agente;
reiniciarlo en cada prompt añade una latencia apreciable.

## Antipatrones {#anti-patterns}

- **Ejecutar el servidor MCP junto a un socket de daemon de producción**
  sin considerarlo detenidamente. El acceso por socket local es de administrador — mantén el
  servidor en hosts de desarrollo o staging, o protege las herramientas destructivas mediante
  confirmación del operador, ya que actualmente no existe delimitación de roles por token
  para la superficie MCP.
- **Omitir `kb index`** en CI antes de una revisión de código basada en MCP.
  Una KB desactualizada hace que los agentes se equivoquen con total seguridad.
- **Herramientas que realizan múltiples acciones de forma atómica.** El agente
  no puede reintentar éxitos parciales; el daemon termina con
  un estado aplicado a medias.
- **Herramientas que realizan mutaciones sin listar primero.** Los agentes trabajan mejor
  cuando pueden ver el estado actual antes de actuar.
- **Herramientas genéricas del tipo "ejecutar SQL" / "ejecutar comando".** Tienen un radio de impacto
  amplio, son difíciles de auditar y difíciles de usar correctamente para el agente.
  Las herramientas específicas de dominio y alcance reducido funcionan mejor.

## Véase también {#see-also}

- [CLI / Base de conocimiento](./cli.md#knowledge-base-mcp)
- [Configuración](./configuration.md) — configuración del daemon
- [Daemon / Flujo de autenticación](./daemon.md#auth-flow) — modelo de confianza de socket Unix local
- [Buenas prácticas](./best-practices.md)
