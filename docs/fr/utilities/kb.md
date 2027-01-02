---
sidebar_position: 6
id: "fr/utilities/kb"
slug: "/fr/docs/utilities/kb"
title: "Base de connaissances (kb)"
description: "Framework de base de connaissances — intelligence du code et recherche sémantique."
locale: "fr"
canonicalId: "utilities/kb"
canonicalSha256: "380f5816a1e01d3f"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework de base de connaissances pour extraire, indexer et
interroger des informations structurées issues de bases de code TypeScript.
Il alimente le serveur MCP d'Omnitron (`omnitron kb mcp`) afin que les agents
puissent raisonner sur la base de code en utilisant les mêmes primitives que le reste
de la pile.

Vérifié par rapport à `packages/kb/src/`.

## Ce qu'il fait {#what-it-does}

- **Extrait** des connaissances structurées (symboles, modules, patrons,
  pièges, documentations) à partir de paquets TypeScript.
- **Indexe** les éléments extraits dans un magasin hybride plein texte et
  sémantique.
- **Interroge** à l'aide de questions en langage naturel et de recherches
  précises de symboles ou de patrons.

De bout en bout : des fichiers `.ts` sur disque jusqu'aux réponses du type « trouver la manière canonique de faire X » en quelques millisecondes.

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
| **Piège (Gotcha)** | Piège connu et avertissement critique | « Ne pas utiliser await dans @PostConstruct » |
| **Spécification** | Document de spécification | « Spécification du moteur de paiement v0.2 » |
| **Doc** | Markdown détaillé | README, CONTRIBUTING, documents de conception |

Chaque entrée comporte : id, type, name, summary, body, related (références croisées), source-location (fichier + ligne).

## Configuration par paquet — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Chaque paquet contribue ses propres règles d'extraction à partir d'un fichier
`kb/kb.config.ts` :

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

`defineKnowledge` renseigne des valeurs par défaut pertinentes (`symbols: true`, un
jeu standard de décorateurs, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` est présent sur le type de configuration mais n'est pas
lu par la découverte ni par l'indexation dans `v0.4.48`.) La découverte parcourt l'espace de travail à la recherche de
chaque `kb/kb.config.ts` et l'indexeur fusionne les résultats dans le magasin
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

*(Remarque : `--watch` est accepté par l'analyse des options CLI et `IKbModuleConfig.watchMode`
existe sur le type, mais le mode watch n'est pas implémenté dans `v0.4.48` — `omnitron kb index`
exécute une réindexation unique puis se termine.)*

→ La [page Omnitron MCP](../omnitron/mcp.md) couvre l'intégration
des agents dans son intégralité.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` accepte également `builtinSpecs` et `usePrebuilt`. Notez que
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` et `IKbModuleConfig.additionalSpecs` sont déclarés
sur les types mais marqués `NOT IMPLEMENTED` dans `v0.4.48`. Les exports racine
incluent également `SpecsManager` et `SpecsParser`.

Les formats de retour reflètent les réponses des outils MCP — voir
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backends de stockage {#store-backends}

| Backend | Quand l'utiliser | Remarques |
| ------- | ---------------- | --------- |
| **SurrealKV** (par défaut) | En local, mono-utilisateur | Basé sur des fichiers ; survit aux redémarrages |
| **SurrealDB** (distant) | Index d'équipe partagé | Nécessite une instance SurrealDB active |
| **In-memory** | CI / tests | Volatil |

L'interface de stockage (`IKbStore`) est extensible — des méthodes
d'upsert spécifiques par type plus une méthode hybride `query` :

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

`SurrealKbStore` (de `@omnitron-dev/kb/surreal`) est la seule
implémentation fournie (`surrealdb` est une dépendance homologue optionnelle — installez-la
lorsque vous utilisez `SurrealKbStore`) ; implémentez `IKbStore` pour pointer kb vers
le backend de stockage de votre choix. `@omnitron-dev/kb/surreal` exporte également `KB_SCHEMA`
et `getVectorIndexSchema(dimensions)` pour initialiser ou inspecter directement le
schéma SurrealDB.

## Intégration Titan DI et exports de sous-chemins {#titan-di-and-subpaths}

Les applications exécutées sur Titan peuvent enregistrer une instance de `KnowledgeBase` ou de
`KnowledgeBaseService` via les jetons `@omnitron-dev/kb/titan` (`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`) :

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

:::note{title="Compatibilité de `KnowledgeBaseModule.forRoot` dans `v0.4.48`"}
`@omnitron-dev/kb/titan` exporte également `KnowledgeBaseModule.forRoot(...)`, qui
définit `module: 'KnowledgeBaseModule'` (une chaîne de caractères) plutôt qu'un constructeur de classe.
Le `ModuleRegistry` de Titan exige un constructeur de classe sur `DynamicModule.module`
(bien que Nexus prenne en charge les objets fournisseurs `{ provide, useValue }`), enregistrez donc
`KnowledgeBase` / `SurrealKbStore` directement avec `[TOKEN, { useValue }]` comme
indiqué ci-dessus.
:::

Le paquet fournit également le binaire CLI `kb-extract` et exporte `Indexer`,
`SpecsManager` et `SpecsParser` depuis la racine du paquet aux côtés de
`KnowledgeBase`.

Les outils d'extraction et de spécification de plus bas niveau sont exposés sur des
sous-chemins dédiés :

| Point d'entrée | Exports clés |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` et utilitaires de découverte des manifestes de paquets |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Recherche hybride {#hybrid-search}

Deux index par entrée :

| Index | Pilote | Cas d'usage |
| ----- | ------ | ----------- |
| **BM25 plein texte** | Natif SurrealKV | Correspondances exactes / partielles de noms ; requêtes par mots-clés |
| **Embeddings sémantiques** | Optionnel (dépend du modèle configuré) | Questions ouvertes, paraphrases |

La requête par défaut exécute les deux et combine les classements. Les requêtes
purement par mots-clés fonctionnent sans embeddings ; les requêtes sémantiques nécessitent
la configuration d'un modèle d'embedding.

### Configuration du modèle d'embedding {#embedding-model-setup}

`KnowledgeBase` utilise par défaut `NullEmbeddingProvider` (aucun vecteur
sémantique). Pour activer la recherche sémantique, passez un vrai fournisseur — les
fournisseurs d'embedding se trouvent sur le sous-chemin
`@omnitron-dev/kb/embeddings` :

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Fournisseurs inclus : `NullEmbeddingProvider` (par défaut, également exporté
depuis la racine du paquet), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` et `VoyageEmbeddingProvider`. Sans un
vrai fournisseur, la recherche sémantique est sans effet — la recherche plein texte continue de fonctionner.

## Découverte {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` exécute cela en interne pendant `reindex()`. Le
constructeur prend le chemin vers les spécifications transversales intégrées ; la
méthode `discover(workspaceRoot)` trouve chaque `kb/kb.config.ts` dans
l'espace de travail sans que vous ayez à les lister manuellement.

## Cas d'utilisation directe {#when-youd-use-this-directly}

- **Construire un serveur MCP personnalisé** avec des outils spécifiques au projet
  par-dessus la base kb standard.
- **Générer de la documentation** par programmation à partir des entrées KB.
- **Interface de recherche interne** — rediriger les requêtes kb vers un champ de recherche.
- **Rapports d'architecture** — interroger « what depends on titan-auth »
  pour générer des graphes de dépendances.

Pour la plupart des utilisateurs, la CLI `omnitron kb mcp` suffit.

## Performances {#performance}

| Opération | Temps |
| --------- | ----- |
| Indexation de 1 000 fichiers source (complète) | ~10–30 s |
| Réindexation incrémentale d'1 fichier modifié | ~50–200 ms |
| Requête plein texte | inférieur à 10 ms |
| Requête sémantique (avec embeddings) | ~50–200 ms à froid ; inférieur à 50 ms à chaud |
| Démarrage du serveur MCP (à froid) | ~1–3 s |
| Appel d'outil MCP (à chaud) | ~10–50 ms |

Le modèle d'embedding représente le coût dominant ; le reste est quasi gratuit.

## Place dans la pile applicative {#where-it-sits-in-the-stack}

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

Le magasin est le même artefact desservant à la fois les requêtes humaines
et celles des agents — pas d'« API agent » distincte.

## Voir aussi {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — intégration d'agent
  construite par-dessus ce paquet
- [Omnitron / CLI knowledge base](../omnitron/cli.md#knowledge-base-mcp) —
  commandes `omnitron kb ...`
- [common](./common.md) — primitives utilitaires utilisées en interne par kb
