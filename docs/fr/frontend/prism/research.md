---
sidebar_position: 12
id: "fr/frontend/prism/research"
slug: "/fr/docs/frontend/prism/research"
title: "Espaces de travail de recherche"
description: "Documents scientifiques, édition par blocs et graphes de connaissances typés avec un thème MUI partagé."
locale: "fr"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Espaces de travail de recherche {#research-workspaces}

Prism fournit des composants composables indépendamment pour les applications de recherche :

| Composant | Import | Responsabilité |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Afficher du Markdown, des équations, des diagrammes Mermaid autonomes (liste d'autorisation stricte d'organigrammes textuels `embeddedMedia="text"`), des articles multipages indexés, des comparaisons paginées (avec navigation contrôlée ou non contrôlée entre les modifications et `renderChangeActions`) et des citations exactement mappées à leur source (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Éditer des blocs scientifiques, des tableaux et des équations LaTeX visuelles avec collaboration en direct via Netron (`ResearchCollaboration`, `createNetronResearchTransport`), brouillons hors ligne durables (`openResearchDraft`, `listResearchDrafts`), historique des révisions, discussions ancrées et suggestions |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Concevoir des circuits de relecture conditionnels multi-étapes (`createResearchRoute`, `researchRouteError`), inspecter les analyses et tendances de relecture (`exportReviewOverview`, `researchReviewMetrics`), et gérer les notifications de boîte de réception personnelle |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspecter les entités, les relations typées et les voisinages imbriqués avec une navigation préservant le focus et des ports bornés |

Importez le sous-chemin `styles.css` correspondant à chaque composant. Affichez-les
sous le thème Prism de l'application. Les boutons, champs de recherche, boîtes de
dialogue d'insertion et menus de blocs utilisent MUI ; les surcharges de
composants et les paramètres régionaux de l'application s'appliquent donc
également dans l'espace de travail.

`parseResearchMarkdown` reconnaît les équations en ligne et en bloc sans
charger de moteur de rendu d'équations. Passez `sourceProfile="docusaurus"` à
`ResearchDocument` ou `parseResearchMarkdown` lors du rendu de documents qui
déclarent des ancres de titre explicites `{#id}`, des liens `#fragment` avec
espace de noms et des encadrés de style Docusaurus (`:::tip[Title]`,
`:::tip "Title"`, `:::tip{title="Title"}`, encadrés imbriqués via des deux-points
supplémentaires sur la paire externe, balises d'ouverture non appariées
littérales avec limites de profondeur appliquées avant l'aplatissement, blocs
délimités intacts dans le code/les maths/le HTML brut, et encadrés placés
immédiatement après un commentaire HTML complet ou un `<div>` apparié simple ;
les blocs HTML complexes nécessitent une ligne vide ; le profil `'research'` par
défaut traite les titres littéralement). Le lecteur et l'éditeur effectuent le
rendu via la dépendance KaTeX déclarée par Prism ; le segmenteur lexical Markdown
est fourni avec Prism. Les consommateurs n'ont pas besoin de surcharger une
seconde version de moteur de rendu. Les diagrammes sont centrés jusqu'à leur
largeur naturelle et réduits à 75 % sur les écrans étroits avant de défiler
horizontalement ; les moteurs de rendu personnalisés peuvent partager le même
dimensionnement via `diagramMediaStyle(viewBox, fit)` et
`useDiagramFontRevision(fontFamily)` depuis `@omnitron-dev/prism/components/doc-layout`.

## Un système visuel unique {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Les couleurs proviennent de `theme.palette` ; les rayons de bordure de l'éditeur
et du graphe proviennent de `theme.shape.borderRadius`. Surchargez-les via le
[thème Prism](./theme.md), plutôt qu'en ajoutant du CSS global sur `button` ou
`input`. Les composants scientifiques exposent également deux variables CSS
héritées :

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La première contrôle les limites structurelles. La seconde contrôle le focus
clavier et l'indicateur d'insertion de l'éditeur. La sélection change de couleur
sans déplacer la mise en page. Les nœuds, contrôles, arêtes et l'index
interrogeable React Flow héritent de la même palette. Les contrôles natifs du
canevas restent confinés au graphe.

`className` et `sx` permettent une composition par instance. Les libellés du
graphe et de l'éditeur sont configurables ; passez un objet `labels` pour
localiser leurs contrôles. L'emplacement `renderDetails` d'un graphe peut
contenir des informations de révision et de vérification propres à l'application
sans coupler Prism au backend de cette application.

## Séparer la sémantique du document et des connaissances {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

`ResearchEditor` accepte `initialSource`. Son rappel `onChange` fournit un
`ResearchSnapshot` ; appelez `getSource()` pour obtenir la source exacte
actuelle. La méthode impérative `ResearchEditorHandle.getSnapshot()` lit le même
état, y compris la dernière transaction transmise. Si un filtre ProseMirror
rejette une transaction d'édition de document, de source de bloc ou de lien,
l'éditeur émet `source_rejected` et laisse la boîte de dialogue d'édition ouverte
avec la saisie de l'utilisateur intacte. Remplacez la clé React lors du
chargement d'une autre édition, ou réconciliez explicitement un brouillon
existant avant de le remplacer. `readOnly` désactive l'édition directement sur
la surface `contenteditable`.

Les widgets scientifiques enregistrés utilisent des entrées type/version
explicites. Un document ne peut pas autoriser de nouveaux widgets exécutables.
Les blocs source non pris en charge restent préservés, et la modification du
registre de widgets de l'hôte ne supprime pas le brouillon.

`KnowledgeGraph` reçoit un `KnowledgeGraphData` doté d'identités stables pour
les entités et les relations. Les relations possèdent des ports d'entrée/sortie
ordonnés : elles ne sont pas aplaties en arêtes arbitraires par paires. Le
composant valide les références avant la projection et borne le voisinage
affiché avec `visibleBudget`. Les relations omises sont comptabilisées
explicitement. Le glissement modifie les coordonnées visuelles via
`onLayoutChange` ; il ne modifie pas la relation de connaissance.

Les rôles des arêtes sont mesurés et placés ensemble, avec des boîtes de
libellé sans chevauchement qui évitent également les limites des nœuds. Des
lignes pointillées de renvoi conservent l'association avec les libellés
déplacés ; les rôles répétés ne sont jamais fusionnés. `edgeLabelGap` et
`edgeLabelMaxWidth` configurent l'espacement et le retour à la ligne.
L'ajustement à la vue inclut l'étendue des libellés. Un clic sur une ligne
sélectionne la relation ; le glissement continue de ne modifier que les
coordonnées. L'extension du graphe ouvre une boîte de dialogue plein écran dont
le nom accessible provient du titre visible du graphe (`labels.title`), et
l'appui sur Échap ou Réduire restaure le focus clavier sur le bouton en ligne
Étendre (`labels.expand` / `labels.collapse`).

L'hôte gère la persistance, les permissions, la sélection des révisions et la
vérification des preuves. Une sélection visuelle ou une équation rendue ne
constitue pas un certificat de preuve. Fournissez les statuts vérifiés et les
diagnostics depuis l'hôte via `renderDetails` et des composants Prism ordinaires.

## Équations sur place {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

Les équations en ligne et en bloc s'ouvrent à l'intérieur du document. Cliquez
sur une équation ou entrez dans une équation en ligne adjacente avec une touche
fléchée. `Ctrl/Command + Shift + M` insère une équation en ligne. `Escape` ou
`Enter` ramène au document ; `Shift + Enter` reste disponible pour MathLive. Les
flèches aux limites permettent de sortir de la formule. Une équation en bloc
sans voisin textuel atteignable crée un paragraphe éditable à la sortie. Les
modifications de formule participent à l'historique annuler/rétablir du
document, y compris les modifications effectuées depuis le champ source LaTeX.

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

`math.labels` localise les contrôles de l'hôte ; `math.locale` sélectionne les
paramètres régionaux de MathLive. MathLive utilise une locale et un clavier
virtuel à l'échelle du document. Les éditeurs d'une même page doivent partager
les paramètres régionaux de l'application. L'hôte peut configurer les macros,
les raccourcis en ligne et les raccourcis clavier via `math.options`. Il s'agit
de paramètres initiaux de confiance : remontez le champ de saisie pour les
remplacer. Un texte de document importé ne fournit jamais de configuration
exécutable.

`MathInput` peut également être utilisé de façon autonome. Fournissez `value` et
`onChange` contrôlés ; renvoyer `false` rejette l'édition de manière synchrone.
`onExit` rend le focus à l'hôte, et `onHistory` délègue l'action
annuler/rétablir à son historique de transactions. `readOnly`, les libellés et
`value` restent réactifs. L'hôte gère le stockage des brouillons et la résolution
des conflits.

Le moteur visuel est [MathLive](https://mathlive.io/mathfield/guides/integration/),
chargé lors de la première édition. Les polices sont embarquées localement ; le
composant ne charge aucune ressource CDN, aucun fichier audio ni aucun moteur
de calcul. Les contrôles MUI et les couleurs du clavier héritent du thème Prism.
Un nettoyeur préserve la mise en page mathématique, le récepteur d'entrée
éditable et les icônes SVG locales tout en supprimant le balisage actif et les
références à des ressources externes. Si le chargement visuel échoue, le champ
source LaTeX reste utilisable.

Un bloc non touché conserve sa source exacte, fins de ligne comprises. Un bloc
édité est sérialisé en Markdown/LaTeX ; les blocs voisins non touchés restent
identiques à l'octet près. Les métadonnées mathématiques non prises en charge
restent dans l'éditeur de blocs préservant la source. Un emplacement visuel
vide est enregistré explicitement sous la forme `\placeholder{}`. Les erreurs
de syntaxe restent visibles avec leur source. Les limites d'entrée et de
document rejettent une modification de façon atomique plutôt que d'enregistrer
une expression tronquée.

Il s'agit d'édition de notation. Cela n'établit pas d'équivalence mathématique,
ne valide pas une preuve et n'accorde pas de certificat ; ces opérations
relèvent du service de vérification de l'hôte. Les limites de longueur
n'établissent pas de borne temporelle pour du LaTeX arbitraire ou des macros de
confiance définies par l'utilisateur.

### Badges d'observation dans les graphes de connaissances {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` et `KnowledgeRelation` acceptent un champ optionnel `badges: readonly KnowledgeBadge[]`.
Chaque badge comporte un `label` et un `tone` MUI optionnel (`default`, `info`, `success`, `warning`, `error`).
Le canevas et l'index affichent les mêmes puces MUI avec retour à la ligne ; le texte des badges participe à la recherche dans l'index.
La mise à jour des observations préserve l'identité des objets, la sélection et la structure d'incidence.

Les badges sont des observations fournies par l'hôte. Prism ne déduit ni la validité d'une preuve ni l'actualité des dépendances
à partir d'une couleur, d'une relation ou d'une mise en page réussie. Gardez les dimensions indépendantes séparées, par exemple
`Judgment verified` et `Review dependencies`, et conservez l'identité exacte de l'observation dans l'inspecteur.

Utilisez `useKnowledgeNavigation` depuis `@omnitron-dev/prism/components/knowledge-graph`
lors de la navigation dans des voisinages imbriqués (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) afin que le focus et les
bornes des ports répétés restent prévisibles lors des transitions entre graphes.
Le même sous-chemin exporte les utilitaires de modèle de graphe
`validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` et
`defaultKnowledgeGraphLabels` pour valider et projeter des vues bornées en dehors
de React.

## Édition collaborative, brouillons et workflows de révision {#collaborative-editing-and-reviews}

Lorsqu'il est associé à [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fournit des primitives complètes
d'édition collaborative et de révision de publications :

- **Collaboration en temps réel et brouillons hors ligne :** `CollaborativeResearchEditor` enveloppe
  `ResearchEditor` avec `ResearchCollaboration` et
  `createNetronResearchTransport`, assurant le streaming des modifications par plage, les sélections des pairs
  (`ResearchPeerSelection`), l'historique des révisions (`ResearchHistoryTransport`) et
  la résolution des conflits au niveau des régions (`ResearchMergePlan`), tout en persistant
  les brouillons hors ligne de façon durable via `openResearchDraft` et `listResearchDrafts`
  (déclenchant `ResearchDraftConflictError` ou `ResearchDraftRevokedError` en cas
  de session concurrente ou révoquée).
- **Articles volumineux, diagrammes, comparaisons et mathématiques visuelles :** `createResearchArticle` /
  `createResearchArticleAsync` indexent les manuscrits scientifiques volumineux en
  pages positionnées sur la source (`ResearchArticle`, `ResearchComparison` — prenant en charge
  `initialChangeIndex`, l'état contrôlé `changeIndex` / `onChangeIndexChange(index, change)`
  et `renderChangeActions(change, index)` — le composant autonome `ResearchDiagram` avec
  `embeddedMedia?: 'inline' | 'text'` permettant des organigrammes strictement textuels avant
  le chargement de Mermaid tout en conservant les moteurs autres que Mermaid sous forme de blocs source,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits` ; lorsqu'un
  `signal` est fourni à `createResearchArticleAsync`, il cède la main le temps d'une microtâche
  avant la première analyse synchrone afin que les modifications obsolètes d'un même tour évitent un travail inutile et
  efface immédiatement son minuteur en cas d'annulation), tandis que `ResearchEditor` prend en charge l'édition
  à travers les pages de l'article, la restructuration des tableaux dans TipTap et la conservation des brouillons
  d'équations lors de la réindexation.
- **Discussions, suggestions et workflows :** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` et `ResearchNotifications` connectent
  les fils de discussion ancrés sur des passages, les mentions `@`, les modifications proposées et les états
  d'approbation en plusieurs étapes aux transports RPC Titan-Lumen.
- **Circuits de révision, analytique et boîte de réception :** `ResearchRouteBuilder` permet d'éditer des circuits
  d'approbation conditionnels imbriqués et des étapes de révision (`createResearchRoute`,
  `researchRouteError`) ; `ResearchReviewDashboard` et `ResearchReviewInsights`
  filtrent les fenêtres de révision en direct (limitant les chargements de pages concurrents à 2 au maximum par
  visite et fusionnant les actualisations en fin de file), permettent de naviguer des barres de tendance vers les
  documents correspondants et d'exporter des rapports CSV/JSON autorisés (`exportReviewOverview`,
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
