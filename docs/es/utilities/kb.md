---
sidebar_position: 6
id: "es/utilities/kb"
slug: "/es/docs/utilities/kb"
title: "Base de conocimiento (kb)"
description: "Framework de base de conocimiento — inteligencia de código + búsqueda semántica."
locale: "es"
canonicalId: "utilities/kb"
canonicalSha256: "b2676b9caa170972"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework de base de conocimiento para extraer, indexar y
consultar inteligencia estructurada de bases de código TypeScript.
Impulsa el servidor MCP de Omnitron (`omnitron kb mcp`) para que los agentes puedan
razonar sobre la base de código utilizando las mismas primitivas que usa el resto de
la pila.

Verificado contra `packages/kb/src/`.

## Qué hace {#what-it-does}

- **Extrae** conocimiento estructurado (símbolos, módulos, patrones,
  advertencias, documentación) de paquetes TypeScript.
- **Indexa** los extractos en un almacén híbrido de texto completo + búsqueda
  semántica.
- **Consulta** mediante preguntas en lenguaje natural y búsquedas precisas de
  símbolos/patrones.

De extremo a extremo: desde archivos `.ts` en disco hasta respuestas de "encuentra
la forma canónica de hacer X" en milisegundos.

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
| **Advertencia** | Trampa conocida + advertencia crítica | "No usar await dentro de @PostConstruct" |
| **Especificación** | Documento de especificación | "Especificación del motor de pagos v0.2" |
| **Documentación** | Markdown extenso | README, CONTRIBUTING, documentos de diseño |

Cada entrada tiene: id, type, name, summary, body, related (referencias
cruzadas), source-location (archivo + línea).

## Configuración por paquete — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Cada paquete aporta sus propias reglas de extracción desde un archivo
`kb/kb.config.ts`:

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
});
```

`defineKnowledge` completa valores predeterminados razonables (`symbols: true`, un
conjunto estándar de decoradores, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` está presente en el tipo de configuración, pero el
descubrimiento y la indexación no lo leen en `v0.4.47`.) El descubrimiento recorre el espacio de trabajo en busca de
cada `kb/kb.config.ts` y el indexador fusiona los resultados en el almacén
central.

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index               # incremental reindex
omnitron kb index --full        # ignore cached manifests; reindex everything

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

*(Nota: el análisis de opciones de la CLI acepta `--watch` y `IKbModuleConfig.watchMode`
existe en el tipo, pero el modo de observación no está implementado en `v0.4.47` — `omnitron kb index`
ejecuta una única reindexación y finaliza.)*

→ La [página de Omnitron MCP](../omnitron/mcp.md) cubre la integración
de agentes en su totalidad.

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
const matches    = await kb.searchSymbols('Auth', 'class');
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` también acepta `builtinSpecs` y `usePrebuilt`. Ten en cuenta que
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` y `IKbModuleConfig.additionalSpecs` están declarados
en los tipos, pero marcados como `NOT IMPLEMENTED` en `v0.4.47`. Las exportaciones raíz también
incluyen `SpecsManager` y `SpecsParser`.

Las estructuras de retorno reflejan las respuestas de las herramientas MCP — consulta
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backends de almacenamiento {#store-backends}

| Backend | Cuándo | Notas |
| ------- | ------ | ----- |
| **SurrealKV** (predeterminado) | Local de un solo usuario | Basado en archivos; sobrevive a reinicios |
| **SurrealDB** (remoto) | Índice compartido de equipo | Requiere una instancia de SurrealDB en ejecución |
| **En memoria** | CI / pruebas | Volátil |

La interfaz de almacenamiento (`IKbStore`) es conectable — métodos upsert específicos
por tipo más una consulta (`query`) híbrida:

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
  listPatterns(): Promise<IPatternDoc[]>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore` (de `@omnitron-dev/kb/surreal`) es la única
implementación incluida (`surrealdb` es una dependencia peer opcional — instálala
cuando uses `SurrealKbStore`); implementa `IKbStore` para apuntar kb a cualquier
almacén de respaldo que prefieras. `@omnitron-dev/kb/surreal` también exporta `KB_SCHEMA`
y `getVectorIndexSchema(dimensions)` para inicializar o inspeccionar directamente el
esquema de SurrealDB.

## Integración con Titan DI y exportaciones de subrutas {#titan-di-and-subpaths}

Las aplicaciones que se ejecutan en Titan pueden registrar una instancia de `KnowledgeBase` o
`KnowledgeBaseService` mediante los tokens de `@omnitron-dev/kb/titan` (`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`):

```typescript
import os from 'node:os';
import path from 'node:path';
import { Module } from '@omnitron-dev/titan/decorators';
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { KB_SERVICE } from '@omnitron-dev/kb/titan';

const store = new SurrealKbStore({
  // Resolve home paths explicitly — `~` is not expanded automatically.
  url: `surrealkv://${path.join(os.homedir(), '.omnitron', 'kb.db')}`,
});
const kb = new KnowledgeBase({ store, root: process.cwd() });

@Module({
  providers: [[KB_SERVICE, { useValue: kb }]],
  exports: [KB_SERVICE],
})
export class KbAppModule {}
```

:::note{title="Compatibilidad de `KnowledgeBaseModule.forRoot` en `v0.4.47`"}
`@omnitron-dev/kb/titan` también exporta `KnowledgeBaseModule.forRoot(...)`, que
establece `module: 'KnowledgeBaseModule'` (una cadena) en lugar de un constructor de clase.
El `ModuleRegistry` de Titan requiere un constructor de clase en `DynamicModule.module`
(aunque Nexus admite objetos de proveedor `{ provide, useValue }`), por lo que debes registrar
`KnowledgeBase` / `SurrealKbStore` directamente con `[TOKEN, { useValue }]` como
se muestra arriba.
:::

El paquete también incluye el binario CLI `kb-extract` y exporta `Indexer`,
`SpecsManager` y `SpecsParser` desde la raíz del paquete junto con
`KnowledgeBase`.

Las herramientas de extracción y especificación de más bajo nivel se exponen en subrutas
dedicadas:

| Punto de entrada | Exportaciones clave |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` y auxiliares de descubrimiento de manifiestos de paquetes |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Búsqueda híbrida {#hybrid-search}

Dos índices por entrada:

| Índice | Controlador | Caso de uso |
| ------ | ----------- | ----------- |
| **Texto completo BM25** | Nativo de SurrealKV | Coincidencias de nombre exactas o parciales; consultas por palabras clave |
| **Embeddings semánticos** | Opcional (depende del modelo configurado) | Preguntas abiertas, paráfrasis |

La consulta predeterminada ejecuta ambos y combina la clasificación. Las consultas puramente
de palabras clave funcionan sin embeddings; las consultas con conciencia semántica necesitan tener
conectado un modelo de embeddings.

### Configuración del modelo de embeddings {#embedding-model-setup}

`KnowledgeBase` usa `NullEmbeddingProvider` de forma predeterminada (sin vectores
semánticos). Para habilitar la búsqueda semántica, pasa un proveedor real — los
proveedores de embeddings se encuentran en la subruta `@omnitron-dev/kb/embeddings`:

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
`OpenAIEmbeddingProvider` y `VoyageEmbeddingProvider`. Sin un
proveedor real, la búsqueda semántica no realiza ninguna acción — la búsqueda de texto completo sigue funcionando.

## Descubrimiento {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` ejecuta esto internamente durante `reindex()`. El
constructor toma la ruta a las especificaciones transversales integradas; el
método `discover(workspaceRoot)` encuentra cada `kb/kb.config.ts` en
el espacio de trabajo sin que tengas que enumerarlos manualmente.

## Cuándo usar esto directamente {#when-youd-use-this-directly}

- **Construir un servidor MCP personalizado** con herramientas específicas del proyecto
  sobre la base estándar de kb.
- **Generar documentación** de forma programática a partir de entradas de la KB.
- **Interfaz de búsqueda interna** — canaliza las consultas de kb hacia un cuadro de búsqueda.
- **Informes de arquitectura** — consulta "qué depende de titan-auth"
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

## Dónde se ubica en la pila {#where-it-sits-in-the-stack}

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

El almacén es el mismo artefacto que atiende tanto las consultas de humanos como las de
agentes — no existe una "API para agentes" separada.

## Véase también {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integración de agentes
  construida sobre este paquete
- [Omnitron / base de conocimiento en la CLI](../omnitron/cli.md#knowledge-base-mcp) —
  comandos `omnitron kb ...`
- [common](./common.md) — primitivas de utilidad que kb usa internamente
