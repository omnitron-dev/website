---
sidebar_position: 6
id: "es/utilities/kb"
slug: "/es/docs/utilities/kb"
title: "Base de conocimiento (kb)"
description: "Framework de base de conocimiento: inteligencia de código + búsqueda semántica."
locale: "es"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework de base de conocimiento para extraer, indexar y
consultar inteligencia estructurada a partir de bases de código TypeScript.
Impulsa el servidor MCP de Omnitron (`omnitron kb mcp`) para que los agentes puedan
razonar sobre la base de código utilizando las mismas primitivas que usa el resto
del stack.

Verificado contra `packages/kb/src/`.

## Qué hace {#what-it-does}

- **Extrae** conocimiento estructurado (símbolos, módulos, patrones,
  errores comunes, documentación) de paquetes TypeScript.
- **Indexa** lo extraído en un almacén híbrido de texto completo y
  búsqueda semántica.
- **Consulta** mediante preguntas en lenguaje natural y búsquedas precisas
  de símbolos o patrones.

De extremo a extremo: desde archivos `.ts` en disco hasta respuestas del tipo
«encuentra la forma canónica de hacer X» en milisegundos.

## Arquitectura {#architecture}

```mermaid
flowchart LR
  TS[TypeScript source files]
  Manifest[kb/kb.config.ts<br/>per-package]
  Extr[Extractors<br/>symbols, specs, gotchas, patterns]
  Embed[Embeddings<br/>optional]
  Store[(SurrealKV store<br/>~/.omnitron/kb.db)]
  Q[Query API]
  CLI[omnitron kb ...]
  MCP[MCP server]

  TS --> Extr
  Manifest --> Extr
  Extr --> Embed
  Extr --> Store
  Embed --> Store
  Store --> Q
  Q --> CLI
  Q --> MCP
```

## Tipos de entrada {#entry-types}

| Tipo | Qué es | Ejemplo |
| ---- | ------ | ------- |
| **Símbolo** | Clase, interfaz, tipo, función, enum | `TitanError`, `IUserService`, `cuid()` |
| **Módulo** | Paquete o módulo de funcionalidad | `titan-auth`, `omnitron/orchestrator` |
| **Patrón** | Receta canónica de desarrollo | "service-rpc-module", "preset-infrastructure" |
| **Error común (Gotcha)** | Trampa conocida + advertencia crítica | "Don't await inside @PostConstruct" |
| **Especificación (Spec)** | Documento de especificación | "Payments engine spec v0.2" |
| **Documentación (Doc)** | Markdown de formato largo | README, CONTRIBUTING, documentos de diseño |

Cada entrada tiene: id, tipo, nombre, resumen, cuerpo, relaciones
(referencias cruzadas) y ubicación en el código fuente (archivo + línea).

## Configuración por paquete — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Cada paquete aporta sus propias reglas de extracción desde un
archivo `kb/kb.config.ts`:

```typescript
// packages/titan/kb/kb.config.ts
import { defineKnowledge } from '@omnitron-dev/kb';

export default defineKnowledge({
  module: 'titan',
  name: 'Titan Framework',
  tags: ['di', 'modules', 'lifecycle'],
  extract: {
    symbols: true,                                   // or an array of entry points
    decorators: ['Injectable', 'Module', 'Inject'],
    entryPoints: ['src/index.ts'],
  },
  specs: './specs',
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` rellena valores predeterminados razonables (`symbols: true`, un
conjunto estándar de decoradores, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). El descubrimiento recorre el espacio de trabajo buscando cada
`kb/kb.config.ts` y el indexador fusiona los resultados en el
almacén central.

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index --full        # ignore cached manifests; reindex everything
omnitron kb index --watch       # incremental + watch for file changes

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

→ La [página de Omnitron MCP](../omnitron/mcp.md) cubre en detalle
la integración con agentes.

## API programática {#programmatic-api}

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';   // store lives on a subpath

const store = new SurrealKbStore({ url: 'surrealkv://./.omnitron/kb.db' });
const kb    = new KnowledgeBase({ store, root: process.cwd() });
await kb.initialize();

// Build:
await kb.reindex({ full: false });   // { indexed, skipped }

// Query (question is a positional string; options are optional):
const results = await kb.query(
  'how do I make a service stream events to the browser',
  { maxResults: 10, scope: 'titan' },
);

// Direct lookups:
const api        = await kb.getApi('TitanAuthModule');     // ISymbolDoc | null
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Las formas de retorno reflejan las respuestas de las herramientas MCP — consulta
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backends de almacenamiento {#store-backends}

| Backend | Cuándo | Notas |
| ------- | ------ | ----- |
| **SurrealKV** (predeterminado) | Uso local monousuario | Basado en archivos; sobrevive a reinicios |
| **SurrealDB** (remoto) | Índice compartido en equipo | Requiere una instancia de SurrealDB en ejecución |
| **En memoria** | CI / pruebas | Volátil |

La interfaz del almacén (`IKbStore`) es intercambiable — métodos
`upsert` específicos por tipo más un `query` híbrido:

```typescript
interface IKbStore {
  initialize(): Promise<void>;
  upsertModule(m: IModuleInfo): Promise<void>;
  upsertSymbols(s: ISymbolDoc[]): Promise<void>;
  upsertSpecs(s: ISpecDoc[]): Promise<void>;
  upsertChunks(c: ICodeChunk[]): Promise<void>;
  upsertGotchas(g: IGotchaDoc[]): Promise<void>;
  upsertPatterns(p: IPatternDoc[]): Promise<void>;
  upsertDependencies(d: IDependency[]): Promise<void>;
  query(question: string, embedding: number[] | null, options: IQueryOptions): Promise<IQueryResult>;
  getSymbol(name: string): Promise<ISymbolDoc | null>;
  getModule(path: string): Promise<IModuleInfo | null>;
  getGotchas(modulePath?: string): Promise<IGotchaDoc[]>;
  getPattern(name: string): Promise<IPatternDoc | null>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore` (de `@omnitron-dev/kb/surreal`) es la única
implementación incluida; implementa `IKbStore` para apuntar kb a cualquier
almacenamiento de respaldo que prefieras.

## Búsqueda híbrida {#hybrid-search}

Dos índices por entrada:

| Índice | Controlador | Caso de uso |
| ------ | ----------- | ----------- |
| **Texto completo BM25** | Nativo de SurrealKV | Coincidencias exactas o parciales de nombre; consultas por palabras clave |
| **Embeddings semánticos** | Opcional (depende del modelo configurado) | Preguntas abiertas, paráfrasis |

La consulta predeterminada ejecuta ambos y combina la clasificación. Las consultas
basadas únicamente en palabras clave funcionan sin embeddings; las consultas con
conciencia semántica necesitan un modelo de embeddings conectado.

### Configuración del modelo de embeddings {#embedding-model-setup}

`KnowledgeBase` usa de forma predeterminada `NullEmbeddingProvider` (sin vectores
semánticos). Para habilitar la búsqueda semántica, pasa un proveedor real — los
proveedores de embeddings se encuentran en el subpaquete `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Proveedores incluidos: `NullEmbeddingProvider` (predeterminado, también exportado
desde la raíz del paquete), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` y `VoyageEmbeddingProvider`. Sin un proveedor real,
la búsqueda semántica no realiza ninguna operación — el texto completo sigue funcionando.

## Descubrimiento {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` ejecuta esto internamente durante `reindex()`. El
constructor recibe la ruta a las especificaciones transversales integradas; el
método `discover(workspaceRoot)` encuentra cada `kb/kb.config.ts` en el
espacio de trabajo sin que tengas que listarlos manualmente.

## Cuándo usar esto directamente {#when-youd-use-this-directly}

- **Construir un servidor MCP personalizado** con herramientas específicas del proyecto
  sobre la base estándar de kb.
- **Generar documentación** de forma programática a partir de entradas de la KB.
- **UI de búsqueda interna** — canaliza consultas de kb hacia un cuadro de búsqueda.
- **Informes de arquitectura** — consulta «qué depende de titan-auth»
  para generar grafos de dependencias.

Para la mayoría de los usuarios, la CLI `omnitron kb mcp` es suficiente.

## Rendimiento {#performance}

| Operación | Tiempo |
| --------- | ------ |
| Indexar 1 000 archivos fuente (completo) | ~10–30 s |
| Reindexación incremental de 1 archivo modificado | ~50–200 ms |
| Consulta de texto completo | menos de 10 ms |
| Consulta semántica (con embeddings) | ~50–200 ms en frío; menos de 50 ms en caliente |
| Arranque del servidor MCP (en frío) | ~1–3 s |
| Llamada a herramienta MCP (en caliente) | ~10–50 ms |

El modelo de embeddings es el coste dominante; el resto es prácticamente gratuito.

## Dónde se ubica en el stack {#where-it-sits-in-the-stack}

```mermaid
flowchart LR
  Source[packages/**/*.ts]
  Source --> Kb[kb framework<br/>extract + index]
  Kb --> Store[(~/.omnitron/kb.db)]
  Store --> Mcp[omnitron kb mcp<br/>MCP server]
  Store --> CLI[omnitron kb query]
  Mcp --> Agents[Claude, IDE assistants, CI agents]
  CLI --> Operator[Operator at the terminal]
```

El almacén es el mismo artefacto que atiende tanto las consultas humanas como las
de agentes — no existe una «API para agentes» separada.

## Véase también {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integración con agentes
  construida sobre este paquete
- [Omnitron / Base de conocimiento de la CLI](../omnitron/cli.md#knowledge-base-mcp) —
  comandos `omnitron kb ...`
- [common](./common.md) — primitivas de utilidad que kb usa internamente
