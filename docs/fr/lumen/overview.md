---
id: "fr/lumen/overview"
slug: "/fr/docs/lumen/overview"
title: "Présentation de Lumen"
description: "Créez un site de documentation statique avec Lumen et choisissez les paquets dont votre publication a besoin."
locale: "fr"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen est le compilateur de documents et le système de publication d'Omnitron. Il transforme un corpus de documents Markdown et PDX en HTML statique, en un index de recherche local, en miroirs Markdown et en exports exploitables par des agents. Une arborescence de documents typée et un graphe de corpus relient ces sorties aux routes, aux titres, aux références et aux métadonnées d'accès.

Utilisez-le pour un site de documentation produit, une base de connaissances d'ingénierie ou une publication technique nécessitant à la fois des pages lisibles et une réutilisation structurée. Les îlots React ajoutent des exemples interactifs là où ils sont utiles. Ce site web suit cette approche avec des composants Prism ; un document ordinaire reste lisible avant même le chargement de ses contrôles interactifs.

## Commencez par la question à laquelle vous devez répondre {#start-with-the-question-you-need-to-answer}

| Question | Lecture recommandée |
| --- | --- |
| Que se passe-t-il entre un fichier source et le navigateur ? | [Architecture](./architecture.md) détaille l'analyse syntaxique, les vérifications, la projection, le rendu et l'activation |
| Quelles parties sont prêtes et lesquelles nécessitent un travail applicatif ? | [Cas d'usage](./use-cases.md) distingue la publication statique des services authentifiés |
| Comment se compare-t-il aux autres outils de documentation ? | [Comparaison technique](./comparison.md) examine le rendu, la rédaction, la recherche et les coûts d'exploitation |
| Avec quoi puis-je réellement interagir ? | [Vitrine](./showcase.md) contient des exemples fonctionnels et explique leurs limites d'exécution |
| Comment rédiger une page ? | [Rédaction](./authoring.md) couvre les directives, les exemples typés, les mathématiques et les bacs à sable |

## Choisir la frontière {#choose-the-boundary}

| Paquet | Responsabilité |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Analyse Markdown/PDX, nœuds typés, transformations HTML/Markdown/Typst, coloration syntaxique, prise en charge des mathématiques et des diagrammes |
| `@omnitron-dev/lumen` | Graphe de corpus, portes de vérification, génération statique et CLI |
| `@omnitron-dev/lumen-ui` | Mises en page de documentation, interface de recherche locale et contexte React partagé pour les îlots activés de manière sélective |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Services documentaires exposés via Netron dans une application Titan, projection d'accès, édition sensible aux révisions et adaptateur MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversion de contenu Docusaurus et comparaison des routes et des ancres |

Prism fournit le système de composants React, les jetons de design et les contrôles de recherche et de document ; Lumen fournit le cycle de vie du document et de la publication. Leurs rôles sont complémentaires.

Une compilation statique ne nécessite aucun serveur Titan. Ajoutez Titan-Lumen uniquement lorsque l'application a besoin de services documentaires authentifiés. Un artefact statique public est lisible par quiconque reçoit ses fichiers ; les compilations privilégiées nécessitent une frontière d'hébergement correspondante.

## Construire un site de documentation {#build-a-document-site}

Commencez avec un seul document et un seul fichier de configuration. Le répertoire source détermine les routes des documents. Avec les règles de routage par défaut, `docs/intro.md` devient `/docs/intro`.

:::filetree{title="Manuel d'ingénierie"}
- `docs/` — sources des documents publics
  - `intro.md` — première page
- `lumen.config.ts` — configuration de compilation
:::

Définissez explicitement les répertoires d'entrée et de sortie :

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` rejette les routes invalides et les liens internes cassés avant de publier sa sortie. `serve` prévisualise la compilation existante ; il ne démarre pas de backend et ne déploie pas le site. `dev` recompile le contenu surveillé et recharge l'aperçu local. Redémarrez-le après avoir modifié la configuration de compilation.

## Lire et réutiliser le corpus {#read-and-reuse-the-corpus}

Chaque document public dispose d'un miroir Markdown. [Cette page au format Markdown](/fr/docs/lumen/overview.md), l'[index pour agents](https://omnitron.dev/llms.txt) et le [corpus public complet](https://omnitron.dev/llms-full.txt) sont produits à partir de la même projection publique que le site.

Ouvrez le miroir Markdown à côté de la page HTML et comparez les titres. L'index pour agents pointe vers les documents individuels. Le corpus complet les regroupe pour les clients qui ont besoin d'un seul téléchargement.

L'audience statique par défaut est anonyme. Les documents et sections restreints sont écartés par projection avant la production du HTML, de l'index de recherche ou des exports pour agents. Ne placez aucun secret dans le contenu public ni dans les props côté client.

## Accès MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Le SDK MCP officiel sert `search_corpus`, `get_document` et `lumen_inspect_ast`. Les chemins de ressources sont relatifs au corpus, par exemple `lumen://corpus/docs/intro.md`. Le point de terminaison local expose uniquement la projection anonyme : les documents et sections restreints sont absents de la recherche, des ressources et de la sortie AST. Il rejette les corpus manquants ou invalides au démarrage.

Le processus appelant détient cette frontière de confiance locale. Les rôles fournis par l'appelant n'accordent aucun accès. Utilisez l'adaptateur de Titan-Lumen pour des appels authentifiés en direct via Netron. Les deux adaptateurs partagent le point d'entrée isolé `@omnitron-dev/lumen-ast/mcp`, réservé à Node (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`) ; le point d'entrée racine de l'AST et celui du navigateur n'importent pas le SDK serveur. Les diagnostics sont envoyés sur stderr, et le transport ferme toute entrée dépassant sa limite de tampon de 1 Mio avant même l'arrivée d'un saut de ligne.

## API programmatique de corpus et de compilation {#programmatic-corpus-and-build-api}

Les sites et les outils qui intègrent Lumen directement peuvent invoquer par programmation son graphe de corpus, ses portes de vérification, son générateur statique et son lanceur CLI :

| Point d'entrée | Exports clés |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### Publications mathématiques et alternatives de preuve {#mathematical-publications}

`CorpusGraph` peut suivre les énoncés mathématiques publiés (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) à travers les éditions et les locales, et recalculer le support chaque fois qu'un document source est remplacé ou supprimé :

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Interrogez `projectCorpus(graph, { roles })` avant de vérifier `getMathSupport` pour une audience restreinte afin que les sources exclues ne puissent pas fournir de support de preuve ; utilisez `resolveMathRef(anchor, docId)` lorsque plusieurs éditions partagent la même ancre.

## Limites actuelles {#current-boundaries}

La CLI dispose de fonctionnalités opérationnelles pour la génération statique, les vérifications de corpus, les exports publics, le serveur MCP local, l'export PDF et les types d'identifiants générés. Les services plus riches relèvent d'intégrations distinctes : Titan-Lumen doit être configuré au sein d'une application, et un composant éditeur ne crée pas de service de persistance à lui seul.

Les métadonnées de locale, les vérifications d'obsolescence des traductions et l'indexation Pagefind par locale sont intégrées (y compris les index de titres par locale et une table de segmentation japonaise vérifiée lorsque la segmentation japonaise ICU est présente), tandis que les flux de rédaction de traductions, l'interface de sélection de locale et le versionnage de la documentation restent des intégrations au niveau du site. Validez explicitement la recherche multilingue. De même, un bloc de code délimité n'est pas un programme testé : `codeExamplesGate` vérifie les exemples de premier niveau vides, tandis que Twoslash n'analyse que les blocs explicitement marqués. Consultez les [limites de vérification](./architecture.md#what-checks-prove).

## Voir aussi {#continue}

- [Architecture et vérification](./architecture.md)
- [Choix de déploiement et cas d'usage](./use-cases.md)
- [Comparaison technique](./comparison.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Référence de rédaction](./authoring.md)
- [Compilation de ce site](./this-site.md)
- [Exports publics exacts des paquets](../reference/api-index.mdx)
