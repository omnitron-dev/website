---
sidebar_position: 6
id: "pt-br/utilities/kb"
slug: "/pt-br/docs/utilities/kb"
title: "Base de conhecimento (kb)"
description: "Framework de base de conhecimento — inteligência de código + busca semântica."
locale: "pt-br"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Um framework de base de conhecimento para extrair, indexar e
consultar inteligência estruturada a partir de bases de código TypeScript.
Alimenta o servidor MCP do Omnitron (`omnitron kb mcp`) para que agentes possam
raciocinar sobre a base de código usando as mesmas primitivas que o restante da
stack utiliza.

Verificado com base em `packages/kb/src/`.

## O que ele faz {#what-it-does}

- **Extrai** conhecimento estruturado (símbolos, módulos, padrões,
  armadilhas conhecidas, documentos) de pacotes TypeScript.
- **Indexa** os itens extraídos em um armazenamento híbrido de texto completo +
  semântico.
- **Consulta** com perguntas em linguagem natural e buscas precisas por
  símbolos/padrões.

De ponta a ponta: de arquivos `.ts` em disco a respostas de "encontre a forma canônica
de fazer X" em milissegundos.

## Arquitetura {#architecture}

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

| Tipo | O que é | Exemplo |
| ---- | ------- | ------- |
| **Symbol** | Classe, interface, tipo, função, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Pacote ou módulo de funcionalidade | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Receita canônica de desenvolvimento | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Armadilha conhecida + aviso crítico | "Não use await dentro de @PostConstruct" |
| **Spec** | Documento de especificação | "Payments engine spec v0.2" |
| **Doc** | Markdown longo | README, CONTRIBUTING, documentos de design |

Cada entrada possui: id, type, name, summary, body, related (referências
cruzadas), source-location (arquivo + linha).

## Configuração por pacote — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Cada pacote contribui com suas próprias regras de extração a partir de um
arquivo `kb/kb.config.ts`:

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

`defineKnowledge` preenche padrões sensatos (`symbols: true`, um
conjunto padrão de decorators, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). A descoberta percorre o workspace em busca de cada
`kb/kb.config.ts` e o indexador mescla os resultados no
armazenamento central.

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

→ [Página MCP do Omnitron](../omnitron/mcp.md) aborda a integração com
agentes em detalhes.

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

Os formatos de retorno espelham as respostas das ferramentas MCP — veja
[MCP do Omnitron](../omnitron/mcp.md#kb-tools).

## Backends de armazenamento {#store-backends}

| Backend | Quando usar | Observações |
| ------- | ----------- | ----------- |
| **SurrealKV** (padrão) | Local para usuário único | Baseado em arquivo; sobrevive a reinicializações |
| **SurrealDB** (remoto) | Índice compartilhado pela equipe | Requer uma instância SurrealDB em execução |
| **In-memory** | CI / testes | Volátil |

A interface de armazenamento (`IKbStore`) é plugável — métodos de
upsert específicos por tipo mais um `query` híbrido:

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

`SurrealKbStore` (de `@omnitron-dev/kb/surreal`) é a única
implementação fornecida; implemente `IKbStore` para apontar o kb para qualquer
backend de armazenamento de sua preferência. `@omnitron-dev/kb/surreal` também exporta `KB_SCHEMA`
e `getVectorIndexSchema(dimensions)` ao inicializar ou inspecionar o
esquema do SurrealDB diretamente.

## Integração com Titan DI e exportações de subcaminhos {#titan-di-and-subpaths}

Aplicações executando no Titan podem registrar a base de conhecimento diretamente por meio de
`@omnitron-dev/kb/titan`:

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

`KnowledgeBaseModule.forRoot` registra `KB_CONFIG`, `KB_STORE` (com suporte de
`SurrealKbStore`) e `KB_SERVICE` (`KnowledgeBaseService`) como singletons.

Ferramentas de extração e especificação de nível mais baixo são expostas em
subcaminhos dedicados:

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Busca híbrida {#hybrid-search}

Dois índices por entrada:

| Índice | Driver | Caso de uso |
| ----- | ------ | -------- |
| **Texto completo BM25** | Nativo do SurrealKV | Correspondências exatas / parciais de nomes; consultas por palavra-chave |
| **Embeddings semânticos** | Opcional (depende do modelo configurado) | Perguntas abertas, paráfrases |

A consulta padrão executa ambos e combina os rankings. Consultas
puramente por palavra-chave funcionam sem embeddings; consultas com percepção semântica
precisam de um modelo de embedding conectado.

### Configuração do modelo de embeddings {#embedding-model-setup}

`KnowledgeBase` usa `NullEmbeddingProvider` por padrão (sem vetores
semânticos). Para habilitar a busca semântica, passe um provedor real — os
provedores de embeddings ficam no subcaminho
`@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Provedores fornecidos: `NullEmbeddingProvider` (padrão, também exportado
da raiz do pacote), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` e `VoyageEmbeddingProvider`. Sem um
provedor real, a busca semântica é um no-op — o texto completo continua funcionando.

## Descoberta {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` executa isso internamente durante `reindex()`. O
construtor recebe o caminho para as especificações transversais integradas; o
método `discover(workspaceRoot)` encontra cada `kb/kb.config.ts` no
workspace sem que você precise listá-los manualmente.

## Quando usar isto diretamente {#when-youd-use-this-directly}

- **Construir um servidor MCP personalizado** com ferramentas específicas do projeto
  sobre a base padrão do kb.
- **Gerar documentação** programaticamente a partir de entradas da KB.
- **UI de busca interna** — conectar consultas do kb a uma caixa de busca.
- **Relatórios arquiteturais** — consultar "what depends on titan-auth"
  para gerar grafos de dependência.

Para a maioria dos usuários, a CLI `omnitron kb mcp` é suficiente.

## Desempenho {#performance}

| Operação | Tempo |
| -- | ---- |
| Indexar 1 000 arquivos-fonte (completo) | ~10–30 s |
| Reindexação incremental de 1 arquivo alterado | ~50–200 ms |
| Consulta de texto completo | abaixo de 10 ms |
| Consulta semântica (com embeddings) | ~50–200 ms a frio; abaixo de 50 ms aquecido |
| Inicialização do servidor MCP (a frio) | ~1–3 s |
| Chamada de ferramenta MCP (aquecida) | ~10–50 ms |

O modelo de embeddings é o custo dominante; o restante é quase gratuito.

## Onde ele se encaixa na stack {#where-it-sits-in-the-stack}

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

O armazenamento é o mesmo artefato que atende tanto a consultas humanas quanto de
agentes — nenhuma "API para agentes" separada.

## Veja também {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integração com agentes
  construída sobre este pacote
- [Omnitron / CLI knowledge base](../omnitron/cli.md#knowledge-base-mcp) —
  comandos `omnitron kb ...`
- [common](./common.md) — primitivas utilitárias que o kb usa internamente
