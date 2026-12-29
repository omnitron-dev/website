---
sidebar_position: 12
id: "fr/frontend/prism/research"
slug: "/fr/docs/frontend/prism/research"
title: "Espaces de travail de recherche"
description: "Documents scientifiques, édition par blocs et graphes de connaissances typés avec un thème MUI partagé."
locale: "fr"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Espaces de travail de recherche {#research-workspaces}

Prism fournit des composants assemblables de manière indépendante pour les applications de recherche :

| Composant | Import | Responsabilité |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Rendu du Markdown, d'équations, de diagrammes, d'articles multi-pages indexés, de comparaisons paginées et de citations exactement mappées à la source (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Édition de blocs scientifiques, de tableaux et d'équations LaTeX visuelles avec collaboration en direct Netron (`ResearchCollaboration`, `createNetronResearchTransport`), brouillons hors ligne durables (`openResearchDraft`, `listResearchDrafts`), historique des révisions, discussions ancrées et suggestions |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Conception de circuits de révision conditionnels multi-étapes (`createResearchRoute`, `researchRouteError`), inspection des analyses et tendances de révision (`exportReviewOverview`, `researchReviewMetrics`) et gestion des notifications de la boîte de réception personnelle |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspection d'entités, de relations typées et de voisinages imbriqués avec navigation préservant le focus et ports bornés |

Importez le sous-chemin `styles.css` correspondant pour chaque composant et effectuez le rendu sous le thème Prism de l'application. Les boutons, champs de recherche, boîtes de dialogue d'insertion et menus de blocs utilisent MUI, de sorte que les surcharges de composants et les paramètres de langue de l'application s'appliquent également à l'intérieur de l'espace de travail.

`parseResearchMarkdown` reconnaît les équations en ligne et en bloc sans charger de moteur de rendu d'équations. Passez `sourceProfile="docusaurus"` à `ResearchDocument` ou `parseResearchMarkdown` lors du rendu de documents déclarant des ancres de titre explicites `{#id}`, des liens `#fragment` avec espace de noms et des encadrés de style Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, encadrés imbriqués via des deux-points supplémentaires sur la paire externe, marqueurs d'ouverture non appariés littéraux avec limites de profondeur appliquées avant l'aplatissement, délimiteurs intacts dans le code, les mathématiques ou le HTML brut, et encadrés immédiatement après un commentaire HTML complet ou un simple `<div>` apparié ; les blocs HTML complexes nécessitent une ligne vide ; le profil `'research'` par défaut traite les titres littéralement). Le lecteur et l'éditeur effectuent le rendu via la dépendance KaTeX déclarée par Prism ; le segmenteur Markdown est fourni avec Prism. Les applications consommatrices n'ont pas besoin de surcharger une seconde version du moteur de rendu. Les diagrammes sont centrés jusqu'à leur largeur naturelle et réduits à 75 % sur les écrans étroits avant de défiler horizontalement ; les moteurs de rendu personnalisés peuvent partager le même dimensionnement via `diagramMediaStyle(viewBox, fit)` et `useDiagramFontRevision(fontFamily)` depuis `@omnitron-dev/prism/components/doc-layout`.

## Un système visuel unique {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Les couleurs proviennent de `theme.palette` ; les rayons de bordure de l'éditeur et du graphe proviennent de `theme.shape.borderRadius`. Surchargez-les via le [thème Prism](./theme.md), plutôt qu'en ajoutant du CSS global sur `button` ou `input`. Les composants scientifiques exposent également deux variables CSS héritées :

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La première contrôle les délimitations structurelles. La seconde contrôle le focus clavier et l'indicateur d'insertion de l'éditeur. La sélection modifie la couleur sans déplacer la mise en page. Les nœuds React Flow, les contrôles, les arêtes et l'index consultable héritent de la même palette. Les contrôles natifs du canevas restent cantonnés au graphe.

`className` et `sx` permettent une composition par instance. Les libellés du graphe et de l'éditeur sont configurables ; passez un objet `labels` pour localiser leurs contrôles. Un emplacement `renderDetails` du graphe peut contenir des informations de révision et de vérification propres à l'application sans coupler Prism au backend de celle-ci.

## Séparer la sémantique documentaire de celle des connaissances {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

`ResearchEditor` accepte `initialSource`. Son rappel `onChange` fournit un `ResearchSnapshot` ; appelez `getSource()` pour obtenir la source exacte actuelle. La méthode impérative `ResearchEditorHandle.getSnapshot()` lit le même état, y compris la dernière transaction transmise. Si un filtre ProseMirror rejette une transaction de document, de source de bloc ou d'édition de lien, l'éditeur lève `source_rejected` et laisse la boîte de dialogue d'édition ouverte avec la saisie de l'utilisateur intacte. Remplacez la clé React lors du chargement d'une autre édition, ou réconciliez explicitement un brouillon existant avant de le remplacer. `readOnly` désactive l'édition sur la surface `contenteditable` elle-même.

Les widgets scientifiques enregistrés utilisent des entrées type/version explicites. Un document ne peut pas autoriser de nouveaux widgets exécutables. Les blocs sources non pris en charge restent préservés, et la modification du registre de widgets de l'hôte ne supprime pas le brouillon.

`KnowledgeGraph` reçoit des `KnowledgeGraphData` dotées d'identités d'entités et de relations stables. Les relations disposent de ports d'entrée/sortie ordonnés : elles ne sont pas aplaties en arêtes deux à deux arbitraires. Le composant valide les références avant la projection et borne le voisinage affiché avec `visibleBudget`. Les relations omises sont comptabilisées explicitement. Le glissement modifie les coordonnées visuelles via `onLayoutChange` ; il ne modifie pas la relation de connaissance.

Les rôles des arêtes sont mesurés et positionnés ensemble, avec des boîtes de libellés qui ne se chevauchent pas et évitent également les limites des nœuds. Des lignes de rappel en pointillés maintiennent l'association avec les libellés déplacés ; les rôles répétés ne sont jamais fusionnés. `edgeLabelGap` et `edgeLabelMaxWidth` configurent l'espacement et le retour à la ligne. L'ajustement à la vue inclut l'emprise des libellés. Cliquer sur une ligne sélectionne la relation ; le glissement continue de modifier uniquement les coordonnées. L'agrandissement du graphe ouvre une boîte de dialogue plein écran dont le nom accessible provient du titre visible du graphe (`labels.title`), et appuyer sur Échap ou Réduire restaure le focus clavier sur le bouton Agrandir en ligne (`labels.expand` / `labels.collapse`).

L'hôte gère la persistance, les permissions, la sélection des révisions et la vérification des preuves. Une sélection visuelle ou une équation rendue ne constitue pas un certificat de preuve. Fournissez l'état vérifié et les diagnostics depuis l'hôte via `renderDetails` et des composants Prism ordinaires.

## Équations sur place {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

Les équations en ligne et en bloc s'ouvrent directement dans le document. Cliquez sur une équation, ou entrez dans une équation en ligne adjacente à l'aide d'une touche fléchée. `Ctrl/Command + Shift + M` insère une équation en ligne. `Escape` ou `Enter` ramène au document ; `Shift + Enter` reste disponible pour MathLive. Les flèches aux bornes permettent de sortir de la formule. Une équation en bloc sans voisin textuel atteignable crée un paragraphe éditable à la sortie. Les modifications de formules participent à l'historique d'annulation/rétablissement du document, y compris les modifications effectuées depuis le champ source LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` localise les contrôles de l'hôte ; `math.locale` sélectionne la locale de MathLive. MathLive utilise une locale et un clavier virtuel à l'échelle du document. Les éditeurs d'une même page doivent partager la locale de l'application. L'hôte peut configurer des macros, des raccourcis en ligne et des combinaisons de touches via `math.options`. Il s'agit de paramètres initiaux de confiance : remontez le composant de saisie pour les remplacer. Le texte d'un document importé ne fournit jamais de configuration exécutable.

`MathInput` peut également être utilisé de manière indépendante. Fournissez `value` et `onChange` contrôlés ; renvoyer `false` rejette la modification de façon synchrone. `onExit` redonne le focus à l'hôte, et `onHistory` délègue l'annulation/rétablissement à son historique de transactions. `readOnly`, les libellés et la valeur restent réactifs. L'hôte gère le stockage des brouillons et la résolution des conflits.

Le moteur visuel est [MathLive](https://mathlive.io/mathfield/guides/integration/), chargé lors de la première édition. Les polices sont embarquées localement ; le composant ne charge ni ressources CDN, ni fichiers audio, ni moteur de calcul. Les contrôles MUI et les couleurs du clavier héritent du thème Prism. Un filtre de nettoyage préserve la mise en page mathématique, le récepteur de saisie éditable et les icônes SVG locales tout en supprimant le balisage actif et les références à des ressources externes. Si le chargement visuel échoue, le champ source LaTeX reste utilisable.

Un bloc intact conserve sa source exacte, y compris ses fins de ligne. Un bloc modifié est sérialisé en Markdown/LaTeX ; les blocs voisins intacts restent identiques octet par octet. Les métadonnées mathématiques non prises en charge demeurent dans l'éditeur de blocs préservant la source. Un emplacement visuel vide est stocké explicitement sous la forme `\placeholder{}`. Les erreurs de syntaxe restent visibles avec leur source. Les limites de saisie et de document rejettent une modification de manière atomique plutôt que d'enregistrer une expression tronquée.

Il s'agit d'édition de notation. Elle n'établit pas d'équivalence mathématique, ne valide pas une preuve et ne délivre pas de certificat ; ces opérations relèvent du service de vérification de l'hôte. Les limites de longueur ne constituent pas une borne temporelle pour du LaTeX arbitraire ou des macros de confiance définies par l'utilisateur.

### Badges d'observation dans les graphes de connaissances {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` et `KnowledgeRelation` acceptent un champ optionnel `badges: readonly KnowledgeBadge[]`. Chaque badge possède un `label` et un `tone` MUI optionnel (`default`, `info`, `success`, `warning`, `error`). Le canevas et l'index rendent les mêmes puces MUI avec retour à la ligne ; le texte des badges participe à la recherche dans l'index. La mise à jour des observations préserve l'identité des objets, la sélection et la structure d'incidence.

Les badges sont des observations fournies par l'hôte. Prism ne déduit ni la validité d'une preuve ni l'actualité des dépendances à partir d'une couleur, d'une relation ou d'une disposition réussie. Gardez les dimensions indépendantes séparées, par exemple `Judgment verified` et `Review dependencies`, et conservez l'identité exacte de l'observation dans l'inspecteur.

Utilisez `useKnowledgeNavigation` depuis `@omnitron-dev/prism/components/knowledge-graph` lors de la navigation dans des voisinages imbriqués (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) afin que le focus et les bornes des ports répétés restent prévisibles d'une transition de graphe à l'autre. Le même sous-chemin exporte les utilitaires de modèle de graphe `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` et `defaultKnowledgeGraphLabels` pour valider et projeter des vues bornées en dehors de React.

## Édition collaborative, brouillons et flux de révision {#collaborative-editing-and-reviews}

Lorsqu'il est associé à [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fournit des primitives de bout en bout
pour l'édition collaborative et la révision de publications :

- **Collaboration en temps réel et brouillons hors ligne :** `CollaborativeResearchEditor` enveloppe
  `ResearchEditor` avec `ResearchCollaboration` et
  `createNetronResearchTransport`, diffusant les modifications de plages, les sélections des pairs
  (`ResearchPeerSelection`), l'historique des révisions (`ResearchHistoryTransport`) et la
  résolution de conflits au niveau des régions (`ResearchMergePlan`), tout en conservant des
  brouillons hors ligne durables via `openResearchDraft` et `listResearchDrafts`
  (levant `ResearchDraftConflictError` ou `ResearchDraftRevokedError` lors de sessions
  concurrentes ou révoquées).
- **Grands articles, tableaux et mathématiques visuelles :** `createResearchArticle` /
  `createResearchArticleAsync` indexent de longs manuscrits scientifiques en pages
  positionnées par rapport à la source (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits` ; lorsqu'un
  `signal` est fourni à `createResearchArticleAsync`, il cède une microtâche
  avant la première analyse synchrone afin que les modifications rendues obsolètes dans le même tour évitent un travail inutile, et
  annule immédiatement son minuteur en cas d'abandon), tandis que `ResearchEditor` prend en charge l'édition
  sur plusieurs pages d'article, la restructuration des tableaux dans TipTap et la conservation des brouillons
  d'équations lors d'une réindexation.
- **Discussions, suggestions et flux de travail :** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` et `ResearchNotifications` relient les
  fils de discussion ancrés à des passages, les mentions `@`, les modifications proposées et les états
  d'approbation multi-étapes aux transports RPC de Titan-Lumen.
- **Circuits de révision, analytique et boîte de réception :** `ResearchRouteBuilder` édite des
  circuits d'approbation imbriqués conditionnels et des étapes de révision (`createResearchRoute`,
  `researchRouteError`) ; `ResearchReviewDashboard` et `ResearchReviewInsights`
  filtrent les fenêtres de révision en direct (limitant les chargements de pages simultanés à 2 maximum par
  visite et fusionnant les actualisations successives), naviguent des barres de tendance vers les documents
  correspondants et exportent des rapports CSV/JSON autorisés (`exportReviewOverview`,
  `researchReviewMetrics`) ; `ResearchNotificationCenter` et `ResearchInbox`
  affichent les éléments de la boîte de réception personnelle et synchronisent les accusés de lecture via Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
