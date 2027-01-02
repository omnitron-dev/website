---
id: "fr/lumen/architecture"
slug: "/fr/docs/lumen/architecture"
title: "Architecture de Lumen"
description: "Suivez un document à travers l'analyse syntaxique, la projection d'accès, le rendu statique, la recherche locale et l'activation dans le navigateur."
locale: "fr"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Architecture de Lumen {#lumen-architecture}

Lumen sépare le sens du document, sa publication et son comportement dans le navigateur. Le compilateur produit un arbre typé ; le corpus attribue l'identité du document et résout les références ; l'éditeur génère les artefacts destinés à une audience sélectionnée. Des composants React de confiance rendent ensuite certaines zones interactives. Cette séparation permet à un même document d'alimenter une page web, un client Markdown, un index de recherche ou un PDF sans traiter la source comme un module applicatif.

## Explorer le pipeline {#explore-the-pipeline}

Choisissez une étape dans cet exemple Prism fonctionnel. Les panneaux d'analyse syntaxique, de résolution de liens, de vérification, de projection et de publication affichent les résultats capturés depuis les API Lumen installées pour un petit corpus fictif. L'étape **Activate** contient une véritable mise à jour d'état React. La sélection d'étape elle-même ne reconstruit pas de site et ne démarre aucun service.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="fr" />

L'étape **Verify** compare un lien accepté à une cible manquante ; **Project** montre pourquoi la suppression de contenu restreint avant publication diffère de son masquage dans le navigateur. **Render** vous permet d'inspecter le HTML, le Markdown, les enregistrements de recherche et l'index pour agents. Le panneau source expose le composant d'exemple utilisé ici.

## Suivre un document {#follow-a-document}

| Étape | Entrée | Sortie | S'exécute dans |
| --- | --- | --- | --- |
| Analyse | Markdown/PDX et frontmatter | `LumenDocumentAst`, positions et diagnostics | Processus de build ; les API d'analyse sont également utilisables indépendamment |
| Assemblage | Documents analysés et configuration des routes | `CorpusGraph` avec identifiants, routes, ancres et relations déclarées | Processus de build |
| Vérification | Graphe, arbres de documents et portes sélectionnées | Résultats nommés avec erreurs ou avertissements | CLI ou votre propre intégration |
| Projection | Corpus et rôles d'audience | Documents et sections autorisés, avec métadonnées dérivées | Avant le rendu public, l'indexation et les exports |
| Publication | Documents projetés, mise en page de confiance et registre d'îlots | HTML, ressources regroupées, fichiers Pagefind, miroirs Markdown et exports pour agents | Processus de build |
| Activation | HTML publié, descripteurs d'îlots et registre client | Composants interactifs sous `LumenShell` | Navigateur du lecteur |

Ces étapes décrivent des responsabilités, et non la garantie que chaque commande exécute toutes les portes de contrôle. Le [tableau des vérifications](#what-checks-prove) explique cette distinction. L'activation dans le navigateur ne réanalyse pas l'ensemble du corpus source et ne démarre aucun service Titan.

## Un document est une donnée ; un composant est du code de confiance {#a-document-is-data-a-component-is-trusted-code}

Le point d'entrée public `@omnitron-dev/lumen-ast` exporte `parseDocument`, `parseDocumentSync`, des nœuds typés et des transformations. L'analyseur accepte le Markdown, les directives prises en charge et les widgets PDX littéraux. Il n'exécute ni imports MDX, ni expressions JavaScript arbitraires, ni expressions de gestionnaires d'événements issues du texte du document.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget désigne un composant dans le registre de confiance du site et lui transmet des données sérialisables. Le build a besoin de ce composant pour produire un aperçu initial exploitable ; le navigateur a besoin de l'enregistrement correspondant pour y attacher le comportement. Un enregistrement manquant constitue une erreur d'intégration, et non un nouveau composant déduit de son nom.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` est l'enveloppe de ce site autour du composant `ComponentExample` de Lumen UI (`@omnitron-dev/lumen-ui/blocks`) ; ce n'est pas une balise intégrée à Lumen disponible dans tous les projets. Sa source et son aperçu proviennent du même module d'exemple. Consultez [rédaction](./authoring.md) pour les détails d'enregistrement et d'affichage de la source.

## Le graphe relie les documents {#the-graph-connects-documents}

`CorpusGraph` stocke les identifiants de documents, les chemins sources, les routes de sortie, les ancres de titres, les objets mathématiques et les relations. Les liens peuvent être résolus via le graphe plutôt que de reposer uniquement sur les noms de fichiers. Les arêtes de dépendance explicites participent à l'ordonnancement des dépendances ; les liens de navigation ordinaires peuvent former des cycles.

`lumen types --outDir generated` publie des unions d'identifiants de documents publics, de routes et d'identifiants d'objets mathématiques. Les applications peuvent consommer ces déclarations là où elles ont besoin d'une vérification des identifiants à la compilation. Cela ne type pas automatiquement chaque lien Markdown ni chaque chaîne arbitraire dans le code applicatif.

## Ce que prouvent les vérifications {#what-checks-prove}

| Vérification | Preuve mise en œuvre | Limite |
| --- | --- | --- |
| Analyse syntaxique et assemblage des routes | Diagnostics de syntaxe ; les identifiants/routes en double et les routes invalides sont rejetés | Un document valide peut tout de même contenir une affirmation inexacte |
| `linksGate` et `anchorsGate` | Les cibles internes et les fragments sont résolus dans le corpus | Les URL externes et le comportement HTTP déployé nécessitent des vérifications distinctes |
| `codeDefaultsGate` | Les valeurs par défaut documentées sélectionnées sont comparées aux déclarations TypeScript prises en charge, y compris les fichiers sources explicitement référencés | Ne peut pas déduire chaque valeur par défaut à l'exécution ni chaque branche de configuration |
| `undocumentedExportsGate` | Les symboles déclarés et les exports sources sélectionnés sont rapprochés des éléments de documentation | La mention d'un symbole n'établit pas une couverture comportementale |
| `codeExamplesGate` | Les blocs de code vides de premier niveau sont rejetés | Ne compile pas et n'exécute pas les exemples |
| `mathKernelGate` | Intégrité des dépendances et références mathématiques, détection de cycles et diagnostics de traduction obsolète | Ce n'est ni un assistant de preuve ni un vérificateur de théorèmes |
| Un bloc `typescript twoslash` | Analyse du service de langage TypeScript de ce bloc avec les bibliothèques standard empaquetées | N'exécute pas l'exemple et ne résout pas les dépendances de l'espace de travail de ce site |

`lumen check` exécute l'ensemble des portes intégrées ainsi que les portes personnalisées configurées ; `--gates` sélectionne un sous-ensemble. `lumen build` effectue les vérifications d'analyse/de routes, les vérifications de liens/d'ancres configurées et les portes personnalisées. Il n'exécute pas implicitement toute la suite `check`. Configurez les liens et ancres cassés sur `throw` lorsque la publication doit s'interrompre en cas d'erreur.

Ce dépôt ajoute des vérifications de sources, d'imports, de routes et de navigateur pour couvrir ses propres engagements. Ces scripts relèvent de l'intégration du site web, et non de capacités automatiquement héritées par un nouveau projet Lumen. Un échec doit nommer sa preuve : erreur d'analyse syntaxique, ancre non résolue, import invalide, contrôle inaccessible ou rédaction inexacte.

## Une projection publique, plusieurs sorties {#one-public-projection-several-outputs}

L'audience par défaut est anonyme. `projectDocumentAst`, `projectCorpusDocument` et `projectCorpus` appliquent les règles d'accès avant de dériver les sorties publiques, en reconstruisant `headers` à partir des titres visibles et en re-dérivant les titres inférés depuis le premier titre visible (ou l'identifiant du document) afin que les sections restreintes ne fuitent jamais dans `<title>`, `og:title`, `llms.txt` ou `llms-full.txt`. L'arbre projeté fournit le contenu pour le HTML, le texte de recherche, les miroirs Markdown et les exports pour agents (y compris les fragments découpés par langue `llms-full/<locale>/NNNN.txt` lorsque `llmsFull: { mode: 'split', maxBytes }` est configuré). Les données de navigation publique et de mise en page doivent utiliser ce même corpus projeté.

Un artefact statique ne dispose d'aucune vérification d'identité au moment de la requête. Quiconque reçoit un build privilégié peut en lire les fichiers, y compris les fragments de recherche et les exports Markdown. Maintenez les artefacts publics et privilégiés dans des périmètres de publication distincts et inspectez tous les formats de sortie. Masquer un élément de navigation ne constitue pas une politique d'accès.

Pagefind crée un index local pendant le build. Le navigateur récupère ses modules et fragments publiés depuis l'hôte du site ; les requêtes ordinaires ne nécessitent ni service SaaS de recherche ni point de terminaison Titan. Vos journaux d'hébergement, îlots personnalisés, outils d'analytique et fournisseurs de recherche additionnels restent des décisions distinctes en matière de confidentialité. Pagefind indexe chaque document sous sa locale canonique (en se repliant sur la valeur par défaut configurée uniquement lorsqu'elle est omise), émet des index de titres par locale (`lumen-titles.<tag>.<hash>.json`) et — lorsque la prise en charge ICU du japonais détecte des frontières non ambiguës — émet une table de segmentation japonaise vérifiée (`lumen-segments.ja.<hash>.json`) chargée à la demande avec vérification d'empreinte. Les clients de recherche Worker et en ligne utilisent tous deux le SHA-256 de `pagefind-entry.json` comme balise de cache de métadonnées, autorisent 15 secondes d'inactivité / 90 secondes au total par transfert de fichier et effectuent une nouvelle tentative contournant le cache en cas d'erreurs réseau transitoires ou 408/429/5xx ; déployez l'intégralité du répertoire `pagefind/` en bloc et validez explicitement les index de langue générés.

Pour un manuel hébergé à `/manual/`, faites pointer un composant `LumenSearchDialog` personnalisé vers `/manual/pagefind/pagefind.js`. Lumen 0.4.13 stocke les routes relativement à l'index et laisse Pagefind résoudre le préfixe de déploiement. Ses entrées publiques `buildSearchIndex` incluent le chemin complet du site et respectent `trailingSlash`. `LumenSearchDialog` accepte également `describeResult` (associé à `resolveSearchSelection`) pour valider les ancres de chapitres publiées par rapport à un manifeste et identifier la `contentLocale` du chapitre disponible lorsqu'une traduction est manquante, sans requêtes réseau supplémentaires.

## HTML statique et activation sélective de React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporte `LumenShell`, les primitives d'exécution des îlots, ainsi que les composants de navigation et de recherche. Les îlots partagent le contexte de fournisseur React du shell. Leur déclencheur `load`, `idle`, `visible`, `interaction` ou personnalisé `on<event>` contrôle le moment de l'activation (les props traversent une frontière JSON stricte plafonnée à `MAX_ISLAND_PROPS_BYTES` = `256 KiB` et `64` niveaux d'imbrication). Le runtime préserve l'aperçu serveur jusqu'à ce que son remplacement soit validé ; le HTML source reste disponible pendant le chargement du code différé. Lors du passage de relais de l'aperçu, `replacePreview` vérifie si la cible de focus de remplacement ou l'un de ses ancêtres est désactivé, masqué, inerte ou doté de `aria-hidden="true"`, en conservant le focus sur le contrôle de l'aperçu lorsqu'un remplacement est masqué aux technologies d'assistance.

Ce manuel fournit un client à l'échelle du site pour son en-tête, sa recherche et ses exemples. Pour les projets utilisant la mise en page et le client par défaut, Lumen charge le client sur les pages contenant des onglets de document, des diagrammes ou des widgets. Un manuel dont le seul contrôle est un groupe `:::tabs` bénéficie de la navigation au clavier, et les pages Markdown simples du même build n'ont besoin d'aucun script client. Tous les panneaux restent lisibles avant l'activation. Lors de l'hydratation des onglets, un panneau qui détient déjà le focus clavier a priorité sur le fragment d'URL et propage sa valeur aux groupes `syncKey` correspondants, tandis que `LumenShell` diffère le repliement des panneaux d'onglets statiques jusqu'à la fin de toute pression active du pointeur n'importe où dans le document afin que les liens situés sous un groupe d'onglets ne se décalent pas sous un clic.

Un îlot n'est pas un bac à sable de sécurité. Le code de son composant de confiance dispose des capacités ordinaires de votre application cliente. Le playground QuickJS isolé est un mécanisme d'exécution distinct doté d'une frontière différente. N'utilisez pas le chargement différé d'un îlot comme restriction d'accès.

Mermaid constitue également une charge de travail distincte dans le navigateur : son véritable moteur convertit la source du diagramme en SVG après activation. Sans JavaScript, les lecteurs conservent la solution de repli source. La coloration syntaxique, l'analyse Twoslash explicitement demandée et la composition HTML KaTeX peuvent avoir lieu pendant le build. Ces opérations ont des coûts différents et ne doivent pas être regroupées sous l'affirmation que chaque fonctionnalité est statique.

### Rendu d'un corpus volumineux {#rendering-a-large-corpus}

À partir de Lumen 0.4.13, le moteur de rendu traite quatre documents à la fois par défaut. Définissez `renderConcurrency` dans `lumen.config.ts` pour choisir un autre entier positif. Le délai limite de 30 secondes d'une page démarre au début de son rendu. Si une page échoue, Lumen annule les rendus actifs et conserve la génération publiée précédente. Les routes et les entrées du manifeste suivent l'ordre du corpus même lorsqu'une page ultérieure se termine en premier. Le moteur de rendu cède le contrôle entre les pages afin que les aperçus React suspendus puissent terminer leur chargement lors d'un build parallèle. Pour les builds statiques utilisant une seule identité Prism immuable, `externalSsrStyles: true`, `cacheSsrThemes: true` (appuyé sur `createPrismSsrThemeScope()` depuis `@omnitron-dev/prism/core`), `singleClientStylesheet: true` et `compactCodeLines: true` dédupliquent le CSS commun et les enveloppes de lignes entre les pages. Lorsque `externalSsrStyles: true` est actif, le build client regroupe l'amorçage de transfert de styles SSR et ses imports statiques dans le chunk initial (`$initial`) afin que les styles rendus côté serveur soient adoptés avant l'initialisation des caches clients partagés, tandis que les exemples interactifs paresseux continuent d'être découpés à la demande. Les preuves de génération publiées dans `.lumen-generation.json` trient les chemins d'inventaire de manière déterministe indépendamment de l'ordre d'achèvement des rendus concurrents. Les consommateurs programmatiques encapsulent le chargement du corpus, les vérifications et le rendu dans `withLumenProject(root, async ({ config, build }) => { ... })`.
[Moteur de rendu statique](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Formats et points d'entrée d'exécution {#formats-and-runtime-entry-points}

| Besoin | Point d'entrée public ou commande | Frontière d'intégration |
| --- | --- | --- |
| Analyser ou transformer un document | `@omnitron-dev/lumen-ast` | Arbre typé et transformations de sortie |
| Coloration syntaxique ou diagrammes dans le navigateur | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Charger la fonctionnalité navigateur spécifique ; éviter un import large orienté serveur |
| Projet statique | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuration de build, corpus, mise en page et déploiement |
| Interface partagée et îlots | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Enregistrer explicitement les composants et le comportement client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst hors ligne Node uniquement ; sections de papier et polices sélectionnées |
| Accès agent local | `lumen mcp --stdio` | Projection locale anonyme du corpus ; contrat MCP Node uniquement |
| Documents dynamiques authentifiés | `@omnitron-dev/titan-lumen` | Application hôte, identité Netron admise, persistance et politiques |

L'export PDF utilise un véritable compilateur Typst doté de polices intégrées et d'une source en mémoire. Il n'effectue aucune recherche dans un registre de paquets ni dans les polices de l'hôte. Les formules mathématiques non prises en charge ou les glyphes manquants échouent ; les diagrammes conservent leur source dans cette sortie. Il s'agit d'un export documentaire, et non d'une capture d'écran de la mise en page React du site.

Titan-Lumen expose `LumenService`, sa fabrique de modules, le filtrage d'accès, l'édition dynamique tenant compte des révisions et `LumenMcpAdapter` (voir le [guide du module Titan-Lumen](../titan/modules/lumen.mdx)). Les rôles proviennent de l'invocation Netron admise. L'adaptateur HTTP MCP délègue via le gestionnaire Netron existant de l'hôte ; il n'établit pas d'autre pile d'authentification ni d'autre écouteur. La recherche locale dans les fichiers est distincte de la recherche statique Pagefind. Une base de connaissances configurée en option ajoute une dépendance de récupération supplémentaire. La recherche serveur actuelle accepte une option `locale` mais ne l'applique à aucune des deux sources ; n'utilisez pas cette option comme un filtre de langue strict. Corriger cela nécessite un contrat de filtrage partagé qui s'applique avant les limites de résultats, y compris pour la récupération depuis la base de connaissances.

## Reproduire la visite guidée {#reproduce-the-walkthrough}

Dans ce dépôt du site web, la tâche Xec située dans `.xec/tasks/lumen-example.js` construit un corpus temporaire de deux documents à l'aide des exports publics des paquets. Elle exécute le véritable analyseur syntaxique, le graphe, les portes de liens/ancres, la projection d'audience, les sérialiseurs et le générateur Pagefind, puis capture leurs résultats dans `src/data/lumen-pipeline.json`.

Depuis la racine du dépôt du site web après l'installation figée de ses dépendances :

```bash
pnpm exec xec run check-lumen-example
```

La vérification compare le résultat capturé avec le SDK installé, y compris un lien volontairement cassé et l'omission de la note d'équipe de l'exemple dans les sorties publiques. La commande normale `pnpm build` inclut cette vérification. Utilisez `pnpm exec xec run update-lumen-example` pour régénérer la fixture en vue de sa relecture. Il s'agit d'une vérification de démonstration propre au site web, et non d'une commande Lumen intégrée supplémentaire. Le site statique complet nécessite toujours son propre build et sa vérification dans le navigateur.

## Examiner l'implémentation {#review-the-implementation}

Les principales frontières du code source sont `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` et `packages/titan-lumen/src`. Les manifestes de paquets définissent quels points d'entrée sont publics. Lisez l'implémentation et les tests pour vérifier le comportement sur lequel vous vous appuyez ; les noms de types exportés et les rapports d'audit historiques ne garantissent pas ce comportement à eux seuls.

## Voir aussi {#see-also}

- [Cas d'usage et responsabilités de déploiement](./use-cases.md)
- [Comparaison technique](./comparison.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Commandes de rédaction et d'export](./authoring.md)
- [Implémentation de ce site web](./this-site.md)
