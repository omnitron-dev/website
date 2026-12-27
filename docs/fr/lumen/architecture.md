---
id: "fr/lumen/architecture"
slug: "/fr/docs/lumen/architecture"
title: "Architecture de Lumen"
description: "Suivez un document à travers l'analyse syntaxique, la projection d'accès, le rendu statique, la recherche locale et l'activation dans le navigateur."
locale: "fr"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Architecture de Lumen {#lumen-architecture}

Lumen sépare le sens du document, sa publication et son comportement dans le navigateur. Le compilateur produit un arbre typé ; le corpus attribue l'identité du document et résout les références ; l'éditeur génère les artefacts destinés à un public sélectionné. Des composants React de confiance rendent ensuite certaines zones interactives. Cette séparation permet au même document d'alimenter une page web, un client Markdown, un index de recherche ou un PDF sans traiter la source comme un module applicatif.

## Explorer le pipeline {#explore-the-pipeline}

Choisissez une étape dans cet exemple Prism fonctionnel. Les panneaux d'analyse syntaxique, de résolution de liens, de vérification, de projection et de publication affichent les résultats capturés depuis les API Lumen installées pour un petit corpus fictif. L'étape **Activation** (*Activate*) contient une véritable mise à jour d'état React. La sélection d'une étape ne reconstruit pas de site et ne démarre aucun service.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="fr" />

L'étape **Vérification** (*Verify*) compare un lien accepté à une cible manquante ; **Projection** (*Project*) montre pourquoi la suppression d'un contenu restreint avant publication diffère de son masquage dans le navigateur. **Rendu** (*Render*) vous permet d'inspecter le HTML, le Markdown, les enregistrements de recherche et l'index d'agent. Le panneau source expose le composant d'exemple utilisé ici.

## Suivre un document {#follow-a-document}

| Étape | Entrée | Sortie | Exécuté dans |
| --- | --- | --- | --- |
| Analyse | Markdown/PDX et frontmatter | `LumenDocumentAst`, positions et diagnostics | Processus de build ; les API d'analyse sont également utilisables indépendamment |
| Assemblage | Documents analysés et configuration des routes | `CorpusGraph` avec identifiants, routes, ancres et relations déclarées | Processus de build |
| Vérification | Graphe, arbres de documents et portes de contrôle sélectionnées | Résultats nommés avec erreurs ou avertissements | CLI ou votre propre intégration |
| Projection | Corpus et rôles du public | Documents et sections autorisés, avec métadonnées dérivées | Avant le rendu public, l'indexation et les exports |
| Publication | Documents projetés, mise en page de confiance et registre d'îlots | HTML, ressources groupées, fichiers Pagefind, miroirs Markdown et exports d'agent | Processus de build |
| Activation | HTML publié, descripteurs d'îlots et registre client | Composants interactifs sous `LumenShell` | Navigateur du lecteur |

Les étapes décrivent des responsabilités, et non la garantie que chaque commande exécute chaque porte de contrôle. Le [tableau de vérification](#what-checks-prove) explique cette distinction. L'activation dans le navigateur ne réanalyse pas l'intégralité du corpus source et ne démarre pas de service Titan.

## Un document est une donnée ; un composant est du code de confiance {#a-document-is-data-a-component-is-trusted-code}

Le point d'entrée public `@omnitron-dev/lumen-ast` exporte `parseDocument`, `parseDocumentSync`, des nœuds typés et des transformations. L'analyseur accepte le Markdown, les directives prises en charge et les widgets PDX littéraux. Il n'exécute pas d'imports MDX, d'expressions JavaScript arbitraires ni d'expressions de gestionnaires d'événements issus du texte du document.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget désigne un composant dans le registre de confiance du site et lui transmet des données sérialisables. Le build a besoin de ce composant pour produire un aperçu initial exploitable ; le navigateur a besoin de l'enregistrement correspondant pour y rattacher le comportement. Un enregistrement manquant constitue une erreur d'intégration, et non un nouveau composant déduit de son nom.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` est le wrapper propre à ce site web autour de `ComponentExample` de Prism ; il ne s'agit pas d'une balise Lumen intégrée disponible dans tous les projets. Sa source et son aperçu proviennent du même module d'exemple. Consultez la page [rédaction](./authoring.md) pour plus de détails sur l'enregistrement et l'affichage des sources.

## Le graphe relie les documents {#the-graph-connects-documents}

`CorpusGraph` stocke les identifiants de documents, les chemins sources, les routes de sortie, les ancres de titres, les objets mathématiques et les relations. Les liens peuvent être résolus via le graphe plutôt que de reposer uniquement sur les noms de fichiers. Les arêtes de dépendance explicites participent à l'ordonnancement des dépendances ; les liens de navigation ordinaires peuvent former des cycles.

`lumen types --outDir generated` publie des unions d'identifiants de documents publics, de routes et d'identifiants d'objets mathématiques. Les applications peuvent consommer ces déclarations lorsqu'elles ont besoin d'une vérification des identifiants à la compilation. Cela ne type pas automatiquement chaque lien Markdown ni chaque chaîne arbitraire dans le code applicatif.

## Ce que prouvent les vérifications {#what-checks-prove}

| Vérification | Preuve implémentée | Limite |
| --- | --- | --- |
| Analyse syntaxique et assemblage des routes | Diagnostics syntaxiques ; les identifiants/routes en double et les routes invalides sont rejetés | Un document valide peut toujours contenir une affirmation inexacte |
| `linksGate` et `anchorsGate` | Les cibles internes et les fragments sont résolus dans le corpus | Les URL externes et le comportement HTTP déployé nécessitent des vérifications distinctes |
| `codeDefaultsGate` | Les valeurs par défaut documentées sélectionnées sont comparées aux déclarations TypeScript prises en charge, y compris les fichiers sources explicitement référencés | Il ne peut pas déduire toutes les valeurs par défaut à l'exécution ni toutes les branches de configuration |
| `undocumentedExportsGate` | Les symboles déclarés et les exports sources sélectionnés sont mis en correspondance avec les éléments de documentation | La mention d'un symbole n'établit pas une couverture comportementale |
| `codeExamplesGate` | Les blocs de code vides de premier niveau sont rejetés | Il ne compile ni n'exécute les exemples |
| `mathKernelGate` | Intégrité des dépendances et références mathématiques, détection de cycles et diagnostics de traduction obsolète | Il ne s'agit ni d'un assistant de preuve ni d'un vérificateur de théorèmes |
| Un bloc `typescript twoslash` | Analyse par le service de langage TypeScript de ce bloc avec les bibliothèques standard fournies | Il n'exécute pas l'exemple et ne résout pas les dépendances de l'espace de travail de ce site web |

`lumen check` exécute l'ensemble des portes intégrées ainsi que les portes personnalisées configurées ; `--gates` sélectionne un sous-ensemble. `lumen build` effectue les vérifications d'analyse et de routes, les vérifications de liens/ancres configurées et les portes personnalisées. Il n'exécute pas implicitement toute la suite `check`. Configurez les liens et ancres cassés sur `throw` lorsque la publication doit s'arrêter sur ces erreurs.

Ce dépôt ajoute des vérifications sur les sources, les imports, les routes et le navigateur pour couvrir ses propres engagements. Ces scripts relèvent de l'intégration du site web et ne constituent pas des capacités automatiquement héritées par un nouveau projet Lumen. Un échec doit nommer sa preuve : erreur d'analyse, ancre non résolue, import invalide, contrôle inaccessible ou texte inexact.

## Une projection publique, plusieurs sorties {#one-public-projection-several-outputs}

Le public par défaut est anonyme. `projectDocumentAst`, `projectCorpusDocument` et `projectCorpus` appliquent les règles d'accès avant de dériver les sorties publiques. L'arbre projeté fournit le contenu pour le HTML, le texte de recherche, les miroirs Markdown et les exports d'agent. Les données de navigation publique et de mise en page doivent utiliser le même corpus projeté.

Un artefact statique ne comporte aucun contrôle d'identité au moment de la requête. Toute personne qui reçoit un build privilégié peut en lire les fichiers, y compris les fragments d'index de recherche et les exports Markdown. Maintenez les artefacts publics et privilégiés dans des périmètres de publication distincts et inspectez tous les formats de sortie. Masquer un élément de navigation ne constitue pas une politique d'accès.

Pagefind crée un index local lors du build. Le navigateur récupère ses modules publiés et ses fragments d'index depuis l'hôte du site ; les requêtes ordinaires ne nécessitent ni SaaS de recherche ni point de terminaison Titan. Vos journaux d'hébergement, îlots personnalisés, outils d'analyse et fournisseurs de recherche supplémentaires restent des décisions distinctes en matière de confidentialité. Depuis Lumen 0.4.13, Pagefind indexe chaque document sous sa locale canonique, en n'utilisant la valeur par défaut configurée que pour les documents qui n'en ont pas. Validez les index de langue générés lors de la publication d'un site multilingue.

Pour un manuel hébergé sous `/manual/`, faites pointer un `LumenSearchDialog` personnalisé vers `/manual/pagefind/pagefind.js`. Lumen 0.4.13 stocke les routes relativement à l'index et laisse Pagefind résoudre le préfixe de déploiement. Ses entrées publiques `buildSearchIndex` incluent le chemin complet du site et respectent `trailingSlash`.

## HTML statique et activation sélective de React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporte `LumenShell`, des primitives d'exécution pour les îlots, ainsi que des composants de navigation et de recherche. Les îlots partagent le contexte du fournisseur React de l'enveloppe. Leur déclencheur `load`, `idle`, `visible` ou `interaction` contrôle le moment de l'activation. Le runtime préserve l'aperçu serveur jusqu'à la validation de son remplacement ; le HTML source reste disponible pendant le chargement du code différé.

Ce manuel fournit un client à l'échelle du site pour son en-tête, sa recherche et ses exemples. Pour les projets utilisant la mise en page et le client par défaut, Lumen 0.4.13 charge le client sur les pages contenant des onglets documentaires, des diagrammes ou des widgets. Un manuel dont le seul contrôle est un groupe `:::tabs` bénéficie de la navigation au clavier, et les pages Markdown simples du même build n'ont besoin d'aucun script client. Tous les panneaux restent lisibles avant l'activation.

Un îlot n'est pas un bac à sable de sécurité. Le code de ses composants de confiance dispose des capacités ordinaires de votre application client. Le terrain de jeu QuickJS isolé est un mécanisme d'exécution distinct doté d'une frontière différente. N'utilisez pas le chargement différé d'un îlot comme restriction d'accès.

Mermaid constitue également une charge de travail distincte dans le navigateur : son véritable moteur convertit le code source du diagramme en SVG après l'activation. Sans JavaScript, les lecteurs conservent le code source de repli. La coloration syntaxique, l'analyse Twoslash explicitement demandée et la composition HTML KaTeX peuvent avoir lieu pendant le build. Ces opérations ont des coûts différents et ne doivent pas être regroupées sous l'affirmation que chaque fonctionnalité est statique.

### Rendu d'un corpus volumineux {#rendering-a-large-corpus}

À partir de Lumen 0.4.13, le moteur de rendu traite quatre documents à la fois par défaut. Définissez
`renderConcurrency` dans `lumen.config.ts` pour choisir un autre entier positif.
Le délai limite de 30 secondes d'une page commence au début de son rendu. Si une page
échoue, Lumen annule les rendus actifs et conserve la génération publiée
précédente. Les routes et les entrées du manifeste suivent l'ordre du corpus même lorsqu'une page
ultérieure se termine en premier. Dans la version 0.4.15, le moteur de rendu cède la main entre les pages afin que les aperçus React suspendus puissent terminer leur chargement lors d'un build parallèle.
[Moteur de rendu statique](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Formats et points d'entrée d'exécution {#formats-and-runtime-entry-points}

| Besoin | Point d'entrée public ou commande | Frontière d'intégration |
| --- | --- | --- |
| Analyser ou transformer un document | `@omnitron-dev/lumen-ast` | Arbre typé et transformations de sortie |
| Coloration ou diagrammes côté navigateur | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Chargez la fonctionnalité navigateur spécifique ; évitez un import large orienté serveur |
| Projet statique | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuration de build, corpus, mise en page et déploiement |
| Interface partagée et îlots | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Enregistrez explicitement les composants et le comportement client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst hors ligne réservé à Node ; sections papier et polices sélectionnées |
| Accès agent local | `lumen mcp --stdio` | Projection anonyme du corpus local ; contrat MCP réservé à Node |
| Documents dynamiques authentifiés | `@omnitron-dev/titan-lumen` | Application hôte, identité Netron admise, persistance et politiques |

L'export PDF utilise un véritable compilateur Typst avec des polices intégrées et une source en mémoire. Il n'effectue aucune recherche dans un registre de paquets ni dans les polices de l'hôte. Les formules mathématiques non prises en charge ou les glyphes manquants provoquent un échec ; les diagrammes conservent leur code source dans cette sortie. Il s'agit d'un export de document, et non d'une capture d'écran de la mise en page React du site.

Titan-Lumen expose `LumenService`, sa fabrique de modules, le filtrage d'accès, l'édition en direct sensible aux révisions et `LumenMcpAdapter`. Les rôles proviennent de l'invocation Netron admise. L'adaptateur MCP HTTP délègue via le gestionnaire Netron existant de l'hôte ; il n'établit ni une autre pile d'authentification ni un autre écouteur. La recherche de fichiers locaux est distincte de la recherche statique Pagefind. Une base de connaissances configurée en option ajoute une dépendance de récupération supplémentaire. La recherche serveur actuelle accepte une option `locale` mais ne l'applique à aucune des deux sources ; n'utilisez pas cette option comme filtre de langue contraignant. Corriger ce point nécessite un contrat de filtrage partagé qui s'applique avant les limites de résultats, y compris pour la récupération dans la base de connaissances.

## Reproduire le parcours {#reproduce-the-walkthrough}

Dans ce dépôt du site web, la tâche Xec située dans `.xec/tasks/lumen-example.js` construit un corpus temporaire de deux documents à l'aide des exports publics des paquets. Elle exécute le véritable analyseur syntaxique, le graphe, les contrôles de liens et d'ancres, la projection par public, les sérialiseurs et le générateur Pagefind, puis enregistre leurs résultats dans `src/data/lumen-pipeline.json`.

Depuis la racine du dépôt du site web, après l'installation figée des dépendances :

```bash
pnpm exec xec run check-lumen-example
```

La vérification compare le résultat enregistré avec le SDK installé, y compris un lien volontairement cassé et l'omission de la note d'équipe de l'exemple dans les sorties publiques. La commande `pnpm build` standard inclut cette vérification. Utilisez `pnpm exec xec run update-lumen-example` pour régénérer le jeu de données de référence pour examen. Il s'agit d'une vérification de démonstration propre au site web, et non d'une commande Lumen intégrée supplémentaire. Le site statique complet nécessite tout de même son propre build et une vérification dans le navigateur.

## Examiner l'implémentation {#review-the-implementation}

Les principales délimitations du code source sont `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` et `packages/titan-lumen/src`. Les manifestes des paquets définissent quels points d'entrée sont publics. Consultez l'implémentation et les tests pour vérifier le comportement sur lequel vous vous appuyez ; les noms de types exportés et les rapports d'audit historiques ne garantissent pas ce comportement à eux seuls.

## Voir aussi {#see-also}

- [Cas d'usage et responsabilités de déploiement](./use-cases.md)
- [Comparatif technique](./comparison.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Commandes de rédaction et d'export](./authoring.md)
- [Implémentation de ce site web](./this-site.md)
