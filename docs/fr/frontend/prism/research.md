---
sidebar_position: 12
id: "fr/frontend/prism/research"
slug: "/fr/docs/frontend/prism/research"
title: "Espaces de travail de recherche"
description: "Documents scientifiques, édition par blocs et graphes de connaissances typés avec un thème MUI partagé."
locale: "fr"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Espaces de travail de recherche {#research-workspaces}

Prism fournit des composants composables indépendamment pour les applications de recherche :

| Composant | Import | Responsabilité |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Afficher du Markdown, des équations, des diagrammes Mermaid autonomes (`embeddedMedia="text"` avec liste blanche stricte d'organigrammes textuels), des articles multipages indexés, des comparaisons paginées (avec navigation contrôlée/non contrôlée des modifications et `renderChangeActions`) ainsi que des citations exactement mappées à leur source (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Éditer des blocs scientifiques, des tableaux et des équations LaTeX visuelles avec collaboration Netron en direct (`ResearchCollaboration`, `createNetronResearchTransport`), brouillons hors ligne durables (`openResearchDraft`, `listResearchDrafts`), historique des révisions, discussions ancrées et suggestions |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Concevoir des parcours de révision conditionnels en plusieurs étapes (`createResearchRoute`, `researchRouteError`), consulter les analyses et tendances de révision (`exportReviewOverview`, `researchReviewMetrics`), et afficher les notifications de boîte de réception personnelle pilotées par le contrôleur sans interface `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspecter des entités, des relations typées et des voisinages imbriqués avec une navigation préservant le focus et des ports bornés |

Importez le sous-chemin `styles.css` correspondant pour chaque composant. Affichez-les
sous le thème Prism de l'application. Les boutons, champs de recherche, boîtes de dialogue d'insertion
et menus de blocs utilisent MUI, de sorte que les surcharges de composants et les paramètres régionaux de l'application
s'appliquent également à l'intérieur de l'espace de travail.

`parseResearchMarkdown` reconnaît les équations en ligne et en bloc sans charger de
moteur de rendu d'équations. Passez `sourceProfile="docusaurus"` à `ResearchDocument` ou
`parseResearchMarkdown` lors du rendu de documents déclarant des ancres de titre explicites `{#id}`,
des liens `#fragment` avec espace de noms et des encarts de style Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, encarts imbriqués via
des deux-points supplémentaires sur la paire externe, balises d'ouverture non appariées traitées littéralement avec limites de profondeur
appliquées avant l'aplatissement, délimiteurs intacts dans le code/les mathématiques/le HTML brut, et encarts
immédiatement après un commentaire HTML complet ou un simple `<div>` apparié ; les blocs HTML complexes
nécessitent une ligne vide ; le profil `'research'` par défaut traite les titres
littéralement). Le lecteur et l'éditeur effectuent le rendu via la dépendance KaTeX déclarée par
Prism ; le tokenizer Markdown est fourni avec Prism. Les consommateurs n'ont pas besoin de
surcharger une seconde version du moteur de rendu. Les diagrammes sont centrés jusqu'à leur largeur naturelle
et réduits à 75 % sur les écrans étroits avant de défiler horizontalement ; les moteurs de rendu personnalisés
peuvent partager le même dimensionnement via `diagramMediaStyle(viewBox, fit)` et
`useDiagramFontRevision(fontFamily)` depuis `@omnitron-dev/prism/components/doc-layout`.

## Un système visuel unique {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Les couleurs proviennent de `theme.palette` ; les rayons de bordure de l'éditeur et du graphe proviennent de
`theme.shape.borderRadius`. Surchargez-les via le
[thème Prism](./theme.md), plutôt que d'ajouter du CSS global sur `button` ou `input`.
Les composants scientifiques exposent également deux variables CSS héritées :

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La première contrôle les délimitations structurelles. La seconde contrôle le focus clavier
et l'indicateur d'insertion de l'éditeur. La sélection modifie la couleur sans déplacer
la mise en page. Les nœuds, contrôles et arêtes React Flow ainsi que l'index consultable héritent
de la même palette. Les contrôles natifs du canevas restent limités au graphe.

`className` et `sx` permettent une composition par instance. Les libellés du graphe et de l'éditeur sont
configurables ; passez un objet `labels` pour localiser leurs contrôles. L'emplacement
`renderDetails` d'un graphe peut contenir des informations de révision et de vérification propres à l'application
sans coupler Prism au backend de cette application.

## Séparer la sémantique du document et celle des connaissances {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

`ResearchEditor` accepte `initialSource`. Son rappel `onChange` fournit un
`ResearchSnapshot` ; appelez `getSource()` pour obtenir la source actuelle exacte.
La méthode impérative `ResearchEditorHandle.getSnapshot()` lit le même état,
y compris la dernière transaction transmise. Si un filtre ProseMirror rejette une
transaction d'édition de document, de source de bloc ou de lien, l'éditeur émet
`source_rejected` et laisse la boîte de dialogue d'édition ouverte avec la saisie de l'utilisateur
intacte. Remplacez la clé React lors du chargement
d'une autre édition, ou réconciliez explicitement un brouillon existant avant de le remplacer.
`readOnly` désactive l'édition sur la surface contenteditable elle-même.

Les widgets scientifiques enregistrés utilisent des entrées type/version explicites. Un document
ne peut pas autoriser de nouveaux widgets exécutables. Les blocs sources non pris en charge restent
préservés, et la modification du registre de widgets de l'hôte ne supprime pas le brouillon.

`KnowledgeGraph` accepte `KnowledgeGraphData` avec des identités d'entités et de relations
stables. Les relations possèdent des ports d'entrée/sortie ordonnés : elles ne sont pas aplaties
en arêtes par paires arbitraires. Le composant valide les références avant la
projection et borne le voisinage affiché avec `visibleBudget`.
Les relations omises sont comptées explicitement. Le glisser-déposer modifie les coordonnées visuelles
via `onLayoutChange` ; il ne modifie pas la relation de connaissance.

Les rôles d'arête sont mesurés et placés ensemble, avec des zones de libellé sans chevauchement
qui évitent également les limites des nœuds. Des lignes de rappel pointillées conservent l'association avec les libellés
déplacés ; les rôles répétés ne sont jamais fusionnés. `edgeLabelGap` et `edgeLabelMaxWidth`
configurent l'espacement et le retour à la ligne. L'ajustement à la vue inclut l'étendue des libellés. Cliquer
sur une ligne sélectionne la relation ; le glisser-déposer continue de ne modifier que les coordonnées.
L'agrandissement du graphe ouvre une boîte de dialogue plein écran dont le nom accessible provient
du titre visible du graphe (`labels.title`), et l'appui sur Échap ou Réduire
rétablit le focus clavier sur le bouton Agrandir intégré (`labels.expand` /
`labels.collapse`).

L'hôte est responsable de la persistance, des permissions, de la sélection des révisions et de la vérification des preuves.
Une sélection visuelle ou une équation rendue ne constitue pas un certificat de preuve. Fournissez
le statut vérifié et les diagnostics depuis l'hôte via `renderDetails` et les
composants Prism ordinaires.

## Équations sur place {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

Les équations en ligne et en bloc s'ouvrent à l'intérieur du document. Cliquez sur une équation, ou
entrez dans une équation en ligne adjacente à l'aide d'une touche fléchée. `Ctrl/Command + Shift + M`
insère une équation en ligne. `Escape` ou `Enter` ramène au document ;
`Shift + Enter` reste disponible pour MathLive. Les flèches aux extrémités permettent de sortir de la formule.
Une équation en bloc sans voisin textuel accessible crée un
paragraphe éditable à la sortie. Les modifications de formules participent à l'historique
d'annulation/rétablissement du document, y compris les modifications depuis le champ source LaTeX.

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

`math.labels` localise les contrôles de l'hôte ; `math.locale` sélectionne la
locale de MathLive. MathLive utilise une locale et un clavier virtuel à l'échelle du document. Les éditeurs sur
une même page doivent partager la locale de l'application. L'hôte peut configurer des macros,
des raccourcis en ligne et des raccourcis clavier via `math.options`. Il s'agit de paramètres initiaux
de confiance : remontez le champ de saisie pour les remplacer. Le texte de document importé
ne fournit jamais de configuration exécutable.

`MathInput` peut également être utilisé de manière indépendante. Fournissez les propriétés contrôlées `value` et
`onChange` ; renvoyer `false` rejette la modification de façon synchrone. `onExit` rend le
focus à l'hôte, et `onHistory` délègue l'annulation/rétablissement à son historique de
transactions. `readOnly`, les libellés et la valeur restent réactifs. L'hôte est responsable du stockage des brouillons et de la résolution des conflits.

Le moteur visuel est [MathLive](https://mathlive.io/mathfield/guides/integration/),
chargé lors de la première édition. Les polices sont embarquées localement ; le composant ne charge ni
ressources CDN, ni fichiers audio, ni moteur de calcul. Les contrôles MUI et les couleurs du clavier
héritent du thème Prism. Un outil d'assainissement préserve la mise en page mathématique, la zone de saisie
éditable et les icônes SVG locales tout en supprimant le balisage actif et les références à des ressources
externes. Si le chargement visuel échoue, le champ source LaTeX reste utilisable.

Un bloc intact conserve sa source exacte, y compris les fins de ligne. Un bloc modifié
est sérialisé en Markdown/LaTeX ; les blocs voisins intacts restent
identiques octet pour octet. Les métadonnées mathématiques non prises en charge restent dans l'éditeur de blocs
préservant la source. Un emplacement visuel vide est enregistré explicitement sous la forme `\placeholder{}`. Les erreurs de syntaxe
restent visibles avec leur source. Les limites de saisie et de document rejettent une
modification de manière atomique plutôt que d'enregistrer une expression tronquée.

Il s'agit d'édition de notation. Cela n'établit pas d'équivalence mathématique,
ne valide pas une preuve et ne délivre pas de certificat ; ces opérations relèvent du service de
vérification de l'hôte. Les limites de longueur ne constituent pas une borne temporelle pour du LaTeX arbitraire
ou des macros de confiance définies par l'utilisateur.

### Badges d'observation dans les graphes de connaissances {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` et `KnowledgeRelation` acceptent la propriété optionnelle `badges: readonly KnowledgeBadge[]`.
Chaque badge possède un `label` et un `tone` MUI optionnel (`default`, `info`, `success`, `warning`, `error`).
Le canevas et l'index affichent les mêmes puces MUI avec retour à la ligne ; le texte des badges participe à la recherche dans l'index.
La mise à jour des observations préserve l'identité des objets, la sélection et la structure d'incidence.

Les badges sont des observations fournies par l'hôte. Prism ne déduit ni la validité d'une preuve ni l'actualité des dépendances
à partir d'une couleur, d'une relation ou d'une disposition réussie. Gardez les dimensions indépendantes séparées, par exemple
`Judgment verified` et `Review dependencies`, et conservez l'identité exacte de l'observation dans l'inspecteur.

Utilisez `useKnowledgeNavigation` depuis `@omnitron-dev/prism/components/knowledge-graph`
lors de la navigation dans des voisinages imbriqués (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) afin que le focus et les limites des ports répétés
restent prévisibles d'une transition de graphe à l'autre. Le même sous-chemin exporte
les utilitaires de modèle de graphe `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` et `defaultKnowledgeGraphLabels` pour valider et projeter
des vues bornées en dehors de React.

## Édition collaborative, brouillons et flux de révision {#collaborative-editing-and-reviews}

Associé à [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fournit des primitives complètes
d'édition collaborative et de révision de publication :

- **Collaboration en temps réel et brouillons hors ligne :** `CollaborativeResearchEditor`
  encapsule `ResearchEditor` avec `ResearchCollaboration` et
  `createNetronResearchTransport`, diffusant en continu les modifications de plages,
  les sélections des pairs (`ResearchPeerSelection`), l'historique des révisions
  (`ResearchHistoryTransport`) et la résolution de conflits au niveau des régions
  (`ResearchMergePlan`), tout en conservant des brouillons hors ligne durables via
  `openResearchDraft` et `listResearchDrafts` (déclenchant
  `ResearchDraftConflictError` ou `ResearchDraftRevokedError` en cas de sessions
  concurrentes ou révoquées).
- **Articles volumineux, diagrammes, comparaisons et mathématiques visuelles :**
  `createResearchArticle` / `createResearchArticleAsync` indexent les grands
  manuscrits scientifiques en pages positionnées par rapport à la source
  (`ResearchArticle`, `ResearchComparison` — prenant en charge
  `initialChangeIndex`, le mode contrôlé `changeIndex` /
  `onChangeIndexChange(index, change)` et `renderChangeActions(change, index)` —
  le composant autonome `ResearchDiagram` avec `embeddedMedia?: 'inline' | 'text'`
  permettant des organigrammes strictement textuels avant le chargement de Mermaid
  tout en conservant les moteurs non-Mermaid sous forme de blocs source,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits` ;
  lorsqu'un `signal` est fourni à `createResearchArticleAsync`, il cède une
  microtâche avant la première analyse synchrone afin que les modifications
  remplacées au cours du même tour ignorent le traitement et efface immédiatement
  son minuteur en cas d'annulation), tandis que `ResearchEditor` prend en charge
  l'édition sur plusieurs pages d'article, la restructuration de tableaux dans TipTap
  et la conservation des brouillons d'équations lors de la réindexation.
- **Discussions, suggestions et workflows (types de configuration et de transport) :**
  les interfaces TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` et `ResearchNotifications` (exportations de types uniquement
  passées en props à `CollaborativeResearchEditor`) relient les fils de discussion
  ancrés sur des passages, les mentions `@`, les modifications proposées et les
  états d'approbation en plusieurs étapes aux transports RPC de Titan-Lumen.
- **Parcours de révision, analytique et boîte de réception :**
  `ResearchRouteBuilder` permet d'éditer des parcours d'approbation imbriqués
  conditionnels et des étapes de révision (`createResearchRoute`,
  `researchRouteError`) ; `ResearchReviewDashboard` et `ResearchReviewInsights`
  filtrent les fenêtres de révision en direct (limitant les chargements de pages
  concurrents à au plus 2 par visite et fusionnant les actualisations en fin de
  séquence), naviguent depuis les barres de tendance vers les documents
  correspondants et exportent des rapports CSV/JSON autorisés
  (`exportReviewOverview`, `researchReviewMetrics`) ;
  `<ResearchNotificationCenter inbox={...} />` restitue les éléments de boîte de
  réception personnels pilotés par la classe contrôleur sans interface
  `ResearchInbox` (`new ResearchInbox(transport)`), qui synchronise les accusés de
  lecture sur Netron.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
