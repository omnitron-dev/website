---
sidebar_position: 6
id: "fr/utilities/kb"
slug: "/fr/docs/utilities/kb"
title: "Base de connaissances (kb)"
description: "Framework de base de connaissances — intelligence de code et recherche sémantique."
locale: "fr"
canonicalId: "utilities/kb"
canonicalSha256: "7d5d37fce2df8cbd"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework de base de connaissances pour extraire, indexer et interroger des informations structurées à partir de bases de code TypeScript. Il alimente le serveur MCP d'Omnitron (`omnitron kb mcp`) afin que les agents puissent raisonner sur la base de code en utilisant les mêmes primitives que le reste de la pile.

Vérifié par rapport à `packages/kb/src/`.

## Fonctionnalités {#what-it-does}

- **Extrait** des connaissances structurées (symboles, modules, patrons, pièges, documentations) à partir de paquets TypeScript.
- **Indexe** les extraits dans un magasin hybride plein texte et sémantique.
- **Interroge** avec des questions en langage naturel et des recherches précises par symbole ou patron.

De bout en bout : des fichiers `.ts` sur le disque jusqu'aux réponses « trouver la manière canonique de faire X » en quelques millisecondes.

## Architecture {#architecture}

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

## Types d'entrées {#entry-types}

| Type | Description | Exemple |
| ---- | ----------- | ------- |
| **Symbole** | Classe, interface, type, fonction, énumération | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paquet ou module fonctionnel | `titan-auth`, `omnitron/orchestrator` |
| **Patron** | Recette de développement canonique | « service-rpc-module », « preset-infrastructure » |
| **Piège** | Écueil connu + avertissement critique | « Ne pas utiliser await dans @PostConstruct » |
| **Spécification** | Document de spécification | « Spécification du moteur de paiements v0.2 » |
| **CodeChunk** (`chunk`) | Fragment de code source pour la recherche et l'embedding | Extrait de fichier ou de section |

Les enregistrements interrogeables `IKnowledgeEntry` contiennent : `id`, `kind` (`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags` et `tokens` (`filePath` et `line` sont stockés sur `ISymbolDoc`).

## Configuration par paquet — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Chaque paquet fournit ses propres règles d'extraction depuis un fichier `kb/kb.config.ts` :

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

`defineKnowledge` renseigne des valeurs par défaut raisonnables (`symbols: true`, un jeu de décorateurs standard, `entryPoints: ['src/index.ts']`, `specs: './specs'`). (`relationships` est présent dans le type de configuration, mais n'est pas lu par la découverte ni par l'indexation en `v0.4.48`.) La découverte parcourt l'espace de travail pour trouver chaque fichier `kb/kb.config.ts` et l'indexeur fusionne les résultats dans le magasin central.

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

*(Remarque : `--watch` est accepté par l'analyseur d'options de la CLI et `IKbModuleConfig.watchMode` existe dans le type, mais le mode surveillance n'est pas implémenté en `v0.4.48` — `omnitron kb index` exécute une seule réindexation et se termine.)*

→ La [page MCP d'Omnitron](../omnitron/mcp.md) couvre intégralement l'intégration avec les agents.

## API programmatique {#programmatic-api}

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
const moduleInfo = await kb.getModule('titan-auth');       // config.module from kb/kb.config.ts
const deps       = await kb.getDependencies('titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` accepte également `builtinSpecs` et `usePrebuilt`. Notez que `IQueryOptions.includeScores`, `IQueryResult.scores`, `IKbModuleConfig.watchMode` et `IKbModuleConfig.additionalSpecs` sont déclarés dans les types, mais marqués `NOT IMPLEMENTED` en `v0.4.48`. Les exports racine incluent aussi `SpecsManager` et `SpecsParser`.

Les formats de retour reflètent les réponses des outils MCP — consultez [MCP d'Omnitron](../omnitron/mcp.md#kb-tools).

## Moteurs de stockage {#store-backends}

| Moteur | Cas d'usage | Remarques |
| ------ | ----------- | --------- |
| **SurrealKV** (par défaut) | Local mono-utilisateur | Basé sur des fichiers ; persiste après redémarrage |
| **SurrealDB** (distant) | Index d'équipe partagé | Nécessite une instance SurrealDB en cours d'exécution |
| **En mémoire** | CI / tests | Volatil |

L'interface du magasin (`IKbStore`) est extensible — des méthodes d'insertion/mise à jour (`upsert`) propres à chaque type ainsi qu'une méthode hybride `query` :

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

`SurrealKbStore` (provenant de `@omnitron-dev/kb/surreal`) est la seule implémentation fournie (`surrealdb` est une dépendance pair optionnelle — installez-la lorsque vous utilisez `SurrealKbStore`) ; implémentez `IKbStore` pour connecter `kb` à n'importe quel moteur de stockage de votre choix. `@omnitron-dev/kb/surreal` exporte également `KB_SCHEMA` et `getVectorIndexSchema(dimensions)` pour initialiser ou inspecter directement le schéma SurrealDB.

## Intégration DI Titan et exports par sous-chemins {#titan-di-and-subpaths}

Les applications exécutées sur Titan peuvent enregistrer une instance `KnowledgeBase` ou `KnowledgeBaseService` via les jetons `@omnitron-dev/kb/titan` (`KB_CONFIG`, `KB_STORE`, `KB_SERVICE`) :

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

:::note{title="Compatibilité de `KnowledgeBaseModule.forRoot` dans la `v0.4.48`"}
`@omnitron-dev/kb/titan` exporte également `KnowledgeBaseModule.forRoot(...)`, qui définit `module: 'KnowledgeBaseModule'` (une chaîne de caractères) plutôt qu'un constructeur de classe. Le `ModuleRegistry` de Titan exige un constructeur de classe sur `DynamicModule.module` (bien que Nexus prenne en charge les objets fournisseurs `{ provide, useValue }`) ; enregistrez donc directement `KnowledgeBase` / `SurrealKbStore` avec `[TOKEN, { useValue }]` comme indiqué ci-dessus.
:::

Le paquet fournit aussi le binaire CLI `kb-extract` et exporte `Indexer`, `SpecsManager` et `SpecsParser` depuis la racine du paquet aux côtés de `KnowledgeBase`.

Les outils d'extraction et de spécification de plus bas niveau sont exposés sur des sous-chemins dédiés :

| Point d'entrée | Principaux exports |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` et assistants de découverte de manifestes de paquets |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Recherche hybride {#hybrid-search}

Deux chemins de recherche dans `SurrealKbStore.query()` :

| Chemin de recherche | Moteur | Cas d'usage |
| ------------------- | ------ | ----------- |
| **Filtrage par sous-chaîne** | `string::contains` sur `spec`, `symbol`, `gotcha`, `pattern` | Mots-clés insensibles à la casse et correspondances exactes ou partielles de symboles |
| **Embeddings sémantiques** | KNN cosinus HNSW optionnel sur `spec` (nécessite `embeddingDimension` sur `SurrealKbStore`) | Questions ouvertes, paraphrases |

Par défaut, `query()` effectue une recherche de sous-chaîne insensible à la casse sur `spec`, `symbol`, `gotcha` et `pattern` (pas sur `chunk`), puis ajoute éventuellement les correspondances par similarité cosinus HNSW dédupliquées depuis `spec` sans reclassement par score combiné (pas d'index plein texte BM25 en `v0.4.48`). Les requêtes par mots-clés purs fonctionnent sans embeddings ; les correspondances sémantiques nécessitent à la fois un fournisseur d'embeddings et une valeur `embeddingDimension` correspondante sur `SurrealKbStore`.

### Configuration du modèle d'embeddings {#embedding-model-setup}

`KnowledgeBase` utilise par défaut `NullEmbeddingProvider` (aucun vecteur sémantique). Pour activer la recherche sémantique, passez un véritable fournisseur depuis `@omnitron-dev/kb/embeddings` **et** définissez `embeddingDimension` sur `SurrealKbStore` afin que `store.initialize()` crée l'index vectoriel HNSW :

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const store = new SurrealKbStore({
  url:                'surrealkv://./.omnitron/kb.db',
  embeddingDimension: embeddings.dimension,
});

const kb = new KnowledgeBase({ store, root: process.cwd(), embeddings });
```

Fournisseurs inclus : `NullEmbeddingProvider` (par défaut, également exporté depuis la racine du paquet), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` et `VoyageEmbeddingProvider`. Sans fournisseur réel, la recherche sémantique est sans effet — la recherche plein texte continue de fonctionner.

## Découverte {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` exécute ceci en interne lors de `reindex()`. Le constructeur prend le chemin vers les spécifications transversales intégrées ; la méthode `discover(workspaceRoot)` trouve chaque fichier `kb/kb.config.ts` dans l'espace de travail sans que vous ayez à les lister manuellement.

## Quand l'utiliser directement {#when-youd-use-this-directly}

- **Construire un serveur MCP personnalisé** avec des outils propres au projet par-dessus la base `kb` standard.
- **Générer de la documentation** par programme à partir des entrées de la base de connaissances.
- **Interface de recherche interne** — relier les requêtes `kb` à un champ de recherche.
- **Rapports d'architecture** — interroger « what depends on titan-auth » pour générer des graphes de dépendances.

Pour la plupart des utilisateurs, la CLI `omnitron kb mcp` suffit.

## Performances {#performance}

| Opération | Durée |
| --------- | ----- |
| Indexation de 1 000 fichiers source (complète) | ~10–30 s |
| Réindexation incrémentale d'un fichier modifié | ~50–200 ms |
| Requête plein texte | inférieure à 10 ms |
| Requête sémantique (avec embeddings) | ~50–200 ms à froid ; inférieure à 50 ms à chaud |
| Démarrage du serveur MCP (à froid) | ~1–3 s |
| Appel d'outil MCP (à chaud) | ~10–50 ms |

Le modèle d'embeddings représente le coût dominant ; le reste est quasi gratuit.

## Place dans la pile {#where-it-sits-in-the-stack}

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

Le magasin est le même artefact servant aussi bien les requêtes humaines que celles des agents — il n'y a pas d'« API agent » séparée.

## Voir aussi {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — intégration des agents construite au-dessus de ce paquet
- [Omnitron / Base de connaissances CLI](../omnitron/cli.md#knowledge-base-mcp) — commandes `omnitron kb ...`
- [common](./common.md) — primitives utilitaires utilisées en interne par `kb`
