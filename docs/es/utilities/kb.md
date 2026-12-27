---
sidebar_position: 6
id: "es/utilities/kb"
slug: "/es/docs/utilities/kb"
title: "Base de conocimiento (kb)"
description: "Framework de base de conocimiento — inteligencia de código y búsqueda semántica."
locale: "es"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework de base de conocimiento para extraer, indexar y
consultar inteligencia estructurada de bases de código TypeScript.
Impulsa el servidor MCP de Omnitron (`omnitron kb mcp`) para que
los agentes puedan razonar sobre la base de código usando las mismas
primitivas que utiliza el resto del stack.

Verificado contra `packages/kb/src/`.

## Qué hace {#what-it-does}

- **Extrae** conocimiento estructurado (símbolos, módulos, patrones,
  trampas comunes y documentación) de paquetes TypeScript.
- **Indexa** las extracciones en un almacén híbrido de texto completo
  y búsqueda semántica.
- **Consulta** mediante preguntas en lenguaje natural y búsquedas
  precisas de símbolos o patrones.

De extremo a extremo: desde archivos `.ts` en disco hasta respuestas
del tipo «encuentra la forma canónica de hacer X» en milisegundos.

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
| **Símbolo** | Clase, interfaz, tipo, función o enumeración | `TitanError`, `IUserService`, `cuid()` |
| **Módulo** | Paquete o módulo de funcionalidad | `titan-auth`, `omnitron/orchestrator` |
| **Patrón** | Receta canónica de desarrollo | "service-rpc-module", "preset-infrastructure" |
| **Trampa (Gotcha)** | Problema conocido y advertencia crítica | "No usar await dentro de @PostConstruct" |
| **Especificación** | Documento de especificación | "Especificación del motor de pagos v0.2" |
| **Documento** | Markdown extenso | README, CONTRIBUTING, documentos de diseño |

Cada entrada tiene: id, tipo, nombre, resumen, cuerpo, relacionados
(referencias cruzadas) y ubicación de origen (archivo + línea).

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

`defineKnowledge` completa valores predeterminados razonables
(`symbols: true`, un conjunto estándar de decoradores,
`entryPoints: ['src/index.ts']`, `specs: './specs'`). El
descubrimiento recorre el espacio de trabajo buscando cada
`kb/kb.config.ts` y el indexador combina los resultados en el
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

→ La [página de MCP de Omnitron](../omnitron/mcp.md) cubre en
detalle la integración con agentes.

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

Las estructuras de retorno reflejan las respuestas de las
herramientas MCP; consulta
[MCP de Omnitron](../omnitron/mcp.md#kb-tools).

## Backends de almacenamiento {#store-backends}

| Backend | Cuándo usarlo | Notas |
| ------- | ------------- | ----- |
| **SurrealKV** (predeterminado) | Uso local de un solo usuario | Basado en archivos; persiste entre reinicios |
| **SurrealDB** (remoto) | Índice compartido en equipo | Requiere una instancia de SurrealDB en ejecución |
| **En memoria** | CI / pruebas | Volátil |

La interfaz de almacenamiento (`IKbStore`) es intercambiable:
métodos upsert específicos por tipo más una consulta híbrida
`query`:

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
implementación incluida; implementa `IKbStore` para apuntar kb al
almacén de respaldo que prefieras. `@omnitron-dev/kb/surreal`
también exporta `KB_SCHEMA` y `getVectorIndexSchema(dimensions)`
cuando necesites inicializar o inspeccionar directamente el esquema
de SurrealDB.

## Integración con Titan DI y exportaciones de subrutas {#titan-di-and-subpaths}

Las aplicaciones que se ejecutan sobre Titan pueden registrar la base
de conocimiento directamente a través de `@omnitron-dev/kb/titan`:

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import {
  KnowledgeBaseModule,
  KnowledgeBaseService,
  KB_SERVICE,
  KB_STORE,
  KB_CONFIG,
} from '@omnitron-dev/kb/titan';

@Module({
  imports: [
    KnowledgeBaseModule.forRoot({
      dbPath: '~/.omnitron/kb.db',
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` registra `KB_CONFIG`, `KB_STORE`
(respaldado por `SurrealKbStore`) y `KB_SERVICE`
(`KnowledgeBaseService`) como singletons.

Las herramientas de extracción y especificación de más bajo nivel se
exponen en subrutas dedicadas:

| Punto de entrada | Exportaciones clave |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Búsqueda híbrida {#hybrid-search}

Dos índices por entrada:

| Índice | Controlador | Caso de uso |
| ------ | ----------- | ----------- |
| **Texto completo BM25** | Nativo de SurrealKV | Coincidencias exactas o parciales de nombres; consultas por palabras clave |
| **Embeddings semánticos** | Opcional (depende del modelo configurado) | Preguntas abiertas, paráfrasis |

La consulta predeterminada ejecuta ambos índices y combina su
clasificación. Las consultas puras por palabras clave funcionan sin
embeddings; las consultas con comprensión semántica requieren un
modelo de embeddings conectado.

### Configuración del modelo de embeddings {#embedding-model-setup}

`KnowledgeBase` usa `NullEmbeddingProvider` de forma predeterminada
(sin vectores semánticos). Para habilitar la búsqueda semántica, pasa
un proveedor real; los proveedores de embeddings se encuentran en la
subruta `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Proveedores incluidos: `NullEmbeddingProvider` (predeterminado,
también exportado desde la raíz del paquete),
`OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` y
`VoyageEmbeddingProvider`. Sin un proveedor real, la búsqueda
semántica no realiza ninguna operación, aunque la búsqueda de texto
completo sigue funcionando.

## Descubrimiento {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` ejecuta esto internamente durante `reindex()`. El
constructor recibe la ruta a las especificaciones transversales
integradas; el método `discover(workspaceRoot)` encuentra cada
`kb/kb.config.ts` en el espacio de trabajo sin necesidad de
listarlos manualmente.

## Cuándo usar esto directamente {#when-youd-use-this-directly}

- **Construir un servidor MCP personalizado** con herramientas
  específicas del proyecto sobre la base estándar de kb.
- **Generar documentación** de forma programática a partir de
  entradas de la KB.
- **Interfaz de búsqueda interna** — conectar consultas de kb a un
  cuadro de búsqueda.
- **Informes arquitectónicos** — consultar «qué depende de
  titan-auth» para generar grafos de dependencias.

Para la mayoría de los usuarios, la CLI `omnitron kb mcp` es
suficiente.

## Rendimiento {#performance}

| Operación | Tiempo |
| --------- | ------ |
| Indexar 1 000 archivos fuente (completo) | ~10–30 s |
| Reindexación incremental de 1 archivo modificado | ~50–200 ms |
| Consulta de texto completo | menos de 10 ms |
| Consulta semántica (con embeddings) | ~50–200 ms en frío; menos de 50 ms en caliente |
| Arranque del servidor MCP (en frío) | ~1–3 s |
| Llamada a herramienta MCP (en caliente) | ~10–50 ms |

El modelo de embeddings representa el costo dominante; el resto es
casi instantáneo.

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

El almacén es el mismo artefacto que atiende tanto las consultas
humanas como las de los agentes, sin una «API para agentes» separada.

## Ver también {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integración de agentes
  construida sobre este paquete
- [Omnitron / CLI de base de conocimiento](../omnitron/cli.md#knowledge-base-mcp) —
  comandos `omnitron kb ...`
- [common](./common.md) — primitivas de utilidad que kb usa
  internamente
