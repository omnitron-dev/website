---
sidebar_position: 12
id: "fr/frontend/prism/research"
slug: "/fr/docs/frontend/prism/research"
title: "Espaces de travail de recherche"
description: "Documents scientifiques, édition par blocs et graphes de connaissances typés avec un thème MUI partagé."
locale: "fr"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Espaces de travail de recherche {#research-workspaces}

Prism fournit des composants composables indépendamment pour les applications de recherche :

| Composant | Import | Responsabilité |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Restituer du Markdown, des équations, des diagrammes, des articles multipages indexés, des comparaisons paginées et des citations exactes mappées à la source (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Éditer des blocs scientifiques, des tableaux et des équations LaTeX visuelles avec collaboration Netron en direct (`ResearchCollaboration`, `createNetronResearchTransport`), brouillons hors ligne durables (`openResearchDraft`, `listResearchDrafts`), historique des révisions, discussions ancrées et suggestions |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Concevoir des circuits de révision conditionnels multi-étapes (`createResearchRoute`, `researchRouteError`), inspecter les analyses et tendances de révision (`exportReviewOverview`, `researchReviewMetrics`) et gérer les notifications de la boîte de réception personnelle |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspecter les entités, les relations typées et les voisinages imbriqués avec une navigation préservant le focus et des ports bornés |

Importez le sous-chemin `styles.css` correspondant pour chaque composant. Effectuez leur rendu sous le thème Prism de l'application. Les boutons, champs de recherche, boîtes de dialogue d'insertion et menus de blocs utilisent MUI, de sorte que les surcharges de composants et les paramètres de langue de l'application s'appliquent également à l'intérieur de l'espace de travail.

`parseResearchMarkdown` reconnaît les équations en ligne et en bloc sans charger de moteur de rendu d'équations. Passez `sourceProfile="docusaurus"` à `ResearchDocument` ou `parseResearchMarkdown` lors du rendu de documents qui déclarent explicitement des ancres de titre `{#id}` et des liens `#fragment` avec espace de noms (le profil `'research'` par défaut traite les titres littéralement). Le lecteur et l'éditeur effectuent le rendu via la dépendance KaTeX déclarée par Prism ; le segmenteur lexical Markdown est fourni avec Prism. Les consommateurs n'ont pas besoin de surcharger une seconde version du moteur de rendu. Les diagrammes sont centrés jusqu'à leur largeur naturelle et réduits à 75 % sur les écrans étroits avant de défiler horizontalement ; les moteurs de rendu personnalisés peuvent partager le même dimensionnement via `diagramMediaStyle(viewBox, fit)` et `useDiagramFontRevision(fontFamily)` depuis `@omnitron-dev/prism/components/doc-layout`.

## Un système visuel unique {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Les couleurs proviennent de `theme.palette` ; les rayons de bordure de l'éditeur et du graphe proviennent de `theme.shape.borderRadius`. Surchargez-les via le [thème Prism](./theme.md), plutôt que d'ajouter du CSS global sur `button` ou `input`. Les composants scientifiques exposent également deux variables CSS héritées :

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La première contrôle les bordures structurelles. La seconde contrôle le focus clavier et l'indicateur d'insertion de l'éditeur. La sélection modifie la couleur sans déplacer la mise en page. Les nœuds, contrôles, arêtes React Flow et l'index consultable héritent de la même palette. Les contrôles natifs du canevas restent limités au graphe.

`className` et `sx` permettent une composition par instance. Les libellés du graphe et de l'éditeur sont configurables ; passez un objet `labels` pour localiser leurs contrôles. Un emplacement `renderDetails` d'un graphe peut contenir des informations de révision et de vérification propres à l'application sans coupler Prism au backend de cette application.

## Séparer la sémantique du document et celle des connaissances {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

`ResearchEditor` accepte `initialSource`. Son rappel `onChange` fournit un `ResearchSnapshot` ; appelez `getSource()` pour obtenir la source exacte actuelle. La méthode impérative `ResearchEditorHandle.getSnapshot()` lit le même état, y compris la dernière transaction transmise. Remplacez la clé React lors du chargement d'une édition différente, ou réconciliez explicitement un brouillon existant avant de le remplacer. `readOnly` désactive l'édition sur la surface `contenteditable` elle-même.

Les widgets scientifiques enregistrés utilisent des entrées type/version explicites. Un document ne peut pas autoriser de nouveaux widgets exécutables. Les blocs source non pris en charge restent préservés, et la modification du registre de widgets de l'hôte ne supprime pas le brouillon.

`KnowledgeGraph` accepte `KnowledgeGraphData` avec des identités d'entités et de relations stables. Les relations disposent de ports d'entrée/sortie ordonnés : elles ne sont pas aplaties en arêtes arbitraires par paires. Le composant valide les références avant la projection et borne le voisinage affiché avec `visibleBudget`. Les relations omises sont comptées explicitement. Le glissement modifie les coordonnées visuelles via `onLayoutChange` ; il ne modifie pas la relation de connaissances.

Les rôles d'arêtes sont mesurés et placés ensemble, avec des boîtes d'étiquettes sans chevauchement qui évitent également les limites des nœuds. Des traits pointillés de rappel conservent l'association avec les étiquettes déplacées ; les rôles répétés ne sont jamais fusionnés. `edgeLabelGap` et `edgeLabelMaxWidth` configurent l'espacement et le retour à la ligne. L'ajustement à la vue inclut l'étendue des étiquettes. Cliquer sur une ligne sélectionne la relation ; le glissement continue de ne modifier que les coordonnées. L'agrandissement du graphe ouvre une boîte de dialogue plein écran dont le nom accessible provient du titre visible du graphe (`labels.title`), et appuyer sur Échap ou Réduire rétablit le focus clavier sur le bouton Développer en ligne (`labels.expand` / `labels.collapse`).

L'hôte gère la persistance, les permissions, la sélection des révisions et la vérification des preuves. Une sélection visuelle ou une équation rendue n'est pas un certificat de preuve. Fournissez l'état vérifié et les diagnostics depuis l'hôte via `renderDetails` et des composants Prism ordinaires.

## Équations en place {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

Les équations en ligne et hors texte s'ouvrent directement dans le document. Cliquez sur une équation, ou entrez dans une équation en ligne adjacente à l'aide d'une touche fléchée. `Ctrl/Command + Shift + M` insère une équation en ligne. `Escape` ou `Enter` ramène dans le document ; `Shift + Enter` reste disponible pour MathLive. Les flèches aux limites permettent de sortir de la formule. Une équation hors texte sans voisin textuel atteignable crée un paragraphe éditable à la sortie. Les modifications de formule participent à l'historique annuler/rétablir du document, y compris les modifications effectuées depuis le champ source LaTeX.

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

`math.labels` localise les contrôles de l'hôte ; `math.locale` sélectionne la locale de MathLive. MathLive utilise une locale et un clavier virtuel à l'échelle du document. Les éditeurs sur une même page doivent partager la locale de l'application. L'hôte peut configurer des macros, des raccourcis en ligne et des combinaisons de touches via `math.options`. Il s'agit de paramètres initiaux de confiance : remontez le champ de saisie pour les remplacer. Le texte de document importé ne fournit jamais de configuration exécutable.

`MathInput` peut également être utilisé de manière indépendante. Fournissez `value` et `onChange` contrôlés ; renvoyer `false` rejette l'édition de manière synchrone. `onExit` redonne le focus à l'hôte, et `onHistory` délègue l'annulation/rétablissement à son historique de transactions. `readOnly`, les libellés et la valeur restent réactifs. L'hôte gère le stockage des brouillons et la résolution des conflits.

Le moteur visuel est [MathLive](https://mathlive.io/mathfield/guides/integration/), chargé lors de la première édition. Les polices sont embarquées localement ; le composant ne charge pas de ressources CDN, de fichiers audio ni de moteur de calcul. Les contrôles MUI et les couleurs du clavier héritent du thème Prism. Un outil de nettoyage préserve la mise en page mathématique, la cible de saisie éditable et les icônes SVG locales tout en supprimant le balisage actif et les références à des ressources externes. Si le chargement visuel échoue, le champ source LaTeX reste utilisable.

Un bloc intact conserve sa source exacte, y compris les fins de ligne. Un bloc modifié est sérialisé en Markdown/LaTeX ; les blocs voisins intacts restent identiques à l'octet près. Les métadonnées mathématiques non prises en charge restent dans l'éditeur de blocs préservant la source. Un emplacement visuel vide est stocké explicitement sous la forme `\placeholder{}`. Les erreurs de syntaxe restent visibles avec leur source. Les limites de saisie et de document rejettent une modification de manière atomique plutôt que d'enregistrer une expression tronquée.

Il s'agit d'édition de notation. Cela n'établit pas d'équivalence mathématique, ne valide pas une preuve et ne délivre pas de certificat ; ces opérations appartiennent au service de vérification de l'hôte. Les limites de longueur n'établissent pas de borne temporelle pour du LaTeX arbitraire ou des macros de confiance définies par l'utilisateur.

### Badges d'observation dans les graphes de connaissances {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` et `KnowledgeRelation` acceptent un champ optionnel `badges: readonly KnowledgeBadge[]`. Chaque badge possède un `label` et un `tone` MUI optionnel (`default`, `info`, `success`, `warning`, `error`). Le canevas et l'index affichent les mêmes puces MUI avec retour à la ligne ; le texte des badges participe à la recherche dans l'index. La mise à jour des observations préserve l'identité des objets, la sélection et la structure d'incidence.

Les badges sont des observations fournies par l'hôte. Prism ne déduit pas la validité d'une preuve ou l'actualité des dépendances à partir d'une couleur, d'une relation ou d'une mise en page réussie. Conservez les dimensions indépendantes séparées, par exemple `Judgment verified` et `Review dependencies`, et préservez l'identité exacte de l'observation dans l'inspecteur.

Utilisez `useKnowledgeNavigation` depuis `@omnitron-dev/prism/components/knowledge-graph` lors de la navigation dans des voisinages imbriqués (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) afin que le focus et les limites de ports répétés restent prévisibles d'une transition de graphe à l'autre.

## Édition collaborative, brouillons et flux de révision {#collaborative-editing-and-reviews}

Associé à [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx), `@omnitron-dev/prism/components/research-editor` fournit des primitives complètes d'édition collaborative et de révision de publications :

- **Collaboration en direct et brouillons hors ligne :** `CollaborativeResearchEditor` enveloppe `ResearchEditor` avec `ResearchCollaboration` et `createNetronResearchTransport`, diffusant les modifications de plages, les sélections des pairs (`ResearchPeerSelection`), l'historique des révisions (`ResearchHistoryTransport`) et la résolution de conflits au niveau des régions (`ResearchMergePlan`), tout en persistant des brouillons hors ligne durables via `openResearchDraft` et `listResearchDrafts` (en levant `ResearchDraftConflictError` ou `ResearchDraftRevokedError` lors de sessions concurrentes ou révoquées).
- **Grands articles, tableaux et mathématiques visuelles :** `createResearchArticle` / `createResearchArticleAsync` indexent les grands manuscrits scientifiques en pages positionnées par rapport à la source (`ResearchArticle`, `ResearchComparison`, `createResearchQuoteMapper`), tandis que `ResearchEditor` prend en charge l'édition entre les pages d'article, la restructuration de tableaux dans TipTap et la conservation des brouillons d'équations lors de la réindexation.
- **Discussions, suggestions et workflows :** `ResearchDiscussions`, `ResearchSuggestions`, `ResearchWorkflow` et `ResearchNotifications` relient les fils de passages ancrés, les mentions `@`, les propositions de modifications et les états d'approbation multi-étapes aux transports RPC Titan-Lumen.
- **Circuits de révision, analyses et boîte de réception :** `ResearchRouteBuilder` édite des circuits d'approbation imbriqués conditionnels et des étapes de réviseurs ; `ResearchReviewDashboard` et `ResearchReviewInsights` filtrent les fenêtres de révision en direct, naviguent des barres de tendance vers les documents correspondants et exportent des rapports CSV/JSON autorisés (`exportReviewOverview`) ; `ResearchNotificationCenter` et `ResearchInbox` affichent les éléments de la boîte de réception personnelle et synchronisent les accusés de lecture via Netron.
