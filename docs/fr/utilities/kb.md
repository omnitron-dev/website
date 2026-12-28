---
sidebar_position: 6
id: "fr/utilities/kb"
slug: "/fr/docs/utilities/kb"
title: "Base de connaissances (kb)"
description: "Framework de base de connaissances — intelligence de code et recherche sémantique."
locale: "fr"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework de base de connaissances pour extraire, indexer et
interroger de l'intelligence structurée à partir de bases de code TypeScript.
Il alimente le serveur MCP d'Omnitron (`omnitron kb mcp`) afin que les agents puissent
raisonner sur la base de code en utilisant les mêmes primitives que le reste de
la pile.

Vérifié par rapport à `packages/kb/src/`.

## Ce qu'il fait {#what-it-does}

- **Extrait** des connaissances structurées (symboles, modules, patrons,
  pièges, documentation) à partir des paquets TypeScript.
- **Indexe** les éléments extraits dans un magasin hybride texte intégral +
  sémantique.
- **Interroge** à l'aide de questions en langage naturel et de recherches précises
  de symboles ou de patrons.

De bout en bout : depuis les fichiers `.ts` sur disque jusqu'aux réponses du type « trouver la façon canonique
de faire X » en quelques millisecondes.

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

| Type | Rôle | Exemple |
| ---- | ---- | ------- |
| **Symbole** | Classe, interface, type, fonction, énumération | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paquet ou module fonctionnel | `titan-auth`, `omnitron/orchestrator` |
| **Patron** | Recette de développement canonique | "service-rpc-module", "preset-infrastructure" |
| **Piège** | Piège connu + avertissement critique | « Ne pas utiliser await dans @PostConstruct » |
| **Spécification** | Document de spécification | « Spécification du moteur de paiements v0.2 » |
| **Doc** | Documentation Markdown longue | README, CONTRIBUTING, documents de conception |

Chaque entrée contient : id, type, name, summary, body, related (références
croisées), source-location (fichier + ligne).

## Configuration par paquet — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Chaque paquet fournit ses propres règles d'extraction depuis un
fichier `kb/kb.config.ts` :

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

`defineKnowledge` applique des valeurs par défaut pertinentes (`symbols: true`, un
ensemble standard de décorateurs, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). La découverte parcourt l'espace de travail pour trouver chaque
`kb/kb.config.ts` et l'indexeur fusionne les résultats dans le
magasin central.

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

→ La [page MCP d'Omnitron](../omnitron/mcp.md) couvre en détail l'intégration
avec les agents.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Les formats de retour reflètent les réponses des outils MCP — voir
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Moteurs de stockage {#store-backends}

| Moteur | Quand l'utiliser | Remarques |
| ------- | ---- | ----- |
| **SurrealKV** (par défaut) | Local mono-utilisateur | Basé sur fichiers ; survit aux redémarrages |
| **SurrealDB** (distant) | Index d'équipe partagé | Nécessite une instance SurrealDB active |
| **En mémoire** | CI / tests | Volatil |

L'interface du magasin (`IKbStore`) est enfichable — des méthodes d'insertion/mise à jour
spécifiques par type plus un `query` hybride :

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

`SurrealKbStore` (issu de `@omnitron-dev/kb/surreal`) est la seule
implémentation fournie (`surrealdb` est une dépendance paire optionnelle — installez-la
lorsque vous utilisez `SurrealKbStore`) ; implémentez `IKbStore` pour connecter kb à
n'importe quel moteur de stockage de votre choix. `@omnitron-dev/kb/surreal` exporte également `KB_SCHEMA`
et `getVectorIndexSchema(dimensions)` pour initialiser ou inspecter directement le
schéma SurrealDB.

## Intégration Titan DI et sous-chemins d'export {#titan-di-and-subpaths}

Les applications s'exécutant sur Titan peuvent enregistrer la base de connaissances directement via
`@omnitron-dev/kb/titan` :

```typescript
import os from 'node:os';
import path from 'node:path';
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
      // Resolve home paths explicitly — `forRoot` passes `surrealkv://${dbPath}`
      // verbatim without expanding `~`.
      dbPath: path.join(os.homedir(), '.omnitron', 'kb.db'),
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` enregistre `KB_CONFIG`, `KB_STORE` (appuyé sur
`SurrealKbStore`) et `KB_SERVICE` (`KnowledgeBaseService`) en tant que singletons.
Le paquet fournit également le binaire CLI `kb-extract` et exporte `Indexer` depuis
la racine du paquet aux côtés de `KnowledgeBase`.

Les outils d'extraction et de spécification de bas niveau sont exposés sur des
sous-chemins dédiés :

| Point d'entrée | Exports principaux |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` et les utilitaires de découverte de manifestes de paquets |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Recherche hybride {#hybrid-search}

Deux index par entrée :

| Index | Pilote | Cas d'usage |
| ----- | ------ | -------- |
| **Texte intégral BM25** | SurrealKV natif | Correspondances exactes ou partielles de noms ; requêtes par mots-clés |
| **Embeddings sémantiques** | Optionnel (dépend du modèle configuré) | Questions ouvertes, paraphrases |

La requête par défaut exécute les deux et combine les classements. Les requêtes
purement par mots-clés fonctionnent sans embeddings ; les requêtes sémantiques nécessitent
qu'un modèle d'embeddings soit configuré.

### Configuration du modèle d'embeddings {#embedding-model-setup}

`KnowledgeBase` utilise par défaut `NullEmbeddingProvider` (aucun vecteur
sémantique). Pour activer la recherche sémantique, passez un véritable fournisseur — les
fournisseurs d'embeddings résident sur le sous-chemin `@omnitron-dev/kb/embeddings` :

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
véritable fournisseur, la recherche sémantique est sans effet — le texte intégral continue de fonctionner.

## Découverte {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` exécute cela en interne lors de `reindex()`. Le
constructeur accepte le chemin vers les spécifications transverses intégrées ; la
méthode `discover(workspaceRoot)` détecte chaque `kb/kb.config.ts` dans
l'espace de travail sans que vous ayez à les lister manuellement.

## Quand l'utiliser directement {#when-youd-use-this-directly}

- **Construire un serveur MCP personnalisé** avec des outils propres au projet
  par-dessus la base kb standard.
- **Générer de la documentation** par programme à partir des entrées KB.
- **Interface de recherche interne** — injectez les requêtes kb dans un champ de recherche.
- **Rapports d'architecture** — interrogez « ce qui dépend de titan-auth »
  pour générer des graphes de dépendances.

Pour la plupart des utilisateurs, la commande CLI `omnitron kb mcp` suffit.

## Performances {#performance}

| Opération | Temps |
| -- | ---- |
| Indexation de 1 000 fichiers source (complète) | ~10–30 s |
| Réindexation incrémentale d'un fichier modifié | ~50–200 ms |
| Requête texte intégral | < 10 ms |
| Requête sémantique (avec embeddings) | ~50–200 ms à froid ; < 50 ms à chaud |
| Démarrage du serveur MCP (à froid) | ~1–3 s |
| Appel d'outil MCP (à chaud) | ~10–50 ms |

Le modèle d'embeddings constitue le coût dominant ; le reste est quasi instantané.

## Sa place dans la pile {#where-it-sits-in-the-stack}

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

Le magasin est le même artefact desservant à la fois les requêtes humaines et celles des agents —
aucune « API agent » distincte.

## Voir aussi {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — intégration des agents
  construite au-dessus de ce paquet
- [Omnitron / CLI base de connaissances](../omnitron/cli.md#knowledge-base-mcp) —
  commandes `omnitron kb ...`
- [common](./common.md) — primitives utilitaires utilisées en interne par kb
