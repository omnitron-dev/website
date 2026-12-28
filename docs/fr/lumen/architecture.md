---
id: "fr/lumen/architecture"
slug: "/fr/docs/lumen/architecture"
title: "Architecture de Lumen"
description: "Suivez le parcours d'un document à travers l'analyse syntaxique, la projection des accès, le rendu statique, la recherche locale et l'activation dans le navigateur."
locale: "fr"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Architecture de Lumen {#lumen-architecture}

Lumen sépare le sens d'un document, sa publication et son comportement dans le navigateur. Le compilateur produit un arbre typé ; le corpus attribue l'identité du document et résout les références ; l'éditeur génère les artefacts destinés à un public sélectionné. Des composants React de confiance rendent ensuite certaines zones interactives. Cette séparation permet à un même document d'alimenter une page web, un client Markdown, un index de recherche ou un PDF sans traiter la source comme un module applicatif.

## Explorer le pipeline {#explore-the-pipeline}

Choisissez une étape dans cet exemple fonctionnel Prism. Les panneaux d'analyse syntaxique, de résolution de liens, de vérification, de projection et de publication affichent les résultats capturés depuis les API Lumen installées pour un petit corpus fictif. L'étape **Activate** contient une véritable mise à jour d'état React. La sélection d'une étape ne reconstruit pas de site et ne démarre aucun service.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="fr" />

L'étape **Verify** compare un lien accepté à une cible manquante ; **Project** montre pourquoi la suppression du contenu restreint avant publication diffère de son simple masquage dans le navigateur. **Render** vous permet d'inspecter le HTML, le Markdown, les enregistrements de recherche et l'index d'agent. Le panneau source expose le composant d'exemple utilisé ici.

## Suivre un document {#follow-a-document}

| Étape | Entrée | Sortie | S'exécute dans |
| --- | --- | --- | --- |
| Parse | Markdown/PDX et frontmatter | `LumenDocumentAst`, positions et diagnostics | Processus de build ; les API d'analyse sont également utilisables indépendamment |
| Assemble | Documents analysés et configuration de routage | `CorpusGraph` avec identifiants, routes, ancres et relations déclarées | Processus de build |
| Verify | Graphe, arbres de documents et contrôles sélectionnés | Résultats nommés avec erreurs ou avertissements | CLI ou votre propre intégration |
| Project | Corpus et rôles d'audience | Documents et sections autorisés, avec métadonnées dérivées | Avant le rendu public, l'indexation et les exports |
| Publish | Documents projetés, mise en page de confiance et registre d'îlots | HTML, ressources regroupées, fichiers Pagefind, miroirs Markdown et exports d'agent | Processus de build |
| Activate | HTML publié, descripteurs d'îlots et registre client | Composants interactifs sous `LumenShell` | Navigateur du lecteur |

Les étapes décrivent des responsabilités, et non la promesse que chaque commande exécute tous les contrôles. Le [tableau des vérifications](#what-checks-prove) explique cette distinction. L'activation dans le navigateur ne réanalyse ni l'intégralité du corpus source, ni ne démarre de service Titan.

## Un document est une donnée ; un composant est du code de confiance {#a-document-is-data-a-component-is-trusted-code}

Le point d'entrée public `@omnitron-dev/lumen-ast` exporte `parseDocument`, `parseDocumentSync`, des nœuds typés et des transformations. L'analyseur accepte le Markdown, les directives prises en charge et les widgets PDX littéraux. Il n'exécute ni les imports MDX, ni les expressions JavaScript arbitraires, ni les expressions de gestionnaires d'événements issues du texte du document.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget désigne un composant dans le registre de confiance du site et lui transmet des données sérialisables. Le build a besoin de ce composant pour produire un aperçu initial utile ; le navigateur a besoin de l'enregistrement correspondant pour y attacher le comportement. Un enregistrement manquant constitue une erreur d'intégration, et non un nouveau composant déduit de son nom.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` est l'enveloppe propre à ce site autour de `ComponentExample` de Prism ; ce n'est pas une balise intégrée à Lumen disponible dans tous les projets. Sa source et son aperçu proviennent du même module d'exemple. Consultez le guide de [rédaction](./authoring.md) pour obtenir des précisions sur l'enregistrement et l'affichage des sources.

## Le graphe relie les documents {#the-graph-connects-documents}

`CorpusGraph` stocke les identifiants de documents, les chemins sources, les routes de sortie, les ancres de titres, les objets mathématiques et les relations. Les liens peuvent être résolus via le graphe plutôt que de reposer uniquement sur les noms de fichiers. Les arêtes de dépendance explicites participent à l'ordonnancement des dépendances ; les liens de navigation ordinaires peuvent former des cycles.

`lumen types --outDir generated` publie des unions d'identifiants de documents publics, de routes et d'identifiants d'objets mathématiques. Les applications peuvent consommer ces déclarations là où elles ont besoin d'une vérification d'identifiant à la compilation. Cela ne type pas automatiquement chaque lien Markdown ni chaque chaîne arbitraire dans le code applicatif.

## Ce que prouvent les vérifications {#what-checks-prove}

| Vérification | Preuve implémentée | Limite |
| --- | --- | --- |
| Analyse syntaxique et assemblage des routes | Diagnostics syntaxiques ; les identifiants/routes en double et les routes invalides sont rejetés | Un document valide peut toujours contenir une affirmation erronée |
| `linksGate` et `anchorsGate` | Les cibles internes et les fragments sont résolus dans le corpus | Les URL externes et le comportement HTTP déployé nécessitent des vérifications distinctes |
| `codeDefaultsGate` | Les valeurs par défaut documentées sélectionnées sont comparées aux déclarations TypeScript prises en charge, y compris les fichiers sources explicitement référencés | Ne peut pas déduire chaque valeur par défaut à l'exécution ni chaque branche de configuration |
| `undocumentedExportsGate` | Les symboles déclarés et les exports sources sélectionnés sont confrontés aux éléments documentés | La mention d'un symbole n'établit pas une couverture comportementale |
| `codeExamplesGate` | Les blocs de code vides de premier niveau sont rejetés | Ne compile pas et n'exécute pas les exemples |
| `mathKernelGate` | Intégrité des dépendances/références mathématiques, détection des cycles et diagnostics de traduction obsolète | N'est ni un assistant de preuve ni un vérificateur de théorèmes |
| Un bloc `typescript twoslash` | Analyse du bloc par le service de langage TypeScript avec les bibliothèques standard empaquetées | N'exécute pas l'exemple et ne résout pas les dépendances de l'espace de travail de ce site |

`lumen check` exécute l'ensemble de contrôles intégrés ainsi que les contrôles personnalisés configurés ; `--gates` en sélectionne un sous-ensemble. `lumen build` effectue les vérifications d'analyse/routage, les vérifications de liens/ancres configurées et les contrôles personnalisés. Il n'exécute pas implicitement toute la suite `check`. Configurez les liens et ancres cassés sur `throw` lorsque la publication doit s'interrompre sur ces erreurs.

Ce dépôt ajoute des vérifications de source, d'import, de route et de navigateur pour couvrir ses propres engagements. Ces scripts relèvent de l'intégration du site web, et non de capacités automatiquement héritées par un nouveau projet Lumen. Un échec doit nommer sa preuve : erreur d'analyse, ancre non résolue, import invalide, contrôle inaccessible ou prose inexacte.

## Une projection publique, plusieurs sorties {#one-public-projection-several-outputs}

L'audience par défaut est anonyme. `projectDocumentAst`, `projectCorpusDocument` et `projectCorpus` appliquent les règles d'accès avant de dériver les sorties publiques. L'arbre projeté fournit le contenu pour le HTML, le texte de recherche, les miroirs Markdown et les exports d'agent. La navigation publique et les données de mise en page doivent utiliser le même corpus projeté.

Un artefact statique ne comporte aucun contrôle d'identité au moment de la requête. Quiconque reçoit un build privilégié peut en lire les fichiers, y compris les fragments de recherche et les exports Markdown. Maintenez les artefacts publics et privilégiés dans des périmètres de publication distincts et inspectez tous les formats de sortie. Masquer un élément de navigation ne constitue pas une politique d'accès.

Pagefind crée un index local pendant le build. Le navigateur récupère ses modules et fragments publiés depuis l'hôte du site ; les requêtes ordinaires ne nécessitent ni SaaS de recherche ni point de terminaison Titan. Vos journaux d'hébergement, vos îlots personnalisés, vos outils d'analyse et vos fournisseurs de recherche supplémentaires restent des décisions de confidentialité distinctes. Pagefind indexe chaque document sous sa locale canonique (en ne se repliant sur la valeur par défaut configurée que lorsqu'elle est omise), émet des index de titres par locale (`lumen-titles.<tag>.<hash>.json`), et — lorsque la prise en charge ICU japonaise détecte des frontières non ambiguës — émet une table de segmentation japonaise vérifiée (`lumen-segments.ja.<hash>.json`) chargée à la demande avec vérification de condensat. Les clients de recherche Worker et en ligne utilisent tous deux le SHA-256 de `pagefind-entry.json` comme balise de cache des métadonnées, autorisent 15 secondes d'inactivité / 90 secondes au total par transfert de fichier, et effectuent une nouvelle tentative en contournant le cache lors d'erreurs réseau transitoires ou 408/429/5xx ; déployez l'ensemble du répertoire `pagefind/` d'un bloc et validez explicitement les index linguistiques émis.

Pour un manuel hébergé sous `/manual/`, faites pointer un `LumenSearchDialog` personnalisé vers `/manual/pagefind/pagefind.js`. Lumen 0.4.13 stocke les routes relativement à l'index et laisse Pagefind résoudre le préfixe de déploiement. Ses entrées publiques `buildSearchIndex` incluent le chemin complet du site et respectent `trailingSlash`.

## HTML statique et activation sélective de React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporte `LumenShell`, les primitives d'exécution des îlots, ainsi que les composants de navigation et de recherche. Les îlots partagent le contexte de fournisseur React du shell. Leur déclencheur `load`, `idle`, `visible`, `interaction` ou personnalisé `on<event>` contrôle le moment de l'activation (les props traversent une frontière JSON stricte plafonnée à `MAX_ISLAND_PROPS_BYTES` = `256 KiB` et `64` niveaux d'imbrication). L'environnement d'exécution préserve l'aperçu serveur jusqu'à la validation de son remplacement ; le HTML source reste disponible pendant le chargement du code différé. Lors du transfert de l'aperçu, `replacePreview` vérifie si la cible de focus de remplacement ou l'un de ses ancêtres est désactivé, masqué, inerte ou porte `aria-hidden="true"`, en conservant le focus sur le contrôle de l'aperçu lorsqu'un remplacement est masqué aux technologies d'assistance.

Ce manuel fournit un client global pour son en-tête, sa recherche et ses exemples. Pour les projets utilisant la mise en page et le client par défaut, Lumen charge le client sur les pages contenant des onglets documentaires, des diagrammes ou des widgets. Un manuel dont le seul contrôle est un groupe `:::tabs` bénéficie de la navigation au clavier, et les pages Markdown simples du même build n'ont besoin d'aucun script client. Tous les panneaux restent lisibles avant l'activation. Pendant l'hydratation des onglets, un panneau qui contient déjà le focus clavier a priorité sur le fragment d'URL et propage sa valeur aux groupes `syncKey` correspondants, tandis que `LumenShell` diffère le repli des panneaux d'onglets statiques jusqu'à la fin de toute pression active du pointeur n'importe où dans le document afin que les liens situés sous un groupe d'onglets ne se décalent pas sous un clic.

Un îlot n'est pas un bac à sable de sécurité. Le code de son composant de confiance dispose des capacités ordinaires de votre application cliente. Le terrain d'essai isolé QuickJS est un mécanisme d'exécution distinct doté d'une frontière différente. N'utilisez pas le chargement différé d'un îlot comme restriction d'accès.

Mermaid constitue également une charge de travail distincte dans le navigateur : son moteur réel convertit la source du diagramme en SVG après l'activation. Sans JavaScript, les lecteurs conservent le texte source de repli. La coloration syntaxique, l'analyse Twoslash demandée explicitement et la composition HTML KaTeX peuvent avoir lieu pendant le build. Ces opérations ont des coûts différents et ne doivent pas être regroupées dans une affirmation selon laquelle chaque fonctionnalité est statique.

### Rendu d'un corpus volumineux {#rendering-a-large-corpus}

À partir de Lumen 0.4.13, le moteur de rendu traite quatre documents à la fois par défaut. Définissez
`renderConcurrency` dans `lumen.config.ts` pour choisir un autre entier
positif. Le délai limite de 30 secondes d'une page commence lorsque son rendu débute. Si une page
échoue, Lumen annule les rendus actifs et conserve la génération publiée
précédente. Les routes et les entrées du manifeste suivent l'ordre du corpus même lorsqu'une page
ultérieure se termine en premier. Le moteur de rendu rend la main entre les pages afin que les aperçus React suspendus
puissent terminer leur chargement lors d'un build parallèle. Pour les builds statiques utilisant une seule
identité Prism immuable, `externalSsrStyles: true`, `cacheSsrThemes: true`
(appuyé par `createPrismSsrThemeScope()` depuis `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` et `compactCodeLines: true` dédupliquent les feuilles CSS
et les enveloppes de lignes communes entre les pages. Lorsque `externalSsrStyles: true` est actif,
le build client regroupe l'amorçage de transfert des styles SSR et ses imports statiques
dans le chunk initial (`$initial`) afin que les styles rendus côté serveur soient
adoptés avant l'initialisation des caches clients partagés, tandis que les exemples interactifs paresseux
continuent d'être découpés à la demande. Les consommateurs programmatiques encapsulent le chargement du corpus,
les vérifications et le rendu dans `withLumenProject(root, async ({ config, build }) => { ... })`.
[Moteur de rendu statique](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formats et points d'entrée d'exécution {#formats-and-runtime-entry-points}

| Besoin | Point d'entrée public ou commande | Frontière d'intégration |
| --- | --- | --- |
| Analyser ou transformer un document | `@omnitron-dev/lumen-ast` | Arbre typé et transformations de sortie |
| Coloration syntaxique ou diagrammes dans le navigateur | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Chargez la fonctionnalité navigateur spécifique ; évitez un import générique orienté serveur |
| Projet statique | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuration de build, corpus, mise en page et déploiement |
| Interface partagée et îlots | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Enregistrez explicitement les composants et le comportement client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst hors ligne réservé à Node ; sections papier et polices sélectionnées |
| Accès agent local | `lumen mcp --stdio` | Projection locale anonyme du corpus ; contrat MCP réservé à Node |
| Documents dynamiques authentifiés | `@omnitron-dev/titan-lumen` | Application hôte, identité Netron admise, persistance et politiques |

L'export PDF utilise un véritable compilateur Typst avec des polices intégrées et une source en mémoire. Il n'effectue aucune recherche dans un registre de paquets ni parmi les polices de l'hôte. Les formules mathématiques non prises en charge ou les glyphes manquants échouent ; les diagrammes conservent leur code source dans cette sortie. Il s'agit d'un export documentaire, et non d'une capture d'écran de la mise en page React du site.

Titan-Lumen expose `LumenService`, sa fabrique de module, le filtrage d'accès, l'édition en direct sensible aux révisions et `LumenMcpAdapter` (voir le [guide du module Titan-Lumen](../titan/modules/lumen.mdx)). Les rôles proviennent de l'invocation Netron admise. L'adaptateur MCP HTTP délègue via le gestionnaire Netron existant de l'hôte ; il n'établit ni autre pile d'authentification ni autre écouteur. La recherche de fichiers locale est distincte de la recherche statique Pagefind. Une base de connaissances configurée en option ajoute une dépendance de récupération supplémentaire. La recherche serveur actuelle accepte une option `locale`, mais ne l'applique à aucune des deux sources ; n'utilisez pas cette option comme filtre de langue contraignant. Corriger cela nécessite un contrat de filtrage partagé qui s'applique avant les limites de résultats, y compris pour la récupération dans la base de connaissances.

## Reproduire le parcours {#reproduce-the-walkthrough}

Dans le dépôt de ce site web, la tâche Xec située dans `.xec/tasks/lumen-example.js` construit un corpus temporaire de deux documents à l'aide des exports publics des paquets. Elle exécute le véritable analyseur, le graphe, les contrôles de liens et d'ancres, la projection d'audience, les sérialiseurs et le générateur Pagefind, puis capture leurs résultats dans `src/data/lumen-pipeline.json`.

Depuis la racine du dépôt du site web, après l'installation figée de ses dépendances :

```bash
pnpm exec xec run check-lumen-example
```

La vérification compare le résultat capturé avec le SDK installé, y compris un lien intentionnellement cassé et l'omission de la note d'équipe de l'exemple dans les sorties publiques. La commande normale `pnpm build` inclut cette vérification. Utilisez `pnpm exec xec run update-lumen-example` pour régénérer la fixture en vue de la réviser. Il s'agit d'une vérification de démonstration propre au site web, et non d'une commande Lumen intégrée supplémentaire. Le site statique complet nécessite toujours son propre build et sa propre vérification dans le navigateur.

## Examiner l'implémentation {#review-the-implementation}

Les principales frontières du code source sont `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` et `packages/titan-lumen/src`. Les manifestes des paquets définissent quels points d'entrée sont publics. Lisez l'implémentation et les tests correspondant au comportement sur lequel vous vous appuyez ; les noms de types exportés et les rapports d'audit historiques ne garantissent pas ce comportement à eux seuls.

## Voir aussi {#see-also}

- [Cas d'usage et responsabilités de déploiement](./use-cases.md)
- [Comparaison technique](./comparison.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Commandes de rédaction et d'export](./authoring.md)
- [Implémentation de ce site web](./this-site.md)
