---
sidebar_position: 12
id: "fr/frontend/prism/research"
slug: "/fr/docs/frontend/prism/research"
title: "Espaces de travail de recherche"
description: "Documents scientifiques, édition par blocs et graphes de connaissances typés avec un thème MUI partagé."
locale: "fr"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# Espaces de travail de recherche {#research-workspaces}

Prism fournit des composants composables indépendamment pour les applications de recherche :

| Composant | Importation | Responsabilité |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Effectuer le rendu du Markdown, des équations, des diagrammes, des métadonnées source et des blocs interactifs enregistrés |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Éditer des blocs scientifiques et fournir un instantané exact de la source |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Éditer du LaTeX visuellement sur place ou via son champ source |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Inspecter les entités et les relations typées via un graphe ou un index interrogeable |

Importez le sous-chemin `styles.css` correspondant pour chaque composant. Effectuez leur rendu sous le thème Prism de l'application. Les boutons, champs de recherche, boîtes de dialogue d'insertion et menus de blocs utilisent MUI ; ainsi, les surcharges de composants et les paramètres régionaux de l'application s'appliquent également dans l'espace de travail.

`parseResearchMarkdown` reconnaît les équations en ligne et en bloc sans charger de moteur de rendu d'équations. Le lecteur et l'éditeur effectuent le rendu via la dépendance KaTeX déclarée par Prism ; l'analyseur lexical Markdown est fourni avec Prism. Les consommateurs n'ont pas besoin de surcharger une seconde version de moteur de rendu.

## Un système visuel unifié {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Les couleurs proviennent de `theme.palette` ; les rayons de bordure de l'éditeur et du graphe proviennent de `theme.shape.borderRadius`. Surchargez-les via le [thème Prism](./theme.md), plutôt que d'ajouter du CSS global sur `button` ou `input`. Les composants scientifiques exposent également deux variables CSS héritées :

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La première contrôle les délimitations structurelles. La seconde contrôle le focus clavier et l'indicateur d'insertion de l'éditeur. La sélection change de couleur sans déplacer la mise en page. Les nœuds, contrôles et arêtes React Flow ainsi que l'index interrogeable héritent de la même palette. Les contrôles natifs du canevas restent limités à la portée du graphe.

`className` et `sx` permettent une composition par instance. Les libellés du graphe et de l'éditeur sont configurables ; passez un objet `labels` pour localiser leurs contrôles. L'emplacement `renderDetails` d'un graphe peut contenir des informations de révision et de vérification propres à l'application sans coupler Prism au backend de cette application.

## Garder distinctes la sémantique du document et celle des connaissances {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

`ResearchEditor` accepte `initialSource`. Son rappel `onChange` fournit un `ResearchSnapshot` ; appelez `getSource()` pour obtenir la source exacte actuelle. La méthode impérative `ResearchEditorHandle.getSnapshot()` lit le même état, y compris la dernière transaction transmise. Remplacez la clé React lors du chargement d'une autre édition, ou réconciliez explicitement un brouillon existant avant de le remplacer. `readOnly` désactive l'édition sur la surface contenteditable elle-même.

Les widgets scientifiques enregistrés utilisent des entrées type/version explicites. Un document ne peut pas autoriser de nouveaux widgets exécutables. Les blocs source non pris en charge restent préservés, et la modification du registre de widgets de l'hôte ne supprime pas le brouillon.

`KnowledgeGraph` reçoit un `KnowledgeGraphData` doté d'identités d'entités et de relations stables. Les relations disposent de ports d'entrée/sortie ordonnés : elles ne sont pas aplaties en arêtes arbitraires par paires. Le composant valide les références avant la projection et borne le voisinage affiché avec `visibleBudget`. Les relations omises sont comptabilisées explicitement. Le glissement modifie les coordonnées visuelles via `onLayoutChange` ; il ne modifie pas la relation de connaissance.

Les rôles des arêtes sont mesurés et placés ensemble, avec des boîtes d'étiquettes sans chevauchement qui évitent également les limites des nœuds. Des lignes de rappel en pointillés conservent l'association avec les étiquettes déplacées ; les rôles répétés ne sont jamais fusionnés. `edgeLabelGap` et `edgeLabelMaxWidth` configurent l'espacement et le retour à la ligne. L'ajustement à la vue inclut l'emprise des étiquettes. Cliquer sur une ligne sélectionne la relation ; la faire glisser continue de ne modifier que les coordonnées.

L'hôte détient la persistance, les permissions, la sélection des révisions et la vérification de preuves. Une sélection visuelle ou une équation rendue ne constitue pas un certificat de preuve. Fournissez les statuts vérifiés et les diagnostics depuis l'hôte via `renderDetails` et des composants Prism ordinaires.

## Équations sur place {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

Les équations en ligne et hors texte s'ouvrent à l'intérieur du document. Cliquez sur une équation ou entrez dans une équation en ligne adjacente avec une touche fléchée. `Ctrl/Command + Shift + M` insère une équation en ligne. `Escape` ou `Enter` renvoie au document ; `Shift + Enter` reste disponible pour MathLive. Les flèches aux bornes permettent de sortir de la formule. Une équation hors texte sans texte voisin atteignable crée un paragraphe éditable à la sortie. Les modifications de formules participent à l'historique d'annulation/rétablissement du document, y compris les modifications effectuées depuis le champ source LaTeX.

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

`math.labels` localise les contrôles de l'hôte ; `math.locale` sélectionne la locale de MathLive. MathLive utilise une locale et un clavier virtuel à l'échelle du document. Les éditeurs sur une même page doivent partager la locale de l'application. L'hôte peut configurer des macros, des raccourcis en ligne et des combinaisons de touches via `math.options`. Il s'agit de paramètres initiaux de confiance : remontez le champ de saisie pour les remplacer. Le texte d'un document importé ne fournit jamais de configuration exécutable.

`MathInput` peut également être utilisé indépendamment. Fournissez `value` et `onChange` contrôlés ; renvoyer `false` rejette la modification de manière synchrone. `onExit` rend le focus à l'hôte et `onHistory` délègue l'annulation/le rétablissement à son historique de transactions. `readOnly`, les libellés et la valeur restent réactifs. L'hôte gère le stockage des brouillons et la résolution des conflits.

Le moteur visuel est [MathLive](https://mathlive.io/mathfield/guides/integration/), chargé lors de la première édition. Les polices sont embarquées localement ; le composant ne charge pas de ressources CDN, de fichiers audio ni de moteur de calcul. Les contrôles MUI et les couleurs du clavier héritent du thème Prism. Un outil d'assainissement préserve la mise en page mathématique, la cible de saisie éditable et les icônes SVG locales tout en supprimant le balisage actif et les références à des ressources externes. Si le chargement visuel échoue, le champ source LaTeX reste utilisable.

Un bloc intact conserve sa source exacte, y compris les fins de ligne. Un bloc modifié est sérialisé en Markdown/LaTeX ; les blocs voisins intacts restent identiques au niveau des octets. Les métadonnées mathématiques non prises en charge demeurent dans l'éditeur de blocs préservant la source. Un emplacement visuel vide est stocké explicitement sous la forme `\placeholder{}`. Les erreurs de syntaxe restent visibles avec leur source. Les limites d'entrée et de document rejettent une modification de manière atomique plutôt que d'enregistrer une expression tronquée.

Il s'agit d'édition de notation. Cela n'établit pas d'équivalence mathématique, ne valide pas une preuve et ne délivre pas de certificat ; ces opérations relèvent du service de vérification de l'hôte. Les limites de longueur n'établissent pas de borne temporelle pour du LaTeX arbitraire ou des macros de confiance définies par l'utilisateur.

### Badges d'observation dans les graphes de connaissances {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` et `KnowledgeRelation` acceptent le champ optionnel `badges: readonly KnowledgeBadge[]`. Chaque badge possède un `label` et un `tone` MUI optionnel (`default`, `info`, `success`, `warning`, `error`). Le canevas et l'index effectuent le rendu des mêmes puces MUI avec retour à la ligne ; le texte des badges participe à la recherche dans l'index. La mise à jour des observations préserve l'identité des objets, la sélection et la structure d'incidence.

Les badges sont des observations fournies par l'hôte. Prism ne déduit pas la validité d'une preuve ni l'actualité des dépendances à partir d'une couleur, d'une relation ou d'une mise en page réussie. Gardez les dimensions indépendantes séparées, par exemple `Judgment verified` et `Review dependencies`, et conservez l'identité exacte de l'observation dans l'inspecteur.
